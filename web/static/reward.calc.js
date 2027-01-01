// End of service, from Articles 77, 84, 85, 87, 88 and 111 of the Labour Law. No page code here, so it can be tested alone.
const DAY = 86400000;

// Whole years by the calendar, then the days left over as a part of a year.
function serviceYears(from, to) {
  let years = to.getFullYear() - from.getFullYear();
  const at = (n) => new Date(from.getFullYear() + n, from.getMonth(), from.getDate());
  if (at(years) > to) years -= 1;
  const last = at(years), next = at(years + 1);
  return years + (to - last) / (next - last);
}

// how: "employer", "expired", "resigned", "forced", "wife", "misconduct". Returns money and the steps behind it.
function endOfService({ wage, from, to, how, leave = 0, unfair = false, left = 0, open = true }) {
  const years = serviceYears(from, new Date(to.getTime() + DAY)), first = Math.min(years, 5), later = Math.max(years - 5, 0);
  const full = first * wage / 2 + later * wage;
  let share = 1;
  if (how === "misconduct") share = 0;
  if (how === "resigned") share = years < 2 ? 0 : years <= 5 ? 1 / 3 : years < 10 ? 2 / 3 : 1;
  const reward = full * share, holiday = Math.max(leave, 0) * wage / 30;
  const harm = unfair && how === "employer" ? Math.max(open ? years * wage / 2 : left * wage, 2 * wage) : 0;
  return { years, first, later, full, share, reward, holiday, harm, total: reward + holiday + harm, payWithin: how === "resigned" ? 14 : 7 };
}
if (typeof module !== "undefined") module.exports = { serviceYears, endOfService };
