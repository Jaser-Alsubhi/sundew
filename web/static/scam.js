const STAMP = { scam: [t("Almost surely a scam", "احتيال شبه مؤكد"), "no"], doubt: [t("Do not trust it yet", "لا تثق بها بعد"), "half"], quiet: [t("No warning sign found", "لم نجد علامة تحذير"), "none"] };
const LINK = { gov: t("This address pretends to be a government site. Real ones end in .gov.sa", "هذا العنوان يتظاهر بأنه موقع حكومي، والمواقع الحكومية تنتهي بـ gov.sa"), name: t("The message uses a known name, but the link goes somewhere else", "الرسالة تستخدم اسماً معروفاً لكن الرابط يذهب إلى مكان آخر"), short: t("A shortened link hides where it really goes", "الرابط المختصر يخفي وجهته الحقيقية") };
takesFiles($("text"), $("file"), $("say"));
$("f").onsubmit = (event) => {
  event.preventDefault();
  const text = $("text").value.trim();
  if (text.length < 20) { $("say").textContent = t("Paste the whole message.", "الصق الرسالة كاملة."); return; }
  $("out").hidden = true;
  work($("go"), t("Looking for the tricks", "نبحث عن الحيل"), $("say"), async () => {
    const r = await post("/api/scam", { text, language: LANG }), [word, cls] = STAMP[r.verdict];
    $("stamp").textContent = word;
    $("stamp").className = `stamp ${cls}`;
    $("answer").textContent = r.verdict === "quiet" ? t("That does not make it safe. If it asks for a code, a card or a transfer, stop.", "هذا لا يعني أنها آمنة. إن طلبت رمزاً أو بطاقة أو تحويلاً فتوقف.") : r.say;
    $("list").replaceChildren(...[...r.links.map((l) => [l.quote, LINK[l.kind]]), ...r.signs.map((s) => [s.quote, s.why])].map(([words, why]) => { const li = make("li"), q = make("blockquote", words); q.dir = "auto"; li.append(q, make("p", why)); return li; }));
    bullets("todo", [r.check, ...(r.verdict === "quiet" ? [] : [t("Do not open the link, reply or call the number in it.", "لا تفتح الرابط ولا ترد ولا تتصل بالرقم الذي فيها."), t("Forward the message, with the number, to 330330.", "أعد إرسال الرسالة مع الرقم إلى 330330.")]), t("Never give anyone a code that arrives on your phone.", "لا تعطِ أحداً رمزاً يصل إلى جوالك.")].filter(Boolean));
    unfold($("out"));
  });
};
