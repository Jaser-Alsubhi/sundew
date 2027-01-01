// Is a claim still in time, and what does going to court cost? Each kind of claim has its own limit, counted in Hijri years. No page code here.
const Sue = (() => {
  const H = typeof module !== "undefined" ? require("./hijri.js") : Hijri;
  // years, months or days after the date; court: who hears it, which sets the fee
  const KINDS = { work: { years: 1, court: "labour" }, person: { years: 10, court: "general" }, company: { years: 5, court: "commercial" }, rent: { years: 5, court: "general" }, fees: { years: 5, court: "general" },
    bill: { years: 1, court: "general" }, harm: { years: 3, court: "general" }, broken: { days: 180, court: "general" }, cheque: { months: 7, court: "enforce" }, note: { years: 3, court: "enforce" }, state: { days: 60, court: "admin" } };
  function ends(kind, n) {
    const k = KINDS[kind];
    if (k.days) return n + k.days;
    const [y, m, d] = H.of(n), months = m - 1 + (k.months || 0), year = y + (k.years || 0) + Math.floor(months / 12), month = months % 12 + 1;
    return H.back(year, month, d) ?? H.back(year, month, d - 1);
  }
  const RATES = [[1e6, 2], [5e5, 3], [1e5, 4], [0, 5]];
  const FLAT = { general: 3000, commercial: 5000 };
  function fee(court, money) {
    if (court === "labour" || court === "admin") return 0;
    if (court === "enforce") return money ? Math.floor(Math.min(Math.max(money * 0.02, 500), 10000)) : 500;
    if (!money) return FLAT[court];
    return Math.floor(Math.min(money * RATES.find(([from]) => money >= from)[1] / 100, 1e6));
  }
  function claim({ kind, on, now, money = 0 }) {
    const last = ends(kind, on), court = KINDS[kind].court, cost = fee(court, money);
    return { last, left: last - now, court, fee: cost, settled: Math.floor(cost / 4), enforce: court === "enforce" || court === "admin" ? 0 : fee("enforce", money) };
  }
  return { claim, fee, ends, KINDS };
})();
if (typeof module !== "undefined") module.exports = Sue;
