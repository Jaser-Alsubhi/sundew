// Which wording applied on a day, and what moved between two wordings. No page code here, so it can be tested alone.
const Past = (() => {
  // Dates are Hijri and written year-month-day, so they compare as text. A wording with no date belongs to the one before it.
  const at = (versions, day) => versions.reduce((best, v, i) => (!v.from ? (best === i - 1 ? i : best) : v.from <= day ? i : best), -1);
  const stops = (articles) => {
    const all = new Map();
    for (const a of articles) a.versions.forEach((v, i) => { if (v.kind === "first" || !v.from) return; const stop = all.get(v.from) || { from: v.from, by: new Set(), hits: [] }; if (v.by) stop.by.add(v.by); stop.hits.push([a, i]); all.set(v.from, stop); });
    return [...all.values()].sort((a, b) => (a.from < b.from ? -1 : 1)).map((s) => ({ ...s, by: [...s.by] }));
  };
  const key = (w) => w.replace(/[\u064b-\u0652\u0640"“”«»().،,؛;:\-–]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي");
  // Longest common run of words. Marks and spacing do not count as a change.
  // A loose mark stays with the word before it, and so does the end of a line.
  const split = (s) => (s.match(/\S+\s*/g) || []).reduce((out, piece) => { const w = piece.trim() + (piece.includes("\n") ? "\n" : ""); if (out.length && !key(w.trim())) out[out.length - 1] = out[out.length - 1].endsWith("\n") ? out[out.length - 1] + w : `${out[out.length - 1]} ${w}`; else out.push(w); return out; }, []);
  function diff(before, after) {
    const A = split(before), B = split(after), n = A.length, m = B.length, x = A.map((w) => key(w).replace(/\s/g, "")), y = B.map((w) => key(w).replace(/\s/g, ""));
    if (n * m > 4e6) return null;
    const best = new Uint16Array((n + 1) * (m + 1)), w = m + 1;
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) best[i * w + j] = x[i] === y[j] ? best[(i + 1) * w + j + 1] + 1 : Math.max(best[(i + 1) * w + j], best[i * w + j + 1]);
    const out = [], put = (kind, word) => { const last = out[out.length - 1]; if (last && last[0] === kind) last[1] += last[1].endsWith("\n") ? word : ` ${word}`; else out.push([kind, word]); };
    let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && x[i] === y[j]) { put("same", B[j]); i++; j++; }
      else if (i < n && (j === m || best[(i + 1) * w + j] >= best[i * w + j + 1])) put("old", A[i++]);
      else put("new", B[j++]);
    }
    return { parts: out, kept: Math.max(n, m) ? best[0] / Math.max(n, m) : 1 };
  }
  return { at, stops, diff };
})();
if (typeof module !== "undefined") module.exports = Past;
