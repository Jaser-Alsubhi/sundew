import json

from fastapi.testclient import TestClient

from sundew import house
from web import app as site

TEXT = "Service agreement. The customer pays each invoice within 15 days. Disputes go to the courts in Riyadh."


def test_a_verdict_needs_words_that_are_in_the_contract():
    reply = json.dumps([{"rule": 1, "state": "broken", "quote": "pays each invoice within 15 days", "why": "15 is less than 60."},
                        {"rule": 2, "state": "kept", "quote": "The supplier pays all costs", "why": "Made up."}, {"rule": 3, "state": "silent", "quote": "", "why": "Nothing on it."}])
    out = house.hold(TEXT, ["We pay in 60 days or more", "No hidden costs", "No automatic renewal", "Left out by the model"], lambda prompt: reply)
    assert [r["state"] for r in out] == ["broken", "unsure", "silent", "unsure"] and out[1]["quote"] == ""


def test_a_broken_reply_judges_nothing():
    assert [r["state"] for r in house.hold(TEXT, ["One rule"], lambda prompt: "no idea")] == ["unsure"]


def test_stamps_change_with_the_law():
    with TestClient(site.app) as client:
        stamps = client.get("/api/stamps").json()
        assert len(stamps) > 500 and all(len(s) == 8 for s in stamps.values())
