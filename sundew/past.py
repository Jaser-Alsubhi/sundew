"""How a law read on any day. The library keeps each article's first wording and every amendment printed above it, and this turns them into dated versions."""
import re

from sundew.text import normalise, squash

DATE = re.compile(r"(?<!\d)(?:(1[34]\d\d)\s*/\s*(\d{1,2})\s*/\s*(\d{1,2})|(\d{1,2})\s*/\s*(\d{1,2})\s*/\s*(1[34]\d\d))(?!\d)")
BY = re.compile(r"(المرسوم الملكي|الأمر الملكي|الأمر السامي|قرار مجلس الوزراء|قرار مجلس الهيئة|قرار مجلس الإدارة|قرار وزير \w+)[^()\d]{0,12}\(?\s*((?:[مأا]\s*/\s*)?\d+(?:\s*/\s*[مأ])?)\s*\)?")
MARKS = re.compile(r"[\u064b-\u0652\u0640]")
GONE = re.compile(r"^(?:تم )?(?:الغاء|الغيت|حذفت|حذف|الغي)\s+(?:هذه |هذا )?(?:الماده|الباب|الفصل)(?! لتكون)")
NEW = re.compile(r"اضافه ماده|اضيفت (?:هذه )?الماده|اضافه هذه الماده|الماده مضافه")
PART = re.compile(r"الفقر|فقره|البند|عباره|كلمه|تعريف|اضافه|احلال|حذف|استبدال|جدول|المقطع|الجمله|صدر")
WORDING = re.compile(r"(?:النص|النحو|الصيغه|كما يل|كالات|كالتال|نصها)")


def _plain(text: str) -> str:
    return re.sub(r"\s+", " ", MARKS.sub("", normalise(text)).translate(str.maketrans("أإآةى", "اااهي"))).strip(" -•*.")


def _day(found) -> str:
    y, m, d = (found[1], found[2], found[3]) if found[1] else (found[6], found[5], found[4])
    return f"{int(y)}-{int(m):02}-{int(d):02}" if 1 <= int(m) <= 12 and 1 <= int(d) <= 30 else ""


def read(change: str, label: str = "") -> dict:
    """One printed amendment: when, by what, and what it did. kind is whole, gone, new, part or silent (amended, but the new words are not printed)."""
    clean = normalise(change)
    dates = list(DATE.finditer(clean))
    starts = re.search(r"(?:يعمل به(?:ا)?|يعمل بالتعديل|اعتبار[اً]* ?من)[^/]{0,25}?(?=\d)", MARKS.sub("", clean))
    decree = next((d for d in map(_day, dates) if d), "")
    live = next((_day(d) for d in DATE.finditer(MARKS.sub("", clean)) if starts and d.start() >= starts.start()), "") if starts else ""
    by = BY.search(change)
    out = {"from": live or decree, "decree": decree, "by": f"{by[1]} ({re.sub(r'\s', '', by[2])})" if by else "", "text": ""}
    head, _, body = change.partition(":")
    opening = _plain(head)
    first = re.sub(r"^صدر .*?(?=(?:و?عدلت|بتعديل) )", "", opening)
    if NEW.search(opening):  # «article 58 bis» is printed under article 58, which it leaves alone
        kind = "part" if "مكرر" in opening and "مكرر" not in label else "new"
    elif GONE.search(opening):
        kind = "gone"
    elif body.strip() and WORDING.search(opening) and not PART.search(re.sub(r"بموجب.*?(?:ه\b|$)", "", first)) and not re.match(r"(?:\S{1,2}\s?-\s?)?[\"“(]?\s?(?:اضافه|احلال|حذف|استبدال|تعديل|الفقر)", _plain(body)):
        kind = "whole"
    else:
        kind = "part" if body.strip() or PART.search(opening) else "silent"
    if kind in ("whole", "new"):
        text = re.sub(r"[\"”»]?\s*\.?\s*(?:وذلك|وأضيفت هذه المادة|واضيفت هذه المادة)\s+بموجب[^\"”»]*$", "", body.strip())
        text = re.sub(r"^[\s/]*[\"“«(]+\s*|\s*[\"”»]+\s*\.?\s*$", "", text).strip()
        text = text[:-1].rstrip() if change.rstrip(" .").endswith(")") and text.endswith(")") and text.count(")") > text.count("(") else text
        text = re.sub(r"^(?:ال)?مادة [^\n:]{2,60}:\s*\n", "", text)
        if len(text) < 12 or re.search(r"(?:\.{3,}|…)\s*$", text):  # the site printed only the part that moved
            kind, text = "part", ""
        out["text"] = text
    return {**out, "kind": kind}


def _issued(text: str) -> str:
    found = DATE.search(normalise(text))
    return _day(found) if found else ""


def versions(article: dict, issued: str) -> list[dict]:
    """The wordings of one article, oldest first. Each lasts until the next one starts."""
    pairs = [(read(c, article["label"]), c) for c in article["changes"]]
    if all(step["from"] for step, _ in pairs):
        pairs.sort(key=lambda pair: pair[0]["from"])
    first = {"from": issued, "by": "", "kind": "first", "text": article["text"], "notes": []}
    out = [] if pairs and pairs[0][0]["kind"] == "new" else [first]
    for step, printed in pairs:
        now = out[-1]["text"] if out else ""
        text = step["text"] if step["kind"] in ("whole", "new") else "" if step["kind"] == "gone" else now
        if step["kind"] == "new" and not text:
            text = article["text"]
        same = bool(out) and step["kind"] == "whole" and squash(text) == squash(now)
        out.append({"from": step["from"], "by": step["by"], "kind": "silent" if same else step["kind"], "text": text,
                    "notes": [printed.strip(" -\n")] if step["kind"] in ("part", "silent", "gone") or same else []})
    return out


def of(law: dict) -> dict:
    """Everything that ever changed in one law."""
    issued = _issued(law["issued"])
    changed = [{"n": n, "label": a["label"], "chapter": a["chapter"], "versions": versions(a, issued)} for n, a in enumerate(law["articles"], 1) if a["changes"]]
    return {"id": law["id"], "title": law["title"], "issued": issued, "total": len(law["articles"]), "articles": changed}


def shelf(laws: list[dict]) -> list[dict]:
    """Every law that was ever amended, by name."""
    found = [{"id": law["id"], "title": law["title"], "n": sum(len(a["changes"]) > 0 for a in law["articles"])} for law in laws if not law.get("url")]
    return sorted((x for x in found if x["n"]), key=lambda x: x["title"])
