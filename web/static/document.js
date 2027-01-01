const { ar, base, library, copy, copied } = JSON.parse(document.getElementById("data").textContent);
const $ = (id) => document.getElementById(id);
const t = (en, arabic) => (ar ? arabic : en);
const isLink = (text) => /^(https?:\/\/\S+|[\w-]+(\.[\w-]+)*\.[a-z]{2,}(\/\S*)?)$/i.test(text.trim());
const TITLES = { job: t("Check a job contract", "افحص عقد عمل"), rent: t("Check a rental contract", "افحص عقد إيجار"), sale: t("Check a purchase or its terms", "افحص شراءً أو شروطه"), supplier: t("Check a business contract", "افحص عقداً تجارياً") };
const kind = new URLSearchParams(location.search).get("kind");
if (TITLES[kind]) $("checkTitle").textContent = TITLES[kind];

function make(tag, text, cls) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

function quote(label, text, cls) {
  const box = make("div", "", "quote"), block = make("blockquote", text, cls);
  block.dir = "auto";
  box.append(make("span", label, "tag"), block);
  return box;
}

function card(point) {
  const item = make("li", "", "item");
  item.append(make("h4", point.title), make("p", point.why), quote(t("The document says", "يقول المستند"), point.quote, point.kind === "breaks" ? "bad" : ""));
  if (point.law_quote) item.append(quote(`${point.law_title}${ar ? "،" : ","} ${point.article}`, point.law_quote, "law"));
  if (point.instead) {
    const better = quote(t("It could say", "يمكن أن يقول"), point.instead, "add"), button = make("button", copy, "line small");
    button.type = "button";
    button.onclick = async () => { await navigator.clipboard.writeText(point.instead); button.textContent = copied; setTimeout(() => { button.textContent = copy; }, 1600); };
    better.append(button);
    item.append(better);
  }
  return item;
}

function show(data) {
  const groups = [["breaks", t("Breaks the law", "يخالف النظام"), "illegal"], ["care", t("Lawful, but know this before you sign", "نظامي، لكن انتبه قبل التوقيع"), "weak"], ["good", t("In your favour", "في صالحك"), "met"]];
  const count = (k) => data.points.filter((p) => p.kind === k).length;
  $("docSummary").textContent = data.points.length
    ? t(`${count("breaks")} breaking the law, ${count("care")} to watch, ${count("good")} in your favour`, `${count("breaks")} مخالف للنظام، و${count("care")} للانتباه، و${count("good")} في صالحك`)
    : t("Nothing stood out", "لا شيء يستدعي الانتباه");
  $("docLaws").textContent = data.laws.length ? `${t("Compared with", "قورن مع")}: ${data.laws.join(ar ? "، " : ", ")}` : "";
  $("docGroups").replaceChildren(...groups.filter(([k]) => count(k)).map(([k, title, cls]) => {
    const box = make("details", "", `group ${cls}`), head = make("summary"), list = make("ol");
    box.open = true;
    head.append(make("h3", title), make("span", String(count(k)), "count"));
    list.append(...data.points.filter((p) => p.kind === k).map(card));
    box.append(head, list);
    return box;
  }));
  $("docResult").hidden = false;
  $("docResult").focus({ preventScroll: true });
  $("docResult").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

const post = async (path, body) => {
  const reply = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await reply.json().catch(() => ({}));
  if (!reply.ok) throw new Error(typeof data.detail === "string" ? data.detail : t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى."));
  return data;
};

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
    show(await post("/api/library/review", { text }));
    $("docSay").textContent = "";
  } catch (error) { $("docSay").textContent = error instanceof TypeError ? t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى.") : error.message; }
  $("docGo").disabled = false;
}

async function load(file) {
  if (!file) return;
  $("docSay").textContent = t("Reading the file", "نقرأ الملف");
  try {
    const reply = await fetch("/api/extract", { method: "POST", body: file }), data = await reply.json();
    if (!reply.ok) throw new Error(data.detail);
    $("doc").value = data.text;
    $("docSay").textContent = "";
    check();
  } catch (error) { $("docSay").textContent = error instanceof TypeError ? t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى.") : error.message; }
}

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
