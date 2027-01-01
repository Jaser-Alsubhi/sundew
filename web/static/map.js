const sky = $("sky"), pen = sky.getContext("2d"), INK = getComputedStyle(document.documentElement), color = (name) => INK.getPropertyValue(name).trim();
const plainer = (s) => s.replace(/[\u064b-\u065f\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").trim();
const fieldName = Object.fromEntries([...$("field").options].map((o) => [o.value, o.textContent]));
let map, out, into, view = { x: 0, y: 0, k: 1 }, chosen = -1, over = -1, waiting = false;
const redraw = () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; draw(); }); } };

function fit(box) {
  const w = sky.clientWidth, h = sky.clientHeight, k = Math.min(w / box.w, h / box.h);
  view = { k, x: (w - box.w * k) / 2 - box.x * k, y: (h - box.h * k) / 2 - box.y * k };
  redraw();
}
const round = (dots, room) => { const x = dots.map((d) => d[3]), y = dots.map((d) => d[4]), a = Math.min(...x) - room, b = Math.min(...y) - room; return { x: a, y: b, w: Math.max(...x) + room - a, h: Math.max(...y) + room - b }; };
const all = () => fit({ x: 0, y: 0, w: map.wide, h: map.tall });
function size() {
  const dense = Math.min(devicePixelRatio || 1, 2);
  sky.width = sky.clientWidth * dense;
  sky.height = sky.clientHeight * dense;
  redraw();
}

function draw() {
  const dense = sky.width / sky.clientWidth, { x, y, k } = view, now = over >= 0 ? over : chosen, field = $("field").value;
  const near = now < 0 ? null : new Set([now, ...out[now], ...into[now]]);
  pen.setTransform(dense, 0, 0, dense, 0, 0);
  pen.clearRect(0, 0, sky.clientWidth, sky.clientHeight);
  pen.setTransform(dense * k, 0, 0, dense * k, dense * x, dense * y);
  pen.lineWidth = 0.7 / k;
  pen.strokeStyle = color("--edge");
  pen.globalAlpha = now < 0 ? 0.55 : 0.16;
  pen.beginPath();
  for (const [a, b] of map.links) { pen.moveTo(map.laws[a][3], map.laws[a][4]); pen.lineTo(map.laws[b][3], map.laws[b][4]); }
  pen.stroke();
  if (now >= 0) for (const [list, ink] of [[into[now], "--dew"], [out[now], "--leaf"]]) {
    pen.globalAlpha = 0.9;
    pen.lineWidth = 1.3 / k;
    pen.strokeStyle = color(ink);
    pen.beginPath();
    for (const i of list) { pen.moveTo(map.laws[now][3], map.laws[now][4]); pen.lineTo(map.laws[i][3], map.laws[i][4]); }
    pen.stroke();
  }
  map.laws.forEach((law, i) => {
    pen.globalAlpha = near ? (near.has(i) ? 1 : 0.22) : field && law[2] !== field ? 0.2 : 1;
    pen.fillStyle = i === now ? color("--text") : near && out[now].includes(i) ? color("--leaf") : near && near.has(i) ? color("--dew") : field && law[2] === field ? color("--leaf") : law[5] > 9 ? color("--amber") : color("--soft");
    pen.beginPath();
    pen.arc(law[3], law[4], law[5], 0, 7);
    pen.fill();
  });
  // Names are written at one size on the screen, whatever the zoom.
  pen.setTransform(dense, 0, 0, dense, 0, 0);
  pen.textAlign = "center";
  const taken = [], put = (text, px, py, font, ink, alpha) => {
    pen.font = font;
    const w = pen.measureText(text).width / 2 + 4, box = [px - w, py - 14, px + w, py + 5];
    if (taken.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) return;
    taken.push(box);
    pen.globalAlpha = alpha;
    pen.lineWidth = 4;
    pen.strokeStyle = color("--deep");
    pen.strokeText(text, px, py);
    pen.fillStyle = color(ink);
    pen.fillText(text, px, py);
  };
  const at = (law, gap) => [law[3] * k + x, law[4] * k + y - law[5] * k - gap];
  if (now >= 0) put(map.laws[now][1], ...at(map.laws[now], 7), `600 15px ${INK.getPropertyValue("--body")}`, "--text", 1);
  for (const f of map.fields) put(fieldName[f.id] || "", f.x * k + x, f.top * k + y - 8, `600 ${sky.clientWidth < 600 ? 11 : 13.5}px ${INK.getPropertyValue("--body")}`, field === f.id ? "--leaf" : "--text", near ? 0.35 : 1);
  if (k > 1.5) for (const law of map.laws) { const p = at(law, 5); if (p[0] > 0 && p[0] < sky.clientWidth && p[1] > 0 && p[1] < sky.clientHeight) put(law[1].length > 34 ? `${law[1].slice(0, 32)}…` : law[1], ...p, `400 12px ${INK.getPropertyValue("--body")}`, "--soft", near && !near.has(map.laws.indexOf(law)) ? 0.25 : 1); }
  pen.globalAlpha = 1;
}

