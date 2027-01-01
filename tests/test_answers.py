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
