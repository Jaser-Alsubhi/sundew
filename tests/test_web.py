from fastapi.testclient import TestClient

from web.app import app


def test_page_and_screen(monkeypatch):
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    client = TestClient(app)
    assert "Loophole" in client.get("/").text
    reply = client.post("/api/audit", json={"text": "We delete your data after one year."})
    assert reply.json()["mode"] == "keyword screen" and len(reply.json()["findings"]) == 16


def test_file_upload_and_limits():
    client = TestClient(app)
    assert client.post("/api/extract", content=b"We delete data.").json()["text"] == "We delete data."
    assert client.post("/api/extract", content=b"%PDF-broken").status_code == 400
    assert client.post("/api/extract", content=b"x" * 5_000_001).status_code == 413
    assert client.get("/health").json() == {"ok": True}


def test_article_viewer_and_scores():
    client = TestClient(app)
    assert "purpose" in client.get("/api/article/law/12").json()["text"].lower()
    assert client.get("/api/article/law/999").status_code == 404
    assert "How accurate" in client.get("/scores").text
    assert "keyword screen, English" in client.get("/api/scores").json()
