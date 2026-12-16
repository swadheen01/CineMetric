/**
 * Shared bootstrap for the /account pages: the poster mosaic, password tools, social buttons and toasts.
 */
import { MOVIES } from "../movies.js";
import { POSTERS } from "../posters.js";
import { posterArt, esc } from "../render.js";
import { toast } from "../dialogs.js";
import { icon } from "../icons.js";
import { enhancePasswords } from "./form.js";
import { oauth, currentUser } from "./auth-service.js";

const ROOT = new URL("../../", import.meta.url); // the site root, wherever this page lives

export const rootUrl = (path) => new URL(path, ROOT).pathname;

export function notify(message, opts) {
  const region = document.querySelector("[data-toasts]");
  if (region) toast(region, message, opts);
}

/** The decorative drifting wall of posters on the left side of the auth pages. */
function buildMosaic(el) {
  const films = [...MOVIES].sort(() => Math.random() - 0.5);
  const cols = 4;
  const perCol = Math.ceil(films.length / cols);
  el.innerHTML = Array.from({ length: cols }, (_, c) => {
    const slice = films.slice(c * perCol, (c + 1) * perCol);
    // Each column holds its list twice, so translateY(-50%) loops with no visible seam.
    const tiles = [...slice, ...slice].map((m) =>
      POSTERS[m.id] ? `<img src="${rootUrl(POSTERS[m.id])}" alt="" loading="lazy" decoding="async">` : posterArt(m)
    ).join("");
    return `<div class="auth__col">${tiles}</div>`;
  }).join("");
}

/**
 * @param {{redirectIfSignedIn?: boolean}} opts  login and register send signed-in users to their profile
 */
export function initAuthPage({ redirectIfSignedIn = false } = {}) {
  if (redirectIfSignedIn && currentUser()) {
    location.replace("profile.html");
    return false;
  }
  const mosaic = document.querySelector("[data-mosaic]");
  if (mosaic) buildMosaic(mosaic);
  enhancePasswords();

  document.querySelectorAll("[data-oauth]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      try { await oauth(btn.dataset.oauth); }
      catch (err) { notify(err.message); }
      finally { btn.disabled = false; }
    });
  });
  return true;
}

/** Replace a card's content with a result screen (email sent, success, expired link…). */
export function showResult(card, { tone = "info", iconName = "mail", eyebrow = "", title, body, actions = "", extra = "" }) {
  card.innerHTML = `
    <div class="status-icon ${tone !== "info" ? `status-icon--${tone}` : ""}">${icon(iconName)}</div>
    <div class="auth__head">
      ${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ""}
      <h1 class="auth__title" tabindex="-1">${esc(title)}</h1>
      <p class="auth__lead">${body}</p>
    </div>
    ${extra}
    ${actions ? `<div class="auth-form">${actions}</div>` : ""}`;
  card.querySelector(".auth__title").focus();
}

export { esc, icon };
