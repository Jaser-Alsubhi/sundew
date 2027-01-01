const pretty = (s) => new Date(`${s}T12:00:00`).toLocaleDateString(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
let last;
function draw() {
  const riyadh = document.querySelector("[name=city]:checked").value === "riyadh", unit = $("unit").value, now = amount("now"), asked = amount("asked"), day = new Date();
  $("mine").hidden = unit !== "in";
  $("now").parentElement.querySelector("#nowLabel").textContent = unit === "in" ? t("What you pay now, a year", "ما تدفعه الآن في السنة") : t("What the last tenant paid, a year, if you know", "ما كان يدفعه المستأجر السابق إن عرفته");
  $("now").hidden = $("nowLabel").hidden = unit === "never";
  const today = new Date(day - day.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const r = rent({ riyadh, unit, now, asked, today, ends: unit === "in" ? $("ends").value : "", reason: unit === "in" ? $("reason").value : "" }), rows = [];
  const SAY = { no: [t("No", "لا"), t("In Riyadh they cannot", "لا يحق له ذلك في الرياض"), t(`The total rent is frozen until 25 September 2030, in old contracts and new ones. They ask for ${sar(r.over)} too much.`, `إجمالي الإيجار ثابت حتى 25 سبتمبر 2030 في العقود القائمة والجديدة. يطلب ${sar(r.over)} زيادة لا تحق له.`), t("Clause 2", "البند ثانياً")],
    agree: [t("Only if you agree", "فقط إن وافقت"), t("Outside Riyadh", "خارج الرياض"), t("The freeze covers Riyadh only, for now. During the contract the rent stays as signed. For the next term they may ask for more, and you may refuse or bargain.", "التثبيت يشمل الرياض فقط حالياً. لا يتغير الإيجار أثناء مدة العقد، وله أن يطلب زيادة للمدة التالية، ولك أن ترفض أو تفاوض."), t("Clause 6", "البند سادساً")],
    free: [t("Agree on any price", "السعر باتفاقكما"), t("It was never rented before", "لم يؤجر من قبل"), t("The first rent is free to agree on. After that it is frozen too, so bargain now.", "الإيجار الأول باتفاقكما، ثم يثبت بعدها، ففاوض الآن."), t("Clause 2", "البند ثانياً")], ended: [t("Yes, by agreement", "نعم بالاتفاق"), t("The freeze has ended", "انتهت مدة التثبيت"), "", ""] }[r.raise];
  if (SAY) {
    rows.push([SAY[1], SAY[2], SAY[3]]);
    if (r.raise === "no") rows.push([t("What it can cost them", "ما قد يكلفه"), t(`A fine of up to twelve months of rent, here ${sar(r.fine)}, and they must put it right. You can report it to the Real Estate General Authority, and ask for compensation too.`, `غرامة تصل إلى إيجار 12 شهراً، وهي هنا ${sar(r.fine)}، مع تصحيح المخالفة. لك أن تبلغ الهيئة العامة للعقار وأن تطلب التعويض أيضاً.`), t("Clause 9", "البند تاسعاً")],
      [t("When they may ask for more", "متى يحق له الاعتراض"), unit === "before" ? t("They can ask the authority, not you, to allow it: after major structural repairs, or if the last contract was signed before 2024.", "له أن يطلب من الهيئة لا منك: بعد ترميم إنشائي جوهري، أو إذا كان آخر عقد قبل 2024.") : t("Only through the authority, never on their own.", "عبر الهيئة فقط وليس من تلقاء نفسه."), t("Clause 3", "البند ثالثاً")]);
  }
  const RENEW = { no: [t("They cannot make you leave", "لا يحق له إخراجك"), t("In Riyadh they may refuse to renew only if you did not pay, if an official report says the building is unsafe, or if they need the home for themselves or a first-degree relative, such as a parent or a child.", "لا يحق له في الرياض رفض التجديد إلا لعدم السداد، أو لخلل يثبته تقرير معتمد، أو لحاجته إلى السكن له أو لقريب من الدرجة الأولى."), t("Clause 4", "البند رابعاً")],
    may: [t("That reason counts, if it is true", "هذا سبب مقبول إن صح"), $("reason").value === "unsafe" ? t("Ask for the technical report. It must be approved by the government body in charge.", "اطلب التقرير الفني، ويجب أن تعتمده الجهة الحكومية المختصة.") : t("Keep every receipt. If you paid, the reason falls away.", "احتفظ بكل الإيصالات. فإن كنت قد دفعت سقط السبب."), t("Clause 4", "البند رابعاً")],
    home: [t("That reason counts for a home", "هذا سبب مقبول للسكن"), t("Only for living there themselves, or a relative of the first degree, and not for a shop or an office.", "لسكنه هو أو قريب من الدرجة الأولى فقط، ولا يشمل المحلات والمكاتب."), t("Clause 4", "البند رابعاً")],
    notice: [t("They can, with notice in time", "يحق له بإشعار في وقته"), t("Outside Riyadh either side may refuse to renew, but must say so at least 60 days before the end. Without that the contract renews by itself.", "خارج الرياض لكل طرف رفض التجديد، بشرط الإشعار قبل 60 يوماً على الأقل من النهاية، وإلا تجدد العقد تلقائياً."), t("Clause 8", "البند ثامناً")] }[r.renew];
  if (RENEW) rows.push(RENEW);
  if (r.last) rows.push([t("The last day to give notice", "آخر يوم للإشعار"), r.left >= 0 ? t(`${pretty(r.last)}, ${r.left === 0 ? "today" : `in ${r.left} ${r.left === 1 ? "day" : "days"}`}. If nobody says anything by then, the contract renews by itself.`, `${pretty(r.last)}${r.left ? `، أي بعد ${arDays(r.left)}` : "، وهو اليوم"}. وإن لم يُشعر أحد قبله تجدد العقد تلقائياً.`) : t(`It was ${pretty(r.last)}. Nobody can refuse now, so the contract renews unless you both agree to end it.`, `كان ${pretty(r.last)}. فات وقت الرفض، فيتجدد العقد ما لم تتفقا على إنهائه.`), t("Clause 8", "البند ثامناً")]);
  if (rows.length) rows.push([t("Is it on Ejar?", "هل العقد موثق في إيجار؟"), t("The landlord must register it. If they have not, you can ask for it yourself, and wrong details can be challenged within 60 days.", "على المؤجر توثيقه، فإن لم يفعل فلك أن تطلبه بنفسك، ويمكن الاعتراض على البيانات الخاطئة خلال 60 يوماً."), t("Clause 7", "البند سابعاً")]);
  $("ask").hidden = rows.length > 0;
  $("answer").textContent = SAY ? SAY[0] : r.renew === "no" ? t("No", "لا") : "";
  $("steps").replaceChildren(...rows.map(([a, b, c]) => { const li = make("li"); li.append(make("h3", a), make("p", b)); if (c) li.append(make("p", c, "quiet")); return li; }));
  last = { r, rows, now, asked };
  document.querySelector(".get").hidden = !(r.raise === "no" || r.renew === "no");
}
Paper.menu($("get"), t("message to the landlord", "رسالة إلى المؤجر"), () => {
  const { r, now, asked } = last, en = [], arabic = [];
  if (r.raise === "no") { en.push(`You asked to raise the yearly rent from ${now.toLocaleString("en-GB")} to ${asked.toLocaleString("en-GB")} riyals. The rent of homes and shops in Riyadh is frozen for five years from 25 September 2025, under clause 2 of the provisions approved by Royal Decree M/73. I will go on paying ${now.toLocaleString("en-GB")} riyals.`); arabic.push(`طلبتم رفع الإيجار السنوي من ${now.toLocaleString("en-GB")} إلى ${asked.toLocaleString("en-GB")} ريال. وإجمالي الأجرة في الرياض ثابت خمس سنوات من 25 سبتمبر 2025 وفق البند (ثانياً) من الأحكام النظامية الصادرة بالمرسوم الملكي م/73. وسأستمر في دفع ${now.toLocaleString("en-GB")} ريال.`); }
  if (r.renew === "no") { en.push("You told me the contract will not be renewed. Clause 4 allows that in Riyadh only for unpaid rent, a building that an approved report calls unsafe, or your own or a first-degree relative's need to live there. None of these applies, and I wish to stay."); arabic.push("أبلغتموني بعدم تجديد العقد. والبند (رابعاً) لا يجيز ذلك في الرياض إلا لعدم السداد، أو لخلل يثبته تقرير معتمد، أو لحاجتكم أو حاجة قريب من الدرجة الأولى إلى السكن. ولا ينطبق شيء من ذلك، وأرغب في الاستمرار."); }
  en.push("I would rather settle this between us. If it is not put right, I will take it to the Real Estate General Authority."); arabic.push("أفضّل حل الأمر ودياً. وإن لم يُصحح فسأرفعه إلى الهيئة العامة للعقار.");
  const put = (head, lines, name) => [{ t: "h2", x: head }, ...lines.map((x) => ({ t: "p", x })), { t: "p", x: name }];
  return { dir: "ltr", blocks: [{ pair: [put("About our rental contract", en, "[your name]"), put("بشأن عقد الإيجار", arabic, "[اسمك]")], dirs: ["ltr", "rtl"] }] };
});
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
draw();
