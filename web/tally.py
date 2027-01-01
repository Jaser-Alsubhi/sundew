"""Small private numbers: how often each tool is used, and whether answers were right. Never who, never what was typed.

A person who reports a wrong answer may choose to send the words with it. Only then are they kept, for 90 days, so the
mistake can become a test."""
import json
import logging
import os
import time
from collections import Counter

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

from web import accounts

log = logging.getLogger("uvicorn.error")
router = APIRouter(include_in_schema=False)
OWNER = "sundew.sa@outlook.com"  # only this account, signed in and confirmed, may see the numbers
TABLES = ("CREATE TABLE IF NOT EXISTS counts (day TEXT NOT NULL, what TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, what))",
          "CREATE TABLE IF NOT EXISTS reports (at INTEGER NOT NULL, tool TEXT NOT NULL, words TEXT NOT NULL)")
_made: set = set()


def _run(job):
    """Counting must never slow a visitor down or break a page, so every problem here is swallowed and logged."""
    if not os.environ.get("DATABASE_URL"):
        return None
    try:
        with accounts.db().work() as run:
            if id(accounts.db()) not in _made:
                for table in TABLES:
                    run(table)
                _made.add(id(accounts.db()))
            return job(run)
    except Exception as error:
        log.warning("tally: %s", type(error).__name__)
        return None


_waiting: Counter = Counter()


def count(what: str) -> None:
    """Only adds one in memory. A thread writes the sums every few minutes, so nobody waits for the database."""
    _waiting[(time.strftime("%Y-%m-%d", time.gmtime()), what[:60])] += 1


def write() -> None:
    sums = dict(_waiting)
    if not sums:
        return
    _waiting.subtract(sums)

    def job(run):
        for (day, what), n in sums.items():
            if n > 0:
                run("INSERT INTO counts VALUES (?, ?, ?) ON CONFLICT (day, what) DO UPDATE SET n = counts.n + excluded.n", day, what, n)
    _run(job)


def keep_writing(every: float = 300) -> None:
    while True:
        time.sleep(every)
        write()


class Verdict(BaseModel):
    tool: str = Field(max_length=40, pattern=r"^/[\w-]*$")
    good: bool
    words: str = Field("", max_length=6000)


_seen: dict = {}


@router.post("/api/verdict")
def verdict(said: Verdict, request: Request):
    """Was it right? Twenty an hour from one address is plenty."""
    from web import visitor
    who, hour = visitor.address(request), int(time.time() // 3600)
    if len(_seen) > 5000:
        _seen.clear()
    _seen[(who, hour)] = _seen.get((who, hour), 0) + 1
    if _seen[(who, hour)] > 20:
        raise HTTPException(429, "Too many requests. Wait a minute.")
    count(f"{'right' if said.good else 'wrong'} {said.tool}")
    if said.words and not said.good:
        from sundew.safety import redact, tidy

        def keep(run):
            run("DELETE FROM reports WHERE at < ?", int(time.time()) - 90 * 86400)
            run("INSERT INTO reports VALUES (?, ?, ?)", int(time.time()), said.tool, accounts.vault().shut(redact(tidy(said.words))))
        _run(keep)
    return {"ok": True}


@router.get("/api/numbers")
def numbers(user: dict = Depends(accounts.who)):
    write()
    if user["mail"].lower() != OWNER or not user["confirmed"]:
        raise HTTPException(404)
    rows = _run(lambda run: run("SELECT day, what, n FROM counts ORDER BY day DESC, n DESC LIMIT 2000")) or []
    told = _run(lambda run: run("SELECT at, tool, words FROM reports ORDER BY at DESC LIMIT 200")) or []
    return {"counts": [list(r) for r in rows], "reports": [[at, tool, accounts.vault().open(words)] for at, tool, words in told]}
