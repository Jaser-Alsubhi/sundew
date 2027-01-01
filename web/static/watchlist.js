// Each site keeps its last two results, so a change shows as a difference.
let sites = [], running = false;
try { sites = JSON.parse(localStorage.getItem("watchlist")) || []; } catch { /* storage is off */ }
const keep = () => { try { localStorage.setItem("watchlist", JSON.stringify(sites)); } catch { /* storage is off */ } };
const COLUMNS = ["breaks", "missing", "hidden"];
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

function draw() {
  $("rows").replaceChildren(...sites.map((site) => {
    const row = make("tr"), now = site.now, name = make("td"), link = make("a", site.url), last = make("td"), drop = make("button", t("Remove", "حذف"), "link");
    link.href = `${base}/policy?check=${encodeURIComponent(site.url)}`;
    link.dir = "ltr";
    name.append(link);
    row.append(name);
    for (const key of COLUMNS) {
      const cell = make("td", now && !now.problem ? String(now[key]) : "-", now && now[key] ? "num hot" : "num");
      const change = now && site.before && !now.problem && !site.before.problem ? now[key] - site.before[key] : 0;
      if (change) cell.append(make("small", ` ${change > 0 ? "+" : ""}${change}`, change > 0 ? "up" : "down"));
      row.append(cell);
    }
    last.textContent = site.busy ? t("Checking", "جارٍ الفحص") : now ? now.problem || now.when : t("Not yet", "لم يُفحص");
    drop.type = "button";
    drop.onclick = () => { sites = sites.filter((s) => s !== site); keep(); draw(); };
    const end = make("td");
    end.append(drop);
    row.append(last, end);
    return row;
  }));
  $("all").disabled = running || !sites.length;
  $("sheet").disabled = !sites.some((s) => s.now);
}

async function check(site) {
  site.busy = true;
  draw();
  let now;
  try {
    const seen = await post("/api/site", { url: site.url });
    if (!seen.text) now = { problem: t("No policy could be read", "لم نتمكن من قراءة السياسة") };
    else {
      const found = await post("/api/audit", { text: seen.text });
      if (found.mode !== "ai") throw new Error(t("The AI was busy, try again", "الذكاء الاصطناعي مشغول، حاول لاحقاً"));
      now = { breaks: found.conflicts.length, missing: found.findings.filter((f) => f.status === "missing").length, hidden: seen.does.filter((d) => d.kind === "service" && d.status === "silent").length, when: today() };
    }
  } catch (error) { now = { problem: error.message }; }
  if (!now.problem && site.now && !site.now.problem) site.before = site.now;
  site.now = now;
  delete site.busy;
  keep();
  draw();
}

$("f").onsubmit = (event) => {
  event.preventDefault();
  const url = $("url").value.trim().replace(/^https?:\/\//, "").replace(/\/$/, "");
  if (!/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(url)) { $("say").textContent = t("That does not look like a website.", "لا يبدو هذا موقعاً."); return; }
  $("say").textContent = "";
  $("url").value = "";
  if (!sites.some((s) => s.url === url) && sites.length < 30) sites.push({ url });
  keep();
  draw();
};
$("all").onclick = async () => {
  running = true;
  for (const site of [...sites]) { await check(site); await wait(12500); }  // the server allows ten requests a minute
  running = false;
  draw();
};
$("sheet").onclick = () => save("sundew-websites.csv", "text/csv", [[t("Website", "الموقع"), t("Breaks the law", "يخالف النظام"), t("Missing", "ناقص"), t("Trackers not admitted", "خدمات لا تذكرها السياسة"), t("Last check", "آخر فحص")], ...sites.map((s) => [s.url, ...COLUMNS.map((c) => (s.now && !s.now.problem ? s.now[c] : "")), s.now ? s.now.problem || s.now.when : ""])].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n"));
for (const s of sites) delete s.busy;
draw();
