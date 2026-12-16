import { initAuthPage, icon, esc } from "../page.js";
import { createForm, param, safeNext } from "../form.js";
import { login } from "../auth-service.js";
import { validateEmail, validateRequired } from "../validation.js";

if (initAuthPage({ redirectIfSignedIn: true })) {
  const form = document.getElementById("login-form");
  if (param("email")) form.email.value = param("email");

  let lockTimer;

  /** While locked out, count down and keep the submit button disabled until the lock lifts. */
  function lockout(api, ms) {
    clearInterval(lockTimer);
    const until = Date.now() + ms;
    const btn = form.querySelector('[type="submit"]');
    const tick = () => {
      const left = Math.ceil((until - Date.now()) / 1000);
      if (left <= 0) {
        clearInterval(lockTimer);
        btn.disabled = false;
        api.alert("info", `${icon("info")}<span>You can try again now.</span>`, { focus: false });
        return;
      }
      btn.disabled = true;
      api.alert("error", `${icon("lock")}<span>Too many incorrect attempts. For your security, sign-in is paused for <strong>${left}s</strong>. <a href="forgot-password.html">Reset your password</a> if you've forgotten it.</span>`, { focus: false });
    };
    tick();
    lockTimer = setInterval(tick, 1000);
  }

  const api = createForm(form, {
    fields: {
      email: { validate: validateEmail },
      password: { validate: (v) => validateRequired(v, "Enter your password.") },
    },
    async onSubmit(values, api) {
      api.setLoading(true, "Signing in…");
      try {
        await login({ email: values.email, password: values.password, remember: values.remember });
        location.href = safeNext("profile.html");
      } catch (err) {
        api.setLoading(false);
        switch (err.code) {
          case "INVALID_CREDENTIALS": {
            const warn = err.attemptsLeft && err.attemptsLeft <= 2 ? ` ${err.attemptsLeft} attempt${err.attemptsLeft === 1 ? "" : "s"} left before a short pause.` : "";
            api.alert("error", `${icon("alert")}<span>${esc(err.message)}${warn} <a href="forgot-password.html">Forgot your password?</a></span>`);
            form.password.value = "";
            form.password.focus();
            break;
          }
          case "LOCKED":
            lockout(api, err.retryAfter);
            break;
          case "EMAIL_NOT_VERIFIED":
            location.href = `verify-email.html?email=${encodeURIComponent(err.email)}&from=login`;
            break;
          default:
            api.alert("error", `${icon("alert")}<span>Something went wrong. Please try again.</span>`);
        }
      }
    },
  });

  const notices = {
    signedout: ["success", "check", "You've been signed out."],
    reset: ["success", "check", "Your password has been updated. Sign in with your new password."],
    deleted: ["info", "info", "Your account has been deleted. Sorry to see you go."],
    expired: ["info", "info", "Your session has ended. Please sign in again."],
  };
  for (const [key, [kind, ic, text]] of Object.entries(notices)) {
    if (param(key)) api.alert(kind, `${icon(ic)}<span>${text}</span>`, { focus: false });
  }
}
