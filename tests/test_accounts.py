"""Accounts end to end, with SQLite standing in for the live database and a list standing in for the post."""
import json
import os
import re

import pytest

pytest.importorskip("cryptography")
from fastapi.testclient import TestClient  # noqa: E402

from web import accounts  # noqa: E402
from web import app as web  # noqa: E402

GOOD = "a quiet river in spring"


@pytest.fixture(params=["sqlite", "postgres"])
def site(request, monkeypatch, tmp_path):
    big = os.environ.get("TEST_DATABASE")
    if request.param == "postgres" and not big:
        pytest.skip("no PostgreSQL here")
    monkeypatch.setenv("MAIL_KEY", "k")
    monkeypatch.setenv("MAIL_FROM", "us@example.com")
    monkeypatch.setenv("DATABASE_URL", big if request.param == "postgres" else f"sqlite:///{tmp_path}/a.db")
    monkeypatch.setenv("ACCOUNT_KEY", "k" * 40)
    accounts.db.cache_clear()
    accounts.vault.cache_clear()
    with accounts.db().work() as run:
        for table in ("users", "sessions", "tokens", "items", "events", "tries", "teams", "members", "shared"):
            run(f"DELETE FROM {table}")
    post = []
    monkeypatch.setattr(accounts, "send", lambda kind, to, language, token="": post.append((kind, to, token)) or True)
    made = lambda: TestClient(web.app, base_url="http://localhost", headers={"origin": "http://localhost"})  # noqa: E731
    yield made, post
    accounts.db.cache_clear()
    accounts.vault.cache_clear()


def opened(site, mail="sara@example.com"):
    make, post = site
    visitor = make()
    assert visitor.post("/api/account/join", json={"mail": mail, "password": GOOD}).json() == {"sent": True}
    assert visitor.get("/api/account/me").status_code == 401  # not before the email is proven
    assert visitor.post("/api/account/login", json={"mail": mail, "password": GOOD}).status_code == 401
    assert visitor.post("/api/account/confirm", json={"token": post[-1][2]}).json() == {"in": True}
    return visitor


def test_opening_signing_in_and_out(site):
    sara = opened(site)
    assert sara.get("/api/account/me").json()["mail"] == "sara@example.com"
    assert sara.post("/api/account/confirm", json={"token": site[1][0][2]}).status_code == 400  # a link works once
    assert sara.post("/api/account/logout", json={}).status_code == 200 and sara.get("/api/account/me").status_code == 401
    assert sara.post("/api/account/login", json={"mail": "SARA@example.com", "password": GOOD}).json() == {"in": True}
    assert "My account" in sara.get("/").text and "Sign in" in site[0]().get("/").text


def test_nobody_learns_who_has_an_account(site):
    opened(site)
    stranger = site[0]()
    same = [stranger.post("/api/account/join", json={"mail": m, "password": GOOD}).json() for m in ("sara@example.com", "new@example.com")]
    assert same[0] == same[1] and site[1][-2][0] == "again"
    same = [stranger.post("/api/account/forgot", json={"mail": m}).json() for m in ("sara@example.com", "nobody@example.com")]
    assert same[0] == same[1] and sum(kind == "reset" for kind, *_ in site[1]) == 1
    wrong = [stranger.post("/api/account/login", json={"mail": m, "password": "not it at all"}).json() for m in ("sara@example.com", "nobody@example.com")]
    assert wrong[0] == wrong[1]


def test_guessing_is_slowed_down(site):
    opened(site)
    thief = site[0]()
    codes = [thief.post("/api/account/login", json={"mail": "sara@example.com", "password": f"guess number {n}"}).status_code for n in range(10)]  # one wrong try came before
    assert codes == [401] * 7 + [429] * 3
    assert thief.post("/api/account/login", json={"mail": "sara@example.com", "password": GOOD}).status_code == 429


def test_weak_passwords_and_other_sites_are_refused(site):
    visitor = site[0]()
    for bad in ("short", "password123", "aaaaaaaaaaaa", "sara12345678"):
        assert visitor.post("/api/account/join", json={"mail": "sara@example.com", "password": bad}).status_code == 422
    for headers in ({"origin": "https://evil.example"}, {"origin": ""}):
        assert visitor.post("/api/account/login", json={"mail": "a@b.co", "password": GOOD}, headers=headers).status_code == 403
    assert visitor.post("/api/account/logout", data="mail=a").status_code == 403


