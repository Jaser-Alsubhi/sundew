let last = null;
const kind = () => document.querySelector("[name=kind]:checked").value;
const HINT = { claim: t("Labour cases first go to an amicable settlement at the labour office.", "تبدأ الدعاوى العمالية بالتسوية الودية لدى مكتب العمل."),
  reply: t("Say what the claim says too, or add the file, so each point gets an answer.", "اذكر ما جاء في الدعوى أيضاً أو أضف الملف، ليُرد على كل نقطة."),
  objection: t("You usually have 30 days from getting the judgment, and 10 in urgent matters (Civil Procedure Law, Article 187). Add what the judgment says.", "المهلة غالباً 30 يوماً من تسلم الحكم، و10 أيام في المسائل المستعجلة (المادة 187 من نظام المرافعات الشرعية). اذكر ما جاء في الحكم.") };
const TITLE = { claim: ["صحيفة دعوى", "Statement of claim"], reply: ["مذكرة جوابية", "Reply to a claim"], objection: ["مذكرة اعتراضية", "Objection to a judgment"] };
const SIDES = { claim: [["المدعي", "Claimant"], ["المدعى عليه", "Defendant"]], reply: [["المدعى عليه", "Defendant"], ["المدعي", "Claimant"]], objection: [["المعترض", "Objector"], ["المعترض ضده", "Other side"]] };
const HEADS = { claim: [["الوقائع", "The facts"], ["الأسانيد النظامية", "The law"], ["الطلبات", "What the court is asked"]], reply: [["الرد على الدعوى", "Answer to the claim"], ["الأسانيد النظامية", "The law"], ["الطلبات", "What the court is asked"]],
  objection: [["أسباب الاعتراض", "Why the judgment is wrong"], ["الأسانيد النظامية", "The law"], ["الطلبات", "What the court is asked"]] };
takesFiles($("text"), $("file"), $("say"));
const field = (id, blank) => $(id).value.trim() || blank;

// Every row is a pair: the Arabic that is filed, and the English that explains it.
function rows() {
  const k = last.kind, [mine, theirs] = SIDES[k], [facts, law, asks] = HEADS[k], day = (tongue) => new Date().toLocaleDateString(tongue, { day: "numeric", month: "long", year: "numeric" });
  const list = (items) => [items.map((x, n) => `${n + 1}. ${x.ar}`).join("\n"), items.map((x, n) => `${n + 1}. ${x.en}`).join("\n")];
  const out = [["h1", ...TITLE[k]], ["p", `إلى: ${field("court", "[المحكمة المختصة]")}\nالتاريخ: ${day("ar-SA-u-ca-gregory-nu-latn")}`, `To: ${field("court", "[the court]")}\nDate: ${day("en-GB")}`]];
  if (k !== "claim") out.push(["p", `رقم ${k === "reply" ? "القضية" : "الحكم"}: ${field("case", "[الرقم]")}${k === "objection" ? `\nتاريخ الحكم: ${field("ruled", "[التاريخ]")}` : ""}`, `${k === "reply" ? "Case" : "Judgment"} number: ${field("case", "[number]")}${k === "objection" ? `\nDate of the judgment: ${field("ruled", "[date]")}` : ""}`]);
  out.push(["p", `${mine[0]}: ${field("me", "[الاسم الكامل]")}، رقم الهوية ${field("myId", "[الرقم]")}، المقيم في ${field("myHome", "[العنوان]")}\n${theirs[0]}: ${field("other", "[الاسم الكامل]")}، وعنوانه ${field("otherHome", "[العنوان]")}`,
    `${mine[1]}: ${field("me", "[full name]")}, ID ${field("myId", "[number]")}, living in ${field("myHome", "[address]")}\n${theirs[1]}: ${field("other", "[full name]")}, of ${field("otherHome", "[address]")}`]);
  if (last.subject) out.push(["p", `الموضوع: ${last.subject.ar}`, `Subject: ${last.subject.en}`]);
  out.push(["h2", ...facts], ["p", ...list(last.facts)]);
  if (last.grounds.length) out.push(["h2", ...law], ...last.grounds.map((g, n) => ["p", `${n + 1}. ${g.title}، ${g.article.replace(/^(?!المادة)/, "")}: «${g.quote}»\n${g.ar}`, `${n + 1}. ${g.en}`]));
  out.push(["h2", ...asks], ["p", ...list(last.requests)], ["p", `الاسم: ${field("me", "[الاسم]")}\nالتوقيع: ____________`, `Name: ${field("me", "[name]")}\nSignature: ____________`]);
  return out;
}
function draw() {
  $("sheet").replaceChildren(...rows().map(([tag, arabic, english]) => {
    const row = make("section");
    for (const [text, tongue] of ar ? [[arabic, "ar"]] : [[english, "en"], [arabic, "ar"]]) {
      const side = make("div", "", `as-${tag}`);
      side.lang = tongue;
      side.dir = tongue === "ar" ? "rtl" : "ltr";
      side.append(make(tag === "p" ? "p" : "h3", text));
      row.append(side);
    }
    return row;
  }));
  $("sheet").classList.toggle("single", ar);
}
// Only the Arabic is filed, so only the Arabic is downloaded.
Paper.menu($("get"), t("court paper", "ورقة المحكمة"), () => ({ dir: "rtl", blocks: rows().map(([tag, x]) => ({ t: tag, x })) }));
function choose() {
  $("hint").textContent = HINT[kind()];
  for (const id of ["case", "ruled"]) document.querySelector(`[data-of=${id}]`).hidden = kind() === "claim" || (id === "ruled" && kind() === "reply");
}
for (const pick of document.querySelectorAll("[name=kind]")) pick.onchange = choose;
choose();
$("who").addEventListener("input", draw);
$("f").onsubmit = async (event) => {
  event.preventDefault();
  const story = $("text").value.trim();
  if (story.length < 80) { $("say").textContent = t("Tell a little more: who, when, how much, and what was agreed.", "أضف المزيد: من ومتى وكم وما الذي اتُفق عليه."); $("text").focus(); return; }
  $("out").hidden = true;
  $("say").textContent = "";
  busy($("go"), true, t("Writing it", "نكتبها الآن"));
  try {
    last = { ...await post("/api/court", { kind: kind(), story, wants: $("wants").value.trim(), language: ar ? "ar" : "en" }), kind: kind() };
    if (!last.facts.length || !last.requests.length) throw new Error(t("There was not enough in the story to write a draft. Add the dates, the amounts and what you want.", "لا يكفي ما كتبته لإعداد مسودة. أضف التواريخ والمبالغ وما تريده."));
    const needs = [...last.missing];
    if (!last.grounds.length) needs.push(t("No article was found that clearly supports this. Show it to a lawyer before you file it.", "لم نجد مادة تسند هذا بوضوح. اعرضها على محامٍ قبل تقديمها."));
    if (last.dropped) needs.push(t("We left out a line because it had a number you did not give.", "حذفنا سطراً لأن فيه رقماً لم تذكره."));
    $("needBox").hidden = !needs.length;
    $("needs").replaceChildren(...needs.map((n) => make("li", n)));
    draw();
    unfold($("out"));
  } catch (error) { $("say").textContent = sorry(error); }
  busy($("go"), false);
};
