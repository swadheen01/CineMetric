/**
 * Tests for the pure modules and the dataset. They have no dependencies and run in both:
 *   - the browser: open tests/index.html through the dev server
 *   - Node:        npm test
 */
import { MOVIES } from "../js/movies.js";
import { normalize, trueScore, divergence, PRESETS, scoreCatalog, scoreTier, formatScore, formatRaw } from "../js/scoring.js";
import {
  GENRES, LANGUAGES, RUNTIME_BUCKETS, DEFAULT_FILTERS, SCORE_RANGE,
  filterMovies, sortMovies, foldText, genreFacetCounts, activeFilterList, clampScore, effectiveSort,
} from "../js/filters.js";
import { toSearchParams, fromSearchParams, defaultSortFor } from "../js/state.js";

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

class AssertionError extends Error {}
const assert = (cond, msg = "assertion failed") => { if (!cond) throw new AssertionError(msg); };
const eq = (a, b, msg) => assert(Object.is(a, b), `${msg ?? "expected equal"}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
const close = (a, b, msg, eps = 1e-9) => assert(Math.abs(a - b) < eps, `${msg ?? "expected close"}: got ${a}, want ${b}`);
const deepEq = (a, b, msg) => eq(JSON.stringify(a), JSON.stringify(b), msg);

const BAL = PRESETS.balanced.weights;
const fixture = (over = {}) => ({
  id: "x", title: "X", originalTitle: null, year: 2000, genres: ["Drama"], language: "English",
  runtime: 110, director: "D", cast: [], synopsis: "", ratings: { imdb: 8, rottenTomatoes: 80, metacritic: 80 }, ...over,
});

/* ─────────────── scoring ─────────────── */

test("normalize: maps each scale onto 0–10", () => {
  deepEq(normalize({ imdb: 8.4, rottenTomatoes: 88, metacritic: 79 }), { imdb: 8.4, rt: 8.8, mc: 7.9 });
});

test("normalize: keeps missing values as null and never coerces them to 0", () => {
  deepEq(normalize({ imdb: 7, rottenTomatoes: null, metacritic: undefined }), { imdb: 7, rt: null, mc: null });
});

test("presets: every weight set sums to 1", () => {
  for (const [k, p] of Object.entries(PRESETS)) close(p.weights.imdb + p.weights.rt + p.weights.mc, 1, k);
});

test("trueScore: Balanced matches the proposal's formula", () => {
  const r = trueScore({ imdb: 8.8, rottenTomatoes: 87, metacritic: 74 }, BAL);
  close(r.score, 0.4 * 8.8 + 0.3 * 8.7 + 0.3 * 7.4, "Inception balanced");
  eq(r.coverage, 3);
});

test("trueScore: Audience and Critics presets use 60/20/20 and 20/40/40", () => {
  const ratings = { imdb: 6.6, rottenTomatoes: 30, metacritic: 35 };
  close(trueScore(ratings, PRESETS.audience.weights).score, 0.6 * 6.6 + 0.2 * 3 + 0.2 * 3.5);
  close(trueScore(ratings, PRESETS.critics.weights).score, 0.2 * 6.6 + 0.4 * 3 + 0.4 * 3.5);
});

test("trueScore: renormalizes weights when a source is missing", () => {
  const r = trueScore({ imdb: 8, rottenTomatoes: 90, metacritic: null }, BAL);
  close(r.effectiveWeights.imdb, 0.4 / 0.7);
  close(r.effectiveWeights.rt, 0.3 / 0.7);
  close(r.score, (0.4 * 8 + 0.3 * 9) / 0.7);
  eq(r.coverage, 2);
  deepEq(r.missing, ["mc"]);
});

test("trueScore: with only IMDb available, the score equals IMDb", () => {
  const r = trueScore({ imdb: 8.2, rottenTomatoes: null, metacritic: null }, BAL);
  close(r.score, 8.2);
  eq(r.coverage, 1);
});

test("trueScore: no sources gives a null score, not NaN or 0", () => {
  const r = trueScore({ imdb: null, rottenTomatoes: null, metacritic: null }, BAL);
  eq(r.score, null);
  eq(r.coverage, 0);
});

test("trueScore: contributions sum to the score", () => {
  const r = trueScore({ imdb: 7.3, rottenTomatoes: 90, metacritic: 87 }, PRESETS.critics.weights);
  close(Object.values(r.contributions).reduce((a, b) => a + b, 0), r.score);
});

test("divergence: flags audience favourites and critic darlings", () => {
  const venom = divergence({ imdb: 6.6, rottenTomatoes: 30, metacritic: 35 });
  eq(venom.divisive, true); eq(venom.favours, "audience");
  const babadook = divergence({ imdb: 6.8, rottenTomatoes: 98, metacritic: 86 });
  eq(babadook.divisive, true); eq(babadook.favours, "critics");
  const parasite = divergence({ imdb: 8.5, rottenTomatoes: 99, metacritic: 96 });
  eq(parasite.divisive, false);
});

test("divergence: null when either side is missing", () => {
  eq(divergence({ imdb: 8, rottenTomatoes: null, metacritic: null }), null);
});

test("scoreTier and format helpers", () => {
  eq(scoreTier(8.6), "elite"); eq(scoreTier(7.5), "great"); eq(scoreTier(6.1), "good"); eq(scoreTier(4.9), "low"); eq(scoreTier(null), "none");
  eq(formatScore(7.849), "7.8"); eq(formatScore(null), "—");
  eq(formatRaw("rt", { rottenTomatoes: 87 }), "87%"); eq(formatRaw("imdb", { imdb: 9 }), "9.0/10"); eq(formatRaw("mc", { metacritic: null }), "n/a");
});

/* ─────────────── filters & sorting ─────────────── */

const SAMPLE = scoreCatalog([
  fixture({ id: "a", title: "Alpha", genres: ["Horror", "Thriller"], runtime: 95, language: "Korean", director: "José Núñez" }),
  fixture({ id: "b", title: "Beta", genres: ["Horror"], runtime: 100, ratings: { imdb: 9, rottenTomatoes: 95, metacritic: 90 } }),
  fixture({ id: "c", title: "Gamma", genres: ["Thriller", "Drama"], runtime: 120, ratings: { imdb: 5, rottenTomatoes: 20, metacritic: 30 } }),
  fixture({ id: "d", title: "Delta", genres: ["Comedy"], runtime: 121, year: 2024, ratings: { imdb: 7, rottenTomatoes: null, metacritic: null } }),
], BAL);
const ids = (list) => list.map((m) => m.id).join(",");
const F = (over) => ({ ...DEFAULT_FILTERS, ...over });

test("filter: defaults return everything", () => eq(filterMovies(SAMPLE, F()).length, 4));
test("filter: genre ANY (OR)", () => eq(ids(filterMovies(SAMPLE, F({ genres: ["Horror", "Comedy"] }))), "a,b,d"));
test("filter: genre ALL (AND)", () => eq(ids(filterMovies(SAMPLE, F({ genres: ["Horror", "Thriller"], genreMode: "all" }))), "a"));

test("filter: runtime bucket edges (100 and 120 are standard, 121 is epic)", () => {
  eq(ids(filterMovies(SAMPLE, F({ runtime: "short" }))), "a");
  eq(ids(filterMovies(SAMPLE, F({ runtime: "standard" }))), "b,c");
  eq(ids(filterMovies(SAMPLE, F({ runtime: "epic" }))), "d");
});

test("filter: min score at the slider floor means 'any' and keeps low scorers", () => {
  eq(filterMovies(SAMPLE, F({ minScore: SCORE_RANGE.min })).length, 4);
});

test("filter: min score threshold is inclusive", () => {
  const b = SAMPLE.find((m) => m.id === "b").trueScore.score;
  assert(filterMovies(SAMPLE, F({ minScore: b })).some((m) => m.id === "b"), "inclusive at boundary");
});

test("filter: language", () => eq(ids(filterMovies(SAMPLE, F({ language: "Korean" }))), "a"));

test("filter: search is case- and accent-insensitive and matches the director", () => {
  eq(ids(filterMovies(SAMPLE, F({ query: "jose nunez" }))), "a");
  eq(ids(filterMovies(SAMPLE, F({ query: "  GAMMA " }))), "c");
  eq(foldText("Amélie"), "amelie");
});

test("filter: filters combine", () => eq(ids(filterMovies(SAMPLE, F({ genres: ["Thriller"], runtime: "standard" }))), "c"));

test("facets: genre counts ignore the genre filter but respect the others", () => {
  const counts = genreFacetCounts(SAMPLE, F({ genres: ["Comedy"], runtime: "short" }));
  eq(counts.Horror, 1); eq(counts.Comedy, 0);
});

test("sort: TrueScore descending, nulls last, title as tie-break", () => {
  eq(ids(sortMovies(SAMPLE, "score")), "b,a,d,c");
  eq(ids(sortMovies(SAMPLE, "rt")).slice(-1), "d");
  eq(ids(sortMovies(SAMPLE, "runtime")), "a,b,c,d");
  eq(ids(sortMovies(SAMPLE, "year")), "d,a,b,c");
});

test("sort: does not mutate its input", () => {
  const before = ids(SAMPLE);
  sortMovies(SAMPLE, "runtime");
  eq(ids(SAMPLE), before);
});

test("sort: best match keeps the source's order", () => {
  const films = [
    { title: "Interstellar Stella", rank: 1, ratings: {} },
    { title: "Interstellar", rank: 0, ratings: {} },
    { title: "Inside Interstellar", rank: 2, ratings: {} },
  ];
  eq(sortMovies(films, "relevance").map((m) => m.title).join("|"), "Interstellar|Interstellar Stella|Inside Interstellar");
});

test("sort: effectiveSort falls back where a sort means nothing", () => {
  eq(effectiveSort("relevance", { live: true, searching: true }), "relevance");
  eq(effectiveSort("relevance", { live: true, searching: false }), "score");
  eq(effectiveSort("relevance", { live: false, searching: true }), "score");
  eq(effectiveSort("popular", { live: true }), "popular");
  eq(effectiveSort("popular", { live: false }), "score");
  eq(effectiveSort("imdb"), "imdb");
  eq(effectiveSort("nonsense"), "score");
});

test("url: no catalogue switch in the URL", () => {
  eq(fromSearchParams("?src=picks").source, undefined);
  eq(toSearchParams({ source: "curated", liveAvailable: true, view: "discover", sort: "score", mode: "balanced", filters: { ...DEFAULT_FILTERS, genres: [] } }).toString(), "");
});

test("url: best match is the default while searching the online catalogue", () => {
  const base = { source: "live", liveAvailable: true, view: "discover", mode: "balanced", filters: { ...DEFAULT_FILTERS, genres: [], query: "interstellar" } };
  eq(toSearchParams({ ...base, sort: "relevance" }).toString(), "q=interstellar");
  eq(toSearchParams({ ...base, sort: "score" }).toString(), "q=interstellar&sort=score");
  eq(defaultSortFor({ liveAvailable: true, query: "x" }), "relevance");
  eq(defaultSortFor({ liveAvailable: false, query: "x" }), "score");
  eq(defaultSortFor({ liveAvailable: true, query: "  " }), "score");
});

test("activeFilterList and clampScore", () => {
  eq(activeFilterList(F()).length, 0);
  eq(activeFilterList(F({ genres: ["Horror"], minScore: 7.5 })).length, 2);
  eq(clampScore("7.4999"), 7.5); eq(clampScore(99), 9.5); eq(clampScore("abc"), 5);
});

/* ─────────────── URL round-trip ─────────────── */

test("url: state survives a round trip", () => {
  const state = { view: "watchlist", mode: "critics", sort: "year", filters: F({ query: "nolan", genres: ["Sci-Fi", "Thriller"], genreMode: "all", minScore: 7.5, runtime: "epic", language: "English" }) };
  const back = fromSearchParams(toSearchParams(state).toString());
  eq(back.view, "watchlist"); eq(back.mode, "critics"); eq(back.sort, "year");
  deepEq(back.filters, { query: "nolan", genres: ["Sci-Fi", "Thriller"], genreMode: "all", minScore: 7.5, runtime: "epic", language: "English" });
});

test("url: defaults produce an empty query string", () => {
  eq(toSearchParams({ view: "discover", mode: "balanced", sort: "score", filters: F() }).toString(), "");
});

test("url: invalid values are rejected", () => {
  const back = fromSearchParams("genres=Horror,Nope&min=42&runtime=forever&lang=Klingon&mode=evil&sort=x&view=admin");
  deepEq(back.filters, { genres: ["Horror"], minScore: 9.5 });
  eq(back.mode, undefined); eq(back.sort, undefined); eq(back.view, undefined);
});

/* ─────────────── dataset integrity ─────────────── */

test("data: 50+ films", () => assert(MOVIES.length >= 50, `only ${MOVIES.length}`));

test("data: ids are unique slugs", () => {
  const seen = new Set();
  for (const m of MOVIES) {
    assert(/^[a-z0-9-]+$/.test(m.id), `bad id ${m.id}`);
    assert(!seen.has(m.id), `duplicate id ${m.id}`);
    seen.add(m.id);
  }
});

test("data: every record matches the schema and its value ranges", () => {
  for (const m of MOVIES) {
    const where = ` (${m.id})`;
    assert(typeof m.title === "string" && m.title, "title" + where);
    assert(Number.isInteger(m.year) && m.year >= 1900 && m.year <= 2026, "year" + where);
    assert(Number.isInteger(m.runtime) && m.runtime > 30 && m.runtime < 400, "runtime" + where);
    assert(m.genres.length > 0 && m.genres.every((g) => GENRES.includes(g)), "genres" + where);
    assert(LANGUAGES.includes(m.language), "language" + where);
    assert(m.synopsis.length > 20, "synopsis" + where);
    const { imdb, rottenTomatoes: rt, metacritic: mc } = m.ratings;
    assert(imdb === null || (imdb >= 1 && imdb <= 10), "imdb range" + where);
    assert(rt === null || (Number.isInteger(rt) && rt >= 0 && rt <= 100), "rt range" + where);
    assert(mc === null || (Number.isInteger(mc) && mc >= 0 && mc <= 100), "mc range" + where);
    assert(imdb !== null || rt !== null || mc !== null, "at least one rating" + where);
  }
});

test("data: every language, genre and runtime bucket has enough films to demo", () => {
  for (const lang of LANGUAGES) {
    const n = MOVIES.filter((m) => m.language === lang).length;
    assert(n >= 6, `${lang} has only ${n}`);
  }
  for (const g of GENRES) {
    const n = MOVIES.filter((m) => m.genres.includes(g)).length;
    assert(n >= 6, `${g} has only ${n}`);
  }
  for (const [k, b] of Object.entries(RUNTIME_BUCKETS)) {
    const n = MOVIES.filter((m) => b.test(m.runtime)).length;
    assert(n >= 8, `runtime ${k} has only ${n}`);
  }
});

test("data: switching modes re-ranks the top 10 (divisive films exist)", () => {
  const top = (mode) => ids(sortMovies(scoreCatalog(MOVIES, PRESETS[mode].weights), "score").slice(0, 10));
  assert(top("audience") !== top("critics"), "audience and critics top-10 are identical");
  const divisive = scoreCatalog(MOVIES, BAL).filter((m) => m.divergence?.divisive);
  assert(divisive.some((m) => m.divergence.favours === "audience"), "no audience favourites");
  assert(divisive.some((m) => m.divergence.favours === "critics"), "no critic darlings");
});

/* ─────────────── runner ─────────────── */

export async function run() {
  const results = [];
  for (const t of tests) {
    try {
      await t.fn();
      results.push({ name: t.name, ok: true });
    } catch (err) {
      results.push({ name: t.name, ok: false, error: err.message });
    }
  }
  return results;
}
