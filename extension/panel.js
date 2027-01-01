const SITE = "https://sundew.onrender.com";
const tabId = Number(new URLSearchParams(location.search).get("tab"));
const $ = (id) => document.getElementById(id);
const make = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
const SAID = { silent: "The policy never mentions it", hinted: "Only hinted at, no name given", named: "The policy says so", seen: "No policy could be read to compare it with" };
let policyText = "";

// Runs inside the page: what it really loaded, what its forms ask for, and its privacy policy.
async function read() {
  const loaded = performance.getEntriesByType("resource").map((r) => r.name.split("?")[0] + (/[?&]id=(G|UA|AW|GTM)-/.exec(r.name) || [""])[0]);
  const fields = [...document.querySelectorAll("input, select, textarea")].filter((f) => f.type !== "hidden").map((f) => { const c = f.cloneNode(false); c.removeAttribute("value"); return c.outerHTML; });
  const isPolicy = /privacy|خصوصي/i.test(location.href + document.title);
  const links = [...document.querySelectorAll("a[href]")].filter((a) => /privacy|خصوصي/i.test(a.textContent + a.getAttribute("href"))).map((a) => a.href);
  let policy = isPolicy ? document.body.innerText : "", address = isPolicy ? location.href : links[0] || "";
  if (!policy && address) {
    try {
      const reply = await fetch(address);
      if (/html/.test(reply.headers.get("content-type") || "")) {
        const page = new DOMParser().parseFromString(await reply.text(), "text/html");
        page.querySelectorAll("script, style, nav, header, footer").forEach((n) => n.remove());
        policy = page.body.innerText;
      }
    } catch { /* another website, so the page may not read it. Sundew's server tries instead */ }
  }
  return { host: location.hostname, loaded: [...new Set(loaded)], fields, policy: policy.trim(), address };
}

async function post(path, body) {
  const reply = await fetch(SITE + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (!reply) throw new Error("Sundew could not be reached. Check your connection and try again.");
  const data = await reply.json().catch(() => ({}));
  if (!reply.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Sundew did not answer. Try again in a minute.");
  return data;
}

async function scan() {
  let page;
  try { [{ result: page }] = await chrome.scripting.executeScript({ target: { tabId }, func: read }); } catch { $("say").textContent = "Chrome does not allow this page to be read. Open a normal website and click the button again."; $("banner").hidden = true; return; }
  $("site").textContent = page.host;
  $("say").textContent = "Comparing the page with its policy";
  try {
    policyText = page.policy;
    if (policyText.split(/\s+/).length < 60 && page.address) policyText = (await post("/api/site", { url: page.address }).catch(() => ({ text: "" }))).text;
    const { does } = await post("/api/compare", { page: `${page.loaded.join("\n")}\n${page.fields.join("\n")}`.slice(0, 590000), policy: policyText.slice(0, 290000) });
    $("does").replaceChildren(...does.map((d) => { const li = make("li", "", d.status); li.append(make("b", `${d.kind === "service" ? "Sends visits to" : "Asks for"} ${d.name}`), make("span", SAID[d.status])); return li; }));
    if (!does.length) $("does").append(make("li", "No known trackers or forms on this page."));
    $("policy").textContent = policyText ? `Policy: ${page.address}` : "No privacy policy could be read on this page. Try the home page.";
    $("law").hidden = policyText.length < 200;
    $("found").hidden = false;
    $("say").textContent = "";
  } catch (error) { $("say").textContent = error.message; }
}

$("law").onclick = async () => {
  $("law").disabled = true;
  $("result").textContent = "Reading it against the law";
  try {
    const found = await post("/api/audit", { text: policyText.slice(0, 190000) });
    const missing = found.findings.filter((f) => f.status === "missing");
    $("result").replaceChildren(make("p", `${found.conflicts.length} breaking the law, ${missing.length} missing`, "verdict"));
    for (const c of found.conflicts) { const li = make("li", "", "silent"); li.append(make("b", c.title), make("p", `“${c.quote}”`), make("span", `The law: “${c.law_quote}”`)); $("result").append(li); }
    for (const m of missing) $("result").append(make("li", `Missing: ${m.ask}`));
  } catch (error) { $("result").textContent = error.message; }
  $("law").disabled = false;
};

// The cookie banner test. It only listens to the addresses this one tab calls.
let calls = [], phase = "";
function hear(request) {
  if (request.tabId !== tabId || !phase) return;
  const tracker = TRACKERS.find(([, , signs]) => signs.some((s) => new RegExp(s).test(request.url)));
  if (tracker) calls.push({ name: tracker[0], does: tracker[1], phase });
  show();
}
const named = (when) => [...new Map(calls.filter((c) => c.phase === when).map((c) => [c.name, c])).values()];
function show() {
  const list = (title, items, cls) => { const box = make("div"); box.append(make("p", title, "step")); const ul = make("ul"); ul.append(...(items.length ? items.map((c) => { const li = make("li", "", cls); li.append(make("b", c.name), make("span", c.does)); return li; }) : [make("li", "None so far", "named")])); box.append(ul); return box; };
  $("calls").replaceChildren(list("Called before you answered", named("before"), "silent"), ...(phase === "after" ? [list("Called after you pressed reject", named("after"), "silent")] : []));
}
$("start").onclick = async () => {
  if (!(await chrome.permissions.request({ origins: ["https://*/*", "http://*/*"] }))) { $("step").textContent = "The test needs permission to see which addresses the page calls."; $("test").hidden = false; return; }
  if (!chrome.webRequest.onBeforeRequest.hasListener(hear)) chrome.webRequest.onBeforeRequest.addListener(hear, { urls: ["<all_urls>"], tabId });
  calls = [];
  phase = "before";
  $("rejected").hidden = $("none").hidden = false;
  $("test").hidden = false;
  $("step").textContent = "Wait for the page to load. Then press reject on the website's own banner, and come back here.";
  show();
  chrome.tabs.reload(tabId, { bypassCache: true });
};
function verdict(text, cls) { $("step").textContent = ""; $("step").append(make("span", text, cls)); $("rejected").hidden = $("none").hidden = true; }
$("rejected").onclick = () => {
  phase = "after";
  show();
  $("step").textContent = "Reloading the page to see what it still calls after your no.";
  $("rejected").hidden = $("none").hidden = true;
  chrome.tabs.reload(tabId, { bypassCache: true });
  setTimeout(() => {
    const before = named("before").length, after = named("after").length;
    verdict(after ? `You said no, and it still called ${after} ${after === 1 ? "tracker" : "trackers"}.` : before ? `It stopped after your no, but it had already called ${before} before you answered.` : "Good. It called none of the trackers Sundew knows, before or after your no.", after || before ? "bad" : "good");
    phase = "";
  }, 9000);
};
$("none").onclick = () => { const n = named("before").length; verdict(n ? `It called ${n} ${n === 1 ? "tracker" : "trackers"} and gave you no way to refuse.` : "It called none of the trackers Sundew knows.", n ? "bad" : "good"); phase = ""; };
scan();
