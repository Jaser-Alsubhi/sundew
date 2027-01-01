const { w, ar, base } = JSON.parse(document.getElementById("data").textContent);
const $ = (id) => document.getElementById(id);

function make(tag, text, cls) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

function row(passage) {
  const item = make("li");
  item.id = `p${passage.n}`;
  const head = make("a", `${w[`law_${passage.source}`]}${ar ? "،" : ","} ${w.article} ${passage.article}`);
  head.href = `${base}/law#${passage.source}-${passage.article}`;
  item.append(make("span", String(passage.n), "n"), head);
  const text = make("p", passage.text);
  text.dir = "ltr";
  text.lang = "en";
  item.append(text);
  return item;
}

function show(data) {
  const cited = new Set();
  const box = $("answer");
  box.replaceChildren();
  const paragraph = make("p");
  // [2] in the answer becomes a link to passage 2.
  for (const piece of data.answer.split(/(\[[\d,،\s]+\])/)) {
    if (/^\[[\d,،\s]+\]$/.test(piece)) {
      for (const n of piece.match(/\d+/g)) {
        cited.add(Number(n));
        const link = make("a", n, "cite");
        link.href = `#p${n}`;
        paragraph.append(link);
      }
    } else paragraph.append(piece);
  }
  if (data.answer) box.append(paragraph);
  const used = data.passages.filter((p) => cited.has(p.n));
  const rest = data.passages.filter((p) => !cited.has(p.n));
  $("note").hidden = data.mode === "ai";
  $("note").textContent = data.note === "busy" ? w.ask_busy_note : w.ask_off;
  $("fromTitle").textContent = used.length ? w.ask_from : w.ask_near;
  $("passages").replaceChildren(...(used.length ? used : data.passages.slice(0, 4)).map(row));
  $("rest").replaceChildren(...(used.length ? rest : data.passages.slice(4)).map(row));
  $("restBox").hidden = !$("rest").children.length;
  trace(data.steps || {});
  $("answerBox").hidden = false;
}

// The searches behind an answer, so anyone can see why these articles were read.
function trace(steps) {
  const name = (p) => `${w[`law_${p.source}`]} ${p.article}`;
  const unique = (list) => [...new Set(list.map(name))].slice(0, 4).join(ar ? "، " : ", ");
  const rows = [["t_keywords", steps.keywords && unique(steps.keywords)], ["t_meaning", steps.meaning && unique(steps.meaning)],
    ["t_merged", steps.merged && unique(steps.merged)], ["t_read", steps.read && `${steps.read} / ${steps.searched}`],
    ["t_check", steps.check && (steps.fault ? `${w.t_fixed} ${steps.fault}` : w.t_ok)]];
  $("steps").replaceChildren(...rows.filter((r) => r[1]).flatMap(([key, value]) => [make("dt", w[key]), make("dd", value)]));
  $("stepsBox").hidden = !$("steps").children.length;
}

async function ask() {
  const question = $("question").value.trim();
  if (question.length < 3) { $("question").focus(); return; }
  $("askGo").disabled = true;
  $("askGo").textContent = w.ask_busy;
  $("say").textContent = w.ask_wait;
  try {
    const reply = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: question }) });
    if (!reply.ok) throw new Error(reply.status === 429 ? w.too_many : w.error);
    show(await reply.json());
    $("say").textContent = "";
  } catch (error) {
    $("say").textContent = error instanceof TypeError ? w.error : error.message;
  }
  $("askGo").disabled = false;
  $("askGo").textContent = w.ask_go;
}

$("askForm").onsubmit = (event) => { event.preventDefault(); ask(); };
for (const button of document.querySelectorAll("[data-q]")) button.onclick = () => { $("question").value = button.textContent; ask(); };
