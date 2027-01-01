// One after another, slowly enough for the AI, and the page keeps the results in its own memory.
let rows = [], running = false;
const LEVEL = { high: t("High risk", "خطر مرتفع"), medium: t("Some risk", "خطر متوسط"), low: t("Low risk", "خطر منخفض") };
const clock = new Worker("/static/clock.js"), waiting = new Map();
clock.onmessage = (event) => { waiting.get(event.data)(); waiting.delete(event.data); };
const wait = (ms) => new Promise((go) => { const id = crypto.randomUUID(); waiting.set(id, go); clock.postMessage({ id, ms }); });
const count = (r, kind) => r.points.filter((p) => p.kind === kind).length;
function draw() {
  const order = [...rows].sort((a, b) => (b.found?.risk.score ?? -1) - (a.found?.risk.score ?? -1)), ready = rows.filter((r) => r.found || r.fault).length;
  $("verdict").textContent = running || rows.some((r) => !r.found && !r.fault) ? t(`${ready} of ${rows.length} checked`, `فُحص ${ready} من ${rows.length}`) : t(`${rows.filter((r) => r.found?.risk.level === "high").length} of ${rows.length} should not be signed as they are`, `${rows.filter((r) => r.found?.risk.level === "high").length} من ${rows.length} لا توقع كما هي`);
  $("list").replaceChildren(...order.map((r) => {
    const li = make("li"), head = make("details"), top = make("summary");
    top.append(make("b", r.found ? String(r.found.risk.score) : "", r.found ? r.found.risk.level : ""), make("span", r.name), make("i", r.found ? t(`${LEVEL[r.found.risk.level]}, ${count(r.found, "breaks")} against the law, ${count(r.found, "care")} to watch`, `${LEVEL[r.found.risk.level]}، ${count(r.found, "breaks")} مخالفة، ${count(r.found, "care")} للانتباه`) : r.fault || (r.now ? t("Reading it", "نقرأه الآن") : running ? t("Waiting", "في الانتظار") : t("Not checked yet", "لم يُفحص بعد"))));
    head.append(top, ...(r.found ? r.found.points.filter((p) => p.kind !== "good").map((p) => { const box = quote(`${p.title}${p.article ? `${ar ? "، " : ", "}${p.article}` : ""}`, p.quote, ""); return box; }) : []));
    li.append(head);
    return li;
  }));
  const left = rows.filter((r) => !r.found).length;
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
    if (/today's|حد اليوم/.test(r.fault)) { running = false; $("say").textContent = r.fault; r.fault = ""; }  // no use asking 49 more times
  }
  r.now = false;
}
async function start(files) {
  if (running || !files.length) return;
  rows = [...files].slice(0, 50).map((file) => ({ file, name: file.name }));
  $("out").hidden = false;
  $("say").textContent = files.length > 50 ? t("Only the first 50 are checked.", "تُفحص أول 50 فقط.") : "";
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
$("stop").onclick = () => { if (!running) { $("say").textContent = ""; go(); return; } running = false; $("say").textContent = t("It stops after this one.", "يتوقف بعد هذا العقد."); };
// A cell that starts with = + - or @ would run as a formula in Excel, so it gets a quote in front.
const cell = (x) => `"${String(x).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
$("sheet").onclick = () => save(`${t("contracts", "العقود")}.csv`, "text/csv", [[t("File", "الملف"), t("Risk out of 100", "الخطر من 100"), t("Kind", "النوع"), t("Point", "النقطة"), t("The contract says", "نص العقد"), t("Article", "المادة"), t("It could say", "يمكن أن يقول")], ...rows.flatMap((r) => (r.found ? (r.found.points.length ? r.found.points.map((p) => [r.name, r.found.risk.score, p.kind, p.title, p.quote, p.article ? `${p.law_title}، ${p.article}` : "", p.instead]) : [[r.name, r.found.risk.score, "", t("Nothing found", "لا شيء"), "", "", ""]]) : [[r.name, "", "", r.fault || "", "", "", ""]]))].map((line) => line.map(cell).join(",")).join("\r\n"));
