// Builds the policy in the browser from the answers. Every line covers one thing the law asks for.
const ar = document.documentElement.lang === "ar";
const $ = (id) => document.getElementById(id);
const PICK = {
  data: [["name", "الاسم"], ["mobile number", "رقم الجوال"], ["email address", "البريد الإلكتروني"], ["delivery address", "عنوان التوصيل"], ["date of birth", "تاريخ الميلاد"], ["national ID or iqama number", "رقم الهوية أو الإقامة"], ["payment details", "بيانات الدفع"], ["health information", "البيانات الصحية"], ["location", "الموقع الجغرافي"], ["photos", "الصور"]],
  why: [["create and manage your account", "إنشاء حسابك وإدارته"], ["deliver your order or service", "تقديم الطلب أو الخدمة لك"], ["answer your questions", "الرد على استفساراتك"], ["take payments", "تحصيل المدفوعات"], ["meet our legal duties", "الوفاء بالتزاماتنا النظامية"], ["improve our service", "تحسين خدمتنا"], ["send you offers, if you agree", "إرسال العروض إليك إذا وافقت"]],
  how: [["forms on our website or app", "النماذج في موقعنا أو تطبيقنا"], ["calls and messages with us", "المكالمات والرسائل معنا"], ["visits to our branches", "زياراتك لفروعنا"]],
  who: [["delivery companies, which bring your order for us", "شركات التوصيل التي توصّل طلبك نيابةً عنا"], ["payment providers, which process payments for us", "مزودي الدفع الذين يعالجون المدفوعات نيابةً عنا"], ["hosting providers, which store our systems", "مزودي الاستضافة الذين تُحفظ لديهم أنظمتنا"], ["public authorities, when a law requires it", "الجهات العامة عندما يوجب النظام ذلك"]],
};
for (const [name, options] of Object.entries(PICK)) {
  $(name).append(...options.map(([en, arabic], i) => {
    const label = document.createElement("label");
    const box = Object.assign(document.createElement("input"), { type: "checkbox", checked: i < (name === "data" ? 3 : name === "who" ? 2 : name === "how" ? 1 : 3) });
    box.dataset.en = en;
    box.dataset.ar = arabic;
    label.append(box, ar ? arabic : en);
    return label;
  }));
}

