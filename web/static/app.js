const SAID = { silent: t("The policy never mentions it", "لا تذكره السياسة"), named: t("The policy mentions it", "تذكره السياسة"), seen: t("No policy could be read to compare it with", "لم نتمكن من قراءة السياسة للمقارنة") };
let text = "";
$("f").onsubmit = async (event) => {
  event.preventDefault();
  if (!$("url").value.trim()) { $("url").focus(); return; }
  busy($("go"), true, t("Comparing", "نقارن"));
  $("out").hidden = true;
  $("say").textContent = "";
  try {
    const data = await post("/api/app", { url: $("url").value.trim() }), silent = data.kinds.filter((k) => k.status === "silent").length;
    text = data.text;
    $("sum").textContent = `${data.app || t("This app", "هذا التطبيق")}: ${data.policy ? t(`${silent} of ${data.kinds.length} kinds of data missing from the policy`, `${silent} من ${data.kinds.length} أنواع بيانات لا تذكرها السياسة`) : t("no policy could be read", "لم نتمكن من قراءة السياسة")}`;
    $("where").textContent = data.policy ? `${t("Policy", "السياسة")}: ${data.policy}` : "";
    $("list").replaceChildren(...data.kinds.map((k) => { const item = make("li", "", `item ${k.status}`); item.append(make("h4", ar ? k.name_ar : k.name), make("p", SAID[k.status], "verdict")); return item; }));
    $("full").hidden = text.length < 100;
    $("out").hidden = false;
  } catch (error) { $("say").textContent = error.message; }
  busy($("go"), false);
};
$("full").onclick = () => { sessionStorage.setItem("draft", text); sessionStorage.setItem("go", "1"); location.href = `${base}/policy`; };
