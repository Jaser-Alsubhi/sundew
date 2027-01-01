"""The website and its API. Policies are checked in memory and never stored."""
import hashlib
import base64
import json
import logging
import os
import queue
import re
import threading
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from functools import lru_cache
from pathlib import Path
from typing import Annotated

from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, PlainTextResponse, RedirectResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from jinja2 import Environment, FileSystemLoader, select_autoescape
from markupsafe import escape
from pydantic import BaseModel, Field
from starlette.exceptions import HTTPException as StarletteHTTPException

from sundew import assistant, library, llm
from sundew.appstore import app as app_label
from sundew.ask import answer
from sundew.audit import audit, requirements
from sundew.brief import brief
from sundew.case import case
from sundew.claim import judge, twins
from sundew import desk, house
from sundew.court import draft
from sundew.corpus import DATA, load, sources
from sundew import past as wordings
from sundew.history import archived, changes, explain
from sundew.page import Unreadable, picture, text_from, text_of
from sundew.redline import mark
from sundew.safety import LIMIT
from sundew.search import Index, pack, saved_vectors
from sundew.site import compare, visit
from sundew.translate import translate
from sundew.versus import versus
from web import accounts, brand, mcp, tally, teams, visitor
from web.recall import Recall
from web.guard import Guard
from web.squeeze import Squeeze
from web.words import WORDS

HERE = Path(__file__).parent
SITE = os.environ.get("RENDER_EXTERNAL_URL", "http://localhost:8000")
MAX_FILE = 5_000_000
PER_MINUTE, PER_DAY = 10, 200
PAGES = {"": "start", "policy": "home", "check": "check", "ask": "ask", "law": "law", "rights": "rights", "write": "write", "breach": "breach", "anywhere": "anywhere", "changes": "changes", "app": "app", "data-map": "datamap", "risk": "risk", "watchlist": "watchlist", "end-of-service": "reward", "deadlines": "deadlines", "what-now": "whatnow", "contract": "contract", "compare": "compare", "start-a-business": "business", "laws": "laws", "time-machine": "history", "my-job": "myjob", "fired": "fired", "leaving": "leaving", "leave": "leave", "refund": "refund", "faulty": "faulty", "versions": "versions", "my-contracts": "mycontracts", "team": "team", "home-worker": "homeworker", "saudization": "saudization", "our-rules": "house", "status": "status", "answers": "answers", "study": "study", "solve": "solve", "what-if": "whatif", "whats-missing": "gaps", "clause": "clause", "chat-proof": "proof", "scam": "scam", "practise": "practise", "talk": "talk", "handbook": "handbook", "many": "many", "affects-me": "affects", "is-it-true": "istrue", "two-languages": "twins", "prove-us-wrong": "prove", "sign": "sign", "company-check": "checkup", "should-i-sue": "sue", "two-offers": "twojobs", "translate": "translate", "case": "case", "pay": "pay", "inheritance": "inheritance", "zakat": "zakat", "court": "court", "rent": "rent", "fines": "fines", "agreement": "agreement", "flight": "flight", "account": "account", "maintenance": "maintenance", "how-it-works": "how", "scores": "scores",
         "about": "about", "privacy": "privacy", "terms": "terms", "demo": "demo"}
log = logging.getLogger("uvicorn.error")
SPENT = "Sundew has reached today's AI limit. It is back by 11 in the morning, Riyadh time. The tools that need no AI still work."
_recent = defaultdict(list)
_today: dict = {}
faults: deque = deque(maxlen=100)  # what broke lately: when, where and the kind of error, never what a visitor wrote
_building = threading.Lock()
_pages: dict = {}
_ready: dict = {}
recall = Recall()
_line: list = []  # the contract checks running now, then those waiting
AT_ONCE = 4
_samples: dict = {}  # results for the built-in samples only, never for a visitor's text


@asynccontextmanager
async def start(_):
    # A free server has a tenth of a processor. Whatever the first page needs is worked out before the door opens,
    # so the host's health check is never kept waiting behind it.
    fields()
    numbers()
    threading.Thread(target=prepare, daemon=True).start()
    threading.Thread(target=tally.keep_writing, daemon=True).start()
    yield
    tally.write()


app = FastAPI(title="Sundew", description="Checks contracts, policies and messages against Saudi law and answers questions, in Arabic and English, with the exact words of the law.",
              docs_url="/api/docs", redoc_url=None, openapi_url="/api/openapi.json", lifespan=start)
app.include_router(accounts.router)
app.include_router(teams.router)
app.include_router(tally.router)
app.mount("/static", StaticFiles(directory=HERE / "static"), name="static")
templates = Jinja2Templates(env=Environment(loader=FileSystemLoader(HERE / "templates"), autoescape=select_autoescape(), trim_blocks=True, lstrip_blocks=True))


class Policy(BaseModel):
    text: str = Field(min_length=20, max_length=200_000)
    quick: bool = Field(False, description="Only the part that needs no AI, which answers at once")


class Link(BaseModel):
    url: str = Field(min_length=4, max_length=2000)


class Question(BaseModel):
    text: str = Field(min_length=3, max_length=500)


def index() -> Index:
    """The search index. Keyword search is ready at once, and meaning search joins when its vectors are."""
    with _building:
        if "index" not in _ready:
            chunks = load()
            vectors = saved_vectors([c.context for c in chunks]) if llm.available() else None
            _ready["index"] = Index(chunks, None if vectors is None else llm.embed, llm.embed_queries, vectors)
        return _ready["index"]


