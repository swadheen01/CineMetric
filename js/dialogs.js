/**
 * Overlays: the movie detail dialog, the "Surprise me" spotlight and toasts.
 * They are built on the native <dialog> element, which provides the focus trap, Esc to close,
 * top-layer stacking and inert page content. This module adds animated close,
 * backdrop-click dismissal and focus return.
 */
import { PRESETS, SOURCES, SOURCE_META, formatScore, formatRaw, scoreAllPresets } from "./scoring.js";
import { esc, icon, ring, posterMarkup, posterSrc, formatRuntime, divergenceBadge } from "./render.js";

export const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ───────────────────────── dialog behaviour ───────────────────────── */

const openers = new WeakMap();

export function setupDialog(dialog, { onClose } = {}) {
  // Esc: run the animated close instead of an instant one.
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); closeDialog(dialog); });
  // A click on the backdrop has the <dialog> itself as its target.
  dialog.addEventListener("click", (e) => { if (e.target === dialog) closeDialog(dialog); });
  dialog.addEventListener("close", () => {
    dialog.classList.remove("is-closing");
    onClose?.();
    const opener = openers.get(dialog);
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  });
}

export function openDialog(dialog, opener = document.activeElement) {
  openers.set(dialog, opener);
  dialog.classList.remove("is-closing");
  if (!dialog.open) dialog.showModal();
  dialog.querySelector(".dialog__body")?.scrollTo(0, 0);
}

export function closeDialog(dialog) {
  if (!dialog.open || dialog.classList.contains("is-closing")) return;
  if (prefersReducedMotion()) return dialog.close();
  dialog.classList.add("is-closing");
  dialog.addEventListener("animationend", () => dialog.close(), { once: true });
}

/* ───────────────────────── detail view ───────────────────────── */

function breakdownRows(movie) {
  const ts = movie.trueScore;
  return SOURCES.map((s, i) => {
    const meta = SOURCE_META[s];
    const n = ts.normalized[s];
    if (n === null) {
      return `<div class="brow is-missing">
        <span class="brow__name"><i class="dot dot--${s}"></i>${meta.label}</span>
        <span class="brow__raw">No score</span>
        <span class="brow__bar"></span>
        <span class="brow__math">Not published for this film. Its weight is shared among the other sources.</span>
      </div>`;
    }
    const w = ts.effectiveWeights[s] ?? 0;
    const c = ts.contributions[s] ?? 0;
    return `<div class="brow">
      <span class="brow__name"><i class="dot dot--${s}"></i>${meta.label}</span>
      <span class="brow__raw"><strong>${formatRaw(s, movie.ratings)}</strong> → ${n.toFixed(2)}</span>
      <span class="brow__bar"><span class="brow__fill" style="--v:${n};--c:var(--src-${s});--d:${i * 80}ms"></span></span>
      <span class="brow__math">${n.toFixed(2)} × ${(w * 100).toFixed(0)}% weight = <strong>+${c.toFixed(2)}</strong> points</span>
    </div>`;
  }).join("");
}

const STATUS_NOTES = {
  quota: "OMDb's free daily limit has been reached, so this film's ratings couldn't be loaded. They will load tomorrow, and cached films are unaffected.",
  error: "Ratings for this film couldn't be loaded from OMDb right now. Reopen it later to try again.",
  unavailable: "This film has no IMDb record yet, so there are no ratings to combine. New and regional releases often look like this.",
};

function missingNote(movie, mode) {
  const { missing, coverage } = movie.trueScore;
  if (STATUS_NOTES[movie.ratingsStatus] && coverage === 0) {
    return `<p class="note">${icon("split")}<span>${STATUS_NOTES[movie.ratingsStatus]}</span></p>`;
  }
  if (coverage === 0) {
    return `<p class="note">${icon("split")}<span>No platform has published a score for this film yet, so no TrueScore can be computed. No value is invented.</span></p>`;
  }
  if (!missing.length) return "";
  const names = missing.map((s) => SOURCE_META[s].label);
  const share = missing.reduce((sum, s) => sum + PRESETS[mode].weights[s], 0);
  const others = SOURCES.filter((s) => !missing.includes(s)).map((s) => SOURCE_META[s].label);
  return `<p class="note">${icon("split")}<span>${names.join(" and ")} ${missing.length > 1 ? "have" : "has"} no published score for this film, so ${missing.length > 1 ? "their" : "its"} ${(share * 100).toFixed(0)}% share was redistributed proportionally to ${others.join(" and ")}. No value is invented.</span></p>`;
}

