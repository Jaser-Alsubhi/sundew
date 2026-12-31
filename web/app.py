"""The website. Uploaded policies are checked in memory and never stored."""
import time
from collections import defaultdict
from functools import lru_cache
from pathlib import Path

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from loophole import llm
from loophole.audit import audit
from loophole.corpus import load
from loophole.search import Index

STATIC = Path(__file__).parent / "static"
app = FastAPI(title="Loophole")
app.mount("/static", StaticFiles(directory=STATIC), name="static")
_recent = defaultdict(list)


class Policy(BaseModel):
    text: str = Field(min_length=20, max_length=200_000)


@lru_cache
def index():
    chunks = load()
    return Index(chunks, llm.embed if llm.available() else None) if chunks else None


@app.get("/")
def home():
    return FileResponse(STATIC / "index.html")


@app.get("/api/status")
def status():
    chunks = load()
    return {"ai": llm.available(), "chunks": len(chunks), "sources": sorted({c.source for c in chunks})}


@app.post("/api/audit")
def check(policy: Policy, request: Request):
    who, now = request.client.host, time.time()
    _recent[who] = [t for t in _recent[who] if now - t < 60]
    if len(_recent[who]) >= 10:
        raise HTTPException(429, "Too many checks. Wait a minute.")
    _recent[who].append(now)
    try:
        return audit(policy.text, llm.ask if llm.available() else None, index())
    except httpx.HTTPError:
        raise HTTPException(503, "The AI model did not answer. Try again later.")
