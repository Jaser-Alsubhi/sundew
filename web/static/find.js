// One box that finds the right tool or law from everyday words. Press / on any page.
(() => {
  "use strict";
  const ar = document.documentElement.lang === "ar", base = ar ? "/ar" : "", t = (en, arabic) => (ar ? arabic : en);
  const plain = (s) => s.toLowerCase().replace(/[\u064b-\u065f\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/['’]/g, "");
  const SMALL = new Set("i my me a an the is it to of in on for and or they he she we you can could do does did how what when was were has have had not no with from at be am are will would about if في من على الى ان ما لا هل كيف متى انا لي هو هي مع عن او كم".split(" "));
  const words = (s) => plain(s).split(/[^a-z0-9\u0600-\u06ff]+/).filter((w) => w && !SMALL.has(w)).map((w) => w.replace(/^(وال|بال|لل|ال)(?=.{3})/, "").replace(/(?<=[a-z]{4})(ing|ed|es|s)$/, ""));
  let all = null, loading = null;
  const load = () => (loading ||= fetch("/find.json").then((r) => r.json()).then((d) => {
    all = [...d.tools.map((x) => ({ link: x.link, name: ar ? x.name_ar : x.name, say: ar ? x.say_ar : x.say, tool: true, title: words(`${x.name} ${x.name_ar}`), keys: words(`${x.words}`), rest: words(`${x.say} ${x.say_ar}`) })),
      ...d.laws.map(([id, title, english]) => ({ link: `/laws/${id}`, name: title, say: (!ar && english) || t("Law", "نظام"), title: words(`${title} ${english}`), keys: [], rest: [] }))];
  }));
  const near = (a, b) => { // one slip of the finger is forgiven in longer words
    if (Math.abs(a.length - b.length) > 1 || a.length < 5) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
  };
  const hit = (list, w) => (list.includes(w) ? 1 : list.some((x) => w.length > 2 && x.startsWith(w)) ? .8 : list.some((x) => near(w, x)) ? .6 : 0);
  function search(text) {
    const wanted = [...new Set(words(text))];
    if (!wanted.length) return [];
    return all.map((x) => ({ x, n: wanted.reduce((n, w) => n + Math.max(hit(x.title, w) * 3, hit(x.keys, w) * 2.4, hit(x.rest, w)), 0) * (x.tool ? 1.25 : 1) }))
      .filter((r) => r.n > (r.x.tool ? .9 : 2 * wanted.length)).sort((a, b) => b.n - a.n || a.x.name.length - b.x.name.length).slice(0, 7).map((r) => r.x);
  }
  function ask(text) {
    const chat = document.getElementById("chat"), box = document.getElementById("chatText");
    if (chat.hidden) document.getElementById("bubble").click();
    box.value = text;
    document.getElementById("chatForm").requestSubmit();
  }
  function wire(input, list, leave) {
    let at = -1;
    const rows = () => [...list.children];
    const point = (n) => { at = n; rows().forEach((r, i) => r.setAttribute("aria-selected", String(i === at))); if (rows()[at]) { input.setAttribute("aria-activedescendant", rows()[at].id); rows()[at].scrollIntoView({ block: "nearest" }); } };
    async function draw() {
      const text = input.value.trim();
      if (!text) { list.hidden = true; list.replaceChildren(); return; }
      await load();
      if (text !== input.value.trim()) return;
      const found = search(text);
      list.replaceChildren(...[...found.map((x) => [x.name, x.say, () => { location.href = base + x.link; }, x.tool ? "" : "rtl"]), [t(`Ask Sundew: “${text}”`, `اسأل Sundew: «${text}»`), t("Get an answer with its article", "احصل على جواب بمادته"), () => { leave?.(); ask(text); }]].map(([name, say, go, dir], i) => {
        const row = document.createElement("li"), b = document.createElement("b"), s = document.createElement("span");
        row.id = `${list.id}-${i}`; row.setAttribute("role", "option"); row.onclick = go; row.onpointermove = () => { if (at !== i) point(i); };
        b.textContent = name; if (dir) b.dir = dir; s.textContent = say; row.append(b, s);
        return row;
      }));
      list.hidden = false;
      point(0);
    }
    input.addEventListener("focus", load, { once: true });
    input.addEventListener("input", draw);
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const n = rows().length; if (n) point((at + (e.key === "ArrowDown" ? 1 : n - 1)) % n); }
      if (e.key === "Enter") { e.preventDefault(); if (rows()[at]) rows()[at].click(); }
      if (e.key === "Escape" && input.value) { e.preventDefault(); e.stopPropagation(); input.value = ""; draw(); }
    });
  }
  const box = document.getElementById("finder"), open = () => { box.showModal(); document.getElementById("findBox").select(); load(); };
  wire(document.getElementById("findBox"), document.getElementById("findList"), () => box.close());
  document.getElementById("findOpen").onclick = open;
  box.addEventListener("click", (e) => { if (e.target === box) box.close(); });
  addEventListener("keydown", (e) => { if (e.key === "/" && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) { e.preventDefault(); open(); } });
  const home = document.getElementById("whatBox");
  if (home) {
    wire(home, document.getElementById("whatList"));
    document.querySelectorAll("[data-what]").forEach((b) => { b.onclick = () => { home.value = b.textContent; home.focus(); home.dispatchEvent(new Event("input")); }; });
  }
})();
