import { initAuthPage, icon, esc } from "../page.js";
import { createForm, attachStrengthMeter } from "../form.js";
import { register } from "../auth-service.js";
import {
  validateName, validateUsername, validateEmail, validatePassword, validateConfirm, suggestUsername,
} from "../validation.js";
import { GENRES } from "../../filters.js";
import { PRESETS } from "../../scoring.js";

if (initAuthPage({ redirectIfSignedIn: true })) {
  const form = document.getElementById("register-form");
  const steps = [...form.querySelectorAll("[data-step]")];
  const stepperItems = [...document.querySelectorAll("[data-stepper] .stepper__item")];
  const STEP_FIELDS = { 1: ["name", "username", "email"], 2: ["password", "confirm"], 3: ["terms"] };
  let step = 1;

  // Step 3 choices come from the same constants the app uses, so they can't drift apart.
  form.querySelector("[data-genre-choices]").innerHTML = GENRES.map((g) =>
    `<label><input type="checkbox" name="favoriteGenres" value="${g}"><span>${g}</span></label>`).join("");
  form.querySelector("[data-mode-choices]").innerHTML = Object.entries(PRESETS).map(([key, p], i) =>
    `<label class="option-card"><input type="radio" name="preferredMode" value="${key}" ${i === 0 ? "checked" : ""}>
      <span class="option-card__box"><strong>${p.label}</strong><small>${p.blurb}</small></span></label>`).join("");

  attachStrengthMeter(form.password, form.querySelector("[data-strength]"));

  // Suggest a username from the name until the user types their own.
  let usernameEdited = false;
  form.username.addEventListener("input", () => { usernameEdited = true; form.username.value = form.username.value.toLowerCase(); });
  form.name.addEventListener("input", () => { if (!usernameEdited) form.username.value = suggestUsername(form.name.value); });

  function goTo(n) {
    step = n;
    steps.forEach((s) => { s.hidden = Number(s.dataset.step) !== n; });
    stepperItems.forEach((li, i) => {
      li.classList.toggle("is-current", i + 1 === n);
      li.classList.toggle("is-done", i + 1 < n);
      if (i + 1 === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
    api.showSummary({});
    const current = steps[n - 1];
    current.querySelector("legend").focus({ preventScroll: true });
    current.querySelector("input")?.focus();
  }

  function next() {
    const errors = api.validate(STEP_FIELDS[step]);
    api.showSummary(errors);
    if (Object.keys(errors).length === 0 && step < 3) goTo(step + 1);
  }

  form.addEventListener("click", (e) => {
    if (e.target.closest("[data-next]")) next();
    if (e.target.closest("[data-back]") && step > 1) goTo(step - 1);
  });

  const api = createForm(form, {
    fields: {
      name: { validate: validateName },
      username: { validate: validateUsername },
      email: { validate: validateEmail },
      password: { validate: validatePassword },
      confirm: { validate: (v, all) => validateConfirm(all.password, v), dependsOn: "password" },
      terms: { validate: (v) => (v ? "" : "Please accept the terms to continue.") },
    },
    // Enter on steps 1 and 2 moves forward instead of submitting the whole form.
    onBeforeSubmit() {
      if (step < 3) { next(); return false; }
      return true;
    },
    async onSubmit(values, api) {
      api.setLoading(true, "Creating your account…");
      try {
        const { user } = await register({
          name: values.name,
          username: values.username,
          email: values.email,
          password: values.password,
          favoriteGenres: values.favoriteGenres,
          preferredMode: values.preferredMode || "balanced",
          marketing: values.marketing,
        });
        location.href = `verify-email.html?email=${encodeURIComponent(user.email)}&from=register`;
      } catch (err) {
        api.setLoading(false);
        if (err.fieldErrors) {
          // Return to the first step that has a server-side error, then show it there.
          const target = Object.keys(STEP_FIELDS).find((s) => STEP_FIELDS[s].some((f) => err.fieldErrors[f]));
          if (target && Number(target) !== step) goTo(Number(target));
          api.setFieldErrors(err.fieldErrors);
          if (err.code === "EMAIL_TAKEN") {
            api.alert("error", `${icon("alert")}<span>${esc(err.message)} <a href="login.html?email=${encodeURIComponent(values.email)}">Sign in instead</a> or <a href="forgot-password.html">reset your password</a>.</span>`, { focus: false });
          }
        } else {
          api.alert("error", `${icon("alert")}<span>We couldn't create your account. Please try again.</span>`);
        }
      }
    },
  });
}
