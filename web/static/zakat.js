let last;
function draw() {
  const given = Object.fromEntries(["goldPrice", "silverPrice", "cash", "rent", "goods", "shares", "property", "gold", "karat", "silver"].map((id) => [id, amount(id)]));
  const r = zakat(given), owned = r.parts.wealth.value + given.gold + given.silver > 0;
  const lacks = owned && ((given.gold && !given.goldPrice) ? t("Type today's gold price.", "اكتب سعر الذهب اليوم.") : (given.silver && !given.silverPrice) ? t("Type today's silver price.", "اكتب سعر الفضة اليوم.") : !r.least && t("Type today's silver price, so we know the smallest amount zakat applies to.", "اكتب سعر الفضة اليوم لنعرف النصاب."));
  const ready = owned && !lacks;
  $("out").hidden = !ready;
  $("ask").hidden = ready;
  $("ask").textContent = lacks || t("Type the price of silver and what you own to see the result.", "اكتب سعر الفضة وما تملكه لترى النتيجة.");
  if (!ready) return;
  const list = [["wealth", t("Money, shares and goods", "النقد والأسهم والبضائع"), t(`The smallest amount that counts is ${sar(r.least)}${given.silverPrice ? "" : ", from gold alone. With the silver price it is usually lower"}.`, `النصاب ${sar(r.least)}${given.silverPrice ? "" : " من الذهب وحده، ويكون عادة أقل بسعر الفضة"}.`)],
    ["gold", t("Gold", "الذهب"), t(`${r.parts.gold.pure.toFixed(1)} g of pure gold. The smallest amount is 85 g.`, `${r.parts.gold.pure.toFixed(1)} جراماً من الذهب الخالص، والنصاب 85 جراماً.`)], ["silver", t("Silver", "الفضة"), t("The smallest amount is 595 g.", "النصاب 595 جراماً.")]]
    .filter(([id]) => r.parts[id].value).map(([id, name, note]) => ({ name, note, sum: r.parts[id].due ? `${sar(r.parts[id].value)} ÷ 40 = ${sar(r.parts[id].pay)}` : t(`${sar(r.parts[id].value)}. Nothing is due.`, `${sar(r.parts[id].value)}. لا زكاة فيه.`) }));
  $("total").textContent = sar(r.total);
  $("say").textContent = r.total ? t("That is 2.5% of what counts.", "وهو ربع العشر مما تجب فيه الزكاة.") : t("You are under the smallest amount, so nothing is due.", "لم يبلغ مالك النصاب، فلا زكاة عليك.");
  $("steps").replaceChildren(...list.map((x) => { const li = make("li"), sum = make("p"); sum.append(make("bdi", x.sum)); li.append(make("h3", x.name), sum, make("p", x.note, "quiet")); return li; }));
  last = { total: sar(r.total), list };
}
Paper.menu($("get"), t("zakat", "الزكاة"), () => ({ dir: ar ? "rtl" : "ltr", blocks: [{ t: "h1", x: t(`Zakat due: ${last.total}`, `الزكاة المستحقة: ${last.total}`) }, { t: "p", x: today() }, ...last.list.flatMap((x) => [{ t: "h2", x: x.name }, { t: "p", x: x.sum }, { t: "small", x: x.note }])] }));
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
draw();
