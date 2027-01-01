const ROLES = { owner: t("Owner", "مالك"), editor: t("Editor", "محرر"), reader: t("Reader", "قارئ") };
const SAYS = { role: t("Your role does not allow that.", "دورك لا يسمح بذلك."), full: t("That is as many as a team can hold.", "بلغ الفريق الحد الأقصى."), "old link": t("That invitation is used or too old. Ask for a new one.", "الدعوة مستخدمة أو منتهية. اطلب دعوة جديدة."), "last owner": t("Make someone else an owner first.", "عيّن مالكاً آخر أولاً.") };
async function team(path, body) {
  const reply = await fetch(`/api/team${path}`, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), data = await reply.json().catch(() => ({}));
  if (!reply.ok) throw Object.assign(new Error(SAYS[data.detail] || t("Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى.")), { status: reply.status });
  return data;
}
const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const act = (text, run, cls = "line small") => {  // whatever cannot be undone asks twice
  const b = make("button", text, cls);
  b.type = "button";
  b.onclick = async () => { b.disabled = true; $("say").textContent = ""; try { await run(b); } catch (error) { $("say").textContent = error.message; } b.disabled = false; };
  return b;
};
const twice = (text, run) => act(text, async (b) => { if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = t("Press again to confirm", "اضغط مرة أخرى للتأكيد"); return; } await run(); });

function card(one) {
  const box = make("section", "", "letter-box"), head = make("h2", one.name), may = one.role !== "reader", contracts = one.things.filter((x) => x.kind === "contract"), rules = one.things.find((x) => x.kind === "rules"), own = JSON.parse(read("contracts") || "[]"), list = make("ol", "", "records"), acts = make("p", "", "under");
  head.dir = "auto";
  for (const x of contracts.sort((a, b) => (next(a) || "9").localeCompare(next(b) || "9"))) {
    const li = make("li"), name = make("h3", x.body.name), day = next(x);
    name.dir = "auto";
    li.append(name, make("p", t(`${x.body.breaks} breaking the law, ${x.body.care} to watch`, `${x.body.breaks} مخالف للنظام، و${x.body.care} للانتباه`)));
    if (day) li.append(make("p", `${t("Next date", "أقرب موعد")}: ${westernDay(new Date(`${day}T00:00`))}`, "due"));
    li.append(make("p", `${t("Added by", "أضافه")} ${x.by || t("a former member", "عضو سابق")}`, "quiet"));
    if (may) li.append(twice(t("Remove", "أزله"), () => team("/drop", { team: one.id, id: x.id }).then(load)));
    list.append(li);
  }
  box.append(head, contracts.length ? list : make("p", t("No contracts yet.", "لا عقود بعد."), "quiet"));
  if (may) {
    const there = new Set(contracts.map((x) => x.body.id)), fresh = own.filter((c) => !there.has(c.id));
    if (fresh.length) acts.append(act(t(`Add my ${fresh.length} ${fresh.length === 1 ? "contract" : "contracts"}`, `أضف عقودي (${fresh.length})`), async () => { for (const c of fresh) await team("/share", { team: one.id, kind: "contract", body: JSON.stringify(c) }); await load(); }, "main"));
    if (read("rules")) acts.append(act(rules ? t("Replace the rules with mine", "استبدل القواعد بقواعدي") : t("Share my rules", "شارك قواعدي"), () => team("/share", { team: one.id, kind: "rules", body: JSON.stringify({ text: read("rules") }) }).then(load)));
  }
  if (rules) acts.append(act(t("Use the team's rules", "استخدم قواعد الفريق"), async () => { localStorage.setItem("rules", String(rules.body.text || "")); location.href = `${base}/our-rules`; }));
  if (!own.length && may) { const go = make("a", t("Check a contract", "افحص عقداً"), "line small button"); go.href = `${base}/check`; acts.append(go); }
  box.append(acts, make("h3", t("People", "الأعضاء")));
  const people = make("ul", "", "plainlist");
  for (const p of one.people) {
    const li = make("li"), who = make("span", p.mail);
    who.dir = "ltr";
    li.append(who);
    if (one.role === "owner" && !p.me) {
      const pick = make("select");
      pick.setAttribute("aria-label", t(`Role of ${p.mail}`, `دور ${p.mail}`));
      for (const [value, label] of Object.entries(ROLES)) pick.append(Object.assign(make("option", label), { value, selected: value === p.role }));
      pick.onchange = () => team("/role", { team: one.id, person: p.id, role: pick.value }).then(load).catch((error) => { $("say").textContent = error.message; });
      li.append(pick, twice(t("Remove", "أزله"), () => team("/role", { team: one.id, person: p.id }).then(load)));
    } else li.append(make("small", p.me ? `${ROLES[p.role]}, ${t("you", "أنت")}` : ROLES[p.role]));
    people.append(li);
  }
  const last = make("p", "", "under");
  if (one.role === "owner") {
    for (const role of ["editor", "reader"]) last.append(act(role === "editor" ? t("Copy a link for an editor", "انسخ رابطاً لمحرر") : t("Copy a link for a reader", "انسخ رابطاً لقارئ"), async (b) => { const { token } = await team("/invite", { team: one.id, role }); await copyFrom(b, `${location.origin}${base}/team#join=${token}`); $("say").textContent = t("Copied. The link works once, for seven days. Send it yourself.", "نُسخ الرابط. يعمل مرة واحدة خلال سبعة أيام. أرسله بنفسك."); }));
    last.append(twice(t("Close the team", "أغلق الفريق"), () => team("/close", { team: one.id }).then(load)));
  } else last.append(twice(t("Leave the team", "غادر الفريق"), () => team("/role", { team: one.id, person: one.people.find((p) => p.me).id }).then(load)));
  box.append(people, last);
  return box;
}
const next = (x) => { const now = new Date().toISOString().slice(0, 10); return (x.body.dates || []).map((d) => d.day).filter((d) => d >= now).sort()[0]; };
async function load() {
  const { teams } = await team("");
  $("teams").replaceChildren(...teams.map(card));
  $("openTeam").hidden = teams.length >= 5;
}
const ticket = (location.hash.match(/^#join=([\w-]{20,100})$/) || [])[1];
(async () => {
  try { await load(); } catch (error) { $("guest").hidden = false; if (error.status !== 401 && error.status !== 404) $("say").textContent = error.message; return; }
  if (ticket) $("invited").hidden = false;
})();
$("accept").onclick = async () => { try { await team("/join", { token: ticket }); } catch (error) { $("say").textContent = error.message; } $("invited").hidden = true; history.replaceState(null, "", location.pathname); await load().catch(() => {}); };
$("openTeam").onsubmit = async (event) => { event.preventDefault(); const name = $("name").value.trim(); if (!name) return $("name").focus(); try { await team("/open", { name }); $("name").value = ""; await load(); } catch (error) { $("say").textContent = error.message; } };
