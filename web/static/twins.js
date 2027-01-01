for (const input of document.querySelectorAll("[data-into]")) input.onchange = async () => {
  const file = input.files[0], into = input.dataset.into;
  input.value = "";
  if (!file) return;
  $("say").textContent = t("Reading the file", "نقرأ الملف");
  try {
    const reply = await fetch("/api/extract", { method: "POST", body: file }), data = await reply.json();
    if (!reply.ok) throw new Error(data.detail);
    $(into).value = data.text;
    $("say").textContent = "";
  } catch (error) { $("say").textContent = error instanceof TypeError ? t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى.") : error.message; }
};
$("f").onsubmit = async (event) => {
  event.preventDefault();
  const first = $("first").value.trim(), second = $("second").value.trim();
  if (first.length < 40) { $("say").textContent = t("Add the contract first.", "أضف العقد أولاً."); return; }
  $("say").textContent = "";
  $("out").hidden = true;
  busy($("go"), true, t("Reading both", "نقرأ النصين"));
  try {
    const { traps } = await post("/api/twins", { first, second, language: ar ? "ar" : "en" });
    if (!traps) throw new Error(t("We need both languages. Add the other one.", "نحتاج إلى اللغتين. أضف النص الآخر."));
    $("verdict").textContent = !traps.length ? t("They say the same thing, as far as we can see.", "يقولان الشيء نفسه بحسب ما نرى.") : traps.length === 1 ? t("They differ in one place", "يختلفان في موضع واحد") : t(`They differ in ${traps.length} places`, `يختلفان في ${traps.length} مواضع`);
    $("points").replaceChildren(...traps.map((p) => {
      const row = make("section", "", "point"), head = make("div");
      head.append(make("h3", p.means));
      if (p.hurts === "high") head.append(make("p", t("This one can cost you", "قد يكلفك هذا كثيراً"), "cost"));
      row.append(head, quote(t("The Arabic says", "النص العربي"), p.arabic || t("Nothing about it", "لا شيء عنه"), p.arabic ? "law" : ""), quote(t("The English says", "النص الإنجليزي"), p.english || t("Nothing about it", "لا شيء عنه"), ""));
      return row;
    }));
    $("out").hidden = false;
    $("out").focus({ preventScroll: true });
    $("out").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  } catch (error) { $("say").textContent = error.message; }
  busy($("go"), false);
};
