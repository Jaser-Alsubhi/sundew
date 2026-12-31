"""Normalise and tokenise English and Arabic."""
import re

_MARKS = re.compile(r"[\u0610-\u061a\u064b-\u065f\u0670\u0640]")  # diacritics and tatweel
_LETTERS = str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ة": "ه"})


def normalise(text: str) -> str:
    return _MARKS.sub("", text).translate(_LETTERS).casefold()


def tokens(text: str) -> list[str]:
    words = re.findall(r"\w+", normalise(text))
    # Drop the Arabic definite article so "البيانات" matches "بيانات".
    return [w[2:] if w.startswith("ال") and len(w) > 4 else w for w in words]
