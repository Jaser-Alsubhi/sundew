import json
import shutil

import pytest
from fastapi.testclient import TestClient

from sundew import library
from tests.test_leaving import run
from web import app as site

ASKED = json.loads((site.DATA / "answers.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("one", ASKED, ids=lambda x: x["slug"])
def test_each_answer_stands_on_the_article_it_names(one):
    law = next(law for law in library.load().laws if law["title"].strip() == one["law"])
    from sundew.numbers import figures
    place, article, words = library.holding(law, one["proof"])
    assert words and article["label"]
    known = figures((words + " " + article["text"]).replace("بثلاثة", "ثلاثة"))
    assert figures(one["a_ar"]) - known <= {"1", "2"}, figures(one["a_ar"]) - known


def test_answer_pages():
    with TestClient(site.app) as client:
        text = client.get("/answers/trial-period").text
        assert "180 days" in text and "مائة وثمانين" in text and "FAQPage" in text and 'content="No more than 180 days' in text
        assert client.get("/ar/answers/trial-period").status_code == 200 and client.get("/answers/nope").status_code == 404
        assert "answers/trial-period" in client.get("/sitemap.xml").text


@pytest.mark.skipif(not shutil.which("node"), reason="Node is not installed")
@pytest.mark.parametrize("given, answer, why", [
    ("state:'here',day:new Date(2027,0,1),today:new Date(2027,0,8)", "yes", "seven"), ("state:'here',day:new Date(2027,0,1),today:new Date(2027,0,9)", "no", "passed"),
    ("state:'here',day:new Date(2027,0,1),today:new Date(2027,0,2),used:true", "no", "used"), ("state:'here',day:new Date(2027,0,1),today:new Date(2027,0,2),kind:'made'", "no", "made"),
    ("state:'here',day:new Date(2027,0,1),today:new Date(2027,1,2),kind:'made',faulty:true", "yes", "faulty"),
    ("state:'late',day:new Date(2027,0,1),today:new Date(2027,0,16)", "wait", "late"), ("state:'late',day:new Date(2027,0,1),today:new Date(2027,0,17)", "yes", "late")])
def test_refund(given, answer, why):
    r = run("refund.calc.js", "c.refund({%s})" % given)
    assert (r["answer"], r["why"]) == (answer, why)


@pytest.mark.skipif(not shutil.which("node"), reason="Node is not installed")
@pytest.mark.parametrize("given, answer, why", [
    ("what:'car',day:new Date(2027,0,1),today:new Date(2027,5,30)", "yes", ["fault", "tell"]), ("what:'car',day:new Date(2027,0,1),today:new Date(2027,6,1)", "no", ["late"]),
    ("what:'car',day:new Date(2026,0,1),today:new Date(2027,6,1),hidden:true,told:true", "yes", ["fault", "hid"]), ("what:'car',day:new Date(2027,0,1),today:new Date(2027,0,2),asis:true", "no", ["asis"]),
    ("what:'car',day:new Date(2027,0,1),today:new Date(2027,0,2),known:true", "no", ["known"]), ("what:'repair',day:new Date(2027,0,1),today:new Date(2027,0,2)", "yes", ["repair"])])
def test_faulty(given, answer, why):
    r = run("faulty.calc.js", "c.faulty({%s})" % given)
    assert (r["answer"], r["why"]) == (answer, why)


@pytest.mark.skipif(not shutil.which("node"), reason="Node is not installed")
def test_two_versions():
    r = run("versions.calc.js", "c.compare('Rent is 42,000 riyals a year. Paid monthly. The owner repairs it.', 'Rent is 48,000 riyals a year. Paid monthly. A cleaning fee of 500 is due.')")
    assert [x["kind"] for x in r] == ["changed", "added", "removed"] and r[0]["number"]
    assert run("versions.calc.js", "c.compare('The same, text.', 'The same text')") == []


def test_the_box_may_stand_in_other_sites_and_nothing_else_may():
    with TestClient(site.app) as client:
        box, home = client.get("/box"), client.get("/")
        assert "frame-ancestors *" in box.headers["content-security-policy"] and "x-frame-options" not in box.headers
        assert "frame-ancestors 'none'" in home.headers["content-security-policy"] and home.headers["x-frame-options"] == "DENY"


def test_a_spent_model_is_not_asked_again_today(monkeypatch):
    from sundew import llm
    asked = []

    def spent(prompt, name="", tries=4):
        asked.append(name)
        raise llm.Spent("out")
    monkeypatch.setenv("LLM_API_KEY", "x")
    monkeypatch.setattr(llm, "ask", spent)
    monkeypatch.setattr(llm, "_spent", {})
    for _ in range(2):
        with pytest.raises(llm.Spent):
            llm.ask_any("hello", 0.01)
    assert len(asked) == 3 and llm.resting()


@pytest.mark.skipif(not shutil.which("node"), reason="Node is not installed")
def test_domestic_work():
    r = run("homeworker.calc.js", "c.owed({wage:2000,start:new Date(2018,1,1),end:new Date(2026,1,1),by:'employer',fair:false,leave:30})")
    assert (r["years"], r["award"], r["rest"], r["harm"], r["total"]) == (8, 4000, 2000, 4000, 10000)
    r = run("homeworker.calc.js", "c.owed({wage:2000,start:new Date(2023,0,1),end:new Date(2026,11,31),by:'worker'})")
    assert r["years"] == 3 and r["award"] == 0
