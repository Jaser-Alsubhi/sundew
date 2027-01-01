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
  if (c.instead) {
    const add = quote(w.r_instead, c.instead, "add");
    add.append(copier(c.instead));
    item.append(add);
  }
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

function soon(change, draft) {
  const item = make("li", "", "item");
  const foot = make("p", "", "meta");
  const link = make("a", w.r_draft, "place");
  link.href = draft.url;
  link.target = "_blank";
  link.rel = "noopener";
  foot.append(make("span", `${w.r_draft_art} ${change.article}`), link);
  item.append(make("h4", ar ? change.title_ar : change.title), make("p", ar ? change.why_ar : change.why), foot);
  return item;
}

// The visitor's own text, with unlawful sentences replaced and missing ones added at the end.
function corrected(text, data) {
  let left = 0;
  for (const c of data.conflicts) {
    if (c.instead && text.includes(c.quote)) text = text.replace(c.quote, () => c.instead);
    else left += 1;
  }
  const add = [];
  for (const f of data.findings) {
    if (f.status === "weak" && f.fix && text.includes(f.evidence)) text = text.replace(f.evidence, () => f.fix);
    else if (f.status === "missing" || f.status === "weak") add.push(clause(f));
  }
  return { text: [text.trim(), ...add].join("\n\n"), left };
}

// What the website itself does, next to what its policy admits.
function deed(d) {
  const item = make("li", "", `item ${d.status}`);
  item.append(make("h4", `${w[`s_${d.kind}`]} ${ar ? d.name_ar : d.name}`));
  if (d.does) item.append(make("p", ar ? d.does_ar : d.does));
  item.append(make("p", w[`s_${d.status}`], "verdict"));
  if (d.evidence) item.append(quote(w.r_policy, d.evidence, ""));
  const foot = make("p", "", "meta");
  foot.append(lawLink(d));
  item.append(foot);
  return item;
}

function deeds() {
  const box = group(w.s_title, "deeds", site.does.map(deed), true);
  const line = make("p", "", "quiet");
  if (site.policy) {
    const link = make("a", site.policy.replace(/^https?:\/\//, "").slice(0, 70));
    link.href = site.policy;
    link.target = "_blank";
    link.rel = "noopener";
    line.append(`${w.s_found} `, link, ". ");
  }
  line.append(`${w.s_cookies} ${site.cookies}. ${w.s_note}`);
  box.querySelector("summary").after(line);
  return box;
}

function noPolicy() {
  $("go").disabled = false;
  $("say").textContent = "";
  $("summary").textContent = site.site;
  $("note").textContent = w.s_nopolicy;
  $("note").hidden = false;
  $("groups").replaceChildren(deeds());
  $("short").hidden = $("brief").hidden = $("copyAll").hidden = $("fix").hidden = true;
  draw(Object.fromEntries(needs.map((n) => [n.id, "unsure"])));
  $("caption").textContent = w.s_nopolicy;
  reveal();
}

function reveal() {
  document.body.classList.add("has-result");
  $("more").hidden = true;
  $("result").hidden = false;
  $("result").focus({ preventScroll: true });
  $("result").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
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
    ["r_coming", "coming", ((data.upcoming || {}).items || []).map((i) => soon(i, data.upcoming)), false], ["r_mentioned", "met", by("mentioned").map(finding), false], ["r_met", "met", by("met").map(finding), false]].filter((g) => g[2].length);
  $("groups").replaceChildren(...groups.map(([key, cls, items, open]) => group(w[key], cls, items, open)));
  if (site && (site.does.length || site.cookies)) $("groups").prepend(deeds());
  const coming = document.querySelector("details.coming summary");
  if (coming) coming.after(make("p", ar ? data.upcoming.status_ar : data.upcoming.status, "quiet"));
  const covered = by("met").length + by("mentioned").length;
  $("summary").textContent = ar
    ? `${missing.length} ناقص، و${data.conflicts.length} مخالف للنظام، و${covered} من ${data.findings.length} مذكور`
    : `${missing.length} missing, ${data.conflicts.length} breaking the law, ${covered} of ${data.findings.length} covered`;
  const notes = [data.note === "busy" ? w.w_busy : data.mode !== "ai" ? w.w_words : "", data.cut ? w.w_cut : "",
    data.warnings.length ? `${w.w_inject} “${data.warnings.join("”, “")}”` : ""].filter(Boolean);
  $("note").hidden = !notes.length;
  $("note").textContent = notes.join(" ");
  $("brief").hidden = true;
  $("short").hidden = $("text").value.length < 100;
  $("copyAll").hidden = !missing.length;
  $("fix").hidden = !(missing.length || data.conflicts.length || by("weak").length);
  draw(Object.fromEntries(data.findings.map((f) => [f.id, f.status])));
  $("caption").textContent = $("summary").textContent;
  reveal();
}

async function open(url) {
  const reply = await fetch("/api/site", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url }) });
  const data = await reply.json().catch(() => ({}));
  if (!reply.ok) throw new Error(reply.status === 429 ? w.too_many : typeof data.detail === "string" ? data.detail : w.error);
  return data;
}

const isLink = (text) => /^(https?:\/\/\S+|[\w-]+(\.[\w-]+)*\.[a-z]{2,}(\/\S*)?)$/i.test(text.trim());
let from = "";
let site = null;

