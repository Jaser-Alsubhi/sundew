"""Planted-gap tests: build policies with known holes and see whether they are caught."""
import json
import random

from loophole.audit import audit
from loophole.corpus import DATA


def cases(seed: int = 7, count: int = 30) -> list[dict]:
    lines = json.loads((DATA / "eval_sentences.json").read_text(encoding="utf-8"))
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        gaps = set(rng.sample(sorted(lines), rng.randint(1, 5)))
        policy = "\n".join(rng.choice(options) for key, options in lines.items() if key not in gaps)
        out.append({"policy": policy, "gaps": sorted(gaps)})
    return out


def score(tests: list[dict], ask=None, index=None) -> dict:
    hit = missed = false_alarm = 0
    for test in tests:
        found = {f["id"] for f in audit(test["policy"], ask, index)["findings"] if f["status"] == "missing"}
        hit += len(found & set(test["gaps"]))
        missed += len(set(test["gaps"]) - found)
        false_alarm += len(found - set(test["gaps"]))
    return {"policies": len(tests), "gaps_caught": hit / max(hit + missed, 1),
            "alarms_that_were_right": hit / max(hit + false_alarm, 1)}


if __name__ == "__main__":
    print(json.dumps(score(cases()), indent=2))
