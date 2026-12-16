/**
 * Auth service: a MOCK backend that runs entirely in the browser.
 *
 * ┌───────────────────────────────────────────────────────────────────────────────┐
 * │ This file is the only one that changes when the real backend arrives.         │
 * │ Every page calls these async functions and never touches storage directly.    │
 * │ Replace each body with a fetch() to the matching endpoint and keep the names, │
 * │ arguments, return shapes and AuthError codes.                                 │
 * │                                                                               │
 * │   register           POST   /api/auth/register                                │
 * │   verifyEmail        POST   /api/auth/verify-email                            │
 * │   resendVerification POST   /api/auth/verify-email/resend                     │
 * │   login              POST   /api/auth/login        (sets an httpOnly cookie)  │
 * │   logout             POST   /api/auth/logout                                  │
 * │   currentUser        GET    /api/me                                           │
 * │   requestPasswordReset POST /api/auth/password/forgot                         │
 * │   checkResetToken    GET    /api/auth/password/reset/:token                   │
 * │   resetPassword      POST   /api/auth/password/reset                          │
 * │   updateProfile      PATCH  /api/me                                           │
 * │   changePassword     POST   /api/me/password                                  │
 * │   deleteAccount      DELETE /api/me                                           │
 * │   signOutEverywhere  POST   /api/me/sessions/revoke-all                       │
 * └───────────────────────────────────────────────────────────────────────────────┘
 *
 * The mock stores accounts in localStorage. Passwords are never stored in plain text: they are hashed
 * with PBKDF2-SHA256 and a random salt (WebCrypto). Even so, a browser is not a secure place for credentials,
 * so treat the mock as demo-only.
 */
import { validateEmail, validatePassword, validateName, validateUsername, validateBio } from "./validation.js";

const USERS_KEY = "cinemetric:v1:auth:users";
const SESSION_KEY = "cinemetric:v1:auth:session";
const LOCK_AFTER = 5;               // failed attempts
const LOCK_MS = 60_000;             // lockout window
const CODE_TTL = 15 * 60_000;       // verification code lifetime
const RESET_TTL = 30 * 60_000;      // reset link lifetime
const RESEND_COOLDOWN = 30_000;
const SESSION_TTL = { remember: 30 * 86_400_000, session: 12 * 3_600_000 };

/** Machine-readable error codes. The UI maps them to messages, the same way it will for the real API. */
export class AuthError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.name = "AuthError";
    this.code = code;
    Object.assign(this, extra);
  }
}

/* ───────────────────────── mock plumbing ───────────────────────── */

const latency = (ms = 450 + Math.random() * 350) => new Promise((r) => setTimeout(r, ms));
const readJSON = (store, key, fallback) => { try { return JSON.parse(store.getItem(key)) ?? fallback; } catch { return fallback; } };
const users = () => readJSON(localStorage, USERS_KEY, {});
const saveUsers = (u) => localStorage.setItem(USERS_KEY, JSON.stringify(u));
const normEmail = (e) => String(e ?? "").trim().toLowerCase();
const randomId = (bytes = 16) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
const randomCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));

async function hashPassword(password, saltB64) {
  const salt = saltB64 ? Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0)) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 120_000, hash: "SHA-256" }, key, 256);
  return { hash: b64(bits), salt: b64(salt) };
}

/** Constant-time comparison: it doesn't stop at the first differing character. */
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** The public view of a user. Secrets never leave the service. */
function publicUser(u) {
  if (!u) return null;
  const { passwordHash, salt, verifyCode, verifyExpires, resetToken, resetExpires, failedAttempts, lockedUntil, lastCodeSent, ...rest } = u;
  return rest;
}

function findByEmail(all, email) { return all[normEmail(email)] ?? null; }
function findById(all, id) { return Object.values(all).find((u) => u.id === id) ?? null; }

function readSession() {
  const s = readJSON(localStorage, SESSION_KEY, null) ?? readJSON(sessionStorage, SESSION_KEY, null);
  if (!s || s.expiresAt < Date.now()) return null;
  return s;
}

