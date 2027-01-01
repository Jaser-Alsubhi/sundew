const digits = (s) => s.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[,،\s]/g, "").replace("٫", ".");
const num = (id) => { const raw = digits($(id).value); return raw === "" || Number.isNaN(Number(raw)) ? null : Number(raw); };
const cash = (n) => n.toLocaleString("en-GB");
const text = (id, blank) => $(id).value.trim() || blank;

function values() {
  const v = Object.fromEntries(["trial", "wage", "housing", "transport", "hours", "leave", "notice"].map((k) => [k, num(k)]));
  return { ...v, nation: $("nation").value, term: $("term").value, compete: $("rival").checked ? num("compete") || 0 : 0, area: $("area").value.trim(), work: $("work").value.trim() };
}

// Each clause in English and Arabic, with the article it follows.
function clauses(v) {
  const first = $("start").value ? new Date(`${$("start").value}T00:00`) : null, open = v.term === "open";
  const say = (d, language) => d.toLocaleDateString(language === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  const last = first && !open ? new Date(first.getFullYear(), first.getMonth() + Number(v.term), first.getDate() - 1) : null;
  const gaps = { en: "[date]", ar: "[التاريخ]" }, years = v.term === "24";
  const extras = [[v.housing, "housing", "السكن"], [v.transport, "transport", "النقل"]].filter((e) => e[0]);
  const all = (v.wage || 0) + (v.housing || 0) + (v.transport || 0), wage = v.wage ? cash(v.wage) : null, days = Math.max(v.notice || 30, 30);
  const list = [
    ["The job", "العمل", `The worker is employed as ${text("job", "[job title]")} at ${text("place", "[place of work]")}.`, `يعمل العامل بوظيفة ${text("job", "[المسمى الوظيفي]")} في ${text("place", "[مكان العمل]")}.`, 52],
    ["Start and length", "البدء والمدة", `Work starts on ${first ? say(first, "en") : gaps.en}. ${open ? "The contract has no end date." : `The contract lasts ${years ? "two years" : "one year"} and ends on ${last ? say(last, "en") : gaps.en}.`}`, `تبدأ مباشرة العمل في ${first ? say(first, "ar") : gaps.ar}. ${open ? "والعقد غير محدد المدة." : `ومدة العقد ${years ? "سنتان" : "سنة واحدة"} وينتهي في ${last ? say(last, "ar") : gaps.ar}.`}`, open ? 52 : 55]];
  if (v.trial) list.push(["Trial period", "فترة التجربة", `The first ${v.trial} days are a trial period. Either side may end the contract during it.`, `فترة التجربة ${arDays(v.trial)} من تاريخ المباشرة، ولأي من الطرفين إنهاء العقد خلالها.`, 53]);
  list.push(
    ["Pay", "الأجر", `Basic pay is ${wage || "[amount]"} riyals a month${extras.length ? `, plus ${extras.map((e) => `${cash(e[0])} for ${e[1]}`).join(" and ")}, ${wage ? `${cash(all)} riyals in all` : "as listed"}` : ""}. It is paid every month into the worker's bank account.`, `الأجر الأساسي ${wage || "[المبلغ]"} ريال شهرياً${extras.length ? `، يضاف إليه ${extras.map((e) => `${cash(e[0])} ريال بدل ${e[2]}`).join(" و")}${wage ? `، والمجموع ${cash(all)} ريال` : ""}` : ""}. ويُدفع كل شهر في الحساب البنكي للعامل.`, 90],
    ["Working hours", "ساعات العمل", `The worker works ${v.hours || "[number]"} hours a week. In Ramadan, Muslim workers work no more than 6 hours a day or 36 a week. Overtime is paid at the hourly wage plus half of the basic wage.`, `ساعات العمل ${v.hours || "[العدد]"} ساعة في الأسبوع. ولا تزيد في رمضان على 6 ساعات يومياً أو 36 أسبوعياً للمسلمين. ويُدفع عن العمل الإضافي أجر الساعة مضافاً إليه 50% من الأجر الأساسي.`, "98, 107"],
    ["Leave", "الإجازات", `The worker has ${v.leave || "[number]"} days of paid leave a year${(v.leave || 0) < 30 ? ", and 30 days after five years of service" : ""}. Sick leave is 30 days on full pay, then 60 on three quarters, then 30 without pay, in one year.`, `للعامل إجازة سنوية بأجر مدتها ${v.leave ? arDays(v.leave) : "[العدد] يوماً"}${(v.leave || 0) < 30 ? "، وتصبح 30 يوماً بعد خمس سنوات من الخدمة" : ""}. والإجازة المرضية 30 يوماً بأجر كامل، ثم 60 يوماً بثلاثة أرباع الأجر، ثم 30 يوماً دون أجر خلال السنة الواحدة.`, "109, 117"]);
  if (v.nation === "other") list.push(["Residency and permits", "الإقامة والرخص", "The employer pays the fees of bringing the worker, the residency and work permits and their renewal, and the ticket home when the contract ends.", "يتحمل صاحب العمل رسوم استقدام العامل ورسوم الإقامة ورخصة العمل وتجديدهما، وتذكرة عودته بعد انتهاء العقد.", 40]);
  list.push(["Ending the contract", "إنهاء العقد", open ? `Either side may end the contract for a valid reason with written notice: ${days} days from the worker, ${Math.max(days, 60)} from the employer.` : "The contract ends on its last day. If one side ends it earlier without a valid reason, the other is owed compensation under the law.", open ? `لأي من الطرفين إنهاء العقد لسبب مشروع بإشعار كتابي قبل ${days} يوماً من العامل و${Math.max(days, 60)} يوماً من صاحب العمل.` : "ينتهي العقد بانتهاء مدته. وإذا أنهاه أحد الطرفين قبل ذلك لسبب غير مشروع استحق الآخر التعويض النظامي.", open ? 75 : "55, 77"],
    ["End of service", "نهاية الخدمة", "When the work ends the worker is paid the end of service reward set by law, unused leave and any remaining wages, within one week, or two weeks if the worker ended it.", "عند انتهاء العمل يُدفع للعامل مكافأة نهاية الخدمة النظامية ومقابل الإجازات المتبقية وما بقي من أجره خلال أسبوع، أو أسبوعين إذا كان العامل هو من أنهى العقد.", "84, 88, 111"]);
  if ($("secret").checked) list.push(["Confidentiality", "السرية", "The worker keeps the trade, technical and professional secrets of the work, which could harm the employer if they got out.", "يحافظ العامل على الأسرار الفنية والتجارية والمهنية للعمل التي قد يضر إفشاؤها بصاحب العمل.", 65]);
  if (v.compete) list.push(["Competitors", "عدم المنافسة", `For ${v.compete} months after the contract ends, the worker will not do ${v.work || "[kind of work]"} for a competitor in ${v.area || "[place]"}.`, `لا يمارس العامل لدى منافس عمل ${v.work || "[نوع العمل]"} في ${v.area || "[المكان]"} مدة ${counted(v.compete, "شهر واحد", "شهرين", "أشهر", "شهراً")} بعد انتهاء العقد.`, 83]);
  const more = $("more").value.trim();
  if (more) list.push(["Also agreed", "اتفاقات أخرى", more, more, ""]);
  list.push(["Law and copies", "النظام والنسخ", "The Saudi Labour Law applies to anything not covered here, and the Arabic text prevails. Two copies are signed, one for each side.", "يُطبق نظام العمل السعودي على ما لم يرد في هذا العقد، والنص العربي هو المعتمد. حُرر من نسختين لكل طرف نسخة.", "9, 51"]);
  return list;
}

function draw() {
  const v = values(), problems = contractProblems(v);
  $("noticeBox").hidden = v.term !== "open";
  $("rivalBox").hidden = !$("rival").checked;
  for (const box of document.querySelectorAll(".warn")) {
    const mine = problems.filter((p) => p.field === box.dataset.for);
    box.textContent = mine.map((p) => `${ar ? p.ar : p.en} ${t(`Article ${p.article}.`, `المادة ${p.article}.`)}`).join(" ");
  }
  $("state").textContent = problems.length ? t(`${problems.length} ${problems.length === 1 ? "term breaks" : "terms break"} the Labour Law. Fix ${problems.length === 1 ? "it" : "them"} before you sign.`, `${problems.length === 1 ? "بند مخالف" : `${problems.length} بنود مخالفة`} لنظام العمل. صحح قبل التوقيع.`) : "";
  const rows = [["Job contract", "عقد عمل", `Between ${text("boss", "[employer]")}, of ${text("bossAt", "[address]")} (the employer), and ${text("worker", "[worker]")}, ${v.nation === "saudi" ? "Saudi" : "[nationality]"}, ID number [number], of [address] (the worker).`, `بين ${text("boss", "[صاحب العمل]")}، وعنوانه ${text("bossAt", "[العنوان]")} (صاحب العمل)، و${text("worker", "[العامل]")}، الجنسية ${v.nation === "saudi" ? "سعودي" : "[الجنسية]"}، رقم الهوية [الرقم]، وعنوانه [العنوان] (العامل).`, ""],
    ...clauses(v).map(([a, b, ...rest], n) => [`${n + 1}. ${a}`, `${n + 1}. ${b}`, ...rest]),
    ["Signatures", "التوقيع", "Employer: ____________\nWorker: ____________\nDate: ____________", "صاحب العمل: ____________\nالعامل: ____________\nالتاريخ: ____________", ""]];
  $("sheet").replaceChildren(...rows.map(([en, arabic, a, b, article]) => {
    const row = make("section");
    for (const [title, body, language] of [[en, a, "en"], [arabic, b, "ar"]]) {
      const side = make("div");
      side.lang = language;
      side.dir = language === "ar" ? "rtl" : "ltr";
      side.append(make("h3", title), make("p", body));
      if (article) side.append(make("small", language === "ar" ? `نظام العمل، ${/,/.test(article) ? "المواد" : "المادة"} ${String(article).replace(/, /g, " و")}` : `Labour Law, ${/,/.test(article) ? "Articles" : "Article"} ${String(article).replace(/, (?=\d+$)/, " and ")}`));
      row.append(side);
    }
    return row;
  }));
}
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
$("print").onclick = () => print();
$("word").onclick = () => {
  const cell = (d) => `<td width="50%" dir="${d.dir}" valign="top" style="padding:6pt 9pt;${d.dir === "rtl" ? "text-align:right" : ""}"><b>${safe(d.querySelector("h3").textContent)}</b><br>${safe(d.querySelector("p").textContent).replace(/\n/g, "<br><br>")}</td>`;
  save("job-contract.doc", "application/msword", `<html><meta charset="utf-8"><body style="font-family:Arial;font-size:11pt"><table width="100%" style="border-collapse:collapse">${[...document.querySelectorAll("#sheet section")].map((s) => `<tr>${[...s.children].map(cell).join("")}</tr>`).join("")}</table></body></html>`);
};
draw();
