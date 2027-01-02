// A spoken conversation: listen, ask, answer out loud, then listen again until the person presses stop.
const Ears = window.SpeechRecognition || window.webkitSpeechRecognition, voice = window.speechSynthesis;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let on = false, ears = null, said = [], steps = 0, turn = 0, mic = null, beat = 0, loudAt = -1e9, reading = 0, hearing = null;
// Each petal moves on its own, so its turn around the centre goes to a parent and its length stays with the petal.
const petals = [...$("petals").children].map((petal, i) => {
  const arm = document.createElementNS("http://www.w3.org/2000/svg", "g");
  arm.setAttribute("transform", petal.getAttribute("transform"));
  petal.removeAttribute("transform");
  petal.style.setProperty("--i", i);
  petal.replaceWith(arm);
  arm.append(petal);
  return petal;
});
const tell = (text) => { $("say").textContent = text; $("say").hidden = !text; };

// The petals follow the real loudness of the voice, one band of sound each. Phones let only one thing hear the microphone, so there they sway by themselves.
async function hear() {
  if (mic || calm || !matchMedia("(pointer: fine)").matches || !navigator.mediaDevices) return;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), sound = new AudioContext(), ear = sound.createAnalyser();
    if (!on) { stream.getTracks().forEach((track) => track.stop()); sound.close(); return; }
    ear.fftSize = 256;
    ear.smoothingTimeConstant = 0.72;
    sound.createMediaStreamSource(stream).connect(ear);
    mic = { stream, sound };
    const bands = new Uint8Array(ear.frequencyBinCount);
    const follow = () => {
      if (!mic) return;
      if ($("talk").dataset.state === "hearing") {
        ear.getByteFrequencyData(bands);
        let all = 0;
        petals.forEach((petal, i) => { const at = 2 + ((i * 7) % 11) * 2, level = Math.max(0, (bands[at] + bands[at + 1]) / 510 - 0.18) / 0.82; all += level; petal.style.setProperty("--v", level.toFixed(3)); });
        $("talk").style.setProperty("--loud", (all / petals.length).toFixed(3));
        if (all > 0.4) loudAt = performance.now();
      }
      $("talk").classList.toggle("live", performance.now() - loudAt < 500);  // in silence the heartbeat comes back
      beat = requestAnimationFrame(follow);
    };
    follow();
  } catch { /* no second look at the microphone, so the petals sway by themselves */ }
}
function deaf() {
  cancelAnimationFrame(beat);
  $("talk").classList.remove("live");
  if (!mic) return;
  mic.stream.getTracks().forEach((track) => track.stop());
  mic.sound.close();
  mic = null;
}
function state(name, text) {
  clearInterval(steps);
  $("talk").dataset.state = name;
  $("orbSay").textContent = text;
  $("orb").setAttribute("aria-pressed", on);
}
function rest() {
  on = false;
  turn += 1;
  deaf();
  clearInterval(reading);
  document.querySelectorAll(".t-word").forEach((word) => word.classList.add("read"));
  if (hearing) hearing.drop();
  if (ears) ears.abort();
  if (voice) voice.cancel();
  if (!document.querySelector(".t-ask")?.textContent) $("now").replaceChildren();
  state("rest", said.length ? t("Press to ask again", "اضغط لتسأل مرة أخرى") : t("Press and ask", "اضغط واسأل"));
}
// The turn on screen makes room for the next one and joins the list underneath.
function shelve() {
  const ask = document.querySelector(".t-ask"), answer = document.querySelector(".t-answer");
  if (ask && answer) {
    const old = make("details"), top = make("summary", ask.textContent);
    top.dir = "auto";
    old.append(top, make("p", answer.textContent), ...document.querySelectorAll("#now .lawcard"));
    $("past").prepend(old);
    $("before").hidden = false;
  }
  $("now").replaceChildren();
}
function question(text) {
  $("talk").classList.add("has");
  let ask = document.querySelector(".t-ask.new");
  if (!ask) {
    shelve();
    ask = make("p", "", "t-ask new");
    ask.dir = "auto";
    $("now").append(ask);
  }
  ask.textContent = text;
  return ask;
}
const spoken = (text) => text.split(/(?<=[.!?؟])\s+/).slice(0, 2).join(" ");  // two sentences are enough for the ear
function aloud(words, spans, then) {
  if (!voice) return then();
  const arabic = /[\u0600-\u06ff]/.test(words), speech = new SpeechSynthesisUtterance(words), own = (() => { const good = /natural|neural|premium|enhanced|siri|google/i, fits = voice.getVoices().filter((v) => v.lang.startsWith(arabic ? "ar" : "en")), rank = (v) => (good.test(v.name) ? 2 : 0) + (v.lang === (arabic ? "ar-SA" : "en-US") ? 1 : 0); return fits.sort((a, b) => rank(b) - rank(a))[0]; })();
  speech.lang = arabic ? "ar-SA" : "en-US";
  if (own) speech.voice = own;
  let heard = false, n = 0;
  const upTo = (count) => { for (; n < count && n < spans.length; n++) spans[n].classList.add("read"); };
  const done = () => { clearInterval(reading); upTo(spans.length); then(); };
  // The words light up as they are said. Some voices do not say where they are, so then the pace is a good guess.
  speech.onboundary = (event) => { heard = true; upTo(words.slice(0, event.charIndex + 1).split(/\s+/).length); };
  speech.onstart = () => { const began = Date.now(); reading = setInterval(() => { if (!heard) upTo(Math.floor((Date.now() - began) / (arabic ? 430 : 340)) + 1); }, 90); };
  speech.onend = speech.onerror = done;
  voice.cancel();
  voice.speak(speech);
}
// Some phones, iPhones among them, never notice that the person has stopped. So a short silence or a press ends the turn.
function listen() {
  if (!on) return;
  let heard = "", quiet = 0, done = false;
  const mine = new Ears();
  const drop = () => { done = true; clearTimeout(quiet); if (ears === mine) ears = null; mine.abort(); };
  const send = () => { if (done) return; drop(); if (!on) return; if (heard.trim().length > 2) reply(heard.trim()); else rest(); };
  ears = mine;
  hearing = { drop, send };
  mine.lang = ar ? "ar-SA" : "en-US";
  mine.interimResults = true;
  mine.onresult = (event) => { if (done) return; heard = [...event.results].map((r) => r[0].transcript).join(""); question(heard); clearTimeout(quiet); quiet = setTimeout(send, 1800); };
  mine.onerror = (event) => { if (!done && event.error === "not-allowed") { rest(); tell(t("Your browser is blocking the microphone. Allow it in the address bar, then try again.", "المتصفح يمنع الميكروفون. اسمح به من شريط العنوان ثم حاول مرة أخرى.")); } };
  mine.onend = send;
  tell("");
  state("hearing", t("Listening", "أستمع إليك"));
  try { mine.start(); hear(); } catch { rest(); }
}
// The law as it is written, whole when it is short and up to the last full word when it is long.
function article(s) {
  const box = make("details", "", "lawcard"), text = s.text.length > 890 ? `${s.text.slice(0, s.text.lastIndexOf(" ", 890))} …` : s.text, words = make("blockquote", text);
  words.dir = "auto";
  box.append(make("summary", `${s.title}${ar ? "،" : ","} ${s.article}`), words);
  return box;
}
async function reply(text) {
  const mine = ++turn, parts = [t("Finding the law", "أبحث عن النظام"), t("Reading the articles", "أقرأ المواد"), t("Checking every word", "أراجع كل كلمة")];
  question(text).classList.remove("new");
  said.push({ role: "user", text });  // it stays in the talk even when the person moves on, so "you did not answer me" makes sense
  state("thinking", parts[0]);
  let n = 0;
  steps = setInterval(() => { n = Math.min(n + 1, 2); $("orbSay").textContent = parts[n]; }, 4200);
  try {
    const r = await post("/api/chat", { messages: said.slice(-12), page: "/talk", language: LANG });
    if (mine !== turn) return;
    said.push({ role: "sundew", text: r.text });
    const plain = r.text.replace(/\s*\[[\d,،\s]+\]/g, "").trim(), first = spoken(plain).split(/\s+/).length, answer = make("p", "", "t-answer");
    answer.dir = "auto";
    const spans = plain.split(/\s+/).map((word) => { const span = make("span", word, "t-word"); answer.append(span, " "); return span; });
    $("now").append(answer, ...(r.sources || []).slice(0, 3).map(article));
    state("speaking", on ? t("Press to cut in", "اضغط لتقاطعني") : t("Answering", "أجيبك"));
    aloud(spoken(plain), spans.slice(0, first), () => { spans.forEach((span) => span.classList.add("read")); if (mine !== turn) return; if (on) listen(); else rest(); });
  } catch (error) { if (mine !== turn) return; rest(); tell(sorry(error)); }
}
if (!Ears) { $("orb").disabled = true; state("rest", t("Pick a question", "اختر سؤالاً")); tell(t("This browser cannot listen. Use Chrome or Safari to speak, or press a question here.", "هذا المتصفح لا يستطيع الاستماع. استخدم Chrome أو Safari للتحدث، أو اضغط سؤالاً هنا.")); }
$("orb").onclick = () => {
  if (voice && !voice.speaking) voice.speak(new SpeechSynthesisUtterance(""));  // an iPhone only lets a page speak if it first did so on a press
  if (on && $("talk").dataset.state === "hearing") { hearing.send(); return; }  // pressing while it listens sends what was heard
  if (on && $("talk").dataset.state === "speaking") { turn += 1; clearInterval(reading); voice.cancel(); document.querySelectorAll(".t-word").forEach((word) => word.classList.add("read")); listen(); return; }
  if ($("talk").dataset.state !== "rest") { rest(); return; }
  on = true;
  listen();
};
for (const b of document.querySelectorAll("[data-try]")) b.onclick = () => { rest(); tell(""); reply(b.dataset.try); };
addEventListener("pagehide", rest);