function list(title, ids, cls) {
  const box = make("details"), ul = make("ul");
  box.open = ids.length <= 8;
  box.append(make("summary", `${title} (${ids.length})`, cls), ul);
  for (const i of [...ids].sort((a, b) => map.laws[b][5] - map.laws[a][5])) {
    const li = make("li"), b = make("button", map.laws[i][1]);
    b.type = "button";
    b.lang = "ar";
    b.onclick = () => choose(i, true);
    li.append(b);
    ul.append(li);
  }
  return box;
}
function choose(i, move) {
  chosen = i;
  if (i < 0) {
    const top = [...map.laws.keys()].sort((a, b) => into[b].length - into[a].length).slice(0, 6);
    $("card").replaceChildren(make("h2", t("What everything leans on", "ما تستند إليه بقية الأنظمة")), make("p", t("The laws named most by the others. Pick one, or touch any dot.", "أكثر الأنظمة ذكراً في غيرها. اختر واحداً، أو المس أي نقطة."), "quiet"), list(t("Most named", "الأكثر ذكراً"), top, ""));
    return redraw();
  }
  const law = map.laws[i], head = make("h2", law[1]), go = make("a", t("Read this law", "اقرأ النظام"), "main");
  head.lang = "ar";
  head.dir = "rtl";
  go.href = `${base}/laws/${law[0]}`;
  const parts = [head];
  if (law[2]) parts.push(make("p", fieldName[law[2]], "quiet"));
  if (into[i].length) parts.push(list(t("Laws that name it", "أنظمة تذكره"), into[i], "by"));
  if (out[i].length) parts.push(list(t("Laws it names", "أنظمة يذكرها"), out[i], "to"));
  if (!into[i].length && !out[i].length) parts.push(make("p", t("It stands on its own: it names no other law here, and none names it.", "قائم بذاته: لا يذكر نظاماً آخر هنا ولا يذكره نظام.")));
  parts.push(go);
  $("card").replaceChildren(...parts);
  if (move) { const k = Math.max(view.k, 1); view = { k, x: sky.clientWidth / 2 - law[3] * k, y: sky.clientHeight / 2 - law[4] * k }; }
  redraw();
}

const spot = (event) => { const box = sky.getBoundingClientRect(); return [event.clientX - box.left, event.clientY - box.top]; };
// A finger is wider than a dot, so the nearest dot within reach is the one meant.
function under([px, py], reach) {
  let best = -1, least = reach;
  map.laws.forEach((law, i) => { const far = Math.hypot(law[3] * view.k + view.x - px, law[4] * view.k + view.y - py) - law[5] * view.k; if (far < least) { least = far; best = i; } });
  return best;
}
function zoom(by, [px, py] = [sky.clientWidth / 2, sky.clientHeight / 2]) {
  const k = Math.min(Math.max(view.k * by, 0.12), 5);
  view = { k, x: px - (px - view.x) * k / view.k, y: py - (py - view.y) * k / view.k };
  redraw();
}
const fingers = new Map();
let from = null, spread = 0;
sky.onpointerdown = (e) => { sky.setPointerCapture(e.pointerId); fingers.set(e.pointerId, spot(e)); from = fingers.size === 1 ? spot(e) : null; spread = 0; };
sky.onpointermove = (e) => {
  const now = spot(e), was = fingers.get(e.pointerId);
  if (!was) { const i = e.pointerType === "mouse" ? under(now, 6) : -1; if (i !== over) { over = i; sky.style.cursor = i >= 0 ? "pointer" : "grab"; redraw(); } return; }
  fingers.set(e.pointerId, now);
  if (fingers.size === 2) {
    const [a, b] = [...fingers.values()], wide = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (spread) zoom(wide / spread, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
    spread = wide;
  } else if (!from || Math.hypot(now[0] - from[0], now[1] - from[1]) > 6) { from = null; over = -1; view.x += now[0] - was[0]; view.y += now[1] - was[1]; redraw(); }
};
sky.onpointerup = sky.onpointercancel = (e) => { fingers.delete(e.pointerId); if (from && e.type === "pointerup") { over = -1; choose(under(from, e.pointerType === "mouse" ? 6 : 22), false); } from = null; };
sky.onpointerleave = () => { over = -1; redraw(); };
sky.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey && document.activeElement !== sky) return; e.preventDefault(); zoom(Math.exp(-e.deltaY / 300), spot(e)); }, { passive: false });
$("in").onclick = () => zoom(1.5);
$("outBtn").onclick = () => zoom(1 / 1.5);
$("all").onclick = () => { $("field").value = ""; $("q").value = ""; choose(-1); all(); };
$("field").onchange = () => { chosen = -1; choose(-1); const id = $("field").value; if (id) fit(round(map.laws.filter((l) => l[2] === id), 60)); else all(); };
$("q").oninput = () => { const q = plainer($("q").value), i = map.laws.findIndex((l) => l.plain === q); if (i >= 0) choose(i, true); };
document.querySelector("[role=search]").onsubmit = (event) => { event.preventDefault(); const q = plainer($("q").value), i = q ? map.laws.findIndex((l) => l.plain.includes(q)) : -1; if (i >= 0) choose(i, true); };

(async () => {
  map = await (await fetch("/api/map")).json();
  out = map.laws.map(() => []);
  into = map.laws.map(() => []);
  for (const [a, b] of map.links) { out[a].push(b); into[b].push(a); }
  for (const law of map.laws) law.plain = plainer(law[1]);
  map.fields = Object.keys(fieldName).filter(Boolean).map((id) => { const dots = map.laws.filter((l) => l[2] === id && l[5] < 12); return dots.length ? { id, x: dots.reduce((n, l) => n + l[3], 0) / dots.length, top: Math.min(...dots.map((l) => l[4] - l[5])) } : null; }).filter(Boolean);
  for (const law of map.laws) { const o = make("option"); o.value = law[1]; $("names").append(o); }
  size();
  all();
  choose(-1);
  addEventListener("resize", () => { size(); all(); });
  document.fonts.ready.then(redraw);
})();
