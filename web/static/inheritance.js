const WHO = { wife: t("Wife", "الزوجة"), husband: t("Husband", "الزوج"), son: t("Son", "ابن"), daughter: t("Daughter", "بنت"), father: t("Father", "الأب"), mother: t("Mother", "الأم"), grandson: t("Son's son", "ابن ابن"), granddaughter: t("Son's daughter", "بنت ابن"),
  grandfather: t("Father's father", "الجد لأب"), maternalGrandmother: t("Mother's mother", "الجدة أم الأم"), paternalGrandmother: t("Father's mother", "الجدة أم الأب"), fullBrother: t("Full brother", "أخ شقيق"), fullSister: t("Full sister", "أخت شقيقة"),
  paternalBrother: t("Brother, same father", "أخ لأب"), paternalSister: t("Sister, same father", "أخت لأب"), maternal: t("Brother or sister, same mother", "أخ أو أخت لأم"), fullNephew: t("Full brother's son", "ابن أخ شقيق"), paternalNephew: t("Son of a brother, same father", "ابن أخ لأب"),
  fullUncle: t("Father's full brother", "عم شقيق"), paternalUncle: t("Father's brother, same father", "عم لأب") };
const percent = (x) => `${(x * 100).toLocaleString("en-GB", { maximumFractionDigits: 2 })}%`;
let last;
function draw() {
  const man = document.querySelector("[name=sex]:checked").value === "man";
  for (const [id, on] of [["wife", man], ["husband", !man]]) { $(id).closest("label").hidden = !on; if (!on) $(id).value = 0; }
  const heirs = Object.fromEntries([...document.querySelectorAll("[data-heir]")].map((s) => [s.id, Number(s.value)]).filter(([, n]) => n));
  const any = Object.keys(heirs).length;
  $("out").hidden = !any;
  $("ask").hidden = Boolean(any);
  if (!any) return;
  const r = inherit(heirs), e = estate({ money: amount("money"), funeral: amount("funeral"), debts: amount("debts"), will: amount("will") }), rich = amount("money") > 0;
  $("say").textContent = !rich ? "" : e.clear ? t(`${sar(e.heirs)} to share`, `يُقسم ${sar(e.heirs)}`) : t("The debts take everything, so nothing is left to share.", "استغرقت الديون التركة، فلا يبقى ما يُقسم.");
  const rows = Object.entries(r.shares).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1]).map(([who, [n, d]]) => {
    const each = n / d / heirs[who], many = heirs[who] > 1, rule = r.why[who];
    return { who: many ? `${WHO[who]} × ${heirs[who]}` : WHO[who], share: n / d, part: n === d ? t("everything", "كل التركة") : `${n}/${d}`,
      money: rich && e.heirs ? many ? t(`${sar(each * e.heirs)} each`, `${sar(each * e.heirs)} لكل واحد`) : sar(each * e.heirs) : many ? t(`${percent(each)} each`, `${percent(each)} لكل واحد`) : percent(each),
      why: `${rule.fixed && rule.rest ? t("A fixed share and what is left", "فرض مع الباقي") : rule.fixed ? t("A fixed share", "فرض") : t("What is left after the fixed shares", "الباقي بعد الفروض")}${t(", Article ", "، المادة ")}${rule.article}` };
  });
  $("steps").replaceChildren(...rows.map((row) => { const li = make("li"), bar = make("i"); bar.style.width = percent(row.share); li.append(make("h3", row.who), make("b", row.part), make("p", row.money), make("p", row.why, "quiet"), bar); return li; }));
  const notes = [{ reduced: t("The fixed shares add up to more than the whole, so each one is reduced in proportion (Article 230).", "زادت الفروض على التركة، فنقص كل نصيب بنسبته، وهو العول (المادة 230)."),
    returned: t("Something was left and nobody takes the rest, so it goes back to the relatives with fixed shares, but not to the husband or wife (Article 231).", "بقي شيء ولا عاصب يأخذه، فيُرد على أصحاب الفروض عدا الزوجين (المادة 231)."),
    distant: t("The rest goes to relatives through the women of the family, such as a daughter's children. If there are none, it returns to the husband or wife (Articles 231 and 234).", "يذهب الباقي إلى ذوي الأرحام مثل أولاد البنت، فإن لم يوجدوا رُد على أحد الزوجين (المادتان 231 و234).") }[r.note],
  e.cut && rich && t("A will cannot pass one third unless the heirs agree, so it is counted at one third here.", "لا تنفذ الوصية فيما زاد على الثلث إلا بإجازة الورثة، فحُسبت هنا بالثلث.")].filter(Boolean);
  $("note").textContent = notes.join(" ");
  $("blocked").textContent = r.blocked.length ? t("Takes nothing, because someone closer comes first: ", "لا يرث لوجود من هو أولى منه: ") + r.blocked.map((w) => WHO[w]).join(t(", ", "، ")) + "." : "";
  last = { rows, notes: [...notes, $("blocked").textContent].filter(Boolean) };
}
Paper.menu($("get"), t("inheritance shares", "قسمة التركة"), () => ({ dir: ar ? "rtl" : "ltr", blocks: [{ t: "h1", x: t("Inheritance shares", "قسمة التركة") }, ...($("say").textContent ? [{ t: "p", x: $("say").textContent }] : []),
  ...last.rows.flatMap((r) => [{ t: "h2", x: `${r.who}: ${r.part}` }, { t: "p", x: r.money }, { t: "small", x: r.why }]), ...last.notes.map((x) => ({ t: "p", x })), { t: "small", x: t("Worked out from the Personal Status Law. Only the court confirms who the heirs are.", "حُسبت وفق نظام الأحوال الشخصية. المحكمة وحدها تثبت الورثة.") }] }));
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
draw();
