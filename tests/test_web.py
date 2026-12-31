from fastapi.testclient import TestClient

from web.app import app


def test_page_and_screen(monkeypatch):
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    client = TestClient(app)
    assert "Loophole" in client.get("/").text
    reply = client.post("/api/audit", json={"text": "We delete your data after one year."})
    assert reply.json()["mode"] == "keyword screen" and len(reply.json()["findings"]) == 13
