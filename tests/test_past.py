"""Old wordings of the law: how amendments are read, and which one applied on a day."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from sundew import library, past

STATIC = Path(__file__).resolve().parent.parent / "web" / "static"
LEAVE = "- صدر المرسوم الملكي رقم (م/44) وتاريخ 1446/2/8هـ، وذلك بالموافقة على تعديلات بعض مواد نظام العمل (ويعمل بها من تاريخ 1446/8/20هـ) وعدلت هذه المادة لتكون بالنص الآتي:\n\"للعامل الحق في إجازة مدتها خمسة أيام عند زواجه\"."


def test_an_amendment_is_read_with_the_day_it_took_effect():
    found = past.read(LEAVE)
    assert found["kind"] == "whole" and found["from"] == "1446-08-20" and found["decree"] == "1446-02-08" and found["by"] == "المرسوم الملكي (م/44)"
    assert found["text"] == "للعامل الحق في إجازة مدتها خمسة أيام عند زواجه"


@pytest.mark.parametrize("printed, kind", [
    ("- أُلغيت هذه المادة وذلك بموجب المرسوم الملكي رقم (م/269) وتاريخ 1447/11/24هـ.", "gone"),
    ("- عُدلت الفقرة (1) من هذه المادة وذلك بموجب قرار مجلس الوزراء رقم (727) وتاريخ 1441/11/16هـ، لتكون بالنص الآتي: \"يتولى طبيب مختص إجراء كشف طبي\".", "part"),
    ("عُدلت هذه المادة بموجب المرسوم الملكي رقم (م/115) وتاريخ 1439/12/5 هــ.", "silent"),
    ("تم إضافة مادة جديدة (الخامسة مكرر) بموجب المرسوم الملكي رقم (م / 57) وتاريخ 4/ 9/ 1427هـ ، بالنص الآتي: \"يجوز الحكم بنشر قرار العقوبة\"", "part"),
    ("عُدلت هذه المادة وذلك بموجب المرسوم الملكي رقم (م/148) وتاريخ 1444/9/5هـ، لتكون بالنص الآتي: \"على جهة التحكم ألا تفصح في الأحوال الآتية:....\"", "part")])
def test_what_an_amendment_did(printed, kind):
    assert past.read(printed, "المادة الخامسة")["kind"] == kind


def test_maternity_leave_has_three_wordings():
    law = next(x for x in library.load().laws if x["title"] == "نظام العمل")
    article = next(a for a in past.of(law)["articles"] if a["label"] == "المادة الحادية والخمسون بعد المائة")
    assert [v["from"] for v in article["versions"]] == ["1426-08-23", "1436-06-05", "1446-08-20"]
    assert "عشرة أسابيع" in article["versions"][1]["text"] and "اثني عشر" in article["versions"][2]["text"]


def test_every_moment_on_the_page_is_real():
    for moment in json.loads((Path(past.__file__).parent.parent / "data" / "moments.json").read_text(encoding="utf-8")):
        law = next(x for x in library.load().laws if x["title"] == moment["law"])
        article = next(a for a in past.of(law)["articles"] if a["label"] == moment["label"])
        assert moment["from"] in [v["from"] for v in article["versions"][1:]]


def test_old_wordings_open_with_the_library(monkeypatch):
    from web import app as site
    law = next(x for x in library.load().laws if x["title"] == "نظام العمل")["id"]
    monkeypatch.setattr(site.library, "shown", lambda: library.Library([]))
    assert TestClient(site.app).get(f"/api/history/{law}").status_code == 404
    monkeypatch.setattr(site.library, "shown", library.load)
    assert TestClient(site.app).get(f"/api/history/{law}").json()["total"] == 250
    assert TestClient(site.app).get("/api/history/nope").status_code == 404


@pytest.mark.skipif(not shutil.which("node"), reason="Node is not installed")
def test_the_wording_on_a_day_and_the_words_that_moved():
    code = f"""const P = require({json.dumps(str(STATIC / 'history.calc.js'))}), v = [{{from: "1426-08-23"}}, {{from: "1436-06-05"}}, {{from: ""}}, {{from: "1446-08-20"}}];
    console.log(JSON.stringify([["1420-01-01", "1426-08-23", "1440-01-01", "1447-01-01"].map((d) => P.at(v, d)), P.diff("مدة الإجازة - عشرة أسابيع\\nبأجر", "مدّة الاجازة اثنا عشر أسبوعاً\\nبأجر")]))"""
    at, moved = json.loads(subprocess.run(["node", "-e", code], capture_output=True, text=True, check=True).stdout)
    assert at == [-1, 0, 2, 3]
    assert [kind for kind, _ in moved["parts"]] == ["same", "old", "new", "same"] and moved["parts"][-1][1] == "بأجر"


def test_the_map_matches_the_library_and_labour_law_is_leaned_on_most(monkeypatch):
    from web import app as site
    monkeypatch.setattr(site.library, "shown", library.load)
    drawn = TestClient(site.app).get("/api/map").json()
    assert [law[0] for law in drawn["laws"]] == [law["id"] for law in library.load().laws]
    named = [b for _, b in drawn["links"]]
    assert drawn["laws"][max(set(named), key=named.count)][1] == "نظام العمل"
