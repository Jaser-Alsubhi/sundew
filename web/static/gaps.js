let last;
takesFiles($("text"), $("file"), $("say"));
$("f").onsubmit = (event) => {
  event.preventDefault();
  const text = $("text").value.trim();
  if (text.length < 40) { $("say").textContent = t("Add the contract first.", "أضف العقد أولاً."); return; }
  $("out").hidden = true;
  work($("go"), t("Reading between the lines", "نقرأ ما بين السطور"), $("say"), async () => {
    const r = last = await post("/api/gaps", { text, language: LANG }), must = r.gaps.filter((g) => g.weight === "must").length;
    $("verdict").textContent = !r.gaps.length ? t("Nothing important seems to be missing.", "لا يبدو أن شيئاً مهماً ينقصه.") : t(`${r.gaps.length} missing${must ? `, ${must} of them asked for by law` : ""}`, `ينقصه ${r.gaps.length}${must ? `، منها ${must} يوجبها النظام` : ""}`);
    $("list").replaceChildren(...r.gaps.map((g) => {
      const li = make("li"), copy = make("button", t("Copy the sentence", "انسخ الجملة"), "line small");
      copy.type = "button";
      copy.onclick = () => copyFrom(copy, g.clause);
      li.append(make("p", g.weight === "must" ? t("The law asks for it", "يوجبه النظام") : t("Wise to add", "من الحكمة إضافته"), `verdict ${g.weight === "must" ? "over" : "soon"}`), make("h3", g.title), make("p", g.why), quote(t("Add this", "أضف هذا"), g.clause, "add"));
      if (g.law) li.append(lawBox(g.law));
      li.append(copy);
      return li;
    }));
    $("keepIt").hidden = !r.gaps.length;
    unfold($("out"));
  });
};
Paper.menu($("get"), t("missing clauses", "البنود الناقصة"), () => ({ dir: ar ? "rtl" : "ltr", blocks: [{ t: "h1", x: t("Clauses to add", "بنود تُضاف") }, ...last.gaps.flatMap((g) => [{ t: "h2", x: g.title }, { t: "p", x: g.clause }])] }));
