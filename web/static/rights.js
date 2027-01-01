// Letters are written here, in the browser. Each one names the articles it rests on.
const WANTS = {
  copy: { en: ["Request for a copy of my personal data", "Please send me a copy of the personal data you hold about me, in a readable and commonly used electronic format.", "Article 4(3) of the Personal Data Protection Law and Article 6 of its Implementing Regulation"],
    ar: ["طلب نسخة من بياناتي الشخصية", "أرجو تزويدي بنسخة من بياناتي الشخصية التي لديكم، بصيغة إلكترونية واضحة وشائعة الاستخدام.", "المادة الرابعة (3) من نظام حماية البيانات الشخصية والمادة السادسة من لائحته التنفيذية"] },
  why: { en: ["Request for information about my personal data", "Please tell me why you hold my personal data, the legal basis for collecting it, and which data you have.", "Article 4(1) and 4(2) of the Personal Data Protection Law"],
    ar: ["طلب معلومات عن بياناتي الشخصية", "أرجو إفادتي بغرض احتفاظكم ببياناتي الشخصية، والمسوغ النظامي لجمعها، وما البيانات التي لديكم.", "المادة الرابعة (1) و(2) من نظام حماية البيانات الشخصية"] },
  correct: { en: ["Request to correct my personal data", "Some of the personal data you hold about me is wrong or out of date. Please correct it, and tell everyone you shared it with.", "Article 4(4) of the Personal Data Protection Law and Article 7 of its Implementing Regulation"],
    ar: ["طلب تصحيح بياناتي الشخصية", "بعض بياناتي الشخصية لديكم غير صحيح أو قديم. أرجو تصحيحها وإشعار كل من أفصحتم له عنها.", "المادة الرابعة (4) من نظام حماية البيانات الشخصية والمادة السابعة من لائحته التنفيذية"] },
  destroy: { en: ["Request to destroy my personal data", "Please destroy the personal data you hold about me, including backups, and ask everyone you shared it with to do the same. If a law requires you to keep any of it, please tell me which data and which law.", "Article 4(5) of the Personal Data Protection Law and Article 8 of its Implementing Regulation"],
    ar: ["طلب إتلاف بياناتي الشخصية", "أرجو إتلاف بياناتي الشخصية التي لديكم بما فيها النسخ الاحتياطية، وأن تطلبوا ذلك ممن أفصحتم له عنها. وإن كان نظام يلزمكم بالاحتفاظ بشيء منها، فأرجو بيان تلك البيانات والنظام.", "المادة الرابعة (5) من نظام حماية البيانات الشخصية والمادة الثامنة من لائحته التنفيذية"] },
  marketing: { en: ["Stop sending me marketing", "I withdraw any consent to marketing. Please stop sending me marketing messages by every channel, without undue delay.", "Article 25 of the Personal Data Protection Law and Article 29 of its Implementing Regulation"],
    ar: ["إيقاف الرسائل التسويقية", "أسحب أي موافقة على التسويق. أرجو التوقف عن إرسال الرسائل التسويقية إليّ عبر جميع القنوات دون تأخير.", "المادة الخامسة والعشرون من نظام حماية البيانات الشخصية والمادة التاسعة والعشرون من لائحته التنفيذية"] },
  withdraw: { en: ["Withdrawal of my consent", "I withdraw my consent to the processing of my personal data. Please stop processing that rests on it without undue delay, and notify everyone you shared the data with.", "Article 5(2) of the Personal Data Protection Law and Article 12 of its Implementing Regulation"],
    ar: ["سحب موافقتي", "أسحب موافقتي على معالجة بياناتي الشخصية. أرجو إيقاف المعالجة المبنية عليها دون تأخير، وإشعار كل من أفصحتم له عن البيانات.", "المادة الخامسة (2) من نظام حماية البيانات الشخصية والمادة الثانية عشرة من لائحته التنفيذية"] },
  resign: { kind: "work", en: ["Resignation", "I am giving you notice that I will leave my job. My last day will be {end}, at least 30 days from today. Please confirm in writing that you have received this, and tell me who I should hand my work to.", "Article 75 of the Labour Law"],
    ar: ["استقالة", "أشعركم برغبتي في ترك العمل، وسيكون آخر يوم لي {end}، أي بعد 30 يوماً على الأقل من اليوم. أرجو تأكيد الاستلام كتابةً وإفادتي بمن أسلّمه أعمالي.", "المادة الخامسة والسبعون من نظام العمل"] },
  salary: { kind: "work", en: ["Request to pay my late salary", "My salary for [the months] has not been paid, or not in full. The amount due is [amount] riyals. Please transfer it to my bank account by {week}.", "Article 90 of the Labour Law"],
    ar: ["مطالبة بأجر متأخر", "لم يُدفع أجري عن [الأشهر] أو دُفع ناقصاً، والمبلغ المستحق [المبلغ] ريال. أرجو تحويله إلى حسابي البنكي قبل {week}.", "المادة التسعون من نظام العمل"] },
  settle: { kind: "work", en: ["Request to pay my end of service dues", "My work with you has ended, and my last day was [date]. Please pay what I am owed: the end of service reward, my unused leave and any remaining salary. I estimate the total at {owed}. Please transfer it and send me the details of how you worked it out.", "Articles 84, 88 and 111 of the Labour Law, which give one week from the last day, or two weeks after a resignation"],
    ar: ["مطالبة بمستحقات نهاية الخدمة", "انتهت علاقة العمل بيننا، وكان آخر يوم لي [التاريخ]. أرجو دفع مستحقاتي: مكافأة نهاية الخدمة والإجازات المتبقية وأي أجر متأخر. وأقدّر المجموع بـ {owed}. أرجو التحويل وإرسال تفاصيل الحساب.", "المواد الرابعة والثمانون والثامنة والثمانون والحادية عشرة بعد المائة من نظام العمل، ومهلتها أسبوع من آخر يوم أو أسبوعان بعد الاستقالة"] },
  refund: { kind: "shop", en: ["Request for a refund", "I am cancelling my order number [order number]. It arrived on [date] and I have not used it. Please tell me how to return it, and refund what I paid.", "Article 13 of the E-Commerce Law, which gives seven days from delivery"],
    ar: ["طلب استرداد المبلغ", "أرغب في فسخ العقد الخاص بالطلب رقم [رقم الطلب]. استلمته بتاريخ [التاريخ] ولم أستخدمه. أرجو إفادتي بطريقة الإرجاع ورد ما دفعته.", "المادة الثالثة عشرة من نظام التجارة الإلكترونية، ومهلتها سبعة أيام من الاستلام"] },
  late: { kind: "shop", en: ["Cancelling an order that did not arrive", "My order number [order number], placed on [date], is more than 15 days late. I am cancelling it. Please refund everything I paid.", "Article 14 of the E-Commerce Law"],
    ar: ["إلغاء طلب لم يصل", "تأخر طلبي رقم [رقم الطلب] المقدم بتاريخ [التاريخ] أكثر من 15 يوماً، لذلك ألغيه. أرجو رد كل ما دفعته.", "المادة الرابعة عشرة من نظام التجارة الإلكترونية"] },
};

