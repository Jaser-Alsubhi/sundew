"""Read the official documents from data/raw and cut them into article and clause chunks."""
import json
import logging
import re
import unicodedata
from dataclasses import dataclass
from pathlib import Path

from loophole.articles import split

logging.getLogger("pypdf").setLevel(logging.ERROR)  # harmless warnings about SDAIA's PDFs
DATA = Path(__file__).resolve().parent.parent / "data"
CLAUSE = re.compile(r"(?m)^(?=[ \t]*(?:\d{1,2}[ \t]*[-.)]|[a-z]\)|[A-Z]\.)[ \t]*)")
# In SDAIA's PDF of the law, the heading of article 30 comes out as these symbols.
GARBLED = {"!\"#$%&'()*(": "Article 30"}
FOOTER = re.compile(r"(?m)^[ \t]*(?:(?:Public ?)+|!|Document Classification.*|\d{1,3})[ \t]*$\n?")


def clean(text: str) -> str:
    """Remove page footers and stray marks left by reading a PDF."""
    text = unicodedata.normalize("NFKC", text)  # some list numbers are full-width
    for wrong, right in GARBLED.items():
        text = text.replace(wrong, right)
    return re.sub(r"([-.])![ \t]*", r"\1 ", FOOTER.sub("", text))


@dataclass
class Chunk:
    source: str
    article: str
    part: int
    text: str
    refers_to: list

    @property
    def context(self) -> str:
        """Text with its place in the law added, which is what gets searched."""
        return f"{self.source}, article {self.article}. {self.text}"


def read(path: Path) -> str:
    if path.suffix == ".pdf":
        from pypdf import PdfReader
        return clean("\n".join(page.extract_text() or "" for page in PdfReader(path).pages))
    return path.read_text(encoding="utf-8")


def chunks(source: str, document: str) -> list[Chunk]:
    out = []
    last = 0
    for article in split(source, document):
        # Numbers going backwards means a second document is appended. The implementing
        # regulation PDF ends with the old transfer rules, replaced by version 2.0 in August 2024.
        if article.number.isdigit():
            if int(article.number) <= last:
                break
            last = int(article.number)
        parts = [p.strip() for p in CLAUSE.split(article.text) if p.strip()]
        for number, part in enumerate(parts or [article.text], 1):
            out.append(Chunk(source, article.number, number, part, article.refers_to))
    return out


def load(folder: Path = DATA / "raw") -> list[Chunk]:
    listed = json.loads((DATA / "sources.json").read_text(encoding="utf-8"))
    return [c for s in listed if (folder / s["file"]).exists()
            for c in chunks(s["id"], read(folder / s["file"]))]
