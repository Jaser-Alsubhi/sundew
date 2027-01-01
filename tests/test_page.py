import httpx
import pytest

from sundew import page
from sundew.page import Unreadable, read_page, safe_address, text_of
from sundew.upcoming import coming

BODY = "<html><head><style>x</style></head><body><nav>Menu</nav><h1>Privacy</h1><p>" + "We keep your data safe. " * 20 + "</p></body></html>"


def test_only_the_policy_is_kept():
    text = text_of(BODY)
    assert text.startswith("Privacy\nWe keep") and "Menu" not in text and "x" not in text.split()


@pytest.mark.parametrize("host", ["127.0.0.1", "localhost", "10.0.0.5", "169.254.169.254", "192.168.1.1", "0.0.0.0", "::1", "::ffff:127.0.0.1"])
def test_private_addresses_are_refused(host):
    with pytest.raises(Unreadable):
        safe_address(host, 80)


@pytest.mark.parametrize("url", ["file:///etc/passwd", "ftp://a.com", "http://user:pw@a.com", "https://a.com:8080", "https://"])
def test_odd_addresses_are_refused(url):
    with pytest.raises(Unreadable):
        read_page(url)


def test_a_redirect_is_checked_like_the_first_address(monkeypatch):
    real = page.safe_address
    monkeypatch.setattr(page, "safe_address", lambda host, port: "93.184.216.34" if host == "good.com" else real(host, port))
    asked = []

    def site(request):
        asked.append((request.url.host, request.headers["host"]))
        if request.url.path == "/trap":
            return httpx.Response(302, headers={"location": "http://169.254.169.254/latest"})
        return httpx.Response(200, html=BODY)
    assert "We keep" in read_page("https://good.com/policy", httpx.MockTransport(site))
    assert asked == [("93.184.216.34", "good.com")]
    with pytest.raises(Unreadable):
        read_page("https://good.com/trap", httpx.MockTransport(site))


def test_draft_rules_are_shown_only_when_they_matter():
    def ids(text):
        return [i["id"] for i in coming(text)["items"]]
    assert ids("Our servers are in Germany. You may complain to SDAIA.") == ["language", "storage"]
    assert ids("لا تُنقل بياناتك خارج المملكة. ولك تقديم شكوى إلى سدايا.") == []


def test_word_files():
    import io
    import zipfile
    box = io.BytesIO()
    with zipfile.ZipFile(box, "w") as z:
        z.writestr("word/document.xml", "<w:document><w:p><w:t>We sell R&amp;D data.</w:t></w:p><w:p><w:t>Second</w:t></w:p></w:document>")
    assert page.text_from(box.getvalue()).split("\n")[:2] == ["We sell R&D data.", "Second"]


def test_pdf_lines_are_joined_again():
    footer = "Ministry of Examples, Riyadh\n"
    got = page.unwrap(footer + "We keep your data for as\nlong as the law says.\n3\n" + footer + "1. Your rights\n\u2022 To access\n" + footer)
    assert got == "We keep your data for as long as the law says.\n1. Your rights\n\u2022 To access"


SHOP = ("<html><head><script src='https://analytics.tiktok.com/i18n/pixel/events.js'></script><script src='https://www.googletagmanager.com/gtm.js?id=GTM-ABCD12'></script></head>"
        "<body><form><input type='tel' name='mobile'><input type='hidden' name='national_id'></form><a href='/pages/p'>Privacy policy</a></body></html>")
POLICY_PAGE = "<h1>Privacy</h1><p>" + "We care for your personal data. " * 15 + "We use Google Tag Manager. We may contact you.</p>"


def shop(request):
    if request.url.path == "/":
        return httpx.Response(200, html=SHOP, headers=[("set-cookie", "a=1"), ("set-cookie", "b=2")])
    return httpx.Response(200, html=POLICY_PAGE) if request.url.path == "/pages/p" else httpx.Response(404)


def test_a_site_is_compared_with_its_own_policy(monkeypatch):
    from sundew.site import visit
    monkeypatch.setattr(page, "safe_address", lambda host, port: "93.184.216.34")
    found = visit("https://shop.sa", httpx.MockTransport(shop))
    assert found["policy"] == "https://shop.sa/pages/p" and found["cookies"] == 2
    assert {d["name"]: d["status"] for d in found["does"]} == {"TikTok Pixel": "silent", "phone number": "silent", "Google Tag Manager": "named"}


def test_a_site_without_a_policy(monkeypatch):
    from sundew.site import visit
    monkeypatch.setattr(page, "safe_address", lambda host, port: "93.184.216.34")
    found = visit("https://shop.sa", httpx.MockTransport(lambda r: httpx.Response(200, html="<p>Hi</p>") if r.url.path == "/" else httpx.Response(404)))
    assert found["policy"] == found["text"] == "" and found["does"] == []
    from sundew.site import compare
    assert [d["status"] for d in compare(SHOP, "")] == ["seen"] * 3
