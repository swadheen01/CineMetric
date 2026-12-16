/**
 * Application state: one store is the single source of truth.
 *
 *   UI event → store.set(patch) → subscribers re-derive and re-render
 *
 * Persistence is split on purpose:
 *   - The URL holds the *view* (filters, sort, mode, tab), so it can be shared and bookmarked.
 *   - localStorage holds *preferences* (default mode and sort) and the watchlist.
 */
import { DEFAULT_FILTERS, DEFAULT_SORT, GENRES, LANGUAGES, RUNTIME_BUCKETS, SORTS, SCORE_RANGE, clampScore } from "./filters.js";
import { DEFAULT_MODE, PRESETS } from "./scoring.js";
import { load, save } from "./storage.js";

export const VIEWS = Object.freeze(["discover", "watchlist"]);
/**
 * Where films come from. Visitors never choose: "live" (TMDB + OMDb, every film, current) whenever the
 * site owner configured it, and "curated" (the bundled set) only as a silent fallback.
 */
export const SOURCES = Object.freeze(["curated", "live"]);

/** Minimal observable store. */
export function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    get: () => state,
    /** @param {object|((s: object) => object)} patch @param {object} [meta] passed to listeners */
    set(patch, meta = {}) {
      const prev = state;
      const next = typeof patch === "function" ? patch(state) : patch;
      state = { ...state, ...next };
      listeners.forEach((fn) => fn(state, prev, meta));
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

/* ───────────────────────── URL ⇄ state ───────────────────────── */

/** While searching the online catalogue, results rank by best match by default (like IMDb). */
export const defaultSortFor = ({ liveAvailable = false, query = "" } = {}) => (liveAvailable && query.trim() ? "relevance" : DEFAULT_SORT);

/** Serialize only the values that differ from the defaults, which keeps URLs short and readable. */
export function toSearchParams(state) {
  const p = new URLSearchParams();
  const f = state.filters;
  if (state.view !== "discover") p.set("view", state.view);
  if (f.query.trim()) p.set("q", f.query.trim());
  if (f.genres.length) p.set("genres", f.genres.join(","));
  if (f.genres.length > 1 && f.genreMode === "all") p.set("match", "all");
  if (f.minScore > SCORE_RANGE.min) p.set("min", f.minScore.toFixed(1));
  if (f.runtime !== "all") p.set("runtime", f.runtime);
  if (f.language !== "all") p.set("lang", f.language);
  if (state.sort !== defaultSortFor({ liveAvailable: state.liveAvailable, query: f.query })) p.set("sort", state.sort);
  if (state.mode !== DEFAULT_MODE) p.set("mode", state.mode);
  return p;
}

/** Parse and validate URL params. Unknown or invalid values are dropped, never trusted. */
export function fromSearchParams(search) {
  const p = new URLSearchParams(search);
  const out = { filters: {} };

  const view = p.get("view");
  if (VIEWS.includes(view)) out.view = view;

  const q = p.get("q");
  if (q) out.filters.query = q.slice(0, 80);

  const genres = (p.get("genres") ?? "").split(",").filter((g) => GENRES.includes(g));
  if (genres.length) out.filters.genres = [...new Set(genres)];

  if (p.get("match") === "all") out.filters.genreMode = "all";

  if (p.has("min")) out.filters.minScore = clampScore(p.get("min"));

  const runtime = p.get("runtime");
  if (runtime && runtime in RUNTIME_BUCKETS) out.filters.runtime = runtime;

  const lang = p.get("lang");
  if (LANGUAGES.includes(lang)) out.filters.language = lang;

  const sort = p.get("sort");
  if (sort && sort in SORTS) out.sort = sort;

  const mode = p.get("mode");
  if (mode && mode in PRESETS) out.mode = mode;

  return out;
}

/* ───────────────────────── persistence ───────────────────────── */

const isStringArray = (v) => Array.isArray(v) && v.every((x) => typeof x === "string");

/** @param {(id: string) => boolean} isKnown  true for curated ids and saved live-film snapshots */
export function loadWatchlist(isKnown) {
  const ids = load("watchlist", [], isStringArray);
  return [...new Set(ids)].filter(isKnown);
}

export const saveWatchlist = (ids) => save("watchlist", ids);

export function loadPrefs() {
  const prefs = load("prefs", {}, (v) => v && typeof v === "object");
  return {
    mode: prefs.mode in PRESETS ? prefs.mode : DEFAULT_MODE,
    sort: prefs.sort in SORTS && !SORTS[prefs.sort].searchOnly ? prefs.sort : DEFAULT_SORT,
  };
}

/** "Best match" only means something during a search, so it is never saved as the default sort. */
export const savePrefs = ({ mode, sort }) => save("prefs", { mode, sort: SORTS[sort]?.searchOnly ? DEFAULT_SORT : sort });

/**
 * Build the initial state with precedence: defaults < saved preferences < URL.
 * @param {{liveAvailable?: boolean}} opts  without a configured online catalogue, everyone gets the editor's picks
 */
export function initialState(isKnown, search = location.search, { liveAvailable = false } = {}) {
  const prefs = loadPrefs();
  const fromUrl = fromSearchParams(search);
  const source = liveAvailable ? "live" : "curated";
  const query = fromUrl.filters.query ?? "";
  const sort = fromUrl.sort ?? (query.trim() && liveAvailable ? defaultSortFor({ liveAvailable, query }) : prefs.sort);
  return {
    source,
    liveAvailable,
    view: fromUrl.view ?? "discover",
    mode: fromUrl.mode ?? prefs.mode,
    sort,
    filters: { ...DEFAULT_FILTERS, genres: [], ...fromUrl.filters },
    watchlist: loadWatchlist(isKnown),
    liveTick: 0,
  };
}
