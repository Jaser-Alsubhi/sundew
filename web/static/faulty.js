const CIVIL = (n) => t(`Civil Transactions Law, Article ${n}`, `نظام المعاملات المدنية، المادة ${n}`);
const WHY = {
  fault: [t("The choice is yours", "الخيار لك"), t("The seller answers for a fault that lowers its value or its use, even one he did not know about. You may cancel the sale, or keep it and get back the difference in price.", "يضمن البائع العيب الذي ينقص قيمة المبيع أو نفعه ولو لم يكن يعلم به. لك فسخ البيع، أو الاحتفاظ به واسترداد فرق الثمن."), 338],
  hid: [t("He hid it", "أخفى العيب"), t("When the fault was hidden by fraud, neither a no guarantee clause nor the 180 days protect the seller. You have to prove that he hid it.", "إذا أُخفي العيب بغش فلا يحمي البائعَ شرطُ عدم الضمان ولا مضي 180 يوماً. وعليك إثبات الإخفاء."), 344],
  tell: [t("Tell the seller now", "أبلغ البائع الآن"), t("You have to report a fault as soon as you find it. Waiting counts as accepting it, so send the message today.", "عليك الإبلاغ عن العيب بمجرد ظهوره، والتأخر يُعد قبولاً به، فأرسل الرسالة اليوم."), 340],
  known: [t("You knew, or could see it", "كنت تعرفه أو كان ظاهراً"), t("The seller does not answer for a fault the buyer knew about, or would have found by an ordinary look, unless he promised it was free of that fault or hid it on purpose.", "لا يضمن البائع عيباً يعلمه المشتري أو يتبينه بالفحص المعتاد، ما لم يضمن سلامته منه أو يتعمد إخفاءه."), 339],
  asis: [t("You agreed to no guarantee", "وافقت على عدم الضمان"), t("That agreement counts, unless the seller hid the fault on purpose.", "هذا الاتفاق صحيح ما لم يكن البائع قد تعمد إخفاء العيب."), 343],
  late: [t("The 180 days are over", "مضت 180 يوماً"), t("A claim about a fault is not heard after 180 days from the day you received it, unless the seller gave a longer guarantee or hid the fault by fraud.", "لا تُسمع دعوى العيب بعد 180 يوماً من التسلم، ما لم يلتزم البائع بضمان أطول أو يثبت أنه أخفى العيب بغش."), 344],
  repair: [t("Give him a fair time to put it right", "أمهله مدة معقولة ليصلحه"), t("The work has to follow the contract, or the accepted standards of the trade. If he does not correct it in the time you set, you may have someone else do it at his cost, or cancel.", "يجب أن يوافق العمل العقد أو الأصول المتعارف عليها. فإن لم يصححه في المدة التي تحددها فلك أن تعهد به إلى غيره على نفقته أو تطلب الفسخ."), 466] };
function draw() {
  const what = document.querySelector("input[name=what]:checked").value, day = new Date(`${$("day").value}T00:00`), now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), repair = what === "repair";
  $("boughtBox").hidden = repair;
  $("dayLabel").textContent = repair ? t("The day the work was handed back", "يوم استلام العمل") : t("The day you received it", "يوم استلامه");
  $("out").hidden = !(day > 0); $("ask").hidden = day > 0;
  if (!(day > 0)) return;
  const r = faulty({ what, day, today, known: $("known").checked, hidden: $("hidden").checked, asis: $("asis").checked, told: $("told").checked });
  $("answer").textContent = r.answer === "yes" ? t("You have a claim", "لك حق المطالبة") : t("A hard claim", "مطالبة صعبة");
  $("until").textContent = r.answer === "yes" && r.last ? t(`The last day to sue is ${westernDay(r.last)}.`, `آخر يوم لرفع الدعوى ${westernDay(r.last)}.`) : "";
  $("steps").replaceChildren(...r.why.map((w) => record([WHY[w][0], WHY[w][1], CIVIL(WHY[w][2])])), ...(r.answer === "yes" ? [record([t("Get proof before you fix it", "وثّق قبل أن تصلحه"), t("Have it looked at by a workshop that writes a report, and keep photos, the advert and the messages.", "افحصه في ورشة تكتب تقريراً، واحتفظ بالصور والإعلان والرسائل."), ""])] : []));
  $("letterBox").hidden = r.answer !== "yes";
  const fault = $("fault").value.trim() || t("[the fault]", "[العيب]"), price = amount("price") ? sar(amount("price")) : t("[amount]", "[المبلغ]"), on = westernDay(day), thing = what === "car" ? t("the car", "السيارة") : t("the item", "المبيع");
  $("letter").textContent = repair
    ? t(`Hello,\n\nYou handed the work back to me on ${on}, and I paid ${price}. It was not done properly: ${fault}.\n\nUnder Articles 465 and 466 of the Civil Transactions Law, please correct it within 7 days of this message. If you do not, I will have it done by someone else at your cost, or cancel and ask for my money.\n\n[Your name]`, `السلام عليكم،\n\nاستلمت منكم العمل في ${on} ودفعت ${price}، ولم يُنفذ كما يجب: ${fault}.\n\nبموجب المادتين 465 و466 من نظام المعاملات المدنية، أرجو تصحيحه خلال 7 أيام من هذه الرسالة. وإلا فسأعهد به إلى غيركم على نفقتكم أو أطلب الفسخ واسترداد المبلغ.\n\n[اسمك]`)
    : t(`Hello,\n\nI received ${thing} from you on ${on} for ${price}. I have found a fault in it: ${fault}. I am telling you as soon as I found it.\n\nUnder Article 338 of the Civil Transactions Law you answer for this fault. I am asking you to take it back and return my money, or to pay me the difference in its value. Please reply in writing within 7 days.\n\n[Your name]`, `السلام عليكم،\n\nاستلمت منكم ${thing} في ${on} بمبلغ ${price}، وظهر لي فيه عيب: ${fault}. وأبلغكم به فور اكتشافه.\n\nبموجب المادة 338 من نظام المعاملات المدنية تضمنون هذا العيب. أطلب فسخ البيع ورد المبلغ، أو دفع فرق الثمن. أرجو الرد كتابةً خلال 7 أيام.\n\n[اسمك]`);
}
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
$("copyIt").onclick = () => copyFrom($("copyIt"), $("letter").textContent);
draw();
