takesFiles($("text"), $("file"), $("say"));
examples($("question"), () => $("f").requestSubmit());
$("f").onsubmit = (event) => {
  event.preventDefault();
  const text = $("text").value.trim(), question = $("question").value.trim();
  if (text.length < 40) { $("say").textContent = t("Add your contract first.", "أضف عقدك أولاً."); $("text").focus(); return; }
  if (question.length < 3) { $("question").focus(); return; }
  work($("go"), t("Reading your contract", "نقرأ عقدك"), $("say"), async () => {
    const r = await post("/api/paper", { text, question: `${t("What if", "ماذا لو")} ${question}`, kind: "contract", language: LANG }), box = answered(`${t("What if", "ماذا لو")} ${question}`, r);
    $("answers").prepend(box);
    box.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
};
