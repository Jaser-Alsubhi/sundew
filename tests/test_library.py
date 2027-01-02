import json

from sundew import library
from sundew.library import Library, answer, build, review

RAW = [{"id": "w", "title": "نظام العمل", "info": "تاريخ الإصدار\n1426/08/23 هـ\nالحالة\nساري", "items": [
    {"k": "article", "c": "", "h": ["الفصل الثالث: ساعات العمل", "المادة الثامنة والتسعون"], "t": "لا يجوز تشغيل العامل تشغيلاً فعلياً أكثر من ثماني ساعات في اليوم الواحد."},
    {"k": "article", "c": "changed-article", "h": ["المادة الثالثة والخمسون"], "t": "لا يجوز أن تزيد مدة التجربة على تسعين يوماً."},
    {"k": "change", "c": "", "h": ["المادة الثالثة والخمسون"], "t": "تعدل المادة لتكون: لا يجوز أن تزيد مدة التجربة على مائة وثمانين يوماً."},
    {"k": "article", "c": "canceled", "h": ["المادة العاشرة"], "t": "نص قديم"}]},
    {"id": "t", "title": "نظام المرور", "info": "الحالة\nساري", "items": [{"k": "article", "c": "", "h": ["المادة الأولى"], "t": "يجب على قائد المركبة حمل رخصة القيادة."}]},
    {"id": "x", "title": "نظام قديم", "info": "الحالة\nملغي", "items": [{"k": "article", "c": "", "h": ["المادة الأولى"], "t": "مدة التجربة شهر."}]}]
LIB = Library(build(RAW))


def test_repealed_text_is_left_out_and_changes_travel_with_their_article():
    assert [law["title"] for law in LIB.laws] == ["نظام العمل", "نظام المرور"] and len(LIB.passages) == 3
    trial = LIB.find(["مدة التجربة"])[0]
    assert trial.label == "المادة الثالثة والخمسون" and trial.now.startswith("تعديل ساري") and "مائة وثمانين" in trial.now
    assert trial.chapter == "الفصل الثالث: ساعات العمل"


def test_an_answer_in_digits_rests_on_a_law_in_words():
    def ask(prompt):
        if prompt.startswith("You help search"):
            return '{"search": ["مدة التجربة"], "laws": [1]}'
        if prompt.startswith("Check an answer"):
            return '{"ok": true}'
        return json.dumps({"found": True, "answer": "Trial may last up to %s days [1]." % number})
    number = 180
    good = answer("How long can a trial period be?", LIB, ask)
    assert good["found"] and good["steps"]["chosen"] == ["نظام العمل"]
    number = 365
    assert not answer("How long can a trial period be?", LIB, ask)["found"]


def test_a_contract_is_checked_and_invented_law_is_dropped():
    def ask(prompt):
        if prompt.startswith("You help search"):
            return '{"search": ["ساعات العمل"], "laws": [1]}'
        if "search phrases that would find" in prompt:
            return '{"1": ["ساعات العمل الفعلية في اليوم"]}'
        n = next(i for i in range(1, 9) if f"[{i}] نظام العمل، المادة الثامنة" in prompt)
        real = {"sentence": 1, "kind": "breaks", "passage": n, "law_quote": "أكثر من ثماني ساعات في اليوم", "title": "ساعات طويلة", "why": "w", "instead": "يعمل العامل ثماني ساعات"}
        return json.dumps([real, {**real, "law_quote": "لا يوجد هذا النص"}, {"sentence": 2, "kind": "care", "title": "t", "why": "w"}, {"sentence": 99, "kind": "care"}], ensure_ascii=False)
    points = review("يعمل العامل اثنتي عشرة ساعة يومياً.\nيلتزم العامل بالسرية بعد انتهاء العقد.", LIB, ask)["points"]
    assert [p["kind"] for p in points] == ["breaks", "care"] and points[0]["article"] == "المادة الثامنة والتسعون"


def test_fields_and_law_pages(monkeypatch):
    from fastapi.testclient import TestClient

    from web import app as site
    from sundew.library import industries
    assert {f["id"] for f in industries(LIB)} == {"work", "transport"}
    monkeypatch.setattr(site.library, "load", lambda: LIB)
    monkeypatch.setattr(site.library, "OPEN", site.library.DATA)
    site.fields.cache_clear()
    with TestClient(site.app) as client:
        assert "نظام العمل" in client.get("/industry/work").text and "My job contract" in client.get("/").text
        assert client.get("/industry/health").status_code == 404
        text = client.get("/ar/laws/w").text
        assert text.index("مائة وثمانين") < text.index("تسعين يوماً")
    site.fields.cache_clear()


