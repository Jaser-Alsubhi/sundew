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
const upset = (status, detail) => status === 429 && /today/.test(detail) ? t("You have reached today's limit. Come back tomorrow.", "بلغت حد اليوم. عد غداً.") : status === 429 ? t("That was a lot at once. Wait a minute.", "طلبات كثيرة دفعة واحدة. انتظر دقيقة.") : /today's AI limit/.test(detail) ? t(detail, "بلغ Sundew حد اليوم من الذكاء الاصطناعي. يعود قبل الساعة 11 صباحاً بتوقيت الرياض، والأدوات التي لا تحتاج إليه تعمل الآن.") : /overloaded/.test(detail) ? t(detail, "الذكاء الاصطناعي مزدحم الآن. حاول بعد دقيقة.") : typeof detail === "string" ? detail : t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى.");
// Reads an answer line by line while it is being made. step() gets each line, and the finished result is returned.
async function follow(path, body, step) {
  const reply = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!reply.ok || !reply.body) throw new Error(upset(reply.status, (await reply.json().catch(() => ({}))).detail));
  const reader = reply.body.getReader(), words = new TextDecoder();
  let rest = "", result = null;
  for (;;) {
    const { done, value } = await reader.read();
    rest += words.decode(value || new Uint8Array(), { stream: !done });
    const lines = rest.split("\n");
    rest = done ? "" : lines.pop();
    for (const line of lines.filter((l) => l.trim())) {
      const said = JSON.parse(line);
      if (said.fault) throw new Error(upset(503, said.fault));
      if (said.done) result = said.done; else step(said);
    }
    if (done) break;
  }
  if (!result) throw new Error(t("The connection dropped. Try again.", "انقطع الاتصال. حاول مرة أخرى."));
  return result;
}
async function post(path, body) {
  const send = () => fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  let reply = await send();
  // While the site is being updated the host answers for it with a page of its own. Wait a moment and ask again.
  for (let n = 0; n < 3 && reply.status >= 502 && !/json/.test(reply.headers.get("content-type") || ""); n++) { await new Promise((go) => setTimeout(go, 4000)); reply = await send(); }
  const data = await reply.json().catch(() => ({}));
  if (!reply.ok) throw new Error(upset(reply.status, data.detail));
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
  // Grey lines where the answer is going to be, so the page does not look empty while it is read.
  const form = button.form;
  document.querySelector(".ghost")?.remove();
  if (yes && form && !document.querySelector(".live:not([hidden])")) { const ghost = make("div", "", "ghost"); ghost.setAttribute("aria-hidden", "true"); ghost.append(...[38, 92, 84, 60].map((w) => { const bar = make("i"); bar.style.width = `${w}%`; return bar; })); setTimeout(() => { if (button.disabled && !document.querySelector(".ghost")) form.after(ghost); }, 400); }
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
