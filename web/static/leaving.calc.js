// Leaving a job, day by day. Labour Law, Articles 2, 75, 79 bis, 84 and 88. No page code here, so it can be tested alone.
const later = (day, n) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + n);

// An open contract ends with 30 days of written notice. A fixed one ends by resignation: accepted, or 30 days of silence, or a delay of up to 60 days.
function leaving({ kind, day }) {
  if (kind === "open") return { steps: [["hand", day], ["last", later(day, 30)], ["paid", later(day, 44)]], earliest: later(day, 30), latest: later(day, 30) };
  return { steps: [["hand", day], ["change", later(day, 7)], ["silent", later(day, 30)], ["delayed", later(day, 90)], ["paid", later(day, 44)]].sort((a, b) => a[1] - b[1]), earliest: later(day, 30), latest: later(day, 90) };
}
if (typeof module !== "undefined") module.exports = { leaving };
