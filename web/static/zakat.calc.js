// Zakat for one person, by the simplified guide of the Zakat, Tax and Customs Authority. No page code here.
const GOLD_LEAST = 85, SILVER_LEAST = 595;  // grams of pure metal
function zakat({ goldPrice = 0, silverPrice = 0, cash = 0, rent = 0, goods = 0, shares = 0, property = 0, gold = 0, karat = 24, silver = 0 }) {
  const limits = [goldPrice * GOLD_LEAST, silverPrice * SILVER_LEAST].filter(Boolean), least = limits.length ? Math.min(...limits) : 0;
  const pure = gold * karat / 24, wealth = cash + rent + goods + shares + property;
  const parts = { wealth: { value: wealth, due: least > 0 && wealth >= least }, gold: { value: pure * goldPrice, pure, due: pure >= GOLD_LEAST }, silver: { value: silver * silverPrice, due: silver >= SILVER_LEAST } };
  for (const part of Object.values(parts)) part.pay = part.due ? part.value / 40 : 0;
  return { least, parts, total: parts.wealth.pay + parts.gold.pay + parts.silver.pay };
}
if (typeof module !== "undefined") module.exports = { zakat };
