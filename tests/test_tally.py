import pytest
from fastapi.testclient import TestClient

from web import accounts, app as site, tally


@pytest.fixture
def base(monkeypatch, tmp_path):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path}/t.db")
    monkeypatch.setenv("ACCOUNT_KEY", "k" * 40)
    clear = accounts.db.cache_clear
    clear(), accounts.vault.cache_clear()
    tally._waiting.clear(), tally._seen.clear(), tally._made.clear()
    yield TestClient(site.app)
    clear(), accounts.vault.cache_clear()


def rows(table):
    with accounts.db().work() as run:
        return run(f"SELECT * FROM {table}")


def test_pages_are_counted_without_anyone_in_them(base):
    for _ in range(3):
        base.get("/scam", headers={"user-agent": "Mozilla/5.0 Firefox"})
    base.get("/scam", headers={"user-agent": "Googlebot"})
    tally.write(), tally.write()
    assert [(r[1], r[2]) for r in rows("counts")] == [("open scam", 3)]


def test_a_report_is_kept_locked_and_personal_details_are_hidden(base):
    assert base.post("/api/verdict", json={"tool": "/chat", "good": False, "words": "It is wrong, call me on 0551234567"}).json() == {"ok": True}
    (at, tool, locked), = rows("reports")
    assert "wrong" not in locked and "0551234567" not in accounts.vault().open(locked)
    assert base.post("/api/verdict", json={"tool": "https://evil", "good": True}).status_code == 422
    for _ in range(25):
        last = base.post("/api/verdict", json={"tool": "/chat", "good": True})
    assert last.status_code == 429


def test_the_numbers_are_for_the_owner_only(base):
    assert base.get("/api/numbers").status_code == 401
    site.app.dependency_overrides[accounts.who] = lambda: {"mail": "someone@else.com", "confirmed": 1}
    try:
        assert base.get("/api/numbers").status_code == 404
        site.app.dependency_overrides[accounts.who] = lambda: {"mail": tally.OWNER, "confirmed": 1}
        assert set(base.get("/api/numbers").json()) == {"counts", "reports"}
    finally:
        site.app.dependency_overrides.clear()


def test_a_broken_database_never_breaks_a_page(base, monkeypatch):
    monkeypatch.setattr(accounts, "db", lambda: (_ for _ in ()).throw(RuntimeError()))
    assert base.post("/api/verdict", json={"tool": "/chat", "good": True}).json() == {"ok": True}
