from fastapi.testclient import TestClient

from web.app import app


def test_strange_input_is_refused_not_repeated():
    client = TestClient(app)
    for body in ('{"text": 1e999}', '{"text": NaN}', "[", '{"text": ["<script>"]}'):
        for path in ("/api/audit", "/api/ask"):
            reply = client.post(path, content=body, headers={"content-type": "application/json"})
            assert reply.status_code in (400, 422) and "<script>" not in reply.text
