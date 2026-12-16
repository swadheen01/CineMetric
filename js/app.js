/**
 * CineMetric entry point and controller.
 *
 * Flow:  DOM event → update(patch) → store → render(state)
 *                                         ↘ URL sync · localStorage · live catalogue query
 *
 * The logic lives in pure modules (scoring.js, filters.js, live/tmdb.js). This file only wires
 * events to state and state to the DOM.
 */
import { MOVIES, DATA_AS_OF } from "./movies.js";
import { PRESETS, scoreCatalog } from "./scoring.js";
import {
  GENRES, LANGUAGES, RUNTIME_BUCKETS, SORTS, SCORE_RANGE, DEFAULT_FILTERS, DEFAULT_SORT, effectiveSort,
  filterMovies, sortMovies, genreFacetCounts, activeFilterList, clampScore,
} from "./filters.js";
import { createStore, initialState, toSearchParams, fromSearchParams, saveWatchlist, savePrefs, defaultSortFor } from "./state.js";
import { renderGrid, chipsMarkup, wireImages, skeletonCards, esc, icon } from "./render.js";
import {
  setupDialog, openDialog, closeDialog, detailMarkup, spotlightMarkup,
  playSpotlight, cancelSpotlight, toast, prefersReducedMotion,
} from "./dialogs.js";
import { createLiveCatalog, libraryGet, libraryPut, libraryPrune } from "./live/catalog.js";
import { hasKeys } from "./live/keys.js";
import { mountAccountMenu } from "./auth/account-menu.js";

/** Whether the site owner has configured the online catalogue (js/config.js). Fixed for the page's lifetime. */
const LIVE_AVAILABLE = hasKeys();

/* ───────────────────────── DOM references ───────────────────────── */

const $ = (sel, root = document) => root.querySelector(sel);
const els = {
  header: $(".app-header"),
  main: $("#results"),
  search: $("#search"),
  searchForm: $("[data-search-form]"),
  filters: $("[data-filters]"),
  scrim: $(".scrim"),
  filtersFoot: $("[data-filters-foot]"),
  genrePills: $("[data-genre-pills]"),
  matchToggle: $(".match-toggle"),
  minScore: $("[data-min-score]"),
  minOutput: $("[data-min-output]"),
  runtime: $("[data-runtime]"),
  language: $("[data-language]"),
  sort: $("[data-sort]"),
  modeOptions: $("[data-mode-options]"),
  grid: $("[data-grid]"),
  banner: $("[data-live-banner]"),
  liveFooter: $("[data-live-footer]"),
  empty: $("[data-empty]"),
  emptyTitle: $("[data-empty-title]"),
  emptyText: $("[data-empty-text]"),
  emptyActions: $("[data-empty-actions]"),
  chips: $("[data-chips]"),
  count: $("[data-result-count]"),
  viewTitle: $("[data-view-title]"),
  eyebrow: $("[data-eyebrow]"),
  watchCount: $("[data-watchlist-count]"),
  filterCount: $("[data-filter-count]"),
  filtersToggle: $(".filters-toggle"),
  resetBtn: $('.filters__head [data-action="reset"]'),
  surpriseBtn: $('.app-header [data-action="surprise"]'),
  detail: $("[data-detail-dialog]"),
  detailBody: $("[data-detail-body]"),
  spotlight: $("[data-spotlight-dialog]"),
  spotlightBody: $("[data-spotlight-body]"),
  toasts: $("[data-toasts]"),
};

/* ───────────────────────── data access ───────────────────────── */

const BY_ID = new Map(MOVIES.map((m) => [m.id, m]));

/** Curated: score once per mode and cache the result. */
const scoreCache = new Map();
function scored(mode) {
  if (!scoreCache.has(mode)) {
    const list = scoreCatalog(MOVIES, PRESETS[mode].weights);
    scoreCache.set(mode, { list, byId: new Map(list.map((m) => [m.id, m])) });
  }
  return scoreCache.get(mode);
}

