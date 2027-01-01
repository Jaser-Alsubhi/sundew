// What a job offer is worth over the years you plan to stay: pay after insurance, bonus, and the end of service reward. No page code here.
const Offers = (() => {
  const I = typeof module !== "undefined" ? require("./pay.calc.js") : { insurance }, R = typeof module !== "undefined" ? require("./reward.calc.js") : { endOfService };
  function worth(o, { years, who, on, quit = true }) {
    const grow = (n) => Math.pow(1 + (o.raise || 0) / 100, n), start = new Date(`${on}T00:00`);
    let net = 0, last = 0, first = null;
    for (let y = 0; y < Math.ceil(years); y++) {
      const part = Math.min(years - y, 1), day = `${start.getFullYear() + y}-${on.slice(5)}`;
      const pay = I.insurance({ basic: o.basic * grow(y), housing: (o.housing || 0) * grow(y), other: (o.other || 0) * grow(y), saudi: who !== "other", joinedNew: who === "new", on: day });
      first = first || pay;
      net += pay.net * 12 * part;
      last = pay.gross;
    }
    let bonus = 0;
    for (let y = 0; y < Math.ceil(years); y++) bonus += (o.bonus || 0) * o.basic * grow(y) * Math.min(years - y, 1);
    const end = new Date(start.getFullYear() + Math.floor(years), start.getMonth() + Math.round(years % 1 * 12), start.getDate() - 1);
    const reward = R.endOfService({ wage: last, from: start, to: end, how: quit ? "resigned" : "employer" }).reward;
    // Days really worked: weeks times days a week, less leave. Public holidays are the same in both.
    const days = Math.max(52 * (o.week || 5) - (o.leave || 21), 1), hours = days * (o.hours || 8);
    return { month: first.net, gross: first.gross, net, bonus, reward, total: net + bonus + reward, hour: (first.net * 12 + (o.bonus || 0) * o.basic) / hours, off: 365 - days };
  }
  return { worth };
})();
if (typeof module !== "undefined") module.exports = Offers;
