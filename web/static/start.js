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
