// Sick pay and the last day of a leave. Labour Law, Articles 109 to 117 and 151. No page code here, so it can be tested alone.
function sickPay(wage, days) {
  const day = wage / 30, full = Math.min(days, 30), part = Math.min(Math.max(days - 30, 0), 60), none = Math.min(Math.max(days - 90, 0), 30);
  return { full, part, none, over: Math.max(days - 120, 0), pay: day * (full + part * .75) };
}
const lastDay = (start, days) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + days - 1);
if (typeof module !== "undefined") module.exports = { sickPay, lastDay };
