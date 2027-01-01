const EVENTS = JSON.parse($("data").textContent);
const GROUPS = { work: t("Work", "العمل"), buy: t("Shopping", "الشراء"), data: t("Personal data", "البيانات الشخصية") };
const say = (o, key) => o[ar ? `${key}_ar` : key] || "";
const iso = (day) => new Date(day - day.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const pretty = (day) => day.toLocaleDateString(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
// Whichever calendar is typed in, the other follows.
const number = (day) => Math.round((day - day.getTimezoneOffset() * 60000) / 86400000);
const fromGregorian = () => { if (!$("day").value) return; const [y, m, d] = Hijri.of(number(new Date(`${$("day").value}T00:00`))); $("hy").value = y; $("hm").value = m; $("hd").value = d; $("hSay").textContent = ""; };
const fromHijri = () => {
  const plain = (id) => Number($(id).value.replace(/[٠-٩]/g, (c) => "٠١٢٣٤٥٦٧٨٩".indexOf(c))), y = plain("hy"), m = plain("hm"), d = plain("hd");
  if (y < 1390 || y > 1500 || !d) { $("hSay").textContent = ""; return; }
  const n = d <= 30 ? Hijri.back(y, m, d) : null;
  $("hSay").textContent = n === null ? t("That month has no such day.", "لا يوجد هذا اليوم في ذلك الشهر.") : "";
  if (n !== null) $("day").value = new Date(n * 86400000).toISOString().slice(0, 10);
};
$("hm").append(...Hijri.MONTHS[ar ? "ar" : "en"].map((name, i) => Object.assign(make("option", name), { value: i + 1 })));
for (const id of ["hd", "hm", "hy"]) $(id).oninput = fromHijri;
$("day").oninput = fromGregorian;
let dates = [];
try { dates = JSON.parse(localStorage.getItem("deadlines")) || []; } catch { /* storage is off */ }
const keep = () => {
  try { localStorage.setItem("deadlines", JSON.stringify(dates)); } catch { /* storage is off */ }
  if (document.body.dataset.signed) fetch("/api/account/items", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "dates", body: JSON.stringify(dates) }) }).catch(() => {});
};
// Signed in, the dates follow the person. What is on this device is added to what the account already holds.
async function join() {
  const reply = await fetch("/api/account/items/dates", { cache: "no-store" }).catch(() => null);
  if (!reply || (!reply.ok && reply.status !== 404)) return;
  const theirs = reply.ok ? JSON.parse((await reply.json()).body) : [], same = (a) => `${a.id} ${a.day}`, known = new Set(theirs.map(same)), new_ = dates.filter((d) => !known.has(same(d)));
  dates = [...theirs, ...new_];
  draw();
  if (new_.length) keep();
}
for (const [id, name] of Object.entries(GROUPS)) {
  const group = make("optgroup");
  group.label = name;
  group.append(...EVENTS.filter((e) => e.group === id).map((e) => Object.assign(make("option", ar ? e.ar : e.en), { value: e.id })));
  $("what").append(group);
}
const chosen = () => EVENTS.find((e) => e.id === $("what").value);
const label = () => { const ask = say(chosen(), "ask"); $("dayLabel").textContent = ask.charAt(0).toUpperCase() + ask.slice(1); };
$("what").onchange = label;
$("day").value = iso(new Date());
fromGregorian();

// A calendar file, with a reminder two days before.
function calendar(title, note, day) {
  const clean = (s) => s.replace(/[\\;,]/g, (c) => `\\${c}`), stamp = iso(day).replace(/-/g, "");
  save("sundew-date.ics", "text/calendar", ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Sundew//EN", "BEGIN:VEVENT", `UID:${Date.now()}@sundew`, `DTSTAMP:${iso(new Date()).replace(/-/g, "")}T000000Z`, `DTSTART;VALUE=DATE:${stamp}`, `SUMMARY:${clean(title)}`, `DESCRIPTION:${clean(note)}`, "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-P2D", `DESCRIPTION:${clean(title)}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n"));
}

function draw() {
  const today = new Date(`${iso(new Date())}T00:00`);
  const rows = dates.flatMap((d, i) => { const event = EVENTS.find((e) => e.id === d.id); return event ? event.ends.map((end) => { const day = new Date(`${d.day}T00:00`); day.setDate(day.getDate() + end.days); return { event, end, day, i }; }) : []; }).sort((a, b) => a.day - b.day);
  $("empty").textContent = rows.length ? "" : t("No dates yet.", "لا توجد مواعيد بعد.");
  $("list").replaceChildren(...rows.map(({ event, end, day, i }) => {
    const left = Math.round((day - today) / 86400000), li = make("li"), acts = make("div", "", "acts");
    const count = left < 0 ? t(`Passed ${-left} ${left === -1 ? "day" : "days"} ago`, `انتهت قبل ${left === -2 ? "يومين" : arDays(-left)}`) : left === 0 ? t("Today", "اليوم") : t(`${left} ${left === 1 ? "day" : "days"} left`, `بقي ${arDays(left)}`);
    li.append(make("p", count, `verdict ${left < 0 ? "over" : left < 4 ? "soon" : ""}`), make("h3", pretty(day)), make("p", Hijri.say(number(day), ar), "quiet"), make("p", ar ? end.ar : end.en), make("p", [ar ? event.ar : event.en, say(end, "law"), say(end, "note")].filter(Boolean).join(". ").replace(/\.\./g, "."), "quiet"));
    const remind = make("button", t("Add to my calendar", "أضف إلى تقويمي"), "line small"), drop = make("button", t("Remove", "حذف"), "line small");
    remind.type = drop.type = "button";
    remind.onclick = () => calendar(ar ? end.ar : end.en, `${ar ? event.ar : event.en}. ${say(end, "law")}`, day);
    drop.onclick = () => { dates.splice(i, 1); keep(); draw(); };
    acts.append(remind, drop);
    li.append(acts);
    return li;
  }));
}
$("f").onsubmit = (event) => { event.preventDefault(); if (!$("day").value) { $("day").focus(); return; } dates.push({ id: $("what").value, day: $("day").value }); keep(); draw(); $("list").scrollIntoView({ behavior: "smooth", block: "nearest" }); };
const wanted = new URLSearchParams(location.search).get("what");
if (EVENTS.some((e) => e.id === wanted)) $("what").value = wanted;
label();
draw();
if (document.body.dataset.signed) join();
