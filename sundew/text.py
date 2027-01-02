"""Normalise and tokenise English and Arabic."""
import json
import re
from functools import lru_cache
from pathlib import Path

GLOSSARY = Path(__file__).resolve().parent.parent / "data" / "glossary.json"
_MARKS = re.compile(r"[\u0610-\u061a\u064b-\u065f\u0670\u0640]")  # diacritics and tatweel
_LETTERS = str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ة": "ه"})
_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
_STOP = set("a an and any are as at be been but by can do does for from has have how i if in into is it its may "
            "me my of on or our shall so such than that the their them then there these they this to under upon "
            "was we what when where which who whom will with would you your must should need".split())
_ENDINGS = ("isation", "ization", "ation", "ition", "ments", "ment", "ions", "ion", "ings", "ing", "ures",
            "ure", "ers", "er", "ed", "es", "s", "ly")


def normalise(text: str) -> str:
    return _MARKS.sub("", text).translate(_LETTERS).translate(_DIGITS).casefold()


_SCRIPTS = (("Hindi", "\u0900-\u097f"), ("Bengali", "\u0980-\u09ff"), ("Tamil", "\u0b80-\u0bff"), ("Telugu", "\u0c00-\u0c7f"),
            ("Malayalam", "\u0d00-\u0d7f"), ("Sinhala", "\u0d80-\u0dff"), ("Amharic", "\u1200-\u137f"))
_FILIPINO = re.compile(r"\b(?:ako|ang|ng|mga|po|ko|kung|paano|ilang|hindi|sahod|trabaho|ba|pwede|puwede|bakit|saan)\b", re.IGNORECASE)


def tongue(text: str) -> str:
    """The language someone writes in, for the communities who work here. Anything else counts as Arabic or English."""
    for name, letters in _SCRIPTS:
        if len(re.findall(f"[{letters}]", text)) > 3:
            return name
    if re.search(r"[\u0679\u0688\u0691\u06ba\u06be\u06c1\u06d2]", text):
        return "Urdu"
    if re.search(r"[\u0600-\u06ff]", text):
        return "Arabic"
    return "Filipino" if len({w.lower() for w in _FILIPINO.findall(text)}) >= 2 else "English"


def tongue_rule(text: str) -> str:
    """How a prompt is told to answer in it. Plain digits, because the numbers are checked against the article."""
    name = tongue(text)
    return "English" if name == "English" else f"simple everyday {name}, with every number in the digits 0-9 and the name of the law also in Arabic. Apart from that name, write every word in {name}, in its own script, with no words borrowed from Arabic or another language"


def squash(text: str) -> str:
    """Words only, so a quote still matches after line breaks and punctuation change."""
    return " ".join(re.findall(r"\w+", normalise(text)))


def within(piece: str, text: str) -> bool:
    """Are these squashed words in this squashed text, as whole words? Arabic writes "and" and "so" onto the front of
    the next word, so a quote of two words or more may begin just after one."""
    joined = "[وف]?" if " " in piece and piece[0] >= "\u0600" else ""
    return bool(piece) and bool(re.search(rf"(?<!\S){joined}{re.escape(piece)}(?!\S)", text))


def stem(word: str) -> str:
    """A light English stemmer: enough for collect, collected and collection to meet."""
    if not word.isascii() or len(word) < 5:
        return word
    for ending in _ENDINGS:
        if word.endswith(ending) and len(word) - len(ending) >= 4:
            word = word[:-len(ending)]
            break
    if word[-1] == word[-2] and word[-1] not in "aeiouls":
        word = word[:-1]
    return word.rstrip("e") if len(word) > 4 else word


def tokens(text: str) -> list[str]:
    out = []
    for word in re.findall(r"\w+", normalise(text)):
        if word in _STOP:
            continue
        # Drop the Arabic definite article so "البيانات" matches "بيانات".
        out.append(word[2:] if word.startswith("ال") and len(word) > 4 else stem(word))
    return out


@lru_cache
def _glossary() -> dict:
    raw = json.loads(GLOSSARY.read_text(encoding="utf-8")) if GLOSSARY.exists() else {}
    out = {" ".join(map(_bare, tokens(term))): tokens(meaning) for term, meaning in raw.items()}
    return {**out, **{" ".join(tokens(term)): tokens(meaning) for term, meaning in raw.items()}}


def _bare(word: str) -> str:
    """Arabic joins "and", "by", "for" and "the" in front and "your", "our", "its" behind. Take them off."""
    if word.isascii() or len(word) < 5:
        return word
    word = re.sub(r"^(?:و|ف)?(?:بال|لل|كال|ب|ل|ال)?(?=\w{3})", "", word)
    return re.sub(r"(?<=\w{3})(?:كم|نا|ها|هم|ك|ي)$", "", word)


def expand(query: str) -> list[str]:
    """Query words plus the law's own words for them, across both languages."""
    words, known = tokens(query), _glossary()
    extra = []
    for form in (words, [_bare(w) for w in words]):
        for size in (1, 2, 3):
            for i in range(len(form) - size + 1):
                phrase = form[i:i + size]
                extra += known.get(" ".join(phrase), known.get(" ".join(map(_bare, phrase)), []))
    return words + list(dict.fromkeys(extra))
