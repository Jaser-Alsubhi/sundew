const CIVIL = { en: "Civil Transactions Law", ar: "نظام المعاملات المدنية" }, COPY = { en: "Copyright Law", ar: "نظام حقوق المؤلف" };
const text = (id, blank) => $(id).value.trim() || blank, cash = (n) => n.toLocaleString("en-GB");
const kind = () => document.querySelector("[name=kind]:checked").value;
const gap = { en: "[date]", ar: "[التاريخ]" };
const day = (id, tongue) => ($(id).value ? new Date(`${$(id).value}T00:00`).toLocaleDateString(tongue === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" }) : gap[tongue]);

// [title, title, English, Arabic, law, articles]
function freelance() {
  const price = amount("price"), before = Math.min(amount("before"), 100), first = Math.round(price * before / 100), fine = amount("fine"), rounds = Math.round(amount("rounds")), sum = price ? cash(price) : null, client = $("owner").value === "client";
  const list = [["The work", "العمل", `The freelancer will do this for the client: ${text("job", "[describe the work]")}`, `ينفذ المستقل للعميل ما يلي: ${text("job", "[وصف العمل]")}`, CIVIL, "461"],
    ["Independence", "الاستقلال", "The freelancer works independently, with their own tools, and is not an employee of the client. They do the work themselves and pass it to someone else only with the client's written consent.", "يعمل المستقل باستقلال وبأدواته، وليس موظفاً لدى العميل. وينفذ العمل بنفسه ولا يسنده إلى غيره إلا بموافقة العميل كتابةً.", CIVIL, "461, 464, 473"],
    ["Time", "المدة", `Work starts on ${day("start", "en")} and is delivered by ${day("end", "en")}. Days the client takes to send what is needed, or to answer, are added.`, `يبدأ العمل في ${day("start", "ar")} ويُسلَّم في موعد أقصاه ${day("end", "ar")}. وتُضاف إليه الأيام التي يتأخر فيها العميل عن تقديم المطلوب أو الرد.`, CIVIL, "465"],
    ["Price and payment", "السعر والدفع", `The price is ${sum || "[amount]"} riyals for everything described above. ${before ? `${price ? cash(first) : `${before}%`}${price ? " riyals are" : " is"} paid before work starts` : "Nothing is paid in advance"}${before < 100 ? `, and ${before ? "the rest" : "the whole price is paid"} within seven days of delivery` : ""}.`, `السعر ${sum || "[المبلغ]"} ريال عن كل ما ورد أعلاه. ${before ? `ويُدفع منه ${price ? `${cash(first)} ريال` : `${before}%`} قبل بدء العمل` : "ولا يُدفع شيء مقدماً"}${before < 100 ? `، ${before ? "والباقي" : "ويُدفع السعر كاملاً"} خلال سبعة أيام من التسليم` : ""}.`, CIVIL, "471"],
    ["Changes", "التعديلات", `The price includes ${rounds ? `${rounds} ${rounds === 1 ? "round" : "rounds"} of changes` : "no changes"}. Anything beyond that, or new work, is agreed in writing with its price and time before it starts.`, `يشمل السعر ${rounds ? counted(rounds, "جولة تعديل واحدة", "جولتي تعديل", "جولات تعديل", "جولة تعديل") : "العمل دون تعديلات"}. وما زاد عليها أو كان عملاً جديداً يُتفق عليه كتابةً مع سعره ومدته قبل البدء به.`, CIVIL, "471"],
    ["Delivery and faults", "التسليم والعيوب", "The client checks the work within seven days of delivery. If it does not match this contract, the client says so in writing and the freelancer fixes it in a reasonable time at no extra cost.", "يفحص العميل العمل خلال سبعة أيام من التسليم. فإن لم يطابق هذا العقد أبلغ المستقل كتابةً، وعلى المستقل تصحيحه في مدة معقولة دون مقابل.", CIVIL, "466, 468"],
    ["Who owns it", "ملكية العمل", client ? "Once the full price is paid, all financial rights in the work pass to the client, in every form and place, for as long as the law protects them. The freelancer stays named as its author." : "The freelancer keeps the rights in the work. Once the full price is paid, the client may use it in their own business without a time limit, but may not sell it or pass it on.", client ? "عند دفع السعر كاملاً تنتقل إلى العميل جميع الحقوق المالية في العمل بكل صوره وأماكنه طوال مدة حمايته النظامية. ويبقى للمستقل حق نسبة العمل إليه." : "تبقى الحقوق في العمل للمستقل. وعند دفع السعر كاملاً يحق للعميل استخدامه في أعماله دون حد زمني، ولا يبيعه ولا يتنازل عنه لغيره.", COPY, client ? "7, 10, 18" : "9, 18"]];
  if (fine) list.push(["Late delivery", "التأخير", `For each day the freelancer is late without a good reason, ${cash(fine)} riyals are taken off the price, up to 10% of it.`, `يُخصم ${cash(fine)} ريال من السعر عن كل يوم تأخير دون عذر، وبحد أعلى 10% من السعر.`, CIVIL, "178, 179"]);
  if ($("quiet").checked) list.push(["Secrecy", "السرية", "The freelancer keeps the client's information that is not public to themselves, during the work and for two years after.", "يحافظ المستقل على معلومات العميل غير المعلنة أثناء العمل ولمدة سنتين بعده.", CIVIL, "94"]);
  list.push(["Stopping early", "الإنهاء المبكر", "Either side may end this contract for an unexpected reason that gets in the way of it, and pays the other for the harm this causes. Work already done is paid for.", "لكل طرف إنهاء العقد لعذر طارئ يتعلق بتنفيذه، ويعوض الآخر عما يلحقه من ضرر. ويُدفع مقابل ما أُنجز من العمل.", CIVIL, "476, 477"]);
  return list;
}
function secrecy() {
  const both = $("way").value === "both", years = Math.round(amount("years")), harm = amount("harm"), y = counted(years || 0, "سنة واحدة", "سنتين", "سنوات", "سنة");
  const holder = both ? ["The side that receives it", "الطرف المتلقي"] : ["The second side", "الطرف الثاني"];
  const list = [["Why", "الغرض", `${both ? "The two sides share information with each other" : "The first side shares information with the second"} for this purpose only: ${text("why", "[purpose]")}.`, `${both ? "يتبادل الطرفان المعلومات" : "يكشف الطرف الأول للطرف الثاني معلومات"} لهذا الغرض وحده: ${text("why", "[الغرض]")}.`, CIVIL, "94"],
    ["What is secret", "المعلومات السرية", "Everything shared for this purpose that is marked secret or is clearly so, such as prices, customers, plans, code, designs and accounts, whether written, spoken or seen.", "كل ما يُكشف لهذا الغرض ووُصف بأنه سري أو كان ذلك واضحاً من طبيعته، مثل الأسعار والعملاء والخطط والشيفرات والتصاميم والحسابات، مكتوباً كان أو شفهياً أو مرئياً.", null, ""],
    ["What is not", "ما لا يشمله", "Information that is already public, that the other side already had, that it worked out by itself, or that it got lawfully from someone else.", "المعلومات المعلنة، أو التي كانت لدى الطرف الآخر من قبل، أو التي توصل إليها بنفسه، أو التي حصل عليها من غيره بطريقة نظامية.", null, ""],
    ["The promise", "الالتزام", `${holder[0]} uses the information only for this purpose, protects it as carefully as its own, and shows it only to people who need it for the purpose and who are bound to keep it secret too.`, `يستخدم ${holder[1]} المعلومات لهذا الغرض فقط، ويحميها كما يحمي معلوماته، ولا يطلع عليها إلا من يحتاجها للغرض نفسه ويلتزم بسريتها.`, CIVIL, "94"],
    ["When the law asks", "ما يوجبه النظام", "Information may be given to a court or an authority when the law requires it. The other side is told first, if that is allowed.", "يجوز تقديم المعلومات إلى محكمة أو جهة مختصة إذا أوجب النظام ذلك، مع إبلاغ الطرف الآخر أولاً إن كان ذلك مسموحاً.", null, ""],
    ["How long", "المدة", `The promise lasts ${years || "[number]"} ${years === 1 ? "year" : "years"} from the day of signing, also if the two sides stop working together.`, `يستمر الالتزام ${years ? y : "[عدد] سنوات"} من تاريخ التوقيع، ولو توقف التعاون بين الطرفين.`, null, ""],
    ["Giving it back", "الإعادة", "When asked, the information and every copy of it are returned or destroyed within 14 days, and this is confirmed in writing.", "تُعاد المعلومات وكل نسخها أو تُتلف خلال 14 يوماً من الطلب، ويُؤكد ذلك كتابةً.", null, ""],
    ["Personal data", "البيانات الشخصية", "Personal data of customers or staff is shared only when the purpose cannot be met without it, and the Personal Data Protection Law applies to it.", "لا تُشارك بيانات العملاء أو الموظفين الشخصية إلا إذا تعذر الغرض بدونها، ويسري عليها نظام حماية البيانات الشخصية.", null, ""]];
  if (harm) list.push(["If it leaks", "عند الإفشاء", `The side that breaks this promise pays ${cash(harm)} riyals in agreed compensation.`, `يدفع من يخل بهذا الالتزام تعويضاً متفقاً عليه قدره ${cash(harm)} ريال.`, CIVIL, "178, 179"]);
  return list;
}
function draw() {
  const work = kind() === "work", price = amount("price");
  for (const box of document.querySelectorAll("[data-kind]")) box.hidden = box.dataset.kind !== kind();
  for (const [id, en, arabic] of work ? [["one", "Client", "العميل"], ["two", "Freelancer", "المستقل"]] : [["one", "First side", "الطرف الأول"], ["two", "Second side", "الطرف الثاني"]]) document.querySelector(`label[for=${id}]`).textContent = t(en, arabic);
  const warn = { before: amount("before") > 100 ? t("This cannot be more than 100.", "لا يمكن أن تتجاوز 100.") : amount("before") === 0 ? t("With nothing paid first, the freelancer carries all the risk.", "دون دفعة مقدمة يتحمل المستقل كل المخاطرة.") : "",
    fine: price && amount("fine") > price * .05 ? t("A court can cut this if the client shows no loss that large, whatever the contract says (Article 179).", "للمحكمة إنقاصه إن كان مبالغاً فيه مهما نص العقد (المادة 179).") : "", harm: amount("harm") ? t("A court can cut it if it is far above the real loss, and nothing is owed if there was no loss. You cannot sign that away (Article 179).", "للمحكمة إنقاصه إن كان مبالغاً فيه، ولا يُستحق إن لم يقع ضرر، ولا يصح الاتفاق على خلاف ذلك (المادة 179).") : "",
    years: amount("years") > 10 ? t("More than ten years is hard to defend. Two to five is usual.", "يصعب الدفاع عن أكثر من عشر سنوات، والمعتاد من سنتين إلى خمس.") : "" };
  for (const box of document.querySelectorAll(".warn")) box.textContent = warn[box.dataset.for];
  const [a, b] = work ? [["the client", "العميل"], ["the freelancer", "المستقل"]] : [["the first side", "الطرف الأول"], ["the second side", "الطرف الثاني"]], more = $("more").value.trim(), list = work ? freelance() : secrecy();
  if (more) list.push(["Also agreed", "اتفاقات أخرى", more, more, null, ""]);
  list.push(["Law and disputes", "النظام والخلافات", `The laws of Saudi Arabia apply. The two sides first try to settle a dispute themselves for 15 days, then it goes to the courts of ${text("city", "[city]")}. The Arabic text prevails.`, `تسري أنظمة المملكة العربية السعودية. ويحاول الطرفان حل أي خلاف ودياً خلال 15 يوماً، ثم تنظره محاكم ${text("city", "[المدينة]")}. والنص العربي هو المعتمد.`, null, ""]);
  const rows = [[work ? "Freelance contract" : "Secrecy agreement", work ? "عقد عمل حر" : "اتفاقية سرية", `Made on ${day("none", "en")} between ${text("one", "[name]")}, ID or registration number [number] (${a[0]}), and ${text("two", "[name]")}, ID or registration number [number] (${b[0]}).`, `أُبرم في ${day("none", "ar")} بين ${text("one", "[الاسم]")}، رقم الهوية أو السجل [الرقم] (${a[1]})، و${text("two", "[الاسم]")}، رقم الهوية أو السجل [الرقم] (${b[1]}).`, null, ""],
    ...list.map(([x, y, ...rest], n) => [`${n + 1}. ${x}`, `${n + 1}. ${y}`, ...rest]), ["Signatures", "التوقيع", `${a[0][0].toUpperCase()}${a[0].slice(1)}: ____________\n${b[0][0].toUpperCase()}${b[0].slice(1)}: ____________\nDate: ____________`, `${a[1]}: ____________\n${b[1]}: ____________\nالتاريخ: ____________`, null, ""]];
  $("sheet").replaceChildren(...rows.map(([en, arabic, x, y, law, article]) => {
    const row = make("section"), many = /,/.test(article);
    for (const [title, body, tongue] of [[en, x, "en"], [arabic, y, "ar"]]) {
      const side = make("div");
      side.lang = tongue;
      side.dir = tongue === "ar" ? "rtl" : "ltr";
      side.append(make("h3", title), make("p", body));
      if (article) side.append(make("small", tongue === "ar" ? `${law.ar}، ${many ? "المواد" : "المادة"} ${article.replace(/, /g, " و")}` : `${law.en}, ${many ? "Articles" : "Article"} ${article.replace(/, (?=\d+$)/, " and ")}`));
      row.append(side);
    }
    return row;
  }));
}
$("none") || document.body.append(Object.assign(make("input"), { id: "none", type: "hidden", value: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) }));
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
const side = (d) => [{ t: "h2", x: d.querySelector("h3").textContent }, { t: "p", x: d.querySelector("p").textContent }, ...[...d.querySelectorAll("small")].map((s) => ({ t: "small", x: s.textContent }))];
Paper.menu($("get"), t("agreement", "اتفاقية"), () => ({ dir: "ltr", blocks: [...document.querySelectorAll("#sheet section")].map((s) => ({ pair: [...s.children].map(side), dirs: ["ltr", "rtl"] })) }));
const wanted = new URLSearchParams(location.search).get("kind");
if (wanted === "nda") document.querySelector("[name=kind][value=secret]").checked = true;
draw();
