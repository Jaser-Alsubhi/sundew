const plainer = (s) => s.replace(/[\u064b-\u065f\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
const rows = [...document.querySelectorAll("#list li")].map((li) => ({ li, group: li.dataset.group, sar: (li.dataset.sar || "").split(",").filter(Boolean).map(Number), text: plainer(`${li.querySelector("p").textContent} ${li.querySelector("small").textContent} ${li.dataset.also} ${li.dataset.group}`.toLowerCase()), share: li.dataset.share, sum: li.querySelector("b") }));
let most = 15;
function draw() {
  const city = Number($("city").value), group = $("group").value, wanted = plainer($("q").value.toLowerCase()).split(/\s+/).map((w) => w.replace(/^ال/, "")).filter(Boolean);
  let n = 0;
  for (const r of rows) {
    const fits = !(group && r.group !== group) && wanted.every((w) => r.text.includes(w));
    n += fits;
    r.li.hidden = !fits || n > most;
    r.sum.textContent = r.share || (r.sar.length ? sar(r.sar[city - 1]) : `${sar(5000)} ${t("to", "إلى")} ${sar(100000)}`);
  }
  more.hidden = n <= most;
  more.textContent = t(`Show more (${n - most} left)`, `اعرض المزيد (بقي ${n - most})`);
  $("count").textContent = n ? t(`${n} ${n === 1 ? "fine" : "fines"}`, counted(n, "مخالفة واحدة", "مخالفتان", "مخالفات", "مخالفة")) : t("Nothing matches. Try one simpler word.", "لا نتائج. جرّب كلمة أبسط.");
}
for (const id of ["city", "group", "q"]) $(id).addEventListener("input", () => { most = 15; draw(); });
const more = make("button", "", "line");
more.type = "button";
more.onclick = () => { most += 40; draw(); };
$("list").after(more);
draw();
