"""The helpers: whatever the model says, only words that are really in the law or the paper get through."""
import json

import pytest
from fastapi.testclient import TestClient

from sundew import desk, library
from web.app import app

LAWS = library.load()
QUOTE = "على ألا يزيد مجموع المدة في جميع الأحوال على (مائة وثمانين) يوماً"


def model(answer):
    """A stand in for the AI that finds the trial period article and then answers as told."""
    def ask(prompt):
        if prompt.startswith("You help search"):
            return json.dumps({"search": ["مدة فترة التجربة"], "laws": [next(n for n, law in enumerate(LAWS.laws, 1) if law["title"] == "نظام العمل")]})
        place = next(n for n in range(1, 60) if f"[{n}] نظام العمل، المادة الثالثة والخمسون" in prompt)
        return json.dumps(answer(place), ensure_ascii=False)
    return ask


def test_a_plan_drops_invented_law_and_unknown_pages():
    plan = desk.solve("They keep me on trial for a whole year", LAWS, model(lambda n: {"short": "s", "rights": [
        {"say": "At most 180 days", "passage": n, "law_quote": QUOTE}, {"say": "At most 900 days", "passage": n, "law_quote": QUOTE}, {"say": "x", "passage": n, "law_quote": "هذه كلمات غير موجودة"}],
        "steps": [{"when": "later", "do": "b", "tool": "/nowhere"}, {"when": "today", "do": "a", "tool": "/rights"}]}))
    assert [r["say"] for r in plan["rights"]] == ["At most 180 days"]
    assert [(s["do"], s["tool"]) for s in plan["steps"]] == [("a", "/rights"), ("b", "")]


def test_an_answer_about_a_contract_needs_its_words():
    text = "The trial period is one year. The salary is 6,000 riyals a month."
    good = {"answer": "You are on trial for a year.", "paper_quote": "The trial period is one year", "clash": False}
    assert desk.paper(text, "What if I start?", LAWS, model(lambda n: good))["paper"] == "The trial period is one year"
    assert not desk.paper(text, "What if I start?", LAWS, model(lambda n: {**good, "paper_quote": "The trial period is ten years"}))["answer"]
    assert desk.paper(text, "What if I start?", LAWS, model(lambda n: {**good, "passage": n, "law_quote": QUOTE, "clash": True, "clash_say": "180 days at most"}))["clash"]


def test_a_clause_says_the_same_numbers_twice():
    same = {"title_ar": "ت", "title_en": "T", "ar": "التجربة 90 يوماً.", "en": "The trial is 90 days."}
    assert desk.clause("a 90 day trial", "job", LAWS, model(lambda n: same))["en"]
    assert not desk.clause("a 90 day trial", "job", LAWS, model(lambda n: {**same, "en": "The trial is 60 days."}))["en"]


@pytest.mark.parametrize("line", ["[01/12/2026, 10:15:03 AM] Khalid: I will pay on Sunday", "01/12/2026, 10:15 - Khalid: I will pay on Sunday", "\u200e[٠١/١٢/٢٠٢٦، ١٠:١٥:٠٣ ص] Khalid: I will pay on Sunday"])
def test_a_chat_is_read_from_both_phones(line):
    got = desk.messages(f"{line}\nor Monday\n{line}")
    assert len(got) == 2 and got[0]["who"] == "Khalid" and got[0]["text"] == "I will pay on Sunday\nor Monday"


def test_a_message_in_evidence_is_the_one_that_was_sent():
    chat = "01/12/2026, 10:15 - Khalid: I owe you 5,000\n02/12/2026, 09:00 - Sara: Thanks"
    got = desk.proof(chat, "a debt", lambda _: json.dumps({"story": "s", "picks": [{"n": 1, "shows": "He admits it", "text": "I owe you 9,000"}, {"n": 7, "shows": "x"}]}))
    assert [(p["who"], p["text"]) for p in got["picks"]] == [("Khalid", "I owe you 5,000")]


@pytest.mark.parametrize("text,kind", [("Absher: your account is suspended, open absher-sa.info now", "name"), ("Pay the fine at www.moi-gov-sa.com", "gov"), ("Your parcel waits: bit.ly/3xYz", "short"), ("Log in at https://www.absher.sa", None), ("See https://www.hrsd.gov.sa", None)])
def test_an_address_gives_a_scam_away(text, kind):
    assert [x["kind"] for x in desk.links(text)] == ([kind] if kind else [])
    if kind:  # a rule outranks a model that saw nothing
        assert desk.scam(text + " please hurry", lambda _: '{"verdict": "quiet", "say": ""}')["verdict"] == "doubt"


@pytest.mark.parametrize("path", ["solve", "what-if", "whats-missing", "clause", "chat-proof", "scam", "practise", "talk", "handbook", "many", "affects-me", "study"])
def test_every_helper_opens_in_both_languages(path):
    visitor = TestClient(app)
    assert visitor.get(f"/{path}").status_code == visitor.get(f"/ar/{path}").status_code == 200


def test_a_wrong_passage_number_is_put_right():
    plan = desk.solve("They keep me on trial for a whole year", LAWS, model(lambda n: {"short": "s", "rights": [{"say": "At most 180 days", "passage": n + 1, "law_quote": QUOTE}], "steps": []}))
    assert plan["rights"][0]["article"] == "المادة الثالثة والخمسون" and "now" not in plan["rights"][0]


def test_a_long_odd_message_does_not_slow_the_link_search():
    import time
    began = time.time()
    assert desk.links("-" * 40_000 + "a." * 40_000 + "!") == [] and time.time() - began < .5
    assert [x["kind"] for x in desk.links("أبشر: ادفع الآنabsher-sa.info/pay. أو https://www.bit.ly/x1")] == ["name", "short"]
    assert desk.links("Your order is ready at 5.30, room 2.1") == []
