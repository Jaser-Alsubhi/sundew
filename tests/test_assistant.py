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
    assert say({"kind": "talk", "reply": "Hello.", "tool": "/check"}, "hi") == {"kind": "talk", "text": "Hello.", "sources": [], "tool": "/check"}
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
        assert len(TOOLS) > 8 and all(client.get(tool).status_code == 200 for tool in TOOLS)
        assert client.get("/?check=shop.sa", follow_redirects=False).headers["location"] == "/policy?check=shop.sa"
        assert client.post("/api/chat", json={"messages": [{"role": "user", "text": "hi"}]}).status_code == 503
        assert client.post("/api/library/review", json={"text": "The employee shall work twelve hours a day."}).status_code == 503


def test_sorting():
    assert sort("Our privacy policy explains how we use personal data.") == "/policy"
    assert sort("The employee shall work eight hours a day.") == "/check"
