import json

import pytest
from fastapi.testclient import TestClient

from sundew import llm
from web import app as site
from web.words import WORDS


@pytest.fixture
def client(monkeypatch):
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    site._recent.clear()
    return TestClient(site.app)


@pytest.mark.parametrize("path", [p for p in site.PAGES if p not in ("account", "team")])
def test_every_page_in_both_languages(client, path):
    english, arabic = client.get(f"/{path}"), client.get(f"/ar/{path}".rstrip("/"))
    assert english.status_code == arabic.status_code == 200
    assert 'lang="en" dir="ltr"' in english.text and 'lang="ar" dir="rtl"' in arabic.text


def test_every_word_has_both_languages():
    assert all(len(pair) == 2 and all(pair) for pair in WORDS.values())


def test_links_inside_the_site_work(client):
    import re
    links = {link for path in site.PAGES for link in re.findall(r'href="(/[^"#]*)', client.get(f"/{path}").text)}
    assert all(client.get(link).status_code == 200 for link in links)


def test_missing_page(client):
    assert client.get("/nope").status_code == 404 and "not here" in client.get("/nope").text
    assert client.get("/api/article/law/999").json() == {"detail": "No such article."}


def test_check_without_ai(client):
    reply = client.post("/api/audit", json={"text": "We reply to every request within 90 days."}).json()
    assert reply["mode"] == "word check" and len(reply["findings"]) == 16 and reply["conflicts"][0]["id"] == "slow-reply"


def test_a_tired_model_falls_back_to_the_word_check(client, monkeypatch):
    def busy(*_, **__):
        raise llm.Busy("status 429")
    monkeypatch.setenv("LLM_API_KEY", "not-a-key")
    monkeypatch.setattr(llm, "ask", busy)
    monkeypatch.setattr(llm, "embed", busy)
    monkeypatch.setattr(site, "_ready", {})
    reply = client.post("/api/audit", json={"text": "We delete your data after one year."}).json()
    assert reply["mode"] == "word check" and reply["note"] == "busy"


def test_the_quick_part_needs_no_ai_and_has_no_limit(client, monkeypatch):
    monkeypatch.setenv("LLM_API_KEY", "not-a-key")
    for _ in range(12):
        reply = client.post("/api/audit", json={"text": "We reply to every request within 90 days.", "quick": True})
    assert reply.json()["conflicts"][0]["id"] == "slow-reply"


def test_a_slow_or_failing_model_is_overtaken(monkeypatch):
    import time
    monkeypatch.delenv("LLM_MODEL", raising=False)
    speed = {"gemini-3.5-flash-lite": .5, "gemini-3.6-flash": None, "gemini-3.8-flash": 0}

    def ask(prompt, name, tries):
        if speed[name] is None:
            raise llm.Busy("status 429")
        time.sleep(speed[name])
        return name
    monkeypatch.setattr(llm, "ask", ask)
    monkeypatch.setattr(llm, "PAUSE", 0)
    assert llm.ask_any("x", patience=.05) == "gemini-3.8-flash" and llm.ask_any("x", patience=2) == "gemini-3.5-flash-lite"
    speed.update(dict.fromkeys(speed))
    with pytest.raises(llm.Busy):
        llm.ask_any("x", patience=.05)


def test_uploads(client):
    assert client.post("/api/extract", content=b"We delete data.").json()["text"] == "We delete data."
    assert client.post("/api/extract", content=b"%PDF-broken").status_code == 400
    assert client.post("/api/extract", content=b"<html><body><p>We delete data.</p></body></html>").json()["text"] == "We delete data."
    assert client.post("/api/extract", content=rb"{\rtf1 We \b delete\b0  data.\par}").json()["text"].split() == ["We", "delete", "data."]
    assert "AI" in client.post("/api/extract", content=b"\x89PNG\r\n\x1a\nxxxx").json()["detail"]
    assert client.post("/api/extract", content=b"x" * 5_000_001).status_code == 413


def test_each_visitor_has_their_own_limit(client):
    def ask(who):
        return client.post("/api/ask", json={"text": "breach"}, headers={"x-forwarded-for": f"{who}, 10.0.0.1"}).status_code
    assert [ask("1.1.1.1") for _ in range(11)][-1] == 429
    assert ask("2.2.2.2") == 200


def test_articles_and_scores(client):
    assert "purpose" in client.get("/api/article/law/12").json()["text"].lower()
    assert "Checking a policy" in client.get("/api/scores").json()
    assert json.loads(client.get("/api/openapi.json").text)["info"]["title"] == "Sundew"


def test_a_forged_address_does_not_dodge_the_limit(client):
    codes = [client.post("/api/compare", json={"page": "https://a.com/x.js", "policy": "We collect names."},
                         headers={"cf-connecting-ip": "5.5.5.5", "x-forwarded-for": f"1.2.3.{n}"}).status_code for n in range(12)]
    assert codes == [200] * 10 + [429] * 2


def test_a_used_up_day_is_said_as_it_is(monkeypatch):
    import httpx
    from fastapi.testclient import TestClient

    from web import app as web
    monkeypatch.setenv("LLM_API_KEY", "x")
    monkeypatch.setattr(llm, "PAUSE", 0)
    monkeypatch.setattr(llm.httpx, "post", lambda *a, **k: httpx.Response(429, text='{"quotaId": "GenerateRequestsPerDayPerProjectPerModel-FreeTier"}'))
    with pytest.raises(llm.Spent):
        llm.ask_any("x", patience=.05)
    web._recent.clear()
    reply = TestClient(web.app).post("/api/library/review", json={"text": "The employee works twelve hours a day with no overtime pay."})
    assert reply.status_code == 503 and "reached today's AI limit" in reply.json()["detail"]


def test_a_huge_request_is_turned_away(client):
    assert client.post("/api/ask", content=b"x" * 6_500_000).status_code == 413

    def pieces():
        for _ in range(70):
            yield b"x" * 100_000
    assert client.post("/api/ask", content=pieces()).status_code == 413