def test_the_newest_amendment_wins_and_is_not_printed_twice():
    old, new = "عدلت بالمرسوم وتاريخ 5 / 6 / 1436 هـ: تسعين يوماً ويجوز تمديدها", "عدلت بالمرسوم وتاريخ 1446/2/8هـ: مائة وثمانين يوماً"
    page = {"id": "w", "title": "نظام العمل", "info": "الحالة\nساري", "items": [
        {"k": "article", "c": "changed-article", "h": ["المادة الثالثة والخمسون :"], "t": f"{new}\n{old}\nتسعين يوماً فقط"},
        {"k": "change", "c": "", "h": ["المادة الثالثة والخمسون :"], "t": new}, {"k": "change", "c": "", "h": ["المادة الثالثة والخمسون :"], "t": old}]}
    article = build([page])[0]["articles"][0]
    assert article["changes"] == [old, new] and article["text"] == "تسعين يوماً فقط"
    assert Library(build([page])).passages[0].now.index("مائة وثمانين") < 120


def test_an_amendment_without_its_wording_is_a_warning():
    from sundew.library import STALE
    page = {"id": "t", "title": "نظام المرور", "info": "الحالة\nجاري العمل", "items": [
        {"k": "article", "c": "changed-article", "h": ["جدول المخالفات رقم (1)"], "t": "غرامة لا تقل عن خمسمائة ريال"},
        {"k": "change", "c": "", "h": ["جدول المخالفات رقم (1)"], "t": "- تعديل جدول المخالفات رقم (1)، وذلك بموجب المرسوم الملكي رقم (م/115) وتاريخ 1439/12/5هـ."}]}
    assert Library(build([page])).passages[0].now.startswith(STALE)


def test_a_long_schedule_is_searched_page_by_page_and_the_saved_index_is_the_same(tmp_path):
    import numpy as np
    text = "\n".join(f"المخالفة رقم {n}: وقوف المركبة في مكان ممنوع" for n in range(200)) + "\nقطع الإشارة الحمراء"
    laws = build([{"id": "t", "title": "نظام المرور", "info": "الحالة\nساري", "items": [{"k": "article", "c": "", "h": ["جدول المخالفات"], "t": text}]}])
    library = Library(laws)
    assert len(library.passages) > 2 and "قطع الإشارة" in library.find(["قطع الإشارة الحمراء"])[0].text
    library.save(tmp_path / "index.npz")
    again = Library(laws, dict(np.load(tmp_path / "index.npz")))
    assert again.rank("قطع الإشارة") == library.rank("قطع الإشارة")


def test_the_risk_score_follows_its_rule():
    from sundew.library import risk
    points = lambda b, c: [{"kind": "breaks"}] * b + [{"kind": "care"}] * c + [{"kind": "good"}]  # noqa: E731
    assert risk(points(0, 0)) == {"score": 0, "level": "low"} and risk(points(1, 0)) == {"score": 18, "level": "medium"}
    assert risk(points(2, 1)) == {"score": 42, "level": "high"} and risk(points(9, 9))["score"] == 100


def test_the_article_is_found_inside_the_law_that_was_named():
    from sundew.library import load
    library = load()
    register = next(law["id"] for law in library.laws if law["title"] == "نظام السجل التجاري")
    found = library.find(["متى يعلق السجل التجاري إذا لم أقدم التأكيد السنوي؟", "تعليق السجل التجاري"], [register])
    assert any("الخامسة عشرة" in p.label and p.law == register for p in found)


def test_rules_of_abolished_councils_are_left_out():
    from sundew.library import GONE, load
    titles = {law["title"].strip() for law in load().laws}
    assert not titles & GONE and "نظام الخدمة المدنية" in titles


def test_search_alone_finds_the_law_people_mean():
    """No AI here, so it runs on every change: an update that finds fewer of the right articles does not go live."""
    import json
    laws, floors = library.load(), {"dialect": 29, "mixed": 31, "false": 26}
    for how, floor in floors.items():
        asked = [q for q in json.loads((library.DATA / "library" / "harder.json").read_text(encoding="utf-8")) if q["how"] == how]
        found = sum(any(q["law"] in p.title and q["article"] in p.label for p in laws.find([q["ask"], *library.legal_words(q["ask"])])) for q in asked)
        assert len(asked) == 34 and found >= floor, (how, found)


def test_the_language_people_write_in():
    from sundew.text import tongue
    for text, name in (("मुझे नौकरी से निकाल दिया गया", "Hindi"), ("আমার বেতন দেরিতে আসে", "Bengali"), ("مجھے تنخواہ نہیں ملی", "Urdu"), ("لم أستلم راتبي", "Arabic"),
                       ("Ilang araw ang sahod ko kung may sakit ako?", "Filipino"), ("Can they fire me?", "English"), ("What is an LLC, po box?", "English")):
        assert tongue(text) == name, text


def test_a_term_that_frees_one_side_brings_the_article_that_forbids_it():
    from sundew.library import gather, load as real
    near = gather(["The supplier is not liable for any harm, even by fraud.", "The buyer has no claim for hidden defects."], [], [], [], real())
    said = " ".join(p.now for p in near)
    assert "إلا ما يكون عن غش أو خطأ جسيم" in said and "قد تعمد إخفاءه" in said


def test_a_question_about_a_pay_cut_reaches_the_penalties_article():
    from sundew.library import answer, load as real
    said = " ".join(p["text"] for p in answer("Can they cut my pay for being late?", real())["passages"])
    assert "الجزاءات التأديبية التي يجوز لصاحب العمل" in said
