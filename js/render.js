/**
 * Rendering: HTML templates and keyed DOM reconciliation for the grid.
 * It reads data and writes DOM, holds no app state of its own, and never mutates movies.
 */
import { SOURCES, SOURCE_META, formatScore, formatRaw, scoreTier } from "./scoring.js";
import { POSTERS } from "./posters.js";
import { icon } from "./icons.js";

/* ───────────────────────── helpers ───────────────────────── */

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ESC[c]);

export { icon } from "./icons.js";

export function formatRuntime(min) {
  if (typeof min !== "number" || min <= 0) return "Runtime n/a";
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}

/** Wrap case-insensitive matches of `query` in <mark>. The input is escaped first. */
export function highlight(text, query) {
  const safe = esc(text);
  const q = query?.trim();
  if (!q) return safe;
  const pattern = esc(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return safe.replace(new RegExp(`(${pattern})`, "gi"), "<mark>$1</mark>");
}

/** A live film carries its own poster URL. A curated film uses the downloaded local file. */
export const posterSrc = (movie) => movie?.poster ?? POSTERS[movie?.id] ?? null;

export const metaLine = (movie) =>
  `${movie.year ?? "Year n/a"} · ${formatRuntime(movie.runtime)} · ${esc(movie.language)}`;

/* ───────────────────────── generated poster art ───────────────────────── */

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * A deterministic, typographic poster for films without artwork. The same title always
 * gets the same colours, and every one shares the app's palette so none look out of place.
 */
export function posterArt(movie) {
  const h = hash(movie.id);
  const hue = h % 360;
  const hue2 = (hue + 40 + (h % 60)) % 360;
  const words = movie.title.replace(/[^\p{L}\p{N}\s]/gu, "").split(/\s+/).filter(Boolean);
  const initials = (words.length > 1 ? words[0][0] + words[1][0] : words[0]?.slice(0, 2) ?? "?").toUpperCase();
  const gid = `g${h.toString(36)}`;
  return `<svg class="poster-art" viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(movie.title)} poster artwork">
    <defs>
      <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="hsl(${hue} 45% 22%)"/>
        <stop offset="1" stop-color="hsl(${hue2} 55% 9%)"/>
      </linearGradient>
      <radialGradient id="${gid}r" cx="0.75" cy="0.15" r="0.8">
        <stop offset="0" stop-color="hsl(38 90% 62% / 0.35)"/>
        <stop offset="1" stop-color="hsl(38 90% 62% / 0)"/>
      </radialGradient>
    </defs>
    <rect width="200" height="300" fill="url(#${gid})"/>
    <rect width="200" height="300" fill="url(#${gid}r)"/>
    <circle cx="150" cy="70" r="88" fill="none" stroke="hsl(38 90% 70% / 0.12)" stroke-width="1"/>
    <circle cx="150" cy="70" r="58" fill="none" stroke="hsl(38 90% 70% / 0.10)" stroke-width="1"/>
    <text x="18" y="190" font-size="92" font-weight="600" fill="hsl(38 60% 92% / 0.92)" letter-spacing="-4">${esc(initials)}</text>
    <line x1="20" y1="214" x2="64" y2="214" stroke="hsl(38 90% 62%)" stroke-width="2"/>
    <text x="20" y="240" font-size="13" font-weight="600" fill="hsl(38 30% 92% / 0.9)" font-family="Inter, sans-serif">${esc(movie.title.length > 26 ? movie.title.slice(0, 25) + "…" : movie.title)}</text>
    <text x="20" y="258" font-size="10.5" fill="hsl(38 20% 85% / 0.6)" font-family="Inter, sans-serif" letter-spacing="1.5">${movie.year ?? ""} · ${esc(movie.language.toUpperCase())}</text>
  </svg>`;
}

/** Poster markup: the real image if there is one, otherwise the generated art. */
export function posterMarkup(movie, cls = "card__img", { eager = false } = {}) {
  const src = posterSrc(movie);
  if (!src) return posterArt(movie);
  return `<img class="${cls}" src="${esc(src)}" alt="${esc(movie.title)} poster" width="400" height="600" decoding="async" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>`;
}

/** Fade images in once decoded, and swap in generated art if a file is missing or broken. */
export function wireImages(root, lookup) {
  root.querySelectorAll("img.card__img:not([data-wired]), .detail__poster img:not([data-wired]), .spotlight__reel img:not([data-wired])").forEach((img) => {
    img.dataset.wired = "";
    const done = () => img.classList.add("is-loaded");
    if (img.complete && img.naturalWidth) done();
    else img.addEventListener("load", done, { once: true });
    img.addEventListener("error", () => {
      const movie = lookup(img.closest("[data-id]")?.dataset.id);
      if (movie) img.outerHTML = posterArt(movie);
    }, { once: true });
  });
}

/* ───────────────────────── score ring ───────────────────────── */

export function ring(score, size = "") {
  const tier = scoreTier(score);
  const pct = score == null ? 0 : Math.max(0, Math.min(100, score * 10));
  return `<div class="ring ${size ? `ring--${size}` : ""}" data-tier="${tier}">
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <circle class="ring__track" cx="20" cy="20" r="17.5"/>
      <circle class="ring__value" cx="20" cy="20" r="17.5" pathLength="100" style="stroke-dasharray:${pct.toFixed(1)} 100"/>
    </svg>
    <span class="ring__label">${formatScore(score)}</span>
  </div>`;
}

/* ───────────────────────── card ───────────────────────── */

export function divergenceBadge(d) {
  if (!d?.divisive) return "";
  return d.favours === "audience"
    ? `<span class="badge badge--audience" title="Audiences rate this ${Math.abs(d.gap).toFixed(1)} points higher than critics">${icon("users")}Audience pick</span>`
    : `<span class="badge badge--critics" title="Critics rate this ${Math.abs(d.gap).toFixed(1)} points higher than audiences">${icon("feather")}Critics' pick</span>`;
}

function sourcesRow(movie) {
  return SOURCES.map((s) => {
    const meta = SOURCE_META[s];
    const raw = movie.ratings[meta.raw];
    const missing = raw === null || raw === undefined;
    const value = missing ? "—" : s === "imdb" ? raw.toFixed(1) : s === "rt" ? `${raw}%` : raw;
    return `<span class="src src--${s} ${missing ? "is-missing" : ""}" title="${meta.label}: ${missing ? "no score" : formatRaw(s, movie.ratings)}"><span class="visually-hidden">${meta.label} </span>${value}</span>`;
  }).join("");
}

/** Build the card's inner HTML. Only the parts that change are re-rendered (see updateCard). */
function cardInner(movie, ctx) {
  const saved = ctx.watchlist.has(movie.id);
  const score = movie.trueScore.score;
  return `<article class="card" data-id="${movie.id}">
    <div class="card__media">
      ${posterMarkup(movie)}
      <div data-slot="ring">${ring(score)}</div>
      <div class="card__flag" data-slot="flag">${divergenceBadge(movie.divergence)}</div>
    </div>
    <div class="card__body">
      <h3 class="card__title"><button class="card__link" type="button" data-action="open" data-id="${movie.id}" data-slot="title">${highlight(movie.title, ctx.query)}</button></h3>
      <p class="card__meta" data-slot="meta">${metaLine(movie)}</p>
      <p class="card__meta" data-slot="director">${highlight(movie.director, ctx.query)}</p>
      <div class="sources" data-slot="sources">${sourcesRow(movie)}</div>
    </div>
    <button class="card__save" type="button" data-action="toggle-watch" data-id="${movie.id}" aria-pressed="${saved}" aria-label="${saved ? "Remove" : "Add"} ${esc(movie.title)} ${saved ? "from" : "to"} watchlist">${icon("bookmark")}</button>
  </article>`;
}

/** Everything a card displays that can change after it is created. */
const cardKey = (movie, ctx) =>
  [formatScore(movie.trueScore.score, 3), ctx.query, ctx.watchlist.has(movie.id), movie.runtime, movie.director,
    movie.ratings.imdb, movie.ratings.rottenTomatoes, movie.ratings.metacritic].join("|");

function updateCard(li, movie, ctx) {
  const key = cardKey(movie, ctx);
  if (li.dataset.key === key) return;
  li.dataset.key = key;

  li.querySelector('[data-slot="ring"]').innerHTML = ring(movie.trueScore.score);
  li.querySelector('[data-slot="flag"]').innerHTML = divergenceBadge(movie.divergence);
  li.querySelector('[data-slot="title"]').innerHTML = highlight(movie.title, ctx.query);
  li.querySelector('[data-slot="meta"]').innerHTML = metaLine(movie);
  li.querySelector('[data-slot="director"]').innerHTML = highlight(movie.director, ctx.query);
  li.querySelector('[data-slot="sources"]').innerHTML = sourcesRow(movie);
  const saved = ctx.watchlist.has(movie.id);
  const btn = li.querySelector(".card__save");
  btn.setAttribute("aria-pressed", String(saved));
  btn.setAttribute("aria-label", `${saved ? "Remove" : "Add"} ${movie.title} ${saved ? "from" : "to"} watchlist`);
}

/** id → <li>. Elements are reused across renders, so posters are not re-decoded and focus is kept. */
const cardCache = new Map();

/**
 * Reconcile the grid with the ordered movie list.
 * @param {HTMLElement} grid
 * @param {object[]} movies  already filtered and sorted
 * @param {{watchlist: Set<string>, query: string}} ctx
 */
export function renderGrid(grid, movies, ctx) {
  const nodes = movies.map((movie, i) => {
    let li = cardCache.get(movie.id);
    if (!li) {
      li = document.createElement("li");
      li.className = "grid__item";
      li.dataset.id = movie.id;
      li.style.viewTransitionName = `m-${movie.id}`;
      li.innerHTML = cardInner(movie, ctx);
      li.dataset.key = cardKey(movie, ctx);
      cardCache.set(movie.id, li);
    } else {
      updateCard(li, movie, ctx);
    }
    if (!li.isConnected) {
      // Play the entrance animation only when a card (re)appears, never when it is just reordered.
      li.classList.add("is-new");
      li.addEventListener("animationend", () => li.classList.remove("is-new"), { once: true });
    }
    li.style.setProperty("--i", i);
    return li;
  });

  // Move only the nodes that are out of place. Where Element.moveBefore exists (Chromium 133+),
  // a moved node keeps its focus and running animations.
  const keep = new Set(nodes);
  [...grid.children].forEach((child) => { if (!keep.has(child)) child.remove(); });
  nodes.forEach((li, i) => {
    const current = grid.children[i] ?? null;
    if (current === li) return;
    if (li.isConnected && typeof grid.moveBefore === "function") {
      try { grid.moveBefore(li, current); return; } catch { /* fall back to insertBefore below */ }
    }
    grid.insertBefore(li, current);
  });
}

/** Placeholder cards shown while a live page loads. */
export function skeletonCards(n) {
  return Array.from({ length: n }, (_, i) =>
    `<li class="grid__item grid__item--skeleton" aria-hidden="true" style="--i:${i}"><div class="card"><div class="card__media"></div><div class="card__body"><span class="sk sk--title"></span><span class="sk"></span><span class="sk sk--short"></span></div></div></li>`
  ).join("");
}

/* ───────────────────────── small pieces ───────────────────────── */

export function chipsMarkup(list) {
  if (!list.length) return "";
  return (
    list.map((f) => `<li><span class="chip">${esc(f.label)}<button class="chip__x" type="button" data-action="remove-filter" data-key="${f.key}" data-value="${esc(String(f.value))}" aria-label="Remove filter: ${esc(f.label)}">${icon("close")}</button></span></li>`).join("") +
    (list.length > 1 ? `<li><button class="chip chip--clear" type="button" data-action="reset">Clear all</button></li>` : "")
  );
}
