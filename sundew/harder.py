"""The hard tests that need the AI: questions in dialect, mixed languages and built on a wrong fact, and thirty lawful contracts.

Replies are saved as they arrive, so a run that meets the daily limit carries on the next time.

    python -m sundew.harder        needs LLM_API_KEY, writes data/library/harder_scores.json"""
import json
import re
import sys
import time

from sundew import library, llm
from sundew.corpus import DATA
from sundew.evaluate import remembered

OUT = DATA / "library" / "harder_scores.json"


def main() -> int:
    laws, ask = library.load(), remembered(lambda prompt: llm.ask(prompt, tries=6))
    asked = json.loads((DATA / "library" / "harder.json").read_text(encoding="utf-8"))
    asked += json.loads((DATA / "library" / "reported.json").read_text(encoding="utf-8"))  # mistakes visitors reported, with the right answer filled in
    fair = json.loads((DATA / "eval" / "fair.json").read_text(encoding="utf-8"))["contracts"]
    score = {"date": time.strftime("%Y-%m-%d"), "questions": {}, "missed": [], "fair contracts": {"done": 0, "clean": 0, "false alarms": []}, "finished": False}
    done = 0
    try:
        for q in sorted(asked, key=lambda q: ("reported", "false", "dialect", "mixed").index(q["how"])):  # the riskiest first
            reply = library.answer(q["ask"], laws, ask)
            cited = {int(n) for group in re.findall(r"\[([\d,،\s]+)\]", reply["answer"]) for n in re.findall(r"\d+", group)}
            right = bool(re.search(q["must"], reply["answer"], re.IGNORECASE))
            named = any(p["n"] in cited and q["law"] in p["title"] and q["article"] in p["article"] for p in reply["passages"])
            row = score["questions"].setdefault(q["how"], {"asked": 0, "right": 0, "right article": 0, "no answer": 0})
            row["asked"] += 1
            row["right"] += right
            row["right article"] += named
            row["no answer"] += not reply["found"]
            if not right:
                score["missed"].append({"ask": q["ask"], "said": reply["answer"][:400]})
            done += 1
        for c in fair:
            alarms = [{"contract": c["name"], "quote": p["quote"], "why": p["why"]} for p in library.review(c["text"], laws, ask)["points"] if p["kind"] == "breaks"]
            row = score["fair contracts"]
            row["done"] += 1
            row["clean"] += not alarms
            row["false alarms"] += alarms
            done += 1
        score["finished"] = True
    except llm.Busy as error:
        print(f"stopped early: {error}. Run again to carry on.")
    OUT.write_text(json.dumps(score, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in score.items() if k != "missed"}, ensure_ascii=False)[:1500])
    return 0 if score["finished"] else 4


if __name__ == "__main__":
    sys.exit(main())
