"""Sends text in a compressed form, which makes a page about five times smaller. Files that never change are compressed once."""
import gzip
import hashlib
from collections import OrderedDict

KINDS = ("text/html", "text/css", "text/javascript", "application/javascript", "application/json", "image/svg+xml", "application/manifest+json")
_made: OrderedDict = OrderedDict()


def small(body: bytes, keep: bool) -> bytes:
    if not keep:
        return gzip.compress(body, 5)
    key = hashlib.blake2b(body, digest_size=16).digest()
    if key not in _made:
        _made[key] = gzip.compress(body, 8)
        while len(_made) > 150:
            _made.popitem(last=False)
    _made.move_to_end(key)
    return _made[key]


class Squeeze:
    """Account pages are left alone: they hold secrets, and a compressed size can give a secret away."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        asked = dict(scope.get("headers") or [])
        if scope["type"] != "http" or b"gzip" not in asked.get(b"accept-encoding", b"") or b"range" in asked or "account" in scope["path"]:
            return await self.app(scope, receive, send)
        held: list = []

        async def watch(message):
            if message["type"] == "http.response.start":
                head = {k.lower(): v for k, v in message["headers"]}
                kind = head.get(b"content-type", b"").decode().split(";")[0]
                if message["status"] == 200 and kind in KINDS and b"content-encoding" not in head:
                    held.append([message, []])
                    return None
                return await send(message)
            if not held:
                return await send(message)
            start, parts = held[0]
            parts.append(message.get("body", b""))
            if message.get("more_body"):
                return None
            body = b"".join(parts)
            headers = [(k, v) for k, v in start["headers"] if k.lower() not in (b"content-length", b"vary")]
            if len(body) > 900:
                body = small(body, keep=scope["method"] == "GET" and not scope["path"].startswith("/api/"))
                headers.append((b"content-encoding", b"gzip"))
            headers += [(b"vary", b"Accept-Encoding"), (b"content-length", str(len(body)).encode())]
            await send({**start, "headers": headers})
            await send({"type": "http.response.body", "body": body})
        await self.app(scope, receive, watch)
