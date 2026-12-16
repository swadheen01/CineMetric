/**
 * Live catalogue: an unlimited, always-current film list from TMDB, scored with OMDb ratings.
 *
 * Each page goes list → details (runtime, credits, trailer, IMDb id) → ratings, and is then revealed in one
 * batch. Revealing a whole page at once means cards never jump around while scores stream in.
 * A query change aborts every request still in flight for the old query.
 */
import { getKeys } from "./keys.js";
import { discover, search, details, normalizeDetails } from "./tmdb.js";
import { fetchRatings, cachedRatings } from "./omdb.js";
import { isAbort, mapLimit } from "./errors.js";
import { load, save } from "../storage.js";

const MAX_PAGES = 500; // TMDB serves at most 500 pages per query

/** Only the parameters that change the *server* query. minScore and the like are applied on the client. */
export function queryKey({ filters, sort }) {
  const q = filters.query.trim();
  if (q) return JSON.stringify({ q: q.toLowerCase() });
  return JSON.stringify({ g: [...filters.genres].sort(), m: filters.genres.length > 1 ? filters.genreMode : "any", l: filters.language, r: filters.runtime, s: sort });
}

const EMPTY = () => ({ key: null, items: [], page: 0, totalPages: 0, totalResults: 0, loading: false, loadingCount: 0, error: null, notice: null });

/**
 * @param {{onChange: (state: object, info: {pageLoaded?: boolean}) => void, fetchImpl?: object}} opts
 */
export function createLiveCatalog({ onChange, api = { discover, search, details, fetchRatings } } = {}) {
  let state = EMPTY();
  let controller = null;
  let lastParams = null;

  const emit = (info = {}) => onChange?.({ ...state }, info);

  async function enrich(tmdbId, keys, signal) {
    let movie;
    try {
      movie = normalizeDetails(await api.details(tmdbId, keys.tmdb, signal));
    } catch (err) {
      if (isAbort(err)) throw err;
      return null; // skip films whose details fail
    }
    if (!movie.imdbId) { movie.ratingsStatus = "unavailable"; return movie; }
    const cached = cachedRatings(movie.imdbId);
    if (cached) { movie.ratings = cached; movie.ratingsStatus = "ready"; return movie; }
    try {
      movie.ratings = await api.fetchRatings(movie.imdbId, keys.omdb, signal);
      movie.ratingsStatus = "ready";
    } catch (err) {
      if (isAbort(err)) throw err;
      movie.ratingsStatus = err.kind === "quota" ? "quota" : "error";
      if (err.kind === "quota" || err.kind === "auth") state.notice = err.message;
    }
    return movie;
  }

  async function loadPage(page) {
    const keys = getKeys();
    const { signal } = controller;
    const params = lastParams;
    state.loading = true;
    state.loadingCount = 20;
    state.error = null;
    emit();
    try {
      const q = params.filters.query.trim();
      const list = q ? await api.search(q, page, keys.tmdb, signal) : await api.discover(params.filters, params.sort, page, keys.tmdb, signal);
      const seen = new Set(state.items.map((m) => m.tmdbId));
      const ids = (list.results ?? []).map((r) => r.id).filter((id) => !seen.has(id));
      state.loadingCount = ids.length;
      emit();

      const movies = (await mapLimit(ids, 5, (id) => enrich(id, keys, signal))).filter(Boolean);
      if (signal.aborted) return;
      // TMDB's own order (relevance for a search, popularity otherwise), used by the "Best match" sort.
      movies.forEach((m, i) => { m.rank = state.items.length + i; });
      state.items = [...state.items, ...movies];
      state.page = page;
      state.totalPages = Math.min(list.total_pages ?? 0, MAX_PAGES);
      state.totalResults = list.total_results ?? 0;
      state.loading = false;
      state.loadingCount = 0;
      emit({ pageLoaded: true });
    } catch (err) {
      if (isAbort(err)) return;
      state.loading = false;
      state.loadingCount = 0;
      state.error = err;
      // For the site owner, not visitors: visitors see a friendly banner, and editor's picks stand in.
      console.warn(`[CineMetric] Online catalogue unavailable (${err.kind ?? "error"}): ${err.message}`);
      emit();
    }
  }

  return {
    get: () => state,
    /** Start a new query, or do nothing if the server-side parameters haven't changed. */
    query(params) {
      lastParams = params;
      const key = queryKey(params);
      // Same query: do nothing, even after an error (retry() is the explicit way to try again).
      // Re-querying on error here would loop, because every error triggers a re-render, and the re-render calls query() again.
      if (key === state.key) return;
      controller?.abort();
      controller = new AbortController();
      state = { ...EMPTY(), key };
      loadPage(1);
    },
    loadMore() {
      if (!lastParams || state.loading || state.page >= state.totalPages) return;
      loadPage(state.page + 1);
    },
    retry() {
      if (!lastParams) return;
      controller?.abort();
      controller = new AbortController();
      if (state.page === 0) { state = { ...EMPTY(), key: queryKey(lastParams) }; loadPage(1); }
      else loadPage(state.page + 1);
    },
    hasMore: () => state.page < state.totalPages,
    stop() { controller?.abort(); state.loading = false; },
  };
}

/* ───────────────────────── library: snapshots of saved live films ───────────────────────── */

/**
 * The watchlist stores only ids. Live films aren't in the bundled dataset, so a snapshot of each saved one
 * is kept here, and the watchlist view still works offline. When the backend exists this becomes
 * the user's server-side list.
 */
let library = load("library", {}, (v) => v && typeof v === "object");

export const libraryGet = (id) => library[id] ?? null;
export const libraryAll = () => Object.values(library);

export function libraryPut(movie) {
  if (!movie?.live) return;
  // Strip computed fields. Scores are recomputed for whichever mode is active.
  const { trueScore, divergence, ...snapshot } = movie;
  library[movie.id] = { ...snapshot, savedAt: Date.now() };
  save("library", library);
}

export function libraryPrune(keepIds) {
  const keep = new Set(keepIds);
  let changed = false;
  for (const id of Object.keys(library)) if (!keep.has(id)) { delete library[id]; changed = true; }
  if (changed) save("library", library);
}
