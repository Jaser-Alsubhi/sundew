// What an airline owes, by GACA's Passenger Rights Protection Regulations. Amounts are in SDR, the unit the rules use. No page code here.
const NEAR = 5.1;  // riyals for one SDR, roughly. The page says so.
function flight({ what, hours = 0, notice = "day", price = 0, days = 0, outside = false }) {
  const out = { refund: 0, sdr: 0, share: 0, care: [], notes: [], articles: [] };
  const care = (h) => { if (h >= 1) out.care.push("drinks"); if (h > 3) out.care.push("meal"); if (h > 6) out.care.push("hotel"); if (out.care.length) out.articles.push(17); };
  if (what === "late") {
    out.articles.push(10);
    care(hours);
    if (!outside) out.sdr = hours > 6 ? 150 : hours >= 3 ? 50 : 0;
    if (hours > 2) out.notes.push("leave");
    if (hours > 5) out.notes.push("cancelled");
  } else if (what === "cancelled" || what === "early") {
    out.articles.push(what === "early" ? 9 : 12);
    out.refund = price;
    if (!outside) out.share = price * { long: .5, weeks: .75, day: 1.5, none: 0 }[notice];
    care(hours);
  } else if (what === "refused") {
    out.articles.push(13);
    out.refund = price;
    out.share = price * 2;
    care(hours);
    out.notes.push("other");
  } else if (what === "lower") {
    out.articles.push(14);
    out.notes.push("lower");
    out.share = price * .5;  // price is the difference between the two seats here
    out.refund = price;
  } else {
    out.articles.push(15);
    out.sdr = what === "bagLate" ? days < 1 ? 0 : Math.min(148 + 60 * (Math.ceil(days) - 1), 1288) : 1288;
    if (what === "bagLate" && days > 21) { out.sdr = 1288; out.notes.push("lost"); }
    if (what === "bagBroken") out.notes.push("upto");
  }
  if (outside && ["late", "cancelled", "early"].includes(what)) { out.notes.push("outside"); out.articles.push(20); }
  return { ...out, total: out.refund + out.share + out.sdr * NEAR };
}
if (typeof module !== "undefined") module.exports = { flight, NEAR };
