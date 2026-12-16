/**
 * Filtering and sorting pipeline. These are pure functions with no DOM access.
 */

export const GENRES = Object.freeze(["Thriller", "Sci-Fi", "Action", "Drama", "Comedy", "Mystery", "Horror", "Romance"]);
export const LANGUAGES = Object.freeze(["English", "Bengali", "Hindi", "Korean", "Spanish", "Japanese"]);

export const SCORE_RANGE = Object.freeze({ min: 5, max: 9.5, step: 0.1 });

export const RUNTIME_BUCKETS = Object.freeze({
  all: { label: "All lengths", hint: "Any runtime", test: () => true },
  short: { label: "Short", hint: "Under 100 min", test: (r) => r < 100 },
  standard: { label: "Standard", hint: "100–120 min", test: (r) => r >= 100 && r <= 120 },
  epic: { label: "Epic", hint: "Over 120 min", test: (r) => r > 120 },
});

/**
 * Sort definitions. `get` returns the sort key; `null` keys always sort last.
 * `dir` is 1 for ascending and -1 for descending.
 */
export const SORTS = Object.freeze({
  score: { label: "Highest TrueScore", get: (m) => m.trueScore?.score ?? null, dir: -1 },
  imdb: { label: "Highest IMDb", get: (m) => m.ratings.imdb, dir: -1 },
  rt: { label: "Highest Rotten Tomatoes", get: (m) => m.ratings.rottenTomatoes, dir: -1 },
  mc: { label: "Highest Metacritic", get: (m) => m.ratings.metacritic, dir: -1 },
  runtime: { label: "Shortest runtime", get: (m) => m.runtime || null, dir: 1 },
  year: { label: "Newest release", get: (m) => m.year, dir: -1 },
  // Live catalogue only: keeps TMDB's popularity order (curated films have no popularity value).
  popular: { label: "Most popular", get: (m) => m.popularity ?? null, dir: -1, liveOnly: true },
  // Live search only: keeps TMDB's relevance order, so "interstellar" finds Interstellar first.
  relevance: { label: "Best match", get: (m) => m.rank ?? null, dir: 1, liveOnly: true, searchOnly: true },
});

export const DEFAULT_SORT = "score";

/** The sort that actually applies: a live-only or search-only sort falls back where it means nothing. */
export function effectiveSort(sort, { live = false, searching = false } = {}) {
  const s = SORTS[sort];
  if (!s || (s.liveOnly && !live) || (s.searchOnly && !searching)) return DEFAULT_SORT;
  return sort;
}

export const DEFAULT_FILTERS = Object.freeze({
  query: "",
  genres: Object.freeze([]),
  genreMode: "any", // "any" (OR) | "all" (AND)
  minScore: SCORE_RANGE.min,
  runtime: "all",
  language: "all",
});

/** Lower-case and strip diacritics, so "amelie" matches "Amélie" and "jose" matches "José". */
export function foldText(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export function matchesQuery(movie, query) {
  const q = foldText(query);
  if (!q) return true;
  return [movie.title, movie.originalTitle, movie.director].some((field) => field && foldText(field).includes(q));
}

export function matchesGenres(movie, genres, mode) {
  if (!genres.length) return true;
  return mode === "all" ? genres.every((g) => movie.genres.includes(g)) : genres.some((g) => movie.genres.includes(g));
}

/**
 * At its floor the slider means "any score", so films below 5.0 (and films with no
 * score) are not hidden behind a filter that looks inactive.
 */
export function matchesMinScore(movie, minScore) {
  if (minScore <= SCORE_RANGE.min) return true;
  const s = movie.trueScore?.score;
  return typeof s === "number" && s >= minScore - 1e-9;
}

export function matchesRuntime(movie, bucket) {
  if (!bucket || bucket === "all") return true;
  // A live film may have an unknown runtime. It only passes "All lengths", because null would otherwise coerce to 0 ("Short").
  if (typeof movie.runtime !== "number" || movie.runtime <= 0) return false;
  return (RUNTIME_BUCKETS[bucket] ?? RUNTIME_BUCKETS.all).test(movie.runtime);
}

export function matchesLanguage(movie, language) {
  return language === "all" || movie.language === language;
}

/**
 * Apply every filter. `skip` lets you leave out one facet, which is used for facet counts
 * ("how many results would I get if I added this genre?").
 */
export function filterMovies(movies, filters, { skip = null } = {}) {
  const f = { ...DEFAULT_FILTERS, ...filters };
  return movies.filter(
    (m) =>
      (skip === "query" || matchesQuery(m, f.query)) &&
      (skip === "genres" || matchesGenres(m, f.genres, f.genreMode)) &&
      (skip === "minScore" || matchesMinScore(m, f.minScore)) &&
      (skip === "runtime" || matchesRuntime(m, f.runtime)) &&
      (skip === "language" || matchesLanguage(m, f.language))
  );
}

/** Stable sort: nulls last, then title as the tie-breaker. Returns a new array. */
export function sortMovies(movies, key = DEFAULT_SORT) {
  const sort = SORTS[key] ?? SORTS[DEFAULT_SORT];
  return [...movies].sort((a, b) => {
    const va = sort.get(a);
    const vb = sort.get(b);
    const aNull = va === null || va === undefined;
    const bNull = vb === null || vb === undefined;
    if (aNull !== bNull) return aNull ? 1 : -1;
    if (!aNull && va !== vb) return (va - vb) * sort.dir;
    return a.title.localeCompare(b.title);
  });
}

/**
 * For each genre: how many films would match if that genre were the only one picked,
 * given all the other active filters. It drives the live counts on the genre pills.
 */
export function genreFacetCounts(movies, filters) {
  const base = filterMovies(movies, filters, { skip: "genres" });
  return Object.fromEntries(GENRES.map((g) => [g, base.filter((m) => m.genres.includes(g)).length]));
}

/** A list of active filters as {key, value, label}, used for the removable chips. */
export function activeFilterList(filters) {
  const f = { ...DEFAULT_FILTERS, ...filters };
  const out = [];
  if (f.query.trim()) out.push({ key: "query", value: f.query, label: `“${f.query.trim()}”` });
  for (const g of f.genres) out.push({ key: "genres", value: g, label: g });
  if (f.genres.length > 1 && f.genreMode === "all") out.push({ key: "genreMode", value: "all", label: "Match all genres" });
  if (f.minScore > SCORE_RANGE.min) out.push({ key: "minScore", value: f.minScore, label: `${f.minScore.toFixed(1)}+ TrueScore` });
  if (f.runtime !== "all") out.push({ key: "runtime", value: f.runtime, label: `${RUNTIME_BUCKETS[f.runtime].label} · ${RUNTIME_BUCKETS[f.runtime].hint}` });
  if (f.language !== "all") out.push({ key: "language", value: f.language, label: f.language });
  return out;
}

export const isFiltered = (filters) => activeFilterList(filters).length > 0;

/** Snap and clamp a slider value to the step grid; this avoids 7.499999 noise. */
export function clampScore(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return SCORE_RANGE.min;
  const clamped = Math.min(SCORE_RANGE.max, Math.max(SCORE_RANGE.min, n));
  return Math.round(clamped * 10) / 10;
}