/** Live: re-score only when the loaded items or the mode change. */
let liveMemo = { items: null, mode: null, list: [] };
function liveScored(mode) {
  const { items } = live.get();
  if (liveMemo.items !== items || liveMemo.mode !== mode) liveMemo = { items, mode, list: scoreCatalog(items, PRESETS[mode].weights) };
  return liveMemo.list;
}

/** Raw (unscored) film from any source: curated, the loaded live page, or a saved snapshot. */
function rawMovie(id) {
  return BY_ID.get(id) ?? live.get().items.find((m) => m.id === id) ?? libraryGet(id);
}

/** Scored film for the given mode, from any source. */
function findMovie(id, mode) {
  if (BY_ID.has(id)) return scored(mode).byId.get(id);
  const fromLive = liveScored(mode).find((m) => m.id === id);
  if (fromLive) return fromLive;
  const snap = libraryGet(id);
  return snap ? scoreCatalog([snap], PRESETS[mode].weights)[0] : null;
}

const isKnown = (id) => BY_ID.has(id) || Boolean(libraryGet(id));

/* ───────────────────────── state ───────────────────────── */

const store = createStore(initialState(isKnown, location.search, { liveAvailable: LIVE_AVAILABLE }));

const live = createLiveCatalog({
  onChange: (_s, info) => update((s) => ({ liveTick: s.liveTick + 1 }), { history: "none", animate: Boolean(info.pageLoaded) }),
});

/** The user wants "All films" on the Discover tab. */
const isLiveDiscover = (state) => state.source === "live" && state.view === "discover";

/** The first page of the online catalogue failed (offline, or service down), so the bundled films stand in. */
const liveFellBack = (state) => isLiveDiscover(state) && live.get().page === 0 && Boolean(live.get().error);

/** Online results are actually on screen. */
const usingLive = (state) => isLiveDiscover(state) && !liveFellBack(state);

function derive(state) {
  const saved = new Set(state.watchlist);
  let base;
  if (state.view === "watchlist") base = state.watchlist.map((id) => findMovie(id, state.mode)).filter(Boolean);
  else base = usingLive(state) ? liveScored(state.mode) : scored(state.mode).list;

  const liveDiscover = usingLive(state);
  // In live search TMDB already matched the query (alternate titles included), so the client doesn't filter it again.
  const filtered = filterMovies(base, state.filters, { skip: liveDiscover ? "query" : null });
  const sortKey = sortFor(state);
  return {
    saved,
    base,
    sortKey,
    results: sortMovies(filtered, sortKey),
    // Facet counts only mean something over a complete catalogue, not over the pages loaded so far.
    facets: liveDiscover ? null : genreFacetCounts(base, state.filters),
    active: activeFilterList(state.filters),
  };
}

/**
 * The only way to change state.
 * @param {object|Function} patch
 * @param {{history?: "push"|"replace"|"none", animate?: boolean}} [meta]
 */
function update(patch, { history = "push", animate = true } = {}) {
  store.set((s) => withSearchSort(s, typeof patch === "function" ? patch(s) : patch), { history, animate });
}

/** The sort that applies to this state (a search-only sort means nothing outside a search, and so on). */
const sortFor = (state) => effectiveSort(state.sort, { live: usingLive(state), searching: Boolean(state.filters.query.trim()) });

/**
 * Like IMDb: starting a search in the online catalogue ranks by best match, and clearing it goes back
 * to TrueScore. A sort the visitor picked themselves (anything but the default) is left alone.
 */
function withSearchSort(prev, next) {
  if (!LIVE_AVAILABLE || !next.filters) return next;
  const was = prev.filters.query.trim();
  const now = next.filters.query.trim();
  const sort = next.sort ?? prev.sort;
  if (!was && now && sort === DEFAULT_SORT) return { ...next, sort: "relevance" };
  if (was && !now && sort === "relevance") return { ...next, sort: DEFAULT_SORT };
  return next;
}
const setFilters = (patch, meta) => update((s) => ({ filters: { ...s.filters, ...patch } }), meta);

