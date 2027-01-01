const plainer = (s) => s.replace(/[\u064b-\u065f\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
const rows = [...document.querySelectorAll("#list li")].map((li) => ({ li, group: li.dataset.group, sar: (li.dataset.sar || "").split(",").filter(Boolean).map(Number), text: plainer(`${li.querySelector("p").textContent} ${li.dataset.group}`), sum: li.querySelector("b") }));
function draw() {
  const city = Number($("city").value), group = $("group").value, wanted = plainer($("q").value).split(/\s+/).map((w) => w.replace(/^ال/, "")).filter(Boolean);
  let n = 0;
  for (const r of rows) {
    r.li.hidden = (group && r.group !== group) || !wanted.every((w) => r.text.includes(w));
    n += !r.li.hidden;
    r.sum.textContent = r.sar.length ? sar(r.sar[city - 1]) : t("See the page", "انظر الصفحة");
    r.sum.classList.toggle("none", !r.sar.length);
  }
  $("count").textContent = n ? t(`${n} ${n === 1 ? "fine" : "fines"}`, counted(n, "مخالفة واحدة", "مخالفتان", "مخالفات", "مخالفة")) : t("Nothing matches. Try one simpler word.", "لا نتائج. جرب كلمة أبسط.");
}
for (const id of ["city", "group", "q"]) $(id).addEventListener("input", draw);
draw();
