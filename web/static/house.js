const STATE = { broken: [t("Against your rule", "يخالف قاعدتكم"), "over"], unsure: [t("Read this one yourself", "راجعوا هذه بأنفسكم"), "soon"], silent: [t("The contract does not say", "لم يذكره العقد"), "soon"], kept: [t("Follows it", "يلتزم بها"), ""] };
let shown = [];
try { const kept = localStorage.getItem("rules"); if (kept && !$("rules").value) $("rules").value = kept; } catch { /* storage is off */ }
$("rules").addEventListener("input", () => { try { localStorage.setItem("rules", $("rules").value); } catch { /* storage is off */ } });
const parts = () => $("rules").value.split("\n").map((l) => l.trim()).filter((l) => l.length > 3).slice(0, 30).map((l) => { const [rule, ...own] = l.split(/\s*(?:=>|←)\s*/); return { rule, own: own.join(" ").trim() }; });
$("f").onsubmit = async (event) => {
  event.preventDefault();
  const rules = parts(), text = $("first").value.trim();
  if (!rules.length || text.length < 40) { $("say").textContent = rules.length ? t("Put the contract in the second box.", "ضعوا العقد في الخانة الثانية.") : t("Write at least one rule.", "اكتبوا قاعدة واحدة على الأقل."); $(rules.length ? "first" : "rules").focus(); return; }
  try { localStorage.setItem("rules", $("rules").value); } catch { /* storage is off */ }
  busy($("go"), true, t("Reading", "نقرأ"));
  $("say").textContent = "";
  $("out").hidden = true;
  try {
    const data = await post("/api/house", { text, rules: rules.map((r) => r.rule), language: ar ? "ar" : "en" }), order = Object.keys(STATE), n = (s) => data.rules.filter((r) => r.state === s).length;
    shown = data.rules.map((r, i) => ({ ...r, own: rules[i].own })).sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state));
    $("verdict").textContent = n("broken") ? t(`${n("broken")} against your rules, ${n("silent")} not mentioned`, `${n("broken")} يخالف قواعدكم، و${n("silent")} لم يُذكر`) : n("silent") || n("unsure") ? t(`Nothing against your rules, ${n("silent")} not mentioned`, `لا شيء يخالف قواعدكم، و${n("silent")} لم يُذكر`) : t("It follows every rule", "يلتزم بكل القواعد");
    $("points").replaceChildren(...shown.map((r) => {
      const box = make("article", "", "card-past"), h = make("h3", r.rule);
      h.dir = "auto";
      box.append(make("p", STATE[r.state][0], `verdict ${STATE[r.state][1]}`), h);
      if (r.why) { const p = make("p", r.why); p.dir = "auto"; box.append(p); }
      if (r.quote) box.append(quote(t("The contract says", "يقول العقد"), r.quote, r.state === "broken" ? "bad" : ""));
      if (r.own && r.state !== "kept") { const copy = make("button", t("Copy it", "انسخها"), "line small"); copy.type = "button"; copy.onclick = () => copyFrom(copy, r.own); box.append(quote(t("Your approved wording", "صياغتكم المعتمدة"), r.own, "good"), copy); }
      return box;
    }));
    $("out").hidden = false;
    $("out").focus({ preventScroll: true });
    $("out").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  } catch (error) { $("say").textContent = error.message; }
  busy($("go"), false);
};
Paper.menu($("get"), t("our rules check", "فحص قواعدنا"), () => ({ dir: ar ? "rtl" : "ltr", blocks: [{ t: "h1", x: $("verdict").textContent }, { t: "small", x: today() }, ...shown.flatMap((r) => [{ t: "h2", x: r.rule }, { t: "p", x: `${STATE[r.state][0]}. ${r.why}` }, ...(r.quote ? [{ t: "small", x: `${t("The contract says", "يقول العقد")}: ${r.quote}` }] : []), ...(r.own && r.state !== "kept" ? [{ t: "p", x: `${t("Use instead", "البديل")}: ${r.own}` }] : [])])] }), [], false);
