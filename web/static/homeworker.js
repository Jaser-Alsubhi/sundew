function draw() {
  const wage = amount("wage"), start = new Date(`${$("start").value}T00:00`), end = new Date(`${$("end").value}T00:00`), ok = wage > 0 && end > start, by = $("by").value;
  $("out").hidden = !ok; $("ask").hidden = ok;
  $("unfair").parentElement.hidden = by === "both";
  if (!ok) return;
  const r = owed({ wage, start, end, by, fair: !$("unfair").checked, leave: Math.min(amount("leave"), 365) }), rows = [];
  $("sum").textContent = sar(Math.round(r.total));
  $("until").textContent = t(`Due to the worker by ${westernDay(r.due)}, on top of any unpaid wage.`, `تُدفع للعامل قبل نهاية ${westernDay(r.due)}، إضافة إلى أي أجر متأخر.`);
  rows.push([t(`End of service award: ${sar(Math.round(r.award))}`, `مكافأة نهاية الخدمة: ${sar(Math.round(r.award))}`), r.years < 4 ? t(`It starts at four full years in a row. This was ${r.years}.`, `تُستحق عند إكمال أربع سنوات متتالية، والمدة هنا ${r.years}.`) : t(`One month of pay for each four full years. ${r.years} full years.`, `أجر شهر عن كل أربع سنوات كاملة. المدة ${counted(r.years, "سنة", "سنتان", "سنوات", "سنة")}.`), ""]);
  if (r.rest) rows.push([t(`Unused leave: ${sar(Math.round(r.rest))}`, `بدل الإجازة: ${sar(Math.round(r.rest))}`), t("A day is the monthly wage divided by 30.", "أجر اليوم هو الأجر الشهري مقسوماً على 30."), ""]);
  if (r.trial) rows.push([t("Still in the first 90 days", "ضمن أول 90 يوماً"), t("If a trial was written in the contract, either side may end it and no compensation is due.", "إذا نص العقد على فترة تجربة فلأي طرف إنهاؤه دون تعويض."), ""]);
  if (r.harm) rows.push([by === "employer" ? t(`Compensation: ${sar(Math.round(r.harm))}`, `التعويض: ${sar(Math.round(r.harm))}`) : t(`The worker may owe ${sar(Math.round(r.harm))}`, `قد يلزم العامل ${sar(Math.round(r.harm))}`), t("Two months of pay for ending it without a lawful reason, unless the contract names another sum. The new rules call it the most that can be due.", "أجر شهرين عن الإنهاء دون سبب مشروع ما لم يحدد العقد مبلغاً آخر. وتجعله اللائحة الجديدة حداً أقصى."), ""]);
  $("steps").replaceChildren(...rows.map(record));
}
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
draw();
