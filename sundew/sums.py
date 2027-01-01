"""Adds up what a document says about money, dates and shares. Ordinary arithmetic, no AI.

Only slips that can be proved from the words on the page are reported: a figure that does not match its own words, an end
before its start, a length that does not fit its dates, and a total that is not its parts."""
import re
from datetime import date

from sundew.numbers import figures

_SMALL = {w: n for n, w in enumerate("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen "
                                     "seventeen eighteen nineteen".split())}
_TENS = {w: n * 10 for n, w in enumerate("twenty thirty forty fifty sixty seventy eighty ninety".split(), 2)}
_BIG = {"thousand": 1000, "million": 1_000_000}
_WORDS = rf"(?:{'|'.join([*_SMALL, *_TENS, 'hundred', *_BIG, 'and'])})"
_MONTHS = {m: n for n, names in enumerate((("january", "jan", "يناير"), ("february", "feb", "فبراير"), ("march", "mar", "مارس"), ("april", "apr", "أبريل", "ابريل"),
           ("may", "مايو"), ("june", "jun", "يونيو"), ("july", "jul", "يوليو"), ("august", "aug", "أغسطس", "اغسطس"), ("september", "sep", "sept", "سبتمبر"),
           ("october", "oct", "أكتوبر", "اكتوبر"), ("november", "nov", "نوفمبر"), ("december", "dec", "ديسمبر")), 1) for m in names}
_NAME = "|".join(sorted(_MONTHS, key=len, reverse=True))
_DAY = re.compile(rf"(?P<y1>20\d\d)-(?P<m1>\d\d?)-(?P<d1>\d\d?)|(?P<d2>\d\d?)[/.-](?P<m2>\d\d?)[/.-](?P<y2>20\d\d)|(?P<d3>\d\d?)(?:st|nd|rd|th)?\s+(?P<m3>{_NAME})\.?,?\s+(?P<y3>20\d\d)"
                  rf"|(?P<m4>{_NAME})\.?\s+(?P<d4>\d\d?)(?:st|nd|rd|th)?,?\s+(?P<y4>20\d\d)", re.IGNORECASE)
_LENGTH = re.compile(r"(\d{1,2}|" + "|".join([*_SMALL][1:13]) + r")\s*(?:\(\s*\d{1,2}\s*\)\s*)?(year|month)s?\b", re.IGNORECASE)
_LENGTH_AR = re.compile(r"(\d{1,2})\s*(?:شهر|أشهر|شهراً|سنة|سنوات)|(سنة واحدة|سنتان|سنتين|شهران|شهرين)")
_ENDS = re.compile(r"\b(?:to|until|till|ends?|ending|expir\w+|through)\b|(?:إلى|حتى|تنتهي|ينتهي|وتنتهي)", re.IGNORECASE)
_digits = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")


def spoken(text: str) -> int | None:
    """«eight thousand five hundred» as a number. Anything else is None."""
    words = [w for w in re.split(r"[\s-]+", text.lower().strip()) if w and w != "and"]
    if not words or any(w not in _SMALL and w not in _TENS and w != "hundred" and w not in _BIG for w in words):
        return None
    total = part = 0
    for w in words:
        if w in _BIG:
            total, part = total + max(part, 1) * _BIG[w], 0
        else:
            part = max(part, 1) * 100 if w == "hundred" else part + _SMALL.get(w, 0) + _TENS.get(w, 0)
    return total + part


def _days(text: str) -> list[tuple[int, date]]:
    out = []
    for m in _DAY.finditer(text):
        g = {k: v for k, v in m.groupdict().items() if v}
        y, mo, d = (next(v for k, v in g.items() if k[0] == letter) for letter in "ymd")
        try:
            out.append((m.start(), date(int(y), int(mo) if mo.isdigit() else _MONTHS[mo.lower()], int(d))))
        except ValueError:
            continue  # a date written month first, or a slip we cannot be sure about
    return out


def _months(text: str) -> int | None:
    if m := _LENGTH.search(text):
        n = int(m[1]) if m[1].isdigit() else spoken(m[1])
        return n * (12 if m[2].lower() == "year" else 1)
    if m := _LENGTH_AR.search(text):
        if m[2]:
            return {"سنة واحدة": 12, "سنتان": 24, "سنتين": 24, "شهران": 2, "شهرين": 2}[m[2]]
        return int(m[1]) * (12 if "سن" in m[0] else 1)
    return None


