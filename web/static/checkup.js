const items = JSON.parse($("items").textContent), pick = (i, key) => (ar ? i[`${key}_ar`] : i[key]);
let last;
function draw() {
  const staff = Number($("staff").value), has = { staff: staff > 0, large: staff >= 25, foreign: staff > 0 && $("has-foreign").checked, company: $("has-company").checked, data: $("has-data").checked, online: $("has-online").checked, camera: $("has-camera").checked };
  $("has-foreign").parentElement.hidden = !staff;
  const answers = {};
  for (const box of document.querySelectorAll(".yesno")) {
    box.hidden = !Checkup.applies({ need: box.dataset.need }, has);
    const on = box.querySelector(":checked");
    if (on) answers[box.dataset.id] = on.value;
  }
  for (const group of document.querySelectorAll(".ask-group")) group.hidden = !group.querySelector(".yesno:not([hidden])");
  const r = last = Checkup.result(items, has, answers), left = r.asked - r.told;
  $("score").textContent = r.score === null ? "" : `${r.score}%`;
  $("score").classList.toggle("late", r.score !== null && r.score < 60);
  $("say").textContent = r.score === null ? t(`${r.asked} questions. Start anywhere.`, `${r.asked} سؤالاً. ابدأ من أي مكان.`) : left ? t(`${left} to go. ${r.fix.length ? `${r.fix.length} to fix so far.` : "Nothing to fix so far."}`, `بقي ${left}. ${r.fix.length ? `${r.fix.length} تحتاج إلى إصلاح حتى الآن.` : "لا شيء يحتاج إلى إصلاح حتى الآن."}`)
    : r.fix.length ? t(`${r.fix.length} to fix. Start at the top.`, `${r.fix.length} تحتاج إلى إصلاح. ابدأ من الأعلى.`) : t("Nothing missing among these. Check again when something changes.", "لا ينقصك شيء من هذه. أعد الفحص عند أي تغيير.");
  $("keep").hidden = !r.fix.length;
  $("sofar").textContent = r.score === null ? "" : `${r.score}%${ar ? "، " : ", "}${$("say").textContent}`;
  $("steps").replaceChildren(...r.fix.map((i) => {
    const li = record([pick(i, "fix"), answers[i.id] === "unsure" ? t("You were not sure, so find out first.", "لم تكن متأكداً، فتحقق أولاً.") : "", pick(i, "law")]);
    if (answers[i.id] !== "unsure") li.children[1].remove();
    if (pick(i, "risk")) li.insertBefore(make("p", pick(i, "risk"), "cost"), li.lastElementChild);
    if (i.tool) { const a = make("a", pick(i, "tool"), "line small"); a.textContent = ar ? i.tool_ar : i.tool_en; a.href = base + i.tool; li.append(a); }
    return li;
  }));
  try { sessionStorage.setItem("checkup", JSON.stringify(answers)); } catch { /* storage is off */ }
}
try { for (const [id, v] of Object.entries(JSON.parse(sessionStorage.getItem("checkup") || "{}"))) { const input = document.querySelector(`[name="${CSS.escape(id)}"][value="${CSS.escape(v)}"]`); if (input) input.checked = true; } } catch { /* storage is off */ }
Paper.menu($("get"), t("company to-do list", "قائمة إصلاح المنشأة"), () => ({ dir: ar ? "rtl" : "ltr", blocks: [{ t: "h1", x: t("What to fix first", "ما يجب إصلاحه أولاً") }, { t: "p", x: `${last.score}%` },
  ...last.fix.flatMap((i, n) => [{ t: "h2", x: `${n + 1}. ${pick(i, "fix")}` }, ...(pick(i, "risk") ? [{ t: "p", x: pick(i, "risk") }] : []), { t: "small", x: pick(i, "law") }])] }));
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
draw();
