// The side panel inside Microsoft Word. It reads the open document, and writes only when a button is pressed.
const KIND = { breaks: [t("Breaks the law", "مخالف للنظام"), "over"], care: [t("Think twice", "انتبه"), "soon"], good: [t("Better than the law asks", "أفضل مما يوجبه النظام"), ""] };
let points = [], done = new Set();
const say = (text) => { $("say").textContent = text; };

// Word can search for 255 characters at most, so a long sentence is found by its start and its end.
async function locate(context, quote) {
  const clean = quote.trim(), options = { matchCase: false, ignoreSpace: true, ignorePunct: true }, escape = (s) => s.replace(/\^/g, "^^");
  const look = async (text, from) => { const found = (from || context.document.body).search(escape(text), options); found.load("items"); await context.sync(); return found.items; };
  if (clean.length <= 240) return (await look(clean))[0] || null;
  const [start] = await look(clean.slice(0, 120));
  if (!start) return null;
  const rest = start.getRange("Start").expandTo(context.document.body.getRange("End")), [end] = await look(clean.slice(-120), rest);
  return end ? start.expandTo(end) : null;
}
const show = (point) => Word.run(async (context) => { const range = await locate(context, point.quote); if (!range) throw new Error("lost"); range.select(); await context.sync(); });
async function put(list) {
  let count = 0;
  await Word.run(async (context) => {
    const doc = context.document;
    doc.load("changeTrackingMode");
    await context.sync();
    const before = doc.changeTrackingMode;
    doc.changeTrackingMode = "TrackAll";
    await context.sync();
    try {
      for (const point of list) {
        const range = await locate(context, point.quote);
        if (!range) continue;
        range.insertText(point.instead, "Replace");
        await context.sync();
        done.add(point);
        count++;
      }
    } finally { doc.changeTrackingMode = before; await context.sync(); }
  });
  return count;
}
function draw() {
  $("points").replaceChildren(...points.map((point) => {
    const li = make("li"), [name, cls] = KIND[point.kind], acts = make("div", "", "acts"), find = make("button", t("Show me", "أرني"), "line small");
    li.append(make("p", name, `verdict ${cls}`), make("h3", point.title), make("p", point.why));
    if (point.law_quote) li.append(quote(`${point.law_title}${ar ? "،" : ","} ${point.article}`, point.law_quote, "law"));
    find.type = "button";
    find.onclick = () => show(point).catch(() => say(t("That sentence has changed since the check.", "تغيرت هذه الجملة بعد الفحص.")));
    acts.append(find);
    if (point.instead) {
      li.append(quote(t("It could say", "يمكن أن يقول"), point.instead, "add"));
      const fix = make("button", done.has(point) ? t("It is in", "وُضع") : t("Put it in", "ضعه"), "line small");
      fix.type = "button";
      fix.disabled = done.has(point);
      fix.onclick = async () => { fix.disabled = true; const n = await put([point]).catch(() => 0); say(n ? t("It is in as a tracked change.", "أُضيف تعديلاً مؤشّراً.") : t("That sentence was not found in the document.", "لم نجد هذه الجملة في المستند.")); draw(); };
      acts.append(fix);
    }
    li.append(acts);
    return li;
  }));
  $("all").hidden = !points.some((p) => p.instead && !done.has(p));
}
async function check(selected) {
  const button = $(selected ? "part" : "go");
  say("");
  $("out").hidden = true;
  busy(button, true, t("Reading it", "نقرأه الآن"));
  try {
    const text = await Word.run(async (context) => { const from = selected ? context.document.getSelection() : context.document.body; from.load("text"); await context.sync(); return from.text.replace(/\r/g, "\n").trim(); });
    if (text.length < 20) throw new Error(selected ? t("Select a few sentences first.", "حدد بضع جمل أولاً.") : t("The document is empty.", "المستند فارغ."));
    const found = await post("/api/library/review", { text: text.slice(0, 200000) });
    points = found.points.sort((a, b) => "breaks care good".indexOf(a.kind) - "breaks care good".indexOf(b.kind));
    done = new Set();
    $("out").hidden = false;
    $("risk").hidden = !points.length;
    $("risk").className = `risk ${found.risk.level}`;
    $("riskNumber").textContent = found.risk.score;
    $("riskSay").textContent = { high: t("High risk", "خطر مرتفع"), medium: t("Some risk", "خطر متوسط"), low: t("Low risk", "خطر منخفض") }[found.risk.level];
    if (!points.length) say(t("Nothing stood out. That does not make it lawful.", "لم نجد ما يلفت النظر، وهذا لا يعني أنه نظامي."));
    draw();
    $("out").focus();
  } catch (error) { say(error.message); }
  busy(button, false);
}
Office.onReady((info) => {
  if (info.host !== "Word") { say(t("Open this inside Microsoft Word.", "افتح هذه الصفحة داخل Microsoft Word.")); $("go").disabled = $("part").disabled = true; return; }
  $("go").onclick = () => check(false);
  $("part").onclick = () => check(true);
  $("fixAll").onclick = async () => {
    const list = points.filter((p) => p.instead && !done.has(p));
    busy($("fixAll"), true, t("Writing", "نكتب"));
    const n = await put(list).catch(() => 0);
    busy($("fixAll"), false);
    say(t(`${n} of ${list.length} fixes are in as tracked changes.`, `أُضيف ${n} من ${list.length} تصحيحات كتعديلات مؤشّرة.`));
    draw();
  };
});
