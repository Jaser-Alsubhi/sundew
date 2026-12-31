const $ = (id) => document.getElementById(id);
const SAMPLE = "We are Example Trading Company in Riyadh. We collect your name and phone number when you register, to deliver your orders. We store it on secured servers and share it with our delivery partner.";
const T = {
  en: { met: "Covered", mentioned: "Mentioned", weak: "Weak", missing: "Missing", unsure: "Not sure", law: "PDPL article", reg: "Implementing Regulation article",
        read: "Read the article", askGo: "Ask", found: "Found by", searchOnly: "AI is off, so here are the closest passages of the law.", go: "Check policy", busy: "Checking", count: (g, n) => `${g} of ${n} items are missing` },
  ar: { met: "موجود", mentioned: "مذكور", weak: "ضعيف", missing: "ناقص", unsure: "غير مؤكد", law: "نظام حماية البيانات، المادة", reg: "اللائحة التنفيذية، المادة",
        read: "اقرأ المادة (بالإنجليزية)", go: "افحص السياسة", busy: "جارٍ الفحص", count: (g, n) => `البنود الناقصة: ${g} من ${n}`,
        file: "أو اختر ملف PDF أو ملفاً نصياً", title: "ما الذي تغفله سياسة الخصوصية لديك؟", intro: "تقرأ Loophole سياستك وفق نظام حماية البيانات الشخصية ولائحته التنفيذية، وتعرض نص النظام خلف كل نتيجة.",
        label: "سياسة الخصوصية، بالعربية أو الإنجليزية", sample: "جرّب مثالاً", download: "تنزيل التقرير", feedback: "أبلغ عن نتيجة خاطئة", scores: "ما مدى دقته؟",
        tabCheck: "افحص سياسة", tabAsk: "اسأل النظام", question: "سؤالك عن النظام", askGo: "اسأل", found: "وُجدت بواسطة",
        legal: "مشروع دراسي وليس استشارة قانونية. لا يُحفظ نصك. عند تشغيل الذكاء الاصطناعي يُرسل إلى Gemini من Google بعد إخفاء البريد وأرقام الجوال والهوية.",
        searchOnly: "الذكاء الاصطناعي متوقف، وهذه أقرب نصوص النظام لسؤالك." },
};
let lang = "en", last = null;
const english = new Map([...document.querySelectorAll("[data-t]")].map((n) => [n, n.textContent]));

$("lang").onclick = () => {
  lang = lang === "en" ? "ar" : "en";
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  $("lang").textContent = lang === "ar" ? "English" : "العربية";
  for (const [node, text] of english) node.textContent = lang === "ar" ? T.ar[node.dataset.t] : text;
  if (last) show(last);
};
let report = "";

