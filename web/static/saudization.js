const BANDS = [t("Red", "أحمر"), t("Low Green", "أخضر منخفض"), t("Medium Green", "أخضر متوسط"), t("High Green", "أخضر مرتفع"), t("Platinum", "بلاتيني")];
const share = (n) => `${(Math.floor(n * 100) / 100).toFixed(2)}%`, IDS = ["w6", "w5", "w4", "w3", "w0"];
$("key").append(...ACTIVITIES.map(([id, en, arabic]) => { const o = make("option", t(en, arabic)); o.value = id; return o; }));
function draw() {
  const key = $("key").value, saudis = IDS.map((id) => Math.round(amount(id))), others = Math.round(amount("others")), r = key && band({ key, saudis, others });
  $("out").hidden = !r; $("ask").hidden = Boolean(r);
  if (!r) { const people = others + saudis.reduce((a, b) => a + b, 0); $("ask").textContent = people ? t("Now choose the activity. Each one has its own percentages.", "اختر النشاط الآن، فلكل نشاط نسبه.") : key ? t("Now fill in the workers.", "اكتب الآن أعداد العاملين.") : t("Choose the activity and fill in the workers.", "اختر النشاط واكتب أعداد العاملين."); return; }
  if (r.small) {
    $("sum").textContent = r.ok ? t("Nothing more is needed", "لا يلزم شيء آخر") : t("One Saudi employee is needed", "يلزم موظف سعودي واحد");
    $("until").textContent = t("With 5 workers or fewer the percentages do not apply. The rule is at least one Saudi.", "لا تُطبق النسب على من لديه 5 عاملين فأقل، والمطلوب سعودي واحد على الأقل.");
    $("steps").replaceChildren(); $("later").replaceChildren(); return;
  }
  $("sum").textContent = BANDS[r.at]; $("sum").style.color = r.at ? "" : "var(--dew-text)";
  $("until").textContent = t(`${share(r.rate)} Saudi. ${r.counted} counted out of ${r.workers} workers.`, `نسبة السعوديين ${share(r.rate)}. المحتسب ${r.counted} من ${r.workers} عاملاً.`);
  const rows = r.reach.map((x, i) => {
    const title = `${BANDS[i + 1]}: ${x.floor.toFixed(2)}%`;
    if (i < r.at) return record([title, t("Reached", "محقق"), ""]);
    const hire = x.hire === null ? t("Hiring alone does not reach it.", "لا يتحقق بالتوظيف وحده.") : t(`${x.hire} more Saudi ${x.hire === 1 ? "hire" : "hires"}`, `توظيف ${counted(x.hire, "سعودي", "سعوديين", "سعوديين", "سعودياً")} إضافة إلى الحاليين`);
    return record([title, `${hire}${x.swap ? t(`, or ${x.swap} Saudi${x.swap === 1 ? "" : "s"} in place of non-Saudis`, `، أو إحلال ${counted(x.swap, "سعودي", "سعوديين", "سعوديين", "سعودياً")} محل غير السعوديين`) : ""}.`, ""]);
  });
  $("steps").replaceChildren(...rows);
  $("later").replaceChildren(...[1, 2].map((phase) => {
    const l = band({ key, saudis, others, phase }), less = l.at < r.at, hire = l.at < 1 ? l.reach[0].hire : r.at ? l.reach[r.at - 1].hire : 0, day = westernDay(new Date(`${PHASES[phase].from}T00:00`));
    return record([t(`From ${day}: ${BANDS[l.at]}`, `من ${day}: ${BANDS[l.at]}`), `${t(`${share(l.rate)} with the same people.`, `${share(l.rate)} بالموظفين أنفسهم.`)} ${less ? t(`To stay ${BANDS[r.at]}, hire ${hire} more at that wage or raise the wages that no longer count in full.`, `للبقاء في ${BANDS[r.at]} وظّف ${counted(hire, "سعودياً", "سعوديين", "سعوديين", "سعودياً")} بذلك الأجر أو ارفع الأجور التي لم تعد تُحتسب كاملة.`) : t("No drop.", "لا تراجع.")}`, ""]);
  }));
}
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
draw();
