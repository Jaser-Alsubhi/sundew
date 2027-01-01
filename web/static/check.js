const { w, ar, base, samples, needs } = JSON.parse(document.getElementById("data").textContent);
const $ = (id) => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";
const LOOK = { met: [54, 5.6], mentioned: [54, 5.6], weak: [40, 4.8], unsure: [32, 4], missing: [20, 2.6], idle: [51, 5.4] };
let last = null;

function make(tag, text, cls) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

// The plant: one hair for each requirement. The same drawing as the logo (see web/brand.py).
function hair(length, width) {
  const [s, b] = [11, 1.4], y = (v) => (50 - v).toFixed(2), x = (v) => (50 + v).toFixed(2);
  return `M${x(-b)} ${y(s)}C${x(-b)} ${y(length * .55)} ${x(-width)} ${y(length - width * 2.2)} ${x(-width)} ${y(length - width)}`
    + `A${width} ${width} 0 0 1 ${x(width)} ${y(length - width)}C${x(width)} ${y(length - width * 2.2)} ${x(b)} ${y(length * .55)} ${x(b)} ${y(s)}`
    + `A${b} ${b} 0 0 1 ${x(-b)} ${y(s)}Z`;
}

function draw(states) {
  const plant = $("plant");
  plant.replaceChildren();
  const defs = document.createElementNS(NS, "defs");
  defs.innerHTML = '<linearGradient id="hair" x1="0" y1="1" x2="0" y2="0"><stop offset=".45" stop-color="#c5dc5c"/><stop offset=".85" stop-color="#ff4f74"/></linearGradient>';
  plant.append(defs);
  needs.forEach((need, i) => {
    const state = states ? states[need.id] : "idle";
    const sun = states ? 0 : 6 * Math.cos((i * 22.5 - 34) * Math.PI / 180);
    const [length, width] = LOOK[state];
    const group = document.createElementNS(NS, states ? "a" : "g");
    group.setAttribute("class", `hair ${state}`);
    group.style.setProperty("--turn", `${i * 22.5}deg`);
    group.style.setProperty("--i", i);
    if (states) {
      group.setAttribute("href", `#f-${need.id}`);
      group.setAttribute("aria-label", `${ar ? need.ask_ar : need.ask}: ${w[`r_${state}`]}`);
      const tell = () => { $("caption").textContent = `${ar ? need.ask_ar : need.ask}: ${w[`r_${state}`]}`; };
      group.addEventListener("pointerenter", tell);
      group.addEventListener("focus", tell);
      group.addEventListener("click", () => { const f = document.getElementById(`f-${need.id}`); if (f) f.closest("details.group").open = true; });
    }
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", hair(length + sun, width));
    group.append(path);
    if (state === "missing") {
      const drop = document.createElementNS(NS, "circle");
      drop.setAttribute("cx", 50); drop.setAttribute("cy", 1.6); drop.setAttribute("r", 5);
      group.append(drop);
    }
    plant.append(group);
  });
}

const place = (item) => `${w[`law_${item.source}`]}${ar ? "،" : ","} ${w.article} ${item.article}`;

function lawLink(item) {
  const link = make("a", place(item), "place");
  link.href = `${base}/law#${item.source}-${item.article}`;
  link.target = "_blank";
  return link;
}

function quote(label, text, cls, dir = "auto") {
  const box = make("div", "", "quote");
  const block = make("blockquote", text, cls);
  block.dir = dir;
  box.append(make("span", label, "tag"), block);
  return box;
}

function copier(text, label = w.r_copy) {
  const button = make("button", label, "line small");
  button.type = "button";
  button.onclick = async () => {
    await navigator.clipboard.writeText(text);
    button.textContent = w.r_copied;
    setTimeout(() => { button.textContent = label; }, 1600);
  };
  return button;
}

const policyIsArabic = () => /[\u0600-\u06ff]/.test($("text").value);
const clause = (f) => f.fix || (policyIsArabic() ? f.clause_ar : f.clause);

function clash(c) {
  const item = make("li", "", "item");
  const head = make("h4", ar ? c.title_ar : c.title);
  item.append(head, make("p", ar ? c.why_ar : c.why), quote(w.r_policy, c.quote, "bad"), quote(w.r_law, c.law_quote, "law", "ltr"));
  const foot = make("p", "", "meta");
  foot.append(lawLink(c), make("span", w[`c_${c.confidence}`]));
  item.append(foot);
  return item;
}

function finding(f) {
  const item = make("li", "", "item");
  item.id = `f-${f.id}`;
  const head = make("h4", ar ? f.ask_ar : f.ask);
  if (f.status === "missing" && f.priority === "high") head.append(" ", make("em", w.p_high));
  item.append(head);
  if (f.evidence) item.append(quote(w.r_policy, f.evidence, ""));
  if (f.status === "missing" || f.status === "weak") {
    const add = quote(w.r_add, clause(f), "add");
    add.append(copier(clause(f)));
    item.append(add);
  }
  const foot = make("p", "", "meta");
  foot.append(lawLink(f), make("span", w[`c_${f.confidence}`]));
  item.append(foot);
  return item;
}

