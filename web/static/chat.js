// Ask Sundew. The chat lives in this tab only, and follows the visitor from page to page.
{
  const ar = document.documentElement.lang === "ar", base = ar ? "/ar" : "", $ = (id) => document.getElementById(id);
  const t = (en, arabic) => (ar ? arabic : en);
  const NAMES = { "/solve": t("Solve my problem", "حل مشكلتي"), "/what-if": t("What if?", "ماذا لو؟"), "/whats-missing": t("What's missing?", "ماذا ينقص؟"), "/clause": t("Clause writer", "كاتب البنود"), "/chat-proof": t("Chat to evidence", "من محادثة إلى دليل"), "/scam": t("Is it a scam?", "هل هو احتيال؟"), "/practise": t("Practise the conversation", "تدرّب على المحادثة"), "/talk": t("Just talk", "تحدث فقط"), "/handbook": t("Handbook bot", "مساعد لائحة العمل"), "/many": t("Many contracts at once", "عقود كثيرة معاً"), "/affects-me": t("What changed for you", "ما الذي تغيّر لك"), "/is-it-true": t("Is this true?", "هل هذا صحيح؟"), "/two-languages": t("Arabic against English", "العربي أمام الإنجليزي"), "/my-job": t("My job, live", "عملي الآن"), "/two-offers": t("Two job offers", "عرضا عمل"), "/should-i-sue": t("Should I sue?", "هل أرفع دعوى؟"), "/company-check": t("Company health check", "فحص المنشأة"), "/map": t("Map of Saudi law", "خريطة الأنظمة"), "/sign": t("Signing room", "غرفة التوقيع"), "/prove-us-wrong": t("Prove us wrong", "أثبت أننا أخطأنا"), "/time-machine": t("Law time machine", "آلة الزمن للأنظمة"), "/check": t("Check a document", "افحص مستنداً"), "/policy": t("Privacy policy check", "فحص سياسة الخصوصية"), "/write": t("Write a policy", "اكتب سياسة"), "/rights": t("Write a letter", "اكتب خطاباً"), "/end-of-service": t("End of service calculator", "حاسبة نهاية الخدمة"), "/what-now": t("What do I do now?", "ماذا أفعل الآن؟"), "/deadlines": t("Deadlines", "المواعيد"), "/contract": t("Write a job contract", "اكتب عقد عمل"), "/laws": t("The law library", "مكتبة الأنظمة"), "/court": t("Court papers", "أوراق المحكمة"), "/agreement": t("Freelance contract or NDA", "عقد عمل حر أو اتفاقية سرية"), "/fines": t("City fines", "غرامات البلدية"), "/rent": t("Can they raise my rent?", "هل يحق له رفع الإيجار؟"), "/flight": t("Flight compensation", "تعويض الرحلات"), "/inheritance": t("Inheritance calculator", "حاسبة المواريث"), "/maintenance": t("Family maintenance", "حساب النفقة"), "/zakat": t("Zakat calculator", "حاسبة الزكاة"), "/pay": t("Salary and insurance", "الراتب والتأمينات"), "/case": t("Sum up a dispute", "لخص خلافاً"), "/translate": t("Legal translation", "ترجمة قانونية"), "/compare": t("Compare two contracts", "قارن بين عقدين"), "/start-a-business": t("Start a business", "ابدأ مشروعاً"), "/breach": t("Data leak helper", "تسرب البيانات"), "/app": t("Check an app", "فحص تطبيق"), "/changes": t("What did they change?", "ماذا غيّروا؟"), "/data-map": t("Map our data", "خريطة البيانات"), "/risk": t("Risk assessment", "تقييم الأثر"), "/watchlist": t("All our websites", "كل مواقعنا"), "/law": t("Read the law", "اقرأ النظام"), "/scores": t("Test results", "نتائج الاختبار"), "/how-it-works": t("How it works", "كيف يعمل"), "/anywhere": t("Use it anywhere", "استخدمه في أي مكان"), "/privacy": t("Privacy", "الخصوصية") };
  let said = [], busy = false;
  try { said = JSON.parse(sessionStorage.getItem("chat") || "[]"); } catch { /* storage is off */ }
  const keep = () => { try { sessionStorage.setItem("chat", JSON.stringify(said.slice(-30))); } catch { /* storage is off */ } };
  const make = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };

  // Reading an answer out loud, in the language it is written in. Pressing again stops it.
  let speaking = null;
  const quiet = () => { if ("speechSynthesis" in window) speechSynthesis.cancel(); if (speaking) speaking.textContent = t("Listen", "استمع"); speaking = null; };
  function speak(text, button) {
    const same = speaking === button;
    quiet();
    if (same) return;
    const words = new SpeechSynthesisUtterance(text.replace(/\s*\[[\d,،\s]+\]/g, ""));
    words.lang = /[\u0600-\u06ff]/.test(text) ? "ar-SA" : "en-GB";
    const voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith(words.lang.slice(0, 2)));
    if (voice) words.voice = voice;
    words.onend = words.onerror = () => { if (speaking === button) quiet(); };
    speaking = button;
    button.textContent = t("Stop", "إيقاف");
    speechSynthesis.speak(words);
  }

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
    if (m.role !== "user" && "speechSynthesis" in window && m.sources !== undefined) {
      const hear = make("button", t("Listen", "استمع"), "hear");
      hear.type = "button";
      hear.onclick = () => speak(m.text, hear);
      box.append(hear);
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
    if (!yes) { quiet(); hush(); }
    $("chat").hidden = !yes;
    $("bubble").hidden = yes;
    $("bubble").setAttribute("aria-expanded", yes);
    try { sessionStorage.setItem("chatOpen", yes ? "1" : ""); } catch { /* storage is off */ }
    if (yes) { draw(); if (matchMedia("(min-width: 40rem)").matches) $("chatText").focus(); } else $("bubble").focus();
  }

  // Talking instead of typing. The button only shows in browsers that can listen.
  const Ears = window.SpeechRecognition || window.webkitSpeechRecognition;
  let ears = null;
  const hush = () => { if (ears) ears.abort(); };
  const trouble = (code) => ({ "not-allowed": t("Your browser is blocking the microphone. Allow it in the address bar, then try again.", "المتصفح يمنع الميكروفون. اسمح به من شريط العنوان ثم حاول مرة أخرى."), "no-speech": t("I did not hear anything. Try again.", "لم أسمع شيئاً. حاول مرة أخرى.") }[code] || t("The microphone did not work here. You can type instead.", "لم يعمل الميكروفون هنا. يمكنك الكتابة."));
  if (Ears) {
    $("mic").hidden = false;
    $("mic").onclick = () => {
      if (ears) { ears.stop(); return; }
      quiet();
      const before = $("chatText").value.trim();
      ears = new Ears();
      ears.lang = ar ? "ar-SA" : "en-US";
      ears.interimResults = true;
      ears.onresult = (event) => { $("chatText").value = `${before} ${[...event.results].map((r) => r[0].transcript).join("")}`.trim(); $("chatText").dispatchEvent(new Event("input")); };
      ears.onerror = (event) => { if (event.error !== "aborted") $("chatSay").textContent = trouble(event.error); };
      ears.onend = () => { ears = null; $("mic").setAttribute("aria-pressed", "false"); $("mic").lastElementChild.textContent = t("Talk", "تحدث"); if ($("chatText").value.trim()) $("chatText").focus(); };
      $("chatSay").textContent = "";
      $("mic").setAttribute("aria-pressed", "true");
      $("mic").lastElementChild.textContent = t("Stop", "إيقاف");
      try { ears.start(); } catch { ears.onend(); $("chatSay").textContent = trouble(""); }
    };
  }

  $("bubble").onclick = () => open(true);
  // On a phone the button steps aside while you read down, and returns as soon as you scroll back.
  let was = scrollY;
  addEventListener("scroll", () => { const now = scrollY; if (Math.abs(now - was) < 12) return; $("bubble").classList.toggle("away", now > was && now > 200 && innerWidth < 640); was = now; }, { passive: true });
  // Any button on the page can put a question to the assistant.
  for (const button of document.querySelectorAll("[data-ask]")) button.onclick = () => { open(true); if (!busy) send({ role: "user", text: button.dataset.ask }); };
  $("chatClose").onclick = () => open(false);
  $("chatNew").onclick = () => { quiet(); said = []; keep(); draw(); $("chatText").focus(); };
  $("chatForm").onsubmit = (event) => {
    event.preventDefault();
    const text = $("chatText").value.trim();
    if (!text || busy) return;
    hush();
    $("chatSay").textContent = "";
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