function divergencePanel(movie) {
  const d = movie.divergence;
  if (!d) {
    return `<p class="diverge__verdict">There is not enough critic data to compare audiences with critics for this film.</p>`;
  }
  const abs = Math.abs(d.gap).toFixed(1);
  const verdict = Math.abs(d.gap) < 0.3
    ? "Audiences and critics <strong>broadly agree</strong>."
    : d.gap > 0
      ? `Audiences rate it <strong>${abs} points higher</strong> than critics.`
      : `Critics rate it <strong>${abs} points higher</strong> than audiences.`;
  return `<div class="diverge">
    <div class="diverge__row"><span>${icon("users")}Audience</span><span class="diverge__bar"><i style="--v:${d.audience};--c:var(--audience)"></i></span><output>${d.audience.toFixed(1)}</output></div>
    <div class="diverge__row"><span>${icon("feather")}Critics</span><span class="diverge__bar"><i style="--v:${d.critics};--c:var(--critics)"></i></span><output>${d.critics.toFixed(1)}</output></div>
    <p class="diverge__verdict">${verdict} ${divergenceBadge(d)}</p>
  </div>`;
}

/**
 * @param {object} movie  scored movie for the current mode
 * @param {{mode: string, saved: boolean}} ctx
 */
export function detailMarkup(movie, { mode, saved }) {
  const src = movie.backdrop ?? posterSrc(movie);
  const all = scoreAllPresets(movie.ratings);
  // Live films usually come with TMDB's official trailer id. Otherwise fall back to a YouTube search.
  const trailer = movie.trailerKey
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(movie.trailerKey)}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${movie.title} ${movie.year ?? ""} official trailer`)}`;
  const coverage = movie.trueScore.coverage;

  return `<article class="detail" data-id="${movie.id}">
    ${src ? `<div class="detail__backdrop" style="background-image:url('${esc(src)}')"></div>` : ""}
    <button class="icon-btn dialog__close" type="button" data-action="close-dialog" aria-label="Close details">${icon("close")}</button>

    <header class="detail__hero">
      <div class="detail__poster">${posterMarkup(movie, "", { eager: true })}</div>
      <div class="detail__main">
        <p class="eyebrow">${esc(movie.language)} · ${movie.year ?? "Year n/a"} · ${formatRuntime(movie.runtime)}${movie.live ? ` · <span class="live-tag">Live</span>` : ""}</p>
        <h2 class="detail__title" id="detail-title">${esc(movie.title)}</h2>
        ${movie.originalTitle ? `<p class="detail__original" lang="${langCode(movie.language)}">${esc(movie.originalTitle)}</p>` : ""}
        <ul class="detail__genres" aria-label="Genres">${movie.genres.map((g) => `<li class="tag">${esc(g)}</li>`).join("")}</ul>
        <p class="detail__synopsis">${esc(movie.synopsis)}</p>
        <dl class="credits">
          <dt>Director</dt><dd>${esc(movie.director)}</dd>
          ${movie.cast?.length ? `<dt>Starring</dt><dd>${movie.cast.map(esc).join(", ")}</dd>` : ""}
        </dl>
        <div class="detail__actions">
          <button class="btn btn--lg btn--save ${saved ? "" : "btn--accent"}" type="button" data-action="toggle-watch" data-id="${movie.id}" aria-pressed="${saved}">
            ${icon("bookmark")}<span>${saved ? "In your watchlist" : "Add to watchlist"}</span>
          </button>
          <a class="btn btn--lg btn--ghost" href="${trailer}" target="_blank" rel="noopener noreferrer">
            ${icon("play")}${movie.trailerKey ? "Watch trailer" : "Find trailer"}<span class="visually-hidden"> (opens YouTube in a new tab)</span>
          </a>
        </div>
      </div>
    </header>

    <div class="detail__panels">
      <section class="panel panel--span" aria-labelledby="bd-title">
        <h3 class="panel__title" id="bd-title">How the TrueScore is built <span class="badge badge--coverage">${coverage} of 3 sources</span></h3>
        <div class="breakdown">
          <div class="breakdown__score">
            ${ring(movie.trueScore.score, "xl")}
            <p class="breakdown__mode"><strong>${PRESETS[mode].label}</strong> TrueScore</p>
          </div>
          <div class="breakdown__rows">${breakdownRows(movie)}</div>
        </div>
        ${missingNote(movie, mode)}
      </section>

      <section class="panel" aria-labelledby="modes-title">
        <h3 class="panel__title" id="modes-title">Score under each mode</h3>
        <div class="modes">
          ${Object.entries(PRESETS).map(([key, p]) => `
            <button class="modes__tile" type="button" data-action="set-mode" data-mode="${key}" aria-pressed="${key === mode}">
              <small>${p.label}</small><strong>${formatScore(all[key])}</strong>
            </button>`).join("")}
        </div>
        <p class="modes__hint">Pick a mode to re-rank the whole catalogue.</p>
      </section>

      <section class="panel" aria-labelledby="dv-title">
        <h3 class="panel__title" id="dv-title">Audience vs critics</h3>
        ${divergencePanel(movie)}
      </section>
    </div>
  </article>`;
}

