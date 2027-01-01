const WHEN = { today: t("Today", "اليوم"), week: t("This week", "هذا الأسبوع"), later: t("After that", "بعد ذلك") };
let last;
examples($("text"));
microphone($("speak"), $("text"));
$("f").onsubmit = (event) => {
  event.preventDefault();
  const text = $("text").value.trim();
  if (text.length < 20) { $("say").textContent = t("Tell us a little more.", "احكِ لنا أكثر قليلاً."); return; }
  $("out").hidden = true;
  work($("go"), t("Working it out", "نعمل على الخطة"), $("say"), async () => {
    const r = last = await post("/api/solve", { text, language: LANG });
    if (!r.steps.length) throw new Error(t("We could not make a plan from that. Say who did what, and when.", "لم نتمكن من وضع خطة. اذكر من فعل ماذا ومتى."));
    $("short").textContent = r.short;
    $("askMore").hidden = !r.missing;
    $("missing").textContent = r.missing ? `${t("This would change the plan:", "هذا قد يغيّر الخطة:")} ${r.missing}` : "";
    $("steps").replaceChildren(...r.steps.map((s) => { const li = make("li"); li.append(make("p", WHEN[s.when], `verdict ${s.when === "today" ? "soon" : ""}`), make("h3", s.do)); if (s.tool) { const a = make("a", t("Do it here", "افعلها هنا"), "line small"); a.href = base + s.tool; li.append(a); } return li; }));
    $("rights").replaceChildren(...r.rights.flatMap((x) => [make("p", x.say, "rightsay"), lawBox(x)]));
    if (!r.rights.length) $("rights").append(make("p", t("No article here settles this, so the steps are general advice.", "لا مادة هنا تحسم هذا، فالخطوات نصيحة عامة.")));
    $("keepBox").hidden = !r.keep.length;
    bullets("keep", r.keep);
    unfold($("out"));
  });
};
Paper.menu($("get"), t("my plan", "خطتي"), () => ({ dir: ar ? "rtl" : "ltr", blocks: [{ t: "h1", x: t("My plan", "خطتي") }, { t: "p", x: last.short }, ...last.steps.map((s, n) => ({ t: "p", x: `${n + 1}. ${WHEN[s.when]}: ${s.do}` })), { t: "h2", x: t("What the law says", "ماذا يقول النظام") }, ...last.rights.map((r) => ({ t: "p", x: `${r.say}\n${r.title}${ar ? "،" : ","} ${r.article}` })), ...(last.keep.length ? [{ t: "h2", x: t("Keep these", "احتفظ بهذه") }, ...last.keep.map((x) => ({ t: "p", x }))] : [])] }));
