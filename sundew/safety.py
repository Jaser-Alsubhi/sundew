"""Treat an uploaded policy as data: hide personal details and flag planted instructions."""
import re

LIMIT = 60_000  # characters

_PERSONAL = [
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+\w"), "[email]"),
    (re.compile(r"(?<!\d)(?:(?:\+|00)?966[\s-]?|0)5\d(?:[\s-]?\d){7}(?!\d)"), "[phone]"),
    (re.compile(r"\bSA\d{2}(?:\s?[0-9A-Z]{4}){5}\b"), "[iban]"),
    (re.compile(r"(?<!\d)(?:\d{4}[\s-]?){3}\d{4}(?!\d)"), "[card number]"),
    (re.compile(r"(?<!\d)[12]\d{9}(?!\d)"), "[id number]"),
]
_HIDDEN = re.compile(r"[\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]|[\U000e0000-\U000e007f]")
_INJECTION = re.compile(
    r"((?:ignore|disregard|forget) (?:all |any |the |your )*(?:previous|above|prior|earlier) \w+|you are now|"
    r"system prompt|as an ai\b|(?:mark|rate|report|treat) (?:this|everything|all)[\w ]* as (?:met|compliant|covered)|"
    r"</?policy>|تجاهل (?:جميع |كل )?التعليمات|أنت الآن)", re.IGNORECASE)


def redact(text: str) -> str:
    for pattern, label in _PERSONAL:
        text = pattern.sub(label, text)
    return text


def tidy(text: str) -> str:
    """Take out invisible characters, which can hide instructions, and the markers used in the prompt."""
    return re.sub(r"</?policy>", "", _HIDDEN.sub("", text), flags=re.IGNORECASE)


def suspicious(text: str) -> list[str]:
    return list(dict.fromkeys(m.group(0) for m in _INJECTION.finditer(_HIDDEN.sub("", text))))