function build() {
  const arabic = $("tongue").value === "ar";
  const t = (en, other) => (arabic ? other : en);
  const typed = (id, en, other) => $(id).value.trim() || `[${t(en, other)}]`;
  const extra = (id) => $(id).value.trim();
  const list = (items, blank) => (!items.length ? `[${blank}]` : arabic ? items.join("، ") : items.length === 1 ? items[0] : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);
  const chosen = (id) => [...$(id).querySelectorAll("input:checked")].map((b) => b.dataset[arabic ? "ar" : "en"]).concat(extra(`${id}More`) ? [extra(`${id}More`)] : []);
  const [company, contact, address] = [typed("company", "company name", "اسم الشركة"), typed("contact", "email or phone", "البريد أو الهاتف"), typed("address", "address", "العنوان")];
  const keep = typed("keep", "two years after your last order", "سنتين بعد آخر طلب"), officer = extra("officer"), abroad = extra("abroad"), optional = extra("optional");
  const health = $("data").querySelector('[data-en="health information"]').checked, offers = $("why").querySelector('[data-en^="send you offers"]').checked;
  const data = chosen("data"), needed = data.filter((d) => d !== optional);
  const part = (title, ...lines) => [title, ...lines.filter(Boolean)].join("\n");
  const date = new Date().toLocaleDateString(arabic ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  const parts = arabic ? [
    part(`سياسة الخصوصية في ${company}`, `آخر تحديث: ${date}`),
    part("من نحن", `الجهة التي تجمع بياناتك هي ${company}، ${address}. لأي استفسار عن بياناتك تواصل معنا عبر ${contact}.`, officer ? `مسؤول حماية البيانات لدينا هو ${officer}، ويمكن التواصل معه عبر ${contact}.` : `لم نعيّن مسؤول حماية بيانات، وتصل استفساراتك إلى إدارتنا عبر ${contact}.`),
    part("ما نجمعه ولماذا", `نجمع البيانات التالية: ${list(data, "اذكر البيانات")}.`, `نجمعها منك مباشرة عبر ${list(chosen("how"), "اذكر الطريقة")}.`, `نستخدمها من أجل: ${list(chosen("why"), "اذكر الأغراض")}.`, "نعالجها بتسجيلها في أنظمتنا واستخدامها وتحديثها بواسطة موظفينا المخولين."),
    part("المسوغ النظامي", "نعالج بياناتك لتنفيذ اتفاقنا معك، أو للوفاء بالتزام نظامي، أو بناءً على موافقتك حيث نطلبها.", health && "لا نستخدم بياناتك الصحية للتسويق مطلقاً.", offers && "لا نرسل العروض إلا بموافقتك، ويمكنك إيقافها في أي وقت من الرابط الموجود في كل رسالة."),
    part("الإلزامي والاختياري", `البيانات التالية إلزامية: ${list(needed, "اذكر البيانات الإلزامية")}. ${optional ? `أما ${optional} فاختياري.` : "ولا توجد بيانات اختيارية."}`, "إذا لم تزودنا بالبيانات الإلزامية فلن نتمكن من تقديم الخدمة لك."),
    part("من يستلمها", `نشارك بياناتك مع: ${list(chosen("who"), "اذكر الجهات ودور كل منها")}.`, "لا نبيع بياناتك.", abroad ? `تُنقل بياناتك إلى ${abroad} لغرض استضافة أنظمتنا، مع تطبيق الضمانات المناسبة مثل البنود التعاقدية القياسية.` : "لا تُنقل بياناتك ولا يُفصح عنها ولا تُعالج خارج المملكة."),
    part("التخزين والمدة والإتلاف", `نخزّن بياناتك على خوادم محمية، ولا يصل إليها إلا الموظفون المخولون.`, `نحتفظ ببياناتك مدة ${keep}. وإذا حدد نظام مدة أطول التزمنا بها.`, "بعد ذلك نحذفها نهائياً من أنظمتنا ومن النسخ الاحتياطية."),
    part("حقوقك", `يحق لك معرفة سبب احتفاظنا ببياناتك، والوصول إليها، والحصول على نسخة منها، وتصحيحها، وطلب إتلافها. لممارسة أي من هذه الحقوق تواصل معنا عبر ${contact}، ونرد خلال 30 يوماً.`, `يمكنك سحب موافقتك في أي وقت عبر ${contact}، وبالسهولة نفسها التي منحتها بها.`, "إذا لم يرضك ردنا فلك تقديم شكوى إلى الهيئة السعودية للبيانات والذكاء الاصطناعي (سدايا)."),
  ] : [
    part(`Privacy policy of ${company}`, `Last updated: ${date}`),
    part("Who we are", `Your data is collected by ${company}, ${address}. For anything about your data, contact ${contact}.`, officer ? `Our data protection officer is ${officer}, reachable at ${contact}.` : `We have not appointed a data protection officer. Questions reach our management at ${contact}.`),
    part("What we collect and why", `We collect the following data: ${list(data, "list the data")}.`, `We collect it directly from you through ${list(chosen("how"), "how you collect it")}.`, `The purpose is to ${list(chosen("why"), "list the purposes")}.`, "We process it by recording it in our systems, using it and updating it, and only our authorised staff do so."),
    part("Our legal basis", "We process your data to carry out our agreement with you, to meet a legal duty, or with your consent where we ask for it.", health && "We never use your health data for marketing.", offers && "We send offers only if you agreed to them, and you can stop them at any time with the link in every message."),
    part("What is mandatory and what is optional", `The following data is mandatory: ${list(needed, "list the mandatory data")}. ${optional ? `Your ${optional} is optional.` : "No data is optional."}`, "If you do not give us the mandatory data, we cannot provide the service to you."),
    part("Who receives it", `We share your data with ${list(chosen("who"), "who receives it and what they do")}.`, "We do not sell your data.", abroad ? `Your data is transferred to ${abroad} to host our systems, with suitable safeguards such as standard contractual clauses.` : "Your data is not transferred, disclosed or processed outside the Kingdom."),
    part("How we store it, for how long, and how we destroy it", "We store your data on protected servers, and only authorised staff can reach it.", `We keep your data for ${keep}. Where a law sets a longer period, we follow that law.`, "After that we permanently delete it from our systems and backups."),
    part("Your rights", `You have the right to know why we hold your data, to access it, to get a copy, to correct it and to ask us to destroy it. To use any of these rights, contact ${contact}. We reply within 30 days.`, `You can withdraw your consent at any time through ${contact}. It is as easy as giving it.`, "If you are not satisfied with our reply, you can complain to the Saudi Data and AI Authority (SDAIA)."),
  ];
  const page = $("letter");
  page.textContent = parts.join("\n\n");
  page.dir = arabic ? "rtl" : "ltr";
  page.lang = arabic ? "ar" : "en";
}

$("letterForm").addEventListener("input", build);
$("letterForm").addEventListener("submit", (event) => event.preventDefault());
$("copyLetter").onclick = async () => {
  await navigator.clipboard.writeText($("letter").textContent);
  const label = $("copyLetter").textContent;
  $("copyLetter").textContent = ar ? "تم النسخ" : "Copied";
  setTimeout(() => { $("copyLetter").textContent = label; }, 1600);
};
$("checkIt").onclick = () => {
  sessionStorage.setItem("draft", $("letter").textContent);
  sessionStorage.setItem("go", "1");
  location.href = ar ? "/ar/policy" : "/policy";
};
$("word").onclick = () => {
  // Word opens this kind of page as a normal document.
  const page = $("letter"), escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const body = page.textContent.split("\n\n").map((p, i) => { const [head, ...rest] = p.split("\n"); return `<h${i ? 2 : 1}>${escape(head)}</h${i ? 2 : 1}>${rest.map((r) => `<p>${escape(r)}</p>`).join("")}`; }).join("");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([`\ufeff<html dir="${page.dir}"><meta charset="utf-8"><body style="font-family:Arial">${body}</body></html>`], { type: "application/msword" }));
  link.download = "privacy-policy.doc";
  link.click();
};
build();
