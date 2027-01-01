const SIDES = { worse: [t("Worse for you", "أسوأ لك"), "silent"], better: [t("Better for you", "أفضل لك"), "named"], unsure: [t("Judge this one yourself", "احكم بنفسك"), "hinted"], same: [t("Only the wording", "تغيّرت الصياغة فقط"), ""] };
$("f").onsubmit = async (event) => {
  event.preventDefault();
  const body = { url: $("url").value.trim(), old: $("old").value.trim(), new: $("new").value.trim() };
  if (!body.url && !(body.old && body.new)) { $("say").textContent = t("Enter a website, or paste both versions.", "ضع موقعاً أو الصق النسختين."); return; }
  if (body.old && body.new) body.url = "";
  busy($("go"), true, t("Comparing", "نقارن"));
  $("say").textContent = t("Reading both versions. The archive can take half a minute.", "نقرأ النسختين. قد يستغرق الأرشيف نصف دقيقة.");
  $("out").hidden = true;
  try {
    const data = await post("/api/changes", body), count = (s) => data.changes.filter((c) => c.side === s).length;
    $("sum").textContent = data.changes.length ? t(`${count("worse")} worse for you, ${count("better")} better`, `${count("worse")} أسوأ لك، و${count("better")} أفضل`) : t("Nothing changed", "لم يتغير شيء");
    $("since").textContent = data.since ? `${t("Compared with the copy from", "مقارنةً بنسخة")} ${data.since}` : "";
    $("list").replaceChildren(...data.changes.map((c) => {
      const item = make("li", "", `item ${SIDES[c.side][1]}`);
      item.append(make("p", SIDES[c.side][0], "verdict"), make("h4", c.say || t("This sentence changed", "تغيّرت هذه الجملة")));
      if (c.old) item.append(quote(t("Before", "قبل"), c.old, ""));
      item.append(c.new ? quote(t("Now", "الآن"), c.new, c.side === "worse" ? "bad" : "") : make("p", t("This was removed.", "حُذفت هذه الجملة.")));
      return item;
    }));
    $("out").hidden = false;
    $("say").textContent = "";
    $("out").scrollIntoView({ behavior: "smooth" });
  } catch (error) { $("say").textContent = error.message; }
  busy($("go"), false);
};
