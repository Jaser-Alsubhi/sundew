const INK = /^(?:[ML]\d{1,3} \d{1,3}){2,}$/, when = (iso) => new Date(iso).toLocaleString(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { dateStyle: "long", timeStyle: "short" });
let room = { text: "", names: ["", ""], signed: [] }, valid = true, print = "";

// A signature is kept as the line the finger drew, on a board 300 wide and 100 high. That is a few hundred letters, where a picture would be thousands.
function board(id) {
  const canvas = $(id), pen = canvas.getContext("2d");
  let line = "", down = false, last = null;
  const clear = () => { canvas.width = 900; canvas.height = 300; line = ""; };
  const at = (e) => { const b = canvas.getBoundingClientRect(); return [Math.min(Math.max(Math.round((e.clientX - b.left) / b.width * 300), 0), 300), Math.min(Math.max(Math.round((e.clientY - b.top) / b.height * 100), 0), 100)]; };
  canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); down = true; last = at(e); line += `M${last.join(" ")}`; };
  canvas.onpointermove = (e) => {
    if (!down || line.length > 6000) return;
    const now = at(e);
    if (Math.hypot(now[0] - last[0], now[1] - last[1]) < 2) return;
    pen.lineWidth = 7; pen.lineCap = pen.lineJoin = "round"; pen.strokeStyle = "#210a14";
    pen.beginPath(); pen.moveTo(last[0] * 3, last[1] * 3); pen.lineTo(now[0] * 3, now[1] * 3); pen.stroke();
    line += `L${now.join(" ")}`;
    last = now;
  };
  canvas.onpointerup = canvas.onpointercancel = () => { down = false; };
  document.querySelector(`[data-clear="${id}"]`).onclick = clear;
  clear();
  return () => line;
}
const inkA = board("padA"), inkB = board("padB");
const link = async () => `${location.origin}${base}/sign#${await Sign.pack(room)}`;

function drawn(ink) {
  const space = "http://www.w3.org/2000/svg", svg = document.createElementNS(space, "svg"), path = document.createElementNS(space, "path");
  svg.setAttribute("viewBox", "0 0 300 100");
  path.setAttribute("d", INK.test(ink) ? ink : "");
  svg.append(path);
  return svg;
}
async function draw(mine) {
  $("start").hidden = room.text !== "";
  $("room").hidden = !room.text;
  if (!room.text) return;
  const count = room.signed.length, [, other] = room.names;
  print = await Sign.print(room.text);
  $("lead").hidden = true;
  $("state").className = `bigsay ${valid ? "yes" : "bad"}`;
  $("state").textContent = !valid ? t("Stop. Something in this agreement was changed after it was signed.", "توقف. تغيّر شيء في هذا الاتفاق بعد توقيعه.") : count === 2 ? t("Signed by both sides, and nothing has changed since.", "وقّعه الطرفان، ولم يتغير شيء بعد ذلك.")
    : mine ? t(`You have signed. Now send the link to ${other}.`, `وقّعت. أرسل الرابط الآن إلى ${other}.`) : t(`${room.signed[0].name} has signed this and asks you to sign it too.`, `وقّع ${room.signed[0].name} هذا الاتفاق ويطلب توقيعك.`);
  $("sheet").textContent = room.text;
  $("print").textContent = print.match(/.{1,8}/g).slice(0, 4).join(" ");
  $("print").title = print;
  $("signed").replaceChildren(...room.signed.map((s) => { const box = make("div"); box.append(drawn(s.ink), make("b", s.name), make("span", when(s.at))); return box; }));
  $("reply").hidden = !valid || count !== 1 || mine;
  $("turn").textContent = t("Your turn", "دورك الآن");
  if (!$("name").value) $("name").value = other;
  $("send").hidden = !valid || !(mine || count === 2);
  $("share").textContent = count === 2 ? t("Send the signed copy", "أرسل النسخة الموقعة") : t("Send the link", "أرسل الرابط");
  $("keep").hidden = !valid || count !== 2;
}
async function put(name, ink, say) {
  if (!name.trim()) return say(t("Write your name.", "اكتب اسمك."));
  if (!INK.test(ink)) return say(t("Sign in the box first.", "وقّع في المربع أولاً."));
  room = await Sign.sign(room, { name: name.trim(), ink, at: new Date().toISOString() });
  valid = await Sign.check(room);
  history.replaceState(null, "", await link());
  await draw(true);
  scrollTo({ top: 0, behavior: "smooth" });
}
$("start").onsubmit = async (event) => {
  event.preventDefault();
  const say = (s) => { $("sayA").textContent = s; }, text = $("text").value.trim();
  if (text.length < 20) return say(t("Add the agreement first.", "أضف نص الاتفاق أولاً."));
  if (!$("other").value.trim()) return say(t("Write the other side's name.", "اكتب اسم الطرف الآخر."));
  if (!$("me").value.trim() || !INK.test(inkA())) return say(!$("me").value.trim() ? t("Write your name.", "اكتب اسمك.") : t("Sign in the box first.", "وقّع في المربع أولاً."));
  room = { text, names: [$("me").value.trim(), $("other").value.trim()], signed: [] };
  await put($("me").value, inkA(), say);
};
$("reply").onsubmit = async (event) => {
  event.preventDefault();
  const say = (s) => { $("sayB").textContent = s; };
  if (!$("read").checked) return say(t("Read it, then tick the box.", "اقرأه ثم ضع العلامة."));
  await put($("name").value, inkB(), say);
};
$("file").onchange = async (event) => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  $("sayA").textContent = t("Reading the file", "نقرأ الملف");
  try {
    const reply = await fetch("/api/extract", { method: "POST", body: file }), found = await reply.json();
    if (!reply.ok) throw new Error(found.detail);
    $("text").value = found.text.slice(0, 40000);
    $("sayA").textContent = "";
  } catch (error) { $("sayA").textContent = error.message; }
};
$("copy").onclick = async () => copyFrom($("copy"), await link());
$("share").onclick = async () => {
  const url = await link();
  if (navigator.share) { try { await navigator.share({ title: t("An agreement to sign", "اتفاق للتوقيع"), url }); } catch { /* closed without sending */ } } else copyFrom($("share"), url);
};
Paper.menu($("get"), t("signed agreement", "اتفاق موقّع"), () => ({ dir: /[\u0600-\u06ff]/.test(room.text.slice(0, 300)) ? "rtl" : "ltr", blocks: [...room.text.split(/\n+/).map((x) => ({ t: "p", x })), { t: "h2", x: t("Signatures", "التوقيعات") },
  ...room.signed.map((s) => ({ t: "p", x: `${s.name}\n${when(s.at)}` })), { t: "small", x: `${t("Fingerprint of the text", "بصمة النص")}: ${print}` }, { t: "small", x: t("The drawn signatures are in the link. Keep it with this copy.", "التوقيعان المرسومان في الرابط، فاحفظه مع هذه النسخة.") }] }));
async function open() {
  const packed = location.hash.slice(1);
  if (packed.length > 20) {
    try { room = await Sign.unpack(packed); valid = await Sign.check(room) && room.signed.length > 0; } catch { room = { text: "", names: ["", ""], signed: [] }; $("sayA").textContent = t("That link is incomplete. Ask for it again.", "الرابط غير مكتمل. اطلبه مرة أخرى."); }
  }
  draw(false);
}
addEventListener("hashchange", () => location.reload());
open();
