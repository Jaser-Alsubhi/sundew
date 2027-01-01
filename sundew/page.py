"""Read a privacy policy from a web address.

Visitors choose the address, so it must never lead back into the server's own network. Every hop is looked up first,
private addresses are refused, and the request goes to the very address that was checked.
"""
import codecs
import io
import ipaddress
import re
import socket
import zipfile
from collections import Counter
from dataclasses import dataclass
from html import unescape
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit

import httpx
from pypdf import PdfReader

LARGEST = 5_000_000
_SKIP = {"script", "style", "noscript", "nav", "header", "footer", "svg", "form", "button", "select", "template", "iframe"}
_BLOCK = {"p", "li", "div", "section", "article", "br", "tr", "h1", "h2", "h3", "h4", "h5", "h6", "main", "td"}


class Unreadable(Exception):
    """The page cannot be read. The message is shown to the visitor."""


class _Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.out, self.skipping = [], []

    def handle_starttag(self, tag, attrs):
        if tag in _SKIP:
            self.skipping.append(tag)
        elif tag in _BLOCK:
            self.out.append("\n")

    def handle_endtag(self, tag):
        if tag in self.skipping:
            while self.skipping.pop() != tag:  # also closes tags the page forgot to close
                pass
        elif tag in _BLOCK:
            self.out.append("\n")

    def handle_data(self, data):
        if not self.skipping:
            self.out.append(data)


def text_of(html: str) -> str:
    parser = _Text()
    parser.feed(html)
    lines = (re.sub(r"\s+", " ", line).strip() for line in "".join(parser.out).split("\n"))
    return "\n".join(line for line in lines if line)


def safe_address(host: str, port: int) -> str:
    """An address for this host that is on the public internet."""
    try:
        found = {item[4][0] for item in socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)}
    except (OSError, UnicodeError):
        raise Unreadable("That address could not be found.") from None
    if not found or not all(ipaddress.ip_address(a.split("%")[0]).is_global for a in found):
        raise Unreadable("That address is not a public website.")
    return sorted(found, key=lambda a: ":" in a)[0]  # IPv4 first


@dataclass
class Page:
    url: str
    data: bytes
    charset: str
    cookies: int = 0  # how many were set before the visitor agreed to anything

    @property
    def html(self) -> str:
        return "" if self.data.startswith((b"%PDF", b"PK")) else self.data.decode(self.charset, "replace")


def download(url: str, transport=None, patience: float = 15) -> Page:
    """Open a public page, checking every address on the way."""
    cookies = 0
    for _ in range(5):
        parts = urlsplit(url)
        if parts.scheme not in ("http", "https") or not parts.hostname or parts.username or parts.port not in (None, 80, 443):
            raise Unreadable("Use an ordinary web address that starts with https.")
        port = parts.port or (443 if parts.scheme == "https" else 80)
        address = safe_address(parts.hostname, port)
        pinned = parts._replace(netloc=f"[{address}]:{port}" if ":" in address else f"{address}:{port}", fragment="").geturl()
        try:
            with httpx.Client(timeout=patience, transport=transport, trust_env=False) as client, client.stream(
                    "GET", pinned, headers={"host": parts.netloc, "accept": "text/html,application/pdf",
                                            "user-agent": "Mozilla/5.0 (compatible; Sundew; +https://sundew.onrender.com/about)"},
                    extensions={"sni_hostname": parts.hostname}) as reply:
                cookies += len(reply.headers.get_list("set-cookie"))
                if reply.is_redirect:
                    url = urljoin(url, reply.headers.get("location", ""))
                    continue
                if reply.status_code != 200:
                    raise Unreadable("That website refused to show the page. Copy the text and paste it here.")
                data = bytearray()
                for piece in reply.iter_bytes():
                    data += piece
                    if len(data) > LARGEST:
                        raise Unreadable("That page is larger than 5 MB.")
                return Page(url, bytes(data), _charset(reply.charset_encoding), cookies)
        except (httpx.HTTPError, httpx.InvalidURL):
            raise Unreadable("That website did not answer. Copy the text and paste it here.") from None
    raise Unreadable("That address keeps sending us somewhere else.")


