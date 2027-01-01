// A fault in something bought, or a repair done badly. Civil Transactions Law, Articles 338 to 344, 465 and 466.
const days = (from, to) => Math.round((to - from) / 86400000);

// Comes back: where you stand (yes, no, maybe), the reasons that decide it, and the last day to sue when there is one.
function faulty({ what, day, today, known = false, hidden = false, asis = false, told = false }) {
  if (what === "repair") return { answer: "yes", why: ["repair"], last: null };
  const last = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 180), why = [];
  if (known && !hidden) return { answer: "no", why: ["known"], last: null };
  if (asis && !hidden) return { answer: "no", why: ["asis"], last: null };
  if (days(day, today) > 180 && !hidden) return { answer: "no", why: ["late"], last };
  why.push("fault");
  if (hidden) why.push("hid");
  if (!told) why.push("tell");
  return { answer: "yes", why, last: hidden ? null : last };
}
if (typeof module !== "undefined") module.exports = { faulty };
