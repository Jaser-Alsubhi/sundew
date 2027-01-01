const picks = [...document.querySelectorAll(".chips [data-who]")], rows = [...document.querySelectorAll("#list li")];
function draw() {
  const mine = picks.filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.who);
  let n = 0;
  for (const li of rows) { li.hidden = !li.dataset.who.split(" ").some((w) => mine.includes(w)); n += !li.hidden; }
  $("count").textContent = !mine.length ? t("Pick one or more.", "اختر واحداً أو أكثر.") : n === 1 ? t("One change touches you", "تغيير واحد يعنيك") : t(`${n} changes touch you`, `${counted(n, "", "تغييران يعنيانك", "تغييرات تعنيك", "تغييراً يعنيك")}`);
  try { localStorage.setItem("iam", mine.join(" ")); } catch { /* storage is off */ }
}
for (const b of picks) b.onclick = () => { b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"); draw(); };
try { for (const w of (localStorage.getItem("iam") || "").split(" ")) { const b = picks.find((x) => x.dataset.who === w); if (b) b.setAttribute("aria-pressed", "true"); } } catch { /* storage is off */ }
draw();
