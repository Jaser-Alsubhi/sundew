"""Measure Sundew on policies with known holes, broken promises, look-alikes and questions with known answers.

The sentences marked for tuning were used while building. Every score here comes from the ones held back.
Model replies are saved as they arrive, so a run that hits the daily limit carries on where it stopped.

    python -m sundew.evaluate            what can be measured without AI
    python -m sundew.evaluate --ai       everything, needs LLM_API_KEY
    python -m sundew.evaluate --site https://sundew.onrender.com    the deployed site, from outside
"""
import argparse
import hashlib
import json
import math
import random
import re
import sys
import time

import httpx

from sundew import conflicts, llm
from sundew.ask import answer, retrieve
from sundew.audit import audit, parse, requirements
from sundew.corpus import DATA, load
from sundew.search import Index, Keyword, saved_vectors, save_vectors

SAVED = DATA.parent / ".cache" / "replies.json"
OUT = DATA / "scores.json"


def read(name: str):
    return json.loads((DATA / "eval" / f"{name}.json").read_text(encoding="utf-8"))


# Test policies

def cases(count: int = 10, seed: int = 27, language: str = "en", tuning: bool = False) -> list[dict]:
    """Policies where some items are covered, some only look covered, and some are missing."""
    rng, lines, out = random.Random(seed), read("sentences"), []
    clashes = [c for c in read("conflicts")["conflicts"] if c["tuning"] == tuning and _arabic(c["text"]) == (language == "ar")]
    lawful = [c for c in read("conflicts")["lawful"] if c["tuning"] == tuning and _arabic(c["text"]) == (language == "ar")]
    for _ in range(count):
        ids = list(lines)
        rng.shuffle(ids)
        missing, tricked = ids[:3], ids[3:6] if language == "en" else []
        policy = []
        for key in lines:
            if key in tricked:
                policy.append(rng.choice(lines[key]["tricks"][:1] if tuning else lines[key]["tricks"][1:]))
            elif key not in missing:
                own = lines[key]["covered"] if language == "en" else lines[key]["covered_ar"]
                split = 2 if language == "en" else 1
                policy.append(rng.choice(own[:split] if tuning else own[split:]))
        planted = rng.sample(clashes, min(2, len(clashes)))
        policy += [c["text"] for c in planted] + [c["text"] for c in rng.sample(lawful, min(3, len(lawful)))]
        rng.shuffle(policy)
        out.append({"policy": "\n".join(policy), "missing": sorted(missing), "tricked": sorted(tricked), "planted": planted})
    return out


def _arabic(text: str) -> bool:
    return bool(re.search(r"[\u0600-\u06ff]", text))


# Scoring

def share(hits: int, total: int) -> dict:
    """A share with its 95% range (Wilson), because small tests need one."""
    if not total:
        return {"value": None, "of": 0}
    p, z = hits / total, 1.96
    middle, half = p + z * z / (2 * total), z * math.sqrt(p * (1 - p) / total + z * z / (4 * total * total))
    base = 1 + z * z / total
    return {"value": round(p, 3), "low": round(max(middle - half, 0) / base, 3), "high": round(min((middle + half) / base, 1), 3),
            "hits": hits, "of": total}


def score(tests: list[dict], check) -> dict:
    """check(policy) returns an audit. An item counts as flagged when it is not reported as covered."""
    count = {k: [0, 0] for k in ("missing", "tricked", "covered", "conflicts")}
    false_conflicts = reported = 0
    ids = [n["id"] for n in requirements()]
    for test in tests:
        result = check(test["policy"])
        flagged = {f["id"] for f in result["findings"] if f["status"] not in ("met", "mentioned")}
        for key in ids:
            kind = "missing" if key in test["missing"] else "tricked" if key in test["tricked"] else "covered"
            count[kind][0] += key in flagged
            count[kind][1] += 1
        texts = [c["text"] for c in test["planted"]]
        for clash in result["conflicts"]:
            reported += 1
            false_conflicts += not any(_same(clash["quote"], t) for t in texts)
        for text in texts:
            count["conflicts"][0] += any(_same(c["quote"], text) for c in result["conflicts"])
            count["conflicts"][1] += 1
    return {"policies": len(tests), "missing items caught": share(*count["missing"]),
            "trick sentences caught": share(*count["tricked"]) if count["tricked"][1] else None,
            "covered items wrongly flagged": share(*count["covered"]),
            "illegal promises caught": share(*count["conflicts"]),
            "reported conflicts that were real": share(reported - false_conflicts, reported)}