function writeSession(user, remember) {
  const session = { token: randomId(), userId: user.id, remember, createdAt: Date.now(), expiresAt: Date.now() + (remember ? SESSION_TTL.remember : SESSION_TTL.session) };
  clearSession();
  (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(session));
  dispatchEvent(new CustomEvent("cinemetric:auth", { detail: { signedIn: true } }));
  return session;
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

function issueCode(u) {
  u.verifyCode = randomCode();
  u.verifyExpires = Date.now() + CODE_TTL;
  u.lastCodeSent = Date.now();
  // A real backend emails the code. The mock logs it, and the verify page shows it in a demo notice.
  console.info(`[CineMetric demo] Verification code for ${u.email}: ${u.verifyCode}`);
}

/* ───────────────────────── public API ───────────────────────── */

/**
 * @param {{name: string, username: string, email: string, password: string, favoriteGenres?: string[], preferredMode?: string, marketing?: boolean}} input
 * @returns {Promise<{user: object, verificationRequired: true, demoCode: string}>}
 */
export async function register(input) {
  await latency();
  const errors = {
    name: validateName(input.name),
    username: validateUsername(input.username),
    email: validateEmail(input.email),
    password: validatePassword(input.password),
  };
  const fieldErrors = Object.fromEntries(Object.entries(errors).filter(([, v]) => v));
  if (Object.keys(fieldErrors).length) throw new AuthError("VALIDATION", "Please fix the highlighted fields.", { fieldErrors });

  const all = users();
  const email = normEmail(input.email);
  if (all[email]) throw new AuthError("EMAIL_TAKEN", "An account with this email already exists.", { fieldErrors: { email: "An account with this email already exists." } });
  if (Object.values(all).some((u) => u.username === input.username.trim())) {
    throw new AuthError("USERNAME_TAKEN", "That username is taken.", { fieldErrors: { username: "That username is taken. Try another." } });
  }

  const { hash, salt } = await hashPassword(input.password);
  const user = {
    id: `u_${randomId(8)}`,
    name: input.name.trim(),
    username: input.username.trim(),
    email,
    passwordHash: hash,
    salt,
    verified: false,
    createdAt: Date.now(),
    avatar: null,
    bio: "",
    favoriteGenres: input.favoriteGenres ?? [],
    preferredMode: input.preferredMode ?? "balanced",
    marketing: Boolean(input.marketing),
    failedAttempts: 0,
    lockedUntil: 0,
  };
  issueCode(user);
  all[email] = user;
  saveUsers(all);
  return { user: publicUser(user), verificationRequired: true, demoCode: user.verifyCode };
}

/** @returns {Promise<{user: object}>} Verifies the email and signs the user in. */
export async function verifyEmail(email, code) {
  await latency();
  const all = users();
  const u = findByEmail(all, email);
  if (!u) throw new AuthError("NOT_FOUND", "We couldn't find an account for that email.");
  if (u.verified) return { user: publicUser(u), alreadyVerified: true };
  if (!u.verifyCode || u.verifyExpires < Date.now()) throw new AuthError("CODE_EXPIRED", "That code has expired. Request a new one.");
  if (!safeEqual(String(code), u.verifyCode)) throw new AuthError("CODE_INVALID", "That code isn't right. Check the email and try again.");
  u.verified = true;
  delete u.verifyCode; delete u.verifyExpires;
  saveUsers(all);
  writeSession(u, true);
  return { user: publicUser(u) };
}

/** @returns {Promise<{retryAfter: number, demoCode?: string}>} */
export async function resendVerification(email) {
  await latency(300);
  const all = users();
  const u = findByEmail(all, email);
  // Same response whether or not the account exists, so this endpoint can't be used to find registered emails.
  if (!u || u.verified) return { retryAfter: RESEND_COOLDOWN };
  const wait = (u.lastCodeSent ?? 0) + RESEND_COOLDOWN - Date.now();
  if (wait > 0) throw new AuthError("RATE_LIMITED", "Please wait before requesting another code.", { retryAfter: wait });
  issueCode(u);
  saveUsers(all);
  return { retryAfter: RESEND_COOLDOWN, demoCode: u.verifyCode };
}

/** Demo helper: the current code for the verify page's demo notice. The real API has no equivalent. */
export function demoPeekCode(email) {
  const u = findByEmail(users(), email);
  return u && !u.verified && u.verifyExpires > Date.now() ? u.verifyCode : null;
}

/**
 * @returns {Promise<{user: object}>}
 * @throws AuthError INVALID_CREDENTIALS | LOCKED | EMAIL_NOT_VERIFIED
 */
export async function login({ email, password, remember = false }) {
  await latency();
  const all = users();
  const u = findByEmail(all, email);
  // Unknown email and wrong password give the same error, so attackers can't find out which accounts exist.
  if (!u) { await hashPassword(password || "x"); throw new AuthError("INVALID_CREDENTIALS", "That email and password don't match."); }
  if (u.lockedUntil > Date.now()) {
    throw new AuthError("LOCKED", "Too many attempts. Try again shortly.", { retryAfter: u.lockedUntil - Date.now() });
  }
  const { hash } = await hashPassword(password, u.salt);
  if (!safeEqual(hash, u.passwordHash)) {
    u.failedAttempts = (u.failedAttempts ?? 0) + 1;
    const left = LOCK_AFTER - u.failedAttempts;
    if (left <= 0) { u.lockedUntil = Date.now() + LOCK_MS; u.failedAttempts = 0; }
    saveUsers(all);
    if (left <= 0) throw new AuthError("LOCKED", "Too many attempts. Try again in a minute.", { retryAfter: LOCK_MS });
    throw new AuthError("INVALID_CREDENTIALS", "That email and password don't match.", { attemptsLeft: left });
  }
  u.failedAttempts = 0;
  u.lockedUntil = 0;
  saveUsers(all);
  if (!u.verified) throw new AuthError("EMAIL_NOT_VERIFIED", "Verify your email to finish setting up your account.", { email: u.email });
  u.lastLoginAt = Date.now();
  saveUsers(all);
  writeSession(u, remember);
  return { user: publicUser(u) };
}

/** Social sign-in needs a backend (OAuth redirect and callback), so the mock reports it as not available. */
export async function oauth(provider) {
  await latency(250);
  throw new AuthError("NOT_AVAILABLE", `Sign-in with ${provider} will be available once the backend is connected.`);
}

export async function logout() {
  await latency(150);
  clearSession();
  dispatchEvent(new CustomEvent("cinemetric:auth", { detail: { signedIn: false } }));
}

/** @returns {object|null} the signed-in user. This is synchronous in the mock; the real API makes it async (GET /api/me). */
export function currentUser() {
  const s = readSession();
  if (!s) return null;
  const u = findById(users(), s.userId);
  if (!u) { clearSession(); return null; }
  return publicUser(u);
}

export function currentSession() {
  const s = readSession();
  return s ? { createdAt: s.createdAt, expiresAt: s.expiresAt, remember: s.remember } : null;
}

/** Always resolves the same way (no account enumeration). The mock also returns a demo link. */
export async function requestPasswordReset(email) {
  await latency();
  const all = users();
  const u = findByEmail(all, email);
  if (!u) return { sent: true };
  u.resetToken = randomId(24);
  u.resetExpires = Date.now() + RESET_TTL;
  saveUsers(all);
  console.info(`[CineMetric demo] Password reset link: account/reset-password.html?token=${u.resetToken}`);
  return { sent: true, demoToken: u.resetToken };
}

/** @returns {Promise<{email: string}>} */
export async function checkResetToken(token) {
  await latency(300);
  const u = Object.values(users()).find((x) => x.resetToken && x.resetToken === token);
  if (!u) throw new AuthError("TOKEN_INVALID", "This reset link isn't valid. It may already have been used.");
  if (u.resetExpires < Date.now()) throw new AuthError("TOKEN_EXPIRED", "This reset link has expired.");
  return { email: u.email };
}

export async function resetPassword(token, newPassword) {
  await latency();
  const err = validatePassword(newPassword);
  if (err) throw new AuthError("VALIDATION", err, { fieldErrors: { password: err } });
  const all = users();
  const u = Object.values(all).find((x) => x.resetToken && x.resetToken === token);
  if (!u) throw new AuthError("TOKEN_INVALID", "This reset link isn't valid. It may already have been used.");
  if (u.resetExpires < Date.now()) throw new AuthError("TOKEN_EXPIRED", "This reset link has expired.");
  Object.assign(u, await hashPassword(newPassword).then(({ hash, salt }) => ({ passwordHash: hash, salt })));
  delete u.resetToken; delete u.resetExpires;
  u.failedAttempts = 0; u.lockedUntil = 0;
  u.verified = true; // following the emailed link proves the user owns the address
  u.passwordChangedAt = Date.now();
  saveUsers(all);
  clearSession(); // sign out other sessions after a reset
  return { ok: true };
}

function requireUser(all) {
  const s = readSession();
  const u = s && findById(all, s.userId);
  if (!u) throw new AuthError("UNAUTHENTICATED", "Your session has ended. Please sign in again.");
  return u;
}

/** @param {{name?, username?, bio?, avatar?, favoriteGenres?, preferredMode?, marketing?}} patch */
export async function updateProfile(patch) {
  await latency();
  const all = users();
  const u = requireUser(all);
  const fieldErrors = {};
  if ("name" in patch && validateName(patch.name)) fieldErrors.name = validateName(patch.name);
  if ("username" in patch) {
    const e = validateUsername(patch.username);
    if (e) fieldErrors.username = e;
    else if (Object.values(all).some((x) => x.id !== u.id && x.username === patch.username.trim())) fieldErrors.username = "That username is taken. Try another.";
  }
  if ("bio" in patch && validateBio(patch.bio)) fieldErrors.bio = validateBio(patch.bio);
  if (Object.keys(fieldErrors).length) throw new AuthError("VALIDATION", "Please fix the highlighted fields.", { fieldErrors });

  const allowed = ["name", "username", "bio", "avatar", "favoriteGenres", "preferredMode", "marketing"];
  for (const k of allowed) if (k in patch) u[k] = typeof patch[k] === "string" && k !== "avatar" ? patch[k].trim() : patch[k];
  u.updatedAt = Date.now();
  saveUsers(all);
  dispatchEvent(new CustomEvent("cinemetric:auth", { detail: { signedIn: true } }));
  return { user: publicUser(u) };
}

export async function changePassword(current, next) {
  await latency();
  const all = users();
  const u = requireUser(all);
  const { hash } = await hashPassword(current, u.salt);
  if (!safeEqual(hash, u.passwordHash)) throw new AuthError("INVALID_CREDENTIALS", "Your current password is incorrect.", { fieldErrors: { current: "Your current password is incorrect." } });
  const err = validatePassword(next);
  if (err) throw new AuthError("VALIDATION", err, { fieldErrors: { password: err } });
  if (current === next) throw new AuthError("VALIDATION", "Choose a password you haven't used here.", { fieldErrors: { password: "Choose a new password, not your current one." } });
  Object.assign(u, await hashPassword(next).then(({ hash: h, salt }) => ({ passwordHash: h, salt })));
  u.passwordChangedAt = Date.now();
  saveUsers(all);
  return { ok: true };
}

export async function signOutEverywhere() {
  await latency(300);
  clearSession();
  dispatchEvent(new CustomEvent("cinemetric:auth", { detail: { signedIn: false } }));
}

export async function deleteAccount(password) {
  await latency();
  const all = users();
  const u = requireUser(all);
  const { hash } = await hashPassword(password, u.salt);
  if (!safeEqual(hash, u.passwordHash)) throw new AuthError("INVALID_CREDENTIALS", "That password is incorrect.", { fieldErrors: { password: "That password is incorrect." } });
  delete all[u.email];
  saveUsers(all);
  clearSession();
  dispatchEvent(new CustomEvent("cinemetric:auth", { detail: { signedIn: false } }));
  return { ok: true };
}

/** True when running against the in-browser mock. The pages use this to show demo notices. */
export const IS_MOCK = true;
