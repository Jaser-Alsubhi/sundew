const CARE = { drinks: t("Refreshments from the first hour", "مرطبات منذ الساعة الأولى"), meal: t("A meal after three hours", "وجبة بعد ثلاث ساعات"), hotel: t("A hotel and the ride there after six hours", "فندق مع المواصلات بعد ست ساعات") };
const NOTES = { leave: t("After two hours you could give up the trip and get the whole ticket back instead.", "بعد ساعتين كان لك أن تتخلى عن الرحلة وتسترد كامل التذكرة."), cancelled: t("After five hours you may treat it as cancelled, which is worth more. Pick “cancelled” to compare.", "بعد خمس ساعات لك أن تعدها ملغاة، وتعويضها أعلى. اختر «أُلغيت» للمقارنة."),
  other: t("You can take another flight instead, and they pay any difference. Nothing is owed if it leaves within two hours of yours.", "لك أن تختار رحلة بديلة وعليهم فرق السعر. ولا تعويض إن أقلعت البديلة خلال ساعتين من موعدك."), lower: t("This is for accepting the lower seat. If you refused it, you get the ticket back and twice its price.", "هذا إن قبلت الدرجة الأدنى. وإن رفضتها فلك قيمة التذكرة وضعفها تعويضاً."),
  lost: t("After 21 days you can ask for it to be treated as lost.", "بعد 21 يوماً لك أن تطلب عدها مفقودة."), upto: t("This is the most they pay. They look at the damage.", "هذا الحد الأعلى، ويُقدر بحسب التلف."), outside: t("No compensation is due for a cause outside their control, if the authority's reports confirm it. Care and the refund are still due.", "لا تعويض عن سبب خارج عن إرادتهم إذا أثبتته تقارير الهيئة، وتبقى الرعاية ورد القيمة واجبة.") };