def prepare() -> None:
    ready = index()
    if ready.meaning or not llm.available():
        return
    try:
        vectors = llm.embed_slowly(ready.texts)
        _ready["index"] = Index(ready.chunks, llm.embed, llm.embed_queries, vectors)
        log.info("meaning search is ready")
    except llm.Busy as error:
        log.warning("no meaning search for now: %s", error)


def limit(request: Request) -> None:
    """Ten checks a minute and two hundred a day each, so that one visitor cannot use up the AI for everyone."""
    who = visitor.address(request)
    now = time.time()
    today = int(now // 86400)
    if _today.get("day") != today:
        _today.clear()
        _today["day"] = today
    if _today.get(who, 0) >= PER_DAY:
        raise HTTPException(429, "You have reached today's limit. Come back tomorrow.")
    for key in [k for k, times in _recent.items() if now - times[-1] > 60]:
        del _recent[key]
    if len([t for t in _recent[who] if now - t < 60]) >= PER_MINUTE:
        raise HTTPException(429, "Too many requests. Wait a minute.")
    _recent[who] = [t for t in _recent[who] if now - t < 60] + [now]
    _today[who] = _today.get(who, 0) + 1


# Pages

@lru_cache
def articles() -> list[dict]:
    out = []
    for source in sources():
        numbers = {}
        for chunk in load():
            if chunk.source == source["id"]:
                numbers.setdefault(chunk.article, {"number": chunk.article, "title": chunk.title, "parts": []})["parts"].append(
                    {"text": chunk.text, "level": 0 if re.match(r"\d", chunk.text) or not chunk.lead else 1})
        out.append({**source, "articles": list(numbers.values())})
    return out


def scores() -> dict:
    path = DATA / "scores.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


@lru_cache
def fields() -> list[dict]:
    return library.industries(library.shown())


def samples() -> list[dict]:
    return json.loads((DATA / "samples.json").read_text(encoding="utf-8"))


@lru_cache
def numbers() -> dict:
    """What the front page boasts about. Counted here, never typed in, so it cannot drift from the truth."""
    laws = library.shown()
    tools = [p for p, n in PAGES.items() if n not in ("start", "how", "scores", "about", "privacy", "terms", "account", "anywhere", "law", "laws", "prove", "study", "demo", "answers", "status") and (laws.laws or n not in ("business", "history"))]
    clauses = sum(len(law["articles"]) for law in laws.laws) if laws.laws else len(load())
    return {"tools": len(tools), "laws": len(laws.laws) or 3, "clauses": clauses}


def _data(name: str) -> dict:
    """The data file behind a page, when it has one."""
    path = DATA / f"{name}.json"
    if name == "prove":
        asked = json.loads((DATA / "library" / "questions.json").read_text(encoding="utf-8"))
        return {"caught": json.loads((DATA / "caught.json").read_text(encoding="utf-8")), "questions": asked, "exam": {**json.loads((DATA / "library" / "exam.json").read_text(encoding="utf-8")), "of": len(asked), "law": sum(bool(q["law"]) for q in asked)}, "duel": json.loads((DATA / "duel.json").read_text(encoding="utf-8")) if (DATA / "duel.json").exists() else {}}
    return {name: json.loads(path.read_text(encoding="utf-8"))} if name in ("deadlines", "whatnow", "fines", "checkup", "affects", "study", "leave", "answers") else {"offers": json.loads((DATA / "offers.json").read_text(encoding="utf-8"))} if name == "start" else {"moments": json.loads((DATA / "moments.json").read_text(encoding="utf-8"))} if name == "history" else {}


@lru_cache
def example(name: str, language: str) -> dict:
    """What «Try an example» puts in the boxes of a tool."""
    found = json.loads((DATA / "examples.json").read_text(encoding="utf-8")).get(name, {})
    return {box: value[language == "ar"] if isinstance(value, list) else value for box, value in found.items()}


def page(request: Request, name: str, language: str, status: int = 200, path: str | None = None, **more):
    word = {key: text[language == "ar"] for key, text in WORDS.items()}
    path = next((p for p, n in PAGES.items() if n == name), "") if path is None else path
    base = "/ar" if language == "ar" else ""
    other = ("/" if language == "ar" else "/ar/") + path if path else ("/" if language == "ar" else "/ar")
    data = {"w": word, "ar": language == "ar", "base": base, "name": name, "path": path, "other": other, "site": SITE,
            "mark": brand.mark(), "example": example(name, language), "picture": f"share/{name}{'-ar' if language == 'ar' else ''}.png" if (HERE / "static" / "share" / f"{name}.png").exists() else "share.png", "laws": articles() if name in ("law", "how", "home") else [],
            "needs": requirements(), "scores": scores() if name in ("scores", "home", "how") else {},
            "samples": [{"id": s["id"], "name": s["name_ar" if language == "ar" else "name"], "text": s["text"]} for s in samples()],
            "ai": llm.available(), "second": llm.second_name(), "accounts": accounts.letters() or accounts.google(), "google": accounts.google(), "letters": accounts.letters(), "signed": accounts.HINT in request.cookies, "library": bool(library.shown().laws), "industries": fields(), "every": library.shown().laws if name == "laws" else [], "every_law": {law["title"].strip(): law["id"] for law in library.shown().laws} if name == "affects" else {}, "amended": wordings.shelf(library.shown().laws) if name == "history" else [], "numbers_all": len(library.shown().laws), "numbers": numbers() if name == "start" else {}, **_data(name), **more}
    html = templates.get_template(f"{name}.html").render(request=request, **data)
    return HTMLResponse(described(html, word["description"]), status_code=status)


def described(html: str, usual: str) -> str:
    """Search engines and shared links show the page's own first sentence, not one sentence for the whole site."""
    own = re.search(r'class="lead"[^>]*>(.*?)</p>', html, re.DOTALL)
    words = " ".join(re.sub(r"<a\b.*?</a>|<[^>]+>", " ", own[1], flags=re.DOTALL).split()) if own else ""
    return html.replace(f'content="{escape(usual)}"', f'content="{words}"') if len(words) > 24 else html


def _route(path: str, name: str, language: str):
    prefix = "/ar" if language == "ar" else ""
    address = f"{prefix}/{path}" if path else prefix or "/"

    @app.get(address, include_in_schema=False, name=f"{language}-{name}")
    def show(request: Request):
        if name in ("account", "team") and not accounts.ready():
            raise HTTPException(404)
        if not path and {"check", "shared"} & set(request.query_params):  # links made before the front page changed
            return RedirectResponse(f"{prefix}/policy?{request.url.query}", 307)
        if not re.search(r"bot|crawl|spider|preview|monitor|curl|python", request.headers.get("user-agent", "bot"), re.IGNORECASE) and "prefetch" not in request.headers.get("sec-purpose", ""):
            tally.count(f"open {name}")
        if not os.environ.get("RENDER") or name in ("account", "team"):
            return page(request, name, language)
        key = (name, language, accounts.HINT in request.cookies)
        if key not in _pages:  # the same for every visitor, so the slow server writes it once
            _pages[key] = page(request, name, language).body
        return HTMLResponse(_pages[key])


for _path, _name in PAGES.items():
    for _language in ("en", "ar"):
        _route(_path, _name, _language)


@app.get("/industry/{field}", include_in_schema=False)
@app.get("/ar/industry/{field}", include_in_schema=False)
def industry(field: str, request: Request):
    found = next((f for f in fields() if f["id"] == field), None)
    if not found:
        raise HTTPException(404)
    return page(request, "industry", "ar" if request.url.path.startswith("/ar/") else "en", path=f"industry/{field}", field=found)


@app.get("/ahead", include_in_schema=False)
def ahead():
    """Tells the browser to fetch a page when the pointer rests on its link, so the click feels instant."""
    links = {"and": [{"href_matches": "/*"}, {"not": {"href_matches": ["/api/*", "/static/*", "/account*", "/ar/account*"]}}]}
    return Response(json.dumps({"prefetch": [{"where": links, "eagerness": "moderate"}]}), media_type="application/speculationrules+json", headers={"Cache-Control": "public, max-age=86400"})


@app.get("/map", include_in_schema=False)
@app.get("/ar/map", include_in_schema=False)
def old_map(request: Request):
    """The map of dots is gone. The list of laws says the same thing and can be read."""
    return RedirectResponse(request.url.path.removesuffix("map") + "laws", 308)


@app.get("/laws/{law}", include_in_schema=False)
@app.get("/ar/laws/{law}", include_in_schema=False)
def one_law(law: str, request: Request):
    found = next((one for one in library.shown().laws if one["id"] == law), None)
    if not found:
        raise HTTPException(404)
    return page(request, "onelaw", "ar" if request.url.path.startswith("/ar/") else "en", path=f"laws/{law}", law=found)


CHECKED = ("1 January 2027", "1 يناير 2027")  # the day the library was last compared with the official texts


@app.get("/answers/{slug}", include_in_schema=False)
@app.get("/ar/answers/{slug}", include_in_schema=False)
def one_answer(slug: str, request: Request):
    """One common question with its answer and the article itself, which is read from the library and never typed here."""
    key = (request.url.path, accounts.HINT in request.cookies)
    if os.environ.get("RENDER") and key in _pages:
        return HTMLResponse(_pages[key])
    asked = json.loads((DATA / "answers.json").read_text(encoding="utf-8"))
    one = next((x for x in asked if x["slug"] == slug), None)
    law = next((law for law in library.shown().laws if one and law["title"].strip() == one["law"]), None)
    if not law:
        raise HTTPException(404)
    place, article, words = library.holding(law, one["proof"])
    tools = {x["link"]: x for x in json.loads((DATA / "tools.json").read_text(encoding="utf-8"))}
    near = sorted((x for x in asked if x is not one), key=lambda x: (x["law"] != one["law"], abs(asked.index(x) - asked.index(one))))[:5]
    reply = page(request, "oneanswer", "ar" if request.url.path.startswith("/ar/") else "en", path=f"answers/{slug}", one=one, law=law["id"], place=place, label=article["label"].strip(" :"), words=words,
                tool=tools[one["tool"]], near=near, checked=CHECKED[0], checked_ar=CHECKED[1])
    _pages[key] = reply.body
    return reply


@app.get("/api/stamps", include_in_schema=False)
def stamps():
    """A short mark for the present wording of each law. «My contracts» compares it with the one it kept, to see what has changed since."""
    if "stamps" not in _ready:
        _ready["stamps"] = {law["title"]: hashlib.sha256(json.dumps(law["articles"], ensure_ascii=False).encode()).hexdigest()[:8] for law in library.shown().laws}
    return _ready["stamps"]


class House(BaseModel):
    text: str = Field(min_length=40, max_length=LIMIT)
    rules: list[Annotated[str, Field(max_length=600)]] = Field(min_length=1, max_length=30)
    language: str = Field("", pattern="^(en|ar|)$")


@app.post("/api/house")
def own_rules(what: House, request: Request):
    """A contract held against a company's own rules, each verdict with the words that decide it."""
    limit(request)
    return {"rules": house.hold(what.text, [r for r in what.rules if r.strip()], busy_ask(), what.language)}


@app.get("/find.json", include_in_schema=False)
def find_list():
    """Every tool and law, for the search box."""
    laws = library.shown().laws
    english = json.loads((DATA / "library" / "english.json").read_text(encoding="utf-8"))
    tools = json.loads((DATA / "tools.json").read_text(encoding="utf-8"))
    return JSONResponse({"tools": [x for x in tools if x["link"].split("?")[0].strip("/") in PAGES], "laws": [[law["id"], law["title"].strip(), english.get(law["title"].strip(), "")] for law in laws]},
                        headers={"Cache-Control": "public, max-age=3600"})


@app.get("/api/history/{law}")
def past(law: str):
    """Every wording one law ever had, article by article, with the day each took effect."""
    found = next((one for one in library.shown().laws if one["id"] == law and not one.get("url")), None)
    if not found:
        raise HTTPException(404, "No such law.")
    return wordings.of(found)


@app.exception_handler(RequestValidationError)
def unfit(request: Request, error: RequestValidationError):
    """Names the field and the reason. What was sent is not repeated: infinity, for one, cannot be written back as JSON."""
    return JSONResponse({"detail": [{"loc": list(e["loc"]), "msg": e["msg"], "type": e["type"]} for e in error.errors()][:5]}, 422)


@app.exception_handler(StarletteHTTPException)
async def problem(request: Request, error: StarletteHTTPException):
    if request.url.path.startswith("/api/") or error.status_code != 404:
        return Response(json.dumps({"detail": error.detail}), error.status_code, media_type="application/json")
    return page(request, "missing", "ar" if request.url.path.startswith("/ar") else "en", 404)


@app.exception_handler(llm.Busy)
async def no_ai(request: Request, problem: llm.Busy):
    """Said the same way everywhere, and the page translates it."""
    spent = isinstance(problem, llm.Spent)
    return JSONResponse({"detail": SPENT if spent else "The AI is overloaded right now. Try again in a minute."}, 503)


app.add_middleware(Squeeze)


@app.middleware("http")
async def headers(request: Request, call_next):
    try:
        reply = await call_next(request)
    except Exception as error:  # the visitor sees a plain message, and the alert reads the count
        faults.append((int(time.time()), request.url.path, type(error).__name__))
        log.exception("fault on %s", request.url.path)
        reply = JSONResponse({"detail": "Something went wrong on our side."}, 500)
    reply.headers["X-Content-Type-Options"] = "nosniff"
    reply.headers["Referrer-Policy"] = "no-referrer"
    reply.headers["X-Frame-Options"] = "DENY"
    if not request.url.path.startswith("/api/docs"):
        reply.headers["Content-Security-Policy"] = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
    if reply.headers.get("content-type", "").startswith("text/html"):
        reply.headers["Speculation-Rules"] = '"/ahead"'
    reply.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    reply.headers["Permissions-Policy"] = "camera=(), geolocation=(), payment=(), usb=(), microphone=(self)"
    reply.headers["Cross-Origin-Opener-Policy"] = "same-origin"
    if os.environ.get("TEST_SITE"):  # the copy we try changes on stays out of search engines
        reply.headers["X-Robots-Tag"] = "noindex"
    if "/account" in request.url.path:
        reply.headers["Cache-Control"] = "no-store"
    if request.url.path.startswith("/static/fonts"):
        reply.headers["Cache-Control"] = "public, max-age=31536000, immutable"
    elif request.url.path.startswith("/static/"):  # kept, but checked each time, so a new page never meets an old style sheet
        reply.headers["Cache-Control"] = "no-cache"
    if request.url.path in ("/box", "/ar/box"):  # made to stand inside other websites. It holds nothing private and sends nothing.
        del reply.headers["X-Frame-Options"]
        reply.headers["Content-Security-Policy"] = "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors *"
    if request.url.path in ("/word", "/ar/word"):  # Word on the web shows the panel in a frame, and Microsoft's own script runs in it
        del reply.headers["X-Frame-Options"], reply.headers["Cross-Origin-Opener-Policy"]
        reply.headers["Content-Security-Policy"] = (
            "default-src 'self'; script-src 'self' https://appsforoffice.microsoft.com; connect-src 'self' https://appsforoffice.microsoft.com; "
            "style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors https://*.officeapps.live.com "
            "https://*.office.com https://*.microsoft365.com https://*.cloud.microsoft https://*.sharepoint.com https://*.live.com")
    return reply


app.add_middleware(Guard)  # added last, so it stands in front of everything else


@app.get("/word", include_in_schema=False)
@app.get("/ar/word", include_in_schema=False)
def word_panel(request: Request):
    """The panel that opens inside Microsoft Word."""
    return page(request, "word", "ar" if request.url.path.startswith("/ar") else "en", path="word")


@app.get("/box", include_in_schema=False)
@app.get("/ar/box", include_in_schema=False)
def box(request: Request):
    """The small question box that other websites can show."""
    return HTMLResponse(templates.get_template("box.html").render(request=request, ar=request.url.path.startswith("/ar"), mark=brand.mark()))


@app.get("/word.xml", include_in_schema=False)
def word_manifest():
    """The small file that tells Word where the panel lives."""
    made = templates.env.get_template("word.xml").render(site=SITE)
    return Response(made, media_type="application/xml", headers={"Content-Disposition": 'attachment; filename="sundew-word.xml"'})


@app.get("/manifest.webmanifest", include_in_schema=False)
def manifest():
    """Lets a phone install Sundew, and share any page to it."""
    return JSONResponse({
        "name": "Sundew", "short_name": "Sundew", "description": WORDS["description"][0], "start_url": "/", "scope": "/",
        "display": "standalone", "background_color": "#210a14", "theme_color": "#210a14",
        "icons": [{"src": f"/static/app-{size}.png", "sizes": f"{size}x{size}", "type": "image/png", "purpose": use}
                  for size in (192, 512) for use in ("any", "maskable")],
        "share_target": {"action": "/policy", "method": "GET", "params": {"title": "title", "text": "shared", "url": "check"}},
    }, media_type="application/manifest+json")


@app.get("/robots.txt", include_in_schema=False)
def robots():
    return PlainTextResponse(f"User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n")


@app.get("/sitemap.xml", include_in_schema=False)
def sitemap():
    asked = [f"answers/{x['slug']}" for x in json.loads((DATA / "answers.json").read_text(encoding="utf-8"))]
    rows = "".join(f"<url><loc>{SITE}{prefix}/{path}</loc></url>" for path in [*PAGES, *asked, *(f"laws/{law['id']}" for law in library.shown().laws)] if path != "account" for prefix in ("", "/ar"))
    return Response(f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{rows}</urlset>',
                    media_type="application/xml")


@app.get("/favicon.ico", include_in_schema=False)
def favicon():
    return FileResponse(HERE / "static" / "icon.svg", media_type="image/svg+xml")


@app.get("/health", include_in_schema=False)
def health():
    """For the host and for the alert, which looks here every quarter of an hour."""
    lately = [f for f in faults if time.time() - f[0] < 3600]
    state = {"ok": True, "version": os.environ.get("RENDER_GIT_COMMIT", ""), "faults": len(lately), "where": sorted({f"{path} {kind}" for _, path, kind in lately})[:5]}
    if accounts.ready():
        try:
            with accounts.db().work() as run:
                run("SELECT 1")
            state["accounts"] = True
        except Exception:
            state["accounts"] = False
    return state


# API

@app.get("/api/status")
def status():
    """Whether AI is on, and how much of the law is loaded."""
    meaning = bool(_ready.get("index") and _ready["index"].meaning)
    return {"ai": llm.available(), "resting": llm.resting(), "laws": len(library.shown().laws), "meaning_search": meaning, "passages": len(load()),
            "sources": [s["id"] for s in sources()], "model": llm.model() if llm.available() else None}


@app.get("/api/article/{source}/{number}")
def article(source: str, number: str):
    """The full text of one article, so every finding can be checked against the law."""
    for law in articles():
        for item in law["articles"]:
            if law["id"] == source and item["number"] == number:
                return {"source": law["title"], "title": item["title"], "text": "\n".join(p["text"] for p in item["parts"])}
    raise HTTPException(404, "No such article.")


@app.get("/api/vectors", include_in_schema=False)
def vectors():
    """The embeddings of the public law text, so a new copy of the site can start without making them again."""
    ready = _ready.get("index")
    if not ready or not ready.meaning:
        raise HTTPException(404, "Not ready yet.")
    return Response(pack(ready), media_type="application/octet-stream")


@app.get("/api/scores")
def score_file():
    """Every test result shown on the scores page."""
    return scores()


@app.post("/api/site")
def website(link: Link, request: Request):
    """Find a website's privacy policy and compare it with what the site does: trackers, forms and cookies. Nothing is kept."""
    limit(request)
    url = link.url.strip()
    try:
        found = visit(url if "://" in url else f"https://{url}")
    except Unreadable as error:
        raise HTTPException(400, str(error))
    return {**found, "text": found["text"][:LIMIT]}


def text_from_file(data: bytes) -> str:
    """Text from any supported file. Photos and scanned PDFs are read by the model."""
    kind = picture(data)
    text = "" if kind else text_from(data)
    if not kind and data.startswith(b"%PDF") and len(text.split()) < 20:
        kind = "application/pdf"  # pages with no text in them are a scan
    if not kind:
        return text
    if not llm.available():
        raise Unreadable("Photos and scans need the AI, which is off right now. Paste the text instead.")
    return llm.read(data, kind)


@app.post("/api/extract")
async def extract(request: Request):
    """Turn a PDF, Word, OpenDocument, RTF, web page, text file or photo into text. Held in memory only."""
    limit(request)
    data = bytearray()
    async for piece in request.stream():
        data += piece
        if len(data) > MAX_FILE:
            raise HTTPException(413, "The file is larger than 5 MB.")
    try:
        text = await run_in_threadpool(text_from_file, bytes(data))
    except llm.Busy:
        raise HTTPException(503, "Photos and scans need the AI, and it is overloaded. Try again in a minute, or paste the text.")
    except Unreadable as error:
        raise HTTPException(400, str(error))
    except Exception:  # damaged files fail in many ways
        raise HTTPException(400, "That file could not be read. Try a PDF, a Word file, a photo or plain text.")
    if not text.strip():
        raise HTTPException(400, "No text was found in that file.")
    return {"text": text[:LIMIT]}


@app.post("/api/audit")
def check(policy: Policy, request: Request):
    """Check a privacy policy: what it leaves out, and what it promises that the law forbids."""
    if policy.quick:
        return {**audit(policy.text), "note": "quick", "seconds": 0}
    limit(request)
    built_in = policy.text.strip() in {s["text"] for s in samples()}
    if built_in and policy.text.strip() in _samples:
        return _samples[policy.text.strip()]
    began, note = time.time(), None
    try:
        result = audit(policy.text, llm.ask_any if llm.available() else None, index())
    except llm.Busy as error:
        log.warning("model unavailable: %s", error)
        result, note = audit(policy.text), "busy"
    result["note"] = note
    result["seconds"] = round(time.time() - began, 1)
    log.info("audit mode=%s seconds=%s total=%s", result["mode"], result["seconds"], llm.usage)  # never the text
    if built_in and result["mode"] == "ai":
        _samples[policy.text.strip()] = result
    return result


@app.post("/api/ask")
def question(asked: Question, request: Request):
    """Answer a question about the law, with the articles it rests on."""
    limit(request)
    began, note = time.time(), None
    try:
        result = answer(asked.text, index(), llm.ask_any if llm.available() else None)
    except llm.Busy as error:
        log.warning("model unavailable: %s", error)
        result, note = answer(asked.text, index()), "busy"
    result["note"] = note
    result["seconds"] = round(time.time() - began, 1)
    log.info("ask mode=%s seconds=%s", result["mode"], result["seconds"])
    return result


class Seen(BaseModel):
    """What the Chrome extension saw in the visitor's own browser."""
    page: str = Field(max_length=600_000, description="Addresses of everything the page loaded, and its form fields")
    policy: str = Field("", max_length=300_000)


class Brief(BaseModel):
    text: str = Field(min_length=100, max_length=200_000)
    language: str = Field("", pattern="^(en|ar|)$")


class Versions(BaseModel):
    url: str = Field("", max_length=2000)
    old: str = Field("", max_length=200_000)
    new: str = Field("", max_length=200_000)


def busy_ask():
    if not llm.available():
        raise HTTPException(503, "This needs the AI, which is off right now.")
    return llm.ask_any


@app.post("/api/compare")
def seen(what: Seen, request: Request):
    """Compare what a page loaded and asked for with its policy. Used by the extension, which reads the page itself."""
    limit(request)
    return {"does": compare(what.page, text_of(what.policy) if "<" in what.policy[:2000] else what.policy)}


@app.post("/api/brief")
def thirty_seconds(what: Brief, request: Request):
    """A long document in a few plain sentences, each resting on a real quote."""
    limit(request)
    return {"points": brief(what.text, busy_ask(), what.language)}


@app.post("/api/changes")
def versions(what: Versions, request: Request):
    """What changed between two versions of a policy. With only an address, the old one comes from the Internet Archive."""
    limit(request)
    old, new, when = what.old.strip(), what.new.strip(), ""
    try:
        if what.url.strip():
            found = visit(what.url.strip() if "://" in what.url else f"https://{what.url.strip()}")
            if not found["text"]:
                raise Unreadable("No privacy policy could be read on that site. Paste both versions instead.")
            new = found["text"]
            if not old:
                old, when = archived(found["policy"])
    except Unreadable as error:
        raise HTTPException(400, str(error))
    if len(old) < 50 or len(new) < 50:
        raise HTTPException(400, "Two versions are needed.")
    listed = changes(old, new)
    listed = explain(listed, busy_ask())
    return {"changes": listed, "since": when}


@app.post("/api/app")
def store(link: Link, request: Request):
    """Compare an app's privacy label in the store with its policy."""
    limit(request)
    try:
        found = app_label(link.url.strip())
    except Unreadable as error:
        raise HTTPException(400, str(error))
    return {**found, "text": found["text"][:LIMIT]}


class Two(BaseModel):
    first: str = Field(min_length=60, max_length=100_000)
    second: str = Field(min_length=60, max_length=100_000)
    language: str = Field("", pattern="^(en|ar|)$")


class Change(BaseModel):
    old: str = Field(min_length=3, max_length=5000)
    new: str = Field(min_length=3, max_length=5000)


class Fix(BaseModel):
    file: str = Field(max_length=7_000_000, description="The Word file, in base64")
    changes: list[Change] = Field(min_length=1, max_length=100)


class Venture(BaseModel):
    kind: str = Field(min_length=2, max_length=80)
    foreign: bool = False


@app.post("/api/compare-contracts")
def two(what: Two, request: Request):
    """Two contracts or offers side by side, with the words each one uses."""
    limit(request)
    return versus(what.first, what.second, busy_ask(), what.language)


class Words(BaseModel):
    text: str = Field(min_length=2, max_length=20_000)
    to: str = Field("", pattern="^(en|ar|)$")


@app.post("/api/translate")
def translation(what: Words, request: Request):
    """Legal translation between Arabic and English, paragraph by paragraph, with lost numbers pointed out."""
    limit(request)
    return translate(what.text, busy_ask(), what.to)


@app.post("/api/case")
def papers(what: Brief, request: Request):
    """A dispute in short, the proof behind each fact, and what the other side will say."""
    limit(request)
    return case(what.text, busy_ask(), what.language)


@app.post("/api/redline")
def redline(what: Fix, request: Request):
    """The same Word file, with sentences replaced as tracked changes."""
    limit(request)
    try:
        made, count = mark(base64.b64decode(what.file, validate=True), [(c.old, c.new) for c in what.changes])
    except ValueError:
        raise HTTPException(400, "That file could not be read.")
    except Unreadable as error:
        raise HTTPException(400, str(error))
    return Response(made, media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document", headers={"X-Changed": str(count)})


class Paper(BaseModel):
    kind: str = Field(pattern="^(claim|reply|objection)$")
    story: str = Field(min_length=80, max_length=40_000)
    wants: str = Field("", max_length=600)
    language: str = Field("", pattern="^(en|ar|)$")


@app.post("/api/court")
def court_paper(what: Paper, request: Request):
    """A claim, a reply or an objection, drafted from a person's own story and the articles that support it."""
    limit(request)
    laws = library.load()
    if not laws.laws:
        raise HTTPException(503, "The wider laws are not loaded yet.")
    return draft(what.kind, what.story, what.wants, laws, busy_ask(), what.language)


@app.post("/api/claim")
def heard(question: Question, request: Request):
    """Is a claim about Saudi law true? The answer comes with the article that settles it, or there is none."""
    limit(request)
    laws = library.load()
    if not laws.laws:
        raise HTTPException(503, "The wider laws are not loaded yet.")
    return judge(question.text, laws, busy_ask())


class Twins(BaseModel):
    first: str = Field(min_length=40, max_length=60_000)
    second: str = Field("", max_length=60_000)
    language: str = Field("en", pattern="^(en|ar)$")


@app.post("/api/twins")
def two_languages(what: Twins, request: Request):
    """Where the Arabic and the English of one contract do not say the same thing."""
    limit(request)
    return twins(what.first, what.second, busy_ask(), what.language)


TONGUE = Field("", pattern="^(en|ar|)$")


class Story(BaseModel):
    text: str = Field(min_length=20, max_length=20_000)
    language: str = TONGUE


class OwnPaper(BaseModel):
    text: str = Field(min_length=40, max_length=60_000)
    question: str = Field(min_length=3, max_length=500)
    kind: str = Field("contract", pattern="^(contract|staff handbook)$")
    language: str = TONGUE


class Paperwork(BaseModel):
    text: str = Field(min_length=40, max_length=60_000)
    language: str = TONGUE


class Wish(BaseModel):
    text: str = Field(min_length=8, max_length=2_000)
    kind: str = Field("contract", max_length=80)
    language: str = TONGUE


class Talk(BaseModel):
    text: str = Field(min_length=20, max_length=600_000)
    about: str = Field("", max_length=800)
    language: str = TONGUE


class Message(BaseModel):
    role: str = Field(pattern="^(user|sundew)$")
    text: str = Field(min_length=1, max_length=20_000)


class Practice(BaseModel):
    scene: str = Field(pattern=f"^({'|'.join(desk.SCENES)})$")
    messages: list[Message] = Field([], max_length=40)
    done: bool = False
    language: str = TONGUE


def shelves():
    laws = library.load()
    if not laws.laws:
        raise HTTPException(503, "The wider laws are not loaded yet.")
    return laws


@app.post("/api/solve")
def solve(what: Story, request: Request):
    """A plan for someone's problem: where they stand, what the law gives them, and what to do in order."""
    limit(request)
    return desk.solve(what.text, shelves(), busy_ask(), what.language)


@app.post("/api/paper")
def own_paper(what: OwnPaper, request: Request):
    """A question about one's own contract or handbook, answered from its words and held against the law."""
    limit(request)
    return desk.paper(what.text, what.question, shelves(), busy_ask(), what.language, what.kind)


@app.post("/api/gaps")
def missing(what: Paperwork, request: Request):
    """What a contract does not say and should."""
    limit(request)
    return desk.gaps(what.text, shelves(), busy_ask(), what.language)


@app.post("/api/clause")
def one_clause(what: Wish, request: Request):
    """One clause in Arabic and English, on the lawful side of what was asked."""
    limit(request)
    return desk.clause(what.text, what.kind, shelves(), busy_ask(), what.language)


@app.post("/api/proof")
def chat_proof(what: Talk, request: Request):
    """The messages of a chat that matter in a dispute, each exactly as it was sent."""
    limit(request)
    return desk.proof(what.text, what.about, busy_ask(), what.language)


@app.post("/api/scam")
def scam_signs(what: Story, request: Request):
    """Warning signs in a message, an offer or a link."""
    limit(request)
    return desk.scam(what.text, busy_ask(), what.language)


@app.post("/api/practise")
def practise(what: Practice, request: Request):
    """A hard talk, practised with an actor, and then an honest word on how it went."""
    limit(request)
    return desk.practise(what.scene, [m.model_dump() for m in what.messages], what.done, shelves(), busy_ask(), what.language)


@app.post("/api/library/start")
def venture(what: Venture, request: Request):
    """The legal steps to open a business, each answered from the law."""
    limit(request)
    laws = library.load()
    if not laws.laws:
        raise HTTPException(503, "The wider laws are not loaded yet.")
    return {"steps": library.start(what.kind, what.foreign, laws, busy_ask())}


class Chat(BaseModel):
    messages: list[Message] = Field(min_length=1, max_length=40)
    page: str = Field("/", max_length=200)
    language: str = Field("en", pattern="^(en|ar)$")


@app.post("/api/chat")
def chat(said: Chat, request: Request):
    """One turn of a conversation with Ask Sundew. The browser sends the whole chat each time, and nothing is kept here."""
    limit(request)
    began = time.time()
    messages = [m.model_dump() for m in said.messages]
    try:
        if not llm.available():
            raise llm.Busy("off")
        reply = assistant.talk(messages, said.page, said.language, index, library.shown(), llm.ask_any)
    except llm.Busy:  # out of AI for today: the search still works, so the right articles are shown instead of an error
        reply = assistant.shelf(messages, said.language, library.shown())
        if not reply:
            raise
    log.info("chat kind=%s seconds=%.1f", reply["kind"], time.time() - began)
    return reply


class Plain(BaseModel):
    answer: str = Field(min_length=10, max_length=4000)
    sources: list[dict] = Field(max_length=12)


@app.post("/api/simpler", include_in_schema=False)
def simpler(what: Plain, request: Request):
    """An answer again in easier words, held against the same articles."""
    limit(request)
    if not llm.available():
        raise HTTPException(503, "The assistant is off right now.")
    passages = [{"n": int(s.get("n") or 0), "article": str(s.get("article") or ""), "lead": str(s.get("title") or ""), "text": str(s.get("text") or "")[:1000]} for s in what.sources]
    return {"text": assistant.simpler(what.answer, passages, llm.ask_any)}


@app.post("/api/sort")
def sort(policy: Policy, request: Request):
    """Which tool suits this text. Plain rules, so it answers at once."""
    limit(request)
    return {"tool": assistant.sort(policy.text)}


@app.post("/api/library/ask")
def wide(question: Question, request: Request):
    """Ask any Saudi law in the library. Every sentence of the answer names its article, or there is no answer."""
    limit(request)
    laws = library.load()
    if not laws.laws:
        raise HTTPException(503, "The wider laws are not loaded yet.")
    if kept := recall.get("ask", question.text):
        return kept
    try:
        result = library.answer(question.text, laws, busy_ask())
    except (llm.Busy, HTTPException):
        result = {**library.answer(question.text, laws), "note": "busy"}
    if result["found"]:
        recall.put("ask", question.text, result)
    return result


@app.post("/api/library/review")
def contract(policy: Policy, request: Request):
    """Check a contract or other document, sentence by sentence, against the laws that govern it."""
    limit(request)
    laws = library.load()
    if not laws.laws:
        raise HTTPException(503, "The wider laws are not loaded yet.")
    if not llm.available():
        raise HTTPException(503, "This check needs the AI, which is off right now.")
    if kept := recall.get("review", policy.text):
        return kept
    result = library.review(policy.text, laws, llm.ask_any)
    recall.put("review", policy.text, result)
    return result


@app.post("/api/library/stream", include_in_schema=False)
def contract_live(policy: Policy, request: Request):
    """The same check, one line of JSON at a time, so the page can show each thing as soon as it is known."""
    kept = recall.get("review", policy.text)
    if kept:
        return Response(json.dumps({"done": kept}, ensure_ascii=False) + "\n", media_type="application/x-ndjson")
    limit(request)
    laws = library.load()
    if not laws.laws:
        raise HTTPException(503, "The wider laws are not loaded yet.")
    if not llm.available():
        raise HTTPException(503, "This check needs the AI, which is off right now.")
    news: queue.Queue = queue.Queue()

    def work():
        mine = object()
        _line.append(mine)
        try:
            while (ahead := _line.index(mine)) >= AT_ONCE:  # everyone is served in the order they came
                news.put({"ahead": ahead - AT_ONCE + 1})
                time.sleep(1.5)
            result = library.review(policy.text, laws, llm.ask_any, tell=news.put)
            recall.put("review", policy.text, result)
            news.put({"done": result})
        except llm.Spent:
            news.put({"fault": SPENT})
        except llm.Busy:
            news.put({"fault": "The AI is overloaded right now. Try again in a minute."})
        except Exception as error:
            faults.append((int(time.time()), "/api/library/stream", type(error).__name__))
            log.exception("fault in a live check")
            news.put({"fault": "Something went wrong on our side."})
        finally:
            _line.remove(mine)
            news.put(None)

    def lines():
        threading.Thread(target=work, daemon=True).start()
        while True:
            try:
                step = news.get(timeout=12)
            except queue.Empty:
                yield "\n"  # keeps the line open while the AI thinks
                continue
            if step is None:
                return
            yield json.dumps(step, ensure_ascii=False) + "\n"
    return StreamingResponse(lines(), media_type="application/x-ndjson", headers={"X-Accel-Buffering": "no"})


@app.post("/mcp", include_in_schema=False)
async def tools(request: Request):
    """Sundew as a tool for AI assistants (Model Context Protocol over HTTP)."""
    try:
        message = json.loads((await request.body())[:400_000])
        assert isinstance(message, dict)
    except (ValueError, AssertionError):
        return JSONResponse({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Send one JSON object."}}, 400)
    if "id" not in message:  # a notification wants no answer
        return Response(status_code=202)
    if message.get("method") == "tools/call":
        limit(request)
    return JSONResponse(await run_in_threadpool(mcp.reply, message, index, llm.ask_any if llm.available() else None))
