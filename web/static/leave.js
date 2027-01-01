const all = JSON.parse($("data").textContent), say = (x, k) => x[ar ? `${k}_ar` : k];
const long = (d) => d.toLocaleDateString(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { weekday: "long", day: "numeric", month: "long" });
let chosen = null;
function draw() {
  const x = chosen, start = new Date(`${$("start").value}T00:00`), given = start > 0;
  $("days").textContent = say(x, "days");
  $("pay").textContent = say(x, "pay");
  $("note").textContent = say(x, "note");
  $("law").textContent = t(`Labour Law, Article ${x.article}`, `نظام العمل، المادة ${x.article}`);
  $("sickBox").hidden = x.id !== "sick";
  const end = given && x.count ? lastDay(start, x.count) : null;
  $("back").textContent = end ? t(`Your last day off is ${long(end)}.`, `آخر يوم إجازة: ${long(end)}.`) : "";
  const wage = amount("wage"), off = amount("off");
  if (x.id === "sick" && wage && off) {
    const r = sickPay(wage, off), parts = [[r.full, t("at full pay", "بأجر كامل")], [r.part, t("at three quarters", "بثلاثة أرباع الأجر")], [r.none, t("without pay", "دون أجر")]].filter(([n]) => n).map(([n, how]) => `${ar ? arDays(n) : `${n} days`} ${how}`);
    $("sick").textContent = `${sar(Math.round(r.pay))}: ${parts.join(t(", ", "، "))}.${r.over ? t(` ${r.over} days are past the limit.`, ` و${arDays(r.over)} فوق الحد.`) : ""}`;
  } else $("sick").textContent = "";
  const when = given ? (end ? t(`from ${long(start)} to ${long(end)}`, `من ${long(start)} إلى ${long(end)}`) : t(`from ${long(start)}`, `ابتداءً من ${long(start)}`)) : t("from [date]", "ابتداءً من [التاريخ]");
  $("letter").textContent = ar ? `السلام عليكم،\n\nأطلب إجازة ${when}.\nالسبب: ${x.name_ar.replace(/ \(.*\)/, "")}.\nالسند: المادة ${x.article} من نظام العمل.\n\nيمكنني تقديم ما يثبت ذلك عند الطلب. شكراً لكم.\n\n[اسمك]` : `Hello,\n\nI am asking for leave ${when}.\nReason: ${x.name.replace(/ \(.*\)/, "").toLowerCase().replace(/^(my|a|hajj)/, (w) => w[0].toUpperCase() + w.slice(1))}.\nThis is under Article ${x.article} of the Labour Law.\n\nI can send the papers if you need them. Thank you.\n\n[Your name]`;
}
for (const b of document.querySelectorAll(".leaves button")) b.onclick = () => {
  document.querySelectorAll(".leaves button").forEach((o) => o.setAttribute("aria-pressed", o === b));
  chosen = all.find((x) => x.id === b.dataset.id);
  draw();
  $("out").hidden = false;
  $("out").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
};
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
$("copyIt").onclick = () => copyFrom($("copyIt"), $("letter").textContent);
