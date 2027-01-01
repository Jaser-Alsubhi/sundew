// A spoken conversation: listen, ask, answer out loud, then listen again until the person presses stop.
const Ears = window.SpeechRecognition || window.webkitSpeechRecognition, voice = window.speechSynthesis;
let on = false, ears = null, said = [], steps = 0, turn = 0;
// Each petal moves on its own, so its turn around the centre goes to a parent and its beat stays with the petal.
[...$("petals").children].forEach((petal, i) => {
  const arm = document.createElementNS("http://www.w3.org/2000/svg", "g");
  arm.setAttribute("transform", petal.getAttribute("transform"));
  petal.removeAttribute("transform");
  petal.style.setProperty("--i", i);
  petal.replaceWith(arm);
  arm.append(petal);
});
const tell = (text) => { $("say").textContent = text; $("say").hidden = !text; };
function state(name, text) {
  clearInterval(steps);
  $("talk").dataset.state = name;
  $("orbSay").textContent = text;
  $("orb").setAttribute("aria-pressed", on);
  $("hush").hidden = name !== "speaking";
}
function rest() {
  on = false;
  turn += 1;
  if (ears) ears.abort();
  if (voice) voice.cancel();
  document.querySelector(".talklog .draft")?.remove();
  state("rest", said.length ? t("Press to ask again", "اضغط لتسأل مرة أخرى") : t("Press and ask", "اضغط واسأل"));
}
function line(cls, text) {
  const li = make("li", text, cls);
  li.dir = "auto";
  $("said").append(li);
  $("talk").classList.add("has");
  li.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  return li;
}
function aloud(text, then) {
  // Two sentences are enough for the ear. The whole answer stays on the screen.
  const words = text.replace(/\s*\[[\d,،\s]+\]/g, "").split(/(?<=[.!?؟])\s+/).slice(0, 2).join(" ");
  if (!voice) return then();
  const arabic = /[\u0600-\u06ff]/.test(words), speech = new SpeechSynthesisUtterance(words), own = voice.getVoices().find((v) => v.lang.startsWith(arabic ? "ar" : "en"));
  speech.lang = arabic ? "ar-SA" : "en-US";
  if (own) speech.voice = own;
  speech.onend = speech.onerror = then;
  voice.cancel();
  voice.speak(speech);
}
function listen() {
  if (!on) return;
  let heard = "", draft = null;
  ears = new Ears();
  ears.lang = ar ? "ar-SA" : "en-US";
  ears.interimResults = true;
  ears.onresult = (event) => {
    heard = [...event.results].map((r) => r[0].transcript).join("");
    draft ||= line("t-asked draft", "");
    draft.textContent = heard;
    $("orb").animate?.([{ scale: 1 }, { scale: 1.05 }, { scale: 1 }], { duration: 260, easing: "ease-out" });  // each word it catches gives the flower a small push
  };
  ears.onerror = (event) => { if (event.error === "not-allowed") { rest(); tell(t("Your browser is blocking the microphone. Allow it in the address bar, then try again.", "المتصفح يمنع الميكروفون. اسمح به من شريط العنوان ثم حاول مرة أخرى.")); } };
  ears.onend = () => { ears = null; if (!on) return; if (heard.trim().length > 2) { draft.classList.remove("draft"); reply(heard.trim()); } else rest(); };
  tell("");
  state("hearing", t("Listening", "أستمع إليك"));
  try { ears.start(); } catch { rest(); }
}
// The law as it is written, whole when it is short and up to the last full line when it is long.
function article(s) {
  const box = make("details", "", "lawcard"), text = s.text.length > 890 ? `${s.text.slice(0, s.text.lastIndexOf(" ", 890))} …` : s.text, words = make("blockquote", text);
  words.dir = "auto";
  box.append(make("summary", `${s.title}${ar ? "،" : ","} ${s.article}`), words);
  return box;
}
async function reply(text) {
  const mine = ++turn, parts = [t("Finding the law", "أبحث عن النظام"), t("Reading the articles", "أقرأ المواد"), t("Checking every word", "أراجع كل كلمة")];
  said.push({ role: "user", text });
  state("thinking", parts[0]);
  let n = 0;
  steps = setInterval(() => { n = Math.min(n + 1, 2); $("orbSay").textContent = parts[n]; }, 4200);
  try {
    const r = await post("/api/chat", { messages: said.slice(-12), page: "/talk", language: LANG });
    if (mine !== turn) { said.pop(); return; }
    said.push({ role: "sundew", text: r.text });
    const card = line("t-answered", "");
    card.append(make("p", r.text.replace(/\s*\[[\d,،\s]+\]/g, "")), ...(r.sources || []).slice(0, 3).map(article));
    state("speaking", t("Answering", "أجيبك"));
    aloud(r.text, () => { if (mine !== turn) return; if (on) listen(); else rest(); });
  } catch (error) { said.pop(); if (mine !== turn) return; rest(); tell(sorry(error)); }
}
if (!Ears) { $("orb").disabled = true; state("rest", t("Pick a question", "اختر سؤالاً")); tell(t("This browser cannot listen. Use Chrome or Safari to speak, or press a question here.", "هذا المتصفح لا يستطيع الاستماع. استخدم Chrome أو Safari للتحدث، أو اضغط سؤالاً هنا.")); }
$("orb").onclick = () => { if (on || $("talk").dataset.state !== "rest") { rest(); return; } on = true; if (voice) voice.cancel(); listen(); };
for (const b of document.querySelectorAll("[data-try]")) b.onclick = () => { rest(); tell(""); line("t-asked", b.dataset.try); reply(b.dataset.try); };
$("hush").onclick = () => { if (voice) voice.cancel(); };
addEventListener("pagehide", rest);
