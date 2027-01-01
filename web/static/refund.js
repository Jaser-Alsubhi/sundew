const LAW = (n) => t(`E-commerce Law, Article ${n}`, `نظام التجارة الإلكترونية، المادة ${n}`);
const WHY = {
  seven: [t("You have seven days", "لك سبعة أيام"), t("You may cancel within seven days of receiving it without giving a reason, as long as you have not used it. You pay for sending it back, unless you agreed otherwise.", "لك فسخ العقد خلال سبعة أيام من الاستلام دون ذكر سبب، ما دمت لم تستخدمه. وتتحمل تكلفة الإرجاع ما لم تتفقا على غير ذلك."), 13],
  faulty: [t("It is faulty or not as agreed", "فيه عيب أو يخالف الاتفاق"), t("The exceptions do not protect the shop here, and its warranty duties stay. Say what is wrong, add photos and ask for your money.", "لا تحمي الاستثناءات المتجر هنا، وتبقى عليه أحكام الضمان. اذكر العيب وأرفق الصور واطلب مالك."), 13],
  passed: [t("The seven days are over", "مضت الأيام السبعة"), t("You can no longer cancel just because you changed your mind. The shop may still accept it under its own policy.", "لم يعد لك الفسخ لمجرد تغيير رأيك. وقد يقبله المتجر وفق سياسته."), 13],
  used: [t("You have used it", "استخدمته"), t("The right to cancel is lost once you use the product or benefit from the service, unless it is faulty.", "يسقط حق الفسخ باستخدام المنتج أو الانتفاع بالخدمة ما لم يكن فيه عيب."), 13],
  made: [t("It was made for you", "صُنع بطلبك"), t("Goods made to your order cannot be returned unless they are faulty or not what was agreed.", "ما صُنع بطلبك لا يُرد إلا إذا كان فيه عيب أو خالف المواصفات."), 13],
  disc: [t("A disc or software you used", "قرص أو برنامج استخدمته"), t("These cannot be returned once used.", "لا تُرد بعد استخدامها."), 13],
  app: [t("A downloaded program", "برنامج للتحميل"), t("It can be returned only if a fault stops the download or it is not what was agreed.", "لا يُرد إلا إذا منع عيب إتمام التحميل أو خالف الاتفاق."), 13],
  print: [t("Books and newspapers", "كتب وصحف"), t("The law leaves these out of the seven day right.", "استثناها النظام من حق الأيام السبعة."), 13],
  stay: [t("Hotels, transport and food", "السكن والنقل والطعام"), t("The law leaves these out. Their own cancellation terms apply.", "استثناها النظام، وتُطبق شروط الإلغاء الخاصة بها."), 13],
  late: [t("More than 15 days", "أكثر من 15 يوماً"), t("You may cancel when delivery is more than 15 days after the order, unless you agreed on another time. You get back what you paid, unless the delay was outside anyone's control.", "لك الفسخ إذا تأخر التسليم أكثر من 15 يوماً من الطلب ما لم تتفقا على مدة أخرى، وتسترد ما دفعته ما لم يكن التأخير بقوة قاهرة."), 14],
  promised: [t("More than 15 days after the promised day", "أكثر من 15 يوماً بعد الموعد"), t("You may cancel when delivery is more than 15 days after the day you agreed on, and get back what you paid, unless the delay was outside anyone's control.", "لك الفسخ إذا تأخر التسليم أكثر من 15 يوماً عن الموعد المتفق عليه، وتسترد ما دفعته ما لم يكن التأخير بقوة قاهرة."), 14] };
const long = (d) => d.toLocaleDateString(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
function draw() {
  const state = document.querySelector("input[name=state]:checked").value, day = new Date(`${$("day").value}T00:00`), now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  $("hereBox").hidden = state !== "here"; $("lateBox").hidden = state === "here";
  $("dayLabel").textContent = state === "here" ? t("The day it arrived", "يوم الاستلام") : t("The day you ordered", "يوم الطلب");
  $("out").hidden = !(day > 0); $("ask").hidden = day > 0;
  if (!(day > 0)) return;
  const r = refund({ state, day, today, used: $("used").checked, faulty: $("faulty").checked, kind: $("kind").value, promised: $("promised").checked });
  $("answer").textContent = { yes: t("Yes", "نعم"), no: t("Not by right", "ليس حقاً لك"), wait: t("Not yet", "ليس بعد") }[r.answer];
  $("until").textContent = r.why === "seven" ? t(`Tell them by ${long(r.last)}.`, `أبلغهم قبل نهاية ${long(r.last)}.`) : r.answer === "wait" ? t(`You may cancel after ${long(r.last)}.`, `يحق لك الفسخ بعد ${long(r.last)}.`) : r.answer === "yes" ? t("Ask for it now.", "اطلبه الآن.") : "";
  $("steps").replaceChildren(record([WHY[r.why][0], WHY[r.why][1], LAW(WHY[r.why][2])]), ...(r.answer === "yes" ? [record([t("If they refuse", "إن رفضوا"), t("Keep the order, the payment and the messages, and complain to the Ministry of Commerce.", "احتفظ بالطلب وإثبات الدفع والرسائل، وقدّم شكوى إلى وزارة التجارة."), ""])] : []));
  $("letterBox").hidden = r.answer !== "yes";
  const order = $("order").value.trim() || t("[order number]", "[رقم الطلب]"), price = amount("price") ? sar(amount("price")) : t("[amount]", "[المبلغ]"), n = WHY[r.why][2];
  const reason = { seven: t(`I received it on ${long(day)} and have not used it. I am cancelling within seven days.`, `استلمته في ${long(day)} ولم أستخدمه، وأفسخ العقد خلال الأيام السبعة.`), faulty: t(`I received it on ${long(day)}. It is faulty or not what was agreed: [say what is wrong].`, `استلمته في ${long(day)}، وفيه عيب أو يخالف المتفق عليه: [اذكر العيب].`), late: t(`I ordered it on ${long(day)} and it has not arrived, more than 15 days later.`, `طلبته في ${long(day)} ولم يصل بعد مضي أكثر من 15 يوماً.`), promised: t(`It was promised for ${long(day)} and is more than 15 days late.`, `كان موعد تسليمه ${long(day)} وتأخر أكثر من 15 يوماً.`) }[r.why] || "";
  $("letter").textContent = t(`Hello,\n\nThis is about order ${order}.\n${reason}\n\nUnder Article ${n} of the E-commerce Law I am asking for my ${price} back. Please confirm in writing and tell me how ${state === "here" ? "to send it back and " : ""}the money will reach me.\n\nThank you.\n[Your name]`, `السلام عليكم،\n\nبخصوص الطلب رقم ${order}.\n${reason}\n\nوبموجب المادة ${n} من نظام التجارة الإلكترونية أطلب استرداد ${price}. أرجو تأكيد ذلك كتابةً وإبلاغي بطريقة ${state === "here" ? "إرجاع المنتج و" : ""}إعادة المبلغ.\n\nشكراً لكم.\n[اسمك]`);
}
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
$("copyIt").onclick = () => copyFrom($("copyIt"), $("letter").textContent);
draw();
