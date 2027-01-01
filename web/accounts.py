"""Accounts. Nobody needs one: every tool works without it. An account only keeps papers and dates between visits.

Passwords go through scrypt. Sessions are random, kept as hashes, and can be ended from the settings page. Every change has to
come from this site's own pages. Wrong passwords slow down the address and the account they were tried on.
"""
import base64
import hashlib
import hmac
import json
import logging
import os
import re
import secrets
import struct
import threading
from functools import lru_cache
from urllib.parse import urlencode, urlsplit

import httpx
import segno
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field

from web import visitor
from web.store import Database, Vault, now, ready

DAY = 86_400
KEPT, IDLE = 30 * DAY, 14 * DAY  # a session ends after thirty days, or after fourteen without a visit
SITE = os.environ.get("RENDER_EXTERNAL_URL", "http://localhost:8000")
SECURE = SITE.startswith("https")
COOKIE, HINT = ("__Host-sundew" if SECURE else "sundew"), "signed"  # the second one only tells the page to show «My account»
MOST, LARGEST = 200, 200_000
COMMON = set("password password1 password12 password123 passw0rd1 1234567890 12345678910 0123456789 qwertyuiop qwerty1234 qwerty12345 1q2w3e4r5t iloveyou123 "
             "welcome123 admin12345 abcd123456 abc1234567 sundew1234 letmein123 saudi12345 a123456789 aa123456789 asdfghjkl1 zxcvbnm123".split())
log = logging.getLogger("uvicorn.error")
router = APIRouter(prefix="/api/account", include_in_schema=False)
_heavy = threading.Semaphore(2)  # scrypt is meant to cost memory, and the server is small


@lru_cache
def db() -> Database:
    return Database(os.environ["DATABASE_URL"])


@lru_cache
def vault() -> Vault:
    return Vault(os.environ["ACCOUNT_KEY"])


# Secrets

def scramble(password: str, salt: bytes | None = None) -> str:
    salt = salt or secrets.token_bytes(16)
    with _heavy:
        made = hashlib.scrypt(password.encode(), salt=salt, n=2**15, r=8, p=3, maxmem=2**26)
    return f"{salt.hex()}:{made.hex()}"


NOBODY = scramble(secrets.token_hex(16))


def matches(password: str, kept: str) -> bool:
    """Takes the same time when there is no such account, so the wait gives nothing away."""
    salt, _ = (kept or NOBODY).split(":")
    return hmac.compare_digest(scramble(password, bytes.fromhex(salt)), kept or NOBODY) and bool(kept)


def weak(password: str, mail: str) -> str:
    plain = password.lower()
    if len(password) < 10:
        return "short"
    if plain in COMMON or len(set(plain)) < 5 or plain in "01234567890123456789" or mail.split("@")[0] in plain and len(mail.split("@")[0]) > 3:
        return "easy"
    return ""


