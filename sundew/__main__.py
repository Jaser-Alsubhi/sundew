"""Sundew on the command line.

    python -m sundew check policy.pdf          a file, a web address, or - for what is piped in
    python -m sundew ask "When must a breach be reported?"
    python -m sundew check policy.md --strict  exit code 1 when a promise breaks the law, for automatic checks
"""
import argparse
import sys
from pathlib import Path

from sundew import llm
from sundew.ask import answer
from sundew.audit import audit
from sundew.corpus import NAMES, load
from sundew.page import Unreadable, text_from
from sundew.search import Index, saved_vectors
from sundew.site import visit

SAID = {"seen": "no policy to compare it with", "hinted": "only hinted at", "silent": "the policy never mentions it"}


def _index() -> Index:
    chunks = load()
    vectors = saved_vectors([c.context for c in chunks]) if llm.available() else None
    return Index(chunks, llm.embed if vectors is not None else None, llm.embed_queries, vectors)


def _place(item: dict) -> str:
    return f"{NAMES[item['source']]}, Article {item['article']}"


def check(target: str, strict: bool) -> int:
    site = None
    if target == "-":
        text = sys.stdin.read()
    elif Path(target).exists():
        text = text_from(Path(target).read_bytes())
    else:
        site = visit(target if "://" in target else f"https://{target}")
        text = site["text"]
        for d in site["does"]:
            if d["status"] != "named":
                print(f"ON THE SITE  {d['name']}: {SAID[d['status']]}")
        if not text:
            print("No privacy policy could be read there.")
            return 1
    result = audit(text, llm.ask_any if llm.available() else None, _index() if llm.available() else None)
    for c in result["conflicts"]:
        print(f"BREAKS THE LAW  {_place(c)}\n  policy: {c['quote']}\n  law:    {c['law_quote']}\n  say:    {c['instead']}")
    for f in result["findings"]:
        if f["status"] in ("missing", "weak"):
            print(f"{f['status'].upper():14}  {f['ask']} ({_place(f)})")
    missing = sum(f["status"] == "missing" for f in result["findings"])
    print(f"\n{len(result['conflicts'])} breaking the law, {missing} missing. Checked with {'AI' if result['mode'] == 'ai' else 'the written rules only, set LLM_API_KEY for the full check'}.")
    return int(strict and bool(result["conflicts"]))


def main() -> int:
    options = argparse.ArgumentParser(prog="sundew", description="Checks privacy policies against Saudi data protection law.")
    commands = options.add_subparsers(dest="command", required=True)
    one = commands.add_parser("check", help="check a file, a website or piped text")
    one.add_argument("target")
    one.add_argument("--strict", action="store_true", help="fail when a promise breaks the law")
    commands.add_parser("ask", help="ask the law a question").add_argument("question")
    chosen = options.parse_args()
    try:
        if chosen.command == "check":
            return check(chosen.target, chosen.strict)
        result = answer(chosen.question, _index(), llm.ask_any if llm.available() else None)
    except (Unreadable, llm.Busy) as error:
        print(error, file=sys.stderr)
        return 2
    print(result["answer"] or "Closest passages:")
    for p in result["passages"]:
        if f"[{p['n']}]" in result["answer"] or (not result["answer"] and p["n"] < 5):
            print(f"[{p['n']}] {_place(p)}: {p['text']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
