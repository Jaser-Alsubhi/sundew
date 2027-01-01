// The 72 hour clock and both notices that Article 24 asks for.
const ar = document.documentElement.lang === "ar";
const $ = (id) => document.getElementById(id);
const local = (day) => new Date(day - day.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
$("knew").value = local(new Date());
$("knew").max = local(new Date());

function when(day, arabic) {
  return day.toLocaleString(arabic ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

const knew = () => new Date($("knew").value || Date.now());

function tick() {
  const end = new Date(knew().getTime() + 72 * 3600000);
  const left = end - Date.now(), all = Math.floor(Math.abs(left) / 1000);
  const clock = [Math.floor(all / 3600), Math.floor(all / 60) % 60, all % 60].map((n) => String(n).padStart(2, "0")).join(":");
  $("clock").textContent = left > 0 ? clock : (ar ? `متأخر ${clock}` : `${clock} late`);
  $("clock").classList.toggle("late", left <= 0);
  $("until").textContent = left > 0 ? `${ar ? "أبلغ سدايا قبل" : "Tell SDAIA before"} ${when(end, ar)}` : (ar ? "مضت المدة. أبلغ الآن واذكر سبب التأخير." : "The time has passed. Report now and explain the delay.");
}

function write() {
  const arabic = $("tongue").value === "ar";
  const v = (id, en, other) => $(id).value.trim() || `[${arabic ? other : en}]`;
  const [company, happened, kinds, people, risks, done, next, advice, contact] = [v("company", "company name", "اسم الشركة"), v("happened", "what happened, with the date and time", "ما حدث مع التاريخ والوقت"), v("kinds", "kinds of data", "أنواع البيانات"), v("people", "number of people", "عدد الأشخاص"),
    v("risks", "possible harm", "الضرر المحتمل"), v("done", "steps taken", "الإجراءات المتخذة"), v("next", "future measures", "الإجراءات المستقبلية"), v("advice", "what to do, for example: change your password", "ما ينبغي فعله، مثل: غيّر كلمة المرور"), v("contact", "name, email and phone", "الاسم والبريد والهاتف")];
  const late = Date.now() > knew().getTime() + 72 * 3600000;
  $("authority").textContent = (arabic ? [`إشعار بحادثة تسرب بيانات شخصية`, `من: ${company}`, `ما حدث: ${happened}.`, `وقت علمنا بالحادثة: ${when(knew(), true)}.`, `البيانات المتأثرة: ${kinds}. عدد المتأثرين: ${people}.`, `المخاطر: ${risks}.`, `ما اتخذناه للحد منها: ${done}.`, `ما سنتخذه لمنع تكرارها: ${next}.`, "إبلاغ المتأثرين: [نعم، بتاريخ / ليس بعد، والسبب].", `للتواصل بشأن الحادثة: ${contact}.`, ...(late ? ["سبب التأخر عن 72 ساعة: [اذكر السبب]."] : [])]
    : ["Notice of a personal data breach", `From: ${company}`, `What happened: ${happened}.`, `When we became aware of it: ${when(knew(), false)}.`, `Data affected: ${kinds}. People affected: ${people}.`, `Risks: ${risks}.`, `What we have done to limit them: ${done}.`, `What we will do so it does not happen again: ${next}.`, "People affected have been told: [yes, on date / not yet, because].", `Contact for this incident: ${contact}.`, ...(late ? ["Reason for reporting after 72 hours: [reason]."] : [])]).join("\n\n");
  $("affected").textContent = (arabic ? ["إشعار مهم بشأن بياناتك", `نكتب إليك لأن حادثة في ${company} أثرت في بياناتك الشخصية.`, `ما حدث: ${happened}.`, `البيانات المعنية: ${kinds}.`, `ما قد يترتب على ذلك: ${risks}.`, `ما فعلناه: ${done}.`, `ما ننصحك به: ${advice}.`, `للاستفسار: ${contact}.`]
    : ["Important: your data", `We are writing because an incident at ${company} affected your personal data.`, `What happened: ${happened}.`, `The data involved: ${kinds}.`, `What could follow: ${risks}.`, `What we have done: ${done}.`, `What we suggest you do: ${advice}.`, `Questions: ${contact}.`]).join("\n\n");
  for (const id of ["authority", "affected"]) { $(id).dir = arabic ? "rtl" : "ltr"; $(id).lang = arabic ? "ar" : "en"; }
}

$("letterForm").addEventListener("input", () => { write(); tick(); });
$("letterForm").addEventListener("submit", (event) => event.preventDefault());
for (const button of document.querySelectorAll("[data-copy]")) {
  const label = button.textContent;
  button.onclick = async () => {
    await navigator.clipboard.writeText($(button.dataset.copy).textContent);
    button.textContent = ar ? "تم النسخ" : "Copied";
    setTimeout(() => { button.textContent = label; }, 1600);
  };
}
write();
tick();
setInterval(tick, 1000);
