// "Not sure?": read the file, let the server say which tool suits it, and carry the text there.
const ar = document.documentElement.lang === "ar";
const say = document.getElementById("unsureSay");

async function pick(file) {
  if (!file) return;
  say.textContent = ar ? "نقرأ الملف" : "Reading the file";
  try {
    const read = await fetch("/api/extract", { method: "POST", body: file });
    const { text, detail } = await read.json();
    if (!read.ok) throw new Error(detail);
    if (text.trim().length < 20) throw new Error(ar ? "لا يوجد نص كافٍ في الملف." : "There is not enough text in that file.");
    const reply = await fetch("/api/sort", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
    const { tool } = await reply.json();
    sessionStorage.setItem("draft", text);
    sessionStorage.setItem("go", "1");
    location.href = `${ar ? "/ar" : ""}${tool || "/check"}`;
  } catch (error) { say.textContent = error instanceof TypeError ? (ar ? "حدث خطأ. حاول مرة أخرى." : "Something went wrong. Try again.") : error.message; }
}

document.getElementById("anyFile").onchange = (event) => { pick(event.target.files[0]); event.target.value = ""; };
const box = document.getElementById("unsure");
const carries = (event) => [...event.dataTransfer.types].includes("Files");
addEventListener("dragover", (event) => { if (carries(event)) { event.preventDefault(); box.classList.add("drop"); } });
addEventListener("dragleave", (event) => { if (!event.relatedTarget) box.classList.remove("drop"); });
addEventListener("drop", (event) => { box.classList.remove("drop"); if (carries(event)) { event.preventDefault(); pick(event.dataTransfer.files[0]); } });

// On a laptop a name on the left shows its example on the right. On a phone the examples are swiped.
const names = [...document.querySelectorAll(".names button")], cards = [...document.querySelectorAll(".reel article")];
names.forEach((name, i) => { name.onclick = () => names.forEach((other, n) => { other.setAttribute("aria-pressed", n === i); cards[n].classList.toggle("on", n === i); }); });

// On a phone one group of tools shows at a time.
const groups = document.querySelector(".groups"), picks = [...document.querySelectorAll(".pickgroup button")];
const pill = document.createElement("i");
pill.className = "pill";
picks[0].parentElement.prepend(pill);
picks[0].parentElement.classList.add("slides");
function slide() {
  const on = picks.find((b) => b.getAttribute("aria-pressed") === "true");
  pill.style.width = `${on.offsetWidth}px`;
  pill.style.transform = `translateX(${on.offsetLeft}px)`;
}
const showGroup = (id) => { groups.dataset.show = id; picks.forEach((b) => b.setAttribute("aria-pressed", b.dataset.group === id)); slide(); };
new ResizeObserver(slide).observe(picks[0].parentElement);
document.fonts.ready.then(() => { slide(); requestAnimationFrame(() => pill.classList.add("go")); });
picks.forEach((b) => { b.onclick = () => showGroup(b.dataset.group); });
function follow() {
  const button = picks.find((b) => b.dataset.group === location.hash.slice(1));
  if (!button) return;
  showGroup(button.dataset.group);
  document.getElementById("menu").open = false;
  if (button.offsetParent) button.parentElement.scrollIntoView();
}
addEventListener("hashchange", follow);
follow();