def test_a_new_password_signs_every_device_out(site):
    phone = opened(site)
    laptop = site[0]()
    laptop.post("/api/account/login", json={"mail": "sara@example.com", "password": GOOD})
    assert len(laptop.get("/api/account/me").json()["sessions"]) == 2
    assert laptop.post("/api/account/password", json={"password": "wrong one here", "new": "another long phrase"}).status_code == 403
    assert laptop.post("/api/account/password", json={"password": GOOD, "new": "another long phrase"}).status_code == 200
    assert phone.get("/api/account/me").status_code == 401 and laptop.get("/api/account/me").status_code == 200
    laptop.post("/api/account/forgot", json={"mail": "sara@example.com"})
    token = next(t for kind, _, t in reversed(site[1]) if kind == "reset")
    assert laptop.post("/api/account/reset", json={"token": token, "password": "a third long phrase"}).status_code == 200
    assert laptop.get("/api/account/me").status_code == 401
    assert laptop.post("/api/account/reset", json={"token": token, "password": "a fourth long phrase"}).status_code == 400


def test_two_steps(site, monkeypatch):
    sara = opened(site)
    assert sara.post("/api/account/second/start", json={"password": "nope nope nope"}).status_code == 403
    start = sara.post("/api/account/second/start", json={"password": GOOD}).json()
    assert start["picture"].startswith("data:image/svg+xml")
    clock = [accounts.now()]
    monkeypatch.setattr(accounts, "now", lambda: clock[0])
    digits = lambda: accounts.code(start["secret"], clock[0] // 30)  # noqa: E731
    assert sara.post("/api/account/second/on", json={"proof": start["proof"], "code": "000000"}).status_code == 400
    spare = sara.post("/api/account/second/on", json={"proof": start["proof"], "code": digits()}).json()["spare"]
    door = lambda code="": site[0]().post("/api/account/login", json={"mail": "sara@example.com", "password": GOOD, "code": code})  # noqa: E731
    assert door().json() == {"second": True}
    assert door(digits()).status_code == 401  # the code that switched it on is spent
    clock[0] += 60
    now = digits()
    assert door(now).json() == {"in": True} and door(now).status_code == 401
    assert door(spare[0]).json() == {"in": True} and door(spare[0]).status_code == 401
    assert sara.get("/api/account/me").json()["spare"] == 7
    clock[0] += 60
    assert sara.post("/api/account/second/off", json={"password": GOOD, "code": digits()}).status_code == 200 and door().json() == {"in": True}


def test_what_is_saved_is_private_encrypted_and_can_leave(site, tmp_path):
    sara, omar = opened(site), opened(site, "omar@example.com")
    paper = json.dumps({"dir": "ltr", "blocks": [{"t": "p", "x": "my secret rent dispute"}]})
    item = sara.post("/api/account/items", json={"kind": "paper", "title": "Rent", "body": paper}).json()["id"]
    sara.post("/api/account/items", json={"kind": "dates", "body": "[1]"})
    sara.post("/api/account/items", json={"kind": "dates", "body": "[1, 2]"})
    assert json.loads(sara.get(f"/api/account/items/{item}").json()["body"])["blocks"] and sara.get("/api/account/items/dates").json()["body"] == "[1, 2]"
    assert omar.get(f"/api/account/items/{item}").status_code == 404
    omar.post("/api/account/items/drop", json={"id": item})
    assert sara.get(f"/api/account/items/{item}").status_code == 200
    with accounts.db().work() as run:
        raw = repr([run(f"SELECT * FROM {table}") for table in ("users", "items", "events", "sessions", "tokens")]).encode()
    assert not any(word in raw for word in (b"secret rent", b"Rent", b"sara@example.com", GOOD.encode()))
    data = sara.get("/api/account/export").json()
    assert data["email"] == "sara@example.com" and len(data["saved"]) == 2 and not re.search("password|session", json.dumps(list(data)))
    assert sara.post("/api/account/delete", json={"password": "not this one"}).status_code == 403
    assert sara.post("/api/account/delete", json={"password": GOOD}).json() == {"gone": True}
    with accounts.db().work() as run:
        assert run("SELECT COUNT(*) FROM users")[0][0] == 1 and run("SELECT COUNT(*) FROM items")[0][0] == 0


def test_google_cannot_be_used_to_steal_or_be_stolen(site, monkeypatch):
    import base64
    monkeypatch.setenv("GOOGLE_ID", "us")
    monkeypatch.setenv("GOOGLE_SECRET", "s")
    make, _ = site
    thief = make()
    thief.post("/api/account/join", json={"mail": "sara@example.com", "password": "the thief's phrase"})  # opened in her name, never proven
    sara = make()
    go = sara.get("/api/account/google", follow_redirects=False)
    asked = dict(re.findall(r"(state|nonce)=([^&]+)", go.headers["location"]))
    said = {"aud": "us", "iss": "https://accounts.google.com", "nonce": asked["nonce"], "email": "Sara@example.com", "email_verified": True, "sub": "1", "exp": accounts.now() + 60}

    class Reply:
        def json(self):
            return {"id_token": "x." + base64.urlsafe_b64encode(json.dumps(said).encode()).decode().rstrip("=") + ".x"}
    monkeypatch.setattr(accounts.httpx, "post", lambda *a, **k: Reply())
    assert "failed" in sara.get("/api/account/google/back?state=other&code=1", follow_redirects=False).headers["location"]
    assert "failed" in make().get(f"/api/account/google/back?state={asked['state']}&code=1", follow_redirects=False).headers["location"]
    assert sara.get(f"/api/account/google/back?state={asked['state']}&code=1", follow_redirects=False).headers["location"] == "/account"
    assert sara.get("/api/account/me").json()["mail"] == "sara@example.com"
    assert thief.post("/api/account/login", json={"mail": "sara@example.com", "password": "the thief's phrase"}).status_code == 401


def test_without_a_database_the_site_says_nothing_about_accounts(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    visitor = TestClient(web.app)
    assert visitor.get("/account").status_code == 404 and visitor.get("/api/account/me").status_code == 404
    assert "Sign in" not in visitor.get("/").text and "data-account" not in visitor.get("/").text


def test_google_alone_is_enough(site, monkeypatch):
    """With no email sender there is no password form, and nothing on the site says there is."""
    client = site[0]()
    for name in ("MAIL_KEY", "MAIL_FROM"):
        monkeypatch.delenv(name)
    assert "/account" not in client.get("/").text.split("<main")[0]  # no way in at all yet, so no door is shown
    monkeypatch.setenv("GOOGLE_ID", "us")
    monkeypatch.setenv("GOOGLE_SECRET", "s")
    page, policy = client.get("/account").text, client.get("/privacy").text
    assert 'data-letters="0"' in page and "Continue with Google" in page and '<div hidden><form id="doorForm"' in page
    assert "Neon" in policy and "Brevo" not in policy and "a password we store" not in policy
    assert "/account" in client.get("/").text.split("<main")[0]


def test_a_team_shares_and_keeps_strangers_out(site):
    sara, omar, eve = opened(site), opened(site, "omar@example.com"), opened(site, "eve@example.com")
    team = sara.post("/api/team/open", json={"name": "Olaya office"}).json()["id"]
    add = {"team": team, "kind": "contract", "body": json.dumps({"id": 1, "name": "Office rent", "dates": []})}
    for path, body in (("share", add), ("invite", {"team": team, "role": "owner"}), ("close", {"team": team}), ("drop", {"team": team, "id": "x"})):
        assert eve.post(f"/api/team/{path}", json=body).status_code == 404, path
    token = sara.post("/api/team/invite", json={"team": team, "role": "reader"}).json()["token"]
    assert omar.post("/api/team/join", json={"token": token}).json() == {"id": team}
    assert eve.post("/api/team/join", json={"token": token}).status_code == 400  # it works once
    assert omar.post("/api/team/share", json=add).status_code == 403 and omar.post("/api/team/invite", json={"team": team, "role": "owner"}).status_code == 403
    assert sara.post("/api/team/share", json=add).status_code == 200
    seen = omar.get("/api/team").json()["teams"][0]
    assert seen["things"][0]["body"]["name"] == "Office rent" and seen["role"] == "reader" and len(seen["people"]) == 2
    assert eve.get("/api/team").json() == {"teams": []}
    with accounts.db().work() as run:
        assert "Office" not in str(run("SELECT * FROM shared")) + str(run("SELECT * FROM teams"))
    me = next(p["id"] for p in seen["people"] if p["me"])
    owner = next(p["id"] for p in seen["people"] if not p["me"])
    assert omar.post("/api/team/role", json={"team": team, "person": owner}).status_code == 403
    assert omar.post("/api/team/role", json={"team": team, "person": me, "role": "owner"}).status_code == 403
    assert sara.post("/api/team/role", json={"team": team, "person": owner}).status_code == 409  # someone has to own it
    assert sara.post("/api/team/role", json={"team": team, "person": me, "role": "editor"}).status_code == 200
    assert omar.post("/api/team/share", json=add).status_code == 200
    assert sara.post("/api/account/delete", json={"password": GOOD}).status_code == 200
    assert omar.get("/api/team").json() == {"teams": []}
    with accounts.db().work() as run:
        assert not run("SELECT * FROM shared") and not run("SELECT * FROM members")
