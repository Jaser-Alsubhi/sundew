let last;
// The exported chat is a text file, or a zip with one inside. Either way it is opened here in the browser.
async function unzip(file) {
  const bytes = new Uint8Array(await file.arrayBuffer()), view = new DataView(bytes.buffer);
  for (let end = bytes.length - 22; end >= 0; end--) if (view.getUint32(end, true) === 0x06054b50) {
    let at = view.getUint32(end + 16, true);
    for (let n = view.getUint16(end + 10, true); n > 0; n--) {
      const [how, size, name, extra, note, start] = [view.getUint16(at + 10, true), view.getUint32(at + 20, true), view.getUint16(at + 28, true), view.getUint16(at + 30, true), view.getUint16(at + 32, true), view.getUint32(at + 42, true)];
      if (/\.txt$/i.test(new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + name)))) {
        const from = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true), part = new Blob([bytes.subarray(from, from + size)]);
        return new Response(how ? part.stream().pipeThrough(new DecompressionStream("deflate-raw")) : part).text();
      }
      at += 46 + name + extra + note;
    }
    break;
  }
  throw new Error(t("There is no chat in that file. Export it again without media.", "لا توجد محادثة في هذا الملف. صدّرها مرة أخرى بدون وسائط."));
}
$("chat").onchange = async () => {
  const file = $("chat").files[0];
  $("chat").value = "";
  if (!file) return;
  try { $("text").value = (/\.zip$/i.test(file.name) ? await unzip(file) : await file.text()).slice(-600000); $("say").textContent = ""; } catch (error) { $("say").textContent = sorry(error); }
};
$("f").onsubmit = (event) => {
  event.preventDefault();
  const text = $("text").value.trim();
  if (text.length < 20) { $("say").textContent = t("Add the chat first.", "أضف المحادثة أولاً."); return; }
  $("out").hidden = true;
  work($("go"), t("Reading every message", "نقرأ كل رسالة"), $("say"), async () => {
    const r = last = await post("/api/proof", { text, about: $("about").value.trim(), language: LANG });
    if (!r.picks.length) throw new Error(r.count < 2 ? t("We could not see separate messages in that. Use the exported file, with dates and names.", "لم نجد رسائل منفصلة. استخدم الملف المصدّر بالتواريخ والأسماء.") : t("Nothing in that chat bears on the dispute.", "لا شيء في المحادثة يخص الخلاف."));
    $("verdict").textContent = t(`${r.picks.length} of ${r.count} messages matter`, `${r.picks.length} من ${r.count} رسالة مهمة`);
    $("story").textContent = r.story;
    $("list").replaceChildren(...r.picks.map((p) => { const li = make("li"), q = make("blockquote", p.text); q.dir = "auto"; li.append(make("p", p.side === "hurts" ? t("This one hurts you", "هذه ضدك") : t("This one helps you", "هذه لصالحك"), `verdict ${p.side === "hurts" ? "over" : ""}`), make("h3", p.shows), make("p", `${p.who}${ar ? "، " : ", "}${p.when}`, "quiet"), q); return li; }));
    $("gapBox").hidden = !r.gaps.length;
    bullets("gaps", r.gaps);
    unfold($("out"));
  });
};
Paper.menu($("get"), t("chat evidence", "دليل المحادثة"), () => ({ dir: ar ? "rtl" : "ltr", blocks: [{ t: "h1", x: t("Messages that matter", "الرسائل المهمة") }, { t: "p", x: last.story }, ...last.picks.flatMap((p, n) => [{ t: "h2", x: `${n + 1}. ${p.shows}` }, { t: "p", x: `${p.who}, ${p.when}\n"${p.text}"` }]), { t: "small", x: t(`Taken from a chat of ${last.count} messages. Keep the original on the phone.`, `مأخوذة من محادثة فيها ${last.count} رسالة. أبقِ الأصل في الجهاز.`) }] }));
