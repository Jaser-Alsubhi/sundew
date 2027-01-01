const KIND = { changed: t("Changed", "تغيّرت"), added: t("New", "جديدة"), removed: t("Taken out", "حُذفت") };
function card(c) {
  const box = make("article", "", "card-past"), words = make("p", "", "wording");
  words.dir = "auto";
  box.append(make("p", c.number ? t("A number changed", "تغيّر رقم") : KIND[c.kind], `verdict ${c.number || c.kind === "removed" ? "over" : "soon"}`), words);
  if (c.kind === "added") words.append(make("ins", c.now));
  else if (c.kind === "removed") words.append(make("del", c.old));
  else for (const [kind, run] of c.parts || [["old", c.old], ["new", c.now]]) words.append(kind === "same" ? document.createTextNode(run.trimEnd()) : make(kind === "old" ? "del" : "ins", run.trimEnd()), " ");
  return box;
}
$("f").onsubmit = (event) => {
  event.preventDefault();
  const before = $("first").value.trim(), after = $("second").value.trim();
  if (!before || !after) { $("say").textContent = t("Put text in both boxes.", "ضع نصاً في الخانتين."); $(before ? "second" : "first").focus(); return; }
  $("say").textContent = "";
  const list = Versions.compare(before, after), rank = (c) => (c.number ? 0 : c.kind === "removed" ? 1 : c.kind === "added" ? 2 : 3);
  const numbers = list.filter((c) => c.number).length;
  $("verdict").textContent = !list.length ? t("Nothing moved. The two say the same.", "لم يتغير شيء. النسختان متطابقتان.") : t(`${list.length} ${list.length === 1 ? "sentence" : "sentences"} moved${numbers ? `, ${numbers} with a different number` : ""}`, `الجمل التي تغيّرت: ${list.length}${numbers ? `، منها ${numbers} تغيّر فيها رقم` : ""}`);
  $("points").replaceChildren(...list.map((c, i) => [c, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([c]) => card(c)));
  $("out").hidden = false;
  $("out").focus({ preventScroll: true });
  $("out").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
};
$("check").onclick = () => { try { sessionStorage.setItem("draft", $("second").value); sessionStorage.setItem("go", "1"); } catch { /* storage is off */ } location.href = `${base}/check`; };
