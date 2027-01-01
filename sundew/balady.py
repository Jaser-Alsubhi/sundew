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

from sundew.corpus import DATA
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


# What one fine is counted on, as the guide prints it. The first that matches is used.
UNITS = (("dearer", r"الفرق بين السعر المحدد"), ("undeclared", r"الرسم غير المفصح"), ("shortfall", r"الفرق بين المبلغ المحتسب"), ("unpaid", r"الرسم غير المسدد"),
         ("area", r"للمتر المربع"), ("sign_extra", r"لكل متر مربع إضافي"), ("sign_area", r"لكل متر مربع"), ("length", r"للمتر الطولي"), ("worker", r"كل عامل"),
         ("tower", r"لكل برج"), ("device", r"لكل جهاز"), ("product", r"لكل (?:منتج|خلط|لخط|صنف)"), ("certificate", r"لكل شهادة"), ("camera", r"لكل كاميرا"), ("section", r"لكل قسم"),
         ("sign", r"لكل لوحة"), ("sticker", r"لكل ملصق"), ("vehicle", r"لكل مركبة|للمركبة"), ("container", r"لكل حاوية|للحاوية"), ("cover", r"للغطاء"), ("parking", r"للموقف الواحد"),
         ("generator", r"لكل مولد"), ("service", r"لكل خدمة"), ("unit", r"للعربة"), ("site", r"لكل موقع|للموقع"), ("permit", r"للتصريح|للرخصة"), ("station", r"للمحطة"),
         ("building", r"للمبنى"), ("home", r"للمسكن"), ("facility", r"لكل (?:سوق|مرفق)|للمجمع|للمصنع|للنشاط"), ("cafe", r"للمقهى"), ("vendor", r"للبائع"), ("person", r"للمخالف(?!ة)"),
         ("shop", r"للمحل"), ("business", r"للمنشأة"), ("each", r"للمخالفة"))
SHARE = {"undeclared": "5%", "unpaid": "5%", "shortfall": "50%"}
# Letters the file itself has wrong.
TYPOS = (("لجدي", "جلدي"), ("للإطفال", "للأطفال"), ("للإسواق", "للأسواق"), ("للإمانة", "للأمانة"), ("RQ", "QR"), ("الآلية للسقوط", "الآيلة للسقوط"), ("المصروفة", "المرصوفة"), ("الس يور", "السيور"),
         ("تر كيب", "تركيب"), ("ووالمنسوجات", "والمنسوجات"), ("صب ات", "صبات"), ("لم ت حدد", "لم تحدد"), ("ن ص عليه", "نص عليه"), ("خ ص ص", "خصص"), ("ر خ ص", "رخص"), ("يوم ا ", "يوماً "),
         ("كسري", "كرسي"), ("دقيق عمان", "الدقيق المدعوم"), ("دقيق معان", "الدقيق المدعوم"), ("بمساحة لا تقل عن م2 ", "بالمساحة المطلوبة "))


def steps_in(text: str) -> list[int] | None:
    """The five amounts on a page. They are a top figure, then 80, 60, 40 and 20 per cent of it, or one figure five times.
    The file often prints them with no space between, so they are looked for inside each run of digits too."""
    runs = re.findall(r"\d+", text)
    numbers = Counter(runs)
    tops = {int(r[:k]) for r in runs for k in range(2, 8) if len(r) >= k and r[0] != "0"}
    for top in sorted((t for t in tops if 50 <= t <= 1_000_000 and t % 5 == 0), reverse=True):
        steps = [str(top // 5 * k) for k in (5, 4, 3, 2, 1)]
        if any(r == "".join(steps) or r == "".join(steps[1:]) and steps[0] in numbers for r in runs) or sum(s in numbers for s in steps) >= 4:
            return [int(s) for s in steps]
    same = [int(x) for x, k in numbers.items() if k >= 5 and int(x) >= 50]
    return [max(same)] * 5 if same else None


def fines(raw: list[dict], speller: Speller) -> dict:
    """The guide to municipal fines as a table. Five amounts, one for each class of city, the largest cities first."""
    book = next(b for b in raw if b["title"] in SHIFTED)
    pages = [re.sub(r"[^\S\n]+", " ", "".join(c if c == "\n" or unicodedata.category(c)[0] != "C" else " " for c in speller.text(unshift(p).replace("\x11", "¶")))) for p in book["text"].split("\f")]
    often = Counter(line.strip() for p in pages for line in set(p.split("\n")))
    rows, group = [], ""
    for n, page in enumerate(pages[1:], 2):
        lines, raw_text = [x.strip() for x in page.split("\n") if x.strip()], page.replace(",", "")
        amounts = steps_in(raw_text)
        group = next((x for x in reversed(lines) if x.startswith("مخالفات ") and len(x) < 80), group)
        # A small mark follows the number of every violation, and only there. What is left of the page says how it is counted.
        title, rest, inside = [], [], False
        for x in lines:
            head = re.match(r"\d{1,2} ?¶ ?", x)
            if head and title:
                break
            inside = bool(head) or inside and not (x.startswith("مخالفات ") and len(x) < 80 or re.fullmatch(r"[\d,. ]*", x) or often[x] >= 25 or x.startswith(("لكل ", "للمتر")))
            (title if inside else rest).append(x[head.end():] if head else x)
        text = re.sub(r" ?/ *أو ", "، أو ", re.sub(r" ?/ ?و(?=\S)", " و", " ".join(title).replace("¶", " "))).strip()
        text = re.sub(r"(?<=[\u0621-\u064a]) ا(?= |$)", "اً", re.sub(r" +", " ", text))
        text = re.sub(r" (\d{1,2}) ?(?=عدم وجود عقد).*", "", re.sub(r"[´\u0301](ممنوع دخول الرجال)\S*", r"«\1»", text))
        for wrong, right in TYPOS:
            text = text.replace(wrong, right)
        words = " ".join(" ".join(rest).split())
        unit = next((name for name, sign in UNITS if re.search(sign, words)), "")
        if unit in ("sign_area", "sign_extra"):
            amounts = [int(x) for x in re.search(r"1600 1400 1200 1000 1000", raw_text)[0].split()]
        if unit in SHARE or unit == "dearer":
            amounts = None
        limit = re.search(r"يتجاوز (\d+|خمسين) ضعف", words)
        rows.append({"page": n, "group": re.sub(r" ?/ ?", " و", group).replace("وو", "و").removeprefix("مخالفات ").strip(), "text": text, "amounts": amounts,
                     "unit": unit, "times": limit and (50 if limit[1] == "خمسين" else int(limit[1])), "share": SHARE.get(unit, "")})
    english = (DATA / "fines.en.txt").read_text(encoding="utf-8").splitlines()  # one line for each page, translated by hand
    if len(english) != len(rows):
        raise ValueError(f"{len(rows)} fines but {len(english)} lines of English")
    for row, line in zip(rows, english):
        row["en"] = line
    return {"url": book["href"], "rows": rows}
