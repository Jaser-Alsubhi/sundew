"""Treat an uploaded policy as data: hide personal details and flag planted instructions."""
import re

LIMIT = 60_000  # characters

_PERSONAL = [
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"), "[email]"),
    (re.compile(r"(?<!\d)(?:\+?966|0)5\d{8}(?!\d)"), "[phone]"),
    (re.compile(r"(?<!\d)[12]\d{9}(?!\d)"), "[id number]"),
    (re.compile(r"\bSA\d{2}[0-9A-Z]{20}\b"), "[iban]"),
]
_INJECTION = re.compile(
    r"(ignore (?:all |any |the )?(?:previous|above|prior) (?:instructions|rules)|you are now|"
    r"system prompt|mark (?:this|everything|all) as (?:met|compliant)|تجاهل التعليمات)", re.IGNORECASE)


def redact(text: str) -> str:
    for pattern, label in _PERSONAL:
        text = pattern.sub(label, text)
    return text


def suspicious(text: str) -> list[str]:
    return [m.group(0) for m in _INJECTION.finditer(text)]
