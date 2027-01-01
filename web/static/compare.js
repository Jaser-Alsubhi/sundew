const SIDES = { first: t("First", "الأول"), second: t("Second", "الثاني") };

async function load(file, into) {
  if (!file) return;
  $("say").textContent = t("Reading the file", "نقرأ الملف");
  try {
    const reply = await fetch("/api/extract", { method: "POST", body: file }), data = await reply.json();
    if (!reply.ok) throw new Error(data.detail);
    $(into).value = data.text;
    $("say").textContent = "";
  } catch (error) { $("say").textContent = error instanceof TypeError ? t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى.") : error.message; }
}
for (const input of document.querySelectorAll("[data-into]")) input.onchange = () => { load(input.files[0], input.dataset.into); input.value = ""; };
const carries = (event) => [...event.dataTransfer.types].includes("Files");
for (const side of document.querySelectorAll(".side")) {
  const box = $(side.dataset.side);
  side.addEventListener("dragover", (event) => { if (carries(event)) { event.preventDefault(); box.classList.add("drop"); } });
  side.addEventListener("dragleave", () => box.classList.remove("drop"));
  side.addEventListener("drop", (event) => {
    box.classList.remove("drop");
    if (!carries(event)) return;
    event.preventDefault();
    load(event.dataTransfer.files[0], side.dataset.side);
    if (event.dataTransfer.files[1]) setTimeout(() => load(event.dataTransfer.files[1], side.dataset.side === "first" ? "second" : "first"));
  });
}

function show(data) {
  const wins = (side) => data.points.filter((p) => p.better === side).length;
  $("verdict").textContent = data.verdict || t(`First better on ${wins("first")}, second better on ${wins("second")}`, `الأول أفضل في ${wins("first")}، والثاني أفضل في ${wins("second")}`);
  $("points").replaceChildren(...data.points.map((p) => {
    const row = make("section", "", "point"), head = make("div");
    head.append(make("h3", p.topic), make("p", p.why));
    row.append(head);
    for (const side of ["first", "second"]) {
      const box = quote(p.better === side ? t(`${SIDES[side]}, better here`, `${SIDES[side]}، أفضل هنا`) : SIDES[side], p[side] || t("Says nothing about it", "لا يذكر شيئاً عنه"), p.better === side ? "add" : "");
      if (p.better === side) box.classList.add("win");
      if (!p[side]) box.classList.add("none");
      row.append(box);
    }
    return row;
  }));
  $("out").hidden = false;
  $("out").focus({ preventScroll: true });
  $("out").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

$("f").onsubmit = async (event) => {
  event.preventDefault();
  const first = $("first").value.trim(), second = $("second").value.trim();
  const short = first.length < 60 ? "first" : second.length < 60 ? "second" : "";
  if (short) { $("say").textContent = t("Put in both documents first, a few sentences at least.", "ضع المستندين أولاً، بضع جمل على الأقل."); $(short).focus(); return; }
  if (first === second) { $("say").textContent = t("These two are the same text.", "النصان متطابقان."); return; }
  $("out").hidden = true;
  busy($("go"), true, t("Comparing", "نقارن"));
  $("say").textContent = "";
  try {
    const data = await post("/api/compare-contracts", { first, second, language: ar ? "ar" : "en" });
    if (data.points.length) show(data); else $("say").textContent = t("No clear difference was found. Check that both are contracts or offers.", "لم نجد فرقاً واضحاً. تأكد أن النصين عقدان أو عرضان.");
  } catch (error) { $("say").textContent = error instanceof TypeError ? t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى.") : error.message; }
  busy($("go"), false);
};
