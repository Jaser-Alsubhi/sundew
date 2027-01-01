const { library } = JSON.parse($("data").textContent);
const isLink = (text) => /^(https?:\/\/\S+|[\w-]+(\.[\w-]+)*\.[a-z]{2,}(\/\S*)?)$/i.test(text.trim());
const TITLES = { job: t("Check a job contract", "افحص عقد عمل"), rent: t("Check a rental contract", "افحص عقد إيجار"), sale: t("Check a purchase or its terms", "افحص شراءً أو شروطه"), supplier: t("Check a business contract", "افحص عقداً تجارياً"), loan: t("Check a loan or instalment contract", "افحص عقد قرض أو تقسيط") };
const kind = new URLSearchParams(location.search).get("kind");
if (TITLES[kind]) $("checkTitle").textContent = TITLES[kind];

let file = null, last = null;

function card(point) {
  const item = make("li", "", "item");
  item.id = `point-${last.points.indexOf(point)}`;
  item.tabIndex = -1;
  const sure = { both: t("Two readings agree", "اتفقت قراءتان"), second: t("Found on the second reading. Check it yourself", "ظهر في القراءة الثانية. راجعه بنفسك"), sum: t("Plain arithmetic, no AI", "حساب عادي دون ذكاء اصطناعي") }[point.sure];
  item.append(make("h4", point.title), make("p", point.why), quote(t("The document says", "يقول المستند"), point.quote, point.kind === "breaks" ? "bad" : ""));
  if (point.law_quote) item.append(quote(`${point.law_title}${ar ? "،" : ","} ${point.article}`, point.law_quote, "law"));
  if (point.instead) {
    const better = quote(t("It could say", "يمكن أن يقول"), "", "add"), button = make("button", t("Copy", "نسخ"), "line small");
    better.querySelector("blockquote").append(...changed(point.quote, point.instead));
    button.type = "button";
    button.onclick = () => copyFrom(button, point.instead);
    better.append(button);
    item.append(better);
  }
  const foot = make("p", "", "meta"), find = make("button", t("Show it in the document", "اعرضه في المستند"), "link");
  find.type = "button";
  find.onclick = () => { const spot = document.querySelector(`[data-point="${last.points.indexOf(point)}"]`); $("traps").open = true; spot.scrollIntoView({ block: "center", behavior: calm }); spot.classList.add("here"); setTimeout(() => spot.classList.remove("here"), 1800); };
  if (sure) foot.append(make("span", sure));
  if (last.text.includes(point.quote)) foot.append(find);
  item.append(foot);
  return item;
}
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

// The new sentence with only the words that changed standing out.
function changed(before, after) {
  const a = before.split(/\s+/), b = after.split(/\s+/);
  if (a.length * b.length > 40000) return [after];
  const best = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) best[i][j] = a[i] === b[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (j < b.length) {
    if (i < a.length && a[i] === b[j]) { out.push(["same", b[j++]]); i++; } else if (i < a.length && best[i + 1][j] >= best[i][j + 1]) i++; else out.push(["new", b[j++]]);
  }
  const runs = [];
  for (const [how, word] of out) { if (runs.length && runs[runs.length - 1][0] === how) runs[runs.length - 1][1] += ` ${word}`; else runs.push([how, word]); }
  return runs.flatMap(([how, words], n) => [n ? " " : "", how === "new" ? make("ins", words) : words]);
}

// A message to the other side, one line for each change. Nothing is sent from here.
function request() {
  const wanted = last.points.filter((p) => p.instead), arabic = /[\u0600-\u06ff]/.test(last.text.slice(0, 300));
  const lines = wanted.map((p, n) => (arabic ? `${n + 1}. البند: «${p.quote}»\nالمقترح: «${p.instead}»\nالسبب: ${p.law_title}، ${p.article}.` : `${n + 1}. It says: "${p.quote}"\nI suggest: "${p.instead}"\nReason: ${p.law_title}, ${p.article}.`));
  return arabic ? `السلام عليكم،\n\nشكراً على إرسال العقد. قرأته بعناية، وأود تعديل ${counted(wanted.length, "بند واحد", "بندين", "بنود", "بنداً")} قبل التوقيع ليتوافق مع النظام:\n\n${lines.join("\n\n")}\n\nيسعدني التوقيع بعد التعديل. شكراً لكم.` : `Hello,\n\nThank you for sending the contract. I have read it carefully and would like ${wanted.length === 1 ? "one change" : `${wanted.length} changes`} before signing, so that it follows the law:\n\n${lines.join("\n\n")}\n\nI am happy to sign once these are in. Thank you.`;
}

