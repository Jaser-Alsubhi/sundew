let last = null;
takesFiles($("text"), $("file"), $("say"));
const SAY = { facts: t("The facts, and what proves them", "الوقائع وأدلتها"), gaps: t("What you are missing", "ما ينقصك"), against: t("What the other side will say", "ما سيقوله الطرف الآخر") };
Paper.menu($("get"), t("dispute summary", "ملخص الخلاف"), () => ({ dir: ar ? "rtl" : "ltr", blocks: [{ t: "h1", x: t("Summary of the dispute", "ملخص الخلاف") }, { t: "p", x: last.about }, { t: "h2", x: SAY.facts },
  ...last.facts.map((f) => ({ t: "p", x: `${f.when ? `${f.when}: ` : ""}${f.fact}\n"${f.quote}"` })), ...(last.gaps.length ? [{ t: "h2", x: SAY.gaps }, ...last.gaps.map((x) => ({ t: "p", x }))] : []),
  ...(last.against.length ? [{ t: "h2", x: SAY.against }, ...last.against.map((a) => ({ t: "p", x: `${a.say}\n${a.reply}` }))] : [])] }));
$("f").onsubmit = async (event) => {
  event.preventDefault();
  const text = $("text").value.trim();
  if (text.length < 80) { $("say").textContent = t("Put in a little more, such as the contract or the messages.", "أضف المزيد، مثل العقد أو الرسائل."); $("text").focus(); return; }
  $("out").hidden = true;
  $("say").textContent = "";
  busy($("go"), true, t("Reading it all", "نقرأ كل شيء"));
  try {
    last = await post("/api/case", { text, language: ar ? "ar" : "en" });
    if (!last.facts.length) throw new Error(t("No dispute was found in that text.", "لم نجد خلافاً في هذا النص."));
    $("about").textContent = last.about;
    $("facts").replaceChildren(...last.facts.map((f) => { const li = make("li"); li.append(make("p", f.strength === "strong" ? t("Strong proof", "دليل قوي") : t("Only one side says so", "قول طرف واحد"), `verdict ${f.strength === "strong" ? "" : "soon"}`), make("h3", f.fact)); if (f.when) li.append(make("p", f.when, "quiet")); const q = make("blockquote", f.quote); q.dir = "auto"; li.append(q); return li; }));
    $("gapBox").hidden = !last.gaps.length;
    $("gaps").replaceChildren(...last.gaps.map((g) => make("li", g)));
    $("againstBox").hidden = !last.against.length;
    $("against").replaceChildren(...last.against.map((a) => { const li = make("li"); li.append(make("h3", a.say), make("p", a.reply)); return li; }));
    unfold($("out"));
  } catch (error) { $("say").textContent = sorry(error); }
  busy($("go"), false);
};
