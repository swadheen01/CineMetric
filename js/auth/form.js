/**
 * A small, accessible form controller used by every account page.
 *
 * - Errors appear on blur, then update live as the user corrects them, never while they're still typing a first attempt.
 * - Each error is linked with aria-describedby, and fields get aria-invalid.
 * - On submit, an error summary (role=alert) lists every problem as a link to its field.
 * - Server-side field errors (AuthError.fieldErrors) go through the same pipeline.
 * - A loading state disables the form and shows a spinner, so double submits can't happen.
 */
import { passwordStrength } from "./validation.js";
import { iconHref } from "../icons.js";

/**
 * @param {HTMLFormElement} form
 * @param {{fields: Record<string, {validate: (value: string, values: object) => string, label?: string}>, onSubmit: (values: object, api: object) => Promise<void>|void}} config
 */
export function createForm(form, { fields, onSubmit, onBeforeSubmit }) {
  form.noValidate = true;
  const touched = new Set();
  const summary = form.querySelector("[data-form-summary]");
  const alertBox = form.querySelector("[data-form-alert]");
  const submitBtn = form.querySelector('[type="submit"]');

  const input = (name) => form.elements.namedItem(name);
  const fieldWrap = (name) => {
    const el = input(name);
    return (el instanceof RadioNodeList ? el[0] : el)?.closest(".field");
  };

  function errorEl(name) {
    const wrap = fieldWrap(name);
    if (!wrap) return null;
    let el = wrap.querySelector(".field__error");
    if (!el) {
      el = document.createElement("p");
      el.className = "field__error";
      el.id = `${form.id || "form"}-${name}-error`;
      el.hidden = true;
      wrap.append(el);
      const target = input(name);
      if (target && !(target instanceof RadioNodeList)) {
        target.setAttribute("aria-describedby", [target.getAttribute("aria-describedby"), el.id].filter(Boolean).join(" "));
      }
    }
    return el;
  }

  /** A single checkbox becomes a boolean, a checkbox group becomes an array of checked values, and radios give the checked value. */
  function values() {
    const out = {};
    for (const el of form.elements) {
      if (!el.name || el.disabled || ["submit", "button", "file"].includes(el.type)) continue;
      if (el.type === "checkbox") {
        if (el.value === "on") out[el.name] = el.checked;
        else { out[el.name] ??= []; if (el.checked) out[el.name].push(el.value); }
      } else if (el.type === "radio") {
        if (el.checked) out[el.name] = el.value;
        else out[el.name] ??= "";
      } else {
        out[el.name] = el.value;
      }
    }
    return out;
  }

  function setError(name, message) {
    const el = errorEl(name);
    const target = input(name);
    const wrap = fieldWrap(name);
    if (el) { el.textContent = message ? message : ""; el.hidden = !message; }
    if (target && !(target instanceof RadioNodeList)) target.setAttribute("aria-invalid", String(Boolean(message)));
    wrap?.classList.toggle("is-invalid", Boolean(message));
    wrap?.classList.toggle("is-valid", !message && touched.has(name) && Boolean(input(name)?.value));
  }

  function validateField(name, vals = values()) {
    const rule = fields[name];
    if (!rule) return "";
    const msg = rule.validate(vals[name] ?? "", vals);
    setError(name, msg);
    return msg;
  }

  /** Validate a set of fields (all of them by default). Returns {name: message} for the failures. */
  function validate(names = Object.keys(fields)) {
    const vals = values();
    const errors = {};
    for (const n of names) { touched.add(n); const m = validateField(n, vals); if (m) errors[n] = m; }
    return errors;
  }

  function showSummary(errors) {
    if (!summary) return;
    const entries = Object.entries(errors);
    summary.hidden = entries.length === 0;
    if (!entries.length) return;
    summary.innerHTML = `<p class="form-summary__title">Please fix ${entries.length === 1 ? "this" : `these ${entries.length}`} to continue:</p>
      <ul>${entries.map(([n, m]) => `<li><a href="#${input(n)?.id ?? ""}" data-focus="${n}">${m}</a></li>`).join("")}</ul>`;
    summary.focus();
  }

  summary?.addEventListener("click", (e) => {
    const a = e.target.closest("[data-focus]");
    if (!a) return;
    e.preventDefault();
    const el = input(a.dataset.focus);
    (el instanceof RadioNodeList ? el[0] : el)?.focus();
  });

  for (const name of Object.keys(fields)) {
    const el = input(name);
    if (!el || el instanceof RadioNodeList) continue;
    el.addEventListener("blur", () => { if (el.value || touched.has(name)) { touched.add(name); validateField(name); } });
    el.addEventListener("input", () => {
      if (touched.has(name)) validateField(name);
      // Keep a dependent "confirm" field in sync once it has been touched.
      for (const [other, rule] of Object.entries(fields)) if (rule.dependsOn === name && touched.has(other)) validateField(other);
    });
    if (el.type === "checkbox") el.addEventListener("change", () => { touched.add(name); validateField(name); });
  }

  const api = {
    values,
    validate,
    setError,
    showSummary,
    /** Apply errors returned by the server, e.g. {email: "Already registered"}. */
    setFieldErrors(errors = {}) {
      for (const [n, m] of Object.entries(errors)) { touched.add(n); setError(n, m); }
      showSummary(errors);
    },
    /** Form-level message. Pass focus=false for page-load notices, so focus isn't taken from the user. */
    alert(kind, html, { focus = true } = {}) {
      if (!alertBox) return;
      alertBox.hidden = !html;
      alertBox.className = `form-alert form-alert--${kind}`;
      alertBox.innerHTML = html ?? "";
      if (html && focus) alertBox.focus?.();
    },
    clearAlert() { if (alertBox) { alertBox.hidden = true; alertBox.innerHTML = ""; } },
    setLoading(loading, label) {
      form.classList.toggle("is-loading", loading);
      form.setAttribute("aria-busy", String(loading));
      if (!submitBtn) return;
      submitBtn.disabled = loading;
      if (!submitBtn.dataset.label) submitBtn.dataset.label = submitBtn.innerHTML;
      submitBtn.innerHTML = loading ? `<span class="spinner" aria-hidden="true"></span>${label ?? "Please wait…"}` : submitBtn.dataset.label;
    },
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (form.classList.contains("is-loading")) return;
    if (onBeforeSubmit?.() === false) return; // e.g. a wizard step turning Enter into "Next"
    api.clearAlert();
    const errors = validate();
    showSummary(errors);
    if (Object.keys(errors).length) return;
    await onSubmit(values(), api);
  });

  return api;
}

