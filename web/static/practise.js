let scene = "", said = [];
const bubble = (m) => make("div", m.text, m.role === "user" ? "me" : "it");
const ask = (done) => post("/api/practise", { scene, messages: said, done, language: LANG });
async function theirs() {
  const wait = make("div", t("Typing", "يكتب"), "it wait");
  $("talkLog").append(wait);
  try {
    const r = await ask(false);
    if (!r.reply) throw new Error(t("They went quiet. Say that again.", "سكت الطرف الآخر. أعد ما قلته."));
    said.push({ role: "sundew", text: r.reply });
    wait.replaceWith(bubble(said.at(-1)));
    $("mood").style.width = `${r.mood}%`;
  } catch (error) { wait.remove(); throw error; } finally { $("talkLog").scrollTop = $("talkLog").scrollHeight; }
}
const begin = (id) => {
  scene = id;
  said = [];
  for (const b of document.querySelectorAll("[data-scene]")) b.setAttribute("aria-pressed", b.dataset.scene === id);
  $("talkLog").replaceChildren();
  $("mood").style.width = "0";
  $("out").hidden = true;
  $("stage").hidden = false;
  $("text").value = "";
  work($("go"), t("Wait", "انتظر"), $("say"), theirs);
};
for (const b of document.querySelectorAll("[data-scene]")) b.onclick = () => begin(b.dataset.scene);
microphone($("speak"), $("text"), () => $("f").requestSubmit());
$("text").onkeydown = (event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); $("f").requestSubmit(); } };
$("f").onsubmit = (event) => {
  event.preventDefault();
  const text = $("text").value.trim();
  if (!text || $("go").disabled) return;
  said.push({ role: "user", text });
  $("talkLog").append(bubble(said.at(-1)));
  $("text").value = "";
  work($("go"), t("Wait", "انتظر"), $("say"), async () => { try { await theirs(); } catch (error) { said.pop(); $("talkLog").lastElementChild.remove(); $("text").value = text; throw error; } });
};
$("stop").onclick = () => {
  if (!said.some((m) => m.role === "user")) { $("say").textContent = t("Say something to them first.", "قل لهم شيئاً أولاً."); return; }
  work($("stop"), t("Thinking about it", "نفكر في الأمر"), $("say"), async () => {
    const r = await ask(true), notes = [];
    $("verdict").textContent = r.verdict;
    for (const g of r.good) notes.push(quote(t("This worked", "هذا نجح"), g.quote, "add"), make("p", g.why));
    for (const b of r.better) notes.push(quote(t("You said", "قلت"), b.quote, ""), quote(t("Try this", "جرّب هذا"), b.try, "add"));
    if (r.law) notes.push(make("h2", t("Next time, mention this", "في المرة القادمة اذكر هذا")), make("p", r.law_say), lawBox(r.law));
    $("notes").replaceChildren(...notes);
    unfold($("out"));
  });
};
$("again").onclick = () => { begin(scene); $("stage").scrollIntoView({ behavior: "smooth" }); };
