import { initAuthPage, showResult, icon, esc } from "../page.js";
import { createForm, attachStrengthMeter, param } from "../form.js";
import { checkResetToken, resetPassword } from "../auth-service.js";
import { validatePassword, validateConfirm } from "../validation.js";

initAuthPage();

const card = document.querySelector("[data-card]");
const token = param("token") ?? "";

// Remove the token from the address bar (and therefore from history and screenshots) once it has been read.
if (token) history.replaceState(null, "", location.pathname);

function invalidScreen(message) {
  showResult(card, {
    tone: "error", iconName: "alert", eyebrow: "Reset password",
    title: "This link can't be used",
    body: `${esc(message)} Reset links work once and expire after 30 minutes.`,
    actions: `<a class="btn btn--accent btn--lg btn--block" href="forgot-password.html">Request a new link</a>
              <a class="btn btn--ghost btn--lg btn--block" href="login.html">Back to sign in</a>`,
  });
}

async function start() {
  if (!token) return invalidScreen("This page needs the link from your reset email.");
  let email;
  try {
    ({ email } = await checkResetToken(token));
  } catch (err) {
    return invalidScreen(err.message);
  }

  card.querySelector("[data-checking]").remove();
  const panel = card.querySelector("[data-reset]");
  panel.hidden = false;
  panel.querySelector("[data-email]").textContent = email;
  panel.querySelector("[data-username]").value = email; // lets password managers file the new password under the right account
  panel.querySelector(".auth__title").focus();

  const form = document.getElementById("reset-form");
  attachStrengthMeter(form.password, form.querySelector("[data-strength]"));

  createForm(form, {
    fields: {
      password: { validate: validatePassword },
      confirm: { validate: (v, all) => validateConfirm(all.password, v), dependsOn: "password" },
    },
    async onSubmit(values, api) {
      api.setLoading(true, "Updating password…");
      try {
        await resetPassword(token, values.password);
        showResult(card, {
          tone: "success", iconName: "check", eyebrow: "Password updated",
          title: "You're good to go",
          body: "Your password has been changed and every other session has been signed out.",
          actions: `<a class="btn btn--accent btn--lg btn--block" href="login.html?reset=1&email=${encodeURIComponent(email)}">Sign in</a>`,
        });
      } catch (err) {
        api.setLoading(false);
        if (err.fieldErrors) api.setFieldErrors(err.fieldErrors);
        else if (err.code === "TOKEN_INVALID" || err.code === "TOKEN_EXPIRED") invalidScreen(err.message);
        else api.alert("error", `${icon("alert")}<span>Something went wrong. Please try again.</span>`);
      }
    },
  });
}

start();