/* ───────────────────────── one-time control setup ───────────────────────── */

function buildControls() {
  els.genrePills.innerHTML = GENRES.map((g) =>
    `<button class="pill" type="button" data-genre="${g}" aria-pressed="false">${g}<span class="pill__count" aria-hidden="true"></span></button>`
  ).join("");

  els.runtime.innerHTML = Object.entries(RUNTIME_BUCKETS).map(([key, b]) =>
    `<label class="seg__opt"><input type="radio" name="runtime" value="${key}"><span class="seg__box"><strong>${b.label}</strong><small>${b.hint}</small></span></label>`
  ).join("");

  els.language.insertAdjacentHTML("beforeend", LANGUAGES.map((l) => `<option value="${l}">${l}</option>`).join(""));
  els.sort.innerHTML = Object.entries(SORTS).map(([key, s]) => `<option value="${key}">${s.label}</option>`).join("");

  els.modeOptions.innerHTML = Object.entries(PRESETS).map(([key, p]) =>
    `<label class="mode__opt" title="${p.blurb}"><input type="radio" name="mode" value="${key}"><span>${p.label}</span></label>`
  ).join("");

  els.minScore.min = SCORE_RANGE.min;
  els.minScore.max = SCORE_RANGE.max;
  els.minScore.step = SCORE_RANGE.step;

  els.filtersFoot.textContent = LIVE_AVAILABLE
    ? "Ratings from IMDb, Rotten Tomatoes and Metacritic"
    : `Ratings as of ${new Date(`${DATA_AS_OF}-01T00:00:00`).toLocaleDateString("en", { month: "short", year: "numeric" })}`;
}

/* ───────────────────────── render ───────────────────────── */

function setChecked(container, name, value) {
  const input = container.querySelector(`input[name="${name}"][value="${CSS.escape(value)}"]`);
  if (input && !input.checked) input.checked = true;
}

