"""A rumour and a two language contract: nothing is said without words that are really there."""
import json

from sundew import library
from sundew.claim import judge, split, twins

LAWS = library.load()


def reader(reply):
    def ask(prompt):
        if prompt.startswith("You help search"):
            return json.dumps({"search": ["مدة فترة التجربة"], "laws": [next(n for n, law in enumerate(LAWS.laws, 1) if law["title"] == "نظام العمل")]})
        place = next(n for n in range(1, 60) if f"[{n}] نظام العمل، المادة الثالثة والخمسون" in prompt)
        return json.dumps({"passage": place, **reply}, ensure_ascii=False)
    return ask


def test_a_verdict_needs_the_laws_own_words():
    good = {"verdict": "false", "say": "At most 180 days.", "quote": "على ألا يزيد مجموع المدة في جميع الأحوال على (مائة وثمانين) يوماً"}
    assert judge("A trial period can last a year", LAWS, reader(good))["article"] == "المادة الثالثة والخمسون"
    assert judge("A trial period can last a year", LAWS, reader({**good, "quote": "التجربة سنة كاملة للجميع"}))["verdict"] == "unknown"
    assert judge("A trial period can last a year", LAWS, reader({**good, "say": "At most 240 days."}))["verdict"] == "unknown"


def test_one_file_is_taken_apart_and_invented_quotes_are_dropped():
    both = "مدة العقد سنتان.\nThe contract lasts one year.\nيدفع الطرف الأول الأجرة.\nThe first party pays the rent."
    assert split(both) == ("مدة العقد سنتان.\nيدفع الطرف الأول الأجرة.", "The contract lasts one year.\nThe first party pays the rent.")
    real = {"arabic": "مدة العقد سنتان", "english": "The contract lasts one year", "means": "Two years, not one.", "hurts": "high"}
    got = twins(both, "", lambda _: json.dumps({"traps": [real, {**real, "english": "The contract lasts ten years"}]}))
    assert [t["means"] for t in got["traps"]] == ["Two years, not one."]