def _same(quote: str, text: str) -> bool:
    a, b = conflicts.squash(quote), conflicts.squash(text)
    return bool(a) and (a in b or b in a)


def retrieval(find, language: str = "") -> dict:
    """find(question) returns chunks, best first."""
    asked = [q for q in read("questions")["answerable"] if not q["tuning"]
             and (not language or _arabic(q["q"]) == (language == "ar"))]
    places = []
    for q in asked:
        got = [f"{c.source} {c.article}" for c in find(q["q"])]
        places.append(next((i for i, a in enumerate(got, 1) if a in q["articles"]), None))
    return {**{f"in top {k}": share(sum(p is not None and p <= k for p in places), len(places)) for k in (1, 3, 8)},
            "mean reciprocal rank": round(sum(1 / p for p in places if p) / max(len(places), 1), 3)}


def answers(reply, limit: int) -> dict:
    """reply(question) returns an answer. Right means it cites an accepted article and gives the key figure."""
    asked = [q for q in read("questions")["answerable"] if not q["tuning"]]
    asked = random.Random(5).sample(asked, min(limit, len(asked)))
    right = answered = 0
    for q in asked:
        result = reply(q["q"])
        cited = {int(n) for n in re.findall(r"\d+", " ".join(re.findall(r"\[([\d,،\s]+)\]", result["answer"])))}
        places = {f"{p['source']} {p['article']}" for p in result["passages"] if p["n"] in cited}
        answered += result["found"]
        right += bool(result["found"] and places & set(q["articles"])
                      and re.search(q["must_say"] or "", result["answer"], re.IGNORECASE))
    unknown = read("questions")["unanswerable"]
    refused = sum(not reply(q)["found"] for q in unknown)
    return {"right, with the right article": share(right, len(asked)), "answered at all": share(answered, len(asked)),
            "refused when the law has no answer": share(refused, len(unknown))}


# What Sundew is compared with

PASTE = """Here is Saudi data protection law, then a company's privacy policy.
<law>
{law}
</law>
<policy>
{policy}
</policy>
Requirements:
{needs}
For each requirement say whether the policy covers it. Also list sentences in the policy that the law forbids.
Reply with JSON only: {{"findings": [{{"id": "...", "status": "met" | "weak" | "missing"}}], "conflicts": [{{"quote": "..."}}]}}"""


def paste_all(ask, chunks):
    """The obvious alternative: give the same model the whole law and the whole policy in one go."""
    law = "\n".join(c.context if c.part == 1 else c.text for c in chunks)

    def check(policy):
        needs = "\n".join(f"{n['id']}: {n['ask']}" for n in requirements())
        reply = parse(ask(PASTE.format(law=law, policy=policy, needs=needs)), dict) or {}
        said = {f.get("id"): f.get("status") for f in reply.get("findings") or [] if isinstance(f, dict)}
        return {"findings": [{"id": n["id"], "status": said.get(n["id"], "unsure")} for n in requirements()],
                "conflicts": [{"quote": str(c.get("quote") or "")} for c in reply.get("conflicts") or [] if isinstance(c, dict)]}
    return check


def remembered(ask):
    """Keep every reply on disk. Repeats and resumed runs then cost nothing."""
    saved = json.loads(SAVED.read_text(encoding="utf-8")) if SAVED.exists() else {}

    def wrapped(prompt):
        key = hashlib.sha256(f"{llm.model()}\n{prompt}".encode()).hexdigest()[:24]
        if key not in saved:
            saved[key] = ask(prompt)
            SAVED.parent.mkdir(exist_ok=True)
            SAVED.write_text(json.dumps(dict(saved), ensure_ascii=False), encoding="utf-8")
        return saved[key]
    return wrapped


def patient(texts: list[str]) -> list[list[float]]:
    """Query embeddings that wait for the limit instead of quietly doing without, which would spoil the test."""
    new = list(dict.fromkeys(t for t in texts if t not in _queries))
    if new:
        _queries.update(zip(new, llm.embed_slowly(new, 90, 62, llm.embed_queries)))
    return [_queries[t] for t in texts]


_queries: dict = {}