def slips(text: str, arabic: bool = False) -> list[dict]:
    """Each slip with the sentence it is in, ready to be shown next to the other findings."""
    found, say = [], lambda en, ar: ar if arabic else en
    for line in [s.strip() for s in re.split(r"(?<=[.!?؟؛])\s+|\n+", text) if s.strip()]:
        plain = line.translate(_digits)
        for m in re.finditer(rf"(\d[\d,]*)\s*(?:SAR|SR|riyals?|ريال\S*|days?|months?|years?|%)?\s*\(\s*([^()\d]{{3,80}})\)|((?:{_WORDS}[\s-]+)*{_WORDS})\s*\(\s*(\d[\d,]*)", plain, re.IGNORECASE):
            figure, words = int((m[1] or m[4]).replace(",", "")), m[2] or m[3]
            clean = re.sub(r"\b(?:only|saudi|riyals?|sar|days?|months?|years?|percent|per cent)\b", " ", words, flags=re.IGNORECASE)
            value = spoken(clean)
            if value is None and re.search(r"[\u0600-\u06ff]", words):
                values = {int(n) for n in figures(words) if n.isdigit()}
                value = values.pop() if len(values) == 1 else None
            if value is not None and value != figure:
                found.append((line, say("The figure and the words do not match", "الرقم لا يطابق كتابته"),
                              say(f"It says {figure:,} in figures and {value:,} in words. Ask which one is right before you sign.", f"مكتوب {figure:,} رقماً و{value:,} كتابةً. اسأل أيهما الصحيح قبل التوقيع.")))
        days = _days(plain)
        if len(days) == 2 and _ENDS.search(plain):
            (_, start), (_, end) = days
            length = _months(_DAY.sub(" ", plain))
            if end < start:
                found.append((line, say("It ends before it starts", "ينتهي قبل أن يبدأ"), say(f"The second date, {end:%d/%m/%Y}, is earlier than the first, {start:%d/%m/%Y}.", f"التاريخ الثاني {end:%d/%m/%Y} أسبق من الأول {start:%d/%m/%Y}.")))
            elif length:
                real = ((end - start).days + 1) / 30.4375
                if abs(real - length) > 1.05:
                    found.append((line, say("The length does not fit the dates", "المدة لا توافق التاريخين"), say(f"The dates are about {round(real)} months apart, but the text says {length}.", f"بين التاريخين نحو {round(real)} شهراً، والمكتوب {length}.")))
        shares = [float(x) for x in re.findall(r"(\d{1,3}(?:\.\d+)?)\s*(?:%|٪|percent\b|per cent\b|بالمئة|بالمائة|في المئة)", plain)]
        if len(shares) >= 2 and re.search(r"\b(?:split|shares?|divided|instal?ments?|owns?)\b|(?:توزع|تقسم|حصة|نسبة|دفعات|يملك)", plain, re.IGNORECASE) and sum(shares) != 100 and 80 <= sum(shares) <= 130:
            found.append((line, say("The shares do not add up to 100", "النسب لا تساوي 100"), say(f"Together they make {sum(shares):g}%.", f"مجموعها {sum(shares):g}%.")))
        if m := re.search(r"(\d[\d,]*)\s*(?:SAR|SR|riyals?|ريال\S*)?\s*(?:a|per|each|في ال|كل |ال)?\s*(?:month\w*|شهرياً|شهريا|شهر)\b.{0,60}?(?:total\w*|بإجمالي|إجمالي|بمجموع)\D{0,25}(\d[\d,]*)", plain, re.IGNORECASE):
            each, total, length = int(m[1].replace(",", "")), int(m[2].replace(",", "")), _months(plain.replace(m[0], " ") + " " + m[0][len(m[1]):])
            if length and each * length != total and re.search(r"\d", plain):
                found.append((line, say("The total is not the monthly amount times the months", "الإجمالي لا يساوي القسط في عدد الأشهر"), say(f"{each:,} for {length} months is {each * length:,}, but the text says {total:,}.", f"{each:,} في {length} شهراً يساوي {each * length:,}، والمكتوب {total:,}.")))
    return [{"kind": "care", "quote": q, "title": t, "why": w, "instead": "", "law_quote": "", "sure": "sum"} for q, t, w in found]


def diary(lines: list[str]) -> list[dict]:
    """Every date the document names, with the sentence it stands in, for the reader's calendar."""
    out = {}
    for line in lines:
        for _, day in _days(line.translate(_digits)):
            out.setdefault(day.isoformat(), line[:300])
    return [{"day": day, "say": say} for day, say in sorted(out.items())][:20]