function add(parent, tag, text, cls) {
  const node = parent.appendChild(document.createElement(tag));
  node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

fetch("/api/status").then((r) => r.json()).then((s) => {
  $("mode").textContent = s.ai ? "AI check is on."
    : "AI check is off. This is a word screen: it shows whether a topic is mentioned, not whether it is covered properly.";
});

$("file").onchange = async () => {
  const file = $("file").files[0];
  if (!file) return;
  const reply = await fetch("/api/extract", { method: "POST", body: file });
  const data = await reply.json();
  if (reply.ok) $("text").value = data.text;
  else { $("result").hidden = false; $("findings").replaceChildren(); $("summary").textContent = data.detail; }
};

$("sample").onclick = () => { $("text").value = SAMPLE; };

$("form").onsubmit = async (event) => {
  event.preventDefault();
  $("go").disabled = true;
  $("go").textContent = T[lang].busy;
  try {
    const reply = await fetch("/api/audit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: $("text").value }) });
    const data = await reply.json();
    if (!reply.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Check the text and try again.");
    show(data);
  } catch (error) {
    $("result").hidden = false;
    $("findings").replaceChildren();
    $("summary").textContent = error.message;
  }
  $("go").disabled = false;
  $("go").textContent = T[lang].go;
};

function showArticle(item, finding, words) {
  const box = item.appendChild(document.createElement("details"));
  add(box, "summary", words.read);
  const body = add(box, "p", "", "law-text");
  body.dir = "ltr";
  box.ontoggle = async () => {
    if (!box.open || body.textContent) return;
    const source = finding.law === "PDPL" ? "law" : "regulation";
    const reply = await fetch(`/api/article/${source}/${finding.article}`);
    body.textContent = reply.ok ? (await reply.json()).text.replace(/\s*\n(?!\s*(\d+\s*[-.)]|[a-z]\)|[A-Z]\.))/g, " ") : "The article is not loaded.";
  };
}

function show(data) {
  last = data;
  const words = T[lang];
  const gaps = data.findings.filter((f) => f.status === "missing").length;
  $("summary").textContent = words.count(gaps, data.findings.length);
  $("warn").hidden = !(data.warnings.length || data.cut);
  $("warn").textContent = [data.warnings.length ? "This text contains what looks like instructions aimed at the AI." : "", data.cut ? "The text was too long, so only the first part was checked." : ""].join(" ").trim();
  $("findings").replaceChildren();
  $("bar").replaceChildren(...data.findings.map((f) => Object.assign(document.createElement("i"), { className: f.status })));
  report = `Loophole report (${data.mode})\n\n`;
  for (const f of data.findings) {
    const item = add($("findings"), "li", "", f.status);
    add(item, "span", `${words[f.status]}: `, "status");
    add(item, "span", `${lang === "ar" ? f.ask_ar : f.ask} `);
    add(item, "small", `${f.law === "PDPL" ? words.law : words.reg} ${f.article}`);
    showArticle(item, f, words);
    if (f.evidence) add(item, "blockquote", f.evidence).dir = "auto";
    const fix = lang === "ar" && data.mode === "keyword screen" && f.fix ? `أضف جملة تغطي: ${f.ask_ar}.` : f.fix;
    if (fix) add(item, "div", fix, "note").dir = "auto";
    report += `${words[f.status]}: ${f.ask} (${f.law} article ${f.article})\n${f.evidence ? `"${f.evidence}"\n` : ""}${f.fix}\n\n`;
  }
  $("result").hidden = false;
}

$("download").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([report], { type: "text/plain" }));
  link.download = "loophole-report.txt";
  link.click();
};

function tab(ask) {
  $("check").hidden = ask;
  $("askPanel").hidden = !ask;
  $("tab-check").setAttribute("aria-selected", !ask);
  $("tab-ask").setAttribute("aria-selected", ask);
}
$("tab-check").onclick = () => tab(false);
$("tab-ask").onclick = () => tab(true);
$("askSample").onclick = () => { $("question").value = lang === "ar" ? "متى يجب الإبلاغ عن تسرب البيانات؟" : "When must a data breach be reported?"; };

const SOURCES = { law: "PDPL", regulation: "Implementing Regulation", transfer: "Transfer Regulation" };

$("askForm").onsubmit = async (event) => {
  event.preventDefault();
  $("askGo").disabled = true;
  $("passages").replaceChildren();
  try {
    const reply = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: $("question").value }) });
    const data = await reply.json();
    if (!reply.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Check the question and try again.");
    $("answer").textContent = data.answer || T[lang].searchOnly;
    for (const p of data.passages) {
      const item = add($("passages"), "li", "");
      add(item, "strong", `[${p.n}] ${SOURCES[p.source]}, ${p.article}`);
      add(item, "small", ` ${T[lang].found}: ${p.found_by.join(" + ")}`);
      add(item, "p", p.text.replace(/\s*\n(?!\s*(\d+\s*[-.)]|[a-z]\)|[A-Z]\.))/g, " "), "law-text").dir = "ltr";
    }
  } catch (error) {
    $("answer").textContent = error.message;
  }
  $("answerBox").hidden = false;
  $("askGo").disabled = false;
};
