"""Compare an app's privacy label with its privacy policy. The label is what the company told the store."""
import html as entities
import re
from urllib.parse import urlsplit

from sundew.page import Unreadable, download, text_of, text_of_file
from sundew.site import find_policy
from sundew.text import normalise

# What each store calls a kind of data, and the words a policy would use for it.
KINDS = [
    ("Location", "الموقع الجغرافي", r"\b(?:approximate|precise|coarse)? ?location\b|الموقع", r"location|gps|الموقع الجغرافي|موقعك"),
    ("Contact details", "بيانات التواصل", r"contact info|email address|phone number|معلومات الاتصال|عنوان البريد", r"e-?mail|phone|mobile|address|بريد|جوال|هاتف"),
    ("Payment and financial data", "البيانات المالية", r"financial info|payment info|purchase history|purchases|معلومات مالية|المشتريات", r"payment|card|financial|purchase|دفع|بطاقه|مالي|شراء"),
    ("Health and fitness", "الصحة واللياقة", r"health (?:&|and) fitness|health info|fitness info|الصحة", r"health|fitness|medical|صحي|طبي"),
    ("Contacts", "جهات الاتصال", r"\bcontacts\b|جهات الاتصال", r"\bcontacts\b|address book|phone ?book|جهات الاتصال"),
    ("Photos and videos", "الصور والفيديو", r"photos|videos|photos or videos|الصور", r"photo|video|camera|image|صور|كاميرا"),
    ("Browsing and search history", "سجل التصفح والبحث", r"browsing history|search history|in-app search|سجل التصفح|سجل البحث", r"browsing|search|pages you visit|تصفح|بحث"),
    ("Device and advertising IDs", "معرّفات الجهاز", r"identifiers|device or other ids|device id|المعرّفات", r"device|identifier|advertising id|جهاز|معرف"),
    ("How you use the app", "استخدامك للتطبيق", r"usage data|app interactions|app activity|بيانات الاستخدام", r"usage|how you use|interact|analytics|استخدام|تفاعل"),
    ("Messages", "الرسائل", r"emails or text messages|other in-app messages|user content|الرسائل", r"message|chat|communicat|رسائل|محادث")]


def _google(url: str) -> str:
    found = re.search(r"[?&]id=([\w.]+)", url)
    return f"https://play.google.com/store/apps/datasafety?id={found[1]}&hl=en" if found else ""


def label_part(text: str) -> str:
    """Only the privacy label. The rest of a store page names other apps, categories and age ratings."""
    start = re.search(r"Data (?:Used to Track You|Linked to You|Not Linked to You|Not Collected|shared|collected)\b|البيانات المستخدمة لتتبعك|البيانات المرتبطة بك|البيانات غير المرتبطة بك", text)
    if not start:
        return ""
    end = re.search(r"Privacy practices may vary|Learn More|Security practices|قد تختلف ممارسات الخصوصية", text[start.start():])
    return text[start.start():start.start() + (end.start() if end else 6000)]


def app(url: str, transport=None) -> dict:
    """Find the label and the policy from a store address, then compare the two."""
    host = urlsplit(url if "://" in url else f"https://{url}").hostname or ""
    google, apple = host == "play.google.com", host == "apps.apple.com"
    if not (google or apple):
        raise Unreadable("Use the app's address from the App Store or Google Play.")
    page = download(_google(url) if google else url, transport)
    raw = entities.unescape(page.html)
    label = label_part(text_of(raw))
    name = re.search(r'<meta[^>]+property="og:title"[^>]+content="([^"]+)"', raw) or re.search(r"<title>([^<]+)", raw)
    links = [u for u in re.findall(r'https?://[^\s"\'<>\\]+', raw) if re.search(r"privacy|خصوصي", u, re.IGNORECASE)
             and not re.search(r"google\.com|apple\.com|gstatic|schema\.org", u)]
    policy = address = ""
    for link in list(dict.fromkeys(links + [u for u in find_policy(page.url, raw) if not re.search(r"google\.com|apple\.com", u)]))[:4]:
        try:
            found = download(link, transport)
            policy, address = text_of_file(found), found.url
            break
        except Unreadable:
            continue
    low, said = normalise(label), normalise(policy)
    rows = []
    for en, arabic, in_label, in_policy in KINDS:
        if re.search(normalise(in_label), low):
            rows.append({"name": en, "name_ar": arabic, "status": "seen" if not policy else "named" if re.search(normalise(in_policy), said) else "silent"})
    if not rows:
        raise Unreadable("No privacy label could be read for that app.")
    order = {"silent": 0, "seen": 1, "named": 2}
    return {"app": re.sub(r"\s*(?:-|on the).*(?:App ?Store|Google Play).*$", "", name[1]).strip() if name else "", "policy": address, "text": policy,
            "kinds": sorted(rows, key=lambda r: order[r["status"]])}
