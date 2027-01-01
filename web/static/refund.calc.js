// Giving back something bought online. E-commerce Law, Articles 13 and 14. No page code here, so it can be tested alone.
const plus = (day, n) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + n);

// state: "here" it arrived, "late" it has not. Comes back: yes, no or ask, why, and the last day when there is one.
function refund({ state, day, today, used = false, faulty = false, kind = "goods", promised = false }) {
  if (state === "late") {
    const from = plus(day, 15), ready = today > from;
    return { answer: ready ? "yes" : "wait", why: promised ? "promised" : "late", last: from };
  }
  const last = plus(day, 7), closed = ["print", "stay"].includes(kind) || (["made", "disc", "app"].includes(kind) && !faulty);
  if (faulty) return { answer: "yes", why: "faulty", last: null };
  if (closed) return { answer: "no", why: kind, last: null };
  if (used) return { answer: "no", why: "used", last: null };
  return today > last ? { answer: "no", why: "passed", last } : { answer: "yes", why: "seven", last };
}
if (typeof module !== "undefined") module.exports = { refund };
