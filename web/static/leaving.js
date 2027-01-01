const LAW = (n) => t(`Labour Law, Article ${n}`, `نظام العمل، المادة ${n}`), BIS = t("Labour Law, Article 79 bis", "نظام العمل، المادة 79 مكرر");
const SAY = {
  hand: () => [t("You hand in the letter", "تقدّم الطلب"), kind() === "open" ? t("In writing, and keep proof of the day it arrived.", "كتابةً، واحتفظ بما يثبت تاريخ وصوله.") : t("In writing, with no condition and no later date in it. Naming a future date is not valid.", "كتابةً، دون شرط ودون تاريخ مؤجل، فالتاريخ المؤجل لا يصح."), kind() === "open" ? LAW(75) : BIS],
  change: () => [t("Last day to change your mind", "آخر يوم للتراجع"), t("You may take it back within seven days, unless they have already accepted.", "لك العدول خلال سبعة أيام ما لم يقبلوها قبل ذلك."), BIS],
  silent: () => [t("Accepted, even if they say nothing", "تُعد مقبولة ولو سكتوا"), t("After 30 days without a reply your contract ends. If they accept earlier, it ends that day.", "إذا مضى 30 يوماً دون رد انتهى العقد. وإن قبلوها قبل ذلك انتهى يوم القبول."), BIS],
  delayed: () => [t("The latest it can be", "أبعد موعد ممكن"), t("They may delay by up to 60 days if the work needs it, but only with written reasons given to you before the 30 days are over.", "لهم التأجيل حتى 60 يوماً لمصلحة العمل، بشرط إيضاح مكتوب ومسبب يصلك قبل انتهاء الثلاثين يوماً."), BIS],
  last: () => [t("Your last day", "آخر يوم عمل"), t("At least 30 days after your written notice. Leave earlier and you may owe your pay for the missing days (Article 76).", "بعد 30 يوماً على الأقل من إشعارك. وإن تركت قبلها فقد يلزمك أجر الأيام الناقصة (المادة 76)."), LAW(75)],
  paid: () => [t("They must have paid you everything", "آخر يوم لدفع مستحقاتك"), kind() === "open" ? t("Within two weeks when it is you who ended it.", "خلال أسبوعين إذا كنت أنت من أنهى العقد.") : t("Within two weeks of your last day, if they stay silent for 30 days. It moves with your last day.", "خلال أسبوعين من آخر يوم، إن سكتوا 30 يوماً. ويتغير بتغيّر آخر يوم."), LAW(88)] };
const kind = () => document.querySelector("input[name=kind]:checked").value;
const long = (d) => d.toLocaleDateString(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
let plan;
function draw() {
  const day = new Date(`${$("day").value}T00:00`);
  if (!(day > 0)) return;
  plan = leaving({ kind: kind(), day });
  $("answer").textContent = long(plan.earliest);
  $("until").textContent = kind() === "open" ? t("The earliest last day.", "أقرب آخر يوم.") : t(`Your contract ends by then if they stay silent. At the very latest, ${long(plan.latest)}.`, `ينتهي عقدك حينها إن سكتوا. وأبعد موعد هو ${long(plan.latest)}.`);
  const plain = (d) => d.toLocaleDateString(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  $("letter").textContent = kind() === "open"
    ? t(`${plain(day)}\n\nDear [manager's name],\n\nI am giving you written notice that I am ending my contract, under Article 75 of the Labour Law. My last day at work will be ${plain(plan.earliest)}, 30 days from today.\n\nPlease arrange my final pay, my unused leave and my end of service reward within two weeks of that day, as Article 88 requires.\n\nI am happy to hand over my work. Thank you.\n\n[Your name]`, `${plain(day)}\n\nالأستاذ [اسم المدير]، السلام عليكم،\n\nأشعركم كتابةً برغبتي في إنهاء عقد عملي وفق المادة 75 من نظام العمل، ويكون آخر يوم عمل لي ${plain(plan.earliest)}، أي بعد 30 يوماً من اليوم.\n\nأرجو تصفية مستحقاتي من أجر ورصيد إجازات ومكافأة نهاية الخدمة خلال أسبوعين من ذلك اليوم وفق المادة 88.\n\nويسعدني تسليم العمل على الوجه المطلوب. شكراً لكم.\n\n[اسمك]`)
    : t(`${plain(day)}\n\nDear [manager's name],\n\nI am resigning from my job. I submit this resignation today, without condition, under Article 79 bis of the Labour Law.\n\nI will keep working as usual until it is accepted or the period in that article passes. Please then pay what I am owed within two weeks, as Article 88 requires.\n\nI am happy to hand over my work. Thank you.\n\n[Your name]`, `${plain(day)}\n\nالأستاذ [اسم المدير]، السلام عليكم،\n\nأتقدم إليكم اليوم باستقالتي من العمل دون قيد أو شرط، وفق المادة 79 مكرر من نظام العمل.\n\nوسأواصل عملي كالمعتاد حتى قبولها أو مضي المدة المحددة في المادة. وأرجو بعدها تصفية مستحقاتي خلال أسبوعين وفق المادة 88.\n\nويسعدني تسليم العمل على الوجه المطلوب. شكراً لكم.\n\n[اسمك]`);
  $("steps").replaceChildren(...plan.steps.map(([what, on]) => { const [head, say, law] = SAY[what](); return record([`${long(on)}: ${head}`, say, law]); }));
}
$("cal").onclick = () => {
  const stamp = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`, clean = (s) => s.replace(/([\\,;])/g, "\\$1");
  const events = plan.steps.map(([what, on], i) => ["BEGIN:VEVENT", `UID:${stamp(on)}-${i}@sundew`, `DTSTAMP:${stamp(new Date())}T000000Z`, `DTSTART;VALUE=DATE:${stamp(on)}`, `SUMMARY:${clean(SAY[what]()[0])}`, `DESCRIPTION:${clean(SAY[what]()[1])}`, "END:VEVENT"].join("\r\n"));
  const link = make("a");
  link.href = URL.createObjectURL(new Blob([["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Sundew//EN", ...events, "END:VCALENDAR"].join("\r\n")], { type: "text/calendar" }));
  link.download = "leaving.ics";
  link.click();
};
$("copyIt").onclick = () => copyFrom($("copyIt"), $("letter").textContent);
$("before").append(...[
  [t("Use your leave, or be paid for it", "استخدم إجازاتك أو خذ أجرها"), t("Days you did not take are paid out when you go, including part of this year.", "الأيام التي لم تأخذها تُدفع لك عند الترك، ومنها حصة هذه السنة."), LAW(111)],
  [t("Look at your years", "انظر إلى سنواتك"), t("Resigning gives you a third of the reward after two years, two thirds after five and all of it after ten. A few weeks can matter.", "الاستقالة تعطيك ثلث المكافأة بعد سنتين، وثلثيها بعد خمس، وكاملة بعد عشر. وقد تفرق أسابيع قليلة."), LAW(85)],
  [t("If they broke the contract first", "إن أخلّوا بالعقد أولاً"), t("Unpaid wages, insult or a very different job let you leave without notice and with every right.", "تأخير الأجر أو الإهانة أو تغيير العمل يتيح لك الترك دون إشعار مع حقوقك كلها."), LAW(81)]].map(record));
$("day").value = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
draw();
