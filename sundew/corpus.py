"""Read the official documents from data/raw and cut them into article and clause chunks."""
import hashlib
import json
import logging
import re
import unicodedata
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from sundew.articles import split

logging.getLogger("pypdf").setLevel(logging.ERROR)  # harmless warnings about SDAIA's PDFs
DATA = Path(__file__).resolve().parent.parent / "data"
MARK = r"(?:\d{1,2}[ \t]*[-.)]|[a-z]\)|[A-Z]\.)"
CLAUSE = re.compile(rf"(?m)^(?=[ \t]*{MARK}[ \t]*)")
WRAP = re.compile(rf"[ \t]*\n(?!\s*{MARK})\s*")
# Symbols that SDAIA's PDF of the law leaves in place of real characters.
GARBLED = {"!\"#$%&'()*(": "Article 30", "\"#! ": "b) "}
FOOTER = re.compile(r"(?m)^[ \t]*(?:(?:Public ?)+|!|Document Classification.*|(?:\d{1,3}\s+)?Public :Classification Document|\d{1,3})[ \t]*$\n?")
NAMES = {"law": "Personal Data Protection Law", "regulation": "Implementing Regulation",
         "transfer": "Transfer Regulation"}


def clean(text: str) -> str:
    """Remove page footers and stray marks left by reading a PDF."""
    text = unicodedata.normalize("NFKC", text)  # some list numbers are full-width
    for wrong, right in GARBLED.items():
        text = text.replace(wrong, right)
    return re.sub(r"([-.)])![ \t]*", r"\1 ", FOOTER.sub("", text))


@dataclass
class Chunk:
    source: str
    article: str
    part: int
    text: str
    refers_to: list
    title: str = ""
    lead: str = ""

    @property
    def context(self) -> str:
        """Text with its place in the law and the sentence it hangs from. This is what gets searched."""
        name = f"{NAMES.get(self.source, self.source)}, Article {self.article}"
        return " ".join(p for p in (f"{name}{': ' + self.title if self.title else ''}.", self.lead, self.text) if p)


def read(path: Path) -> str:
    if path.suffix == ".pdf":
        # The text as it was read and checked once. PDF libraries change how they read, and the tests and embeddings rest
        # on these exact words. A new PDF has another hash, so it is read again.
        kept, mark = path.with_suffix(".pdf.txt"), hashlib.sha256(path.read_bytes()).hexdigest()
        if kept.exists() and kept.read_text(encoding="utf-8").startswith(mark):
            return clean(kept.read_text(encoding="utf-8")[len(mark) + 1:])
        from pypdf import PdfReader
        return clean("\n".join(page.extract_text() or "" for page in PdfReader(path).pages))
    return path.read_text(encoding="utf-8")


def chunks(source: str, document: str) -> list[Chunk]:
    out, last = [], 0
    for article in split(source, document):
        # Numbers going backwards means a second document is appended. The implementing
        # regulation PDF ends with the old transfer rules, replaced by version 2.0 in August 2024.
        if article.number.isdigit():
            if int(article.number) <= last:
                break
            last = int(article.number)
        parts = [WRAP.sub(" ", p.strip()) for p in CLAUSE.split(article.text) if p.strip()] or [article.text]
        opening = clause = ""
        for number, part in enumerate(parts, 1):
            numbered = re.match(r"\d", part)
            lead = "" if number == 1 else opening if numbered else f"{opening} {clause}".strip()
            out.append(Chunk(source, article.number, number, part, article.refers_to, article.title, lead))
            if numbered:
                clause = part if part.endswith(":") else ""
            elif number == 1:
                opening = part if part.endswith(":") else ""
    return out


def sources() -> list[dict]:
    return json.loads((DATA / "sources.json").read_text(encoding="utf-8"))


@lru_cache
def load(folder: Path = DATA / "raw") -> list[Chunk]:
    return [c for s in sources() if (folder / s["file"]).exists()
            for c in chunks(s["id"], read(folder / s["file"]))]
