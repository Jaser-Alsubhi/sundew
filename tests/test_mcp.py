from sundew.corpus import load
from sundew.search import Index
from web.mcp import TOOLS, reply

INDEX = Index(load())


def call(method, params=None):
    return reply({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}, lambda: INDEX, None)


def test_an_assistant_can_connect_and_list_the_tools():
    assert call("initialize")["result"]["serverInfo"]["name"] == "sundew"
    assert [t["name"] for t in call("tools/list")["result"]["tools"]] == [t["name"] for t in TOOLS]
    assert call("nonsense")["error"]["code"] == -32601


def test_the_tools_answer():
    text = call("tools/call", {"name": "check_privacy_policy", "arguments": {"text": "We reply to requests within 90 days."}})["result"]["content"][0]["text"]
    assert "Breaks the law (Implementing Regulation, Article 3)" in text and "Missing" in text
    text = call("tools/call", {"name": "ask_saudi_data_law", "arguments": {"question": "When must a breach be reported?"}})["result"]["content"][0]["text"]
    assert "Article 24" in text
    assert call("tools/call", {"name": "inspect_website", "arguments": {"url": "http://127.0.0.1"}})["result"]["isError"]
    assert call("tools/call", {"name": "ask_saudi_data_law", "arguments": {}})["error"]["code"] == -32602


def test_the_address_works():
    from fastapi.testclient import TestClient

    from web.app import app
    with TestClient(app) as client:
        assert client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "ping"}).json()["result"] == {}
        assert client.post("/mcp", json={"jsonrpc": "2.0", "method": "notifications/initialized"}).status_code == 202
        assert client.post("/mcp", content="x").status_code == 400
        assert client.get("/manifest.webmanifest").json()["share_target"]["params"]["url"] == "check"