let last;
function draw() {
  const what = $("what").value;
  for (const box of document.querySelectorAll("[data-on]")) box.hidden = !box.dataset.on.split(" ").includes(what);
  $("priceLabel").textContent = what === "lower" ? t("Price difference between the two seats", "فرق السعر بين الدرجتين") : t("What the unused part of the ticket cost", "قيمة الجزء غير المستخدم من التذكرة");
  const r = flight({ what, hours: amount("hours"), notice: $("notice").value, price: amount("price"), days: amount("days"), outside: $("outside").checked });
  const sdr = (n) => t(`${n} SDR, about ${sar(Math.round(n * NEAR))}`, `${n} وحدة، نحو ${sar(Math.round(n * NEAR))}`), rows = [];
  if (r.refund) rows.push([what === "lower" ? t("The price difference", "فرق السعر") : t("Your money back", "استرداد قيمة التذكرة"), sar(r.refund), ""]);
  if (r.share) rows.push([t("Compensation", "التعويض"), sar(r.share), t(`${Math.round(r.share / amount("price") * 100)}% on top`, `${Math.round(r.share / amount("price") * 100)}% إضافةً`)]);
  if (r.sdr) rows.push([t("Compensation", "التعويض"), sdr(r.sdr), ""]);
  if (r.care.length) rows.push([t("What they had to give you while you waited", "ما كان عليهم تقديمه أثناء الانتظار"), r.care.map((c) => CARE[c]).join("\n"), t("If they did not: about 51 riyals for the drinks, 153 for the meal and 510 for the hotel.", "إن لم يقدموه: نحو 51 ريالاً عن المرطبات و153 عن الوجبة و510 عن الفندق.")]);
  for (const n of r.notes) rows.push([t("Good to know", "من المفيد أن تعرف"), NOTES[n], ""]);
  rows.push([t("What to do", "ما العمل"), t("Send the airline the message in the Download button and keep the reference number. They have 15 days from the event to pay. If a week passes with no proper answer, complain to GACA.", "أرسل إلى شركة الطيران الرسالة الموجودة في زر التنزيل واحتفظ برقم الشكوى. عليهم الدفع خلال 15 يوماً من الواقعة. وإن مر أسبوع دون رد كافٍ فاشتكِ إلى الهيئة العامة للطيران المدني."), t(`Articles ${[...new Set(r.articles)].join(", ")}, 21, 22`, `المواد ${[...new Set(r.articles)].join("، ")}، 21، 22`)]);
  const total = Math.round(r.total);
  $("total").textContent = total ? `${what.startsWith("bag") || r.sdr ? t("≈ ", "≈ ") : ""}${sar(total)}` : "";
  const hungry = ["cancelled", "early", "refused", "lower"].includes(what) ? !amount("price") : what === "late" ? !amount("hours") : what === "bagLate" && !amount("days");
  $("say").textContent = total ? t("is what you can ask for.", "هو ما يحق لك المطالبة به.") : hungry ? t("Fill in the boxes to see the amount.", "املأ الخانات لترى المبلغ.") : t("No money is owed for this, but look at what else is.", "لا مبلغ مستحق هنا، لكن انظر ما يحق لك.");
  $("steps").hidden = hungry;
  document.querySelector(".get").hidden = hungry || !total;
  $("steps").replaceChildren(...rows.map(([a, b, c]) => { const li = make("li"), body = make("p", b); body.style.whiteSpace = "pre-line"; li.append(make("h3", a), body); if (c) li.append(make("p", c, "quiet")); return li; }));
  last = { what, r, total };
}
const LIST = { late: ["the delay of", "تأخر"], cancelled: ["the cancellation of", "إلغاء"], early: ["the early departure of", "تقديم موعد"], refused: ["being refused boarding on", "رفض إركابي على"], lower: ["being moved to a lower class on", "خفض درجتي على"], bagLate: ["my late bag from", "تأخر حقيبتي من"], bagLost: ["my lost bag from", "فقدان حقيبتي من"], bagBroken: ["my damaged bag from", "تلف حقيبتي من"] };
Paper.menu($("get"), t("message to the airline", "رسالة إلى شركة الطيران"), () => {
  const { what, r, total } = last, number = $("number").value.trim(), on = $("on").value, [en, arabic] = LIST[what], arts = [...new Set(r.articles)];
  return { dir: "ltr", blocks: [{ pair: [[{ t: "h1", x: "Claim for compensation" }, { t: "p", x: `I am writing about ${en} flight ${number || "[flight number]"} on ${on || "[date]"}, booking [booking reference].` },
    { t: "p", x: `Under Article${arts.length > 1 ? "s" : ""} ${arts.join(", ")} of the Passenger Rights Protection Regulations issued by GACA, I ask you to pay me ${r.sdr ? `${r.sdr} SDR, about ` : ""}${total.toLocaleString("en-GB")} riyals. Article 21 gives you 15 days from the event.` }, { t: "p", x: "Please confirm this in writing and give me a reference number. If I do not get a proper answer within seven days, I will take it to GACA." }, { t: "p", x: "[your name]\n[mobile or email]" }],
  [{ t: "h1", x: "مطالبة بالتعويض" }, { t: "p", x: `أكتب إليكم بشأن ${arabic} الرحلة رقم ${number || "[رقم الرحلة]"} بتاريخ ${on || "[التاريخ]"}، والحجز رقم [رقم الحجز].` },
    { t: "p", x: `وفقاً ${arts.length > 1 ? "للمواد" : "للمادة"} ${arts.join("، ")} من لائحة حماية حقوق المسافرين الصادرة عن الهيئة العامة للطيران المدني، أطلب دفع ${r.sdr ? `${r.sdr} وحدة حقوق سحب خاصة، أي نحو ` : ""}${total.toLocaleString("en-GB")} ريال. وتمنحكم المادة 21 خمسة عشر يوماً من الواقعة.` }, { t: "p", x: "أرجو تأكيد ذلك كتابةً وتزويدي برقم مرجعي. وإن لم يصلني رد كافٍ خلال سبعة أيام فسأرفع الأمر إلى الهيئة." }, { t: "p", x: "[اسمك]\n[الجوال أو البريد]" }]], dirs: ["ltr", "rtl"] }] };
});
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
draw();
