// One after another, slowly enough for the AI, and the page keeps the results in its own memory.
let rows = [], running = false;
const LEVEL = { high: t("High risk", "خطر مرتفع"), medium: t("Some risk", "خطر متوسط"), low: t("Low risk", "خطر منخفض") };
const clock = new Worker("/static/clock.js"), waiting = new Map();
clock.onmessage = (event) => { waiting.get(event.data)(); waiting.delete(event.data); };
const wait = (ms) => new Promise((go) => { const id = crypto.randomUUID(); waiting.set(id, go); clock.postMessage({ id, ms }); });
const count = (r, kind) => r.points.filter((p) => p.kind === kind).length;
const tell = (text) => { $("say").textContent = text; $("say").hidden = !text; };
function badge(r) {
  if (r.found) return make("span", `${LEVEL[r.found.risk.level]} ${r.found.risk.score}`, `badge ${r.found.risk.level}`);
  if (!r.now) return make("span", r.fault ? t("Could not read it", "تعذرت قراءته") : running ? t("Waiting", "في الانتظار") : t("Not checked yet", "لم يُفحص بعد"), "badge");
  const box = make("span", t("Reading", "نقرأه"), "badge now"), mark = make("img");
  mark.src = "/static/logo.svg";
  mark.alt = "";
  box.prepend(mark);
  return box;
}
function draw() {
  const order = [...rows].sort((a, b) => (b.found?.risk.score ?? -1) - (a.found?.risk.score ?? -1)), ready = rows.filter((r) => r.found || r.fault).length;
  const left = rows.filter((r) => !r.found).length, level = (name) => rows.filter((r) => r.found?.risk.level === name).length, over = !running && ready === rows.length, open = new Set([...document.querySelectorAll("#list details[open]")].map((d) => d.dataset.name));
  $("verdict").textContent = over ? (level("high") ? t(`Do not sign ${level("high")} of these ${rows.length} yet`, `لا توقع ${level("high")} من ${rows.length} بعد`) : t("None of these is high risk", "لا يوجد بينها خطر مرتفع")) : running ? t(`Checking ${Math.min(ready + 1, rows.length)} of ${rows.length}`, `نفحص ${Math.min(ready + 1, rows.length)} من ${rows.length}`) : t(`${ready} of ${rows.length} checked`, `فُحص ${ready} من ${rows.length}`);
  const minutes = Math.ceil((rows.length - ready) * 13 / 60);
  $("sub").textContent = over ? t(`${level("high")} high risk, ${level("medium")} some risk, ${level("low")} low risk`, `${level("high")} خطر مرتفع، ${level("medium")} متوسط، ${level("low")} منخفض`) : running ? t(`About ${minutes} ${minutes === 1 ? "minute" : "minutes"} left. Keep this page open.`, `بقي نحو ${minutes} دقيقة. أبقِ الصفحة مفتوحة.`) : "";
  $("track").firstChild.style.width = `${ready / rows.length * 100}%`;
  $("track").setAttribute("aria-valuemax", rows.length);
  $("track").setAttribute("aria-valuenow", ready);
  $("track").hidden = over;
  $("list").replaceChildren(...order.map((r) => {
    const li = make("li"), head = make(r.found ? "details" : "div"), top = make(r.found ? "summary" : "div", "", "file"), name = make("div");
    const dot = r.name.lastIndexOf(".");
    name.append(make("b", dot > 0 ? r.name.slice(0, dot) : r.name), make("i", r.found ? t(`${count(r.found, "breaks")} against the law, ${count(r.found, "care")} to watch`, `${count(r.found, "breaks")} مخالفة، ${count(r.found, "care")} للانتباه`) : r.fault || (dot > 0 ? r.name.slice(dot + 1).toUpperCase() : "")));
    top.append(name, badge(r));
    head.append(top);
    if (r.found) {
      const seen = r.found.points.filter((p) => p.kind !== "good");
      head.dataset.name = r.name;
      head.open = open.has(r.name);
      head.append(...(seen.length ? seen.map((p) => quote(`${p.title}${p.article ? `${ar ? "، " : ", "}${p.article}` : ""}`, p.quote, "")) : [make("p", t("Nothing against the law that we can see.", "لا نرى فيه ما يخالف النظام."), "quiet")]));
    }
    li.append(head);
    return li;
  }));
  $("f").hidden = rows.length > 0;
  $("lead").hidden = rows.length > 0;
  $("again").hidden = running;
  $("stop").hidden = !running && !left;
  $("stop").textContent = running ? t("Stop", "توقف") : t(`Check the other ${left}`, `افحص الباقي (${left})`);
  $("sheet").hidden = running || !rows.some((r) => r.found);
}
async function one(r) {
  r.now = true;
  r.fault = "";
  draw();
  try {
    for (let n = 0; ; n++) {
      try {
        if (!r.text) {
          const reply = await fetch("/api/extract", { method: "POST", body: r.file }), data = await reply.json();
          if (!reply.ok) throw new Error(data.detail);
          r.text = data.text.slice(0, 200000);
        }
        r.found = await post("/api/library/review", { text: r.text });
        delete r.file;
        delete r.text;
        break;
      } catch (error) { if (n > 2 || !/minute|دقيقة/.test(error.message)) throw error; await wait(20000); }
    }
  } catch (error) {
    r.fault = sorry(error);
    if (/today's|حد اليوم/.test(r.fault)) { running = false; tell(r.fault); r.fault = ""; }  // no use asking 49 more times
  }
  r.now = false;
}
async function start(files) {
  if (running || !files.length) return;
  rows = [...files].slice(0, 50).map((file) => ({ file, name: file.name }));
  $("out").hidden = false;
  tell(files.length > 50 ? t("Only the first 50 are checked.", "تُفحص أول 50 فقط.") : "");
  await go();
}
async function go() {
  running = true;
  for (const r of rows.filter((one) => !one.found)) {
    if (!running) break;
    const began = Date.now();
    await one(r);
    draw();
    if (running && r !== rows.at(-1)) await wait(Math.max(0, 13000 - (Date.now() - began)));
  }
  running = false;
  draw();
}
$("files").onchange = () => { start($("files").files); $("files").value = ""; };
for (const kind of ["dragover", "dragleave", "drop"]) $("zone").addEventListener(kind, (event) => { event.preventDefault(); $("zone").classList.toggle("drop", kind === "dragover"); if (kind === "drop") start(event.dataTransfer.files); });
$("again").onclick = () => { rows = []; tell(""); $("out").hidden = true; $("f").hidden = $("lead").hidden = false; };
$("stop").onclick = () => { if (!running) { tell(""); go(); return; } running = false; tell(t("It stops after this one.", "يتوقف بعد هذا العقد.")); };
// A cell that starts with = + - or @ would run as a formula in Excel, so it gets a quote in front.
const cell = (x) => `"${String(x).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
$("sheet").onclick = () => save(`${t("contracts", "العقود")}.csv`, "text/csv", [[t("File", "الملف"), t("Risk out of 100", "الخطر من 100"), t("Kind", "النوع"), t("Point", "النقطة"), t("The contract says", "نص العقد"), t("Article", "المادة"), t("It could say", "يمكن أن يقول")], ...rows.flatMap((r) => (r.found ? (r.found.points.length ? r.found.points.map((p) => [r.name, r.found.risk.score, p.kind, p.title, p.quote, p.article ? `${p.law_title}، ${p.article}` : "", p.instead]) : [[r.name, r.found.risk.score, "", t("Nothing found", "لا شيء"), "", "", ""]]) : [[r.name, "", "", r.fault || "", "", "", ""]]))].map((line) => line.map(cell).join(",")).join("\r\n"));
