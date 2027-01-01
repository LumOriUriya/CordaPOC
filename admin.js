// CORDA admin: Google sign-in (LumGateUriya or LumOriUriya only); edit the projects (corda.projects); read and mark leads (corda.leads).
(function () {
  const ADMIN_EMAIL = "lumgateuriya@gmail.com";
  const ADMINS = [ADMIN_EMAIL, "lumoriuriya@gmail.com"];
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  if (!window.supabase) { $("loginView").hidden = false; $("loginMsg").textContent = "לא ניתן לטעון את רכיב ההתחברות. נסו לרענן."; return; }
  const sb = window.supabase.createClient(window.DB.url, window.DB.key);
  const tbl = (n) => sb.schema(window.DB.schema).from(n);
  const LANGS = [["he", "עברית", "rtl"], ["en", "English", "ltr"], ["ru", "Русский", "ltr"], ["ar", "العربية", "rtl"]];
  const STATUS = { planning: "בתכנון", construction: "בבנייה", delivered: "נמסר" };
  const INTEREST = { buy: "קניית דירה", land: "שותפות בקרקע", supplier: "ספק" };
  function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 2400); }

  // field kinds: i18n (jsonb in 4 languages), slug, num, bool, status
  const DEF = {
    projects: { title: "פרויקטים", one: "פרויקט", cols: ["שם", "מצב", "התקדמות", "קומות", "דירות", "מסירה", "מוצג"],
      row: (r) => [r.name?.he || r.slug, STATUS[r.status] || r.status, r.progress + "%", r.floors, r.units, `Q${r.delivery_q} ${r.delivery_year}`, r.visible ? "כן" : "לא"],
      fields: [["slug", "מזהה (אנגלית, ללא רווחים)", "slug"], ["name", "שם", "i18n"], ["summary", "תיאור קצר", "i18n"], ["status", "מצב", "status"],
        ["progress", "התקדמות (0-100)", "num"], ["floors", "קומות", "num"], ["units", "דירות", "num"], ["delivery_year", "שנת מסירה", "num"], ["delivery_q", "רבעון מסירה (1-4)", "num"],
        ["sort", "סדר", "num"], ["hero", "פרויקט ראשי (עם התמונה)", "bool"], ["visible", "מוצג באתר", "bool"]] },
  };
  let tab = "projects", rows = [], editing = null;

  // ---------- auth (same flow as the sibling sites) ----------
  async function route() {
    const { data } = await sb.auth.getSession();
    const email = data.session?.user?.email?.toLowerCase();
    if (email && !ADMINS.includes(email)) { await sb.auth.signOut(); $("loginMsg").textContent = `${email} לא מורשה לניהול האתר.`; return route(); }
    $("loginView").hidden = !!email; $("appView").hidden = !email;
    if (email) load();
  }
  $("googleBtn").onclick = async () => {
    $("loginMsg").textContent = "";
    const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname, queryParams: { login_hint: ADMIN_EMAIL, prompt: "select_account" } } });
    if (error) $("loginMsg").textContent = error.message;
  };
  $("logoutBtn").onclick = async () => { await sb.auth.signOut(); route(); };

  document.querySelector(".tabs").onclick = (e) => {
    const b = e.target.closest(".tab"); if (!b) return;
    document.querySelectorAll(".tab").forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
    tab = b.dataset.tab; load();
  };

  // ---------- lists ----------
  async function load() {
    const isLeads = tab === "leads";
    $("paneH").textContent = isLeads ? "פניות" : DEF[tab].title;
    $("addBtn").hidden = isLeads;
    $("tbody").innerHTML = `<tr><td>טוען…</td></tr>`;
    const q = isLeads ? tbl("leads").select("*").order("created_at", { ascending: false }).limit(500) : tbl(tab).select("*").order("sort");
    const { data, error } = await q;
    if (error) { $("note").textContent = "הטבלה עוד לא קיימת: צריך להריץ את supabase/setup.sql ולהוסיף את corda ל-Exposed schemas. (" + error.message + ")"; $("tbody").innerHTML = ""; $("thead").innerHTML = ""; return; }
    rows = data;
    if (isLeads) {
      $("note").textContent = rows.length ? `${rows.length} פניות, החדשות למעלה.` : "אין עדיין פניות.";
      $("thead").innerHTML = `<tr>${["התקבל", "שם", "אימייל", "עניין", "פרויקט", "הודעה", "שפה", "מצב", '<span class="sr">מחיקה</span>'].map((h) => `<th scope="col">${h}</th>`).join("")}</tr>`;
      const st = { new: "חדשה", replied: "נענתה", closed: "סגורה" };
      $("tbody").innerHTML = rows.map((r) => `<tr>
        <td><bdi>${new Date(r.created_at).toLocaleString("he-IL")}</bdi></td><td>${esc(r.name)}</td>
        <td><a href="mailto:${esc(r.email)}" dir="ltr">${esc(r.email)}</a></td><td>${esc(INTEREST[r.interest] || r.interest)}</td><td>${esc(r.project || "")}</td>
        <td class="msgcell">${esc(r.message || "")}</td><td>${esc(r.lang || "")}</td>
        <td><label class="sr" for="st${r.id}">מצב הפנייה של ${esc(r.name)}</label><select id="st${r.id}" data-status="${r.id}">${Object.entries(st).map(([v, l]) => `<option value="${v}"${r.status === v ? " selected" : ""}>${l}</option>`).join("")}</select></td>
        <td><button class="btn btn-danger sm" type="button" data-del="${r.id}">מחיקה<span class="sr"> של הפנייה של ${esc(r.name)}</span></button></td></tr>`).join("");
      return;
    }
    const d = DEF[tab];
    $("note").textContent = `${rows.length} שורות. השינויים מופיעים באתר מיד.`;
    $("thead").innerHTML = `<tr>${d.cols.map((h) => `<th scope="col">${h}</th>`).join("")}<th scope="col"><span class="sr">פעולות</span></th></tr>`;
    $("tbody").innerHTML = rows.map((r) => `<tr>${d.row(r).map((v) => `<td><bdi>${esc(v)}</bdi></td>`).join("")}
      <td class="acts"><button class="btn btn-line sm" type="button" data-edit="${esc(r.slug)}">עריכה<span class="sr"> ${esc(d.row(r)[0])}</span></button>
      <button class="btn btn-danger sm" type="button" data-del="${esc(r.slug)}">מחיקה<span class="sr"> ${esc(d.row(r)[0])}</span></button></td></tr>`).join("");
  }
  $("tbody").onclick = async (e) => {
    const ed = e.target.closest("[data-edit]"), del = e.target.closest("[data-del]");
    if (ed) openEdit(rows.find((r) => r.slug === ed.dataset.edit));
    if (del && confirm("למחוק?")) {
      const { error } = tab === "leads" ? await tbl("leads").delete().eq("id", +del.dataset.del) : await tbl(tab).delete().eq("slug", del.dataset.del);
      if (error) toast(error.message); else { toast("נמחק"); load(); }
    }
  };
  $("tbody").onchange = async (e) => {
    const s = e.target.closest("[data-status]"); if (!s) return;
    const { error } = await tbl("leads").update({ status: s.value }).eq("id", +s.dataset.status);
    toast(error ? error.message : "עודכן");
  };

  // ---------- edit / add ----------
  $("addBtn").onclick = () => openEdit(null);
  function openEdit(r) {
    editing = r; const d = DEF[tab];
    $("editTitle").textContent = (r ? "עריכת " : "הוספת ") + d.one;
    $("fields").innerHTML = d.fields.map(([k, label, kind]) => {
      if (kind === "i18n") return `<fieldset class="langs"><legend>${label}</legend>${LANGS.map(([l, n, dir]) => `<label>${n}<input data-k="${k}" data-l="${l}" dir="${dir}" value="${esc(r?.[k]?.[l] || "")}"${l === "he" || l === "en" ? " required" : ""} /></label>`).join("")}</fieldset>`;
      if (kind === "bool") return `<label class="row"><input type="checkbox" data-k="${k}"${(!r && k === "visible") || r?.[k] ? " checked" : ""} /> ${label}</label>`;
      if (kind === "status") return `<label>${label}<select data-k="${k}">${Object.entries(STATUS).map(([v, l]) => `<option value="${v}"${(r?.[k] || "planning") === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>`;
      if (kind === "slug") return `<label>${label}<input data-k="${k}" dir="ltr" pattern="[a-z0-9_\\-]{2,40}" required value="${esc(r?.[k] || "")}"${r ? " readonly" : ""} /></label>`;
      return `<label>${label}<input data-k="${k}" type="number" min="0" step="1" required value="${esc(r?.[k] ?? "")}" /></label>`;
    }).join("");
    $("editMsg").textContent = ""; $("editDlg").showModal();
  }
  $("cancelBtn").onclick = () => $("editDlg").close();
  $("editForm").onsubmit = async (e) => {
    e.preventDefault();
    const btn = $("saveBtn"); btn.disabled = true; $("editMsg").textContent = "";
    try {
      const rec = { updated_at: new Date().toISOString() };
      $("fields").querySelectorAll("[data-k]").forEach((el) => {
        const k = el.dataset.k;
        if (el.dataset.l) { rec[k] = rec[k] || {}; const v = el.value.trim(); if (v) rec[k][el.dataset.l] = v; }
        else if (el.type === "checkbox") rec[k] = el.checked;
        else if (el.type === "number") rec[k] = +el.value || 0;
        else rec[k] = el.value.trim();
      });
      if (!/^[a-z0-9_-]{2,40}$/.test(rec.slug)) throw new Error("מזהה לא תקין: אותיות אנגליות קטנות, ספרות ומקף.");
      if (rec.progress > 100 || rec.delivery_q < 1 || rec.delivery_q > 4) throw new Error("התקדמות עד 100, רבעון 1 עד 4.");
      const { error } = editing ? await tbl(tab).update(rec).eq("slug", editing.slug) : await tbl(tab).insert(rec);
      if (error) throw error;
      $("editDlg").close(); toast("נשמר. מופיע באתר."); load();
    } catch (err) { $("editMsg").textContent = err.message || String(err); } finally { btn.disabled = false; }
  };

  sb.auth.onAuthStateChange(() => {});
  route();
})();
