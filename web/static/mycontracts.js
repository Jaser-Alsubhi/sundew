let list = [], stamps = {};
try { list = JSON.parse(localStorage.getItem("contracts")) || []; } catch { /* storage is off */ }
const keep = () => { try { localStorage.setItem("contracts", JSON.stringify(list)); } catch { /* storage is off */ } };
const daysTo = (day) => Math.ceil((new Date(`${day}T00:00`) - Date.now()) / 86400000);
const coming = (c) => (c.dates || []).filter((d) => daysTo(d.day) >= 0).sort((a, b) => (a.day < b.day ? -1 : 1))[0];
const moved = (c) => Object.entries(c.laws || {}).filter(([name, stamp]) => stamp && stamps[name] && stamps[name] !== stamp).map(([name]) => name);
const inDays = (n) => (n === 0 ? t("today", "اليوم") : n === 1 ? t("tomorrow", "غداً") : t(`in ${n} days`, `بعد ${arDays(n)}`));
const fate = (c) => t(`${c.breaks} breaking the law, ${c.care} to watch`, `${c.breaks} مخالف للنظام، و${c.care} للانتباه`);

function draw() {
  $("none").hidden = list.length > 0;
  $("acts").hidden = !list.length;
  const sorted = [...list].sort((a, b) => ((coming(a) || {}).day || "9").localeCompare((coming(b) || {}).day || "9") || b.score - a.score), hit = list.filter((c) => moved(c).length);
  $("news").hidden = !hit.length;
  $("news").textContent = t(`A law behind ${hit.length === 1 ? `“${hit[0].name}”` : `${hit.length} of your contracts`} has changed since you checked. Check again.`, `تغيّر نظام يخص ${hit.length === 1 ? `«${hit[0].name}»` : `${hit.length} من عقودك`} منذ فحصها. افحصها من جديد.`);
  $("list").replaceChildren(...sorted.map((c) => {
    const li = make("li"), name = make("input"), next = coming(c), laws = moved(c), acts = make("div", "", "acts"), again = make("a", t("Check it again", "افحصه من جديد"), "line small"), drop = make("button", t("Remove", "أزله"), "line small");
    Object.assign(name, { value: c.name, maxLength: 90, dir: "auto", className: "name" });
    name.setAttribute("aria-label", t("Name of the contract", "اسم العقد"));
    name.onchange = () => { c.name = name.value.trim() || c.name; keep(); draw(); };
    li.append(name, make("p", fate(c)));
    if (next) { const p = make("p", t(`${westernDay(new Date(`${next.day}T00:00`))}, ${inDays(daysTo(next.day))}`, `${westernDay(new Date(`${next.day}T00:00`))}، ${inDays(daysTo(next.day))}`), daysTo(next.day) < 60 ? "due" : ""), say = make("p", next.say, "quiet"); say.dir = "auto"; li.append(p, say); }
    if (laws.length) li.append(make("p", `${t("Changed since", "تغيّر بعده")}: ${laws.join(ar ? "، " : ", ")}`, "due"));
    li.append(make("p", `${t("Checked on", "فُحص في")} ${westernDay(new Date(c.when))}`, "quiet"));
    again.href = `${base}/check`;
    drop.type = "button";
    drop.onclick = () => { if (!drop.dataset.sure) { drop.dataset.sure = "1"; drop.textContent = t("Press again to remove", "اضغط مرة أخرى للإزالة"); return; } list = list.filter((x) => x !== c); keep(); draw(); };
    acts.append(again, drop);
    li.append(acts);
    return li;
  }));
}
// One page for the manager: what ends soon, what is risky, what the law changed.
Paper.menu($("get"), t("contracts report", "تقرير العقود"), () => {
  const near = list.filter((c) => coming(c) && daysTo(coming(c).day) <= 90), risky = list.filter((c) => c.breaks).sort((a, b) => b.score - a.score), hit = list.filter((c) => moved(c).length), part = (title, rows) => [{ t: "h2", x: title }, ...(rows.length ? rows : [t("None", "لا شيء")]).map((x) => ({ t: "p", x }))];
  return { dir: ar ? "rtl" : "ltr", blocks: [{ t: "h1", x: t("Contracts report", "تقرير العقود") }, { t: "small", x: `${today()}. ${t(`${list.length} contracts`, `عدد العقود: ${list.length}`)}` },
    ...part(t("Dates in the next 90 days", "مواعيد خلال 90 يوماً"), near.sort((a, b) => (coming(a).day < coming(b).day ? -1 : 1)).map((c) => `${c.name}: ${westernDay(new Date(`${coming(c).day}T00:00`))}. ${coming(c).say}`)),
    ...part(t("Terms that break the law", "بنود تخالف النظام"), risky.map((c) => `${c.name}: ${fate(c)}`)),
    ...part(t("A law changed since the check", "تغيّر نظام بعد الفحص"), hit.map((c) => `${c.name}: ${moved(c).join(ar ? "، " : ", ")}`)),
    { t: "small", x: t("Made with Sundew. It helps you read and is not a lawyer.", "أُعد بواسطة Sundew. يساعدك على القراءة وليس محامياً.") }] };
}, [], false);

const logo = () => { try { return JSON.parse(localStorage.getItem("logo")); } catch { return null; } };
function showLogo() {
  const own = logo();
  $("noLogo").hidden = !own;
  $("logoShow").replaceChildren(...(own ? [Object.assign(new Image(), { src: own.url, alt: t("Your logo", "شعارك"), height: 60 })] : []));
}
$("logo").onchange = async () => {
  const picked = $("logo").files[0];
  $("logo").value = "";
  if (!picked) return;
  const image = new Image(), reader = new FileReader();
  reader.onload = async () => {
    image.src = reader.result;
    try { await image.decode(); } catch { window.toast(t("That picture could not be opened.", "تعذر فتح هذه الصورة.")); return; }
    const k = Math.min(1, 600 / (image.naturalWidth || 600), 300 / (image.naturalHeight || 300)), c = make("canvas");
    c.width = Math.max(1, Math.round((image.naturalWidth || 600) * k)); c.height = Math.max(1, Math.round((image.naturalHeight || 300) * k));
    const pen = c.getContext("2d");
    pen.fillStyle = "#fff"; pen.fillRect(0, 0, c.width, c.height); pen.drawImage(image, 0, 0, c.width, c.height);
    try { localStorage.setItem("logo", JSON.stringify({ url: c.toDataURL("image/jpeg", 0.9), w: c.width, h: c.height })); } catch { window.toast(t("Your browser did not let us keep it.", "لم يسمح المتصفح بحفظه.")); }
    showLogo();
  };
  reader.readAsDataURL(picked);
};
$("noLogo").onclick = () => { localStorage.removeItem("logo"); showLogo(); };
showLogo();
draw();
if (list.length) fetch("/api/stamps").then((r) => r.json()).then((got) => { stamps = got; draw(); }).catch(() => {});
