import json

import httpx
import pytest

from sundew import page
from sundew.appstore import app
from sundew.brief import brief
from sundew.history import archived, changes, explain
from sundew.page import Unreadable

OLD = "We keep your data for one year. We never sell your data to anyone. You can write to us at any time."
NEW = "You can write to us at any time. We keep your data for seven years. We may record your voice calls for training."


def test_a_short_version_rests_on_real_sentences():
    reply = json.dumps({"points": [{"say": "They keep it a year.", "mood": "bad", "quote": "keep your data for one year"}, {"say": "They sell it.", "mood": "bad", "quote": "we sell all of it"}]})
    assert [p["say"] for p in brief(OLD, lambda _: reply)] == ["They keep it a year."] and brief(OLD, lambda _: "no") == []


def test_changes_are_found_by_code():
    found = changes(OLD, NEW)
    assert sorted(c["kind"] for c in found) == ["added", "changed", "removed"] and changes(OLD, OLD) == []
    assert next(c for c in found if c["kind"] == "changed")["new"] == "We keep your data for seven years."
    said = explain(found, lambda _: json.dumps([{"n": i, "side": "better" if i == 1 else "worse", "say": "x"} for i in (1, 2, 3)]))
    assert [c["side"] for c in said] == ["worse", "worse", "better"] and explain(found, lambda _: "?")[0]["side"] == "unsure"


def test_the_archive(monkeypatch):
    monkeypatch.setattr(page, "safe_address", lambda host, port: "93.184.216.34")

    def site(request):
        if "id_/https://shop.sa/p" in str(request.url) and "/20240101" not in str(request.url):
            return httpx.Response(302, headers={"location": "/web/20240101000000id_/https://shop.sa/p"})
        return httpx.Response(200, html="<p>" + OLD * 5 + "</p>")
    text, when = archived("https://shop.sa/p", transport=httpx.MockTransport(site))
    assert when == "2024-01-01" and "one year" in text


def test_an_app_label(monkeypatch):
    monkeypatch.setattr(page, "safe_address", lambda host, port: "93.184.216.34")

    def site(request):
        if request.headers["host"] == "play.google.com":
            return httpx.Response(200, html="<title>Nakhla - Apps on Google Play</title><p>Health and fitness apps</p><h2>Data collected</h2><p>Approximate location</p><p>Email address</p><h2>Security practices</h2><p>Photos</p><a href='https://nakhla.sa/privacy'>privacy policy</a>")
        return httpx.Response(200, html="<p>" + "We use your e-mail to contact you about orders. " * 12 + "</p>")
    found = app("https://play.google.com/store/apps/details?id=sa.nakhla", httpx.MockTransport(site))
    assert found["app"] == "Nakhla" and {k["name"]: k["status"] for k in found["kinds"]} == {"Location": "silent", "Contact details": "named"}
    with pytest.raises(Unreadable):
        app("https://example.com/app")


def test_the_word_panel_may_be_framed_by_office_and_nothing_else_may():
    from xml.etree import ElementTree

    from fastapi.testclient import TestClient

    from web.app import app
    site = TestClient(app)
    panel, front = site.get("/word"), site.get("/")
    assert "x-frame-options" not in panel.headers and "https://*.officeapps.live.com" in panel.headers["content-security-policy"].split()
    assert front.headers["x-frame-options"] == "DENY" and "frame-ancestors 'none'" in front.headers["content-security-policy"]
    assert ElementTree.fromstring(site.get("/word.xml").text).tag.endswith("OfficeApp") and 'dir="rtl"' in site.get("/ar/word").text


def test_only_the_two_stores_are_read():
    import pytest

    from sundew.page import Unreadable
    for bad in ("https://evil.test/?x=play.google.com", "https://apps.apple.com.evil.test/app", "https://evil.test/apps.apple.com"):
        with pytest.raises(Unreadable, match="App Store or Google Play"):
            app(bad)


def test_the_test_site_stays_out_of_search(monkeypatch):
    from fastapi.testclient import TestClient

    from web.app import app as site
    assert "x-robots-tag" not in TestClient(site).get("/").headers
    monkeypatch.setenv("TEST_SITE", "1")
    assert TestClient(site).get("/").headers["x-robots-tag"] == "noindex"
