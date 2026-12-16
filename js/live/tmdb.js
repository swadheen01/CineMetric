/**
 * TMDB client and normalizer. TMDB supplies discovery, search, posters, credits and trailers.
 * The parameter builders and normalizers are pure (and unit-tested). Only `request` touches the network.
 */
import { ApiError, isAbort, sleep } from "./errors.js";

const BASE = "https://api.themoviedb.org/3";
export const IMG_BASE = "https://image.tmdb.org/t/p/";

/** Our filter genres → TMDB genre ids. */
export const TMDB_GENRE_IDS = Object.freeze({
  Thriller: 53, "Sci-Fi": 878, Action: 28, Drama: 18, Comedy: 35, Mystery: 9648, Horror: 27, Romance: 10749,
});

/** Every TMDB movie genre id → display name (our names where they overlap). */
const GENRE_NAMES = {
  28: "Action", 12: "Adventure", 16: "Animation", 35: "Comedy", 80: "Crime", 99: "Documentary", 18: "Drama",
  10751: "Family", 14: "Fantasy", 36: "History", 27: "Horror", 10402: "Music", 9648: "Mystery", 10749: "Romance",
  878: "Sci-Fi", 10770: "TV Movie", 53: "Thriller", 10752: "War", 37: "Western",
};

/** Our language names → ISO 639-1 codes (TMDB `original_language`). */
export const TMDB_LANGUAGES = Object.freeze({
  English: "en", Bengali: "bn", Hindi: "hi", Korean: "ko", Spanish: "es", Japanese: "ja",
});
const LANGUAGE_BY_CODE = Object.fromEntries(Object.entries(TMDB_LANGUAGES).map(([name, code]) => [code, name]));

const displayNames = typeof Intl !== "undefined" && Intl.DisplayNames ? new Intl.DisplayNames(["en"], { type: "language" }) : null;
export function languageName(code) {
  if (!code) return "Unknown";
  if (LANGUAGE_BY_CODE[code]) return LANGUAGE_BY_CODE[code];
  try { return displayNames?.of(code) ?? code.toUpperCase(); } catch { return code.toUpperCase(); }
}

const RUNTIME_PARAMS = {
  all: {},
  short: { "with_runtime.lte": 99 },
  standard: { "with_runtime.gte": 100, "with_runtime.lte": 120 },
  epic: { "with_runtime.gte": 121 },
};

/**
 * How each app sort maps to a TMDB *server* order. Score-based sorts fetch from an acclaimed pool
 * (high average with a real vote count) and are then ranked by TrueScore on the client.
 */
const SERVER_SORT = {
  score: { sort_by: "vote_average.desc", "vote_count.gte": 1500 },
  imdb: { sort_by: "vote_average.desc", "vote_count.gte": 1500 },
  rt: { sort_by: "vote_average.desc", "vote_count.gte": 1500 },
  mc: { sort_by: "vote_average.desc", "vote_count.gte": 1500 },
  runtime: { sort_by: "popularity.desc", "vote_count.gte": 200 },
  year: { sort_by: "primary_release_date.desc", "vote_count.gte": 100 },
  popular: { sort_by: "popularity.desc", "vote_count.gte": 200 },
};

/**
 * Build /discover/movie params from the app's filters and sort. Pure.
 * Genre "all" mode joins ids with "," (AND), and "any" mode joins them with "|" (OR), as TMDB expects.
 */
export function discoverParams(filters, sort, { today = new Date().toISOString().slice(0, 10) } = {}) {
  const p = { include_adult: "false", include_video: "false", language: "en-US", ...(SERVER_SORT[sort] ?? SERVER_SORT.popular) };
  if (filters.genres?.length) {
    p.with_genres = filters.genres.map((g) => TMDB_GENRE_IDS[g]).filter(Boolean).join(filters.genreMode === "all" ? "," : "|");
  }
  if (filters.language && filters.language !== "all") {
    p.with_original_language = TMDB_LANGUAGES[filters.language];
    // Regional cinema has far fewer TMDB votes, so relax the vote floor or the pool is nearly empty.
    if (p["vote_count.gte"] > 50) p["vote_count.gte"] = filters.language === "English" ? p["vote_count.gte"] : 50;
  }
  Object.assign(p, RUNTIME_PARAMS[filters.runtime] ?? {});
  if (p.sort_by === "primary_release_date.desc") p["primary_release_date.lte"] = today;
  return p;
}

