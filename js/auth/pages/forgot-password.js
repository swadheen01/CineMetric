import { initAuthPage, showResult, notify, esc } from "../page.js";
import { createForm, param } from "../form.js";
import { requestPasswordReset, IS_MOCK } from "../auth-service.js";
import { validateEmail } from "../validation.js";

initAuthPage();

const form = document.getElementById("forgot-form");
const card = document.querySelector("[data-card]");
if (param("email")) form.email.value = param("email");

function sentScreen(email, demoToken) {
  // The same screen appears whether or not the account exists, so this form can't reveal which emails are registered.
  showResult(card, {
    iconName: "mail", eyebrow: "Check your inbox",
    title: "Reset link sent",
    body: `If an account exists for <strong>${esc(email)}</strong>, you'll get an email with a link to reset your password. The link expires in 30 minutes.`,
    extra: IS_MOCK && demoToken
      ? `<p class="demo-note"><span><strong>Demo mode:</strong> no email is sent until the backend is connected. Open your reset link: <a href="reset-password.html?token=${encodeURIComponent(demoToken)}">reset-password.html?token=${esc(demoToken.slice(0, 10))}…</a></span></p>`
      : "",
    actions: `<a class="btn btn--accent btn--lg btn--block" href="login.html">Back to sign in</a>
              <button class="btn btn--ghost btn--lg btn--block" type="button" data-again>Use a different email</button>`,
  });
  card.querySelector("[data-again]").addEventListener("click", () => location.reload());
}

createForm(form, {
  fields: { email: { validate: validateEmail } },
  async onSubmit(values, api) {
    api.setLoading(true, "Sending link…");
    try {
      const r = await requestPasswordReset(values.email);
      sentScreen(values.email.trim(), r.demoToken);
    } catch {
      api.setLoading(false);
      notify("We couldn't send the link right now. Please try again.");
    }
  },
});
