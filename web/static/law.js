const box = document.getElementById("filter");
const articles = [...document.querySelectorAll(".art")];

function open() {
  const wanted = location.hash && document.getElementById(location.hash.slice(1));
  if (wanted && wanted.matches(".art")) { wanted.open = true; wanted.scrollIntoView(); }
}
addEventListener("hashchange", open);
open();

box.oninput = () => {
  const words = box.value.toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  for (const article of articles) {
    const text = article.textContent.toLowerCase();
    const hit = words.every((word) => text.includes(word));
    article.hidden = !hit;
    article.open = hit && words.length > 0 && words.join("").length > 3;
    shown += hit;
  }
  for (const book of document.querySelectorAll(".book")) book.hidden = !book.querySelector(".art:not([hidden])");
  document.getElementById("count").textContent = words.length ? `${shown} / ${articles.length}` : "";
};
