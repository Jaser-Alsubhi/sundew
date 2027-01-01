const read = (mark) => ({ basic: amount(`basic${mark}`), housing: amount(`housing${mark}`), other: amount(`other${mark}`), bonus: amount(`bonus${mark}`), leave: amount(`leave${mark}`), hours: amount(`hours${mark}`), week: amount(`week${mark}`), raise: amount(`raise${mark}`) });
const round = (n) => sar(Math.round(n)), yearsSay = (n) => (ar ? (n === 1 ? "سنة" : n === 2 ? "سنتين" : n <= 10 ? `${n} سنوات` : `${n} سنة`) : `${n} ${n === 1 ? "year" : "years"}`);
function draw() {
  const a = read("A"), b = read("B"), years = Math.min(Math.max(amount("years") || 3, 0.5), 20), ready = a.basic > 0 && b.basic > 0;
  $("out").hidden = !ready;
  $("ask").hidden = ready;
  if (!ready) return;
  const how = { years, who: $("who").value, on: new Date().toLocaleDateString("en-CA") }, x = Offers.worth(a, how), y = Offers.worth(b, how), gap = Math.round(x.total - y.total);
  $("gap").textContent = round(Math.abs(gap));
  $("who-wins").textContent = Math.abs(gap) < 1 ? t("They come out the same. Choose the work you like.", "متساويان. اختر العمل الذي تحبه.") : gap > 0 ? t(`The first offer is worth more over ${yearsSay(years)}.`, `العرض الأول أعلى قيمة خلال ${yearsSay(years)}.`) : t(`The second offer is worth more over ${yearsSay(years)}.`, `العرض الثاني أعلى قيمة خلال ${yearsSay(years)}.`);
  const row = (name, p, q, show = round, cls = "") => {
    const tr = make("tr", "", cls), head = make("th", name);
    head.scope = "row";
    tr.append(head, make("td", show(p), p > q ? "up" : ""), make("td", show(q), q > p ? "up" : ""));
    return tr;
  };
  $("rows").replaceChildren(row(t("On paper, a month", "على الورق شهرياً"), x.gross, y.gross), row(t("Reaches you, a month", "يصلك شهرياً"), x.month, y.month), ...(x.bonus || y.bonus ? [row(t("Bonuses", "المكافآت السنوية"), x.bonus, y.bonus)] : []),
    row(t("End of service, if you resign", "نهاية الخدمة عند الاستقالة"), x.reward, y.reward), row(t("Each hour you work", "قيمة ساعة عملك"), x.hour, y.hour), row(t("Days off a year", "أيام الراحة في السنة"), x.off, y.off, (n) => String(Math.round(n))), row(t("All of it together", "المجموع"), x.total, y.total, round, "total"));
  const notes = [];
  // What a salary figure alone hides.
  if ((x.gross - y.gross) * gap < 0) notes.push([t("The bigger salary loses", "الراتب الأعلى ليس الأفضل"), t("It looks better each month, but raises, bonuses or insurance turn it around over the years.", "يبدو أفضل كل شهر، لكن الزيادات أو المكافآت أو التأمينات تقلب النتيجة مع السنوات."), ""]);
  if ((x.hour - y.hour) * gap < 0) notes.push([t("Less money, but less work", "مال أقل، وعمل أقل"), t("The offer that pays less overall pays you more for each hour.", "العرض الأقل مجموعاً يعطيك أكثر عن كل ساعة."), ""]);
  for (const [o, name] of [[a, t("first", "الأول")], [b, t("second", "الثاني")]]) {
    if (o.leave && o.leave < 21) notes.push([t(`The ${name} offer breaks the law on leave`, `إجازة العرض ${name} مخالفة للنظام`), t("You are owed at least 21 days a year, and 30 after five years, whatever the offer says.", "لك 21 يوماً على الأقل، و30 بعد خمس سنوات، مهما كُتب في العرض."), t("Labour Law, Article 109", "نظام العمل، المادة 109")]);
    if ((o.hours || 8) * (o.week || 5) > 48) notes.push([t(`The ${name} offer is over 48 hours a week`, `العرض ${name} يتجاوز 48 ساعة في الأسبوع`), t("Hours above that are overtime, and they have to pay extra for them.", "ما زاد على ذلك عمل إضافي يُدفع أجره زيادة."), t("Labour Law, Articles 98 and 107", "نظام العمل، المادتان 98 و107")]);
  }
  if (years < 2) notes.push([t("No reward before two years", "لا مكافأة قبل سنتين"), t("If you resign before two years you leave with no end of service reward from either job.", "إن استقلت قبل سنتين فلا مكافأة نهاية خدمة من أي منهما."), t("Labour Law, Article 85", "نظام العمل، المادة 85")]);
  else notes.push([t("Basic pay matters in both", "الأساسي مهم في العرضين"), t("Insurance and your pension are counted on basic pay and housing. Other allowances can be left out of them, so ask for the raise in the basic.", "تُحسب التأمينات ومعاشك من الأساسي والسكن، ولا تدخل البدلات الأخرى. فاطلب الزيادة في الأساسي."), ""]);
  $("steps").replaceChildren(...notes.map(record));
}
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
draw();
