// Domestic work: the award, unused leave and what a wrongful ending costs. Same figures in the 2023 rules and in the new ones of 2026.
const whole = (from, to) => { let y = to.getFullYear() - from.getFullYear(); if (to < new Date(from.getFullYear() + y, from.getMonth(), from.getDate())) y--; return Math.max(y, 0); };
const shift = (day, n) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + n);

// by: who ended it, "employer" or "worker" or "both". fair: there was a lawful reason.
function owed({ wage, start, end, by, fair = true, leave = 0 }) {
  const years = whole(start, end), trial = Math.round((end - start) / 86400000) < 90;
  const award = wage * Math.floor(years / 4), rest = Math.round((wage * leave * 100) / 30) / 100, harm = !fair && !trial && by !== "both" ? wage * 2 : 0;
  return { years, trial, award, rest, harm, payer: by === "worker" ? "worker" : "employer", total: award + rest + (by === "employer" ? harm : 0), due: shift(end, by === "worker" ? 14 : 7) };
}
if (typeof module !== "undefined") module.exports = { owed };
