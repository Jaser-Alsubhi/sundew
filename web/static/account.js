const ERRORS = { short: t("Use at least ten characters.", "استخدم عشرة أحرف على الأقل."), easy: t("That one is easy to guess. Try a short sentence.", "يسهل تخمينها. جرّب جملة قصيرة."), wrong: t("That email and password do not match an account.", "البريد وكلمة المرور لا يطابقان أي حساب."),
  code: t("That code did not work. Wait for the next one.", "لم يعمل الرمز. انتظر الرمز التالي."), slow: t("Too many tries. Wait fifteen minutes.", "محاولات كثيرة. انتظر ربع ساعة."), mail: t("We could not send the email just now. Try again later.", "تعذر إرسال الرسالة الآن. حاول لاحقاً."),
  "old link": t("That link is used or too old. Ask for a new one.", "الرابط مستخدم أو انتهت مدته. اطلب رابطاً جديداً."), out: t("You have been signed out. Sign in again.", "انتهت جلستك. سجل الدخول مجدداً.") };
async function call(path, body) {
  const reply = await fetch(`/api/account/${path}`, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await reply.json().catch(() => ({}));
  if (!reply.ok) throw Object.assign(new Error(ERRORS[data.detail] || (reply.status === 422 ? t("Check the email address.", "راجع البريد الإلكتروني.") : t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى."))), { status: reply.status, what: data.detail });
  return data;
}

// The door: sign in, open an account, or get back in.
const LETTERS = $("account").dataset.letters === "1";
const VIEWS = {
  login: [t("Sign in", "تسجيل الدخول"), t("Your saved papers and dates, on every device.", "أوراقك ومواعيدك المحفوظة على كل أجهزتك."), t("Sign in", "ادخل")],
  join: [t("Open an account", "افتح حساباً"), t("It only keeps what you choose to save.", "لا يحفظ إلا ما تختار حفظه."), t("Open it", "افتحه")],
  forgot: [t("Choose a new password", "اختر كلمة مرور جديدة"), t("Type your email and we will send you a link.", "اكتب بريدك ونرسل إليك رابطاً."), t("Send the link", "أرسل الرابط")],
  reset: [t("Choose a new password", "اختر كلمة مرور جديدة"), t("Every device will be signed out.", "ستخرج كل الأجهزة."), t("Save it", "احفظها")] };
let view = "login", token = "";
function open(name) {
  view = name;
  const [title, lead, button] = VIEWS[name];
  $("door").hidden = false;
  $("room").hidden = true;
  $("doorTitle").textContent = title;
  $("doorLead").textContent = lead;
  if (!LETTERS) $("doorLead").textContent = t("Sign in with your Google account. We get your email address from Google, and never your password.", "ادخل بحسابك في Google. يصلنا منه بريدك فقط، ولا تصلنا كلمة مرورك أبداً.");
  $("enter").textContent = button;
  $("doorSay").textContent = "";
  $("mailBox").hidden = name === "reset";
  $("passBox").hidden = name === "forgot";
  $("rule").hidden = name === "login";
  $("codeBox").hidden = true;
  $("code").value = "";
  $("pass").autocomplete = name === "login" ? "current-password" : "new-password";
  if ($("googleBox")) $("googleBox").hidden = name === "forgot" || name === "reset";
  $("toJoin").hidden = name === "join" || name === "reset";
  $("toLogin").hidden = name === "login";
  $("toForgot").hidden = name !== "login";
}
$("toJoin").onclick = () => open("join");
$("toLogin").onclick = () => open("login");
$("toForgot").onclick = () => open("forgot");
$("see").onchange = () => { $("pass").type = $("see").checked ? "text" : "password"; };
$("doorForm").onsubmit = async (event) => {
  event.preventDefault();
  const mail = $("mail").value.trim(), password = $("pass").value, language = ar ? "ar" : "en", say = $("doorSay");
  say.textContent = "";
  if (view !== "reset" && !mail) return $("mail").focus();
  if (view !== "forgot" && !password) return $("pass").focus();
  busy($("enter"), true, t("One moment", "لحظة"));
  let after = null;
  try {
    if (view === "login") {
      const got = await call("login", { mail, password, code: $("code").value.trim(), language });
      if (got.second) { $("codeBox").hidden = false; after = () => $("code").focus(); } else after = settle;
    } else if (view === "join") { await call("join", { mail, password, language }); after = () => { $("pass").value = ""; say.textContent = t("Check your inbox. Press the link we sent you to finish.", "راجع بريدك واضغط الرابط الذي أرسلناه لتكمل."); }; }
    else if (view === "forgot") { await call("forgot", { mail, language }); after = () => { say.textContent = t("If that email has an account, a link is on its way.", "إن كان لهذا البريد حساب فالرابط في الطريق إليك."); }; }
    else { await call("reset", { token, password }); after = () => { $("pass").value = ""; open("login"); say.textContent = t("Your password is changed. Sign in with it.", "تغيرت كلمة مرورك. سجل الدخول بها."); }; }
  } catch (error) { say.textContent = error.message; }
  busy($("enter"), false);
  if (after) after();
};

// The room: saved papers and settings.
let mine = null;
const when = (seconds) => new Date(seconds * 1000).toLocaleString(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const DID = { in: t("Signed in", "تسجيل دخول"), opened: t("Account opened", "فتح الحساب"), password: t("Password changed", "تغيير كلمة المرور"), "second on": t("Two-step sign-in turned on", "تشغيل الدخول بخطوتين"), "second off": t("Two-step sign-in turned off", "إيقاف الدخول بخطوتين"), ended: t("Other devices signed out", "إخراج أجهزة أخرى") };
function draw() {
  $("door").hidden = true;
  $("room").hidden = false;
  $("whoami").textContent = mine.mail;
  document.querySelector(`[name=tongue][value=${mine.language}]`).checked = true;
  $("passwordState").textContent = mine.password ? t("Change it", "غيّرها") : t("You sign in with Google. You can add one.", "تدخل بحساب Google، ويمكنك إضافة كلمة مرور.");
  $("oldBox").hidden = !mine.password;
  for (const box of document.querySelectorAll(".pw")) box.hidden = !mine.password;
  $("secondState").textContent = mine.second ? t("On", "يعمل") : t("Off", "متوقف");
  $("secondOff").hidden = mine.second;
  $("secondStop").hidden = !mine.second;
  $("spareLeft").textContent = t(`It is on. You have ${mine.spare} spare codes left.`, `الدخول بخطوتين يعمل. الرموز الاحتياطية المتبقية: ${mine.spare}.`);
  $("noItems").hidden = mine.items.length > 0;
  $("items").replaceChildren(...mine.items.map((item) => {
    const li = make("li"), acts = make("div", "", "acts"), slot = make("span"), drop = make("button", t("Delete", "حذف"), "line small");
    let paper = null;
    slot.dataset.look = "line small";
    drop.type = "button";
    drop.onclick = async () => { drop.disabled = true; try { await call("items/drop", { id: item.id }); await settle(); } catch { drop.disabled = false; } };
    acts.append(slot, drop);
    const title = make("h3", item.title);
    title.dir = "auto";
    li.append(title, make("p", when(item.made), "quiet"), acts);
    Paper.menu(slot, item.title, async () => (paper ||= JSON.parse((await call(`items/${item.id}`)).body)), [], false);
    return li;
  }));
  $("sessions").replaceChildren(...mine.sessions.map((s) => {
    const li = make("li"), text = make("span", s.this ? t(`${s.device} (this one)`, `${s.device} (هذا الجهاز)`) : s.device);
    li.append(text, make("small", when(s.seen)));
    if (!s.this) { const end = make("button", t("Sign it out", "أخرجه"), "line small"); end.type = "button"; end.onclick = async () => { await call("sessions/end", { id: s.id }); settle(); }; li.append(end); }
    return li;
  }));
  $("endAll").hidden = mine.sessions.length < 2;
  $("events").replaceChildren(...mine.events.map((e) => { const li = make("li"); li.append(make("span", DID[e.what] || e.what), make("small", `${e.device}، ${when(e.at)}`.replace("،", ar ? "،" : ","))); return li; }));
}
async function settle() {
  try { mine = await call("me"); draw(); ours(); } catch (error) { mine = null; if (view !== "reset") open("login"); if (error.status !== 401) $(LETTERS ? "doorSay" : "googleSay").textContent = error.message; }
}
$("out").onclick = async () => { await call("logout", {}).catch(() => {}); location.href = base || "/"; };
$("endAll").onclick = async () => { await call("sessions/end", {}); settle(); };
for (const pick of document.querySelectorAll("[name=tongue]")) pick.onchange = async () => { await call("language", { language: pick.value }); $("tongueSay").textContent = t("Saved.", "حُفظ."); };
// Each small form does one thing and says how it went underneath.
function form(id, run) {
  $(id).onsubmit = async (event) => {
    event.preventDefault();
    const say = $(id).querySelector(".say"), button = $(id).querySelector("button:not([type=button])");
    say.textContent = "";
    button.disabled = true;
    try { await run(say); } catch (error) { say.textContent = error.what === "wrong" ? t("That is not your password.", "ليست كلمة مرورك.") : error.message; }
    button.disabled = false;
  };
}
form("passwordForm", async (say) => { await call("password", { password: $("old").value, new: $("new").value }); $("passwordForm").reset(); await settle(); say.textContent = t("Changed. Every other device was signed out.", "تغيرت، وخرجت كل الأجهزة الأخرى."); });
let proof = "";
form("secondStart", async () => { const got = await call("second/start", { password: $("secondPass").value }); proof = got.proof; $("qr").src = got.picture; $("key").textContent = got.secret.match(/.{1,4}/g).join(" "); $("secondStart").hidden = true; $("secondCode").hidden = false; $("proofCode").focus(); });
form("secondCode", async () => { const got = await call("second/on", { proof, code: $("proofCode").value }); $("spareCodes").textContent = got.spare.join("\n"); $("spare").hidden = false; $("secondCode").hidden = true; $("secondStart").hidden = false; $("secondStart").reset(); $("secondCode").reset(); await settle(); });
form("secondStop", async () => { await call("second/off", { password: $("stopPass").value, code: $("stopCode").value }); $("secondStop").reset(); $("spare").hidden = true; await settle(); });
form("goneForm", async (say) => { if (!$("goneSure").checked) { say.textContent = t("Tick the box first.", "ضع علامة في المربع أولاً."); return; } await call("delete", { password: $("gonePass").value }); location.href = base || "/"; });
$("spareCopy").onclick = () => copyFrom($("spareCopy"), $("spareCodes").textContent);

// Links from our letters carry their token after the #, which never reaches a server.
(async () => {
  const [, kind, given] = location.hash.match(/^#(confirm|reset)=([\w-]+)$/) || [];
  const failed = new URLSearchParams(location.search).get("google");  // read before the address is tidied
  history.replaceState(null, "", location.pathname);
  if (kind === "reset") { token = given; open("reset"); return; }
  if (kind === "confirm") { try { await call("confirm", { token: given }); } catch (error) { open("login"); $("doorSay").textContent = error.message; return; } }
  await settle();
  if (failed) $(LETTERS ? "doorSay" : "googleSay").textContent = t("Google sign-in did not finish. Try again.", "لم يكتمل الدخول بحساب Google. حاول مرة أخرى.");
})();

// Only the owner's account gets an answer here. Everyone else gets "not found" and sees nothing.
async function ours() {
  const reply = await fetch("/api/numbers", { cache: "no-store" }).catch(() => null);
  if (!reply || !reply.ok) return;
  const { counts, reports } = await reply.json(), since = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10), sums = new Map();
  for (const [day, what, n] of counts) { const s = sums.get(what) || [0, 0, 0]; s[2] += n; if (day > since(7)) s[1] += n; if (day === since(0)) s[0] += n; sums.set(what, s); }
  const table = make("table"), head = make("tr"), body = make("tbody");
  for (const name of [t("What", "الحدث"), t("Today", "اليوم"), t("7 days", "7 أيام"), t("All", "الكل")]) head.append(make("th", name));
  body.append(...[...sums].sort((a, b) => b[1][1] - a[1][1] || b[1][2] - a[1][2]).slice(0, 80).map(([what, s]) => { const row = make("tr"); row.append(make("td", what), ...s.map((n) => make("td", String(n)))); return row; }));
  const top = make("thead"); top.append(head); table.append(top, body);
  $("oursTable").replaceChildren(table);
  $("oursSay").textContent = t("Only you can see this. Pages opened and answers judged, never who or what they typed.", "لا يراها غيرك. الصفحات التي فُتحت والأحكام على الأجوبة، ولا شيء عمن كتب أو ماذا كتب.");
  $("oursReports").replaceChildren(...(reports.length ? reports.map(([at, tool, words]) => { const li = make("li"); const copy = make("button", t("Copy as a test", "انسخه كاختبار"), "line small"); copy.type = "button";
    copy.onclick = () => copyFrom(copy, JSON.stringify({ how: "reported", ask: words, law: "", n: 0, article: "", must: "" }, null, 1)); li.append(make("span", words), make("small", `${tool}, ${when(at)}`), copy); return li; }) : [make("li", t("None", "لا شيء"))]));
  $("ours").hidden = false;
}
