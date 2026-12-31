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


@pytest.mark.parametrize("path", list(site.PAGES))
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
    def busy(*_):
        raise llm.Busy("status 429")
    monkeypatch.setenv("LLM_API_KEY", "not-a-key")
    monkeypatch.setattr(llm, "ask", busy)
    monkeypatch.setattr(llm, "embed", busy)
    monkeypatch.setattr(site, "_ready", {})
    reply = client.post("/api/audit", json={"text": "We delete your data after one year."}).json()
    assert reply["mode"] == "word check" and reply["note"] == "busy"


def test_uploads(client):
    assert client.post("/api/extract", content=b"We delete data.").json()["text"] == "We delete data."
    assert client.post("/api/extract", content=b"%PDF-broken").status_code == 400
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