function render(state, prev) {
  const { saved, base, results, facets, active, sortKey } = derive(state);
  const f = state.filters;
  const isWatchlist = state.view === "watchlist";
  const liveDiscover = usingLive(state);

  // Tabs and headings
  document.querySelectorAll(".tab[data-view]").forEach((tab) => {
    if (tab.dataset.view === state.view) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  });
  els.viewTitle.textContent = isWatchlist ? "Your watchlist" : "Discover";
  els.eyebrow.innerHTML = isWatchlist ? "Saved for later"
    : liveDiscover ? `<i class="live-dot" aria-hidden="true"></i>Updated daily`
    : "Top rated";
  document.title = isWatchlist ? `Watchlist (${saved.size}) · CineMetric` : "CineMetric · Movie Finder & TrueScore Engine";

  // Watchlist badge
  els.watchCount.textContent = saved.size;
  els.watchCount.classList.toggle("has-items", saved.size > 0);
  if (prev && prev.watchlist.length !== state.watchlist.length) {
    els.watchCount.classList.remove("bump");
    void els.watchCount.offsetWidth; // restart the animation
    els.watchCount.classList.add("bump");
  }

  // Controls follow state, which covers URL loads, back/forward and chip removal.
  if (document.activeElement !== els.search && els.search.value !== f.query) els.search.value = f.query;
  els.search.placeholder = liveDiscover ? "Search any film" : "Search title or director";
  els.genrePills.querySelectorAll(".pill").forEach((pill) => {
    const g = pill.dataset.genre;
    const on = f.genres.includes(g);
    const n = facets?.[g];
    pill.setAttribute("aria-pressed", String(on));
    pill.querySelector(".pill__count").textContent = n ?? "";
    pill.classList.toggle("is-empty", n === 0);
    pill.setAttribute("aria-label", n === undefined ? g : `${g}, ${n} film${n === 1 ? "" : "s"}`);
  });
  setChecked(els.matchToggle, "genreMode", f.genreMode);
  els.matchToggle.classList.toggle("is-disabled", f.genres.length < 2);

  if (Number(els.minScore.value) !== f.minScore) els.minScore.value = f.minScore;
  const fill = ((f.minScore - SCORE_RANGE.min) / (SCORE_RANGE.max - SCORE_RANGE.min)) * 100;
  els.minScore.style.setProperty("--fill", `${fill}%`);
  const anyScore = f.minScore <= SCORE_RANGE.min;
  els.minOutput.textContent = anyScore ? "Any score" : `${f.minScore.toFixed(1)}+`;
  els.minOutput.classList.toggle("is-any", anyScore);
  els.minScore.setAttribute("aria-valuetext", anyScore ? "Any score" : `${f.minScore.toFixed(1)} or higher`);

  setChecked(els.runtime, "runtime", f.runtime);
  if (els.language.value !== f.language) els.language.value = f.language;
  const searching = Boolean(f.query.trim());
  [...els.sort.options].forEach((o) => { const hide = effectiveSort(o.value, { live: liveDiscover, searching }) !== o.value; o.hidden = hide; o.disabled = hide; });
  const shownSort = sortFor(state);
  if (els.sort.value !== shownSort) els.sort.value = shownSort;

  // Score mode and weights visual
  setChecked(els.modeOptions, "mode", state.mode);
  els.modeOptions.style.setProperty("--mode-index", Object.keys(PRESETS).indexOf(state.mode));
  const w = PRESETS[state.mode].weights;
  for (const s of ["imdb", "rt", "mc"]) {
    $(`[data-weight="${s}"]`).style.setProperty("--w", w[s] * 100);
    $(`[data-weight-label="${s}"]`).textContent = `${Math.round(w[s] * 100)}%`;
  }

  // Active filters
  els.chips.innerHTML = chipsMarkup(active);
  els.resetBtn.hidden = active.length === 0;
  els.filterCount.hidden = active.length === 0;
  els.filterCount.textContent = active.length;

  // Count line (announced through aria-live)
  els.count.innerHTML = countLine(state, { saved, base, results, active, sortKey });

  // Grid
  renderGrid(els.grid, results, { watchlist: saved, query: liveDiscover ? "" : f.query });
  wireImages(els.grid, rawMovie);
  renderLive(state, results);
  renderEmpty(state, results, saved, active);

  // "Surprise me" draws from the current results
  els.surpriseBtn.disabled = results.length === 0;
  els.surpriseBtn.title = results.length ? `Pick a random film from ${results.length} results` : "No films match your filters";

  // Keep an open detail view in step (mode switch, watchlist toggle, ratings arriving)
  if (els.detail.open && openDetailId && (prev?.mode !== state.mode || prev?.watchlist !== state.watchlist || prev?.liveTick !== state.liveTick)) renderDetail();
  if (els.spotlight.open) syncSpotlightSave(saved);
}

function countLine(state, { saved, base, results, active, sortKey }) {
  const label = SORTS[sortKey].label;
  const sortLabel = label[0].toLowerCase() + label.slice(1);
  const modeLabel = PRESETS[state.mode].label;
  if (state.view === "watchlist") {
    if (saved.size === 0) return "Bookmark films to build your list.";
    return active.length
      ? `<strong>${results.length}</strong> of ${saved.size} saved films match your filters`
      : `<strong>${saved.size}</strong> saved film${saved.size === 1 ? "" : "s"} · ${modeLabel} TrueScore`;
  }
  if (usingLive(state)) {
    const s = live.get();
    if (s.page === 0) return "Finding films…";
    return `<strong>${results.length}</strong> loaded of ${s.totalResults.toLocaleString()} matching films · ranked by ${sortLabel}${sortKey === "score" ? ` (${modeLabel})` : ""}`;
  }
  return `<strong>${results.length}</strong> of ${base.length} films · sorted by ${sortLabel}${sortKey === "score" ? ` (${modeLabel})` : ""}`;
}