// The list on «My contracts» lives in this browser. It holds the name, the dates and the score, never the text.
$("keepIt").onclick = async () => {
  const button = $("keepIt"), count = (k) => last.points.filter((p) => p.kind === k).length;
  button.disabled = true;
  try {
    const stamps = await (await fetch("/api/stamps")).json(), list = JSON.parse(localStorage.getItem("contracts") || "[]"), now = Date.now();
    list.unshift({ id: now, name: file ? file.name.replace(/\.\w+$/, "").slice(0, 90) : `${last.kind ? last.kind[ar ? "ar" : "en"] : t("Contract", "عقد")}, ${westernDay(new Date())}`, kind: last.kind, when: now, breaks: count("breaks"), care: count("care"), score: last.risk ? last.risk.score : 0, dates: last.dates || [], laws: Object.fromEntries(last.laws.map((l) => [l, stamps[l] || ""])) });
    localStorage.setItem("contracts", JSON.stringify(list.slice(0, 200)));
    const link = make("a", t("Kept. Open my contracts", "حُفظ. افتح عقودي"), "line button");
    link.href = `${base}/my-contracts`;
    button.replaceWith(link);
  } catch { button.disabled = false; window.toast(t("Your browser did not let us keep it.", "لم يسمح المتصفح بحفظه.")); }
};

// The dates the document names, ready for a calendar, each with a reminder two weeks before.
function diary(dates) {
  const clean = (s) => s.replace(/([\\,;])/g, "\\$1").replace(/\s+/g, " "), stamp = (d) => d.replace(/-/g, "");
  const events = dates.map((d, i) => ["BEGIN:VEVENT", `UID:${stamp(d.day)}-${i}@sundew`, `DTSTAMP:${stamp(new Date().toISOString().slice(0, 10))}T000000Z`, `DTSTART;VALUE=DATE:${stamp(d.day)}`, `SUMMARY:${clean(t("Date in your contract", "موعد في عقدك"))}`, `DESCRIPTION:${clean(d.say)}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${clean(d.say.slice(0, 80))}`, "TRIGGER:-P14D", "END:VALARM", "END:VEVENT"].join("\r\n"));
  const link = make("a");
  link.href = URL.createObjectURL(new Blob([["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Sundew//EN", ...events, "END:VCALENDAR"].join("\r\n")], { type: "text/calendar" }));
  link.download = "contract-dates.ics";
  link.click();
}

// A picture of the result to share: the score and the counts, and not one word of the document.
async function picture() {
  const c = Object.assign(document.createElement("canvas"), { width: 1080, height: 1080 }), g = c.getContext("2d"), logo = new Image(), face = ar ? "SD Arabic" : "SD Display", plain = ar ? "SD Arabic" : "SD Text";
  await Promise.all([document.fonts.load(`800 90px "${face}"`), document.fonts.load(`400 40px "${plain}"`), new Promise((go) => { logo.onload = logo.onerror = go; logo.src = "/static/logo.svg"; })]);
  const n = (k) => last.points.filter((p) => p.kind === k).length, edge = ar ? 1080 - 90 : 90, write = (text, y, size, colour, bold) => { g.font = `${bold ? 800 : 400} ${size}px "${bold ? face : plain}"`; g.fillStyle = colour; g.fillText(text, edge, y); };
  g.fillStyle = "#210a14"; g.fillRect(0, 0, 1080, 1080); g.direction = ar ? "rtl" : "ltr"; g.textAlign = "start";
  g.globalAlpha = .13; g.drawImage(logo, ar ? -330 : 430, 320, 980, 980); g.globalAlpha = 1;
  g.drawImage(logo, ar ? 900 : 90, 84, 90, 90);
  write(last.kind ? last.kind[ar ? "ar" : "en"] : t("A document", "مستند"), 290, 52, "#d6c6bd");
  write(`${last.risk.score}`, 540, 270, { high: "#ff4f74", medium: "#ffb872", low: "#c5dc5c" }[last.risk.level], true);
  write(t("risk out of 100", "درجة الخطر من 100"), 615, 46, "#fbf3ec");
  [[n("breaks"), t("break the law", "تخالف النظام"), "#ff7f9a"], [n("care"), t("to watch out for", "تستحق الانتباه"), "#ffb872"], [n("good"), t("in my favour", "في صالحي"), "#c5dc5c"]].forEach(([count, words, colour], i) => write(`${count}  ${words}`, 740 + i * 72, 50, colour, true));
  write(t("Checked with Sundew", "فُحص في Sundew"), 1000, 40, "#d6c6bd");
  const link = make("a");
  link.href = c.toDataURL("image/png"); link.download = "sundew.png"; link.click();
}

