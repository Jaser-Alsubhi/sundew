import json

from sundew.assistant import TOOLS, sort, talk
from sundew.corpus import load
from sundew.library import Library
from sundew.search import Index

INDEX, NONE = Index(load()), Library([])


def say(plan, text, answer="Within 72 hours [1]."):
    def ask(prompt):
        if prompt.startswith("You are Sundew"):
            return json.dumps(plan)
        if prompt.startswith("Check an answer"):
            return '{"ok": true}'
        return json.dumps({"found": bool(answer), "answer": answer})
    return talk([{"role": "user", "text": text}], "/", "en", lambda: INDEX, NONE, ask)


def test_small_talk_and_a_question_back():
    assert say({"kind": "talk", "reply": "Hello.", "tool": "/check"}, "hi") == {"kind": "talk", "text": "Hello.", "sources": [], "tool": "/check", "facts": {}, "next": []}
    assert say({"kind": "back", "reply": "Does it have an end date?", "tool": "/evil"}, "i want to quit")["tool"] == ""


def test_legal_answers_come_from_the_law_or_not_at_all():
    good = say({"kind": "law", "question": "When must a breach be reported?"}, "when?")
    assert good["kind"] == "law" and good["sources"][0]["link"].startswith("/law#")
    bad = say({"kind": "law", "question": "When must a breach be reported?", "reply": "Trust me, 5 days"}, "when?", "")
    assert bad["kind"] == "none" and "guess" in bad["text"] and "5" not in bad["text"]
    assert say({"kind": "tool", "tool": "/breach"}, "our data leaked, when do we report the breach?")["kind"] == "law"  # an unclear plan


def test_the_guide_lists_only_real_pages():
    from fastapi.testclient import TestClient

    from web.app import app
    with TestClient(app) as client:
        assert len(TOOLS) > 8 and all(client.get(tool).status_code == 200 for tool in TOOLS if tool != "/team")  # a team needs accounts, which are off here
        assert client.get("/?check=shop.sa", follow_redirects=False).headers["location"] == "/policy?check=shop.sa"
        assert client.post("/api/chat", json={"messages": [{"role": "user", "text": "hi"}]}).status_code == 503
        assert client.post("/api/library/review", json={"text": "The employee shall work twelve hours a day."}).status_code == 503


def test_sorting():
    assert sort("Our privacy policy explains how we use personal data.") == "/policy"
    assert sort("The employee shall work eight hours a day.") == "/check"


def test_facts_go_to_the_page_only_when_they_fit():
    good = say({"kind": "talk", "reply": "Use this.", "tool": "/fired", "facts": {"wage": 8000, "from": "2020-03-01", "to": "last week", "evil": "x"}, "next": ["And my leave?", "", "Who pays?", "More?"]}, "i was fired")
    assert good["facts"] == {"wage": "8000", "from": "2020-03-01"} and good["next"] == ["And my leave?", "Who pays?"]
    assert say({"kind": "talk", "reply": "r", "tool": "/rent", "facts": {"wage": 8000}}, "x")["facts"] == {}


def test_simpler_words_may_not_add_a_number():
    from sundew.assistant import simpler
    passages = [{"n": 1, "article": 20, "lead": "x", "text": "The Controller shall notify within 72 hours."}]
    assert simpler("Notify within 72 hours [1].", passages, lambda p: "Tell them within 72 hours [1].") == "Tell them within 72 hours [1]."
    assert simpler("Notify within 72 hours [1].", passages, lambda p: "Tell them within 90 hours [1].") == ""


def test_without_ai_the_right_articles_are_still_shown():
    from sundew import assistant, library
    reply = assistant.shelf([{"role": "user", "text": "How long can a probation period be?"}], "en", library.load())
    assert reply["kind"] == "shelf" and any("الثالثة والخمسون" in s["article"] for s in reply["sources"]) and "180 days" in reply["text"]
    assert assistant.shelf([{"role": "user", "text": "hello there"}], "en", library.load()) is None


def test_a_legal_question_is_never_answered_from_memory():
    said = say({"kind": "talk", "reply": "Employers can deduct pay."}, "Can they cut my pay for being late?")
    assert said["kind"] != "talk" and "Employers can deduct" not in said["text"]


def test_not_found_is_said_in_the_visitors_language():
    said = say({"kind": "law", "question": "x"}, "کیا میرا مالک میرا پاسپورٹ اپنے پاس رکھ سکتا ہے؟", answer="")
    assert said["kind"] == "none" and "مجھے" in said["text"]
