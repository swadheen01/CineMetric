/**
 * SITE OWNER SETUP: a one-time step, never shown to visitors.
 *
 * Two free API keys switch on the online catalogue: every film, updated daily, with search, posters,
 * cast, trailers and fresh IMDb / Rotten Tomatoes / Metacritic ratings.
 * Without keys the site still works and shows its bundled set of top-rated films.
 *
 *   TMDB_KEY  https://www.themoviedb.org/settings/api  (create a free account → API → "API Key")
 *             Either the short v3 "API Key" or the long v4 "API Read Access Token" works.
 *   OMDB_KEY  https://www.omdbapi.com/apikey.aspx      (choose FREE, then confirm the email)
 *             The free tier allows 1,000 rating lookups a day. Ratings are cached in each visitor's browser for 7 days.
 *
 * Where to put them:
 *   - Local development: create js/config.local.js (git-ignored, so keys are never committed) with
 *       export const TMDB_KEY = "…";
 *       export const OMDB_KEY = "…";
 *     Values there override the ones below.
 *   - A public deployment: fill in the values below on the deployed copy.
 *
 * Note: anything shipped to the browser can be read by anyone. TMDB permits client-side keys
 * (with attribution, which the footer provides). Once the backend exists, move both calls behind a
 * server endpoint (e.g. GET /api/movies) so the keys stay private and ratings are cached for all users.
 */
export const TMDB_KEY = "";
export const OMDB_KEY = "";