// The whole document, with every sentence worth stopping at marked. Pressing one opens its card.
function trap(text) {
  const spots = last.points.map((p, i) => ({ i, kind: p.kind, at: text.indexOf(p.quote), end: text.indexOf(p.quote) + p.quote.length })).filter((s) => s.at >= 0).sort((a, b) => a.at - b.at || "breaks care good".indexOf(a.kind) - "breaks care good".indexOf(b.kind));
  const page = $("marked");
  page.replaceChildren();
  let from = 0;
  for (const s of spots) {
    if (s.at < from) continue;
    const mark = make("button", text.slice(s.at, s.end), `mark ${s.kind}`);
    mark.type = "button";
    mark.title = last.points[s.i].title;
    mark.dataset.point = s.i;
    mark.onclick = () => { const item = $(`point-${s.i}`); item.closest("details").open = true; item.scrollIntoView({ block: "center" }); item.focus({ preventScroll: true }); };
    page.append(text.slice(from, s.at), mark);
    from = s.end;
  }
  page.append(text.slice(from));
  $("traps").hidden = !spots.length;
}

// The reader's own Word file, with each fix as a tracked change. Any other kind of file gets a marked copy.
async function fix() {
  const changes = last.points.filter((p) => p.instead).map((p) => ({ old: p.quote, new: p.instead })), button = $("fix");
  busy(button, true, t("Writing the changes", "نكتب التعديلات"));
  $("fixSay").textContent = "";
  try {
    if (file && /\.docx$/i.test(file.name)) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let raw = "";
      for (let i = 0; i < bytes.length; i += 32768) raw += String.fromCharCode(...bytes.subarray(i, i + 32768));
      const reply = await fetch("/api/redline", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ file: btoa(raw), changes }) });
      const count = reply.ok ? Number(reply.headers.get("X-Changed")) : 0;
      if (count) {
        const link = make("a");
        link.href = URL.createObjectURL(await reply.blob());
        link.download = file.name.replace(/\.docx$/i, t(" fixed.docx", " معدّل.docx"));
        link.click();
        $("fixSay").textContent = count < changes.length ? t(`${count} of ${changes.length} changes are in the file. Copy the others from the cards below.`, `أضفنا ${count} من ${changes.length} تعديلات إلى الملف. انسخ الباقي من البطاقات أدناه.`) : t("Every change is marked in your file. Accept or reject each one in Word.", "كل التعديلات مؤشّرة في ملفك. اقبلها أو ارفضها في Word.");
        busy(button, false);
        return;
      }
    }
    // Not a Word file, or none of the sentences were found in it: write a new one with the changes marked.
    let rest = last.text;
    const runs = [];
    for (const c of changes.filter((c) => last.text.includes(c.old)).sort((a, b) => last.text.indexOf(a.old) - last.text.indexOf(b.old))) {
      const at = rest.indexOf(c.old);
      if (at < 0) continue;
      runs.push({ x: rest.slice(0, at) }, { x: c.old, del: true }, { x: c.new, ins: true });
      rest = rest.slice(at + c.old.length);
    }
    runs.push({ x: rest });
    Paper.give(Paper.docx({ dir: /[\u0600-\u06ff]/.test(last.text.slice(0, 300)) ? "rtl" : "ltr", blocks: [{ t: "p", x: runs.filter((r) => r.x) }] }), t("document fixed.docx", "المستند معدّلاً.docx"));
    $("fixSay").textContent = t("Every change is marked in the Word file. Accept or reject each one.", "كل التعديلات مؤشّرة في ملف Word. اقبلها أو ارفضها.");
  } catch { $("fixSay").textContent = t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى."); }
  busy(button, false);
}