/** Normalize a /movie/{id}?append_to_response=credits,videos payload to the app's Movie shape. Pure. */
export function normalizeDetails(d) {
  const directors = (d.credits?.crew ?? []).filter((c) => c.job === "Director").map((c) => c.name);
  const videos = (d.videos?.results ?? []).filter((v) => v.site === "YouTube");
  const trailer = videos.find((v) => v.type === "Trailer" && v.official) ?? videos.find((v) => v.type === "Trailer") ?? videos[0];
  const year = /^\d{4}/.test(d.release_date ?? "") ? Number(d.release_date.slice(0, 4)) : null;
  return {
    id: `tmdb-${d.id}`,
    tmdbId: d.id,
    imdbId: d.imdb_id || null,
    title: d.title || d.original_title || "Untitled",
    originalTitle: d.original_title && d.original_title !== d.title ? d.original_title : null,
    year,
    genres: (d.genres ?? []).map((g) => GENRE_NAMES[g.id] ?? g.name),
    language: languageName(d.original_language),
    runtime: d.runtime > 0 ? d.runtime : null,
    director: directors.length ? directors.slice(0, 2).join(" & ") : "Unknown director",
    cast: (d.credits?.cast ?? []).slice(0, 3).map((c) => c.name),
    synopsis: d.overview?.trim() || "No synopsis available yet.",
    poster: d.poster_path ? `${IMG_BASE}w342${d.poster_path}` : null,
    backdrop: d.backdrop_path ? `${IMG_BASE}w780${d.backdrop_path}` : null,
    trailerKey: trailer?.key ?? null,
    popularity: typeof d.popularity === "number" ? d.popularity : null,
    ratings: { imdb: null, rottenTomatoes: null, metacritic: null },
    ratingsStatus: "pending",
    live: true,
  };
}

/* ───────────────────────── network ───────────────────────── */

async function request(path, params, key, signal) {
  if (!key) throw new ApiError("Add a TMDB API key to use the live catalogue.", { source: "tmdb", kind: "auth" });
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params ?? {})) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
  const headers = { accept: "application/json" };
  // A v4 read-access token is a JWT (starts with "eyJ"). A v3 key goes in the query string.
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;
  else url.searchParams.set("api_key", key);

  for (let attempt = 0; attempt < 3; attempt++) {
    let res;
    try {
      res = await fetch(url, { headers, signal });
    } catch (err) {
      if (isAbort(err)) throw err;
      throw new ApiError("Can't reach TMDB. Check your connection.", { source: "tmdb", kind: "network" });
    }
    if (res.ok) return res.json();
    if (res.status === 401) throw new ApiError("TMDB rejected the API key.", { source: "tmdb", kind: "auth", status: 401 });
    if (res.status === 404) throw new ApiError("Not found on TMDB.", { source: "tmdb", kind: "notfound", status: 404 });
    if (res.status === 429 || res.status >= 500) { await sleep(600 * (attempt + 1), signal); continue; }
    throw new ApiError(`TMDB error ${res.status}.`, { source: "tmdb", kind: "server", status: res.status });
  }
  throw new ApiError("TMDB is busy right now. Try again shortly.", { source: "tmdb", kind: "server" });
}

export const discover = (filters, sort, page, key, signal) => request("/discover/movie", { ...discoverParams(filters, sort), page }, key, signal);
export const search = (query, page, key, signal) => request("/search/movie", { query, page, include_adult: "false", language: "en-US" }, key, signal);
export const details = (tmdbId, key, signal) => request(`/movie/${tmdbId}`, { append_to_response: "credits,videos", language: "en-US" }, key, signal);
export const ping = (key) => request("/configuration", {}, key);
