// CORDA: a fictional construction and development company (Lumou sector demo). No address, no phone number, no real people.
// "LumOU DB" (Supabase). The anon key is public by design; RLS lets anon read visible projects and insert leads only.
window.DB = {
  url: "https://hjlxuihsfsmnypzvrpwr.supabase.co",
  key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhqbHh1aWhzZnNtbnlwenZycHdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMTUwMjMsImV4cCI6MjExMTg5MTAyM30.Y1mDdNGX3MtqXDED7kO2zLrP9juIHU2zxB2YaG1a4V4",
  schema: "corda",
};

// Contact for the accessibility statement and privacy page. A placeholder is never shown.
window.SITE = { email: "hello@example.com", a11yChecked: "2026-12-18" };
window.isPlaceholder = (s) => !s || /example|sample|placeholder|test@|הדוגמה|примерн|المثال/i.test(String(s));

// Fallback for corda.projects (the site works before setup.sql is run). Names are invented; no addresses.
const L = (en, he, ru, ar) => ({ en, he, ru, ar });
window.PROJECTS = [
  { slug: "linden", sort: 1, visible: true, hero: true, status: "delivered", progress: 100, floors: 8, units: 32, delivery_year: 2025, delivery_q: 3,
    name: L("The Linden", "בית לינדן", "Дом «Линден»", "بيت ليندن"),
    summary: L("Eight floors of glass and concrete on a corner plot. The building in the film.", "שמונה קומות של זכוכית ובטון על מגרש פינתי. הבניין מהסרט.", "Восемь этажей стекла и бетона на угловом участке. Здание из фильма.", "ثمانية طوابق من الزجاج والخرسانة على قطعة أرض زاوية. المبنى الذي في الفيلم.") },
  { slug: "harbour-row", sort: 2, visible: true, hero: false, status: "construction", progress: 60, floors: 14, units: 56, delivery_year: 2027, delivery_q: 4,
    name: L("Harbour Row", "שורת הנמל", "Харбор Роу", "صف الميناء"),
    summary: L("Fourteen floors near the water. The frame reached the ninth floor this month.", "ארבע עשרה קומות ליד המים. השלד הגיע החודש לקומה התשיעית.", "Четырнадцать этажей у воды. В этом месяце каркас дошёл до девятого этажа.", "أربعة عشر طابقاً قرب الماء. وصل الهيكل هذا الشهر إلى الطابق التاسع.") },
  { slug: "olive-court", sort: 3, visible: true, hero: false, status: "planning", progress: 10, floors: 10, units: 40, delivery_year: 2029, delivery_q: 2,
    name: L("Olive Court", "חצר הזית", "Олив Корт", "ساحة الزيتون"),
    summary: L("Ten floors around a planted courtyard. Plans are with the planning committee.", "עשר קומות סביב חצר מגוננת. התוכניות בוועדה לתכנון ובנייה.", "Десять этажей вокруг зелёного двора. Проект на рассмотрении в комиссии.", "عشرة طوابق حول فناء مزروع. المخططات لدى لجنة التخطيط.") },
];

// The build sequence: five stages, numbered because they ARE a sequence. Months are where each stage starts on the 26-month clock.
window.STAGES = [
  { key: "permit", start: 0, months: 5 },
  { key: "found", start: 5, months: 4 },
  { key: "frame", start: 9, months: 7 },
  { key: "env", start: 16, months: 6 },
  { key: "hand", start: 22, months: 4 },
];

// Scroll film. Two clips of 121 frames (24 fps) in sprite atlases of 8 (4 x 2).
// film/d = 1920x1080 frames; film/m = 600x1200 phone frames (a band 44% wide, tight on the building, sky and road extended).
// Timeline: hold1 (a1), k1, hold2 (a2), k2, hold3 (a3). Holds in vh of scroll; the clips share what is left.
// k1's last frame and k2's first frame match a2, and k2's last frame matches a3, within 0.1 px (cv2 ECC on the neighbour buildings).
window.FILM = {
  frames: 121,
  hold: { d: 34, m: 30 },
  months: 26,
};
