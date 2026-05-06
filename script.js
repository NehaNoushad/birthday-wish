(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  function parseHash() {
    const raw = window.location.hash.replace(/^#/, "");
    if (!raw) return null;
    // Strip any leading "<random-id>/" slug — purely cosmetic, ignored here.
    const stripped = raw.replace(/^[A-Za-z0-9_-]+\//, "");
    const params = new URLSearchParams(stripped);
    const name = params.get("n") || params.get("name");
    const dob = params.get("d") || params.get("dob");
    const msg = params.get("m") || params.get("msg");
    const palette = params.get("p") || "1";
    if (!name || !dob || !msg) return null;
    return { name, dob, msg, palette };
  }

  function applyPalette(value) {
    const v = ["1", "2", "3", "4"].includes(String(value)) ? String(value) : "1";
    document.body.classList.remove("palette-1", "palette-2", "palette-3", "palette-4");
    document.body.classList.add(`palette-${v}`);
  }

  function randomId(len = 8) {
    const chars = "abcdefghijkmnpqrstuvwxyz23456789";
    let out = "";
    const buf = new Uint32Array(len);
    crypto.getRandomValues(buf);
    for (let i = 0; i < len; i++) out += chars[buf[i] % chars.length];
    return out;
  }

  function ageOnBirthday(dobStr, today = new Date()) {
    const dob = new Date(dobStr + "T00:00:00");
    if (isNaN(dob.getTime())) return null;
    if (dob > today) return null;
    let age = today.getFullYear() - dob.getFullYear();
    const beforeBirthdayThisYear =
      today.getMonth() < dob.getMonth() ||
      (today.getMonth() === dob.getMonth() && today.getDate() < dob.getDate());
    if (beforeBirthdayThisYear) age -= 1;
    return age + 1;
  }

  function showView(id) {
    document.querySelectorAll(".view").forEach((v) => (v.hidden = true));
    $(id).hidden = false;
  }

  // ---------- Form view ----------
  function initForm() {
    const form = $("wish-form");
    const result = $("result");
    const shareLink = $("share-link");
    const previewLink = $("preview-link");
    const copyBtn = $("copy-btn");
    const resetBtn = $("reset-btn");
    const msgInput = form.elements["msg"];
    const msgCount = $("msg-count");

    const updateCount = () => {
      msgCount.textContent = `${msgInput.value.length} / 500`;
    };
    msgInput.addEventListener("input", updateCount);
    updateCount();

    // Live palette preview as the sender picks
    const paletteInputs = form.querySelectorAll('input[name="palette"]');
    paletteInputs.forEach((input) => {
      input.addEventListener("change", () => applyPalette(input.value));
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const name = String(data.get("name") || "").trim();
      const dob = String(data.get("dob") || "").trim();
      const msg = String(data.get("msg") || "").trim();
      const palette = String(data.get("palette") || "1");
      if (!name || !dob || !msg) return;

      // Short keys + random slug make the URL look like a generic share link
      // (e.g. "#x7q3kp9m/n=Alice&d=...&m=...&p=2") so the recipient gets no
      // hint that it's a birthday surprise just by glancing at the URL.
      const params = new URLSearchParams({ n: name, d: dob, m: msg, p: palette });
      const slug = randomId();
      const url = `${window.location.origin}${window.location.pathname}#${slug}/${params.toString()}`;

      shareLink.value = url;
      previewLink.href = url;
      result.hidden = false;
      result.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    copyBtn.addEventListener("click", async () => {
      shareLink.select();
      try {
        await navigator.clipboard.writeText(shareLink.value);
        copyBtn.textContent = "Copied!";
      } catch {
        document.execCommand("copy");
        copyBtn.textContent = "Copied!";
      }
      setTimeout(() => (copyBtn.textContent = "Copy"), 1800);
    });

    resetBtn.addEventListener("click", () => {
      form.reset();
      updateCount();
      result.hidden = true;
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // ---------- Wish view ----------
  function renderWish({ name, dob, msg, palette }) {
    applyPalette(palette);
    // textContent — never innerHTML — to neutralize any HTML/JS in the URL.
    $("wish-name").textContent = name;

    const age = ageOnBirthday(dob);
    $("wish-age").textContent = age !== null ? `Turning ${age} today` : "";

    // Two copies inside the banner-track so the marquee loops seamlessly.
    // The 4rem padding-right on each .banner-text provides the gap between repeats.
    $("wish-message-1").textContent = msg;
    $("wish-message-2").textContent = msg;
    // Note: leave document.title alone — keeps the tab/preview innocuous.
  }

  // ---------- Confetti ----------
  function rainFromTop() {
    if (typeof window.confetti !== "function") return;
    // Pull colors from the active palette's CSS variables (--c1..--c5)
    const cs = getComputedStyle(document.body);
    const colors = ["--c1", "--c2", "--c3", "--c4", "--c5"]
      .map((v) => cs.getPropertyValue(v).trim())
      .filter(Boolean);
    // Multiple staggered emitters across the top of the viewport
    for (let i = 0; i < 6; i++) {
      window.confetti({
        particleCount: 35,
        startVelocity: 25,
        spread: 80,
        ticks: 300,
        gravity: 0.9,
        origin: { x: i / 5, y: 0 },
        colors,
        scalar: 0.9,
      });
    }
  }

  function startConfettiShow() {
    if (typeof window.confetti !== "function") return;
    rainFromTop();
    const interval = setInterval(rainFromTop, 1200);
    setTimeout(() => clearInterval(interval), 8000);
  }

  // ---------- Boot ----------
  document.addEventListener("DOMContentLoaded", () => {
    const wish = parseHash();
    if (wish) {
      showView("wish-view");
      renderWish(wish);
      // Slight delay so the canvas has a chance to size to the viewport
      setTimeout(startConfettiShow, 100);
    } else {
      showView("form-view");
      initForm();
    }
  });
})();
