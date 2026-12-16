/**
 * OMDb client. OMDb returns IMDb, Rotten Tomatoes and Metacritic ratings in a single call per film.
 * - Results are cached in localStorage for 7 days (ratings change slowly), so repeat visits cost nothing.
 * - The client tracks a daily request count against the free tier's 1,000/day limit.
 * - Concurrent requests for the same film share one in-flight promise.
 */
import { load, save } from "../storage.js";
import { ApiError, isAbort } from "./errors.js";

const ENDPOINT = "https://www.omdbapi.com/";
const TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 3000;
export const DAILY_LIMIT = 1000;

const num = (v) => {
  const n = Number.parseFloat(String(v ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : null;
};

/** OMDb JSON → {imdb, rottenTomatoes, metacritic}. Pure. "N/A" becomes null. */
export function parseOmdb(json) {
  const rt = (json?.Ratings ?? []).find((r) => r.Source === "Rotten Tomatoes")?.Value;
  const imdb = json?.imdbRating && json.imdbRating !== "N/A" ? num(json.imdbRating) : null;
  const rtScore = rt ? num(rt) : null;
  const mc = json?.Metascore && json.Metascore !== "N/A" ? num(json.Metascore) : null;
  return {
    imdb: imdb !== null && imdb > 0 && imdb <= 10 ? imdb : null,
    rottenTomatoes: rtScore !== null ? Math.round(rtScore) : null,
    metacritic: mc !== null ? Math.round(mc) : null,
  };
}

/* ───────────────────────── cache + quota ───────────────────────── */

let cache = load("omdb-cache", {}, (v) => v && typeof v === "object");
let flushTimer;
function persistCache() {
  clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    const entries = Object.entries(cache);
    if (entries.length > MAX_ENTRIES) {
      entries.sort((a, b) => b[1].t - a[1].t); // keep the most recent
      cache = Object.fromEntries(entries.slice(0, MAX_ENTRIES));
    }
    save("omdb-cache", cache);
  }, 400);
}

const today = () => new Date().toISOString().slice(0, 10);
export function usage() {
  const u = load("omdb-usage", null, (v) => v && typeof v.day === "string" && Number.isInteger(v.count));
  return u && u.day === today() ? u : { day: today(), count: 0, exhausted: false };
}
function bumpUsage(patch = {}) {
  const u = usage();
  save("omdb-usage", { ...u, count: u.count + 1, ...patch });
}

export function cachedRatings(imdbId) {
  const hit = cache[imdbId];
  return hit && Date.now() - hit.t < TTL_MS ? hit.r : null;
}

/* ───────────────────────── fetch ───────────────────────── */

const inflight = new Map();

/**
 * @returns {Promise<{imdb: number|null, rottenTomatoes: number|null, metacritic: number|null}>}
 */
export function fetchRatings(imdbId, key, signal) {
  const hit = cachedRatings(imdbId);
  if (hit) return Promise.resolve(hit);
  if (!key) return Promise.reject(new ApiError("Add an OMDb API key to load ratings.", { source: "omdb", kind: "auth" }));
  if (usage().exhausted) return Promise.reject(new ApiError("OMDb's daily limit is used up. New ratings load again tomorrow.", { source: "omdb", kind: "quota" }));
  if (inflight.has(imdbId)) return inflight.get(imdbId);

  const p = (async () => {
    let res;
    try {
      res = await fetch(`${ENDPOINT}?i=${encodeURIComponent(imdbId)}&apikey=${encodeURIComponent(key)}`, { signal });
    } catch (err) {
      if (isAbort(err)) throw err;
      throw new ApiError("Can't reach OMDb.", { source: "omdb", kind: "network" });
    }
    const json = await res.json().catch(() => ({}));
    if (json.Response === "False") {
      const msg = String(json.Error ?? "");
      if (/limit/i.test(msg)) { bumpUsage({ exhausted: true }); throw new ApiError("OMDb's daily limit is used up. New ratings load again tomorrow.", { source: "omdb", kind: "quota" }); }
      if (/key/i.test(msg)) throw new ApiError("OMDb rejected the API key.", { source: "omdb", kind: "auth", status: res.status });
      bumpUsage();
      const empty = { imdb: null, rottenTomatoes: null, metacritic: null };
      cache[imdbId] = { r: empty, t: Date.now() };
      persistCache();
      return empty; // OMDb has no record of the film: honest nulls
    }
    if (!res.ok) throw new ApiError(`OMDb error ${res.status}.`, { source: "omdb", kind: "server", status: res.status });
    bumpUsage();
    const ratings = parseOmdb(json);
    cache[imdbId] = { r: ratings, t: Date.now() };
    persistCache();
    return ratings;
  })().finally(() => inflight.delete(imdbId));

  inflight.set(imdbId, p);
  return p;
}

/** Validate a key with a known film (Inception). Used by the API-key settings form. */
export async function pingOmdb(key) {
  const res = await fetch(`${ENDPOINT}?i=tt1375666&apikey=${encodeURIComponent(key)}`);
  const json = await res.json().catch(() => ({}));
  if (json.Response === "False") throw new ApiError(json.Error || "OMDb rejected the key.", { source: "omdb", kind: "auth" });
  return true;
}
