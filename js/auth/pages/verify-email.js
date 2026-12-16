import { initAuthPage, showResult, notify, icon, esc } from "../page.js";
import { createForm, param } from "../form.js";
import { verifyEmail, resendVerification, demoPeekCode, IS_MOCK } from "../auth-service.js";
import { validateCode, validateEmail } from "../validation.js";

initAuthPage();

const email = param("email") ?? "";
const card = document.querySelector("[data-card]");

if (validateEmail(email)) {
  showResult(card, {
    tone: "error", iconName: "alert", eyebrow: "Verify your email",
    title: "This link is missing an email",
    body: "Open the verification link from your email again, or sign in and we'll send you a new code.",
    actions: `<a class="btn btn--accent btn--lg btn--block" href="login.html">Go to sign in</a>`,
  });
} else {
  document.querySelector("[data-email]").textContent = email;
  const form = document.getElementById("verify-form");
  const otp = form.querySelector("[data-otp]");
  const boxes = [...otp.querySelectorAll("input")];
  const resendBtn = document.querySelector("[data-resend]");
  const cooldownEl = document.querySelector("[data-cooldown]");

  /* ── demo notice: shows the code that a real email would contain ── */
  function showDemoCode(code) {
    const demo = document.querySelector("[data-demo]");
    if (!IS_MOCK || !code) return;
    demo.hidden = false;
    demo.querySelector("[data-demo-code]").textContent = code;
  }
  showDemoCode(demoPeekCode(email));

  /* ── OTP behaviour: digits only, auto-advance, backspace back, arrows, paste anywhere ── */
  const code = () => boxes.map((b) => b.value).join("");
  const sync = () => {
    form.code.value = code();
    boxes.forEach((b) => b.classList.toggle("is-filled", Boolean(b.value)));
    otp.classList.remove("is-invalid");
  };
  function fill(from, digits) {
    [...digits].forEach((d, k) => { if (boxes[from + k]) boxes[from + k].value = d; });
    sync();
    const nextEmpty = boxes.findIndex((b) => !b.value);
    (boxes[nextEmpty] ?? boxes.at(-1)).focus();
    if (code().length === 6) form.requestSubmit();
  }
  boxes.forEach((box, i) => {
    box.addEventListener("input", () => {
      const digits = box.value.replace(/\D/g, "");
      box.value = "";
      if (digits) fill(i, digits.slice(0, 6 - i));
      else sync();
    });
    box.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !box.value && i > 0) { e.preventDefault(); boxes[i - 1].value = ""; boxes[i - 1].focus(); sync(); }
      if (e.key === "ArrowLeft" && i > 0) { e.preventDefault(); boxes[i - 1].focus(); }
      if (e.key === "ArrowRight" && i < 5) { e.preventDefault(); boxes[i + 1].focus(); }
    });
    box.addEventListener("paste", (e) => {
      e.preventDefault();
      const digits = (e.clipboardData?.getData("text") ?? "").replace(/\D/g, "").slice(0, 6);
      if (digits) fill(0, digits);
    });
    box.addEventListener("focus", () => box.select());
  });
  boxes[0].focus();

  /* ── resend with cooldown ── */
  let cooldownTimer;
  function cooldown(ms) {
    clearInterval(cooldownTimer);
    const until = Date.now() + ms;
    const tick = () => {
      const left = Math.ceil((until - Date.now()) / 1000);
      resendBtn.disabled = left > 0;
      cooldownEl.textContent = left > 0 ? `(available in ${left}s)` : "";
      if (left <= 0) clearInterval(cooldownTimer);
    };
    tick();
    cooldownTimer = setInterval(tick, 1000);
  }
  if (param("from") === "register") cooldown(30_000); // a code was just sent

  resendBtn.addEventListener("click", async () => {
    resendBtn.disabled = true;
    try {
      const r = await resendVerification(email);
      notify(`A new code is on its way to ${email}`);
      showDemoCode(r.demoCode);
      boxes.forEach((b) => { b.value = ""; });
      sync();
      boxes[0].focus();
      cooldown(r.retryAfter);
    } catch (err) {
      if (err.code === "RATE_LIMITED") cooldown(err.retryAfter);
      notify(err.message);
    }
  });

  createForm(form, {
    fields: { code: { validate: validateCode } },
    async onSubmit(values, api) {
      api.setLoading(true, "Verifying…");
      try {
        await verifyEmail(email, values.code);
        otp.classList.add("is-valid");
        showResult(card, {
          tone: "success", iconName: "check", eyebrow: "Email verified",
          title: "You're all set",
          body: `<strong>${esc(email)}</strong> is confirmed and you're signed in. Taking you to your profile…`,
          actions: `<a class="btn btn--accent btn--lg btn--block" href="profile.html">Go to my profile</a>
                    <a class="btn btn--ghost btn--lg btn--block" href="../index.html">Start browsing films</a>`,
        });
        setTimeout(() => location.assign("profile.html"), 2400);
      } catch (err) {
        api.setLoading(false);
        otp.classList.remove("is-invalid");
        void otp.offsetWidth; // restart the shake animation
        otp.classList.add("is-invalid");
        const extra = err.code === "CODE_EXPIRED" ? ` <button type="button" data-resend-inline>Send a new code</button>` : "";
        api.alert("error", `${icon("alert")}<span>${esc(err.message)}${extra}</span>`);
        form.querySelector("[data-resend-inline]")?.addEventListener("click", () => resendBtn.click());
        boxes.forEach((b) => { b.value = ""; });
        sync();
        otp.classList.add("is-invalid");
        boxes[0].focus();
      }
    },
  });
}
