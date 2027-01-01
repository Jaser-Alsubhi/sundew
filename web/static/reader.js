// A box that takes typed text, a chosen file or a dropped one. ready() runs once a file has been read.
function takesFiles(box, input, say, ready) {
  const load = async (file) => {
    if (!file) return;
    say.textContent = t("Reading the file", "نقرأ الملف");
    try {
      const reply = await fetch("/api/extract", { method: "POST", body: file }), data = await reply.json();
      if (!reply.ok) throw new Error(data.detail);
      box.value = data.text;
      say.textContent = "";
      if (ready) ready();
    } catch (error) { say.textContent = error instanceof TypeError ? t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى.") : error.message; }
  };
  const carries = (event) => [...event.dataTransfer.types].includes("Files");
  input.onchange = () => { load(input.files[0]); input.value = ""; };
  addEventListener("dragover", (event) => { if (carries(event)) { event.preventDefault(); box.classList.add("drop"); } });
  addEventListener("dragleave", (event) => { if (!event.relatedTarget) box.classList.remove("drop"); });
  addEventListener("drop", (event) => { box.classList.remove("drop"); if (carries(event)) { event.preventDefault(); load(event.dataTransfer.files[0]); } });
  box.addEventListener("paste", (event) => { if (event.clipboardData.files.length) { event.preventDefault(); load(event.clipboardData.files[0]); } });
}
const unfold = (section) => { section.hidden = false; section.focus({ preventScroll: true }); section.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
const sorry = (error) => (error instanceof TypeError ? t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى.") : error.message);
