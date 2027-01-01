let last = null;
takesFiles($("text"), $("file"), $("say"));
const side = (to) => (to === "ar" ? ["ltr", "rtl"] : ["rtl", "ltr"]);
Paper.menu($("get"), t("translation", "ترجمة"), () => ({ dir: "ltr", blocks: last.parts.map((p) => ({ pair: [[{ t: "p", x: p.from }], [{ t: "p", x: p.to || "[...]" }]], dirs: side(last.to) })) }));
$("f").onsubmit = async (event) => {
  event.preventDefault();
  const text = $("text").value.trim();
  if (text.length < 2) { $("text").focus(); return; }
  $("out").hidden = true;
  $("say").textContent = "";
  busy($("go"), true, t("Translating", "نترجم"));
  try {
    last = await post("/api/translate", { text });
    const bad = last.parts.filter((p) => p.lost.length).length;
    $("sum").textContent = bad ? t(`${bad} ${bad === 1 ? "paragraph needs" : "paragraphs need"} your eyes`, `راجع ${counted(bad, "فقرة واحدة", "فقرتين", "فقرات", "فقرة")}`) : t("Every number made it across", "كل الأرقام في مكانها");
    $("sheet").replaceChildren(...last.parts.map((p) => {
      const row = make("section"), [a, b] = side(last.to), left = make("div"), right = make("div");
      left.dir = a; right.dir = b;
      left.append(make("p", p.from));
      right.append(make("p", p.to || t("This paragraph did not come back. Try it again on its own.", "لم تصل ترجمة هذه الفقرة. جرّبها وحدها.")));
      if (p.lost.length && p.to) right.append(make("small", `${t("Check this", "راجع")}: ${p.lost.join(", ")}`, "lost"));
      row.append(left, right);
      return row;
    }));
    unfold($("out"));
  } catch (error) { $("say").textContent = sorry(error); }
  busy($("go"), false);
};
