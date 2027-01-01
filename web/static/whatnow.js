// One guide is open at a time, and its name is in the address so it can be shared.
const buttons = [...document.querySelectorAll("[data-case]")];
function choose(id, move) {
  for (const b of buttons) {
    const on = b.dataset.case === id, guide = document.getElementById(`case-${b.dataset.case}`);
    b.setAttribute("aria-pressed", on);
    guide.hidden = !on;
    if (on && move) { guide.focus({ preventScroll: true }); guide.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" }); }
  }
}
for (const b of buttons) b.onclick = () => { history.replaceState(null, "", `#${b.dataset.case}`); choose(b.dataset.case, true); };
if (buttons.some((b) => `#${b.dataset.case}` === location.hash)) choose(location.hash.slice(1), false);
