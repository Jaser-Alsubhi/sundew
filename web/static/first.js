// Runs before the page is drawn: the visitor's own choices, copying that always answers, and text that is not lost.
{
  const root = document.documentElement, ar = root.lang === "ar", t = (en, arabic) => (ar ? arabic : en);
  const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* storage is off */ } };
  const show = () => { root.dataset.look = get("look") || "dark"; root.dataset.size = get("size") || "normal"; };
  show();

  // A short line at the bottom of the screen.
  let gone;
  window.toast = (text) => {
    let box = document.getElementById("toast");
    if (!box) { box = Object.assign(document.createElement("p"), { id: "toast" }); box.setAttribute("role", "status"); document.body.append(box); }
    box.textContent = text;
    box.classList.add("on");
    clearTimeout(gone);
    gone = setTimeout(() => box.classList.remove("on"), 3200);
  };

  // Some browsers, and pages inside other apps, refuse to copy. Then the old way is tried, and after that the visitor is told.
  const board = navigator.clipboard, write = board && board.writeText.bind(board);
  const copy = async (text) => {
    try { if (write) return await write(text); } catch { /* tried below */ }
    const box = Object.assign(document.createElement("textarea"), { value: text });
    box.style.cssText = "position:fixed;opacity:0";
    document.body.append(box);
    box.select();
    const done = document.execCommand("copy");
    box.remove();
    if (!done) window.toast(t("Your browser did not allow copying. Select the text and copy it yourself.", "لم يسمح المتصفح بالنسخ. حدد النص وانسخه بنفسك."));
  };
  try { board ? (board.writeText = copy) : Object.defineProperty(navigator, "clipboard", { value: { writeText: copy } }); } catch { /* the browser keeps its own */ }

  document.addEventListener("DOMContentLoaded", () => {
    for (const button of document.querySelectorAll("[data-choose]")) {
      const [key, value] = button.dataset.choose.split(":"), mark = () => button.setAttribute("aria-pressed", String((get(key) || "") === value));
      mark();
      button.onclick = () => { set(key, get(key) === value ? "" : value); show(); mark(); };
    }
    for (const sheet of document.querySelectorAll("pre, .paper-sheet[id], .scroll")) sheet.tabIndex = 0;  // so the arrow keys can scroll it
    // One press fills the tool with a made-up case, so nobody has to guess what it does.
    const sample = document.getElementById("example"), lead = document.querySelector("main .lead");
    if (sample && lead) {
      const line = document.createElement("p"), button = Object.assign(document.createElement("button"), { type: "button", className: "link", textContent: t("Try an example", "جرّب مثالاً") });
      line.className = "sample";
      button.onclick = () => {
        for (const [name, value] of Object.entries(JSON.parse(sample.textContent))) {
          const box = document.getElementById(name) || document.querySelector(`input[name="${name}"][value="${value}"]`);
          if (!box) continue;
          if (box.type === "radio") { box.checked = true; } else box.value = value;
          box.dispatchEvent(new Event("input", { bubbles: true }));
          box.dispatchEvent(new Event("change", { bubbles: true }));
        }
        const go = document.querySelector("main button.main");
        if (go && go.offsetParent && document.querySelector("main textarea")) go.focus({ preventScroll: true });
      };
      line.append(button);
      lead.after(line);
    }
    // Facts already told to the assistant fill the boxes of the page it opened.
    try {
      const facts = JSON.parse(sessionStorage.getItem("facts") || "null");
      sessionStorage.removeItem("facts");
      if (facts) setTimeout(() => { for (const [id, value] of Object.entries(facts)) { const box = document.getElementById(id); if (box && !box.value) { box.value = value; box.dispatchEvent(new Event("input", { bubbles: true })); } } }, 0);
    } catch { /* storage is off */ }
    // What was typed stays in this tab until it is closed, so a reload or a wrong click costs nothing.
    const main = document.querySelector("main"), key = `typed:${location.pathname}`;
    if (!main || /account|policy|^\/(ar)?$/.test(location.pathname)) return;
    const boxes = [...main.querySelectorAll("textarea[id]")].filter((b) => !b.readOnly);
    if (!boxes.length) return;
    let old = {};
    try { old = JSON.parse(sessionStorage.getItem(key)) || {}; } catch { /* storage is off */ }
    setTimeout(() => {
      const back = boxes.filter((b) => old[b.id] && !b.value);
      for (const b of back) { b.value = old[b.id]; b.dispatchEvent(new Event("input", { bubbles: true })); }
      if (!back.length) return;
      const line = Object.assign(document.createElement("p"), { className: "kept", textContent: t("Your text is still here. ", "نصك ما زال هنا. ") });
      const clear = Object.assign(document.createElement("button"), { type: "button", className: "link", textContent: t("Clear it", "امسحه") });
      clear.onclick = () => { for (const b of back) { b.value = ""; b.dispatchEvent(new Event("input", { bubbles: true })); } try { sessionStorage.removeItem(key); } catch { /* storage is off */ } line.remove(); back[0].focus(); };
      line.append(clear);
      back[0].after(line);
    }, 0);
    main.addEventListener("input", (event) => {
      if (!boxes.includes(event.target)) return;
      try { sessionStorage.setItem(key, JSON.stringify(Object.fromEntries(boxes.filter((b) => b.value && b.value.length < 200000).map((b) => [b.id, b.value])))); } catch { /* too long, or storage is off */ }
    });
  });

  // The visitor can wipe whatever this site left in their browser.
  addEventListener("click", async (event) => {
    const button = event.target.closest("[data-forget]");
    if (!button) return;
    if (!button.dataset.sure) { button.dataset.sure = "1"; button.textContent = t("Press again to clear it", "اضغط مرة أخرى للمسح"); return; }
    try { localStorage.clear(); sessionStorage.clear(); } catch { /* storage is off */ }
    try { for (const key of await caches.keys()) await caches.delete(key); } catch { /* none */ }
    show();
    window.toast(t("Cleared. Nothing is left on this device.", "تم المسح. لم يبقَ شيء على هذا الجهاز."));
  });
}
