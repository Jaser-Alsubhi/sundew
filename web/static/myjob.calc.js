// What a job has already earned you, and when that jumps. It rests on the end of service rules in reward.calc.js.
const MyJob = (() => {
  const R = typeof module !== "undefined" ? require("./reward.calc.js") : { serviceYears, endOfService };
  const DAYS = 86400000, plus = (d, years) => new Date(d.getFullYear() + years, d.getMonth(), d.getDate());
  const reward = (wage, from, to, how) => (to > from ? R.endOfService({ wage, from, to, how }).reward : 0);
  // Leave builds up from each work anniversary: 21 days a year, and 30 once five years are complete.
  function leave(from, now, taken, agreed = 0) {
    const years = Math.floor(R.serviceYears(from, now)), start = plus(from, years), next = plus(from, years + 1);
    const year = Math.max(years >= 5 ? 30 : 21, agreed), earned = year * (now - start) / (next - start);
    return { year, earned, left: Math.max(earned - taken, 0), over: Math.max(taken - earned, 0) };
  }
  function job({ wage, basic = 0, from, now, taken = 0, agreed = 0, extra = 0, open = true }) {
    const rest = leave(from, now, taken, agreed), holiday = rest.left * wage / 30, hour = wage / 240, overtime = extra * (hour + (basic || wage) / 240 / 2);
    const fired = reward(wage, from, now, "employer"), quit = reward(wage, from, now, "resigned");
    // The last day before each step and the first day of it, for someone who resigns.
    const steps = [[2, 0], [5, 1], [10, 0]].map(([years, late]) => {
      const on = new Date(plus(from, years).getTime() - DAYS + late * DAYS), before = reward(wage, from, new Date(on.getTime() - DAYS), "resigned"), after = reward(wage, from, on, "resigned");
      return { years, on, before, after, days: Math.ceil((on - now) / DAYS) };
    }).filter((s) => s.days > 0);
    return { years: R.serviceYears(from, now), rest, holiday, overtime, fired, quit, ifFired: fired + holiday + overtime, ifQuit: quit + holiday + overtime, steps,
      lastDay: open ? new Date(now.getTime() + 30 * DAYS) : null, perSecond: (reward(wage, from, new Date(now.getTime() + DAYS), "employer") - fired + rest.year / 365 * wage / 30) / 86400 };
  }
  return { leave, job };
})();
if (typeof module !== "undefined") module.exports = MyJob;
