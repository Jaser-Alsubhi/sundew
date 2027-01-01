"""Text from PDFs that store joined Arabic letters back to front."""
import pytest

from sundew.library import load
from sundew.repair import Speller


@pytest.fixture(scope="module")
def speller():
    return Speller(" ".join(a["text"] for law in load().laws for a in law["articles"]))


def test_back_to_front_letters_are_put_right(speller):
    assert speller.text("يجب عىل املنشأة الحصول عىل الرتخيص البلدي قبل البدء يف أعامل التشغيل") == "يجب على المنشأة الحصول على الترخيص البلدي قبل البدء في أعمال التشغيل"
    assert speller.text("االشرتاطات الصحية يف األماكن العامة والسالمة") == "الاشتراطات الصحية في الأماكن العامة والسلامة"


def test_good_text_is_left_alone(speller):
    for law in load().laws[::40]:
        text = " ".join(law["articles"][0]["text"].split())
        assert speller.broken(text) < .03, law["title"]


def test_a_real_word_is_not_turned_into_a_more_common_one(speller):
    assert speller.word("المواقف") == "المواقف" and speller.word("العامل") == "العامل" and speller.word("عمال") == "عمال"


def test_a_shifted_font_is_read_back():
    from sundew.repair import unshift
    assert unshift("ěĔřŤĔĭũŤē ţŴİĤ") == "جدول المخالفات" and unshift("ĚŻİťėŤē") == "البلدية" and unshift("4,000") == "4,000"


def test_every_fine_steps_down_with_the_size_of_the_city():
    import json

    from sundew.corpus import DATA
    rows = json.loads((DATA / "fines.json").read_text(encoding="utf-8"))["rows"]
    priced = [r["amounts"] for r in rows if r["amounts"]]
    assert len(rows) > 280 and len(priced) > 240
    assert all(a == sorted(a, reverse=True) and a[0] in (a[4], a[4] * 5) for a in priced)
