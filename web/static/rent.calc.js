// Rent, by the provisions approved under Royal Decree M/73 in September 2025. Days are plain dates. No page code here.
const FREEZE = ["2025-09-25", "2030-09-25"];
const day = (s) => new Date(`${s}T12:00:00Z`), iso = (d) => d.toISOString().slice(0, 10);
function rent({ riyadh, unit, now = 0, asked = 0, ends = "", today, reason = "" }) {
  const live = today >= FREEZE[0] && today < FREEZE[1], out = { raise: "", renew: "", last: "", left: null, fine: 0, over: 0 };
  if (asked > now && now > 0 || unit === "never") {
    if (!riyadh) out.raise = "agree";
    else if (!live) out.raise = "ended";
    else if (unit === "never") out.raise = "free";
    else { out.raise = "no"; out.over = asked - now; out.fine = now; }  // the fine can reach twelve months of rent
  }
  if (ends) {
    const last = day(ends);
    last.setUTCDate(last.getUTCDate() - 60);
    out.last = iso(last);
    out.left = Math.round((last - day(today)) / 86400000);
  }
  if (reason) out.renew = riyadh && live ? ({ unpaid: "may", unsafe: "may", family: "home" }[reason] || "no") : "notice";
  return out;
}
if (typeof module !== "undefined") module.exports = { rent };
