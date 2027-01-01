"""What the draft amendments of October 2026 would change for a policy. They are not law, so they are kept apart."""
import json
import re

from sundew.corpus import DATA
from sundew.text import normalise

_ABROAD = re.compile(
    r"(?:servers?|stored?|host(?:ed|ing)?|transfer(?:red)?|processed|cloud)[^.\n]{0,60}"
    r"(?:abroad|overseas|europe|european union|united states|\busa?\b|germany|ireland|singapore|india|bahrain|emirates|\buae\b|outside (?:the kingdom|saudi))"
    r"|(?:خوادم|تخزين|تخزن|نقل|تنقل|سحابي)[^.\n]{0,60}(?:خارج المملكه|اوروبا|الولايات المتحده|المانيا|ايرلندا|سنغافوره|البحرين|الامارات)")
_NOT = re.compile(r"\b(?:not|never)\b|(?<!\w)لا (?:تنقل|ننقل|نخزن|تخزن)")


def _applies(rule: str, policy: str) -> bool:
    low = normalise(policy)
    if rule == "no-arabic":
        return not re.search(r"[\u0600-\u06ff]{3}", policy)
    if rule == "no-complaint":
        return not re.search(r"complain|شكو|شكاو", low)
    return any(_ABROAD.search(s) and not _NOT.search(s) for s in re.split(r"(?<=[.!?؟])\s+|\n+", low))


def coming(policy: str) -> dict:
    draft = json.loads((DATA / "upcoming.json").read_text(encoding="utf-8"))
    return {**draft, "items": [{k: v for k, v in i.items() if k != "when"} for i in draft["items"] if _applies(i["when"], policy)]}
