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

// The policy pages list their own headings at the side.
const toc = document.getElementById("toc");
if (toc) {
  document.querySelectorAll(".doc article h2").forEach((head, n) => {
    head.id = head.id || `part-${n + 1}`;
    const link = document.createElement("a");
    link.href = `#${head.id}`;
    link.textContent = head.textContent;
    toc.append(link);
  });
  toc.hidden = false;
}

// Once the page moves, the top bar lifts off into a floating one. Two thresholds stop it flickering at the edge.
const top_ = document.querySelector("header.top");
const lift = () => top_.classList.toggle("stuck", scrollY > (top_.classList.contains("stuck") ? 8 : 48));
addEventListener("scroll", lift, { passive: true });
lift();

// Sections below the screen rise into place as they arrive, and sink again when the reader scrolls back above them.
if (!matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
  const watch = new IntersectionObserver((seen) => seen.forEach((e) => {
    if (e.isIntersecting) e.target.classList.remove("below");
    else if (e.boundingClientRect.top > 0) e.target.classList.add("below");
  }), { rootMargin: "0px 0px -6% 0px" });
  document.querySelectorAll("main > section, footer .foot > div, .wordmark").forEach((part) => { part.classList.add("rise"); watch.observe(part); });
}