function langCode(language) {
  return { Korean: "ko", Japanese: "ja", Hindi: "hi", Bengali: "bn", Spanish: "es" }[language] ?? "en";
}

/* ───────────────────────── spotlight (Surprise me) ───────────────────────── */

let spotlightRun = 0;

export function spotlightMarkup(movie, { saved, poolSize }) {
  return `<div class="spotlight" data-id="${movie.id}">
    <button class="icon-btn dialog__close" type="button" data-action="close-dialog" aria-label="Close">${icon("close")}</button>
    <div class="spotlight__reel" data-reel aria-hidden="true"></div>
    <div class="spotlight__info">
      <p class="eyebrow">${icon("dice")} Tonight's pick</p>
      <h2 class="spotlight__title" id="spotlight-title" aria-live="polite">${esc(movie.title)}</h2>
      <p class="card__meta">${movie.year ?? "Year n/a"} · ${formatRuntime(movie.runtime)} · ${esc(movie.language)} · ${esc(movie.genres.join(", "))}</p>
      <div class="spotlight__score">${ring(movie.trueScore.score, "lg")}<small>TrueScore<br>${esc(movie.director)}</small></div>
      <p class="spotlight__synopsis">${esc(movie.synopsis)}</p>
      <div class="spotlight__actions">
        <button class="btn btn--accent" type="button" data-action="open" data-id="${movie.id}">Full breakdown ${icon("arrow-right")}</button>
        <button class="btn btn--ghost btn--save" type="button" data-action="toggle-watch" data-id="${movie.id}" aria-pressed="${saved}">${icon("bookmark")}<span>${saved ? "Saved" : "Save"}</span></button>
        <button class="btn btn--ghost" type="button" data-action="surprise" ${poolSize < 2 ? "disabled" : ""}>${icon("dice")}Roll again</button>
      </div>
      <p class="spotlight__pool">Picked at random from ${poolSize} film${poolSize === 1 ? "" : "s"} matching your filters.</p>
    </div>
  </div>`;
}

/**
 * Play the shuffle reel and then reveal the pick.
 * @param {HTMLElement} body  dialog body that already holds spotlightMarkup
 * @param {object[]} pool    candidate films (for the reel frames)
 * @param {object} pick
 */
export function playSpotlight(body, pool, pick) {
  const run = ++spotlightRun;
  const root = body.querySelector(".spotlight");
  const reel = body.querySelector("[data-reel]");
  const frame = (movie) => `<div class="spotlight__frame" data-id="${movie.id}">${posterMarkup(movie, "", { eager: true })}</div>`;
  const reveal = () => {
    reel.innerHTML = frame(pick);
    root.classList.add("is-revealed");
  };

  if (prefersReducedMotion() || pool.length < 3) return reveal();

  // Frames slow down like a wheel coming to rest.
  const others = pool.filter((m) => m.id !== pick.id).sort(() => Math.random() - 0.5).slice(0, 9);
  const delays = [55, 60, 70, 80, 95, 115, 140, 170, 210];
  let i = 0;
  const tick = () => {
    if (run !== spotlightRun) return; // cancelled by a new roll
    if (i >= others.length) return reveal();
    reel.innerHTML = frame(others[i]);
    setTimeout(tick, delays[i++] ?? 120);
  };
  tick();
}

export const cancelSpotlight = () => { spotlightRun++; };

/* ───────────────────────── toasts ───────────────────────── */

/**
 * Show a transient message with an optional action (for example Undo).
 * @param {HTMLElement} region  an aria-live container
 */
export function toast(region, message, { actionLabel, onAction, timeout = 5000 } = {}) {
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `<span>${esc(message)}</span>${actionLabel ? `<button class="toast__action" type="button">${esc(actionLabel)}</button>` : ""}`;
  region.append(el);
  // Keep at most three toasts on screen.
  while (region.children.length > 3) region.firstElementChild.remove();

  let timer;
  const dismiss = () => {
    clearTimeout(timer);
    if (!el.isConnected) return;
    if (prefersReducedMotion()) return el.remove();
    el.classList.add("is-leaving");
    el.addEventListener("animationend", () => el.remove(), { once: true });
  };
  el.querySelector(".toast__action")?.addEventListener("click", () => { onAction?.(); dismiss(); });
  // Pause the auto-dismiss while the pointer is over the toast or it has focus.
  const arm = () => { clearTimeout(timer); timer = setTimeout(dismiss, timeout); };
  el.addEventListener("mouseenter", () => clearTimeout(timer));
  el.addEventListener("mouseleave", arm);
  el.addEventListener("focusin", () => clearTimeout(timer));
  el.addEventListener("focusout", arm);
  arm();
  return dismiss;
}
