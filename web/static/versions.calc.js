// What moved between two versions of one document, sentence by sentence and then word by word. Needs history.calc.js.
const Versions = ((past) => {
  const cut = (s) => s.replace(/\r/g, "").split(/\n+|(?<=[.؟?!؛;])\s+/).map((x) => x.trim()).filter(Boolean);
  const plain = (s) => s.toLowerCase().replace(/[\u064b-\u0652\u0640]/g, "").replace(/[\s\p{P}]+/gu, " ").trim();
  const figures = (s) => (s.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).match(/\d[\d,.]*\d|\d/g) || []).map((n) => n.replace(/,/g, ""));
  const near = (a, b) => { const x = new Set(plain(a).split(" ")), y = new Set(plain(b).split(" ")); let n = 0; for (const w of x) if (y.has(w)) n++; return (2 * n) / (x.size + y.size); };
  function compare(before, after) {
    const A = cut(before), B = cut(after), n = A.length, m = B.length, a = A.map(plain), b = B.map(plain), w = m + 1, best = new Uint16Array((n + 1) * w), runs = [];
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) best[i * w + j] = a[i] === b[j] ? best[(i + 1) * w + j + 1] + 1 : Math.max(best[(i + 1) * w + j], best[i * w + j + 1]);
    let i = 0, j = 0, run = null;
    while (i < n || j < m) {
      if (i < n && j < m && a[i] === b[j]) { run = null; i++; j++; continue; }
      if (!run) runs.push((run = { old: [], now: [] }));
      if (i < n && (j === m || best[(i + 1) * w + j] >= best[i * w + j + 1])) run.old.push(A[i++]); else run.now.push(B[j++]);
    }
    const out = [];
    for (const { old, now } of runs) {
      const left = [...old];
      for (const sentence of now) {  // each new sentence is set against the old one most like it
        const [like, at] = left.map((o, k) => [near(o, sentence), k]).sort((p, q) => q[0] - p[0])[0] || [0, -1];
        if (like < 0.45) { out.push({ kind: "added", now: sentence }); continue; }
        const was = left.splice(at, 1)[0], x = figures(was), y = figures(sentence);
        out.push({ kind: "changed", old: was, now: sentence, parts: (past.diff(was, sentence) || {}).parts, number: x.join() !== y.join() });
      }
      for (const was of left) out.push({ kind: "removed", old: was });
    }
    return out;
  }
  return { compare };
})(typeof Past !== "undefined" ? Past : require("./history.calc.js"));
if (typeof module !== "undefined") module.exports = Versions;
