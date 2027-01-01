const part = (name, say, good) => { const li = make("li", "", good === null ? "rest" : good ? "good" : "bad"); li.append(make("b", name), make("span", say)); return li; };
(async () => {
  const began = performance.now();
  try {
    const [health, ai] = await Promise.all(["/health", "/api/status"].map(async (path) => { const reply = await fetch(path, { cache: "no-store" }); if (!reply.ok) throw new Error(); return reply.json(); }));
    const took = ((performance.now() - began) / 1000).toFixed(1), parts = [
      part(t("The website", "الموقع"), t(`Answered in ${took} seconds`, `أجاب في ${took} ثانية`), true),
      part(t("The laws", "الأنظمة"), ai.laws ? t(`${ai.laws} laws and regulations loaded`, `${ai.laws} نظاماً ولائحة جاهزة`) : t("Loading", "قيد التحميل"), ai.laws ? true : null),
      part(t("The AI", "الذكاء الاصطناعي"), ai.resting ? t("Resting until 11 in the morning, Riyadh time", "متوقف حتى الساعة 11 صباحاً بتوقيت الرياض") : ai.ai ? t("Reading", "يعمل") : t("Off", "متوقف"), ai.resting || !ai.ai ? null : true),
      part(t("Faults in the last hour", "أعطال الساعة الأخيرة"), health.faults ? t(`${health.faults}. We have been told.`, `${health.faults}، وقد وصلنا التنبيه.`) : t("None", "لا شيء"), !health.faults)];
    if ("accounts" in health) parts.splice(2, 0, part(t("Accounts", "الحسابات"), health.accounts ? t("Working", "تعمل") : t("Not reachable", "لا يمكن الوصول إليها"), health.accounts));
    $("parts").replaceChildren(...parts);
    $("sum").textContent = parts.some((p) => p.className === "bad") ? t("Something is wrong", "هناك خلل") : parts.some((p) => p.className === "rest") ? t("Working, with the AI resting", "يعمل، والذكاء الاصطناعي متوقف الآن") : t("Everything is working", "كل شيء يعمل");
  } catch { $("sum").textContent = t("We cannot reach our own server", "لا يمكننا الوصول إلى خادمنا"); }
})();
