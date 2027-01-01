"""Give a Word file back with changes marked, the way a lawyer would: the old words struck out, the new ones beside them."""
import io
import re
import zipfile
from datetime import datetime, timezone
from xml.sax.saxutils import escape

from sundew.page import LARGEST, Unreadable
from sundew.text import squash

PARAGRAPH = re.compile(r"<w:p[ >].*?</w:p>", re.DOTALL)
TEXT = re.compile(r"<w:t(?: [^>]*)?>(.*?)</w:t>", re.DOTALL)


def _unescape(text: str) -> str:
    return text.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", '"').replace("&apos;", "'").replace("&amp;", "&")


def mark(data: bytes, changes: list[tuple[str, str]]) -> tuple[bytes, int]:
    """Replace sentences as tracked changes. Returns the file and how many sentences were found in it."""
    try:
        box = zipfile.ZipFile(io.BytesIO(data))
        if sum(item.file_size for item in box.infolist()) > LARGEST * 20:  # a small file can unpack into a huge one
            raise Unreadable("That file is too large.")
        with box.open("word/document.xml") as body:
            xml = body.read(LARGEST * 4 + 1)
    except (zipfile.BadZipFile, KeyError):
        raise Unreadable("Only a Word file (.docx) can be given back with the changes marked.") from None
    if len(xml) > LARGEST * 4:
        raise Unreadable("That file is too large.")
    xml, waiting, number = xml.decode("utf-8"), list(changes), [9000]
    who = f'w:author="Sundew" w:date="{datetime.now(timezone.utc):%Y-%m-%dT%H:%M:%SZ}"'

    def paragraph(found: re.Match) -> str:
        block = found[0]
        text = "".join(_unescape(t) for t in TEXT.findall(block))
        here = [(old, new) for old, new in waiting if squash(old) and squash(old) in squash(text) and old.strip() in text]
        if not here or "<w:drawing" in block or "<w:fldChar" in block:
            return block
        # The paragraph keeps its own settings and the look of its first run.
        opening = re.match(r"<w:p(?: [^>]*)?>(?:\s*<w:pPr>.*?</w:pPr>)?", block, re.DOTALL)[0]
        look = re.search(r"<w:rPr>.*?</w:rPr>", block[len(opening):], re.DOTALL)
        look = look[0] if look else ""

        def run(words: str, tag: str = "w:t") -> str:
            return f'<w:r>{look}<{tag} xml:space="preserve">{escape(words)}</{tag}></w:r>' if words else ""
        out, rest = opening, text
        for old, new in sorted(here, key=lambda c: text.index(c[0].strip())):
            before, cut, after = rest.partition(old.strip())
            if not cut:
                continue
            number[0] += 2
            out += run(before) + f'<w:del w:id="{number[0]}" {who}>{run(cut, "w:delText")}</w:del><w:ins w:id="{number[0] + 1}" {who}>{run(new)}</w:ins>'
            rest = after
            waiting.remove((old, new))
        return out + run(rest) + "</w:p>"
    xml = PARAGRAPH.sub(paragraph, xml)
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as made:
        for item in box.infolist():
            made.writestr(item, xml.encode("utf-8") if item.filename == "word/document.xml" else box.read(item.filename))
    return out.getvalue(), len(changes) - len(waiting)
