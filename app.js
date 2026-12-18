// CORDA page behaviour: wording, header, motion switch, build stages, projects (+ dialog), contact form.
(function () {
  const I = window.I18N, t = I.t, html = document.documentElement, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const txt = (o) => { const r = I.pick(o); return r.l === I.lang ? esc(r.v) : `<span lang="${r.l}" dir="ltr">${esc(r.v)}</span>`; };
  const num = new Intl.NumberFormat(I.locale);
  I.apply(); I.selects();
  document.title = t("title");
  document.querySelector('meta[name="description"]').content = t("desc");
  ["n1", "n2", "n3"].forEach((id) => { const el = $(id); el.textContent = num.format(+el.textContent.replace(/,/g, "")); });

  // ---------- header: transparent over the film, graphite after it; phone menu ----------
  const hdr = $("hdr"), film = $("film"), burger = $("burger"), nav = $("nav");
  function hdrState() { hdr.classList.toggle("solid", html.dataset.motion === "off" ? window.scrollY > 40 : film.getBoundingClientRect().bottom <= 72); }
  window.addEventListener("scroll", hdrState, { passive: true }); hdrState();
  function menu(open) { burger.setAttribute("aria-expanded", String(open)); nav.classList.toggle("open", open); hdr.classList.toggle("menu-open", open); burger.setAttribute("aria-label", t(open ? "close" : "menu")); }
  burger.onclick = () => menu(burger.getAttribute("aria-expanded") !== "true");
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) menu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("open")) { menu(false); burger.focus(); } });

  // ---------- motion switch (persisted; defaults to off under prefers-reduced-motion) ----------
  const mb = $("motionBtn");
  const mLabel = () => (mb.textContent = t(html.dataset.motion === "off" ? "motionOn" : "motionOff"));
  mb.onclick = () => {
    html.dataset.motion = html.dataset.motion === "off" ? "on" : "off";
    try { localStorage.setItem("siteMotion", html.dataset.motion); } catch (e) {}
    mLabel(); hdrState(); document.dispatchEvent(new Event("motionchange"));
  };
  mLabel();

  // ---------- how we build: five numbered stages, each column as wide as its share of the 26 months ----------
  $("stages").innerHTML = window.STAGES.map((s, i) => `<li style="--m:${s.months}">
    <span class="sg-n" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>
    <h3><span class="sr-only">${i + 1}. </span>${esc(t("st_" + s.key))}</h3>
    <p>${esc(t("sl_" + s.key))}</p>
    <p class="sg-d"><bdi>${esc(t("monthsN", { n: s.months }))}</bdi><span class="sg-r">${esc(t("monthsRange", { a: s.start, b: s.start + s.months }))}</span></p>
  </li>`).join("");
  $("stages").style.setProperty("--cols", window.STAGES.map((s) => s.months + "fr").join(" "));

  // ---------- projects (corda.projects, fallback data.js) ----------
  const DB = window.DB, H = { apikey: DB.key, Authorization: "Bearer " + DB.key, "Accept-Profile": DB.schema };
  const get = (path) => fetch(`${DB.url}/rest/v1/${path}`, { headers: H }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  let projects = window.PROJECTS.slice();
  const statusText = (p) => p.status === "delivered" ? t("stDelivered", { y: p.delivery_year }) : p.status === "construction" ? t("stConstruction", { p: p.progress }) : t("stPlanning");
  const pbar = (p, name) => `<div class="pbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.progress}" aria-label="${esc(t("progressOf", { name, p: p.progress }))}"><i style="width:${p.progress}%"></i></div>`;
  function renderProjects() {
    const ok = projects.filter((p) => p.visible !== false).sort((a, b) => (b.hero ? 1 : 0) - (a.hero ? 1 : 0) || a.sort - b.sort);
    $("pgrid").innerHTML = ok.map((p) => {
      const name = I.pick(p.name).v;
      const img = p.hero ? `<figure class="pc-img"><img src="img/a3-1920.webp" srcset="img/a3-1920.webp 1920w, img/a3-3840.webp 3840w" sizes="(max-width: 900px) 100vw, 60vw" alt="${esc(t("a3"))}" width="3840" height="2160" loading="lazy" decoding="async" /></figure>` : "";
      return `<li class="pcard${p.hero ? " hero" : ""} st-${esc(p.status)}">
        ${img}
        <div class="pc-body">
          <p class="pc-status">${esc(statusText(p))}</p>
          <h3><button class="pc-link" type="button" data-p="${esc(p.slug)}">${txt(p.name)}</button></h3>
          <p class="pc-sum">${txt(p.summary)}</p>
          ${pbar(p, name)}
          <p class="pc-more" aria-hidden="true">${esc(t("details"))}</p>
        </div>
      </li>`;
    }).join("");
    fillProjects();
  }
  function fillProjects() {
    const v = $("fProject").value;
    $("fProject").innerHTML = `<option value="">${esc(t("fProjectNone"))}</option>` +
      projects.filter((p) => p.visible !== false).sort((a, b) => a.sort - b.sort).map((p) => `<option value="${esc(p.slug)}">${esc(I.pick(p.name).v)}</option>`).join("");
    if (v && [...$("fProject").options].some((o) => o.value === v)) $("fProject").value = v;
  }
  renderProjects();
  get("projects?select=*&visible=eq.true&order=sort").then((rows) => { if (Array.isArray(rows) && rows.length) { projects = rows; renderProjects(); } });

  // ---------- project dialog ----------
  const dlg = $("pdlg"); let opener = null, cur = null;
  $("pgrid").addEventListener("click", (e) => {
    const b = e.target.closest("[data-p]"); if (!b) return;
    const p = projects.find((x) => x.slug === b.dataset.p); if (!p) return;
    opener = b; cur = p;
    const name = I.pick(p.name).v;
    $("pdStatus").textContent = statusText(p);
    $("pdTitle").innerHTML = txt(p.name);
    $("pdSum").innerHTML = txt(p.summary);
    const bar = $("pdBar"); bar.setAttribute("aria-valuenow", p.progress); bar.setAttribute("aria-label", t("progressOf", { name, p: p.progress })); bar.firstElementChild.style.width = p.progress + "%";
    $("pdUnits").innerHTML = `<bdi>${num.format(p.units)}</bdi>`;
    $("pdFloors").innerHTML = `<bdi>${num.format(p.floors)}</bdi>`;
    $("pdDelivery").innerHTML = `<bdi>${esc(t("quarter", { q: p.delivery_q, y: p.delivery_year }))}</bdi>`;
    dlg.showModal();
  });
  // a click on the card (outside the title button) opens it too; keyboard users use the button
  $("pgrid").addEventListener("click", (e) => { if (e.target.closest("[data-p]")) return; const c = e.target.closest(".pcard"); if (c) c.querySelector("[data-p]").click(); });
  const closeDlg = () => dlg.close();
  $("pdClose").onclick = closeDlg;
  dlg.addEventListener("click", (e) => { if (e.target === dlg) closeDlg(); });
  dlg.addEventListener("close", () => { if (opener && !dlg.dataset.go) opener.focus(); delete dlg.dataset.go; });
  $("pdUpdates").onclick = () => {
    dlg.dataset.go = "1"; dlg.close();
    $("fProject").value = cur.slug; $("fInterest").value = "buy";
    $("contact").scrollIntoView({ behavior: html.dataset.motion === "off" ? "auto" : "smooth", block: "start" });
    $("fName").focus({ preventScroll: true });
  };

  // ---------- contact form → corda.leads (anon insert only) ----------
  $("consentLabel").innerHTML = esc(t("fConsent")).replace("{privacy}", `<a href="privacy.html">${esc(t("privacyLink"))}</a>`);
  const form = $("form"), st = $("fStatus");
  function fieldErr(input, errId, msg) { input.setAttribute("aria-invalid", msg ? "true" : "false"); $(errId).textContent = msg || ""; return !msg; }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    st.textContent = ""; st.className = "status";
    const nameV = $("fName").value.trim(), email = $("fEmail").value.trim();
    const ok = [
      fieldErr($("fName"), "eName", nameV ? "" : t("fReq")),
      fieldErr($("fEmail"), "eEmail", !email ? t("fReq") : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? "" : t("fBadEmail")),
      fieldErr($("fConsent"), "eConsent", $("fConsent").checked ? "" : t("fNeedConsent")),
    ];
    if (ok.includes(false)) { form.querySelector('[aria-invalid="true"]').focus(); return; }
    const btn = $("fSend");
    btn.disabled = true; btn.textContent = t("fSending");
    try {
      const r = await fetch(`${DB.url}/rest/v1/leads`, {
        method: "POST",
        headers: { apikey: DB.key, Authorization: "Bearer " + DB.key, "Content-Profile": DB.schema, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ name: nameV, email, interest: $("fInterest").value, project: $("fProject").value || null, message: $("fMsg").value.trim() || null, consent: true, lang: I.lang }),
      });
      if (!r.ok) throw new Error(r.status);
      form.reset(); fillProjects(); st.textContent = t("fOk"); st.classList.add("ok");
    } catch (err) {
      st.textContent = t("fErr"); st.classList.add("bad");
    } finally { btn.disabled = false; btn.textContent = t("fSend"); }
  });
})();
