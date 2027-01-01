// On a phone the links sit behind the menu button.
const menu = document.getElementById("menu");
document.addEventListener("keydown", (event) => { if (event.key === "Escape") menu.open = false; });

// Changing language keeps what is in the box. It stays in this tab and is cleared as soon as it is read.
try {
  const box = document.querySelector("#text, #question");
  const kept = sessionStorage.getItem("draft");
  sessionStorage.removeItem("draft");
  if (kept && box && !box.value) box.value = kept;
  document.querySelector(".switch a[href]").addEventListener("click", () => { if (box && box.value) sessionStorage.setItem("draft", box.value); });
} catch { /* storage is off, so the box starts empty */ }
