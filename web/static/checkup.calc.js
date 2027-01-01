// The score behind the company health check. Each duty weighs 1 to 3. A "yes" earns all of it, "not sure" earns none of it. No page code here.
const Checkup = (() => {
  const applies = (item, has) => !item.need || Boolean(has[item.need]);
  function result(items, has, answers) {
    const mine = items.filter((i) => applies(i, has)), told = mine.filter((i) => answers[i.id]);
    const all = told.reduce((n, i) => n + i.weight, 0), good = told.reduce((n, i) => n + (answers[i.id] === "yes" ? i.weight : 0), 0);
    const fix = told.filter((i) => answers[i.id] !== "yes").sort((a, b) => b.weight - a.weight || (answers[a.id] === "no" ? 0 : 1) - (answers[b.id] === "no" ? 0 : 1));
    return { asked: mine.length, told: told.length, score: all ? Math.round(good / all * 100) : null, fix };
  }
  return { applies, result };
})();
if (typeof module !== "undefined") module.exports = Checkup;
