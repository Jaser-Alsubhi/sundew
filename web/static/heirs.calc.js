// Who inherits what, by Articles 198 to 231 of the Personal Status Law. Shares are exact fractions. No page code here.
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const fr = (n, d = 1) => { const g = gcd(Math.abs(n), d) || 1; return [n / g, d / g]; };
const plus = (a, b) => fr(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const times = (a, b) => fr(a[0] * b[0], a[1] * b[1]);
const over = (a, b) => fr(a[0] * b[1], a[1] * b[0]);
const more = (a, b) => a[0] * b[1] > b[0] * a[1];

function inherit(given) {
  const h = new Proxy(given, { get: (o, k) => Number(o[k]) || 0 }), out = {}, why = {};
  const fixed = (who, share, article) => { out[who] = share; why[who] = { article, fixed: true }; };
  const boy = h.son || h.grandson, girl = h.daughter || h.granddaughter, child = boy || girl;
  const elder = h.father || h.grandfather, siblings = h.fullBrother + h.fullSister + h.paternalBrother + h.paternalSister + h.maternal;
  if (h.husband) fixed("husband", child ? [1, 4] : [1, 2], 209);
  if (h.wife) fixed("wife", child ? [1, 8] : [1, 4], 210);
  const spouse = h.husband ? out.husband : h.wife ? out.wife : null;

  if (h.mother) {
    const onlyParents = h.father && spouse && !child && !siblings;
    fixed("mother", child || siblings >= 2 ? [1, 6] : onlyParents ? times([1, 3], plus([1, 1], [-spouse[0], spouse[1]])) : [1, 3], 213);
  }
  const grannies = h.mother ? 0 : h.maternalGrandmother + h.paternalGrandmother;
  if (grannies) for (const g of ["maternalGrandmother", "paternalGrandmother"]) if (h[g]) fixed(g, fr(h[g], 6 * grannies), 214);

  if (!h.son && h.daughter) fixed("daughter", h.daughter === 1 ? [1, 2] : [2, 3], 215);
  if (!h.son && h.granddaughter && !h.grandson) {
    if (!h.daughter) fixed("granddaughter", h.granddaughter === 1 ? [1, 2] : [2, 3], 216);
    else if (h.daughter === 1) fixed("granddaughter", [1, 6], 216);
  }
  const parent = h.father ? "father" : h.grandfather ? "grandfather" : "";
  if (parent && child) fixed(parent, [1, 6], parent === "father" ? 211 : 212);

  const open = !elder && !boy;
  if (open && !girl && h.fullSister && !h.fullBrother) fixed("fullSister", h.fullSister === 1 ? [1, 2] : [2, 3], 217);
  if (open && !girl && h.paternalSister && !h.paternalBrother && !h.fullBrother) {
    if (!h.fullSister) fixed("paternalSister", h.paternalSister === 1 ? [1, 2] : [2, 3], 218);
    else if (h.fullSister === 1) fixed("paternalSister", [1, 6], 218);
  }
  if (!elder && !child && h.maternal) fixed("maternal", h.maternal === 1 ? [1, 6] : [1, 3], 219);

  // What is left goes to the nearest group of residuaries, a man taking the share of two women.
  const sum = Object.values(out).reduce(plus, [0, 1]);
  const groups = [[h.son && { son: h.son * 2, daughter: h.daughter }, 215], [!h.son && h.grandson && { grandson: h.grandson * 2, granddaughter: h.granddaughter }, 216],
    [!boy && h.father && { father: 1 }, 211], [!boy && !h.father && h.grandfather && { grandfather: 1 }, 212], [open && h.fullBrother && { fullBrother: h.fullBrother * 2, fullSister: h.fullSister }, 217],
    [open && girl && !h.fullBrother && h.fullSister && { fullSister: h.fullSister }, 226], [open && h.paternalBrother && { paternalBrother: h.paternalBrother * 2, paternalSister: h.paternalSister }, 218],
    [open && girl && h.paternalSister && { paternalSister: h.paternalSister }, 226], ...["fullNephew", "paternalNephew", "fullUncle", "paternalUncle"].map((w) => [open && h[w] && { [w]: h[w] }, 224])];
  const taker = groups.find(([g]) => g);
  const rest = more([1, 1], sum) ? plus([1, 1], [-sum[0], sum[1]]) : [0, 1];
  let note = "";
  if (taker && rest[0]) {
    const [group, article] = taker, all = Object.values(group).reduce((a, b) => a + b, 0);
    for (const [who, n] of Object.entries(group)) if (n) { out[who] = plus(out[who] || [0, 1], times(rest, fr(n, all))); why[who] = { article: why[who] ? `${why[who].article}, ${article}` : article, rest: true }; }
  }
  if (more(sum, [1, 1])) { for (const who in out) out[who] = over(out[who], sum); note = "reduced"; }
  if (!taker && rest[0] && Object.keys(out).length) {
    const kin = Object.keys(out).filter((w) => w !== "husband" && w !== "wife");
    if (kin.length) { const base = kin.map((w) => out[w]).reduce(plus); for (const w of kin) out[w] = plus(out[w], times(rest, over(out[w], base))); note = "returned"; }
    else note = "distant";  // only a husband or wife: relatives through women may inherit the rest before it returns to them
  }
  const blocked = Object.keys(given).filter((w) => h[w] && !(out[w] && out[w][0]));
  return { shares: Object.fromEntries(Object.entries(out).filter(([, s]) => s[0])), why, note, blocked };
}

// Article 198: funeral, then debts, then a will of up to one third, then the heirs.
function estate({ money, funeral = 0, debts = 0, will = 0 }) {
  const clear = Math.max(money - funeral - debts, 0), most = clear / 3;
  return { clear, will: Math.min(will, most), cut: will > most, heirs: clear - Math.min(will, most) };
}
if (typeof module !== "undefined") module.exports = { inherit, estate };
