// What the helpers share: example buttons, one button that asks and waits, a law quoted in full, and a microphone where the browser has one.
const LANG = ar ? "ar" : "en";
function examples(box, then) { for (const b of document.querySelectorAll("[data-try]")) b.onclick = () => { box.value = b.dataset.try; if (then) then(); else box.focus(); }; }
async function work(button, label, say, job) {
  say.textContent = "";
  busy(button, true, label);
  try { await job(); } catch (error) { say.textContent = sorry(error); }
  busy(button, false);
}
const lawBox = (law) => { const box = quote(`${law.title}${ar ? "،" : ","} ${law.article}`, law.quote, "law"), a = make("a", t("Read this law", "اقرأ النظام"), "link"); a.href = `${base}/laws/${law.law}`; box.append(a); return box; };
const bullets = (id, items) => $(id).replaceChildren(...items.map((x) => make("li", x)));
// Speech to text. It runs in the browser, and the button stays hidden where there is none.
function microphone(button, box, done) {
  const Ears = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Ears) return;
  let ears = null;
  const label = button.textContent;
  button.hidden = false;
  button.onclick = () => {
    if (ears) { ears.stop(); return; }
    const before = box.value.trim();
    ears = new Ears();
    ears.lang = ar ? "ar-SA" : "en-US";
    ears.interimResults = true;
    ears.onresult = (event) => { box.value = `${before} ${[...event.results].map((r) => r[0].transcript).join("")}`.trim(); };
    ears.onend = () => { ears = null; button.textContent = label; if (box.value.trim() && done) done(); };
    button.textContent = t("Stop", "توقف");
    try { ears.start(); } catch { ears.onend(); }
  };
}
// One answer about a paper: what it means, its words, the law's words, and a warning when the two clash.
function answered(question, r) {
  const box = make("article", "", "asked");
  box.append(make("h3", question));
  if (!r.answer) { box.append(make("p", t("Neither your paper nor the laws here answer that. That is worth asking about before you need it.", "لا ورقتك ولا الأنظمة هنا تجيب عن هذا، فاسأل عنه قبل أن تحتاج إليه."))); return box; }
  box.append(make("p", r.answer, "answer"));
  if (r.clash) box.append(make("p", r.clash, "warns"));
  if (r.paper) box.append(quote(t("Your paper says", "تقول ورقتك"), r.paper, r.clash ? "" : "add"));
  if (r.law) box.append(lawBox(r.law));
  return box;
}