async function check() {
  if ($("go").disabled) return;
  let text = $("text").value.trim();
  from = "";
  site = null;
  if (isLink(text)) {
    from = text;
    $("go").disabled = true;
    $("say").textContent = w.opening;
    try {
      site = await open(text);
      text = $("text").value = site.text;
    } catch (error) {
      $("say").textContent = error instanceof TypeError ? w.error : error.message;
      $("go").disabled = false;
      return;
    }
  }
  history.replaceState(null, "", from ? `?check=${encodeURIComponent(from)}` : location.pathname);
  $("share").hidden = !from;
  if (site && !text) { noPolicy(); return; }
  if (text.length < 20) { $("go").disabled = false; $("say").textContent = w.too_short; $("text").focus(); return; }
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
async function load(file) {
  if (!file || $("go").disabled) return;
  $("say").textContent = w.reading;
  try {
    const reply = await fetch("/api/extract", { method: "POST", body: file });
    const data = await reply.json();
    if (!reply.ok) throw new Error(reply.status === 429 ? w.too_many : data.detail);
    $("text").value = data.text;
    check();
  } catch (error) { $("say").textContent = error instanceof TypeError ? w.error : error.message; }
}

$("file").onchange = async () => { await load($("file").files[0]); $("file").value = ""; };

// A file can be dropped anywhere on the page, or pasted.
const carries = (event) => [...event.dataTransfer.types].includes("Files");
addEventListener("dragover", (event) => { if (carries(event)) { event.preventDefault(); $("text").classList.add("drop"); } });
addEventListener("dragleave", (event) => { if (!event.relatedTarget) $("text").classList.remove("drop"); });
addEventListener("drop", (event) => {
  $("text").classList.remove("drop");
  if (carries(event)) { event.preventDefault(); load(event.dataTransfer.files[0]); }
});
$("text").addEventListener("paste", (event) => {
  if (event.clipboardData.files.length) { event.preventDefault(); load(event.clipboardData.files[0]); return; }
  setTimeout(() => { if (isLink($("text").value)) check(); });  // a link on its own needs no button
});
$("text").addEventListener("keydown", (event) => { if (event.key === "Enter" && (event.ctrlKey || event.metaKey || isLink($("text").value))) { event.preventDefault(); check(); } });
if (navigator.clipboard && navigator.clipboard.readText) {
  $("paste").hidden = false;
  $("paste").onclick = async () => {
    try { $("text").value = await navigator.clipboard.readText(); } catch { $("say").textContent = w.no_paste; $("text").focus(); return; }
    check();
  };
}
$("share").onclick = async () => {
  await navigator.clipboard.writeText(location.href);
  $("share").textContent = w.r_copied;
  setTimeout(() => { $("share").textContent = w.r_share; }, 1600);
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
$("fix").onclick = () => {
  const draft = corrected($("text").value, last);
  const blanks = draft.text.match(/\[[^\]\n]+\]/g) || [];
  $("again").onclick();
  $("text").value = draft.text;
  const first = draft.text.indexOf("[");
  if (first >= 0) $("text").setSelectionRange(first, draft.text.indexOf("]", first) + 1);
  $("say").textContent = `${w.r_fixed} ${blanks.length}.${draft.left ? ` ${w.r_unfixed} ${draft.left}.` : ""}`;
};
$("copyAll").onclick = async () => {
  await navigator.clipboard.writeText(last.findings.filter((f) => f.status === "missing").map(clause).join("\n\n"));
  $("copyAll").textContent = w.r_copied;
  setTimeout(() => { $("copyAll").textContent = w.r_all; }, 1600);
};
// The whole policy in a few sentences, and a voice to read them.
$("short").onclick = async () => {
  $("short").disabled = true;
  $("short").textContent = w.busy;
  try {
    const reply = await fetch("/api/brief", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: $("text").value, language: ar ? "ar" : "en" }) });
    const data = await reply.json();
    if (!reply.ok || !data.points.length) throw new Error(typeof data.detail === "string" ? data.detail : w.error);
    $("briefList").replaceChildren(...data.points.map((p) => { const item = make("li", p.say, p.mood); item.title = p.quote; return item; }));
    $("brief").hidden = false;
  } catch (error) { $("note").textContent = error instanceof TypeError ? w.error : error.message; $("note").hidden = false; }
  $("short").disabled = false;
  $("short").textContent = ar ? "في 30 ثانية" : "In 30 seconds";
};
if (!("speechSynthesis" in window)) $("hear").hidden = true;
$("hear").onclick = () => {
  if (speechSynthesis.speaking) { speechSynthesis.cancel(); return; }
  const voice = new SpeechSynthesisUtterance([...$("briefList").children].map((li) => li.textContent).join(". "));
  voice.lang = ar ? "ar-SA" : "en-GB";
  speechSynthesis.speak(voice);
};
// The report, read off the page: each group, each finding, and the words on both sides.
Paper.menu($("save"), ar ? "تقرير Sundew" : "Sundew report", () => ({ dir: ar ? "rtl" : "ltr", blocks: [{ t: "h1", x: document.querySelector("#result h2").textContent }, ...[...document.querySelectorAll("#result details.group")].flatMap((g) => [{ t: "h2", x: g.querySelector("h3").textContent },
  ...[...g.querySelectorAll(".item")].flatMap((item) => [{ t: "p", x: [item.querySelector("h4").textContent, ...[...item.querySelectorAll(":scope > p:not(.meta)")].map((p) => p.textContent), ...[...item.querySelectorAll(".quote")].map((q) => `${q.querySelector(".tag").textContent}: ${q.querySelector("blockquote").textContent}`)].filter(Boolean).join("\n") }])])] }));
draw(null);
// Phones share a page either as a link or inside a line of text.
const sent = new URLSearchParams(location.search);
const given = sent.get("check") || ((sent.get("shared") || "").match(/https?:\/\/\S+/) || [""])[0];
try {
  // The policy writer sends its draft here to be checked.
  if (sessionStorage.getItem("go")) { sessionStorage.removeItem("go"); setTimeout(check); }
} catch { /* storage is off */ }
if (given && isLink(given)) { $("text").value = given; check(); }
