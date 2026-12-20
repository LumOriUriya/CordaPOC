// CORDA scroll film: one locked-off plot, from bare earth (a1) through the concrete frame (a2) to the finished building (a3).
// A pinned stage: a frame canvas for the two clips; each of the three holds plays a living looping video (the 4K still underneath is poster and fallback).
// Timeline: hold1, k1, hold2, k2, hold3. One rAF loop; the canvas redraws only when its frame changes.
// The build meter (percentage, Month 0 → 26, five numbered milestones) follows the same eased progress as the frames.
(function () {
  const F = window.FILM, I = window.I18N, html = document.documentElement;

  // reduced motion: the play button on the hero's first frame turns motion on, and the hero film plays
  const heroPlay = document.querySelector(".hero-play"), motionBtn = document.getElementById("motionBtn");
  if (heroPlay && motionBtn) heroPlay.addEventListener("click", () => { if (html.dataset.motion === "off") motionBtn.click(); });
  const root = document.getElementById("film"), stage = document.getElementById("stage");
  const cv = document.getElementById("frames"), ctx = cv.getContext("2d", { alpha: false });
  const stills = [...root.querySelectorAll(".still")], loops = [...root.querySelectorAll("video.loop")], texts = [...root.querySelectorAll(".stxt")];
  const N = F.frames, MONTHS = F.months;
  const portrait = matchMedia("(max-aspect-ratio: 1/1)");
  let kind = portrait.matches ? "m" : "d";
  // frames live in sprite atlases: 8 frames per webp (4 x 2), 16 requests per clip (GitHub Pages 503s on bursts of tiny files).
  // Atlases are fetched as compressed blobs and decoded off the main thread (createImageBitmap) only within ±2 atlases of the playhead.
  const PER = 8, COLS = 4, NA = Math.ceil(N / PER), FW = { d: 1920, m: 600 }, FH = { d: 1080, m: 1200 };
  // decode the whole current clip ahead (a wheel notch never waits for a decode); low-memory desktops keep a ±4 window
  const WIN = () => (kind === "m" || (navigator.deviceMemory || 8) >= 8 ? NA : 4);
  const blobs = { d: { k1: [], k2: [] }, m: { k1: [], k2: [] } };
  const bmps = { d: { k1: [], k2: [] }, m: { k1: [], k2: [] } };
  const url = (k, c, a) => `film/${k}/${c}_a${String(a).padStart(2, "0")}.webp`;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const invss = (y) => { let lo = 0, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (ss(m) < y) lo = m; else hi = m; } return (lo + hi) / 2; };
  const pad = (n) => String(n).padStart(3, "0");

  // ---------- loading: k1 first (with the 0-100 loader), then k2 ----------
  const ldN = document.getElementById("ldN"), ldBar = document.getElementById("ldBar"), loader = document.getElementById("loader");
  let queue = [], active = 0, k1Done = 0, p2kind = "";
  async function fetchAtlas(k, c, a) {
    for (let t = 0; t < 4; t++) {
      try { const r = await fetch(url(k, c, a), { cache: "force-cache" }); if (r.ok) return await r.blob(); } catch (e) {}
      await new Promise((r) => setTimeout(r, 600 * (t + 1))); // a transient 503 gets retried
    }
    return null;
  }
  // the queue is served nearest-to-the-playhead first, so a jump (milestone click, End key) fills where the visitor is
  function rank(q) { return (q.c === head.c ? 0 : 1000) + Math.abs(q.a - ((head.f - 1) / PER | 0)); }
  function pump() {
    if (p2kind === kind) queue.sort((x, y) => rank(x) - rank(y));
    while (active < 3 && queue.length) {
      const q = queue.shift();
      if (blobs[q.k][q.c][q.a]) continue;
      active++;
      fetchAtlas(q.k, q.c, q.a).then((bl) => {
        active--;
        if (bl) blobs[q.k][q.c][q.a] = bl;
        if (q.c === "k1" && q.k === kind) { k1Done++; progress(); }
        want(); pump();
      });
    }
  }
  function progress() {
    const p = Math.min(100, Math.round((k1Done / NA) * 100));
    ldN.textContent = pad(p); ldBar.style.width = p + "%";
    if (p >= 100 && p2kind !== kind) { p2kind = kind; loader.classList.add("done"); phase2(); }
  }
  function phase1() {
    queue = []; k1Done = 0;
    loadStills();
    for (let a = 0; a < NA; a++) { if (blobs[kind].k1[a]) k1Done++; else queue.push({ k: kind, c: "k1", a }); }
    progress(); pump();
  }
  function phase2() {
    preloadLoops();
    for (let a = 0; a < NA; a++) if (!blobs[kind].k2[a]) queue.push({ k: kind, c: "k2", a });
    pump();
  }
  let head = { c: "k1", f: 1 };
  function want() {
    const keep = new Set(), ac = (head.f - 1) / PER | 0;
    for (let a = ac - WIN(); a <= ac + WIN(); a++) if (a >= 0 && a < NA) keep.add(head.c + a);
    if (head.c === "k1" && ac >= NA - 3) keep.add("k2" + 0);      // hold 2 sits between k1's end and k2's start
    if (head.c === "k2" && ac <= 2) keep.add("k1" + (NA - 1));
    for (const c of ["k1", "k2"]) for (let a = 0; a < NA; a++) {
      const B = bmps[kind][c];
      if (keep.has(c + a)) {
        if (!B[a] && blobs[kind][c][a]) {
          B[a] = "busy"; const k = kind;
          createImageBitmap(blobs[k][c][a]).then((bm) => { if (bmps[k][c][a] === "busy") { bmps[k][c][a] = bm; lastKey = ""; } else bm.close(); }, () => (bmps[k][c][a] = null));
        }
      } else if (B[a]) { if (B[a] !== "busy") B[a].close(); B[a] = null; }
    }
  }

  // ---------- the 4K stills (a1 is in the HTML for LCP; a2, a3 are set and pre-decoded once the film starts loading) ----------
  function loadStills() {
    stills.forEach((p, i) => {
      const n = i + 1, im = p.querySelector("img");
      if (i > 0) {
        const src = p.querySelector("source"); if (src) src.remove();
        im.srcset = kind === "m" ? `img/a${n}-m720.webp 720w, img/a${n}-m1690.webp 1690w` : `img/a${n}-1920.webp 1920w, img/a${n}-3840.webp 3840w`;
        im.src = kind === "m" ? `img/a${n}-m1690.webp` : `img/a${n}-1920.webp`;
      }
      if (i === 0) return;               // a1 is the LCP image, already on screen
      p.dataset.ready = "0";
      (im.decode ? im.decode() : Promise.resolve()).then(() => { p.dataset.ready = "1"; shown = ""; }, () => {});
    });
    placeBox();
  }

  // ---------- the picture box: 16:9 cover (desktop) or 1:2 cover (phone); stills and frames share it ----------
  let vw = 0, vh = 0, dpr = 1, box = { x: 0, y: 0, w: 1, h: 1 }, lastKey = "";
  function placeBox() {
    const ar = kind === "m" ? 1 / 2 : 16 / 9;
    const w = Math.max(vw, vh * ar), h = w / ar;
    box = { x: (vw - w) / 2, y: kind === "m" ? Math.min(0, vh - h) * 0.35 : (vh - h) / 2, w, h };
    loops.forEach((v) => Object.assign(v.style, { left: box.x + "px", top: box.y + "px", width: box.w + "px", height: box.h + "px" }));
    stills.forEach((p) => {
      Object.assign(p.style, { left: box.x + "px", top: box.y + "px", width: box.w + "px", height: box.h + "px" });
      p.querySelector("img").sizes = Math.round(box.w) + "px";
      p.querySelectorAll("source").forEach((s) => (s.sizes = Math.round(box.w) + "px"));
    });
    // desktop: the headline column runs from the inline-start edge to just short of the building (it starts at 28.5% of the frame).
    // On squarer screens that column gets too narrow, so the text moves down onto the road instead.
    if (kind === "d") {
      const pad = Math.max(24, vw * 0.035), edge = box.x + 0.285 * box.w, w = edge - pad - 28;
      stage.style.setProperty("--tpad", pad + "px");
      stage.style.setProperty("--tw", Math.round(Math.min(w, 520)) + "px");
      stage.dataset.tpos = w < 290 ? "bottom" : "side";
    } else stage.dataset.tpos = "phone";
  }
  function size() {
    vw = stage.clientWidth; vh = stage.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, kind === "m" ? 3 : 2);
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#22252A"; ctx.fillRect(0, 0, cv.width, cv.height);
    lastKey = ""; placeBox(); layout();
  }
  const ready = (c, a) => { const b = bmps[kind][c][a]; return b && b !== "busy"; };
  function nearest(c, f) {
    for (let d = 0; d < N; d++) { if (f - d >= 1 && ready(c, (f - d - 1) / PER | 0)) return f - d; if (f + d <= N && ready(c, (f + d - 1) / PER | 0)) return f + d; }
    return 0;
  }
  let drawn = "";
  function draw(c, f) {
    if (head.c !== c || ((head.f - 1) / PER | 0) !== ((f - 1) / PER | 0)) { head = { c, f }; want(); } else head.f = f;
    const ff = nearest(c, f); if (!ff) return;
    const key = kind + c + ff + "_" + vw + "x" + vh;
    if (key === lastKey) return;
    lastKey = key; drawn = c + ":" + ff;
    const im = bmps[kind][c][(ff - 1) / PER | 0], j = (ff - 1) % PER, fw = FW[kind], fh = FH[kind];
    ctx.drawImage(im, (j % COLS) * fw, (j / COLS | 0) * fh, fw, fh, box.x * dpr, box.y * dpr, box.w * dpr, box.h * dpr);
  }

  // ---------- timeline ----------
  let segs = [], total = 1, top0 = 0;
  const holdIdx = {};
  function layout() {
    top0 = root.getBoundingClientRect().top + window.scrollY;
    total = Math.max(1, root.offsetHeight - vh);
    const u = vh / 100, H = F.hold[kind] * u, CL = Math.max(20 * u, (total - 3 * H) / 2);
    segs = [{ t: "hold", k: 1, len: H }, { t: "clip", c: "k1", len: CL }, { t: "hold", k: 2, len: H }, { t: "clip", c: "k2", len: CL }, { t: "hold", k: 3, len: H }];
    let s = 0; segs.forEach((g, i) => { g.s = s; s += g.len; if (g.t === "hold") holdIdx[g.k] = i; });
    segs[4].len = Math.max(H, total - segs[4].s);
  }
  function locate(y) {
    const t = clamp(y, 0, total);
    for (let i = 0; i < segs.length; i++) { const g = segs[i]; if (t < g.s + g.len || i === segs.length - 1) return { i, p: clamp((t - g.s) / g.len) }; }
  }

  // ---------- the meter: five numbered milestones on the 26-month clock ----------
  const mFill = document.getElementById("mFill"), mBar = document.getElementById("mBar"), mMonth = document.getElementById("mMonth"), mPct = document.getElementById("mPct");
  const ticksOl = document.getElementById("mTicks");
  ticksOl.innerHTML = window.STAGES.map((s, i) => {
    const name = I.t("st_" + s.key);
    return `<li style="--at:${((s.start / MONTHS) * 100).toFixed(2)}%"><button type="button" data-m="${s.start}"><span class="tk-n">${i + 1}</span><span class="tk-l">${name}</span><span class="sr-only">, ${I.t("month")} ${s.start}</span></button></li>`;
  }).join("");
  const tickLis = [...ticksOl.querySelectorAll("li")];
  // a month → the scroll position where the meter shows it (k1 covers 0-50%, k2 50-100%, through the same smoothstep as the frames)
  function yForMonth(m) {
    const pct = m / MONTHS;
    if (pct <= 0) return segs[0].s + segs[0].len * 0.4;
    if (pct < 0.5) return segs[1].s + invss(pct / 0.5) * segs[1].len;
    if (pct === 0.5) return segs[2].s + segs[2].len * 0.4;
    if (pct < 1) return segs[3].s + invss((pct - 0.5) / 0.5) * segs[3].len;
    return segs[4].s + Math.min(segs[4].len, vh * 0.5) * 0.4;
  }
  ticksOl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    window.scrollTo({ top: top0 + yForMonth(+b.dataset.m), behavior: html.dataset.motion === "off" ? "auto" : "smooth" });
  });
  let lastPct = -1;
  function meter(pct) {
    mFill.style.transform = `scaleY(${pct.toFixed(4)})`;
    const P = Math.round(pct * 100), M = Math.round(pct * MONTHS);
    if (P !== lastPct) {
      lastPct = P;
      mPct.textContent = P + "%"; mMonth.textContent = M;
      mBar.setAttribute("aria-valuenow", P); mBar.setAttribute("aria-valuetext", I.t("meterText", { m: M, p: P }));
      tickLis.forEach((li, i) => li.classList.toggle("past", M >= window.STAGES[i].start));
    }
  }

  // ---------- living holds: a looping video of each hold's scene (every hold: a AI video image-to-video loop that starts and ends on the hold still) ----------
  // a hold's loop starts on the exact frame the scrub arrived at and crossfades in over the canvas; the 4K still stays underneath
  let liveK = -1, loopKind = "";
  function loopSrc() {
    if (loopKind === kind) return;
    loopKind = kind;
    loops.forEach((v, i) => {
      v.dataset.ok = "0"; v.classList.remove("on");
      // hold 1 is the hero: the whole build film (k1 + k2 + the finished building), plays by itself from load, no scroll needed
      if (i === 0) { v.poster = `film/loop/hero-${kind}.jpg`; v.src = `film/loop/hero-${kind}.mp4?v=1`; }
      else v.src = `film/loop/h${i + 1}-${kind}.mp4?v=5`;
      if (i === 0 || v.preload === "auto") v.load();
    });
  }
  loops.forEach((v) => {
    v.addEventListener("playing", () => { v.dataset.ok = "1"; if (+v.dataset.k === liveK) v.classList.add("on"); });
    v.addEventListener("error", () => { v.dataset.ok = "0"; v.classList.remove("on"); });
  });
  // autoplay refused (data saver, low-power mode): the hero film starts on the first touch, click or key
  const kick = () => { if (liveK === 1 && loops[0].paused) { const pr = loops[0].play(); if (pr && pr.catch) pr.catch(() => {}); } };
  ["pointerdown", "touchstart", "keydown"].forEach((ev) => window.addEventListener(ev, kick, { passive: true }));
  function preloadLoops() { loops.forEach((v, i) => { if (i && v.preload !== "auto") { v.preload = "auto"; v.load(); } }); }
  let kickAt = 0;
  function living(on) {
    if (on === liveK) {
      // watchdog: a loop the browser refused or paused (media-player limits on phones) gets another play() every 0.7 s
      const v = loops[on - 1];
      if (!v) return;
      if (v.paused && performance.now() - kickAt > 700) { kickAt = performance.now(); const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); }
      else if (!v.paused && v.readyState >= 3 && !v.classList.contains("on")) v.classList.add("on");
      return;
    }
    liveK = on;
    loops.forEach((v, i) => {
      const k = i + 1;
      if (k === on) {
        if (k > 1) try { v.currentTime = 0; } catch (e) {}
        const pr = v.play(); if (pr && pr.catch) pr.catch(() => {});
        if (v.preload !== "auto") v.preload = "auto";
        if (v.dataset.ok === "1" && v.readyState >= 3) v.classList.add("on");
      } else {
        v.classList.remove("on");
        setTimeout(() => { if (liveK !== k) v.pause(); }, 500);
      }
    });
  }

  // ---------- render one scroll position ----------
  let sy = -1, running = false, shown = "", lastT = 0;
  function render(pos) {
    const g = segs[pos.i], p = pos.p;
    let on = 0, c = "k1", f = 1, pct = 0;
    if (g.t === "hold") { on = g.k; c = g.k === 3 ? "k2" : "k1"; f = g.k === 1 ? 1 : N; pct = (g.k - 1) / 2; }
    else { c = g.c; const e = ss(p); f = 1 + Math.round(e * (N - 1)); pct = (g.c === "k1" ? 0 : 0.5) + e * 0.5; }
    const key = on + "|" + stills.map((s) => s.dataset.ready).join("");
    if (key !== shown) {
      shown = key;
      // a hold's 4K still shows once it is decoded; until then the exact clip frame underneath carries the picture
      stills.forEach((s, i) => s.classList.toggle("on", on === i + 1 && s.dataset.ready !== "0"));
      texts.forEach((t, i) => t.classList.toggle("on", on === i + 1));
      stage.dataset.hold = on;
    }
    living(on);
    draw(c, f);
    meter(pct);
  }

  function frame() {
    if (!running) return;
    const target = window.scrollY - top0;
    if (sy < 0 || Math.abs(target - sy) > vh * 1.5) sy = target; // a jump lands at once instead of replaying the film
    const now = performance.now(), dt = Math.min(64, now - (lastT || now)); lastT = now;
    sy += (target - sy) * (1 - Math.exp(-dt / 120)); // time-based glide: same feel at 60 and 120 Hz, a wheel notch eases in
    if (Math.abs(target - sy) < 0.5) sy = target;
    render(locate(sy));
    requestAnimationFrame(frame);
  }
  function start() { if (running || html.dataset.motion === "off") return; running = true; sy = -1; lastT = 0; requestAnimationFrame(frame); }
  function stop() { running = false; liveK = -1; loops.forEach((v) => { v.pause(); v.classList.remove("on"); }); }
  new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? start() : stop())), { rootMargin: "200px 0px" }).observe(root);

  // frames start loading after window.load, so they never hold back first paint or the load event
  let started = false;
  function init() {
    if (html.dataset.motion === "off") return;
    size(); loopSrc();
    if (!started) { started = true; if (document.readyState === "complete") phase1(); else window.addEventListener("load", phase1, { once: true }); }
    else phase1();
    shown = ""; render(locate(window.scrollY - top0));
  }
  let rt;
  window.addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (html.dataset.motion === "off") return;
      const k = portrait.matches ? "m" : "d";
      if (k !== kind) { kind = k; lastKey = ""; p2kind = ""; liveK = -1; loopSrc(); phase1(); }
      size(); shown = ""; render(locate(window.scrollY - top0));
    }, 120);
  });
  window.addEventListener("load", () => { if (html.dataset.motion !== "off") { layout(); } });
  document.addEventListener("motionchange", () => { if (html.dataset.motion === "off") stop(); else { init(); start(); } });
  // test hook (read-only): where each hold sits, what is drawn, whether stills are decoded
  window.CORDA_FILM = {
    segs: () => segs.map((g) => ({ t: g.t, k: g.k, c: g.c, s: g.s + top0, len: g.len })),
    drawn: () => drawn, kind: () => kind,
    stillReady: (k) => stills[k - 1].dataset.ready !== "0" && stills[k - 1].querySelector("img").complete,
    stillOn: (k) => stills[k - 1].classList.contains("on"),
    loopOn: (k) => loops[k - 1].classList.contains("on"), loopTime: (k) => loops[k - 1].currentTime,
    loops: () => loops.map((v) => ({ on: v.classList.contains("on"), t: +v.currentTime.toFixed(2), paused: v.paused })),
    atlases: () => [blobs[kind].k1.filter(Boolean).length, blobs[kind].k2.filter(Boolean).length],
    yForMonth: (m) => top0 + yForMonth(m),
  };
  init();
})();
