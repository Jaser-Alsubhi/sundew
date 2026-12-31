// On a phone the links sit behind the menu button.
const menu = document.getElementById("menu");
document.addEventListener("keydown", (event) => { if (event.key === "Escape") menu.open = false; });
