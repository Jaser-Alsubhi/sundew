const STAMP = { true: [t("True", "صحيح"), "yes"], false: [t("Not true", "غير صحيح"), "no"], partly: [t("Half true", "نصف الحقيقة"), "half"], unknown: [t("The law we have does not settle it", "لا تحسمه الأنظمة التي لدينا"), "none"] };
let last;
for (const b of document.querySelectorAll("[data-try]")) b.onclick = () => { $("text").value = b.dataset.try; $("f").requestSubmit(); };
$("f").onsubmit = async (event) => {
  event.preventDefault();
  const text = $("text").value.trim();
  if (text.length < 8) { $("say").textContent = t("Write the claim first.", "اكتب ما سمعت أولاً."); return; }
  $("say").textContent = "";
  $("out").hidden = true;
  busy($("go"), true, t("Looking it up", "نبحث في الأنظمة"));
  try {
    const r = last = { ...await post("/api/claim", { text }), claim: text }, [word, cls] = STAMP[r.verdict];
    $("stamp").textContent = word;
    $("stamp").className = `stamp ${cls}`;
    $("answer").textContent = r.say || t("That does not make it true or false. Ask whoever said it where it is written.", "هذا لا يعني أنه صحيح أو خاطئ. اسأل من قاله أين كُتب.");
    $("law").replaceChildren(...(r.quote ? [quote(`${r.law_title}${ar ? "،" : ","} ${r.article}`, r.quote, "law")] : []));
    $("why").textContent = r.why;
    $("read").hidden = !r.law;
    $("read").href = `${base}/laws/${r.law}`;
    $("share").hidden = !r.law;
    $("out").hidden = false;
    $("out").focus({ preventScroll: true });
    $("out").scrollIntoView({ block: "nearest" });
  } catch (error) { $("say").textContent = error.message; }
  busy($("go"), false);
};
$("share").onclick = async () => {
  const text = `“${last.claim}”\n${STAMP[last.verdict][0]}. ${last.say}\n${last.law_title}${ar ? "،" : ","} ${last.article}\n${location.origin}${base}/is-it-true`;
  if (navigator.share) { try { await navigator.share({ text }); } catch { /* closed without sending */ } } else copyFrom($("share"), text);
};