function show(data, text, still) {
  last = { ...data, text };
  for (const id of ["nextBox", "fixBox"]) $(id).hidden = true;
  const groups = [["breaks", t("Breaks the law", "يخالف النظام"), "illegal"], ["care", t("Lawful, but know this before you sign", "نظامي، لكن انتبه قبل التوقيع"), "weak"], ["good", t("In your favour", "في صالحك"), "met"]];
  const count = (k) => data.points.filter((p) => p.kind === k).length;
  $("docSummary").textContent = data.points.length
    ? t(`${count("breaks")} breaking the law, ${count("care")} to watch, ${count("good")} in your favour`, `${count("breaks")} مخالف للنظام، و${count("care")} للانتباه، و${count("good")} في صالحك`)
    : still ? t("Reading", "نقرأ") : t("Nothing stood out", "لا شيء يستدعي الانتباه");
  const risk = data.risk, level = risk && { high: t("High risk. Do not sign it as it is.", "خطر مرتفع. لا توقعه كما هو."), medium: t("Some risk. Ask for changes first.", "خطر متوسط. اطلب التعديل أولاً."), low: t("Low risk.", "خطر منخفض.") }[risk.level];
  $("risk").hidden = !risk || !data.points.length;
  $("docKind").textContent = data.kind ? data.kind[ar ? "ar" : "en"] : "";
  if (risk) { $("risk").className = `risk ${risk.level}`; $("riskSay").textContent = level; $("riskNumber").textContent = risk.score; }
  $("docLaws").textContent = data.laws.length ? `${t("Compared with", "قورن مع")}: ${data.laws.join(ar ? "، " : ", ")}` : "";
  $("docGroups").replaceChildren(...groups.filter(([k]) => count(k)).map(([k, title, cls]) => {
    const box = make("details", "", `group ${cls}`), head = make("summary"), list = make("ol");
    box.open = true;
    head.append(make("h3", title), make("span", String(count(k)), "count"));
    list.append(...data.points.filter((p) => p.kind === k).map(card));
    box.append(head, list);
    return box;
  }));
  const fixes = data.points.filter((p) => p.instead).length, dates = (data.dates || []).filter((d) => new Date(d.day) > new Date());
  $("planted").hidden = !(data.planted || []).length;
  if (data.planted && data.planted.length) $("planted").textContent = t(`Someone put words in this document for an AI to read: “${data.planted[0]}”. They were ignored. Read the document closely.`, `في هذا المستند كلمات موجهة إلى الذكاء الاصطناعي: «${data.planted[0]}». تجاهلناها، فاقرأ المستند بتمعن.`);
  $("calendar").hidden = !dates.length;
  $("calendar").onclick = () => diary(dates);
  $("fixBox").hidden = !fixes;
  $("fixSay").textContent = "";
  trap(text);
  const first = $("docResult").hidden;
  $("docResult").hidden = false;
  if (still) { $("fixBox").hidden = true; } else { $("nextBox").hidden = false; $("askChange").hidden = !fixes; $("share").hidden = !risk; }
  if (first) { $("docResult").focus({ preventScroll: true }); $("docResult").scrollIntoView({ behavior: calm }); }
}

// What is known so far, drawn again each time a little more arrives.
function live(text) {
  const so = { points: [], laws: [], kind: null }, early = [];
  let sentences = 0, read = 0;
  return (step) => {
    if (step.sentences) { sentences = step.sentences; so.kind = step.kind; }
    if (step.ahead) { $("docSay").textContent = t(`Busy right now. ${step.ahead === 1 ? "You are next" : `${step.ahead} people are before you`}.`, `الضغط كبير الآن. ${step.ahead === 1 ? "دورك التالي" : `قبلك ${step.ahead} في الانتظار`}.`); return; }
    if (step.planted) so.planted = step.planted;
    if (step.laws) so.laws = step.laws;
    if (step.early) early.push(...step.early);
    if (step.points) so.points.push(...step.points);
    if (step.read) read = step.read;
    const waiting = early.filter((e) => !so.points.some((p) => p.quote === e.quote));
    $("docTrack").hidden = false;
    $("docBar").style.width = `${Math.max(6, step.early && !read ? 45 : (read / sentences) * 100)}%`;
    $("docSay").textContent = read ? t(`Read ${read} of ${sentences} sentences`, `قرأنا ${read} من ${sentences} جملة`) : early.length ? t("First reading done. A second reader is checking it.", "انتهت القراءة الأولى، والثانية تراجعها الآن.") : so.laws.length ? t(`Reading ${sentences} sentences against ${so.laws.length} laws`, `نقارن ${sentences} جملة مع ${counted(so.laws.length, "نظام واحد", "نظامين", "أنظمة", "نظاماً")}`) : t("Finding the laws that apply", "نبحث عن الأنظمة المنطبقة");
    const shown = [...so.points, ...(read < sentences ? waiting : [])];
    if (shown.length) show({ ...so, points: shown }, text, true);
  };
}

