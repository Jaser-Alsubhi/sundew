// Was the dismissal lawful? Labour Law, Articles 53, 75, 76, 77, 80, 82, 84, 88, 111, 155 and 234. No page code here, so it can be tested alone.

// Answers in: who, trial, contract, reason, notice, heard, shield. Comes back: a verdict and the reasons, by name.
function dismissal(a) {
  const why = [], owed = ["wages", "leave"];
  if (a.who === "me") return { verdict: a.pushed ? "pushed" : "left", why: [a.pushed ? "pushed" : "left"], owed: a.pushed ? [...owed, "reward", "harm"] : [...owed, "share"], days: a.pushed ? 7 : 14 };
  if (a.shield === "pregnant") why.push("pregnant");
  if (a.shield === "sick") why.push("sick");
  const shielded = why.length > 0;
  if (a.trial === "yes" && !shielded) return { verdict: "allowed", why: ["trial"], owed, days: 7 };
  if (a.reason === "ended" && a.contract === "fixed" && !shielded) return { verdict: "allowed", why: ["ended"], owed: [...owed, "reward"], days: 7 };
  if (a.reason === "serious") {
    why.push(a.heard === "no" ? "unheard" : "serious");
    if (a.heard === "no" || shielded) return { verdict: "wrong", why, owed: [...owed, "reward", ...notice(a), "harm"], days: 7 };
    return { verdict: "depends", why, owed, days: 7 };
  }
  owed.push("reward", ...notice(a));
  if (a.contract === "fixed") { why.push("early"); owed.push("harm"); return { verdict: "wrong", why, owed, days: 7 }; }
  if (a.reason === "none") { why.push("noreason"); owed.push("harm"); return { verdict: "wrong", why, owed, days: 7 }; }
  if (shielded) { owed.push("harm"); return { verdict: "wrong", why, owed, days: 7 }; }
  why.push(a.reason === "closed" ? "closed" : "reason");
  if (a.notice !== "yes") why.push("short");
  return { verdict: a.reason === "closed" ? "allowed" : "depends", why, owed, days: 7 };
}
const notice = (a) => (a.contract === "open" && a.notice !== "yes" ? ["notice"] : []);
// What can be put in riyals: the notice pay and the lowest compensation.
function amounts({ wage, years, left, contract, noticeGiven = 0 }) {
  return { notice: contract === "open" ? Math.max(60 - noticeGiven, 0) * wage / 30 : 0, harm: Math.max(contract === "fixed" ? left * wage : years * wage / 2, 2 * wage) };
}
if (typeof module !== "undefined") module.exports = { dismissal, amounts };