def sealed(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def code(secret: str, step: int) -> str:
    """The six digits an authenticator app shows (RFC 6238)."""
    made = hmac.new(base64.b32decode(secret), struct.pack(">Q", step), hashlib.sha1).digest()
    at = made[-1] & 15
    return f"{(struct.unpack('>I', made[at:at + 4])[0] & 0x7fffffff) % 1_000_000:06d}"


# What every request goes through

def own(request: Request) -> None:
    """Accounts must be switched on, and a change must come from a page of this site."""
    if not ready():
        raise HTTPException(404, "Accounts are not switched on.")
    if request.method != "GET":
        origin = request.headers.get("origin", "")
        if urlsplit(origin).netloc != request.headers.get("host") or not request.headers.get("content-type", "").startswith("application/json"):
            raise HTTPException(403, "That did not come from Sundew.")


def address(request: Request) -> str:
    return vault().key("ip:" + visitor.address(request))


def device(request: Request) -> str:
    agent = request.headers.get("user-agent", "")
    browser = next((n for n, w in (("Edge", "Edg/"), ("Opera", "OPR/"), ("Samsung Internet", "SamsungBrowser"), ("Chrome", "Chrome/"), ("Chrome", "CriOS"), ("Firefox", "Firefox"), ("Safari", "Safari/")) if w in agent), "Browser")
    system = next((n for n, w in (("iPhone", "iPhone"), ("iPad", "iPad"), ("Android", "Android"), ("Windows", "Windows"), ("Mac", "Mac OS"), ("Linux", "Linux")) if w in agent), "")
    return f"{browser}, {system}" if system else browser


def slow(run, most: int, *who: str) -> None:
    """Too many tries in fifteen minutes, from one address or on one account."""
    run("DELETE FROM tries WHERE at < ?", now() - 900)
    if any(run("SELECT COUNT(*) FROM tries WHERE who = ?", w)[0][0] >= most for w in who):
        raise HTTPException(429, "slow")


def tried(*who: str) -> None:
    with db().work() as run:
        for w in who:
            run("INSERT INTO tries VALUES (?, ?)", w, now())


def note(run, user: str, what: str, request: Request) -> None:
    run("INSERT INTO events VALUES (?, ?, ?, ?)", user, what, device(request), now())
    run("DELETE FROM events WHERE at < ?", now() - 90 * DAY)


FIELDS = "id, mail, password, confirmed, language, second, second_last, spare, google, made"


def _user(rows: list[tuple]) -> dict | None:
    return dict(zip([f.strip() for f in FIELDS.split(",")], rows[0])) if rows else None


def who(request: Request, _=Depends(own)) -> dict:
    """The signed-in user, or a 401."""
    token = request.cookies.get(COOKIE, "")
    with db().work() as run:
        rows = run("SELECT owner, made, seen FROM sessions WHERE id = ?", sealed(token)) if token else []
        if rows and (now() - rows[0][1] > KEPT or now() - rows[0][2] > IDLE):
            run("DELETE FROM sessions WHERE id = ?", sealed(token))
            rows = []
        if not rows:
            raise HTTPException(401, "out")
        if now() - rows[0][2] > 3600:
            run("UPDATE sessions SET seen = ? WHERE id = ?", now(), sealed(token))
        user = _user(run(f"SELECT {FIELDS} FROM users WHERE id = ?", rows[0][0]))
    if not user:
        raise HTTPException(401, "out")
    return {**user, "session": sealed(token), "mail": vault().open(user["mail"]), "second": vault().open(user["second"])}


def enter(run, user: str, request: Request, reply: Response) -> None:
    token = secrets.token_urlsafe(32)
    run("DELETE FROM sessions WHERE seen < ? OR made < ?", now() - IDLE, now() - KEPT)
    run("INSERT INTO sessions VALUES (?, ?, ?, ?, ?)", sealed(token), user, device(request), now(), now())
    note(run, user, "in", request)
    reply.set_cookie(COOKIE, token, max_age=KEPT, path="/", secure=SECURE, httponly=True, samesite="lax")
    reply.set_cookie(HINT, "1", max_age=KEPT, path="/", secure=SECURE, samesite="lax")


def leave(reply: Response) -> None:
    for name in (COOKIE, HINT):
        reply.delete_cookie(name, path="/", secure=SECURE, samesite="lax")


# Letters

LETTERS = {
    "confirm": (("Confirm your email", "Press this link to finish opening your Sundew account. It works for one day. If you did not ask for it, ignore this message and nothing happens."),
                ("أكد بريدك", "اضغط الرابط لإكمال فتح حسابك في Sundew. يعمل الرابط يوماً واحداً. وإن لم تطلبه فتجاهل الرسالة ولن يحدث شيء.")),
    "reset": (("Choose a new password", "Press this link to choose a new password for Sundew. It works for one hour. If you did not ask for it, ignore this message. Your password has not changed."),
              ("اختر كلمة مرور جديدة", "اضغط الرابط لاختيار كلمة مرور جديدة في Sundew. يعمل الرابط ساعة واحدة. وإن لم تطلبه فتجاهل الرسالة، فكلمة مرورك لم تتغير.")),
    "again": (("You already have an account", "Someone tried to open a Sundew account with this email, and there is one already. If it was you, sign in, or choose a new password if you forgot yours."),
              ("لديك حساب بالفعل", "حاول أحدهم فتح حساب في Sundew بهذا البريد، ولديك حساب بالفعل. إن كنت أنت فسجل الدخول، أو اختر كلمة مرور جديدة إن نسيتها.")),
    "changed": (("Your password was changed", "The password of your Sundew account was just changed, and every other device was signed out. If it was not you, choose a new password now."),
                ("تغيرت كلمة مرورك", "تغيرت كلمة مرور حسابك في Sundew الآن، وخرجت كل الأجهزة الأخرى. إن لم تكن أنت فاختر كلمة مرور جديدة فوراً."))}


def send(kind: str, to: str, language: str, token: str = "") -> bool:
    title, body = LETTERS[kind][language == "ar"]
    # The token sits after the # so that it never reaches a server log.
    link = f"{SITE}{'/ar' if language == 'ar' else ''}/account{f'#{kind}={token}' if token else ''}"
    key, sender = os.environ.get("MAIL_KEY"), os.environ.get("MAIL_FROM")
    if not key or not sender:
        log.warning("no mail is set up, so the %s letter was not sent", kind)
        return False
    try:
        sent = httpx.post("https://api.brevo.com/v3/smtp/email", headers={"api-key": key}, timeout=15, json={
            "sender": {"name": "Sundew", "email": sender}, "to": [{"email": to}], "subject": f"{title} | Sundew",
            "textContent": f"{body}\n\n{link}\n\nSundew"})
        return sent.status_code < 300
    except httpx.HTTPError:
        return False


def ticket(run, user: str, kind: str, lasts: int) -> str:
    token = secrets.token_urlsafe(32)
    run("DELETE FROM tokens WHERE ends < ? OR (owner = ? AND kind = ?)", now(), user, kind)
    run("INSERT INTO tokens VALUES (?, ?, ?, ?)", sealed(token), user, kind, now() + lasts)
    return token


def redeem(run, token: str, kind: str) -> str:
    rows = run("DELETE FROM tokens WHERE id = ? AND kind = ? AND ends > ? RETURNING owner", sealed(token), kind, now())
    if not rows:
        raise HTTPException(400, "old link")
    return rows[0][0]


# Opening an account, signing in and out

class Mail(BaseModel):
    mail: str = Field(min_length=5, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s.]{2,}$")
    language: str = Field("en", pattern="^(en|ar)$")


class Entry(Mail):
    password: str = Field(max_length=200)
    code: str = Field("", max_length=20)


class Token(BaseModel):
    token: str = Field(max_length=100)
    password: str = Field("", max_length=200)


class Secret(BaseModel):
    password: str = Field("", max_length=200)
    new: str = Field("", max_length=200)
    code: str = Field("", max_length=20)


def strong(password: str, mail: str) -> None:
    if fault := weak(password, mail):
        raise HTTPException(422, fault)


@router.post("/join", dependencies=[Depends(own)])
def join(what: Entry, request: Request):
    """The answer is the same whether the email is new or not, so nobody can use this to look people up."""
    mail = what.mail.strip().lower()
    strong(what.password, mail)
    with db().work() as run:
        slow(run, 10, vault().key("join:" + address(request)))
    tried(vault().key("join:" + address(request)))
    password = scramble(what.password)
    with db().work() as run:
        found = run("SELECT id, confirmed FROM users WHERE mail_key = ?", vault().key(mail))
        if found and found[0][1]:
            kind, token = "again", ""
        else:
            user = found[0][0] if found else secrets.token_hex(8)
            if found:  # never confirmed, so the newest try wins
                run("UPDATE users SET password = ?, language = ? WHERE id = ?", password, what.language, user)
            else:
                run("INSERT INTO users VALUES (?, ?, ?, ?, 0, ?, '', 0, '[]', '', ?)", user, vault().key(mail), vault().shut(mail), password, what.language, now())
            kind, token = "confirm", ticket(run, user, "confirm", DAY)
    if not send(kind, mail, what.language, token):
        raise HTTPException(503, "mail")
    return {"sent": True}


@router.post("/confirm", dependencies=[Depends(own)])
def confirm(what: Token, request: Request, reply: Response):
    with db().work() as run:
        user = redeem(run, what.token, "confirm")
        run("UPDATE users SET confirmed = 1 WHERE id = ?", user)
        note(run, user, "opened", request)
        enter(run, user, request, reply)
    return {"in": True}


def passes(run, user: dict, given: str) -> bool:
    """A code from the app, or one of the spare codes. Each works once."""
    given, secret = re.sub(r"\D", "", given) if len(given.strip()) < 8 else given.strip().lower(), vault().open(user["second"])
    step = now() // 30
    for at in (step, step - 1, step + 1):
        if at > user["second_last"] and hmac.compare_digest(code(secret, at), given):
            return bool(run("UPDATE users SET second_last = ? WHERE id = ? AND second_last < ? RETURNING id", at, user["id"], at))
    spare = json.loads(user["spare"])
    if sealed(given) in spare:
        left = json.dumps([s for s in spare if s != sealed(given)])
        return bool(run("UPDATE users SET spare = ? WHERE id = ? AND spare = ? RETURNING id", left, user["id"], user["spare"]))
    return False


@router.post("/login", dependencies=[Depends(own)])
def login(what: Entry, request: Request, reply: Response):
    mail = what.mail.strip().lower()
    doors = (address(request), vault().key("login:" + mail))
    with db().work() as run:
        slow(run, 40, doors[0])  # a whole mobile network can share one address
        slow(run, 8, doors[1])
        user = _user(run(f"SELECT {FIELDS} FROM users WHERE mail_key = ?", vault().key(mail)))
    good = matches(what.password, user["password"] if user else "")
    if not good or not user["confirmed"]:
        tried(*doors)
        raise HTTPException(401, "wrong")
    with db().work() as run:
        if user["second"]:
            if not what.code:
                return {"second": True}
            if not passes(run, user, what.code):
                good = False
        if good:
            enter(run, user["id"], request, reply)
            run("DELETE FROM tries WHERE who = ?", doors[1])
    if not good:
        tried(*doors)
        raise HTTPException(401, "code")
    return {"in": True}


@router.post("/logout")
def logout(reply: Response, user=Depends(who)):
    with db().work() as run:
        run("DELETE FROM sessions WHERE id = ?", user["session"])
    leave(reply)
    return {"out": True}


@router.post("/forgot", dependencies=[Depends(own)])
def forgot(what: Mail, request: Request):
    mail = what.mail.strip().lower()
    with db().work() as run:
        slow(run, 5, vault().key("forgot:" + mail), vault().key("forgot:" + address(request)))
        user = run("SELECT id FROM users WHERE mail_key = ? AND confirmed = 1", vault().key(mail))
        token = ticket(run, user[0][0], "reset", 3600) if user else ""
    tried(vault().key("forgot:" + mail), vault().key("forgot:" + address(request)))
    if token:
        send("reset", mail, what.language, token)
    return {"sent": True}


@router.post("/reset", dependencies=[Depends(own)])
def reset(what: Token, request: Request):
    """The link proves the email. Two-step sign-in still stands afterwards, so a stolen mailbox alone does not open an account."""
    strong(what.password, "@")
    password = scramble(what.password)
    with db().work() as run:
        user = redeem(run, what.token, "reset")
        run("UPDATE users SET password = ? WHERE id = ?", password, user)
        run("DELETE FROM sessions WHERE owner = ?", user)
        note(run, user, "password", request)
        mail, language = run("SELECT mail, language FROM users WHERE id = ?", user)[0]
    send("changed", vault().open(mail), language)
    return {"done": True}


# Settings

def sure(user: dict, password: str) -> None:
    """The serious settings ask for the password again. An account opened with Google has none."""
    if user["password"]:
        with db().work() as run:
            slow(run, 8, user["id"])
        if not matches(password, user["password"]):
            tried(user["id"])
            raise HTTPException(403, "wrong")


@router.get("/me")
def me(user=Depends(who)):
    with db().work() as run:
        sessions = run("SELECT id, device, made, seen FROM sessions WHERE owner = ? ORDER BY seen DESC", user["id"])
        events = run("SELECT what, device, at FROM events WHERE owner = ? ORDER BY at DESC LIMIT 20", user["id"])
        items = run("SELECT id, kind, title, made FROM items WHERE owner = ? ORDER BY made DESC", user["id"])
    return {"mail": user["mail"], "language": user["language"], "second": bool(user["second"]), "spare": len(json.loads(user["spare"])), "password": bool(user["password"]),
            "google": bool(user["google"]), "made": user["made"],
            "sessions": [{"id": s[0][:12], "device": s[1], "made": s[2], "seen": s[3], "this": s[0] == user["session"]} for s in sessions],
            "events": [{"what": w, "device": d, "at": a} for w, d, a in events],
            "items": [{"id": i, "kind": k, "title": vault().open(t), "made": m} for i, k, t, m in items if k == "paper"]}


@router.post("/password")
def password(what: Secret, request: Request, user=Depends(who)):
    sure(user, what.password)
    strong(what.new, user["mail"])
    made = scramble(what.new)
    with db().work() as run:
        run("UPDATE users SET password = ? WHERE id = ?", made, user["id"])
        run("DELETE FROM sessions WHERE owner = ? AND id <> ?", user["id"], user["session"])
        note(run, user["id"], "password", request)
    send("changed", user["mail"], user["language"])
    return {"done": True}


class Tongue(BaseModel):
    language: str = Field(pattern="^(en|ar)$")


@router.post("/language")
def language(what: Tongue, user=Depends(who)):
    with db().work() as run:
        run("UPDATE users SET language = ? WHERE id = ?", what.language, user["id"])
    return {"done": True}


@router.post("/second/start")
def second_start(what: Secret, user=Depends(who)):
    """A secret for the authenticator app. It is not kept until a code proves that the app has it."""
    sure(user, what.password)
    secret = base64.b32encode(secrets.token_bytes(20)).decode()
    link = f"otpauth://totp/Sundew:{user['mail']}?{urlencode({'secret': secret, 'issuer': 'Sundew'})}"
    return {"secret": secret, "proof": vault().shut(f"{user['id']} {secret} {now()}"), "picture": segno.make(link, error="m").svg_data_uri(scale=5, border=2)}


class Proof(BaseModel):
    proof: str = Field(max_length=1000)
    code: str = Field(max_length=10)


@router.post("/second/on")
def second_on(what: Proof, request: Request, user=Depends(who)):
    try:
        owner, secret, at = vault().open(what.proof).split(" ")
    except Exception:
        raise HTTPException(400, "old link")
    given = re.sub(r"\D", "", what.code)
    step = next((s for s in (now() // 30, now() // 30 - 1, now() // 30 + 1) if hmac.compare_digest(code(secret, s), given)), 0)
    if owner != user["id"] or now() - int(at) > 900 or not step:
        raise HTTPException(400, "code")
    spare = [secrets.token_hex(5) for _ in range(8)]
    with db().work() as run:
        run("UPDATE users SET second = ?, second_last = ?, spare = ? WHERE id = ?", vault().shut(secret), step, json.dumps([sealed(s) for s in spare]), user["id"])
        run("DELETE FROM sessions WHERE owner = ? AND id <> ?", user["id"], user["session"])
        note(run, user["id"], "second on", request)
    return {"spare": spare}


@router.post("/second/off")
def second_off(what: Secret, request: Request, user=Depends(who)):
    sure(user, what.password)
    with db().work() as run:
        slow(run, 8, user["id"])
        good = passes(run, {**user, "second": vault().shut(user["second"])}, what.code) if user["second"] else True
        if good:
            run("UPDATE users SET second = '', spare = '[]' WHERE id = ?", user["id"])
            note(run, user["id"], "second off", request)
    if not good:
        tried(user["id"])
        raise HTTPException(403, "code")
    return {"done": True}


class Which(BaseModel):
    id: str = Field("", max_length=64)


@router.post("/sessions/end")
def end(what: Which, request: Request, user=Depends(who)):
    """One device, or every device but this one."""
    with db().work() as run:
        for (session,) in run("SELECT id FROM sessions WHERE owner = ? AND id <> ?", user["id"], user["session"]):
            if not what.id or session.startswith(what.id):
                run("DELETE FROM sessions WHERE id = ?", session)
        note(run, user["id"], "ended", request)
    return {"done": True}


# Saved papers and dates

class Item(BaseModel):
    kind: str = Field(pattern="^(paper|dates)$")
    title: str = Field("", max_length=200)
    body: str = Field(max_length=LARGEST)


@router.post("/items")
def keep(what: Item, user=Depends(who)):
    item = secrets.token_hex(8)
    with db().work() as run:
        if what.kind == "dates":  # there is only one list of dates, and it is replaced
            run("DELETE FROM items WHERE owner = ? AND kind = 'dates'", user["id"])
        elif run("SELECT COUNT(*) FROM items WHERE owner = ?", user["id"])[0][0] >= MOST:
            raise HTTPException(409, "full")
        run("INSERT INTO items VALUES (?, ?, ?, ?, ?, ?)", item, user["id"], what.kind, vault().shut(what.title), vault().shut(what.body), now())
    return {"id": item}


@router.get("/items/{item}")
def read(item: str, user=Depends(who)):
    with db().work() as run:
        column = "kind" if item == "dates" else "id"
        rows = run(f"SELECT title, body FROM items WHERE owner = ? AND {column} = ?", user["id"], item)
    if not rows:
        raise HTTPException(404, "none")
    return {"title": vault().open(rows[0][0]), "body": vault().open(rows[0][1])}


@router.post("/items/drop")
def drop(what: Which, user=Depends(who)):
    with db().work() as run:
        run("DELETE FROM items WHERE owner = ? AND id = ?", user["id"], what.id)
    return {"done": True}


# The rights the data protection law gives: a copy, and destruction

@router.get("/export")
def export(user=Depends(who)):
    with db().work() as run:
        items = run("SELECT kind, title, body, made FROM items WHERE owner = ? ORDER BY made", user["id"])
        events = run("SELECT what, device, at FROM events WHERE owner = ? ORDER BY at", user["id"])
        sessions = run("SELECT device, made, seen FROM sessions WHERE owner = ?", user["id"])
        teams = run("SELECT t.name, m.role, m.made FROM members m JOIN teams t ON t.id = m.team WHERE m.person = ?", user["id"])
        given = run("SELECT kind, body, made FROM shared WHERE person = ?", user["id"])
    data = {"email": user["mail"], "language": user["language"], "opened": user["made"], "two_step": bool(user["second"]), "google": bool(user["google"]),
            "saved": [{"kind": k, "title": vault().open(t), "content": json.loads(vault().open(b)), "saved": m} for k, t, b, m in items],
            "teams": [{"name": vault().open(n), "role": r, "since": m} for n, r, m in teams],
            "shared": [{"kind": k, "content": json.loads(vault().open(b)), "at": m} for k, b, m in given],
            "activity": [{"what": w, "device": d, "at": a} for w, d, a in events], "devices": [{"device": d, "since": m, "last": s} for d, m, s in sessions]}
    return Response(json.dumps(data, ensure_ascii=False, indent=1), media_type="application/json",
                    headers={"Content-Disposition": 'attachment; filename="my-sundew-data.json"', "Cache-Control": "no-store"})


@router.post("/delete")
def destroy(what: Secret, reply: Response, user=Depends(who)):
    sure(user, what.password)
    from web import teams  # it stands on this file, so it is fetched only here
    with db().work() as run:
        teams.forget(run, user["id"])
        for table in ("items", "sessions", "tokens", "events"):
            run(f"DELETE FROM {table} WHERE owner = ?", user["id"])
        run("DELETE FROM users WHERE id = ?", user["id"])
    leave(reply)
    return {"gone": True}


# Google

def letters() -> bool:
    """Without an email sender there are no passwords either, because nobody could confirm an address or get back in."""
    return bool(ready() and os.environ.get("MAIL_KEY") and os.environ.get("MAIL_FROM"))


def google() -> bool:
    return bool(ready() and os.environ.get("GOOGLE_ID") and os.environ.get("GOOGLE_SECRET"))


@router.get("/google", dependencies=[Depends(own)])
def google_start(language: str = "en"):
    if not google():
        raise HTTPException(404, "Google sign-in is not switched on.")
    state, proof, once = (secrets.token_urlsafe(32) for _ in range(3))
    challenge = base64.urlsafe_b64encode(hashlib.sha256(proof.encode()).digest()).decode().rstrip("=")
    ask = urlencode({"client_id": os.environ["GOOGLE_ID"], "redirect_uri": f"{SITE}/api/account/google/back", "response_type": "code", "scope": "openid email",
                     "state": state, "nonce": once, "code_challenge": challenge, "code_challenge_method": "S256", "prompt": "select_account"})
    reply = RedirectResponse(f"https://accounts.google.com/o/oauth2/v2/auth?{ask}", 302)
    reply.set_cookie("google", vault().shut(f"{state} {proof} {once} {'ar' if language == 'ar' else 'en'} {now()}"), max_age=600, path="/", secure=SECURE, httponly=True, samesite="lax")
    return reply


@router.get("/google/back", dependencies=[Depends(own)])
def google_back(request: Request, state: str = "", code: str = ""):
    try:
        kept, proof, once, language, at = vault().open(request.cookies.get("google", "")).split(" ")
    except Exception:
        kept = proof = once = language = at = ""
    home = f"{'/ar' if language == 'ar' else ''}/account"
    failed = RedirectResponse(f"{home}?google=failed", 302)
    if not kept or not code or not hmac.compare_digest(kept, state) or now() - int(at) > 600:
        return failed
    try:
        said = httpx.post("https://oauth2.googleapis.com/token", timeout=15, data={"client_id": os.environ["GOOGLE_ID"], "client_secret": os.environ["GOOGLE_SECRET"], "code": code,
                          "code_verifier": proof, "grant_type": "authorization_code", "redirect_uri": f"{SITE}/api/account/google/back"}).json()
        body = said["id_token"].split(".")[1]  # it came straight from Google over TLS, so the line itself vouches for it
        known = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
    except (httpx.HTTPError, ValueError, KeyError, IndexError):
        return failed
    if known.get("aud") != os.environ["GOOGLE_ID"] or known.get("iss") not in ("https://accounts.google.com", "accounts.google.com") or known.get("nonce") != once or known.get("email_verified") is not True or known.get("exp", 0) < now():
        return failed
    mail, theirs, reply = known["email"].lower(), vault().key("google:" + known["sub"]), RedirectResponse(home, 302)
    with db().work() as run:
        user = _user(run(f"SELECT {FIELDS} FROM users WHERE google = ?", theirs) or run(f"SELECT {FIELDS} FROM users WHERE mail_key = ?", vault().key(mail)))
        if not user:
            user = {"id": secrets.token_hex(8), "second": ""}
            run("INSERT INTO users VALUES (?, ?, ?, '', 1, ?, '', 0, '[]', ?, ?)", user["id"], vault().key(mail), vault().shut(mail), language, theirs, now())
            note(run, user["id"], "opened", request)
        elif not user["google"]:
            # Someone else may have opened this account with a password and never proved the email. Their password goes.
            run("UPDATE users SET google = ?, confirmed = 1, password = CASE WHEN confirmed = 1 THEN password ELSE '' END WHERE id = ?", theirs, user["id"])
        elif user["google"] != theirs:
            return failed
        enter(run, user["id"], request, reply)
    reply.delete_cookie("google", path="/")
    return reply
