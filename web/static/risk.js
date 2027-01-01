// The cases are Article 25(1) of the Implementing Regulation, and the sections are Article 25(2).
const CASES = [t("It uses sensitive data: health, genetic, biometric, religious, criminal or similar", "يستخدم بيانات حساسة: صحية أو وراثية أو حيوية أو دينية أو جنائية أو ما شابه"), t("It joins personal data from two or more sources", "يربط بيانات شخصية من مصدرين أو أكثر"), t("It uses the data of children, or others without full legal capacity, continuously and at large scale", "يستخدم بيانات أطفال أو ناقصي أهلية بشكل مستمر وواسع النطاق"),
  t("It watches people continuously", "يراقب الأشخاص بشكل مستمر"), t("It uses new technology on personal data, or decides things about people automatically", "يستخدم تقنيات جديدة على البيانات الشخصية أو يتخذ قرارات آلية بشأن الأشخاص"), t("It could seriously harm people's privacy", "قد يسبب ضرراً جسيماً لخصوصية الأشخاص")];
const PARTS = [["name", t("Project", "المشروع")], ["why", t("What is it for, and what is the legal basis?", "ما الغرض وما المسوغ النظامي؟")], ["how", t("What data, from where, and who receives it?", "ما البيانات ومن أين ومن يستلمها؟")], ["scope", t("How many people, and where?", "كم شخصاً وأين؟")], ["context", t("Who are these people to you, and who else handles the data?", "ما علاقة هؤلاء الأشخاص بكم ومن غيركم يعالج البيانات؟")],
  ["least", t("Why is every piece of it needed?", "لماذا كل جزء منها ضروري؟")]];
const RISKS = [t("Data leaks or is stolen", "تسرب البيانات أو سرقتها"), t("Someone inside looks without reason", "اطلاع موظف دون سبب"), t("A wrong or unfair decision about a person", "قرار خاطئ أو غير عادل بحق شخص"), t("Data is used for something else later", "استخدام البيانات لغرض آخر لاحقاً"), t("People do not know it is happening", "عدم علم الأشخاص بالأمر")];
const LEVEL = [t("Low", "منخفض"), t("Medium", "متوسط"), t("High", "مرتفع")];

const ticks = CASES.map((text) => { const label = make("label", "", "tick"), box = Object.assign(make("input"), { type: "checkbox" }); label.append(box, text); $("cases").append(label); box.onchange = judge; return box; });
function judge() {
  const yes = ticks.some((b) => b.checked);
  $("verdict").textContent = yes ? t("Yes, you need one before you start. Write it below.", "نعم، تحتاج إليه قبل أن تبدأ. اكتبه أدناه.") : t("Nothing ticked means it is probably not required. It is still good practice for a big project.", "إن لم ينطبق شيء فالأرجح أنه غير مطلوب، لكنه ممارسة جيدة في المشاريع الكبيرة.");
  $("verdict").classList.toggle("yes", yes);
  write();
}
for (const [id, label] of PARTS) { const name = make("label", label), box = Object.assign(make("textarea"), { id, rows: 2, dir: "auto" }); name.htmlFor = id; $("form").append(name, box); }
const rows = RISKS.map((risk, i) => {
  const set = make("fieldset"), line = make("div", "", "pair");
  set.append(make("legend", risk));
  const pick = (label) => { const l = make("label", label), s = make("select"); LEVEL.forEach((name, n) => s.append(Object.assign(make("option", name), { value: n }))); l.append(s); line.append(l); return s; };
  const harm = pick(t("How bad", "شدته")), chance = pick(t("How likely", "احتماله"));
  const fix = Object.assign(make("input"), { placeholder: t("What will you do about it?", "ماذا ستفعلون حياله؟"), dir: "auto", autocomplete: "off" });
  fix.setAttribute("aria-label", `${risk}: ${fix.placeholder}`);
  set.append(line, fix);
  $("form").append(set);
  return { risk, harm, chance, fix };
});
const score = (r) => { const n = +r.harm.value + +r.chance.value; return n >= 3 ? 2 : n >= 2 ? 1 : 0; };

function write() {
  const v = (id) => $(id).value.trim() || `[${t("to fill in", "يُكمل")}]`;
  const high = rows.filter((r) => score(r) === 2), open = high.filter((r) => !r.fix.value.trim());
  $("letter").textContent = [[t("Assessment of the impact on people's privacy", "تقييم الأثر على خصوصية الأشخاص"), `${v("name")}\n${today()}`].join("\n"),
    [t("Why it is needed", "سبب إجراء التقييم"), ...(ticks.some((b) => b.checked) ? CASES.filter((_, i) => ticks[i].checked) : [t("Not required, done as good practice.", "غير مطلوب، أُجري كممارسة جيدة.")])].join("\n"),
    ...PARTS.slice(1).map(([id, label]) => `${label.replace(/[?؟]$/, "")}\n${v(id)}`),
    [t("Risks and what we will do", "المخاطر وما سنفعله"), ...rows.map((r) => `${r.risk}: ${LEVEL[score(r)]}. ${r.fix.value.trim() || `[${t("measure", "الإجراء")}]`}`)].join("\n"),
    [t("Result", "النتيجة"), open.length ? t("High risks are still open. The project should not start until they are dealt with and this assessment is done again.", "لا تزال هناك مخاطر مرتفعة دون معالجة. ينبغي ألا يبدأ المشروع قبل معالجتها وإعادة التقييم.") : t("Each high risk has a measure. Check after launch that the measures work.", "لكل خطر مرتفع إجراء يعالجه. تحققوا بعد الإطلاق من فاعلية الإجراءات.")].join("\n")].join("\n\n");
}
$("form").addEventListener("input", write);
$("form").onsubmit = (event) => event.preventDefault();
$("copyIt").onclick = () => copyFrom($("copyIt"), $("letter").textContent);
$("word").onclick = () => save("risk-assessment.doc", "application/msword", wordPage($("letter").textContent.split("\n\n").map((p, i) => { const [head, ...rest] = p.split("\n"); return `<h${i ? 2 : 1}>${safe(head)}</h${i ? 2 : 1}>${rest.map((r) => `<p>${safe(r)}</p>`).join("")}`; }).join("")));
judge();
