const $ = (id) => document.getElementById(id);
const SAMPLE = "We are Example Trading Company in Riyadh. We collect your name and phone number when you register, to deliver your orders. We store it on secured servers and share it with our delivery partner.";
const WORDS = { met: "Covered", mentioned: "Mentioned", weak: "Weak", missing: "Missing", unsure: "Not sure" };
let report = "";

function add(parent, tag, text, cls) {
  const node = parent.appendChild(document.createElement(tag));
  node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

fetch("/api/status").then((r) => r.json()).then((s) => {
  $("mode").textContent = s.ai ? "AI check is on."
    : "AI check is off. This is a word screen: it shows whether a topic is mentioned, not whether it is covered properly.";
});

$("sample").onclick = () => { $("text").value = SAMPLE; };

$("form").onsubmit = async (event) => {
  event.preventDefault();
  $("go").disabled = true;
  $("go").textContent = "Checking";
  try {
    const reply = await fetch("/api/audit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: $("text").value }) });
    const data = await reply.json();
    if (!reply.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Check the text and try again.");
    show(data);
  } catch (error) {
    $("result").hidden = false;
    $("findings").replaceChildren();
    $("summary").textContent = error.message;
  }
  $("go").disabled = false;
  $("go").textContent = "Check policy";
};

function show(data) {
  const gaps = data.findings.filter((f) => f.status === "missing").length;
  $("summary").textContent = `${gaps} of ${data.findings.length} items are missing`;
  $("warn").hidden = !(data.warnings.length || data.cut);
  $("warn").textContent = [data.warnings.length ? "This text contains what looks like instructions aimed at the AI." : "", data.cut ? "The text was too long, so only the first part was checked." : ""].join(" ").trim();
  $("findings").replaceChildren();
  report = `Loophole report (${data.mode})\n\n`;
  for (const f of data.findings) {
    const item = add($("findings"), "li", "", f.status);
    add(item, "span", `${WORDS[f.status]}: `, "status");
    add(item, "span", `${f.ask} `);
    add(item, "small", `${f.law} article ${f.article}`);
    if (f.evidence) add(item, "blockquote", f.evidence).dir = "auto";
    if (f.fix) add(item, "div", f.fix, "note");
    report += `${WORDS[f.status]}: ${f.ask} (${f.law} article ${f.article})\n${f.evidence ? `"${f.evidence}"\n` : ""}${f.fix}\n\n`;
  }
  $("result").hidden = false;
}

$("download").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([report], { type: "text/plain" }));
  link.download = "loophole-report.txt";
  link.click();
};
