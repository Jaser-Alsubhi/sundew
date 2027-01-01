const RULES = {
  amount: [t("How the amount is set", "كيف يُقدّر المبلغ"), t("By the needs of the person it is for and the means of the one who pays. It covers food, clothing, a home and basic needs.", "بحسب حال المنفَق عليه وسعة المنفِق، ويشمل الطعام والكسوة والسكن والحاجات الأساسية."), "45, 46"],
  start: [t("When it starts", "متى تبدأ"), t("From the day the case is filed, so filing late costs you money. It is paid before other debts.", "من تاريخ إقامة الدعوى، فالتأخر في رفعها يفوّت عليك. وتُقدَّم على سائر الديون."), "49"],
  now: [t("If you cannot wait", "إن لم تستطع الانتظار"), t("Ask the court for temporary maintenance. It can order it without hearing the other side.", "اطلب من المحكمة نفقة مؤقتة، ولها أن تحكم بها دون حضور الطرف الآخر."), "50"],
  children: [t("How long children get it", "إلى متى تستمر للأولاد"), t("A son until he could earn a living like others his age, a daughter until she marries.", "للابن حتى يقدر أمثاله على التكسب، وللبنت حتى تتزوج."), "58"],
  spent: [t("If you paid in his place", "إن أنفقتِ بدلاً عن الأب"), t("You can claim it back if you meant to when you paid, for up to one year before the case.", "لك الرجوع عليه إن نويتِ ذلك عند الإنفاق، عن سنة سابقة للدعوى على الأكثر."), "59"],
  wife: [t("A wife who has her own money", "الزوجة الموسرة"), t("She is still owed maintenance by her husband, even if she is rich.", "نفقتها على زوجها ولو كانت موسرة."), "44"],
  waiting: [t("After a divorce", "بعد الطلاق"), t("It continues to the end of the waiting period if the divorce can be taken back. If it is final, only when she is pregnant, until the birth.", "تستمر حتى نهاية العدة في الطلاق الرجعي. وفي البائن لا تجب إلا للحامل حتى تضع."), "53"],
  parents: [t("What a parent is owed", "نفقة الوالدين"), t("Children who can afford it pay for a parent who cannot, in proportion to their share of the inheritance.", "تجب للوالدين غير الموسرين على الأولاد الموسرين بقدر إرثهم."), "62"],
  change: [t("If things change", "إن تغيرت الأحوال"), t("You can ask for more or less after one year, or earlier in exceptional cases.", "يجوز طلب الزيادة أو النقص بعد سنة من الحكم، أو قبلها في الظروف الاستثنائية."), "48"] };
const FOR = { children: ["amount", "start", "now", "children", "spent", "change"], wife: ["amount", "start", "now", "wife", "change"], both: ["amount", "start", "now", "wife", "children", "spent", "change"], waiting: ["waiting", "amount", "start", "now"], parents: ["parents", "amount", "start", "change"] };
let last;
function draw() {
  const costs = [...document.querySelectorAll("[data-cost]")].map((x) => [x.closest("label").textContent.trim(), amount(x.id)]).filter(([, n]) => n);
  const need = costs.reduce((a, [, n]) => a + n, 0), whom = $("whom").value, paid = Math.min(amount("gets"), need), gap = need - paid, months = Math.round(amount("months"));
  $("out").hidden = !need;
  $("ask").hidden = Boolean(need);
  if (!need) return;
  // A wife's past maintenance: two years at most (Article 52). Money spent on a child in the father's place: one year (Article 59).
  const most = whom === "wife" || whom === "waiting" ? 24 : whom === "children" ? 12 : 0, past = Math.min(months, most);
  const rows = [[t("Each month", "كل شهر"), costs.map(([name, n]) => `${name}: ${sar(n)}`).join("\n"), ""]];
  if (paid) rows.push([t("Already paid now", "ما يُدفع الآن"), sar(paid), t(`Still missing: ${sar(gap)} a month`, `الناقص: ${sar(gap)} شهرياً`)]);
  if (past && gap) rows.push([t("For the past", "عن المدة الماضية"), `${sar(gap)} × ${past} = ${sar(gap * past)}`, most === 24 ? t(`A court hears a wife's claim for up to two years back (Article 52).${months > most ? ` The other ${months - most} months are too old.` : ""}`, `تُسمع دعوى نفقة الزوجة عن سنتين سابقتين على الأكثر (المادة 52).${months > most ? ` وما زاد عنها، وهو ${months - most} شهراً، فات.` : ""}`) : t("Only if you paid it yourself and meant to claim it back, for up to one year (Article 59).", "إن أنفقت بنفسك بنية الرجوع، وعن سنة على الأكثر (المادة 59).")]);
  else if (months && gap) rows.push([t("For the past", "عن المدة الماضية"), t("The time limits differ for each person, so choose the wife or the children alone to see it.", "تختلف المدد لكل شخص، فاختر الزوجة أو الأولاد وحدهم لتراها."), whom === "parents" ? t("Past maintenance for a relative usually lapses (Article 66).", "تسقط نفقة القريب بمضي المدة غالباً (المادة 66).") : ""]);
  if (whom === "parents" && months && gap) rows[rows.length - 1].splice(1, 2, t("Past maintenance for a relative lapses, unless someone else paid it and meant to claim it back. Then up to 180 days.", "تسقط نفقة القريب بمضي المدة، إلا إن أنفق غيرك بنية الرجوع، فعن 180 يوماً على الأكثر."), t("Article 66", "المادة 66"));
  for (const k of FOR[whom]) rows.push([RULES[k][0], RULES[k][1], t(`Article ${RULES[k][2]}`, `المادة ${RULES[k][2]}`)]);
  $("total").textContent = sar(gap || need);
  $("say").textContent = gap ? t("is what to ask for each month.", "هو ما تطلبه كل شهر.") : t("is what you need, and it is already being paid.", "هي حاجتك، وهي مدفوعة بالفعل.");
  $("steps").replaceChildren(...rows.map(([a, b, c]) => { const li = make("li"), body = make("p", b); body.style.whiteSpace = "pre-line"; li.append(make("h3", a), body); if (c) li.append(make("p", c, "quiet")); return li; }));
  last = { rows, title: t(`Maintenance needed: ${sar(need)} a month`, `النفقة المطلوبة: ${sar(need)} شهرياً`) };
}
Paper.menu($("get"), t("maintenance", "النفقة"), () => ({ dir: ar ? "rtl" : "ltr", blocks: [{ t: "h1", x: last.title }, { t: "p", x: today() }, ...last.rows.flatMap(([a, b, c]) => [{ t: "h2", x: a }, { t: "p", x: b }, ...(c ? [{ t: "small", x: c }] : [])])] }));
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
