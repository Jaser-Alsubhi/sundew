"""Puts letters back in order in text read from some Arabic PDFs.

Those PDFs store joined letters as one shape and give its letters back to front: «المطاعم» is read as «املطاعم» and «في» as «يف».
Nothing is guessed. A word is changed only when swapping neighbouring letters gives a word that clean Saudi laws really use,
and use far more often than the word as it was read.
"""
import math
import re
import unicodedata
from collections import Counter
from functools import lru_cache

WORD = re.compile(r"[\u0621-\u064a]+")
MARKS = re.compile(r"[\u064b-\u065f\u0670\u0640]")
HEADS = ("وال", "بال", "فال", "كال", "ولل", "ال", "لل", "و", "ب", "ل", "ف", "ك")


SECOND = set("محجخيىرزن")  # the letter that closes a joined pair in these fonts
SMALL = {"أن", "في", "من", "عن", "لا", "ما", "أو", "ذات", "على", "إلى"}


def joined(first: str, second: str) -> bool:
    """Whether a font joins these two into one shape, so that they can come out back to front."""
    return second in SECOND and first not in "اأإآدذرزوةىء" or second in "اأإآ" and first in "لم"


def orders(word: str) -> set[str]:
    """Every way to swap letters that stand next to each other, each letter moving at most once."""
    out = {""}
    made = [{""}, {word[:1]}]
    for n in range(2, len(word) + 1):
        made.append({w + word[n - 1] for w in made[n - 1]} | ({w + word[n - 1] + word[n - 2] for w in made[n - 2]} if joined(word[n - 1], word[n - 2]) else set()))
    return made[len(word)] if word else out


class Speller:
    def __init__(self, clean: str):
        self.seen = Counter(WORD.findall(MARKS.sub("", clean)))

    def _weight(self, word: str) -> float:
        """How common a word is, also when it only appears with another prefix."""
        best = float(self.seen[word])
        for head in HEADS:
            if word.startswith(head) and len(word) - len(head) > 2:
                stem = word[len(head):]
                best = max(best, .5 * self.seen[stem], .5 * self.seen["ال" + stem])
        return best

    @lru_cache(maxsize=200_000)
    def word(self, word: str) -> str:
        best = self._simple(word)
        if best != word or self._weight(word) or not 2 <= len(word) <= 40:
            return best
        return self._glued(word) or re.sub(r"^([وفبك]?)امل", r"\1الم", re.sub(r"ا([أإآا])ل", r"ال\1", word))

    @lru_cache(maxsize=400_000)
    def _simple(self, word: str) -> str:
        if not 2 <= len(word) <= 15:
            return word
        best = max(orders(word), key=lambda w: (self._weight(w), w == word))
        return best if self._weight(best) > 12 * self._weight(word) + 1 else word

    def _glued(self, word: str) -> str:
        """Words that lost the spaces between them, when every part is a common word. Fewer parts are better."""
        best = {0: (0, 0, [])}
        for end in range(2, len(word) + 1):
            for start in range(max(0, end - 15), end - 1):
                if start not in best:
                    continue
                part, raw = self._simple(word[start:end]), best[start]
                if (len(part) > 2 or part in SMALL) and self.seen[part] > 40:
                    now = (raw[0] + 1, raw[1] - math.log(self.seen[part]), [*raw[2], part])
                    if end not in best or now[:2] < best[end][:2]:
                        best[end] = now
        found = best.get(len(word))
        return " ".join(found[2]) if found and len(found[2]) > 1 else ""

    def knows(self, word: str) -> bool:
        return self._weight(word) > 0

    def broken(self, text: str) -> float:
        """The share of words that have to change. A page that reads well stays near nothing."""
        found = WORD.findall(MARKS.sub("", text))
        return sum(self.word(w) != w for w in found) / max(len(found), 1)

    def text(self, text: str) -> str:
        text = MARKS.sub("", unicodedata.normalize("NFKC", text))
        return WORD.sub(lambda m: self.word(m[0]), text) if self.broken(text) > .03 else text


SHIFT = 0xFE80 - 0x106  # one font numbers its Arabic shapes in the usual order, but starts at a Latin letter
PAIRS = {"ǘ": "لا", "Ǚ": "لا", "ǜ": "لأ", "Ǜ": "لأ", "Ǟ": "لإ", "ǝ": "لإ", "ǚ": "لآ", "ȕ": "/", "Ƹ": "",
         "ų": "ه", "Ŵ": "و", "ŵ": "و", "Ŷ": "ى", "ŷ": "ى", "Ÿ": "ى", "Ź": "ى", "ź": "ي", "Ż": "ي", "ż": "ي", "Ž": "ي", "ž": "ي"}  # the last shapes do not keep the step


def unshift(text: str) -> str:
    """Text from that font: every letter moved by the same step, and every line written from left to right."""
    out = []
    for line in text.replace("\x03", " ").split("\n"):
        made = [PAIRS[c][::-1] if c in PAIRS else unicodedata.normalize("NFKC", chr(ord(c) + SHIFT)) if 0x106 <= ord(c) <= 0x17F else c for c in line]
        out.append(re.sub(r"\d[\d,.]*", lambda m: m[0][::-1], "".join(made)[::-1]))
    return re.sub("[\u0180-\u024f]", "", "\n".join(out))  # signs over letters, which this font draws separately
