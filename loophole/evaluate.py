"""Planted-gap tests: build policies with known holes and see whether they are caught."""
import json
import random
import re

from loophole import llm
from loophole.audit import audit, requirements
from loophole.corpus import DATA, load
from loophole.search import Index


def cases(seed: int = 7, count: int = 30, name: str = "eval_sentences.json") -> list[dict]:
    lines = json.loads((DATA / name).read_text(encoding="utf-8"))
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        gaps = set(rng.sample(sorted(lines), rng.randint(1, 5)))
        policy = "\n".join(rng.choice(options) for key, options in lines.items() if key not in gaps)
        out.append({"policy": policy, "gaps": sorted(gaps)})
    return out


def score(tests: list[dict], ask=None, index=None, method=None, check: bool = True) -> dict:
    method = method or (lambda policy: {f["id"] for f in audit(policy, ask, index, check)["findings"]
                                        if f["status"] == "missing"})
    hit = missed = false_alarm = 0
    for test in tests:
        found = method(test["policy"])
        hit += len(found & set(test["gaps"]))
        missed += len(set(test["gaps"]) - found)
        false_alarm += len(found - set(test["gaps"]))
    return {"policies": len(tests), "gaps_caught": hit / max(hit + missed, 1),
            "alarms_that_were_right": hit / max(hit + false_alarm, 1)}


def traps(ask=None, index=None) -> float:
    """Share of trick sentences wrongly accepted as covering their requirement. Lower is better."""
    cases_ = json.loads((DATA / "eval_traps.json").read_text(encoding="utf-8"))
    fooled = sum(f["id"] == key and f["status"] in ("met", "mentioned")
                 for key, sentence in cases_.items() for f in audit(sentence, ask, index)["findings"])
    return fooled / len(cases_)


def paste_all(ask):
    """The baseline to beat: one call with every requirement and the whole policy."""
    def method(policy):
        wanted = "\n".join(f"{n['id']}: {n['ask']}" for n in requirements())
        reply = ask(f"List the ids of the requirements this privacy policy does not cover, "
                    f"separated by commas.\n{wanted}\n<policy>\n{policy}\n</policy>")
        return {n["id"] for n in requirements() if re.search(rf"\b{n['id']}\b", reply)}
    return method


def recall(index, k: int = 3, links: bool = False) -> float:
    """Share of requirements whose own article is among the top k found."""
    needs = requirements()
    hits = sum(any(c.source == ("law" if n["law"] == "PDPL" else "regulation") and c.article == str(n["article"])
                   for c in index.search(n["ask"], limit=k, links=links)) for n in needs)
    return hits / len(needs)


def main() -> None:
    result = {"keyword screen, English": score(cases()),
              "keyword screen, Arabic": score(cases(name="eval_sentences_ar.json"))}
    result["keyword screen fooled by trick sentences"] = traps()
    chunks = load()
    index = Index(chunks, llm.embed if llm.available() else None) if chunks else None
    if index:
        result["right article in top 3"] = recall(index)
        result["right article in top 3, following links"] = recall(index, links=True)
        if index.meaning:
            result["right article in top 3, keyword only"] = recall(Index(chunks))
    if llm.available():  # these cost model calls, so they use fewer policies
        tests = cases(count=10)
        result["paste it all"] = score(tests, method=paste_all(llm.ask))
        result["audit, no second check"] = score(tests, llm.ask, index, check=False)
        result["audit, full"] = score(tests, llm.ask, index)
        result["audit fooled by trick sentences"] = traps(llm.ask, index)
    text = json.dumps(result, indent=2)
    (DATA / "scores.json").write_text(text + "\n", encoding="utf-8")
    print(text)


if __name__ == "__main__":
    main()
