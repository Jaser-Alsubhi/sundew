"""The website. Uploaded policies are checked in memory and never stored."""
import io
import json
import logging
import time
from collections import defaultdict
from functools import lru_cache
from pathlib import Path

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from pypdf import PdfReader

from loophole import llm
from loophole.ask import answer
from loophole.audit import audit
from loophole.corpus import DATA, load
from loophole.safety import LIMIT
from loophole.search import Index

STATIC = Path(__file__).parent / "static"
MAX_FILE = 5_000_000
log = logging.getLogger("uvicorn.error")
app = FastAPI(title="Loophole")
app.mount("/static", StaticFiles(directory=STATIC), name="static")
_recent = defaultdict(list)


class Policy(BaseModel):
    text: str = Field(min_length=20, max_length=200_000)


@lru_cache
def corpus():
    return load()


@lru_cache
def index():
    chunks = corpus()
    if not chunks:
        return None
    try:
        return Index(chunks, llm.embed if llm.available() else None)
    except httpx.HTTPError:  # out of quota: keyword search still works
        log.warning("embeddings unavailable, using keyword search only")
        return Index(chunks)


@app.get("/")
def home():
    return FileResponse(STATIC / "index.html")


@app.get("/scores")
def scores_page():
    return FileResponse(STATIC / "scores.html")


@app.get("/api/article/{source}/{number}")
def article(source: str, number: str):
    """The full text of one article, so every finding can be checked against the law."""
    parts = [c.text for c in corpus() if c.source == source and c.article == number]
    if not parts:
        raise HTTPException(404, "No such article.")
    return {"text": "\n".join(parts)}


@app.get("/api/scores")
def scores():
    path = DATA / "scores.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


@app.get("/api/status")
def status():
    chunks = corpus()
    return {"ai": llm.available(), "chunks": len(chunks), "sources": sorted({c.source for c in chunks})}


@app.post("/api/extract")
async def extract(request: Request):
    """Turn an uploaded PDF or text file into text. Held in memory only."""
    data = bytearray()
    async for piece in request.stream():
        data += piece
        if len(data) > MAX_FILE:
            raise HTTPException(413, "The file is larger than 5 MB.")
    try:
        if data.startswith(b"%PDF"):
            text = "\n".join(page.extract_text() or "" for page in PdfReader(io.BytesIO(bytes(data))).pages[:60])
        else:
            text = data.decode("utf-8")
    except Exception:  # pypdf raises many kinds of error on a damaged file
        raise HTTPException(400, "That file could not be read. Use a PDF or a text file.")
    if not text.strip():
        raise HTTPException(400, "No text found. A scanned PDF will not work.")
    return {"text": text[:LIMIT]}


@app.get("/health")
def health():
    return {"ok": True}


class Question(BaseModel):
    text: str = Field(min_length=3, max_length=500)


def limit(who: str) -> None:
    now = time.time()
    _recent[who] = [t for t in _recent[who] if now - t < 60]
    if len(_recent[who]) >= 10:
        raise HTTPException(429, "Too many requests. Wait a minute.")
    _recent[who].append(now)


@app.post("/api/ask")
def question(asked: Question, request: Request):
    limit(request.client.host)
    if not index():
        raise HTTPException(503, "The law is not loaded.")
    try:
        return answer(asked.text, index(), llm.ask if llm.available() else None)
    except httpx.HTTPError:
        raise HTTPException(503, "The AI model did not answer. Try again later.")


@app.post("/api/audit")
def check(policy: Policy, request: Request):
    limit(request.client.host)
    now = time.time()
    try:
        result = audit(policy.text, llm.ask if llm.available() else None, index())
        log.info("audit mode=%s seconds=%.1f", result["mode"], time.time() - now)  # never the text
        return result
    except httpx.HTTPError:
        raise HTTPException(503, "The AI model did not answer. Try again later.")
