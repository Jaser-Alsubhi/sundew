const money = (n) => `${Math.round(n).toLocaleString(ar ? "ar-SA-u-nu-latn" : "en-GB")} ${t("SAR", "ريال")}`;
const number = (id) => Number($(id).value.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[,،\s]/g, "").replace("٫", "."));
const WHY = {
  forced: t("For example: you were not paid, you were lied to about the job, there was violence or insult, or a serious danger they ignored (Article 81). Or something outside your control (Article 87).", "مثل: عدم دفع الأجر، أو الغش في شروط العمل، أو العنف أو الإهانة، أو خطر جسيم أهملوه (المادة 81). أو قوة قاهرة خارجة عن إرادتك (المادة 87)."),
  wife: t("Within six months of the marriage, or three months of the birth (Article 87).", "خلال ستة أشهر من عقد الزواج أو ثلاثة أشهر من الوضع (المادة 87)."),
  misconduct: t("Only for the cases listed in Article 80, and only after you were given a chance to object.", "فقط في الحالات المذكورة في المادة 80، وبعد إعطائك فرصة للاعتراض."),
  expired: t("The full reward is due, as when the employer ends it (Article 84).", "تُستحق المكافأة كاملة كما لو أنهاه صاحب العمل (المادة 84)."),
};
const LAW = (n) => t(`Labour Law, Article ${n}`, `نظام العمل، المادة ${n}`);
let text = "";

function draw() {
  const how = $("how").value;
  $("why").textContent = WHY[how] || "";
  $("fairness").hidden = how !== "employer";
  $("kindBox").hidden = !$("unfair").checked;
  $("leftBox").hidden = $("kind").value !== "fixed";
  const wage = number("wage"), from = new Date(`${$("from").value}T00:00`), to = new Date(`${$("to").value}T00:00`);
  const ready = wage > 0 && from < to;
  $("out").hidden = !ready;
  $("ask").hidden = ready;
  if (from > to) $("ask").textContent = t("The last day has to come after the first.", "يجب أن يكون آخر يوم بعد أول يوم.");
  if (!ready) return;
  const r = endOfService({ wage, from, to, how, leave: number("leave") || 0, unfair: $("unfair").checked, open: $("kind").value === "open", left: number("left") || 0 });
  const years = (n) => t(`${n.toFixed(2)} years`, `${n.toFixed(2)} سنة`), share = { 0: t("Nothing", "لا شيء"), 1: t("All of it", "كاملة") }[r.share] || (r.share < .5 ? t("A third", "الثلث") : t("Two thirds", "الثلثان"));
  const rows = [[t("Time worked", "مدة الخدمة"), years(r.years), ""], [t("First five years, half a month for each", "السنوات الخمس الأولى، نصف شهر عن كل سنة"), `${years(r.first)} × ${money(wage / 2)} = ${money(r.first * wage / 2)}`, LAW(84)]];
  if (r.later) rows.push([t("After that, a full month for each", "ما بعدها، شهر عن كل سنة"), `${years(r.later)} × ${money(wage)} = ${money(r.later * wage)}`, LAW(84)]);
  if (how === "resigned" || how === "misconduct") rows.push([how === "resigned" ? t("You resigned, so you get", "لأنك استقلت تستحق") : t("Dismissed for misconduct", "الفصل لمخالفة جسيمة"), `${share}: ${money(r.reward)}`, LAW(how === "resigned" ? 85 : 80)]);
  if (r.holiday) rows.push([t("Leave you never took", "إجازات لم تأخذها"), money(r.holiday), LAW(111)]);
  if (r.harm) rows.push([t("Ended without a valid reason, if the contract names no other sum", "إنهاء دون سبب مشروع، ما لم يحدد العقد تعويضاً"), money(r.harm), LAW(77)]);
  $("total").textContent = money(r.total);
  $("steps").replaceChildren(...rows.map(([a, b, c]) => { const li = make("li"); li.append(make("h3", a), make("p", b)); if (c) li.append(make("p", c, "quiet")); return li; }));
  const due = new Date(to.getTime() + r.payWithin * 86400000).toLocaleDateString(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  $("pay").textContent = t(`They have to pay you by ${due}.`, `يجب أن يدفعوا لك قبل ${due}.`);
  text = [t("End of service estimate", "تقدير مستحقات نهاية الخدمة"), ...rows.map((x) => x.filter(Boolean).join(" | ")), `${t("Total", "المجموع")}: ${money(r.total)}`, `${$("pay").textContent} (${LAW(88)})`].join("\n");
  try { sessionStorage.setItem("owed", JSON.stringify({ total: money(r.total), to: $("to").value })); } catch { /* storage is off */ }
}
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
$("copyIt").onclick = () => copyFrom($("copyIt"), text);
draw();
