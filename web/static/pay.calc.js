// Social insurance, from the rates GOSI publishes. Kept apart from the page so it can be tested alone.
// People who joined from 3 July 2024 with no earlier record pay a pension share that rises every July until 2028.
const STEPS = [["2028-07-01", 11], ["2027-07-01", 10.5], ["2026-07-01", 10], ["2025-07-01", 9.5]], TOP = 45000;
function insurance({ basic, housing = 0, other = 0, saudi = true, joinedNew = false, on }) {
  const base = Math.min(basic + housing, TOP), day = on || new Date().toISOString().slice(0, 10);
  const pension = !saudi ? 0 : joinedNew ? (STEPS.find(([from]) => day >= from) || ["", 9])[1] : 9, saned = saudi ? 0.75 : 0;
  const part = (rate) => Math.round(base * rate) / 100;
  const worker = part(pension + saned), employer = part(pension + saned + 2);
  return { base, pension, saned, worker, employer, gross: basic + housing + other, net: basic + housing + other - worker, cost: basic + housing + other + employer };
}
if (typeof module !== "undefined") module.exports = { insurance };