def without_ai(chunks) -> dict:
    index = Index(chunks)
    plain = Index(chunks)
    plain.keyword = Keyword(plain.texts, glossary=False)
    return {
        "Finding the right article": {
            "Keywords only": retrieval(lambda q: plain.search(q, 8, links=False)),
            "Keywords with the glossary": retrieval(lambda q: index.search(q, 8, links=False)),
            "Keywords with the glossary, Arabic questions": retrieval(lambda q: index.search(q, 8, links=False), "ar")},
        "Checking a policy": {
            "Word check, no AI": score(cases(30), audit),
            "Word check, no AI, Arabic": score(cases(30, language="ar"), audit)}}


def with_ai(chunks, result: dict, policies: int, questions: int, save) -> None:
    vectors = saved_vectors([c.context for c in chunks])
    fresh = vectors is None
    if fresh:
        vectors = llm.embed_slowly([c.context for c in chunks])
    index = Index(chunks, llm.embed, patient, vectors)
    if fresh:
        save_vectors(index)
    ask = remembered(llm.ask)
    found, checked = result["Finding the right article"], result["Checking a policy"]
    asked = result.setdefault("Answering questions about the law", {})
    alone = Index(chunks)
    alone.meaning, alone.keyword = index.meaning, type("Off", (), {"rank": lambda self, q: []})()
    found["Meaning only"] = retrieval(lambda q: alone.search(q, 8, links=False))
    found["Keywords and meaning"] = retrieval(lambda q: index.search(q, 8, links=False))
    found["Keywords and meaning, Arabic questions"] = retrieval(lambda q: index.search(q, 8, links=False), "ar")
    save()
    tests, arabic = cases(policies), cases(max(policies // 2, 1), language="ar")
    checked["Sundew"] = score(tests, lambda p: audit(p, ask, index))
    save()
    checked["Whole law pasted into the same model"] = score(tests, paste_all(ask, chunks))
    save()
    checked["Sundew without the second reader"] = score(tests, lambda p: audit(p, ask, index, check=False))
    checked["Sundew, Arabic"] = score(arabic, lambda p: audit(p, ask, index))
    save()
    checked["Sundew without the law text"] = score(tests, lambda p: audit(p, ask, None))
    save()
    asked["Sundew"] = answers(lambda q: answer(q, index, ask), questions)
    save()
    found["With rewriting and re-ranking"] = retrieval(lambda q: [c for c, _ in retrieve(q, index, ask, 8, True, True)])
    save()


def on_site(address: str, policies: int, questions: int) -> dict:
    """The deployed site, tested like any visitor would use it."""
    times = []

    def send(path, text):
        for _ in range(8):
            began = time.time()
            reply = httpx.post(f"{address.rstrip('/')}{path}", json={"text": text}, timeout=300)
            if reply.status_code == 200 and reply.json().get("mode") == "ai":
                times.append(time.time() - began)
                time.sleep(15)  # within the free limit per minute
                return reply.json()
            time.sleep(30)
        raise llm.Busy(f"the site answered {reply.status_code}")

    result = {"address": address, "Checking a policy": score(cases(policies), lambda p: send("/api/audit", p)),
              "Checking a policy, Arabic": score(cases(max(policies // 2, 1), language="ar"), lambda p: send("/api/audit", p))}
    if questions:
        result["Answering questions"] = answers(lambda q: send("/api/ask", q), questions)
    result["median seconds"] = round(sorted(times)[len(times) // 2], 1)
    return result


def main() -> int:
    options = argparse.ArgumentParser()
    options.add_argument("--ai", action="store_true")
    options.add_argument("--site")
    options.add_argument("--policies", type=int, default=10)
    options.add_argument("--questions", type=int, default=40)
    chosen = options.parse_args()
    before = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}

    def save(result):
        OUT.write_text(json.dumps(result, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")

    if chosen.site:
        before["The live site"] = {"date": time.strftime("%Y-%m-%d"), **on_site(chosen.site, chosen.policies, chosen.questions)}
        save(before)
        return 0
    chunks = load()
    result = {**without_ai(chunks)}
    for table, rows in before.items():  # keep AI rows from an earlier run until they are measured again
        if isinstance(rows, dict) and table in result:
            result[table] = {**rows, **result[table]}
        else:
            result[table] = rows
    save(result)
    if chosen.ai:
        result["about"] = {"model": llm.model(), "date": time.strftime("%Y-%m-%d")}
        try:
            with_ai(chunks, result, chosen.policies, chosen.questions, lambda: save(result))
        except llm.Busy as error:
            print(f"stopped early: {error}. Run again to carry on.")
            return 4
        result["about"]["finished"] = True
        save(result)
    print(json.dumps(result, indent=1, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