/** Live-only chrome: skeleton cards, the notice banner and the "Load more" footer. */
function renderLive(state) {
  const liveDiscover = usingLive(state);
  const s = live.get();
  els.grid.setAttribute("aria-busy", String(liveDiscover && s.loading));

  if (liveDiscover && s.loading) els.grid.insertAdjacentHTML("beforeend", skeletonCards(Math.max(4, Math.min(s.loadingCount || 20, 20))));

  // Visitors only see plain-language notes, never setup or quota details.
  // A failed first page means the bundled top-rated films are showing in its place.
  const banner = liveFellBack(state)
    ? { text: "We're having trouble loading the latest films. Here are some top-rated classics in the meantime.", retry: true }
    : liveDiscover && s.error && s.page > 0 ? { text: "We couldn't load more films just now.", retry: true }
    : liveDiscover && s.notice ? { text: "Some newer ratings are still on their way. Scores fill in as they arrive.", retry: false }
    : null;
  els.banner.hidden = !banner;
  if (banner) {
    els.banner.innerHTML = `${icon("info")}<span>${esc(banner.text)}</span>${banner.retry
      ? `<button class="btn btn--sm" type="button" data-action="live-retry">${icon("refresh")}Try again</button>` : ""}`;
  }

  els.liveFooter.hidden = !(liveDiscover && s.page > 0);
  if (!els.liveFooter.hidden) {
    els.liveFooter.innerHTML = `
      ${live.hasMore() ? `<button class="btn btn--lg" type="button" data-action="load-more" ${s.loading ? "disabled" : ""}>${s.loading ? "Loading…" : "Show more films"}</button>` : `<p>You've reached the end of these results.</p>`}
      <p class="live-footer__meta">Film data from TMDB · ratings via OMDb. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>`;
  }
}

function renderEmpty(state, results, saved, active) {
  const liveDiscover = usingLive(state);
  const liveWaiting = liveDiscover && live.get().loading && results.length === 0;
  const show = results.length === 0 && !liveWaiting;
  els.empty.hidden = !show;
  els.grid.hidden = show;
  if (!show) return;

  const actions = [];
  if (state.view === "watchlist" && saved.size === 0) {
    els.emptyTitle.textContent = "Your watchlist is empty";
    els.emptyText.textContent = "Tap the bookmark on any film to save it here. Your list stays in this browser between visits.";
    actions.push(`<button class="btn btn--accent" type="button" data-view="discover">Browse films</button>`);
  } else {
    els.emptyTitle.textContent = "No films match these filters";
    els.emptyText.textContent = state.view === "watchlist"
      ? `None of your ${saved.size} saved films pass the current filters.`
      : liveDiscover && live.hasMore()
        ? "None of the films loaded so far pass every filter. Load more, or loosen a filter."
        : "Try loosening a filter or two, or let us suggest the closest wider search.";
    const f = state.filters;
    if (liveDiscover && live.hasMore()) actions.push(`<button class="btn" type="button" data-action="load-more">Load more films</button>`);
    if (f.genres.length > 1 && f.genreMode === "all") actions.push(`<button class="btn" type="button" data-quick="genreMode">Match any genre instead</button>`);
    if (f.minScore > SCORE_RANGE.min) actions.push(`<button class="btn" type="button" data-quick="minScore">Remove the score minimum</button>`);
    if (active.length) actions.push(`<button class="btn btn--accent" type="button" data-action="reset">Clear all filters</button>`);
  }
  els.emptyActions.innerHTML = actions.join("");
}

/* ───────────────────────── side effects: URL, storage, live query ───────────────────────── */

function syncUrl(state, mode) {
  if (mode === "none") return;
  const qs = toSearchParams(state).toString().replaceAll("%2C", ","); // readable genre lists
  const target = qs ? `?${qs}` : "";
  if (target === location.search) return;
  history[mode === "replace" ? "replaceState" : "pushState"](null, "", target || location.pathname);
}

function persist(state, prev) {
  if (!prev || prev.watchlist !== state.watchlist) saveWatchlist(state.watchlist);
  if (!prev || prev.mode !== state.mode || prev.sort !== state.sort) savePrefs(state);
}

/** Ask the live catalogue for whatever the current filters need. It ignores no-op calls. */
function syncLive(state) {
  if (!LIVE_AVAILABLE || !isLiveDiscover(state)) return;
  live.query({ filters: state.filters, sort: sortFor(state) });
}

store.subscribe((state, prev, meta) => {
  const paint = () => render(state, prev);
  const canAnimate = meta.animate && "startViewTransition" in document && !prefersReducedMotion()
    && !document.hidden && !els.detail.open && !els.spotlight.open;
  if (canAnimate) {
    // Rapid clicks skip the previous transition. That is expected, so swallow the AbortError.
    // The DOM update callback still runs either way.
    const t = document.startViewTransition(paint);
    t.ready.catch(() => {});
    t.finished.catch(() => {});
  } else {
    paint();
  }
  syncUrl(state, meta.history);
  persist(state, prev);
  syncLive(state);
});

/* ───────────────────────── actions ───────────────────────── */

function toggleGenre(genre) {
  const { genres } = store.get().filters;
  setFilters({ genres: genres.includes(genre) ? genres.filter((g) => g !== genre) : [...genres, genre] });
}

function resetFilters() {
  // If the button that triggered the reset is about to disappear, move focus somewhere stable first.
  const losingFocus = document.activeElement?.closest("[data-chips], [data-empty], .filters__head");
  setFilters({ ...DEFAULT_FILTERS, genres: [] });
  if (losingFocus) els.main.focus({ preventScroll: true });
}

function removeFilter(key, value) {
  const f = store.get().filters;
  const patch = {
    query: { query: "" },
    genres: { genres: f.genres.filter((g) => g !== value) },
    genreMode: { genreMode: "any" },
    minScore: { minScore: SCORE_RANGE.min },
    runtime: { runtime: "all" },
    language: { language: "all" },
  }[key];
  if (patch) setFilters(patch);
  // The chip that had focus is gone, so move focus to a stable place.
  const next = els.chips.querySelector(".chip__x, .chip--clear");
  (next ?? els.main).focus({ preventScroll: true });
}

function toggleWatch(id) {
  const movie = rawMovie(id);
  if (!movie) return;
  const state = store.get();
  const index = state.watchlist.indexOf(id);
  const removing = index !== -1;
  if (!removing) libraryPut(movie); // keep a snapshot of live films so the watchlist works offline
  const next = removing ? state.watchlist.filter((x) => x !== id) : [...state.watchlist, id];
  update({ watchlist: next }, { history: "none", animate: state.view === "watchlist" });

  document.querySelectorAll(`.card__save[data-id="${CSS.escape(id)}"]`).forEach((b) => {
    b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
  });

  if (removing) {
    toast(els.toasts, `Removed “${movie.title}” from your watchlist`, {
      actionLabel: "Undo",
      onAction: () => {
        const list = store.get().watchlist.filter((x) => x !== id);
        list.splice(Math.min(index, list.length), 0, id);
        update({ watchlist: list }, { history: "none" });
      },
    });
  } else {
    toast(els.toasts, `Saved “${movie.title}”`, state.view === "watchlist" ? {} : {
      actionLabel: "View list",
      onAction: () => { closeAllDialogs(); update({ view: "watchlist" }); },
    });
  }
}

/* Detail dialog */
let openDetailId = null;

function renderDetail() {
  const state = store.get();
  const movie = findMovie(openDetailId, state.mode);
  if (!movie) return;
  // Re-rendering replaces the DOM, so keep scroll position and focus where they were.
  const scrollTop = els.detailBody.scrollTop;
  const active = document.activeElement;
  const focusKey = els.detailBody.contains(active) && active.dataset.action
    ? `[data-action="${active.dataset.action}"]${active.dataset.mode ? `[data-mode="${active.dataset.mode}"]` : ""}`
    : null;
  els.detailBody.innerHTML = detailMarkup(movie, { mode: state.mode, saved: state.watchlist.includes(movie.id) });
  wireImages(els.detailBody, rawMovie);
  els.detailBody.scrollTop = scrollTop;
  if (focusKey) els.detailBody.querySelector(focusKey)?.focus({ preventScroll: true });
}

function openDetail(id, opener) {
  if (!rawMovie(id)) return;
  if (els.spotlight.open) {
    // Hand over from the spotlight: return focus to whatever opened the spotlight.
    cancelSpotlight();
    els.spotlight.close();
    opener = document.activeElement;
  }
  openDetailId = id;
  renderDetail();
  openDialog(els.detail, opener);
  els.detailBody.querySelector(".dialog__close")?.focus();
}

/* Surprise me */
let lastPickId = null;

function surprise(opener) {
  const { results, saved } = derive(store.get());
  if (!results.length) {
    toast(els.toasts, "No films match your filters. Loosen them to roll.");
    return;
  }
  let pick;
  do pick = results[Math.floor(Math.random() * results.length)];
  while (results.length > 1 && pick.id === lastPickId);
  lastPickId = pick.id;

  els.spotlightBody.innerHTML = spotlightMarkup(pick, { saved: saved.has(pick.id), poolSize: results.length });
  if (!els.spotlight.open) openDialog(els.spotlight, opener);
  playSpotlight(els.spotlightBody, results, pick);
  els.spotlightBody.querySelector('[data-action="surprise"]')?.focus({ preventScroll: true });
}

function syncSpotlightSave(saved) {
  const btn = els.spotlightBody.querySelector(".btn--save");
  if (!btn) return;
  const on = saved.has(btn.dataset.id);
  btn.setAttribute("aria-pressed", String(on));
  btn.querySelector("span").textContent = on ? "Saved" : "Save";
}

function closeAllDialogs() {
  [els.detail, els.spotlight].forEach((d) => d.open && d.close());
}

/* Mobile filter drawer */
const drawerQuery = matchMedia("(max-width: 1023px)");

function openDrawer() {
  els.filters.classList.add("is-open");
  els.scrim.hidden = false;
  els.filtersToggle.setAttribute("aria-expanded", "true");
  els.main.inert = true;
  els.header.inert = true;
  els.filters.setAttribute("role", "dialog");
  els.filters.setAttribute("aria-modal", "true");
  requestAnimationFrame(() => els.filters.querySelector(".filters__close").focus());
}

function closeDrawer() {
  if (!els.filters.classList.contains("is-open")) return;
  els.filters.classList.remove("is-open");
  els.scrim.hidden = true;
  els.filtersToggle.setAttribute("aria-expanded", "false");
  els.main.inert = false;
  els.header.inert = false;
  els.filters.removeAttribute("role");
  els.filters.removeAttribute("aria-modal");
  if (drawerQuery.matches) els.filtersToggle.focus({ preventScroll: true });
}

drawerQuery.addEventListener("change", (e) => { if (!e.matches) closeDrawer(); });

/* ───────────────────────── event wiring ───────────────────────── */

document.addEventListener("click", (e) => {
  const view = e.target.closest("[data-view]");
  if (view) {
    if (view.tagName === "A") e.preventDefault(); // menu links switch view in place instead of reloading
    closeAllDialogs();
    if (store.get().view !== view.dataset.view) {
      update({ view: view.dataset.view });
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
    return;
  }

  const genre = e.target.closest("[data-genre]");
  if (genre) return toggleGenre(genre.dataset.genre);

  const quick = e.target.closest("[data-quick]");
  if (quick) {
    if (quick.dataset.quick === "genreMode") setFilters({ genreMode: "any" });
    if (quick.dataset.quick === "minScore") setFilters({ minScore: SCORE_RANGE.min });
    return;
  }

  const action = e.target.closest("[data-action]");
  if (!action) return;
  switch (action.dataset.action) {
    case "open": return openDetail(action.dataset.id, action);
    case "toggle-watch": return toggleWatch(action.dataset.id);
    case "surprise": return surprise(action);
    case "reset": return resetFilters();
    case "remove-filter": return removeFilter(action.dataset.key, action.dataset.value);
    case "close-dialog": return closeDialog(action.closest("dialog"));
    case "set-mode": return update({ mode: action.dataset.mode });
    case "open-filters": return openDrawer();
    case "close-filters": return closeDrawer();
    case "use-curated": return setSource("curated");
    case "load-more": return live.loadMore();
    case "live-retry":
      live.retry();
      return update((s) => ({ liveTick: s.liveTick + 1 }), { history: "none", animate: false });
  }
});

// Search: debounced, and replaceState so typing does not flood the browser history.
// In live mode the query goes to TMDB, so the delay is a little longer to save API calls.
let searchTimer;
els.search.addEventListener("input", () => {
  clearTimeout(searchTimer);
  const delay = usingLive(store.get()) ? 380 : 140;
  searchTimer = setTimeout(() => setFilters({ query: els.search.value.slice(0, 80) }, { history: "replace", animate: false }), delay);
});
els.searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  clearTimeout(searchTimer);
  setFilters({ query: els.search.value.slice(0, 80) }, { history: "replace", animate: false });
  els.main.focus({ preventScroll: true });
  els.main.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
});
els.search.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (els.search.value) {
    e.preventDefault();
    els.search.value = "";
    clearTimeout(searchTimer);
    setFilters({ query: "" }, { history: "replace", animate: false });
  } else {
    els.search.blur();
  }
});

els.matchToggle.addEventListener("change", (e) => setFilters({ genreMode: e.target.value }));
// Slider: update live while dragging, with no re-rank animation and replaceState for history.
els.minScore.addEventListener("input", () => setFilters({ minScore: clampScore(els.minScore.value) }, { history: "replace", animate: false }));
els.runtime.addEventListener("change", (e) => setFilters({ runtime: e.target.value }));
els.language.addEventListener("change", () => setFilters({ language: els.language.value }));
els.sort.addEventListener("change", () => update({ sort: els.sort.value }));
els.modeOptions.addEventListener("change", (e) => update({ mode: e.target.value }));

// Global keyboard shortcuts
document.addEventListener("keydown", (e) => {
  const typing = e.target.closest?.("input, textarea, select, [contenteditable]");
  const anyDialog = els.detail.open || els.spotlight.open;
  if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !anyDialog) {
    e.preventDefault();
    closeDrawer();
    els.search.focus();
    els.search.select();
  }
  if (e.key === "Escape" && els.filters.classList.contains("is-open")) closeDrawer();
});

// Back/forward: rebuild the view from the URL without pushing new history.
window.addEventListener("popstate", () => {
  const fromUrl = fromSearchParams(location.search);
  closeAllDialogs();
  update({
    view: fromUrl.view ?? "discover",
    mode: fromUrl.mode ?? "balanced",
    sort: fromUrl.sort ?? defaultSortFor({ liveAvailable: LIVE_AVAILABLE, query: fromUrl.filters.query ?? "" }),
    filters: { ...DEFAULT_FILTERS, genres: [], ...fromUrl.filters },
  }, { history: "none" });
});

// Another tab changed the watchlist, so stay in sync.
window.addEventListener("storage", (e) => {
  if (e.key !== "cinemetric:v1:watchlist") return;
  try {
    const ids = JSON.parse(e.newValue ?? "[]").filter(isKnown);
    update({ watchlist: ids }, { history: "none", animate: false });
  } catch { /* ignore malformed data */ }
});

setupDialog(els.detail, { onClose: () => { openDetailId = null; } });
setupDialog(els.spotlight, { onClose: cancelSpotlight });

/* ───────────────────────── boot ───────────────────────── */

buildControls();
libraryPrune(store.get().watchlist); // drop snapshots for films no longer saved
render(store.get(), null);
syncUrl(store.get(), "replace"); // normalize the URL (drops invalid params)
persist(store.get(), null);
syncLive(store.get());
mountAccountMenu($("[data-account]"));
document.documentElement.classList.add("is-ready");

// Exposed for debugging and for the live demo in DevTools.
Object.defineProperty(window, "cinemetric", { value: { store, scored, derive, live } });
