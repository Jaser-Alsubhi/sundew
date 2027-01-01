const LAW = (n) => t(`Labour Law, Article ${n}`, `نظام العمل، المادة ${n}`), round = (n) => sar(Math.round(n)), tenth = (n) => (Math.round(n * 10) / 10).toLocaleString("en-GB");
function draw() {
  const from = new Date(`${$("from").value}T00:00`), wage = amount("wage"), now = new Date(new Date().toDateString()), ready = wage > 0 && from < now;
  $("out").hidden = !ready;
  $("ask").hidden = ready;
  $("ask").textContent = from >= now ? t("Your first day has to be in the past.", "يجب أن يكون أول يوم في الماضي.") : t("Type your first day and your pay to see the result.", "اكتب أول يوم وأجرك لترى النتيجة.");
  if (!ready) return;
  const open = $("kind").value === "open", r = MyJob.job({ wage, from, now, open, taken: amount("taken"), agreed: amount("agreed"), extra: amount("extra"), basic: amount("basic") }), next = r.steps[0];
  $("quit").textContent = round(r.ifQuit);
  $("fired").textContent = round(r.ifFired);
  // The one line worth coming for: waiting for the next step, in days and in money.
  const gain = next ? next.after - r.quit : 0;
  $("wait").textContent = !next ? t("You have passed ten years. Resigning no longer costs you anything.", "تجاوزت عشر سنوات، فلا تخسر شيئاً بالاستقالة.")
    : t(`Stay ${next.days} more ${next.days === 1 ? "day" : "days"}, until ${westernDay(next.on)}, and resigning pays ${round(gain)} more.`, `ابقَ ${arDays(next.days)} أخرى حتى ${westernDay(next.on)}، وتزيد مكافأة الاستقالة ${round(gain)}.`);
  const share = r.years < 2 ? t("nothing yet, because it starts at two years", "لا شيء بعد، لأنها تبدأ من سنتين") : r.years <= 5 ? t("a third of it", "ثلثها") : r.years < 10 ? t("two thirds of it", "ثلثيها") : t("all of it", "كاملة");
  const rows = [[t("End of service reward", "مكافأة نهاية الخدمة"), t(`${round(r.fired)} if they end it. If you resign you get ${share}: ${round(r.quit)}.`, `${round(r.fired)} إن أنهوا العقد. وإن استقلت تستحق ${share}: ${round(r.quit)}.`), t("Labour Law, Articles 84 and 85", "نظام العمل، المادتان 84 و85")],
    [t("Leave you have earned", "إجازة كسبتها"), r.rest.over > 0.5 ? t(`You have taken ${tenth(r.rest.over)} days more than you have earned so far this year.`, `أخذت ${tenth(r.rest.over)} يوماً أكثر مما كسبته هذه السنة حتى الآن.`) : t(`${tenth(r.rest.left)} days, worth ${round(r.holiday)} if you leave. You earn ${r.rest.year} a year.`, `${tenth(r.rest.left)} يوماً، قيمتها ${round(r.holiday)} إن غادرت. تكسب ${r.rest.year} يوماً في السنة.`), t("Labour Law, Articles 109 and 111", "نظام العمل، المادتان 109 و111")]];
  if (r.overtime) rows.push([t("Overtime they owe you", "ساعات إضافية مستحقة"), t(`${round(r.overtime)}. Each hour is the hourly pay plus half the basic hourly pay, with a month taken as 30 days of 8 hours.`, `${round(r.overtime)}. لكل ساعة أجر الساعة مضافاً إليه 50% من الأساسي، والشهر 30 يوماً بثماني ساعات.`), LAW(107)]);
  for (const s of r.steps) rows.push([s.years === 2 ? t("At two years", "عند سنتين") : s.years === 5 ? t("After five years", "بعد خمس سنوات") : t("At ten years", "عند عشر سنوات"),
    t(`${westernDay(s.on)}. Resigning goes from ${round(s.before)} to ${round(s.after)} overnight${s.years === 5 ? ", and your leave rises to 30 days a year" : ""}.`, `${westernDay(s.on)}. تقفز مكافأة الاستقالة من ${round(s.before)} إلى ${round(s.after)} في يوم واحد${s.years === 5 ? "، وتصبح إجازتك 30 يوماً في السنة" : ""}.`), s.years === 5 ? t("Labour Law, Articles 85 and 109", "نظام العمل، المادتان 85 و109") : LAW(85)]);
  rows.push(open ? [t("If you gave notice today", "لو قدمت إشعارك اليوم"), t(`Your last day would be ${westernDay(r.lastDay)}, if you are paid by the month. They would have to give you 60 days.`, `يكون آخر يوم لك ${westernDay(r.lastDay)} إن كان أجرك شهرياً. أما هم فعليهم إشعارك قبل 60 يوماً.`), LAW(75)]
    : [t("If you resigned today", "لو قدمت استقالتك اليوم"), t("It counts as accepted after 30 days without a reply. They may put it off by up to 60 days, in writing and with a reason, and you can change your mind within 7 days.", "تُعد مقبولة بعد 30 يوماً دون رد. ولهم تأجيلها حتى 60 يوماً كتابةً وبسبب، ولك العدول عنها خلال 7 أيام."), t("Labour Law, Article 79 bis", "نظام العمل، المادة 79 مكرر")]);
  $("steps").replaceChildren(...rows.map(record));
}
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
draw();
