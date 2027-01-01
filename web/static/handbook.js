let book = { text: "", name: "" };
const link = async () => `${location.origin}${base}/handbook#${await Sign.pack(book)}`;
takesFiles($("text"), $("file"), $("say"));
examples($("question"), () => $("ask").requestSubmit());
function show(owner) {
  $("make").hidden = Boolean(book.text);
  $("room").hidden = !book.text;
  $("owner").hidden = !owner;
  $("lead").hidden = Boolean(book.text) && !owner;
  if (book.text) { document.querySelector("h1").textContent = book.name; $("who").textContent = t(`Ask the handbook of ${book.name}`, `اسأل لائحة ${book.name}`); }
}
$("make").onsubmit = async (event) => {
  event.preventDefault();
  const text = $("text").value.trim(), name = $("company").value.trim();
  if (text.length < 40) { $("say").textContent = t("Add the handbook first.", "أضف اللائحة أولاً."); return; }
  if (!name) { $("say").textContent = t("Write the company's name.", "اكتب اسم المنشأة."); return; }
  book = { text, name };
  history.replaceState(null, "", await link());
  show(true);
  scrollTo({ top: 0, behavior: "smooth" });
};
$("copy").onclick = async () => copyFrom($("copy"), await link());
$("ask").onsubmit = (event) => {
  event.preventDefault();
  const question = $("question").value.trim();
  if (question.length < 3) return;
  work($("go"), t("Reading the handbook", "نقرأ اللائحة"), $("say2"), async () => {
    const r = await post("/api/paper", { text: book.text, question, kind: "staff handbook", language: LANG });
    $("answers").prepend(answered(question, r));
  });
};
(async () => {
  if (location.hash.length > 20) { try { const found = await Sign.unpack(location.hash.slice(1)); if (typeof found.text === "string" && typeof found.name === "string") book = { text: found.text, name: found.name }; } catch { $("say").textContent = t("That link is incomplete. Ask for it again.", "الرابط غير مكتمل. اطلبه مرة أخرى."); } }
  show(false);
})();
addEventListener("hashchange", () => location.reload());