function group(title, cls, items, open) {
  const box = make("details", "", `group ${cls}`);
  box.open = open;
  const head = make("summary");
  head.append(make("h3", title), make("span", String(items.length), "count"));
  const list = make("ol");
  list.append(...items);
  box.append(head, list);
  return box;
}

function show(data) {
  last = data;
  const by = (status) => data.findings.filter((f) => f.status === status);
  const order = { high: 0, medium: 1, low: 2 };
  const missing = by("missing").sort((a, b) => order[a.priority] - order[b.priority]);
  const groups = [["r_illegal", "illegal", data.conflicts.map(clash), true], ["r_missing", "missing", missing.map(finding), true],
    ["r_weak", "weak", by("weak").map(finding), true], ["r_unsure", "unsure", by("unsure").map(finding), true],
    ["r_mentioned", "met", by("mentioned").map(finding), false], ["r_met", "met", by("met").map(finding), false]].filter((g) => g[2].length);
  $("groups").replaceChildren(...groups.map(([key, cls, items, open]) => group(w[key], cls, items, open)));
  const covered = by("met").length + by("mentioned").length;
  $("summary").textContent = ar
    ? `${missing.length} ناقص، و${data.conflicts.length} مخالف للنظام، و${covered} من ${data.findings.length} مذكور`
    : `${missing.length} missing, ${data.conflicts.length} breaking the law, ${covered} of ${data.findings.length} covered`;
  const notes = [data.note === "busy" ? w.w_busy : data.mode !== "ai" ? w.w_words : "", data.cut ? w.w_cut : "",
    data.warnings.length ? `${w.w_inject} “${data.warnings.join("”, “")}”` : ""].filter(Boolean);
  $("note").hidden = !notes.length;
  $("note").textContent = notes.join(" ");
  $("copyAll").hidden = !missing.length;
  draw(Object.fromEntries(data.findings.map((f) => [f.id, f.status])));
  $("caption").textContent = $("summary").textContent;
  document.body.classList.add("has-result");
  $("more").hidden = true;
  $("result").hidden = false;
  $("result").focus({ preventScroll: true });
  $("result").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

async function check() {
  const text = $("text").value.trim();
  if (text.length < 20) { $("say").textContent = w.too_short; $("text").focus(); return; }
  $("go").disabled = true;
  $("go").textContent = w.busy;
  $("say").textContent = w.wait;
  $("result").hidden = true;
  $("plant").classList.add("busy");
  let finished = false;
  const send = (quick) => fetch("/api/audit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, quick }) });
  // The written rules answer at once, so their findings appear while the AI is still reading.
  send(true).then((r) => r.json()).then((early) => {
    if (finished || !early.conflicts || !early.conflicts.length) return;
    $("early").replaceChildren(make("h2", w.early), make("ol"));
    $("early").lastChild.append(...early.conflicts.map(clash));
    $("early").hidden = false;
  }).catch(() => {});
  try {
    const reply = await send(false);
    if (!reply.ok) throw new Error(reply.status === 429 ? w.too_many : w.error);
    show(await reply.json());
    $("say").textContent = "";
  } catch (error) {
    $("say").textContent = error instanceof TypeError ? w.error : error.message;
  }
  finished = true;
  $("early").hidden = true;
  $("plant").classList.remove("busy");
  $("go").disabled = false;
  $("go").textContent = w.go;
}

$("form").onsubmit = (event) => { event.preventDefault(); check(); };
for (const button of document.querySelectorAll("[data-sample]")) {
  button.onclick = () => { $("text").value = samples.find((s) => s.id === button.dataset.sample).text; $("text").scrollTop = 0; check(); };
}
$("file").onchange = async () => {
  const file = $("file").files[0];
  if (!file) return;
  $("say").textContent = w.busy;
  try {
    const reply = await fetch("/api/extract", { method: "POST", body: file });
    const data = await reply.json();
    $("say").textContent = reply.ok ? "" : data.detail;
    if (reply.ok) $("text").value = data.text;
  } catch { $("say").textContent = w.error; }
  $("file").value = "";
};
$("again").onclick = () => {
  $("result").hidden = true;
  $("more").hidden = false;
  document.body.classList.remove("has-result");
  $("text").value = "";
  draw(null);
  $("caption").textContent = w.chart_idle;
  $("tool").scrollIntoView();
  $("text").focus({ preventScroll: true });
};
$("copyAll").onclick = async () => {
  await navigator.clipboard.writeText(last.findings.filter((f) => f.status === "missing").map(clause).join("\n\n"));
  $("copyAll").textContent = w.r_copied;
  setTimeout(() => { $("copyAll").textContent = w.r_all; }, 1600);
};
$("save").onclick = () => {
  for (const box of document.querySelectorAll("details.group")) box.open = true;
  print();
};
draw(null);