/** Show/hide toggles and Caps Lock warnings for every password field under `root`. */
export function enhancePasswords(root = document) {
  root.querySelectorAll("[data-password]").forEach((wrap) => {
    const input = wrap.querySelector("input");
    const toggle = wrap.querySelector("[data-toggle-password]");
    const caps = wrap.closest(".field")?.querySelector("[data-caps]");
    toggle?.addEventListener("click", () => {
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      toggle.setAttribute("aria-pressed", String(show));
      toggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
      toggle.querySelector("use")?.setAttribute("href", iconHref(show ? "eye-off" : "eye"));
      input.focus();
    });
    const capsCheck = (e) => { if (caps && e.getModifierState) caps.hidden = !e.getModifierState("CapsLock"); };
    input.addEventListener("keydown", capsCheck);
    input.addEventListener("keyup", capsCheck);
    input.addEventListener("blur", () => { if (caps) caps.hidden = true; });
  });
}

/** Live strength meter: four bars, a label and a requirement checklist. */
export function attachStrengthMeter(input, meter) {
  const bars = meter.querySelectorAll(".strength__bar");
  const label = meter.querySelector(".strength__label");
  const list = meter.querySelectorAll("[data-check]");
  const update = () => {
    const { score, label: text, checks } = passwordStrength(input.value);
    meter.dataset.score = input.value ? score : "";
    bars.forEach((b, i) => b.classList.toggle("is-on", input.value && i < Math.max(1, score)));
    label.textContent = input.value ? text : "";
    list.forEach((li) => {
      const key = li.dataset.check;
      const ok = key === "case" ? checks.lower && checks.upper : key === "numsym" ? checks.number || checks.symbol : checks[key];
      li.classList.toggle("is-met", Boolean(ok));
    });
  };
  input.addEventListener("input", update);
  update();
}

/** Read a query-string parameter safely. */
export const param = (name) => new URLSearchParams(location.search).get(name);

/** Only allow same-site relative redirect targets, which prevents open-redirect attacks through ?next=. */
export function safeNext(fallback) {
  const next = param("next");
  if (next && /^[a-z0-9_\-./]+(\?[^#]*)?(#.*)?$/i.test(next) && !next.startsWith("//") && !next.includes(":")) return next;
  return fallback;
}
