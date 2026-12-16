/** A typed error so the UI can tell "bad key" apart from "offline", "quota" and "server". */
export class ApiError extends Error {
  /**
   * @param {string} message  human-readable, safe to show to the user
   * @param {{source: "tmdb"|"omdb", kind: "auth"|"network"|"quota"|"server"|"notfound", status?: number}} info
   */
  constructor(message, { source, kind, status } = {}) {
    super(message);
    this.name = "ApiError";
    this.source = source;
    this.kind = kind;
    this.status = status;
  }
}

export const isAbort = (err) => err?.name === "AbortError";

export const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const t = setTimeout(resolve, ms);
  signal?.addEventListener("abort", () => { clearTimeout(t); reject(new DOMException("Aborted", "AbortError")); }, { once: true });
});

/** Run `fn` over the items with at most `limit` calls in flight. Results keep the input order. */
export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}
