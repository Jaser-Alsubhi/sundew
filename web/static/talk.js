// A spoken conversation: listen, ask, answer out loud, then listen again until the person presses stop.
const Ears = window.SpeechRecognition || window.webkitSpeechRecognition, voice = window.speechSynthesis;
let on = false, ears = null, said = [];
const state = (text, cls) => { $("orbSay").textContent = text; $("orb").className = cls || ""; $("orb").setAttribute("aria-pressed", on); };
const rest = () => { on = false; if (ears) ears.abort(); if (voice) voice.cancel(); $("after").hidden = true; state(t("Press and ask", "اضغط واسأل")); };
function aloud(text, then) {
  // Two sentences are enough for the ear. The whole answer stays on the screen.
  const words = text.replace(/\s*\[[\d,،\s]+\]/g, "").split(/(?<=[.!?؟])\s+/).slice(0, 2).join(" ");
  if (!voice) return then();
  const arabic = /[\u0600-\u06ff]/.test(words), speech = new SpeechSynthesisUtterance(words), own = voice.getVoices().find((v) => v.lang.startsWith(arabic ? "ar" : "en"));
  speech.lang = arabic ? "ar-SA" : "en-US";
  if (own) speech.voice = own;
  speech.onend = speech.onerror = then;
  $("after").hidden = false;
  voice.cancel();
  voice.speak(speech);
}
function listen() {
  if (!on) return;
  let heard = "";
  ears = new Ears();
  ears.lang = ar ? "ar-SA" : "en-US";
  ears.interimResults = true;
  ears.onresult = (event) => { heard = [...event.results].map((r) => r[0].transcript).join(""); $("heard").textContent = heard; };
  ears.onerror = (event) => { if (event.error === "not-allowed") { $("say").textContent = t("Your browser is blocking the microphone. Allow it in the address bar, then try again.", "المتصفح يمنع الميكروفون. اسمح به من شريط العنوان ثم حاول مرة أخرى."); rest(); } };
  ears.onend = () => { ears = null; if (!on) return; if (heard.trim().length > 2) reply(heard.trim()); else rest(); };
  $("say").textContent = "";
  state(t("Listening", "أستمع"), "hearing");
  try { ears.start(); } catch { rest(); }
}
async function reply(text) {
  said.push({ role: "user", text });
  $("answer").textContent = "";
  $("sources").replaceChildren();
  state(t("Looking it up", "أبحث"), "thinking");
  try {
    const r = await post("/api/chat", { messages: said.slice(-12), page: "/talk", language: LANG });
    said.push({ role: "sundew", text: r.text });
    $("answer").textContent = r.text.replace(/\s*\[[\d,،\s]+\]/g, "");
    $("sources").replaceChildren(...(r.sources || []).slice(0, 2).map((s) => quote(`${s.title}${ar ? "،" : ","} ${s.article}`, s.text.slice(0, 400), "law")));
    if (!on) return;
    state(t("Answering", "أجيب"), "speaking");
    aloud(r.text, () => { $("after").hidden = true; listen(); });
  } catch (error) { said.pop(); $("say").textContent = sorry(error); rest(); }
}
if (!Ears) { $("orb").disabled = true; state(t("Your browser cannot listen. Try Chrome or Safari.", "متصفحك لا يستطيع الاستماع. جرّب Chrome أو Safari.")); }
$("orb").onclick = () => { if (on) { rest(); return; } on = true; if (voice) voice.cancel(); listen(); };
$("hush").onclick = () => { if (voice) voice.cancel(); };
addEventListener("pagehide", rest);
