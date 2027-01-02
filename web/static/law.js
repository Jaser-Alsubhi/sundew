const box = document.getElementById("filter");
const articles = [...document.querySelectorAll(".art")];

// A law opens with its first articles only, so the page is not one long wall. One button shows the rest.
const FIRST = 8, ar = document.documentElement.lang === "ar", whole = new Set();
const books = [...document.querySelectorAll(".book")];
for (const book of books) {
  const all = book.querySelectorAll(".art").length;
  if (all <= FIRST) continue;
  const more = document.createElement("button");
  more.type = "button";
  more.className = "all line";
  more.textContent = ar ? `عرض كل المواد (${all})` : `Show all ${all} articles`;
  more.onclick = () => { whole.add(book); fold(); };
  book.append(more);
}
function fold() {
  for (const book of books) {
    book.querySelectorAll(".art").forEach((article, n) => { article.hidden = n >= FIRST && !whole.has(book); });
    const more = book.querySelector(".all");
    if (more) more.hidden = whole.has(book);
  }
}
fold();

function open() {
  const wanted = location.hash && document.getElementById(location.hash.slice(1));
  if (wanted && wanted.matches(".art")) { whole.add(wanted.closest(".book")); fold(); wanted.open = true; wanted.scrollIntoView(); }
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
  for (const book of books) {
    book.hidden = !book.querySelector(".art:not([hidden])");
    const more = book.querySelector(".all");
    if (more) more.hidden = words.length > 0;
  }
  if (!words.length) fold();
  document.getElementById("count").textContent = words.length ? `${shown} / ${articles.length}` : "";
};
