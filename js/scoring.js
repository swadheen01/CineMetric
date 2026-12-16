/**
 * TrueScore engine. These are pure functions with no DOM access, so they can be tested in isolation.
 *
 * 1. normalize: map each platform's raw score onto a common 0–10 scale.
 * 2. trueScore: take the weighted mean over the sources that have a score,
 *    re-normalizing the weights so they still sum to 1 when a source is missing.
 */

/** Canonical source keys, in display order. */
export const SOURCES = /** @type {const} */ (["imdb", "rt", "mc"]);

export const SOURCE_META = Object.freeze({
  imdb: { label: "IMDb", short: "IMDb", raw: "imdb", max: 10, unit: "/10", side: "audience" },
  rt: { label: "Rotten Tomatoes", short: "RT", raw: "rottenTomatoes", max: 100, unit: "%", side: "critics" },
  mc: { label: "Metacritic", short: "MC", raw: "metacritic", max: 100, unit: "/100", side: "critics" },
});

/** @typedef {{imdb: number, rt: number, mc: number}} Weights */

export const PRESETS = Object.freeze({
  balanced: { label: "Balanced", blurb: "A fair blend of audiences and critics", weights: Object.freeze({ imdb: 0.4, rt: 0.3, mc: 0.3 }) },
  audience: { label: "Audience", blurb: "Leans on what general viewers think", weights: Object.freeze({ imdb: 0.6, rt: 0.2, mc: 0.2 }) },
  critics: { label: "Critics", blurb: "Leans on professional critical acclaim", weights: Object.freeze({ imdb: 0.2, rt: 0.4, mc: 0.4 }) },
});

export const DEFAULT_MODE = "balanced";

/** Audience-vs-critics gap (in points on a 10-point scale) at which a film is flagged as divisive. */
export const DIVISIVE_THRESHOLD = 1.5;

const isNum = (v) => typeof v === "number" && Number.isFinite(v);

/**
 * Convert raw platform ratings to a 0–10 scale. Missing values stay `null`.
 * @param {{imdb?: number|null, rottenTomatoes?: number|null, metacritic?: number|null}} ratings
 * @returns {{imdb: number|null, rt: number|null, mc: number|null}}
 */
export function normalize(ratings = {}) {
  return {
    imdb: isNum(ratings.imdb) ? ratings.imdb : null,
    rt: isNum(ratings.rottenTomatoes) ? ratings.rottenTomatoes / 10 : null,
    mc: isNum(ratings.metacritic) ? ratings.metacritic / 10 : null,
  };
}

/**
 * @typedef {Object} TrueScoreResult
 * @property {number|null} score            0–10, unrounded (round only for display)
 * @property {number} coverage              number of sources that contributed (0–3)
 * @property {string[]} missing             source keys with no score
 * @property {{imdb: number|null, rt: number|null, mc: number|null}} normalized
 * @property {Partial<Weights>} effectiveWeights  the weights actually applied (they sum to 1)
 * @property {Partial<Weights>} contributions     effectiveWeight × normalized, per source
 */

/**
 * Weighted TrueScore, renormalized over the available sources.
 * @param {Object} ratings raw ratings object from the dataset
 * @param {Weights} weights must be non-negative; they need not sum to 1
 * @returns {TrueScoreResult}
 */
export function trueScore(ratings, weights) {
  const normalized = normalize(ratings);
  const available = SOURCES.filter((s) => normalized[s] !== null && weights[s] > 0);
  const missing = SOURCES.filter((s) => normalized[s] === null);
  const weightSum = available.reduce((sum, s) => sum + weights[s], 0);

  if (available.length === 0 || weightSum <= 0) {
    return { score: null, coverage: 0, missing, normalized, effectiveWeights: {}, contributions: {} };
  }

  const effectiveWeights = {};
  const contributions = {};
  let score = 0;
  for (const s of available) {
    effectiveWeights[s] = weights[s] / weightSum;
    contributions[s] = effectiveWeights[s] * normalized[s];
    score += contributions[s];
  }
  return { score, coverage: available.length, missing, normalized, effectiveWeights, contributions };
}

/**
 * Audience (IMDb) vs critics (mean of RT and MC) on the 0–10 scale.
 * Positive `gap` means audiences like it more than critics do.
 * @returns {{audience: number, critics: number, gap: number, divisive: boolean, favours: "audience"|"critics"|null} | null}
 */
export function divergence(ratings) {
  const n = normalize(ratings);
  const critics = [n.rt, n.mc].filter((v) => v !== null);
  if (n.imdb === null || critics.length === 0) return null;
  const criticsAvg = critics.reduce((a, b) => a + b, 0) / critics.length;
  const gap = n.imdb - criticsAvg;
  const divisive = Math.abs(gap) >= DIVISIVE_THRESHOLD;
  return {
    audience: n.imdb,
    critics: criticsAvg,
    gap,
    divisive,
    favours: divisive ? (gap > 0 ? "audience" : "critics") : null,
  };
}

/** Visual tier for a score; it drives the colour treatment in the UI. */
export function scoreTier(score) {
  if (score === null || score === undefined) return "none";
  if (score >= 8.5) return "elite";
  if (score >= 7.5) return "great";
  if (score >= 6) return "good";
  return "low";
}

/** Display formatting. Rounding happens only here, never inside calculations. */
export function formatScore(score, digits = 1) {
  return isNum(score) ? score.toFixed(digits) : "—";
}

/** Format a raw platform value with its native unit, e.g. 87 → "87%". */
export function formatRaw(source, ratings) {
  const meta = SOURCE_META[source];
  const v = ratings[meta.raw];
  if (!isNum(v)) return "n/a";
  return source === "imdb" ? `${v.toFixed(1)}${meta.unit}` : `${v}${meta.unit}`;
}

/**
 * Attach computed scores to every movie. The result is a new array, and the input is not mutated.
 * @template T
 * @param {T[]} movies
 * @param {Weights} weights
 */
export function scoreCatalog(movies, weights) {
  return movies.map((movie) => ({
    ...movie,
    trueScore: trueScore(movie.ratings, weights),
    divergence: divergence(movie.ratings),
  }));
}

/** Score a single film under every preset (used by the detail view's "how modes change it" strip). */
export function scoreAllPresets(ratings) {
  return Object.fromEntries(
    Object.entries(PRESETS).map(([key, p]) => [key, trueScore(ratings, p.weights).score])
  );
}