const value = (id, blank) => $(id).value.trim() || blank;
const after = (days) => { const day = new Date(); day.setDate(day.getDate() + days); return day; };
const due = () => after(30);
let owed = "";
try { owed = JSON.parse(sessionStorage.getItem("owed")).total; } catch { /* the calculator was not used */ }

function write() {
  const arabic = $("tongue").value === "ar";
  const chosen = WANTS[$("want").value], about = chosen.kind || "data";
  const date = (day) => day.toLocaleDateString(arabic ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  const [title, body, law] = chosen[arabic ? "ar" : "en"];
  const ask = body.replace("{end}", date(after(31))).replace("{week}", date(after(7))).replace("{owed}", owed || (arabic ? "[المبلغ] ريال" : "[amount] riyals"));
  const more = $("more").value.trim(), name = value("who", arabic ? "[اسمك]" : "[your name]"), company = value("company", arabic ? "[اسم الشركة]" : "[company name]");
  const known = value("known", arabic ? { work: "[رقمك الوظيفي]", shop: "[رقم الجوال أو البريد]", data: "[رقم الحساب أو البريد أو الجوال]" }[about] : { work: "[your employee number]", shop: "[mobile or email]", data: "[account number, email or mobile]" }[about]);
  $("remind").hidden = $("after").hidden = about !== "data";
  const lines = arabic
    ? [date(new Date()), `إلى: ${company}${about === "data" ? "، المسؤول عن حماية البيانات الشخصية" : about === "work" ? "، إدارة الموارد البشرية" : "، خدمة العملاء"}`, `الموضوع: ${title}`, "السلام عليكم ورحمة الله وبركاته،", ask, ...(more ? [more] : []), `يستند هذا الخطاب إلى ${law}.`,
      ...(about === "data" ? [`بياناتي لديكم مسجلة باسم ${name}، ${known}.`, `توجب المادة الثالثة من اللائحة تنفيذ الطلب خلال مدة لا تتجاوز 30 يوماً، أي قبل ${date(due())}. وإن احتجتم إلى التحقق من هويتي فأرجو إبلاغي.`] : []), "وتفضلوا بقبول التحية،", about === "data" ? name : `${name}\n${known}`]
    : [date(new Date()), `To: ${company}${about === "data" ? ", for the person responsible for personal data" : about === "work" ? ", human resources" : ", customer service"}`, `Subject: ${title}`, "Hello,", ask, ...(more ? [more] : []), `This letter is based on ${law}.`,
      ...(about === "data" ? [`You know me as ${name}, ${known}.`, `Article 3 of the Implementing Regulation requires you to act within 30 days, which is by ${date(due())}. If you need to confirm who I am, please let me know.`] : []), "Regards,", about === "data" ? name : `${name}\n${known}`];
  const letter = $("letter");
  letter.textContent = lines.join("\n\n");
  letter.dir = arabic ? "rtl" : "ltr";
  letter.lang = arabic ? "ar" : "en";
  $("mail").href = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(lines.slice(3).join("\n\n"))}`;
  return title;
}

$("letterForm").addEventListener("input", write);
$("letterForm").addEventListener("submit", (event) => event.preventDefault());
$("copyLetter").onclick = () => copyFrom($("copyLetter"), $("letter").textContent);
$("wordLetter").onclick = () => save("letter.doc", "application/msword", `<html dir="${$("letter").dir}"><meta charset="utf-8"><body style="font-family:Arial">${$("letter").textContent.split("\n\n").map((p) => `<p>${safe(p).replace(/\n/g, "<br>")}</p>`).join("")}</body></html>`);
// A calendar file works on every phone and computer without an account.
$("remind").onclick = () => {
  const stamp = (day) => `${day.getFullYear()}${String(day.getMonth() + 1).padStart(2, "0")}${String(day.getDate()).padStart(2, "0")}`;
  const title = `${write()}: ${value("company", ar ? "الشركة" : "the company")}`.replace(/[\\;,]/g, (c) => `\\${c}`);
  const note = ar ? "انتهت مدة الثلاثين يوماً. إن لم يردوا فلك تقديم شكوى إلى سدايا." : "The 30 days are over. If they have not answered\\, you can complain to SDAIA.";
  const file = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Sundew//EN", "BEGIN:VEVENT", `UID:${Date.now()}@sundew`, `DTSTAMP:${stamp(new Date())}T000000Z`,
    `DTSTART;VALUE=DATE:${stamp(due())}`, `SUMMARY:${title}`, `DESCRIPTION:${note}`, "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:PT9H", `DESCRIPTION:${title}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
  link.download = "sundew-reminder.ics";
  link.click();
};
const wanted = new URLSearchParams(location.search).get("want");
if (WANTS[wanted]) $("want").value = wanted;
write();
