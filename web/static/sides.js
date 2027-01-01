// Two boxes side by side. Each takes pasted text or a dropped file, and two files dropped together fill both.
async function load(file, into) {
  if (!file) return;
  $("say").textContent = t("Reading the file", "نقرأ الملف");
  try {
    const reply = await fetch("/api/extract", { method: "POST", body: file }), data = await reply.json();
    if (!reply.ok) throw new Error(data.detail);
    $(into).value = data.text;
    $("say").textContent = "";
  } catch (error) { $("say").textContent = error instanceof TypeError ? t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى.") : error.message; }
}
for (const input of document.querySelectorAll("[data-into]")) input.onchange = () => { load(input.files[0], input.dataset.into); input.value = ""; };
const carries = (event) => [...event.dataTransfer.types].includes("Files");
for (const side of document.querySelectorAll(".side")) {
  const box = $(side.dataset.side);
  side.addEventListener("dragover", (event) => { if (carries(event)) { event.preventDefault(); box.classList.add("drop"); } });
  side.addEventListener("dragleave", () => box.classList.remove("drop"));
  side.addEventListener("drop", (event) => {
    box.classList.remove("drop");
    if (!carries(event)) return;
    event.preventDefault();
    load(event.dataTransfer.files[0], side.dataset.side);
    if (event.dataTransfer.files[1]) setTimeout(() => load(event.dataTransfer.files[1], side.dataset.side === "first" ? "second" : "first"));
  });
}
