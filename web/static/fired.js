const LAW = (n) => t(`Labour Law, Article ${n}`, `نظام العمل، المادة ${n}`);
const TITLE = { wrong: t("This looks unlawful", "يبدو الفصل غير نظامي"), allowed: t("This looks lawful", "يبدو الإنهاء نظامياً"), depends: t("It depends on the proof", "يتوقف على الإثبات"), pushed: t("The law may treat this as their doing", "قد يعدّه النظام إنهاءً من جانبهم"), left: t("You left, so it was not a dismissal", "أنت من ترك العمل، فليس فصلاً") };
const WHY = {
  pushed: [t("You were pushed out", "دفعوك إلى الترك"), t("If they did not pay you, lied about the job, gave you very different work, or insulted or mistreated you, you may leave without notice and keep every right.", "إن لم يدفعوا أجرك أو غشّوك أو كلفوك بعمل مختلف أو أهانوك، فلك ترك العمل دون إشعار مع بقاء حقوقك كلها."), 81],
  left: [t("You ended it", "أنت أنهيت العقد"), t("You still keep your pay, your unused leave and, after two years, part of the reward.", "يبقى لك أجرك ورصيد إجازاتك، وجزء من المكافأة بعد سنتين."), 85],
  pregnant: [t("You were protected", "كنت محمية"), t("An employer may not dismiss a woman, or warn her of it, during pregnancy or maternity leave.", "لا يجوز فصل العاملة أو إنذارها بالفصل أثناء الحمل أو إجازة الوضع."), 155],
  sick: [t("You were protected", "كنت محمياً"), t("They may not end your job because of illness before your sick leave runs out.", "لا يجوز إنهاء خدمتك بسبب المرض قبل استنفاد الإجازة المرضية."), 82],
  trial: [t("You were on trial", "كنت في فترة التجربة"), t("Either side may end the contract during the trial, if the trial is written in the contract and is no longer than 180 days in all.", "لكل طرف إنهاء العقد خلال التجربة، بشرط أن تكون مكتوبة في العقد وألا تزيد على 180 يوماً."), 53],
  ended: [t("The contract reached its end", "انتهت مدة العقد"), t("A contract with an end date ends on that date, unless it was renewed. That is not a dismissal.", "العقد المحدد المدة ينتهي بانتهاء مدته ما لم يتجدد، وليس هذا فصلاً."), 74],
  serious: [t("They say you did something serious", "ينسبون إليك مخالفة جسيمة"), t("They may dismiss you without reward or notice only in the nine cases the law lists, such as violence, forgery or long absence after a written warning. They have to prove it.", "لا فصل دون مكافأة أو إشعار إلا في حالات تسع، منها الاعتداء والتزوير والغياب الطويل بعد إنذار مكتوب. وعليهم الإثبات."), 80],
  unheard: [t("You were not heard", "لم يُسمع ردك"), t("Even for a serious fault they have to give you the chance to object first.", "حتى في المخالفة الجسيمة يجب أن تُتاح لك فرصة الاعتراض أولاً."), 80],
  early: [t("The contract had time left", "بقيت مدة في العقد"), t("A contract with an end date cannot simply be cut short. If the contract names no other sum, you are owed the pay for the time that was left, and at least two months.", "لا يُنهى العقد المحدد المدة قبل أجله دون سبب مشروع. وما لم يحدد العقد تعويضاً فلك أجر المدة الباقية، بما لا يقل عن شهرين."), 77],
  noreason: [t("No reason was given", "لم يُذكر سبب"), t("An open contract may only be ended for a valid reason, with written notice.", "لا يُنهى العقد غير المحدد المدة إلا بسبب مشروع وإشعار مكتوب."), 75],
  reason: [t("A reason was given", "ذُكر سبب"), t("They have to show that the reason is real and valid. If a judge does not accept it, you are owed compensation.", "عليهم إثبات أن السبب حقيقي ومشروع. فإن لم يقبله القاضي استحققت التعويض."), 77],
  closed: [t("The company or the activity closed", "أُغلقت المنشأة أو النشاط"), t("Closing for good is one of the ways a contract ends. You keep your reward, leave and pay.", "الإغلاق النهائي من حالات انتهاء العقد. وتبقى لك المكافأة والإجازات والأجر."), 74],
  short: [t("The notice was too short", "الإشعار أقصر من المطلوب"), t("They owe you your pay for the part of the 60 days you were not given.", "يلزمهم أجر ما نقص من مدة الستين يوماً."), 76] };
