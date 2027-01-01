"""Read numbers written in words. Saudi laws say «خمسة عشر يوماً», and an answer says 15."""
import re

from sundew.text import normalise

_ONES = {"واحد": 1, "واحده": 1, "اثنان": 2, "اثنين": 2, "اثنتان": 2, "اثنتين": 2, "ثلاث": 3, "ثلاثه": 3, "اربع": 4, "اربعه": 4,
         "خمس": 5, "خمسه": 5, "ست": 6, "سته": 6, "سبع": 7, "سبعه": 7, "ثمان": 8, "ثماني": 8, "ثمانيه": 8, "تسع": 9, "تسعه": 9,
         "عشر": 10, "عشره": 10, "احد": 1, "احدي": 1, "اثنا": 2, "اثني": 2, "اثنتا": 2, "اثنتي": 2,
         "عشرون": 20, "عشرين": 20, "ثلاثون": 30, "ثلاثين": 30, "اربعون": 40, "اربعين": 40, "خمسون": 50, "خمسين": 50,
         "ستون": 60, "ستين": 60, "سبعون": 70, "سبعين": 70, "ثمانون": 80, "ثمانين": 80, "تسعون": 90, "تسعين": 90,
         "مائه": 100, "مئه": 100, "مائتان": 200, "مائتين": 200, "مئتان": 200, "مئتين": 200, "مئتي": 200, "مائتي": 200}
_ONES.update({f"{u}{h}": n * 100 for u, n in (("ثلاث", 3), ("اربع", 4), ("خمس", 5), ("ست", 6), ("سبع", 7), ("ثمان", 8), ("ثماني", 8), ("تسع", 9))
              for h in ("مائه", "مئه")})
_TIMES = {"الف": 1000, "الاف": 1000, "مليون": 10 ** 6, "ملايين": 10 ** 6, "مليار": 10 ** 9, "مليارات": 10 ** 9}
_PAIRS = {"الفان": 2000, "الفين": 2000, "مليونان": 2 * 10 ** 6, "مليوني": 2 * 10 ** 6, "مليونين": 2 * 10 ** 6, "يومان": 2, "يومين": 2, "شهران": 2, "شهرين": 2,
          "سنتان": 2, "سنتين": 2, "عامان": 2, "عامين": 2, "ساعتان": 2, "ساعتين": 2, "اسبوعان": 2, "اسبوعين": 2, "نصف": 50, "ربع": 25}
_ENGLISH = {w: n for n, w in enumerate("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen "
                                       "seventeen eighteen nineteen".split())}
_ENGLISH.update(zip("twenty thirty forty fifty sixty seventy eighty ninety".split(), range(20, 100, 10)))
_ENGLISH_TIMES = {"hundred": 100, "thousand": 1000, "million": 10 ** 6, "billion": 10 ** 9}


def _words(text: str) -> list[str]:
    return re.findall(r"[\u0600-\u06ff]+|[a-z]+|\d[\d,.]*|[^\w\s]", normalise(text))


def _read(word: str):
    """(value, is a multiplier) or None. Arabic glues "and" and "the" to the front of a number."""
    for form in (word, re.sub(r"^(?:وال|بال|ال|و|ب|ل|ف)(?=\w{2})", "", word)):
        if form in _ONES:
            return _ONES[form], False
        if form in _ENGLISH:
            return _ENGLISH[form], False
        if form in _TIMES or form in _ENGLISH_TIMES:
            return _TIMES.get(form) or _ENGLISH_TIMES[form], True
        if form in _PAIRS:
            return _PAIRS[form], False
    return None


def figures(text: str) -> set[str]:
    """Every number in a text as plain digits, whether it was written in digits or in words."""
    out = set()
    for raw in re.findall(r"\d[\d,]*(?:\.\d+)?", normalise(text).replace("٬", ",").replace("٫", ".")):
        out.add(raw.replace(",", "").rstrip("."))
    total = part = 0
    active = False

    def close():
        nonlocal total, part, active
        if active:
            out.add(str(total + part))
        total = part = 0
        active = False
    for word in _words(text):
        found = _read(word)
        if found is None:
            if word not in ("و", "and", "-"):
                close()
            continue
        value, times = found
        if times:
            if value == 100:  # English: "three hundred"
                part = (part or 1) * 100
            else:
                total += (part or 1) * value
                part = 0
        else:
            if active and part and value >= part and not (part < 10 and value in range(10, 100)):
                close()  # two numbers side by side, such as "three, five"
            part += value
        active = True
    close()
    return out
