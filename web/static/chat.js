// Ask Sundew. The chat lives in this tab only, and follows the visitor from page to page.
{
  const ar = document.documentElement.lang === "ar", base = ar ? "/ar" : "", $ = (id) => document.getElementById(id);
  const t = (en, arabic) => (ar ? arabic : en);
  const NAMES = { "/check": t("Check a document", "افحص مستنداً"), "/policy": t("Privacy policy check", "فحص سياسة الخصوصية"), "/write": t("Write a policy", "اكتب سياسة"), "/rights": t("Write to a company", "خاطب شركة"), "/breach": t("Data leak helper", "تسرب البيانات"), "/app": t("Check an app", "فحص تطبيق"), "/changes": t("What did they change?", "ماذا غيّروا؟"), "/data-map": t("Map our data", "خريطة البيانات"), "/risk": t("Risk assessment", "تقييم الأثر"), "/watchlist": t("All our websites", "كل مواقعنا"), "/law": t("Read the law", "اقرأ النظام"), "/scores": t("Test results", "نتائج الاختبار"), "/how-it-works": t("How it works", "كيف يعمل"), "/anywhere": t("Use it anywhere", "استخدمه في أي مكان"), "/privacy": t("Privacy", "الخصوصية") };
  let said = [], busy = false;
  try { said = JSON.parse(sessionStorage.getItem("chat") || "[]"); } catch { /* storage is off */ }
  const keep = () => { try { sessionStorage.setItem("chat", JSON.stringify(said.slice(-30))); } catch { /* storage is off */ } };
  const make = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };

  function bubbleOf(m) {
    const box = make("div", "", m.role === "user" ? "me" : "it");
    box.dir = "auto";
    if (m.file) box.append(make("span", m.file, "paper"));
    else for (const line of m.text.split(/\n+/)) {
      const p = make("p");
      for (const piece of line.split(/(\[[\d,،\s]+\])/)) {
        if (/^\[[\d,،\s]+\]$/.test(piece)) for (const n of piece.match(/\d+/g)) p.append(make("sup", n));
        else p.append(piece);
      }
      box.append(p);
    }
    for (const s of m.sources || []) {
      const d = make("details", "", "source"), head = make("summary", `${s.n}. ${s.title}، ${s.article}`);
      if (!/[\u0600-\u06ff]/.test(s.title)) head.textContent = `${s.n}. ${s.title}, ${t("Article", "المادة")} ${s.article}`;
      const text = make("p", s.text);
      text.dir = "auto";
      d.append(head, text);
      if (s.link) { const a = make("a", t("Open the article", "افتح المادة")); a.href = base + s.link; d.append(a); }
      box.append(d);
    }
    if (m.tool && NAMES[m.tool]) { const a = make("a", NAMES[m.tool], "line small"); a.href = base + m.tool; box.append(a); }
    return box;
  }

  function draw() {
    const hello = { role: "sundew", text: t("Hi. Ask me anything about Saudi law or this site, or give me a document to read with you.", "أهلاً. اسألني عن الأنظمة السعودية أو عن هذا الموقع، أو أعطني مستنداً نقرؤه معاً.") };
    $("log").replaceChildren(...[hello, ...said].map(bubbleOf));
    if (busy) $("log").append(make("div", t("Reading", "أقرأ"), "it wait"));
    $("log").scrollTop = $("log").scrollHeight;
  }

  async function send(message) {
    said.push(message);
    busy = true;
    draw();
    try {
      const reply = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: said.slice(-14).map(({ role, text }) => ({ role, text: text.slice(0, 20000) })), page: location.pathname, language: ar ? "ar" : "en" }) });
      const data = await reply.json().catch(() => ({}));
      if (!reply.ok) throw new Error(reply.status === 429 ? t("That was fast. Give me a minute.", "مهلاً، أعطني دقيقة.") : typeof data.detail === "string" ? data.detail : "");
      said.push({ role: "sundew", text: data.text, sources: data.sources, tool: data.tool });
    } catch (error) { said.push({ role: "sundew", text: (!(error instanceof TypeError) && error.message) || t("I could not answer just now. Try again.", "تعذر الرد الآن. حاول مرة أخرى.") }); }
    busy = false;
    keep();
    draw();
  }

  function open(yes) {
    $("chat").hidden = !yes;
    $("bubble").hidden = yes;
    $("bubble").setAttribute("aria-expanded", yes);
    try { sessionStorage.setItem("chatOpen", yes ? "1" : ""); } catch { /* storage is off */ }
    if (yes) { draw(); if (matchMedia("(min-width: 40rem)").matches) $("chatText").focus(); } else $("bubble").focus();
  }

  $("bubble").onclick = () => open(true);
  // Any button on the page can put a question to the assistant.
  for (const button of document.querySelectorAll("[data-ask]")) button.onclick = () => { open(true); if (!busy) send({ role: "user", text: button.dataset.ask }); };
  $("chatClose").onclick = () => open(false);
  $("chatNew").onclick = () => { said = []; keep(); draw(); $("chatText").focus(); };
  $("chatForm").onsubmit = (event) => {
    event.preventDefault();
    const text = $("chatText").value.trim();
    if (!text || busy) return;
    $("chatText").value = "";
    $("chatText").style.height = "";
    send({ role: "user", text });
  };
  $("chatText").addEventListener("keydown", (event) => { if (event.key === "Enter" && !event.shiftKey && !event.isComposing) { event.preventDefault(); $("chatForm").requestSubmit(); } });
  $("chatText").addEventListener("input", () => { $("chatText").style.height = ""; $("chatText").style.height = `${Math.min($("chatText").scrollHeight + 2, 140)}px`; });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !$("chat").hidden) open(false); });
  $("chatFile").onchange = async () => {
    const file = $("chatFile").files[0];
    $("chatFile").value = "";
    if (!file || busy) return;
    busy = true;
    draw();
    try {
      const reply = await fetch("/api/extract", { method: "POST", body: file }), data = await reply.json();
      if (!reply.ok) throw new Error(data.detail);
      busy = false;
      send({ role: "user", file: file.name, text: `${t("Here is a document", "هذا مستند")} (${file.name}):\n${data.text.slice(0, 18000)}\n\n${t("Tell me briefly what it is and what I should look at.", "قل لي باختصار ما هو وما الذي أنتبه له.")}` });
    } catch (error) { busy = false; said.push({ role: "sundew", text: error instanceof TypeError ? t("That file did not open.", "لم يُفتح الملف.") : error.message }); draw(); }
  };
  try { if (sessionStorage.getItem("chatOpen") && matchMedia("(min-width: 60rem)").matches) open(true); } catch { /* storage is off */ }
}