const OWED = { wages: [t("Your pay up to the last day", "أجرك حتى آخر يوم"), 88], leave: [t("The leave you did not take", "إجازاتك التي لم تأخذها"), 111], reward: [t("Your full end of service reward", "مكافأة نهاية الخدمة كاملة"), 84], share: [t("Your reward: a third after two years, two thirds after five, all of it after ten", "مكافأتك: الثلث بعد سنتين، والثلثان بعد خمس، وكاملة بعد عشر"), 85], notice: [t("Pay for the missing notice", "أجر مدة الإشعار الناقصة"), 76], harm: [t("Compensation, if the contract names no other sum", "تعويض، ما لم يحدد العقد مبلغاً آخر"), 77] };
const pick = (n) => (document.querySelector(`input[name="${n}"]:checked`) || {}).value;
const on = (n, yes) => { $(`q-${n}`).hidden = !yes; return yes ? pick(n) : undefined; };
const money = (n) => `${Math.round(n).toLocaleString("en-GB")} ${t("SAR", "ريال")}`;
const long = (d) => d.toLocaleDateString(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
function draw() {
  const who = on("who", true), them = who === "them", pushed = on("pushed", who === "me"), trial = on("trial", them), contract = on("contract", them && trial === "no"), reason = on("reason", them && trial === "no" && contract), heard = on("heard", reason === "serious");
  const notice = on("notice", contract === "open" && reason && !["serious", "ended"].includes(reason)), shield = on("shield", them && (trial === "yes" || Boolean(reason)));
  $("leftBox").hidden = contract !== "fixed" || reason === "ended";
  const ready = who === "me" ? pushed : them && shield && (trial === "yes" || (reason && (reason !== "serious" || heard) && (contract !== "open" || ["serious", "ended"].includes(reason) || notice)));
  $("out").hidden = !ready;
  $("ask").hidden = Boolean(ready);
  if (!ready) return;
  const r = dismissal({ who, pushed: pushed === "yes", trial, contract, reason, heard, notice, shield });
  $("answer").textContent = TITLE[r.verdict];
  const from = new Date(`${$("from").value}T00:00`), to = new Date(`${$("to").value}T00:00`), wage = amount("wage");
  const sums = wage && from < to ? amounts({ wage, years: serviceYears(from, to), left: amount("left"), contract }) : {};
  if (to > 0) {
    const pay = new Date(to.getTime() + r.days * 86400000), last = new Date(to.getFullYear() + 1, to.getMonth(), to.getDate());
    $("until").textContent = last < new Date() ? t("More than twelve months have passed, so a court may refuse the claim unless you have a reason it accepts (Article 234).", "مضى أكثر من اثني عشر شهراً، وقد ترفض المحكمة الدعوى ما لم تقبل عذرك (المادة 234).") : t(`They had to pay you by ${long(pay)}. Claim before ${long(last)} (Articles 88 and 234).`, `كان عليهم الدفع قبل ${long(pay)}. طالب قبل ${long(last)} (المادتان 88 و234).`);
  } else $("until").textContent = t("You have twelve months from the last day to claim (Article 234).", "لديك اثنا عشر شهراً من آخر يوم للمطالبة (المادة 234).");
  $("steps").replaceChildren(...r.why.map((k) => record([WHY[k][0], WHY[k][1], LAW(WHY[k][2])])), ...r.owed.map((k) => record([OWED[k][0], sums[k] ? `${k === "harm" ? t("About", "نحو") : ""} ${money(sums[k])}`.trim() : t("Owed to you", "مستحق لك"), LAW(OWED[k][1])])));
}
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
draw();
