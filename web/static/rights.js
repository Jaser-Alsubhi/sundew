// Letters are written here, in the browser. Each request names the articles it rests on.
const ar = document.documentElement.lang === "ar";
const $ = (id) => document.getElementById(id);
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
};

const value = (id, blank) => $(id).value.trim() || blank;
const due = () => { const day = new Date(); day.setDate(day.getDate() + 30); return day; };

function write() {
  const arabic = $("tongue").value === "ar";
  const [title, ask, law] = WANTS[$("want").value][arabic ? "ar" : "en"];
  const date = (day) => day.toLocaleDateString(arabic ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  const more = $("more").value.trim();
  const lines = arabic
    ? [date(new Date()), `إلى: ${value("company", "[اسم الشركة]")}، المسؤول عن حماية البيانات الشخصية`, `الموضوع: ${title}`, "السلام عليكم ورحمة الله وبركاته،", ask, ...(more ? [more] : []),
      `يستند هذا الطلب إلى ${law}.`, `بياناتي لديكم مسجلة باسم ${value("who", "[اسمك]")}، ${value("known", "[رقم الحساب أو البريد أو الجوال]")}.`,
      `توجب المادة الثالثة من اللائحة تنفيذ الطلب خلال مدة لا تتجاوز 30 يوماً، أي قبل ${date(due())}. وإن احتجتم إلى التحقق من هويتي فأرجو إبلاغي.`, "وتفضلوا بقبول التحية،", value("who", "[اسمك]")]
    : [date(new Date()), `To: ${value("company", "[company name]")}, for the person responsible for personal data`, `Subject: ${title}`, "Hello,", ask, ...(more ? [more] : []),
      `This request is based on ${law}.`, `You know me as ${value("who", "[your name]")}, ${value("known", "[account number, email or mobile]")}.`,
      `Article 3 of the Implementing Regulation requires you to act within 30 days, which is by ${date(due())}. If you need to confirm who I am, please let me know.`, "Regards,", value("who", "[your name]")];
  const letter = $("letter");
  letter.textContent = lines.join("\n\n");
  letter.dir = arabic ? "rtl" : "ltr";
  letter.lang = arabic ? "ar" : "en";
  $("mail").href = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(lines.slice(3).join("\n\n"))}`;
  return title;
}

$("letterForm").addEventListener("input", write);
$("letterForm").addEventListener("submit", (event) => event.preventDefault());
$("copyLetter").onclick = async () => {
  await navigator.clipboard.writeText($("letter").textContent);
  const label = $("copyLetter").textContent;
  $("copyLetter").textContent = ar ? "تم النسخ" : "Copied";
  setTimeout(() => { $("copyLetter").textContent = label; }, 1600);
};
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
write();
