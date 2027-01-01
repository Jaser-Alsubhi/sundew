const sar = (n) => `${n.toLocaleString("en-GB", { maximumFractionDigits: 2 })} ${t("SAR", "ريال")}`;
const number = (id) => Number($(id).value.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[,،\s]/g, "").replace("٫", ".")) || 0;
function draw() {
  const basic = number("basic"), who = $("who").value;
  $("out").hidden = !basic;
  $("ask").hidden = Boolean(basic);
  if (!basic) return;
  const r = insurance({ basic, housing: number("housing"), other: number("other"), saudi: who !== "other", joinedNew: who === "new" });
  const rows = [[t("Whole salary", "إجمالي الراتب"), sar(r.gross), ""], [t("Part that counts for insurance", "الجزء الخاضع للتأمينات"), sar(r.base), ""],
    [t("Taken from you", "يُخصم منك"), sar(r.worker), who === "other" ? t("Nothing is taken from a worker who is not Saudi", "لا يُخصم شيء من غير السعودي") : t(`${r.pension}% pension and ${r.saned}% unemployment cover`, `${r.pension}% معاشات و${r.saned}% ساند`)],
    [t("Paid by the company on top", "تدفعه الشركة فوق راتبك"), sar(r.employer), who === "other" ? t("2% for work injuries", "2% أخطار مهنية") : t(`${r.pension}% pension, ${r.saned}% unemployment cover and 2% for work injuries`, `${r.pension}% معاشات و${r.saned}% ساند و2% أخطار مهنية`)],
    [t("What you cost the company", "تكلفتك على الشركة"), sar(r.cost), ""]];
  $("net").textContent = sar(r.net);
  $("steps").replaceChildren(...rows.map(([a, b, c]) => { const li = make("li"); li.append(make("h3", a), make("p", b)); if (c) li.append(make("p", c, "quiet")); return li; }));
}
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
