// Arabic is typed in many ways, so letters that look alike are treated as the same letter.
const plainer = (s) => s.replace(/[\u064b-\u065f\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").trim();
const rows = [...document.querySelectorAll("#shelf li")].map((li) => [li, plainer(li.textContent)]);
const FIRST = 24, more = make("button", "", "line");
let most = FIRST;
more.type = "button";
more.onclick = () => { most += 100; draw(); };
$("shelf").after(more);
function draw() {
  const wanted = plainer($("q").value).split(/\s+/).filter(Boolean);
  let n = 0;
  for (const [li, name] of rows) { const fits = wanted.every((w) => name.includes(w)); n += fits; li.hidden = !fits || n > most; }
  more.hidden = n <= most;
  more.textContent = t(`Show more (${n - most} left)`, `اعرض المزيد (بقي ${n - most})`);
  $("count").textContent = !wanted.length ? "" : n ? t(`${n} found`, `وجدنا ${n}`) : t("No law has that name. Ask Sundew can search inside them.", "لا يوجد نظام بهذا الاسم. يمكن لـ Ask Sundew البحث داخلها.");
}
$("q").oninput = () => { most = FIRST; draw(); };
document.querySelector("[role=search]").onsubmit = (event) => event.preventDefault();
draw();
