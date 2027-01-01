"""Write docs/RESULTS.md and the table in the README from data/scores.json, so no number is typed by hand."""
import json
import re

from sundew.corpus import DATA

ROOT = DATA.parent
CHECKS = {"missing items caught": "Missing items caught", "trick sentences caught": "Trick sentences caught",
          "illegal promises caught": "Illegal promises caught", "covered items wrongly flagged": "Good items wrongly flagged",
          "reported conflicts that were real": "Reported conflicts that were real"}
PLACES = {"in top 1": "First", "in top 3": "In first 3", "in top 8": "In first 8"}
ORDER = ["Sundew", "Sundew, Arabic", "Whole law pasted into the same model", "Sundew without the second reader",
         "Sundew without the law text", "Word check, no AI", "Word check, no AI, Arabic"]


def cell(share, ranges=True) -> str:
    if not share or share.get("value") is None:
        return "–"
    text = f"{share['value']:.0%}"
    return f"{text} ({share['hits']}/{share['of']}, {share['low']:.0%}–{share['high']:.0%})" if ranges else text


def table(rows: dict, columns: dict, ranges=True) -> str:
    lines = ["| | " + " | ".join(columns.values()) + " |", "|---" * (len(columns) + 1) + "|"]
    names = [n for n in ORDER if n in rows] + [n for n in rows if n not in ORDER]
    return "\n".join(lines + [f"| {n} | " + " | ".join(cell(rows[n].get(c), ranges) for c in columns) + " |" for n in names])


def summary(scores: dict) -> str:
    checks = scores["Checking a policy"]
    shown = {n: checks[n] for n in ("Sundew", "Whole law pasted into the same model", "Word check, no AI") if n in checks}
    columns = {k: CHECKS[k] for k in list(CHECKS)[:4]}
    lines = [table(shown, columns, ranges=False), ""]
    if "Sundew" in checks:
        lines += [f"Measured on {checks['Sundew']['policies']} written test policies with {scores['about']['model']}, "
                  f"{scores['about']['date']}. The ranges, the Arabic results and what each part adds are in "
                  "[docs/RESULTS.md](docs/RESULTS.md)."]
    else:
        lines += ["Only the word check, which uses no AI, has been measured on this test so far. "
                  "The AI rows appear once they have really been run."]
    return "\n".join(lines)


def full(scores: dict) -> str:
    out = ["# Test results", "", "Written by `python -m sundew.report` from [`data/scores.json`](../data/scores.json). "
           "How the tests work is explained in [HOW_IT_WORKS.md](HOW_IT_WORKS.md#testing).", ""]
    if scores.get("about"):
        out += [f"Model: {scores['about']['model']}, {scores['about']['date']}.", ""]
    duel = re.search(r"<!-- duel -->\n(.*?)<!-- /duel -->", (ROOT / "README.md").read_text(encoding="utf-8"), re.DOTALL)
    if duel:
        out += ["## The library of laws", "", duel.group(1).replace("](sundew/", "](../sundew/").strip(), ""]
    out += ["## Checking policies", "", "Each cell shows the share, the count and the 95% range. "
            "For *good items wrongly flagged*, lower is better.", "", table(scores["Checking a policy"], CHECKS), "",
            "## Finding the right article", "", "Forty questions, each with an article known to answer it.", "",
            table(scores["Finding the right article"], PLACES), ""]
    asked = scores.get("Answering questions about the law", {}).get("Sundew")
    if asked:
        out += ["## Answering questions", "", "| | |", "|---|---|", *[f"| {k[0].upper() + k[1:]} | {cell(v)} |" for k, v in asked.items()], ""]
    live = scores.get("The live site")
    if live:
        rows = {n: live[k] for n, k in (("English", "Checking a policy"), ("Arabic", "Checking a policy, Arabic")) if k in live}
        out += [f"## The live site, {live['date']}", "", f"Tested from outside like any visitor. Half the replies took under "
                f"{live['median seconds']} seconds.", "", table(rows, CHECKS), ""]
        if "Answering questions" in live:
            out += ["| Questions | |", "|---|---|", *[f"| {k[0].upper() + k[1:]} | {cell(v)} |" for k, v in live["Answering questions"].items()], ""]
    return "\n".join(out)


def main() -> None:
    scores = json.loads((DATA / "scores.json").read_text(encoding="utf-8"))
    (ROOT / "docs" / "RESULTS.md").write_text(full(scores), encoding="utf-8")
    readme = ROOT / "README.md"
    block = f"<!-- scores -->\n{summary(scores)}\n<!-- /scores -->"
    text = re.sub(r"<!-- scores -->.*<!-- /scores -->", lambda _: block, readme.read_text(encoding="utf-8"), flags=re.DOTALL)
    readme.write_text(text, encoding="utf-8")


if __name__ == "__main__":
    main()
