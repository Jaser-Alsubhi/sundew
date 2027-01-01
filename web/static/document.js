const { library } = JSON.parse($("data").textContent);
const isLink = (text) => /^(https?:\/\/\S+|[\w-]+(\.[\w-]+)*\.[a-z]{2,}(\/\S*)?)$/i.test(text.trim());
const TITLES = { job: t("Check a job contract", "افحص عقد عمل"), rent: t("Check a rental contract", "افحص عقد إيجار"), sale: t("Check a purchase or its terms", "افحص شراءً أو شروطه"), supplier: t("Check a business contract", "افحص عقداً تجارياً") };
const kind = new URLSearchParams(location.search).get("kind");
if (TITLES[kind]) $("checkTitle").textContent = TITLES[kind];

let file = null, last = null;

function card(point) {
  const item = make("li", "", "item");
  item.id = `point-${last.points.indexOf(point)}`;
  item.tabIndex = -1;
  item.append(make("h4", point.title), make("p", point.why), quote(t("The document says", "يقول المستند"), point.quote, point.kind === "breaks" ? "bad" : ""));
  if (point.law_quote) item.append(quote(`${point.law_title}${ar ? "،" : ","} ${point.article}`, point.law_quote, "law"));
  if (point.instead) {
    const better = quote(t("It could say", "يمكن أن يقول"), point.instead, "add"), button = make("button", t("Copy", "نسخ"), "line small");
    button.type = "button";
    button.onclick = () => copyFrom(button, point.instead);
    better.append(button);
    item.append(better);
  }
  return item;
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

function show(data, text) {
  last = { ...data, text };
  const groups = [["breaks", t("Breaks the law", "يخالف النظام"), "illegal"], ["care", t("Lawful, but know this before you sign", "نظامي، لكن انتبه قبل التوقيع"), "weak"], ["good", t("In your favour", "في صالحك"), "met"]];
  const count = (k) => data.points.filter((p) => p.kind === k).length;
  $("docSummary").textContent = data.points.length
    ? t(`${count("breaks")} breaking the law, ${count("care")} to watch, ${count("good")} in your favour`, `${count("breaks")} مخالف للنظام، و${count("care")} للانتباه، و${count("good")} في صالحك`)
    : t("Nothing stood out", "لا شيء يستدعي الانتباه");
  const risk = data.risk, level = risk && { high: t("High risk. Do not sign it as it is.", "خطر مرتفع. لا توقعه كما هو."), medium: t("Some risk. Ask for changes first.", "خطر متوسط. اطلب التعديل أولاً."), low: t("Low risk.", "خطر منخفض.") }[risk.level];
  $("risk").hidden = !risk || !data.points.length;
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
  const fixes = data.points.filter((p) => p.instead).length;
  $("fixBox").hidden = !fixes;
  $("fixSay").textContent = "";
  trap(text);
  $("docResult").hidden = false;
  $("docResult").focus({ preventScroll: true });
  $("docResult").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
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
    $("docSay").textContent = t("Comparing every sentence with the law. Usually under a minute.", "نقارن كل جملة بالنظام. أقل من دقيقة عادةً.");
    show(await post("/api/library/review", { text }), text);
    $("docSay").textContent = "";
  } catch (error) { $("docSay").textContent = error instanceof TypeError ? t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى.") : error.message; }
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
