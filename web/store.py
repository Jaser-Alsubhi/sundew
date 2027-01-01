"""Where accounts live: PostgreSQL on the live site, one SQLite file in tests and on a laptop.

What a person saves is encrypted before it gets here, and an email address is stored encrypted next to a keyed hash used
for finding it. Someone who copies the database without the key reads nothing.
"""
import base64
import hashlib
import hmac
import os
import queue
import sqlite3
import time
from contextlib import contextmanager

from cryptography.fernet import Fernet
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

TABLES = """
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, mail_key TEXT UNIQUE NOT NULL, mail TEXT NOT NULL, password TEXT NOT NULL, confirmed INTEGER NOT NULL,
  language TEXT NOT NULL, second TEXT NOT NULL, second_last INTEGER NOT NULL, spare TEXT NOT NULL, google TEXT NOT NULL, made INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, owner TEXT NOT NULL, device TEXT NOT NULL, made INTEGER NOT NULL, seen INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tokens (id TEXT PRIMARY KEY, owner TEXT NOT NULL, kind TEXT NOT NULL, ends INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, owner TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, made INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS events (owner TEXT NOT NULL, what TEXT NOT NULL, device TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tries (who TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS teams (id TEXT PRIMARY KEY, name TEXT NOT NULL, made INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS members (team TEXT NOT NULL, person TEXT NOT NULL, role TEXT NOT NULL, made INTEGER NOT NULL, PRIMARY KEY (team, person));
CREATE TABLE IF NOT EXISTS shared (id TEXT PRIMARY KEY, team TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL, person TEXT NOT NULL, made INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS members_person ON members (person);
CREATE INDEX IF NOT EXISTS shared_team ON shared (team);
CREATE INDEX IF NOT EXISTS sessions_owner ON sessions (owner);
CREATE INDEX IF NOT EXISTS items_owner ON items (owner);
CREATE INDEX IF NOT EXISTS events_owner ON events (owner);
CREATE INDEX IF NOT EXISTS tries_who ON tries (who)
"""


class Database:
    """Placeholders are written as ? everywhere and turned into what PostgreSQL wants."""

    def __init__(self, url: str):
        self.url, self.big = url, url.startswith(("postgres://", "postgresql://"))
        self.idle = queue.LifoQueue(4)
        with self.work() as run:
            for line in TABLES.split(";"):
                run(line)

    def _open(self):
        if self.big:
            import psycopg
            return psycopg.connect(self.url, connect_timeout=10, prepare_threshold=None)  # a shared connection pool may sit in between
        return sqlite3.connect(self.url.removeprefix("sqlite:///"), check_same_thread=False, timeout=10)

    def _take(self):
        try:
            line = self.idle.get_nowait()
        except queue.Empty:
            return self._open()
        try:  # a free database goes to sleep and drops its lines
            line.execute("SELECT 1")
            return line
        except Exception:
            return self._open()

    @contextmanager
    def work(self):
        """One transaction: all of it happens or none of it."""
        line = self._take()

        def run(text: str, *values) -> list[tuple]:
            found = line.execute(text.replace("?", "%s") if self.big else text, values)
            return found.fetchall() if found.description else []
        try:
            yield run
            line.commit()
        except BaseException:
            line.rollback()
            line.close()
            raise
        try:
            self.idle.put_nowait(line)
        except queue.Full:
            line.close()


class Vault:
    """Two keys from one secret: one to encrypt, one to look an email address up without storing it in the open."""

    def __init__(self, secret: str):
        if len(secret) < 32:
            raise ValueError("ACCOUNT_KEY must be at least 32 characters")
        draw = lambda use: HKDF(hashes.SHA256(), 32, None, use).derive(secret.encode())  # noqa: E731
        self._box, self._index = Fernet(base64.urlsafe_b64encode(draw(b"sundew box"))), draw(b"sundew index")

    def shut(self, text: str) -> str:
        return self._box.encrypt(text.encode()).decode()

    def open(self, text: str) -> str:
        return self._box.decrypt(text.encode()).decode() if text else ""

    def key(self, text: str) -> str:
        return hmac.new(self._index, text.encode(), hashlib.sha256).hexdigest()


def ready() -> bool:
    return bool(os.environ.get("DATABASE_URL") and os.environ.get("ACCOUNT_KEY"))


def now() -> int:
    return int(time.time())
