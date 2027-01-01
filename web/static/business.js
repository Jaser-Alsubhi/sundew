// Every step is an answer from the law, with its passages underneath, or an honest "not found".
$("f").onsubmit = async (event) => {
  event.preventDefault();
  const kind = $("kind").value.trim();
  if (kind.length < 2) { $("kind").focus(); return; }
  busy($("go"), true, t("Reading the laws", "نقرأ الأنظمة"));
  $("say").textContent = t("Going through the laws one step at a time. About a minute.", "نراجع الأنظمة خطوة بخطوة. نحو دقيقة.");
  $("out").hidden = true;
  try {
    const { steps } = await post("/api/library/start", { kind, foreign: $("foreign").checked });
    $("steps").replaceChildren(...steps.map((step) => {
      const li = make("li");
      li.append(make("h3", step.title), make("p", step.found ? step.answer.replace(/\s*\[[\d,،\s]+\]/g, "") : t("The laws loaded here do not settle this one. Ask the authority for your activity.", "لا تحسم الأنظمة المحمّلة هنا هذه النقطة. اسأل الجهة المختصة بنشاطك.")));
      const used = new Set((step.answer || "").match(/\d+(?=[\d,،\s]*\])/g) || []);
      for (const s of step.found ? step.passages.filter((x) => used.has(String(x.n))) : []) {
        const d = make("details", "", "source"), p = make("p", s.text, "quiet");
        p.dir = "auto";
        d.append(make("summary", `${s.title}، ${s.article}`), p);
        li.append(d);
      }
      return li;
    }));
    $("out").hidden = false;
    $("say").textContent = "";
    $("out").focus({ preventScroll: true });
  } catch (error) { $("say").textContent = error instanceof TypeError ? t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى.") : error.message; }
  busy($("go"), false);
};
