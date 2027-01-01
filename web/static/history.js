const told = new Map(), thisDay = Math.floor(Date.now() / 86400000);
const number = (hijri) => { const [y, m, d] = hijri.split("-").map(Number); return Hijri.back(y, m, d) ?? Hijri.back(y, m, 29); };
const text = (n) => { const [y, m, d] = Hijri.of(n); return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`; };
const western = (n) => new Date(n * 86400000).toLocaleDateString(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const both = (hijri) => { const n = number(hijri); return `${western(n)}${ar ? "، " : ", "}${Hijri.say(n, ar)}`; };
let law, stops = [], shownNow = [];

const note = (v) => v.notes.map((x) => make("p", x, "change"));
function words(before, after) {
  const d = Past.diff(before, after), box = make("p", "", "wording");
  if (!d || d.kept < 0.3) return [make("p", "النص السابق", "tag"), make("p", before, "wording gone"), make("p", "النص الجديد", "tag"), make("p", after, "wording")];
  for (const [kind, run] of d.parts) { box.append(kind === "same" ? document.createTextNode(run.trimEnd()) : make(kind === "old" ? "del" : "ins", run.trimEnd()), run.endsWith("\n") ? "\n" : " "); }
  return [box];
}
function card(a, tag, cls, ...body) {
  const li = make("article", "", "card-past"), head = make("header");
  head.append(make("h3", a.label));
  li.append(head);
  if (tag) { const p = make("p", tag, `verdict ${cls}`); p.dir = document.documentElement.dir; p.lang = document.documentElement.lang; head.append(p); }
  li.append(...body);
  li.dataset.label = a.label;
  return li;
}
const SAY = { whole: [t("Rewritten", "أُعيدت كتابتها"), "soon"], gone: [t("Repealed", "أُلغيت"), "over"], new: [t("Added", "أُضيفت"), ""], part: [t("Part of it changed", "تغيّر جزء منها"), "soon"], silent: [t("Amended, but the official site does not show the new wording", "عُدلت، ولم ينشر الموقع الرسمي النص الجديد"), "soon"] };
function change([a, i]) {
  const v = a.versions[i], was = a.versions[i - 1], [tag, cls] = SAY[v.kind];
  if (v.kind === "whole" && was) return card(a, tag, cls, ...words(was.text, v.text));
  if (v.kind === "gone") return card(a, tag, cls, make("p", was ? was.text : "", "wording gone"));
  if (v.kind === "new") return card(a, tag, cls, make("p", v.text, "wording"));
  const old = make("details"), name = make("summary", "النص قبل هذا التعديل");
  old.append(name, make("p", was ? was.text : v.text, "wording"));
  return card(a, tag, cls, ...note(v), old);
}
function reading(a, day) {
  const i = Past.at(a.versions, day), v = a.versions[i], last = a.versions.length - 1;
  if (!v) return card(a, t("Did not exist yet", "لم تكن موجودة بعد"), "over");
  if (v.kind === "gone") return card(a, t("Already repealed", "كانت ملغاة"), "over");
  const wording = a.versions.slice(0, i + 1).findLastIndex((x) => x.kind !== "part" && x.kind !== "silent"), notes = a.versions.slice(wording + 1, i + 1).flatMap(note);
  const later = a.versions.slice(i + 1), tag = !later.length ? t("Same as today", "كما هي اليوم") : later.some((x) => x.kind === "gone") ? t("Since repealed", "أُلغيت لاحقاً") : t("Different today", "تختلف اليوم");
  return card(a, tag, later.length ? "soon" : "", ...notes, make("p", v.text, "wording"));
}
function show(title, say, cards, focus) {
  $("head").textContent = title;
  $("note").textContent = say;
  $("cards").replaceChildren(...cards);
  $("out").hidden = false;
  shownNow = cards;
  const wanted = focus && cards.find((c) => c.dataset.label === focus);
  for (const c of cards) c.classList.toggle("picked", c === wanted);
  (wanted || $("out")).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
}
const mark = (from) => { for (const b of $("line").children) b.setAttribute("aria-pressed", String(b.dataset.from === from)); };
function stop(s, focus) {
  mark(s.from);
  $("day").value = "";
  const n = s.hits.length;
  show(both(s.from), `${t(n === 1 ? "1 article changed" : `${n} articles changed`, n === 1 ? "تغيّرت مادة واحدة" : `المواد التي تغيّرت: ${n}`)}${s.by.length ? t(", by ", "، بموجب ") + s.by.join(t(" and ", " و")) : ""}.`, s.hits.map(change), focus);
}
function dated() {
  const n = Math.floor(new Date(`${$("day").value}T00:00:00Z`).getTime() / 86400000);
  if (!law || Number.isNaN(n)) return;
  mark("");
  if (law.issued && n < number(law.issued)) { show(western(n), t(`This law did not exist yet. It was issued on ${both(law.issued)}.`, `لم يكن هذا النظام قد صدر بعد. صدر في ${both(law.issued)}.`), []); return; }
  const day = text(Math.min(n, thisDay)), differ = law.articles.filter((a) => Past.at(a.versions, day) < a.versions.length - 1).length;
  show(western(n), t(`${differ} of its ${law.total} articles read differently from today. Here are all that ever changed. The rest have never been amended.`, `${differ} من مواده الـ ${law.total} تختلف عن اليوم. هذه كل المواد التي تغيّرت يوماً، أما البقية فلم تُعدّل.`), law.articles.map((a) => reading(a, day)));
}
async function load(id, then) {
  $("law").value = id;
  $("say").textContent = told.has(id) ? "" : t("Opening the law", "نفتح النظام");
  try {
    if (!told.has(id)) { const reply = await fetch(`/api/history/${id}`); if (!reply.ok) throw new Error(); told.set(id, await reply.json()); }
  } catch { $("say").textContent = t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى."); return; }
  law = told.get(id);
  stops = Past.stops(law.articles);
  $("say").textContent = "";
  const most = Math.max(...stops.map((s) => s.hits.length));
  $("line").replaceChildren(...stops.map((s) => {
    const b = make("button"), bar = make("i");
    b.type = "button";
    b.dataset.from = s.from;
    bar.style.height = `${8 + 64 * Math.sqrt(s.hits.length / most)}px`;
    b.append(make("b", String(s.hits.length)), bar, make("span", String(new Date(number(s.from) * 86400000).getUTCFullYear())));
    b.setAttribute("aria-label", `${both(s.from)}: ${s.hits.length}`);
    b.onclick = () => stop(s);
    return b;
  }));
  history.replaceState(null, "", `?law=${id}`);
  if (then) then();
  else if (stops.length) $("out").hidden = true;
}
$("law").onchange = () => load($("law").value, $("day").value ? dated : null);
$("day").onchange = dated;
$("day").max = new Date().toISOString().slice(0, 10);
$("f").onsubmit = (event) => event.preventDefault();
for (const b of document.querySelectorAll(".moments button")) b.onclick = () => load(b.dataset.law, () => stop(stops.find((s) => s.from === b.dataset.from), b.dataset.label));
Paper.menu($("get"), t("law on a date", "نص النظام في تاريخ"), () => ({ dir: "rtl", blocks: [{ t: "h1", x: law.title }, { t: "small", x: `${$("head").textContent} ${$("note").textContent}` },
  ...shownNow.flatMap((c) => [{ t: "h2", x: c.dataset.label }, ...[...c.querySelectorAll(".verdict, .change, .wording, .tag")].flatMap((n) => {
    if (!n.querySelector("del, ins")) return [{ t: "p", x: n.textContent }];
    const was = n.cloneNode(true), now = n.cloneNode(true);
    was.querySelectorAll("ins").forEach((x) => x.remove()); now.querySelectorAll("del").forEach((x) => x.remove());
    return [{ t: "p", x: `قبل: ${was.textContent.replace(/\s+/g, " ").trim()}` }, { t: "p", x: `بعد: ${now.textContent.replace(/\s+/g, " ").trim()}` }];
  })])] }));
const asked = new URLSearchParams(location.search).get("law");
load([...$("law").options].some((o) => o.value === asked) ? asked : $("law").value);
