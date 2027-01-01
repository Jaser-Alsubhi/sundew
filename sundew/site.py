"""Compare what a website does with what its privacy policy admits.

A policy is only words. The page itself shows which outside companies receive every visit and what the forms ask for.
Only the pages' own code is read, so this finds the least that happens. Services loaded later stay unseen.
"""
import json
import re
from html import unescape
from urllib.parse import urljoin, urlsplit

from sundew.corpus import DATA
from sundew.page import Unreadable, download, text_of_file
from sundew.text import normalise

LINK = re.compile(r"<a\b[^>]*?href\s*=\s*[\"']([^\"'#]+)[\"'][^>]*>(.*?)</a>", re.IGNORECASE | re.DOTALL)
FIELD = re.compile(r"<(?:input|select|textarea)\b[^>]*>", re.IGNORECASE)
POLICY = re.compile(r"privacy|خصوصي", re.IGNORECASE)
USUAL = ("/privacy-policy", "/privacy", "/policies/privacy-policy")
# What a general phrase in the policy may stand for, when it names no company.
GENERAL = {"analytics": r"analytic|cookie|تحليل|كوكيز|ملفات (?:تعريف )?الارتباط", "advertising": r"advertis|marketing partner|cookie|اعلان|ملفات (?:تعريف )?الارتباط",
           "recording": r"record(?:s|ing)? (?:your )?(?:visit|session|click)|session record|heat ?map|تسجيل الجلس", "chat": r"live chat|chat (?:service|provider)|محادثه",
           "security": r"captcha|spam|bots?\b", "content": r"third[- ]party (?:content|service)|embedded|خدمات خارجيه|اطراف ثالثه"}
DATA_KINDS = [
    ("email address", "البريد الإلكتروني", r"e-?mail|بريد", r"e-?mail|بريد"),
    ("phone number", "رقم الجوال", r"phone|mobile|type=[\"']?tel|جوال|هاتف", r"phone|mobile|contact details|contact information|جوال|هاتف|بيانات التواصل"),
    ("name", "الاسم", r"(?:first|last|full|your|customer|user)[-_ ]?name|name=[\"']name[\"']|الاسم", r"\bnames?\b|الاسم|اسمك|اسم"),
    ("national ID", "رقم الهوية", r"national[-_ ]?id|iqama|identity[-_ ]?number|هويه|اقامه", r"national id|identity|\bid (?:number|card)|iqama|هويه|هويتك|اقامه"),
    ("date of birth", "تاريخ الميلاد", r"birth|\bdob\b|ميلاد", r"birth|\bage\b|ميلاد|العمر"),
    ("home address", "عنوان السكن", r"(?:street|postal|zip|home|delivery|shipping)[-_ ]?(?:address|code)|العنوان", r"address|postal|عنوان"),
    ("card details", "بيانات البطاقة", r"card[-_ ]?number|cvv|cvc", r"card|payment|بطاقه|دفع")]


def find_policy(home: str, html: str) -> list[str]:
    """Links that look like the privacy policy, the likeliest first, then the usual addresses."""
    found = []
    for href, label in LINK.findall(html):
        href = unescape(href.strip())
        words = re.sub(r"<[^>]+>|\s+", " ", unescape(label)).strip()
        if href.lower().startswith(("mailto:", "tel:", "javascript:")):
            continue
        score = 2 * bool(POLICY.search(words)) + bool(POLICY.search(href))
        if score:
            found.append((-score, len(words), urljoin(home, href)))
    links = [url for _, _, url in sorted(found)] + [urljoin(home, path) for path in USUAL]
    return list(dict.fromkeys(links))[:5]


def services(html: str) -> list[dict]:
    listed = json.loads((DATA / "services.json").read_text(encoding="utf-8"))
    return [s for s in listed if any(re.search(sign, html) for sign in s["signs"])]


def asked_for(html: str) -> list[tuple]:
    """Kinds of personal data the forms ask for."""
    fields = [normalise(f) for f in FIELD.findall(html) if not re.search(r"type\s*=\s*[\"']?(?:hidden|submit|button|search)", f, re.IGNORECASE)]
    return [(name, arabic, said) for name, arabic, sign, said in DATA_KINDS if any(re.search(normalise(sign), f) for f in fields)]


def compare(html: str, policy: str) -> list[dict]:
    """Each thing the site does: named in the policy, only hinted at, or never mentioned. Just seen, if no policy could be read."""
    low, out = normalise(policy), []
    lines = [s for s in re.split(r"(?<=[.!?؟])\s+|\n+", policy) if s.strip()]

    def sentence(pattern):
        return next((s.strip()[:400] for s in lines if re.search(pattern, normalise(s))), "")
    for s in services(html):
        named, general = sentence(normalise(s["company"])), sentence(normalise(GENERAL[s["kind"]]))
        out.append({"kind": "service", "name": s["name"], "name_ar": s["name"], "does": s["does"], "does_ar": s["does_ar"],
                    "status": "named" if named else "hinted" if general else "silent", "evidence": named or general,
                    "source": "law", "article": "13"})
    for name, arabic, said in asked_for(html):
        where = sentence(normalise(said)) if re.search(normalise(said), low) else ""
        out.append({"kind": "form", "name": name, "name_ar": arabic, "does": "", "does_ar": "",
                    "status": "named" if where else "silent", "evidence": where, "source": "law", "article": "12"})
    if not policy:  # nothing was read, so nothing can be said about what the policy admits
        out = [{**x, "status": "seen"} for x in out]
    order = {"seen": 0, "silent": 0, "hinted": 1, "named": 2}
    return sorted(out, key=lambda x: (order[x["status"]], x["kind"]))


def visit(url: str, transport=None) -> dict:
    """Open a site like a visitor would, find its policy, and compare the two."""
    first = download(url, transport)
    parts = urlsplit(first.url)
    home = f"{parts.scheme}://{parts.netloc}/"
    pages = [first]
    is_policy = first.data.startswith(b"%PDF") or bool(POLICY.search(first.url))
    if first.url.rstrip("/") != home.rstrip("/"):
        try:
            pages.append(download(home, transport))
        except Unreadable:
            pass
    html = "\n".join(p.html for p in pages)
    policy, address = "", ""
    for link in [None] if is_policy else find_policy(first.url, html):
        try:
            page = first if link is None else download(link, transport)
            policy, address = text_of_file(page), page.url
        except Unreadable:
            continue
        if is_policy or re.search(r"privacy|personal data|خصوصيه|البيانات الشخصيه", normalise(policy)):
            if page not in pages:
                html += page.html
            break
        policy = address = ""
    return {"site": parts.hostname, "policy": address, "text": policy, "cookies": sum(p.cookies for p in pages[:2]),
            "does": compare(html, policy)}