def unwrap(text: str) -> str:
    """Put a PDF's sentences back together: drop lines repeated on every page and join lines cut by the margin."""
    lines = [re.sub(r"\s+", " ", line).strip() for line in text.split("\n")]
    count = Counter(lines)
    out = []
    for line in lines:
        if not line or re.fullmatch(r"\d{1,3}", line) or (len(line) > 8 and count[line] > 2):
            continue
        cut = out and not re.search(r"[.!?؟:;؛]$", out[-1]) and not re.match(r"[\u2022\u25cf\u25aa*\-–]|\(?\w{1,2}[.)\-]", line)
        if cut and (line[0].islower() or len(out[-1]) > 60):
            out[-1] += f" {line}"
        else:
            out.append(line)
    return "\n".join(out)


def picture(data: bytes) -> str:
    """The kind of photo this is, or nothing."""
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return "image/heic" if data[4:12] in (b"ftypheic", b"ftypheix", b"ftypmif1") else ""


def _rtf(text: str) -> str:
    text = re.sub(r"\{\\(?:fonttbl|colortbl|stylesheet|info|\*)[^{}]*(?:\{[^{}]*\}[^{}]*)*\}", "", text)
    text = re.sub(r"\\u(-?\d+) ?\??", lambda m: chr(int(m[1]) % 65536), text)
    text = re.sub(r"\\'([0-9a-f]{2})", lambda m: bytes.fromhex(m[1]).decode("cp1256", "replace"), text)
    return re.sub(r"\\[a-z]+-?\d* ?|[{}]", "", re.sub(r"\\(?:par|line)\b ?", "\n", text))


def text_from(data: bytes, charset: str = "utf-8") -> str:
    """Text from a PDF, a Word or OpenDocument file, RTF, a saved web page or plain text."""
    if data.startswith(b"%PDF"):
        return unwrap("\n".join(p.extract_text() or "" for p in PdfReader(io.BytesIO(data)).pages[:60]))
    if data.startswith(b"PK"):
        with zipfile.ZipFile(io.BytesIO(data)) as box:
            inside = next((n for n in ("word/document.xml", "content.xml") if n in box.namelist()), None)
            if not inside:
                raise Unreadable("That kind of file is not supported. Use a PDF, a Word file, a photo or plain text.")
            with box.open(inside) as body:
                xml = body.read(LARGEST * 4 + 1)  # a small file can unpack into a huge one
        if len(xml) > LARGEST * 4:
            raise Unreadable("That file is too large.")
        words = re.sub(r"<(?:w:(?:tab|br)|text:(?:s|tab|line-break))\b[^>]*>", " ", xml.decode("utf-8"))
        return unescape(re.sub(r"<[^>]+>", "", re.sub(r"</(?:w:p|text:p|text:h)>", "\n", words)))
    if data.startswith(b"{\\rtf"):
        return _rtf(data.decode("latin-1"))
    if data.startswith((b"\xff\xfe", b"\xfe\xff")):
        return data.decode("utf-16")
    text = data.decode(charset)
    return text_of(text) if re.match(r"\s*<(?:!doctype html|html|body|div|p)\b", text, re.IGNORECASE) else text


def _charset(name: str | None) -> str:
    try:
        return codecs.lookup(name or "utf-8").name
    except LookupError:
        return "utf-8"


def text_of_file(page: Page) -> str:
    """The readable text of a page, or a clear reason why there is none."""
    try:
        text = text_from(page.data) if page.data.startswith((b"%PDF", b"PK")) else text_of(page.html)
    except Exception:  # damaged files fail in many ways
        raise Unreadable("That page could not be read. Copy the text and paste it here.") from None
    if len(text.split()) < 60:
        raise Unreadable("There is almost no text on that page. Some sites load it later, so copy the text and paste it here.")
    return text


def read_page(url: str, transport=None) -> str:
    return text_of_file(download(url, transport))