async function check() {
  const text = $("doc").value.trim();
  if ($("docGo").disabled) return;
  if (isLink(text)) { location.href = `${base}/policy?check=${encodeURIComponent(text)}`; return; }
  if (text.length < 20) { $("docSay").textContent = t("Paste at least a few sentences first.", "الصق بضع جمل على الأقل."); $("doc").focus(); return; }
  $("docGo").disabled = true;
  $("docResult").hidden = true;
  try {
    const { tool } = await post("/api/sort", { text });
    if (tool === "/policy") {
      sessionStorage.setItem("draft", text);
      sessionStorage.setItem("go", "1");
      location.href = `${base}/policy`;
      return;
    }
    if (!library) throw new Error(t("This does not look like a privacy policy, and contracts are not open yet. Ask Sundew can still read it with you.", "لا يبدو هذا سياسة خصوصية، وفحص العقود لم يُفتح بعد. يمكن لـ Ask Sundew أن يقرأه معك."));
    $("docSay").textContent = t("Finding the laws that apply", "نبحث عن الأنظمة المنطبقة");
    show(await follow("/api/library/stream", { text }, live(text)), text);
    $("docSay").textContent = "";
  } catch (error) { $("docSay").textContent = error instanceof TypeError ? t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى.") : error.message; }
  $("docTrack").hidden = true;
  $("docGo").disabled = false;
}

async function load(chosen) {
  if (!chosen) return;
  $("docSay").textContent = t("Reading the file", "نقرأ الملف");
  try {
    const reply = await fetch("/api/extract", { method: "POST", body: chosen }), data = await reply.json();
    if (!reply.ok) throw new Error(data.detail);
    $("doc").value = data.text;
    file = chosen;
    $("docSay").textContent = "";
    check();
  } catch (error) { $("docSay").textContent = error instanceof TypeError ? t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى.") : error.message; }
}

$("fix").onclick = fix;
$("askChange").onclick = () => { $("letter").textContent = request(); $("letterBox").hidden = false; $("letterBox").scrollIntoView({ block: "nearest", behavior: calm }); };
$("letterCopy").onclick = () => copyFrom($("letterCopy"), $("letter").textContent);
$("share").onclick = picture;
$("askIt").onclick = () => { try { sessionStorage.setItem(`typed:${base}/what-if`, JSON.stringify({ text: last.text })); } catch { /* storage is off */ } location.href = `${base}/what-if`; };
$("doc").addEventListener("input", () => { file = null; });
$("docForm").onsubmit = (event) => { event.preventDefault(); check(); };
$("docFile").onchange = () => { load($("docFile").files[0]); $("docFile").value = ""; };
const carries = (event) => [...event.dataTransfer.types].includes("Files");
addEventListener("dragover", (event) => { if (carries(event)) { event.preventDefault(); $("doc").classList.add("drop"); } });
addEventListener("dragleave", (event) => { if (!event.relatedTarget) $("doc").classList.remove("drop"); });
addEventListener("drop", (event) => { $("doc").classList.remove("drop"); if (carries(event)) { event.preventDefault(); load(event.dataTransfer.files[0]); } });
$("doc").addEventListener("paste", (event) => {
  if (event.clipboardData.files.length) { event.preventDefault(); load(event.clipboardData.files[0]); return; }
  setTimeout(() => { if (isLink($("doc").value)) check(); });
});
if (navigator.clipboard && navigator.clipboard.readText) {
  $("docPaste").hidden = false;
  $("docPaste").onclick = async () => { try { $("doc").value = await navigator.clipboard.readText(); check(); } catch { $("doc").focus(); } };
}
try { if (sessionStorage.getItem("go")) { sessionStorage.removeItem("go"); setTimeout(check); } } catch { /* storage is off */ }
