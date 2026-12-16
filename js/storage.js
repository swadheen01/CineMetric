/**
 * Safe localStorage wrapper.
 * - Keys are namespaced and versioned (cinemetric:v1:*), so a future schema change can migrate data cleanly.
 * - Every access is wrapped in try/catch, because storage can be disabled, full or corrupted.
 * - Values are validated on read, so tampered data falls back to defaults instead of crashing the app.
 */

const PREFIX = "cinemetric:v1:";

function available() {
  try {
    const probe = `${PREFIX}__probe`;
    localStorage.setItem(probe, "1");
    localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

const enabled = typeof localStorage !== "undefined" && available();

/**
 * @template T
 * @param {string} key
 * @param {T} fallback
 * @param {(value: unknown) => boolean} [validate]
 * @returns {T}
 */
export function load(key, fallback, validate) {
  if (!enabled) return fallback;
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    const value = JSON.parse(raw);
    return validate && !validate(value) ? fallback : value;
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  if (!enabled) return false;
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const storageEnabled = enabled;
