"""The city and shop rules published on Balady, read from their PDFs, repaired, and put in the same shape as the laws.

A rulebook has no articles that hold across all of them, so each page is one entry. That also gives every answer a place a
reader can open: the same page of the official file. Engineering manuals, scans and anything that stayed hard to read are left out.
"""
import gzip
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path

from sundew.repair import WORD, Speller, unshift

SHIFTED = {"الدليل التفصيلي للمخالفات البلدية وحالاتها وفق اللائحة الجديدة"}
GUIDES = ("دليل اللوحات التجارية", "الدليل التنظيمي للوحات", "إجراءات سحب وحجز المركبات", "معايير الوصول الشامل", "شهادة امتثال المباني",
          "دليل المستهلك", "تأهيل المكاتب", "الدليل التفصيلي للمخالفات البلدية")
# Replaced since: the expropriation law in 2025. The others are in the library already, from the Bureau of Experts.
ELSEWHERE = ("نظام نزع ملكية", "نظام تصنيف المقاولين", "لائحة الجزاءات عن", "قواعد تنظيم لوحات الدعاية")
UNREAD = .27  # the share of unknown words above which a file is not trusted


def wanted(title: str, kind: str) -> bool:
    return not title.startswith(ELSEWHERE) and (kind != "الأدلة" or any(g in title for g in GUIDES))


def build(raw: list[dict], speller: Speller) -> list[dict]:
    out = []
    for number, book in enumerate(raw):
        title = re.sub(r"\s+", " ", book["title"]).strip()
        if not book["text"] or not wanted(title, book["kind"]):
            continue
        pages = [speller.text(unshift(p) if title in SHIFTED else p) for p in book["text"].split("\f")]
        pages = [re.sub(r"[^\S\n]+", " ", "".join(c if c == "\n" or unicodedata.category(c)[0] != "C" else " " for c in p)) for p in pages]
        seen = WORD.findall(" ".join(pages))
        if len(seen) < 120 or sum(not speller.knows(w) for w in seen) / len(seen) > UNREAD:
            continue
        often = Counter(line.strip() for p in pages for line in set(p.split("\n")))  # running heads and page furniture
        entries = []
        for n, page in enumerate(pages, 1):
            lines = [x.strip() for x in page.split("\n") if x.strip() and (often[x.strip()] < max(6, len(pages) * .25) or title in SHIFTED and len(x) > 60)]
            text = "\n".join(lines)
            listing = sum(bool(re.match(r"\.?\d+(\.\d+)+", x)) for x in lines)  # a table of contents
            if len(text) < 90 or "المحتويات" in text[:200] or listing > 8 and listing > len(lines) * .4:
                continue
            entries.append({"label": f"صفحة {n}", "chapter": "", "text": text, "changes": []})
        if entries:
            out.append({"id": f"b{number}", "title": title, "issued": "", "url": book["href"], "articles": entries})
    return out


def read(path: Path) -> list[dict]:
    return json.loads(gzip.decompress(path.read_bytes()))["files"]


def fines(raw: list[dict], speller: Speller) -> dict:
    """The guide to municipal fines as a table. Five amounts, one for each class of city, the largest cities first."""
    book = next(b for b in raw if b["title"] in SHIFTED)
    pages = [re.sub(r"[^\S\n]+", " ", "".join(c if c == "\n" or unicodedata.category(c)[0] != "C" else " " for c in speller.text(unshift(p)))) for p in book["text"].split("\f")]
    often = Counter(line.strip() for p in pages for line in set(p.split("\n")))
    rows, group = [], ""
    for n, page in enumerate(pages[1:], 2):
        lines, raw_text = [x.strip() for x in page.split("\n") if x.strip()], page.replace(",", "")
        numbers, amounts = Counter(re.findall(r"\d+", raw_text)), None
        for top in sorted({int(x) for x in numbers if 50 <= int(x) <= 1_000_000 and int(x) % 5 == 0}, reverse=True):
            steps = [str(top // 5 * k) for k in (5, 4, 3, 2, 1)]
            if "".join(steps[1:]) in raw_text or "".join(steps) in raw_text or sum(s in numbers for s in steps) >= 4:
                amounts = [int(s) for s in steps]
                break
        if not amounts:
            same = [int(x) for x, k in numbers.items() if k >= 5 and int(x) >= 50]
            amounts = [max(same)] * 5 if same else None
        group = next((x for x in reversed(lines) if x.startswith("مخالفات ") and len(x) < 80), group)
        start = next((k for k, x in enumerate(lines) if re.match(r"\d{1,2} ?[\u0621-\u064a]{2}", x) and often[x] < 25), None)
        body = []
        for x in lines[start:] if start is not None else []:
            if x.startswith("مخالفات ") and len(x) < 80 or re.fullmatch(r"[\d,. ]*", x) or body and often[x] >= 25:
                break
            body.append(x)
        text = re.sub(r" ?/ ?أو ", "، أو ", re.sub(r" ?/ ?و(?=\S)", " و", re.sub(r"^\d{1,2} ?", "", " ".join(body)))).strip()
        if len(text) > 11:
            unit = next((u for u in ("كل عامل", "للمبنى") if u in page), "للمنشأة" if "للمنشأة" in page else "للمحل" if "للمحل" in page else "")
            rows.append({"page": n, "group": re.sub(r" ?/ ?", " و", group).replace("وو", "و").removeprefix("مخالفات ").strip(), "text": text, "amounts": amounts, "per": unit})
    return {"url": book["href"], "rows": rows}
