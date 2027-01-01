// Small things several pages share.
const ar = document.documentElement.lang === "ar", base = ar ? "/ar" : "";
const $ = (id) => document.getElementById(id);
const t = (en, arabic) => (ar ? arabic : en);
function make(tag, text, cls) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function quote(label, text, cls) {
  const box = make("div", "", "quote"), block = make("blockquote", text, cls);
  block.dir = "auto";
  box.append(make("span", label, "tag"), block);
  return box;
}
async function post(path, body) {
  const send = () => fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  let reply = await send();
  // While the site is being updated the host answers for it with a page of its own. Wait a moment and ask again.
  for (let n = 0; n < 3 && reply.status >= 502 && !/json/.test(reply.headers.get("content-type") || ""); n++) { await new Promise((go) => setTimeout(go, 4000)); reply = await send(); }
  const data = await reply.json().catch(() => ({}));
  if (!reply.ok) throw new Error(reply.status === 429 && /today/.test(data.detail) ? t("You have reached today's limit. Come back tomorrow.", "بلغت حد اليوم. عد غداً.") : reply.status === 429 ? t("That was a lot at once. Wait a minute.", "طلبات كثيرة دفعة واحدة. انتظر دقيقة.") : /free AI for today/.test(data.detail) ? t(data.detail, "استهلك Sundew حصة اليوم من الذكاء الاصطناعي المجاني. يعود قبل الساعة 11 صباحاً بتوقيت الرياض، والأدوات التي لا تحتاج إليه تعمل الآن.") : /overloaded/.test(data.detail) ? t(data.detail, "الذكاء الاصطناعي مزدحم الآن. حاول بعد دقيقة.") : typeof data.detail === "string" ? data.detail : t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى."));
  return data;
}
async function copyFrom(button, text) {
  const label = button.textContent;
  await navigator.clipboard.writeText(text);
  button.textContent = t("Copied", "تم النسخ");
  setTimeout(() => { button.textContent = label; }, 1600);
}
function save(name, type, text) {
  const link = make("a");
  link.href = URL.createObjectURL(new Blob(["\ufeff", text], { type }));
  link.download = name;
  link.click();
}
const safe = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
function busy(button, yes, label) {
  button.disabled = yes;
  if (yes) { button.dataset.label = button.textContent; button.textContent = label; } else button.textContent = button.dataset.label;
}
const today = () => new Date().toLocaleDateString(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
// Arabic counts change shape: one, two, three to ten, then eleven and up.
const counted = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : n % 100 >= 3 && n % 100 <= 10 ? `${n} ${few}` : `${n} ${many}`);
// One step of a worked answer: a heading, what it means, and the article behind it.
const record = ([head, say, law]) => { const li = make("li"); li.append(make("h3", head), make("p", say)); if (law) li.append(make("p", law, "quiet")); return li; };
const westernDay = (d) => d.toLocaleDateString(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
const arDays = (n) => counted(n, "يوم واحد", "يومان", "أيام", "يوماً");
const sar = (n) => `${n.toLocaleString("en-GB", { maximumFractionDigits: 2 })} ${t("SAR", "ريال")}`;
// A number as people type it: Arabic digits, commas and spaces are all fine.
const amount = (id) => Math.max(Number($(id).value.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[,،\s]/g, "").replace("٫", ".")) || 0, 0);
