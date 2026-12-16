/**
 * Validation rules for the account forms. These are pure functions, shared by every page and unit-tested.
 * Each validator returns an error message string, or "" when the value is valid.
 * The backend must repeat these checks: client-side validation is for UX, not security.
 */

export const LIMITS = Object.freeze({
  nameMax: 60,
  usernameMin: 3,
  usernameMax: 20,
  passwordMin: 8,
  passwordMax: 128,
  bioMax: 160,
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_RE = /^[a-z0-9_]+$/;

export function validateName(value) {
  const v = String(value ?? "").trim();
  if (!v) return "Enter your name.";
  if (v.length < 2) return "Your name needs at least 2 characters.";
  if (v.length > LIMITS.nameMax) return `Keep your name under ${LIMITS.nameMax} characters.`;
  return "";
}

export function validateEmail(value) {
  const v = String(value ?? "").trim();
  if (!v) return "Enter your email address.";
  if (v.length > 254 || !EMAIL_RE.test(v)) return "Enter a valid email address, like name@example.com.";
  return "";
}

export function validateUsername(value) {
  const v = String(value ?? "").trim();
  if (!v) return "Choose a username.";
  if (v.length < LIMITS.usernameMin || v.length > LIMITS.usernameMax) return `Use ${LIMITS.usernameMin}–${LIMITS.usernameMax} characters.`;
  if (!USERNAME_RE.test(v)) return "Use lowercase letters, numbers and underscores only.";
  return "";
}

/**
 * Password strength from 0 to 4, using length, variety and common-pattern penalties.
 * Deliberately simple and transparent. A backend should also check passwords against a breached-password list.
 */
export function passwordStrength(value) {
  const v = String(value ?? "");
  if (!v) return { score: 0, label: "", checks: passwordChecks(v) };
  const checks = passwordChecks(v);
  let score = 0;
  if (v.length >= 8) score++;
  if (v.length >= 12) score++;
  if (checks.lower && checks.upper) score++;
  if (checks.number && checks.symbol) score++;
  else if (checks.number || checks.symbol) score += 0.5;
  if (/^(.)\1+$/.test(v) || /^(?:password|qwerty|123456|letmein|cinemetric)/i.test(v)) score = 0;
  score = Math.max(0, Math.min(4, Math.floor(score)));
  return { score, label: ["Too weak", "Weak", "Fair", "Strong", "Excellent"][score], checks };
}

export function passwordChecks(v) {
  return {
    length: v.length >= LIMITS.passwordMin,
    lower: /[a-z]/.test(v),
    upper: /[A-Z]/.test(v),
    number: /\d/.test(v),
    symbol: /[^A-Za-z0-9]/.test(v),
  };
}

export function validatePassword(value) {
  const v = String(value ?? "");
  if (!v) return "Create a password.";
  if (v.length < LIMITS.passwordMin) return `Use at least ${LIMITS.passwordMin} characters.`;
  if (v.length > LIMITS.passwordMax) return `Use at most ${LIMITS.passwordMax} characters.`;
  const c = passwordChecks(v);
  if (!(c.lower && c.upper && (c.number || c.symbol))) return "Mix upper and lower case letters with a number or symbol.";
  if (passwordStrength(v).score < 2) return "This password is too easy to guess.";
  return "";
}

export const validateConfirm = (password, confirm) =>
  !confirm ? "Re-enter your password." : password !== confirm ? "The passwords don't match." : "";

export const validateRequired = (value, message = "This field is required.") =>
  String(value ?? "").trim() ? "" : message;

export const validateCode = (value) =>
  /^\d{6}$/.test(String(value ?? "")) ? "" : "Enter the 6-digit code.";

export function validateBio(value) {
  return String(value ?? "").length > LIMITS.bioMax ? `Keep your bio under ${LIMITS.bioMax} characters.` : "";
}

/** Suggest a username from a display name, e.g. "Swadheen Islam" → "swadheen_islam". */
export function suggestUsername(name) {
  return String(name ?? "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "")
    .slice(0, LIMITS.usernameMax);
}
