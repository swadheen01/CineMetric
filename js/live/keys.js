/**
 * API keys for the online catalogue, supplied once by whoever runs the site (see js/config.js).
 * Visitors never see or enter keys. Without them, the app serves its bundled top-rated films.
 *
 * js/config.local.js (git-ignored) overrides js/config.js, so real keys never end up in the repository.
 */
import * as shared from "../config.js";

const local = await import("../config.local.js").catch(() => ({}));

const pick = (name) => String(local[name] || shared[name] || "").trim();

export const getKeys = () => ({ tmdb: pick("TMDB_KEY"), omdb: pick("OMDB_KEY") });

/** True when the online catalogue can run. */
export const hasKeys = () => {
  const k = getKeys();
  return Boolean(k.tmdb && k.omdb);
};
