/**
 * Header account widget. Signed out, it shows a "Sign in" button. Signed in, it shows an avatar that
 * opens a menu following the ARIA menu-button pattern: arrow keys move, Esc closes, Tab leaves.
 */
import { currentUser, logout } from "./auth-service.js";
import { icon } from "../icons.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function hue(str) {
  let h = 0;
  for (const ch of String(str)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % 360;
}

export function initials(name) {
  const parts = String(name ?? "?").trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts.at(-1)[0] : "")).toUpperCase();
}

/** An avatar image, or initials on a colour derived from the user id when there is no image. */
export function avatarMarkup(user, cls = "avatar") {
  if (user?.avatar) return `<img class="${cls}" src="${esc(user.avatar)}" alt="" width="64" height="64">`;
  return `<span class="${cls} ${cls}--initials" style="--h:${hue(user?.id ?? user?.name)}" aria-hidden="true">${esc(initials(user?.name))}</span>`;
}

/**
 * @param {HTMLElement} root
 * @param {{base?: string}} opts  path prefix to the site root ("" on index.html, "../" inside /account/)
 */
export function mountAccountMenu(root, { base = "" } = {}) {
  if (!root) return;

  function render() {
    const user = currentUser();
    if (!user) {
      const here = base ? "" : `../index.html${location.search}`;
      root.innerHTML = `<a class="btn btn--ghost account__signin" href="${base}account/login.html${here ? `?next=${encodeURIComponent(here)}` : ""}">
        ${icon("user")}<span>Sign in</span></a>`;
      return;
    }
    root.innerHTML = `
      <button class="account__trigger" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="account-menu" aria-label="Account menu for ${esc(user.name)}">
        ${avatarMarkup(user)}
      </button>
      <div class="account__menu" id="account-menu" role="menu" aria-label="Account" hidden>
        <div class="account__who" role="none">
          ${avatarMarkup(user, "avatar avatar--md")}
          <span><strong>${esc(user.name)}</strong><small>@${esc(user.username)}</small></span>
        </div>
        <a class="account__item" role="menuitem" href="${base}account/profile.html">${icon("user")}Your profile</a>
        <a class="account__item" role="menuitem" href="${base}index.html?view=watchlist" ${base ? "" : 'data-view="watchlist"'}>${icon("bookmark")}Watchlist</a>
        <a class="account__item" role="menuitem" href="${base}account/profile.html#security">${icon("sliders")}Account settings</a>
        <hr class="account__sep" role="none">
        <button class="account__item" type="button" role="menuitem" data-signout>${icon("logout")}Sign out</button>
      </div>`;
  }

  const trigger = () => root.querySelector(".account__trigger");
  const menu = () => root.querySelector(".account__menu");
  const items = () => [...root.querySelectorAll('[role="menuitem"]')];

  function open(focusIndex = 0) {
    if (!menu()) return;
    menu().hidden = false;
    trigger().setAttribute("aria-expanded", "true");
    items()[focusIndex]?.focus();
  }
  function close(returnFocus = true) {
    if (!menu() || menu().hidden) return;
    menu().hidden = true;
    trigger().setAttribute("aria-expanded", "false");
    if (returnFocus) trigger().focus();
  }

  root.addEventListener("click", async (e) => {
    if (e.target.closest(".account__trigger")) return menu().hidden ? open() : close();
    if (e.target.closest("[data-signout]")) {
      close(false);
      await logout();
      location.href = `${base}account/login.html?signedout=1`;
      return;
    }
    if (e.target.closest('[role="menuitem"]')) close(false);
  });

  root.addEventListener("keydown", (e) => {
    const list = items();
    const i = list.indexOf(document.activeElement);
    if (e.target.closest(".account__trigger") && ["ArrowDown", "Enter", " "].includes(e.key) && menu()?.hidden) {
      e.preventDefault();
      return open(0);
    }
    if (!menu() || menu().hidden) return;
    if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); list[(i + 1) % list.length].focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
    else if (e.key === "Home") { e.preventDefault(); list[0].focus(); }
    else if (e.key === "End") { e.preventDefault(); list.at(-1).focus(); }
    else if (e.key === "Tab") close(false);
  });

  document.addEventListener("click", (e) => { if (!root.contains(e.target)) close(false); });
  addEventListener("cinemetric:auth", render);
  addEventListener("storage", (e) => { if (e.key?.startsWith("cinemetric:v1:auth")) render(); });
  render();
}
