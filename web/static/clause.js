let last;
examples($("text"));
$("f").onsubmit = (event) => {
  event.preventDefault();
  const text = $("text").value.trim();
  if (text.length < 8) { $("say").textContent = t("Say what you want it to do.", "قل ما تريده من البند."); return; }
  $("out").hidden = true;
  work($("go"), t("Writing it", "نكتبه"), $("say"), async () => {
    const r = last = await post("/api/clause", { text, kind: $("kind").value, language: LANG });
    if (!r.ar) throw new Error(t("That did not come out right. Say it another way.", "لم يخرج البند كما يجب. جرّب صياغة أخرى."));
    $("changed").replaceChildren(...(r.changed ? [make("p", r.changed, "warns")] : []));
    for (const [id, key] of [["ten", "title_en"], ["tar", "title_ar"], ["en", "en"], ["ar", "ar"]]) $(id).textContent = r[key];
    $("law").replaceChildren(...(r.law ? [lawBox(r.law)] : []));
    $("watch").textContent = r.watch ? `${t("Agree on this first:", "اتفقا على هذا أولاً:")} ${r.watch}` : "";
    unfold($("out"));
  });
};
Paper.menu($("get"), t("clause", "بند"), () => ({ dir: "ltr", blocks: [{ pair: [[{ t: "h2", x: last.title_en }, { t: "p", x: last.en }], [{ t: "h2", x: last.title_ar }, { t: "p", x: last.ar }]], dirs: ["ltr", "rtl"] }] }));
