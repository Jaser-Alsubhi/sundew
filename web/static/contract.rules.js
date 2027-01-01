// What the Labour Law does not let a job contract say. Kept apart from the page so it can be tested alone.
function contractProblems(v) {
  const out = [], add = (field, en, ar, article) => out.push({ field, en, ar, article });
  if (v.hours > 48) add("hours", "The most is 48 hours a week, before overtime.", "الحد الأقصى 48 ساعة في الأسبوع قبل العمل الإضافي.", "98");
  if (v.leave !== null && v.leave < 21) add("leave", "At least 21 days a year, and 30 after five years.", "لا تقل عن 21 يوماً في السنة، و30 بعد خمس سنوات.", "109");
  if (v.trial > 180) add("trial", "A trial cannot last more than 180 days in total.", "لا تزيد فترة التجربة على 180 يوماً في المجموع.", "53");
  if (v.nation === "other" && v.term === "open") add("term", "The contract of a non-Saudi has to have an end date. One year is assumed if it has none.", "يجب أن يكون عقد غير السعودي محدد المدة، ويُعد سنة إذا خلا من بيانها.", "37");
  if (v.term === "open" && v.notice !== null && v.notice < 30) add("notice", "With monthly pay, the worker gives at least 30 days and the employer 60.", "مع الأجر الشهري لا يقل إشعار العامل عن 30 يوماً وصاحب العمل عن 60 يوماً.", "75");
  if (v.compete > 24) add("compete", "A ban on working for competitors cannot last more than two years.", "لا تزيد مدة شرط عدم المنافسة على سنتين.", "83");
  if (v.compete > 0 && !(v.area && v.work)) add("compete", "It only counts if it names the place and the kind of work.", "لا يصح الشرط إلا بتحديد المكان ونوع العمل.", "83");
  return out;
}
if (typeof module !== "undefined") module.exports = { contractProblems };
