// CORDA film: three plain looping videos, one per scene (hero = the whole build, then the concrete frame, then the finished tower).
// Nothing follows the scroll. Below-the-fold videos start loading one screen ahead and play only while on screen.
// The build meter (percentage, Month 0 -> 26, five numbered milestones) follows the hero film's clock; a milestone seeks the film.
(function () {
  const I = window.I18N, html = document.documentElement;
  const root = document.getElementById("film");
  const stages = [...root.querySelectorAll(".stage")];
  const vids = [...root.querySelectorAll("video.loop")], hero = vids[0];
  const motionOn = () => html.dataset.motion !== "off";
  // play only once the browser has enough data, so a video that is still loading never shows as a stall
  const play = (v) => {
    if (v.readyState >= 3) { const p = v.play(); if (p && p.catch) p.catch(() => {}); return; }
    if (v._wantPlay) return;
    v._wantPlay = true;
    v.addEventListener("canplay", () => { v._wantPlay = false; if (motionOn() && seen.has(v)) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } }, { once: true });
  };

  // reduced motion: the play button on the hero's still turns motion on
  const heroPlay = document.querySelector(".hero-play"), motionBtn = document.getElementById("motionBtn");
  if (heroPlay && motionBtn) heroPlay.addEventListener("click", () => { if (!motionOn()) motionBtn.click(); });

  // ---------- text column: desktop text runs from the inline-start edge to just short of the building (28.5% of the 16:9 frame) ----------
  const portrait = matchMedia("(max-aspect-ratio: 1/1)");
  function place() {
    const vw = root.clientWidth || window.innerWidth, vh = stages[0].clientHeight || window.innerHeight;
    stages.forEach((st) => {
      if (portrait.matches) { st.dataset.tpos = "phone"; return; }
      const w0 = Math.max(vw, vh * 16 / 9), x0 = (vw - w0) / 2;
      const pad = Math.max(24, vw * 0.035), edge = x0 + 0.285 * w0, w = edge - pad - 28;
      st.style.setProperty("--tpad", pad + "px");
      st.style.setProperty("--tw", Math.round(Math.min(w, 520)) + "px");
      st.dataset.tpos = w < 290 ? "bottom" : "side";
    });
  }
  let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(place, 120); });
  place();

  // ---------- the meter: follows the hero film (k1 = months 0-13, k2 = 13-26, then the finished building holds at 100%) ----------
  const BUILD = 10.08, MONTHS = 26; // seconds of build footage in the hero film (2 x 121 frames at 24 fps)
  const mFill = document.getElementById("mFill"), mBar = document.getElementById("mBar"), mMonth = document.getElementById("mMonth"), mPct = document.getElementById("mPct");
  const ticksOl = document.getElementById("mTicks");
  ticksOl.innerHTML = window.STAGES.map((s, i) => {
    const name = I.t("st_" + s.key);
    return `<li style="--at:${((s.start / MONTHS) * 100).toFixed(2)}%"><button type="button" data-m="${s.start}"><span class="tk-n">${i + 1}</span><span class="tk-l">${name}</span><span class="sr-only">, ${I.t("month")} ${s.start}</span></button></li>`;
  }).join("");
  const tickLis = [...ticksOl.querySelectorAll("li")];
  ticksOl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    try { hero.currentTime = (+b.dataset.m / MONTHS) * BUILD; } catch (err) {}
    if (motionOn()) play(hero);
    meter();
  });
  let lastPct = -1;
  function meter() {
    const pct = Math.min(1, Math.max(0, (hero.currentTime || 0) / BUILD));
    mFill.style.transform = `scaleY(${pct.toFixed(4)})`;
    const P = Math.round(pct * 100), M = Math.round(pct * MONTHS);
    if (P !== lastPct) {
      lastPct = P;
      mPct.textContent = P + "%"; mMonth.textContent = M;
      mBar.setAttribute("aria-valuenow", P); mBar.setAttribute("aria-valuetext", I.t("meterText", { m: M, p: P }));
      tickLis.forEach((li, i) => li.classList.toggle("past", M >= window.STAGES[i].start));
    }
  }
  let raf = 0;
  function tick() { meter(); raf = !hero.paused ? requestAnimationFrame(tick) : 0; }
  hero.addEventListener("playing", () => { if (!raf) raf = requestAnimationFrame(tick); });
  hero.addEventListener("seeked", meter);
  meter();

  // ---------- loader: 0-100 while the hero film buffers its first seconds, gone once it plays ----------
  const ldN = document.getElementById("ldN"), ldBar = document.getElementById("ldBar"), loader = document.getElementById("loader");
  function ld() {
    if (loader.classList.contains("done")) return;
    let p = 0;
    try { if (hero.buffered.length) p = Math.min(100, Math.round((hero.buffered.end(0) / 2) * 100)); } catch (e) {}
    ldN.textContent = String(p).padStart(3, "0"); ldBar.style.width = p + "%";
  }
  hero.addEventListener("progress", ld);
  hero.addEventListener("playing", () => { ldN.textContent = "100"; ldBar.style.width = "100%"; loader.classList.add("done"); });
  if (!motionOn()) loader.classList.add("done");

  // ---------- loading and playing: one screen ahead -> preload; on screen -> play; off screen -> pause ----------
  const seen = new Set();
  const ahead = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting && motionOn() && v.preload !== "auto") { v.preload = "auto"; v.load(); }
  }), { rootMargin: "100% 0px" });
  const onScreen = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting && e.intersectionRatio > 0) { seen.add(v); if (motionOn()) play(v); } else { seen.delete(v); v.pause(); }
  }), { threshold: [0, 0.02] });
  vids.forEach((v) => { ahead.observe(v); onScreen.observe(v); });

  // autoplay refused (data saver, low-power mode): the visible films start on the first touch, click or key
  const kick = () => { if (motionOn()) seen.forEach((v) => { if (v.paused) play(v); }); };
  ["pointerdown", "touchstart", "keydown"].forEach((ev) => window.addEventListener(ev, kick, { passive: true }));

  document.addEventListener("motionchange", () => {
    if (!motionOn()) { vids.forEach((v) => v.pause()); return; }
    place();
    vids.forEach((v) => { if (seen.has(v)) { if (v.preload !== "auto") { v.preload = "auto"; v.load(); } play(v); } });
  });
  if (!motionOn()) vids.forEach((v) => v.pause());

  // test hook (read-only)
  window.CORDA_FILM = { videos: () => vids.map((v) => ({ src: v.currentSrc, t: +v.currentTime.toFixed(2), paused: v.paused, rs: v.readyState })) };
})();
