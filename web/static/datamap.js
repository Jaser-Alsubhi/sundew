// The fields are the ones Article 33(5) of the Implementing Regulation asks for.
const FIELDS = [["purpose", t("What is the data used for?", "ما الغرض من البيانات؟"), t("Delivering orders", "توصيل الطلبات")], ["basis", t("Legal basis", "المسوغ النظامي"), t("Agreement with the customer", "اتفاق مع العميل")], ["people", t("Whose data is it?", "بيانات من؟"), t("Customers", "العملاء")],
  ["data", t("What kind of data?", "ما نوع البيانات؟"), t("Name, mobile, address", "الاسم والجوال والعنوان")], ["keep", t("How long is it kept?", "كم تُحفظ؟"), t("Two years", "سنتان")], ["who", t("Who receives it?", "من يستلمها؟"), t("Delivery company", "شركة التوصيل")],
  ["abroad", t("Does it leave the Kingdom? Where, and on what basis?", "هل تخرج من المملكة؟ إلى أين وبأي مسوغ؟"), t("No", "لا")], ["guard", t("How is it protected?", "كيف تُحمى؟"), t("Encryption, limited access", "التشفير وتقييد الوصول")]];
let record = { company: "", officer: "", rows: [] };
try { record = JSON.parse(localStorage.getItem("datamap")) || record; } catch { /* storage is off */ }
const keep = () => { try { localStorage.setItem("datamap", JSON.stringify(record)); } catch { /* storage is off */ } };
for (const [id, label, sample] of FIELDS) {
  const input = Object.assign(make("input"), { id, autocomplete: "off", placeholder: sample, dir: "auto" }), name = make("label", label);
  name.htmlFor = id;
  $("fields").append(name, input);
}
for (const id of ["company", "officer"]) { $(id).value = record[id]; $(id).oninput = () => { record[id] = $(id).value; keep(); }; }

function draw() {
  $("empty").textContent = record.rows.length ? "" : t("Nothing here yet. Fill in the first purpose.", "لا شيء بعد. ابدأ بأول غرض.");
  $("sheet").disabled = $("word").disabled = !record.rows.length;
  $("rows").replaceChildren(...record.rows.map((row, i) => {
    const item = make("li"), list = make("dl"), drop = make("button", t("Remove", "حذف"), "line small");
    for (const [id, label] of FIELDS.slice(1)) list.append(make("dt", label.replace(/[?؟].*$/, "")), make("dd", row[id] || "-", row[id] ? "" : "gap"));
    drop.type = "button";
    drop.onclick = () => { record.rows.splice(i, 1); keep(); draw(); };
    item.append(make("h3", row.purpose), list, drop);
    return item;
  }));
}
$("head").onsubmit = (event) => {
  event.preventDefault();
  if (!$("purpose").value.trim()) { $("purpose").focus(); return; }
  record.rows.push(Object.fromEntries(FIELDS.map(([id]) => [id, $(id).value.trim()])));
  for (const [id] of FIELDS) $(id).value = "";
  keep();
  draw();
  $("purpose").focus();
};
const top3 = () => [[t("Company", "الشركة"), record.company], [t("Data protection officer", "مسؤول حماية البيانات"), record.officer || t("None appointed", "لم يُعيَّن")], [t("Date", "التاريخ"), today()]];
// A cell that starts like a formula would run in Excel, so it gets a quote mark in front.
const cell = (v) => `"${String(v || "").replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
$("sheet").onclick = () => save("data-map.csv", "text/csv", [...top3(), [], FIELDS.map((f) => f[1]), ...record.rows.map((r) => FIELDS.map(([id]) => r[id]))].map((r) => r.map(cell).join(",")).join("\r\n"));
$("word").onclick = () => save("data-map.doc", "application/msword", wordPage(`<h1>${t("Record of personal data processing", "سجل أنشطة معالجة البيانات الشخصية")}</h1>${top3().map(([a, b]) => `<p><b>${a}:</b> ${safe(b)}</p>`).join("")}<table border="1" cellpadding="6" style="border-collapse:collapse"><tr>${FIELDS.map((f) => `<th>${f[1]}</th>`).join("")}</tr>${record.rows.map((r) => `<tr>${FIELDS.map(([id]) => `<td>${safe(r[id])}</td>`).join("")}</tr>`).join("")}</table>`));
draw();
