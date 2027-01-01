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


@pytest.fixture(scope="module")
def fines():
    import json

    from sundew.corpus import DATA
    return {r["page"]: r for r in json.loads((DATA / "fines.json").read_text(encoding="utf-8"))["rows"]}


def test_every_fine_has_an_amount_that_never_rises_in_a_smaller_city(fines):
    assert len(fines) == 293 and [p for p, r in fines.items() if not r["amounts"] and not r["share"]] == [276, 277]  # those two are the price difference
    assert all(len(r["amounts"]) == 5 and r["amounts"] == sorted(r["amounts"], reverse=True) for r in fines.values() if r["amounts"])


def test_what_a_fine_is_counted_on(fines):
    """Checked by eye against the guide. A share or a price for each metre must never look like a flat sum."""
    assert fines[263]["share"] == "50%" and not fines[263]["amounts"]
    assert (fines[219]["amounts"][0], fines[219]["unit"], fines[219]["times"]) == (150, "area", 50)
    assert (fines[230]["amounts"][0], fines[230]["unit"], fines[230]["times"]) == (100, "length", 100)
    assert fines[268]["amounts"] == [1600, 1400, 1200, 1000, 1000] and fines[38]["unit"] == "camera" and fines[201]["unit"] == "worker"


def test_the_name_and_the_english_belong_to_the_same_page(fines):
    assert not any("مضاعفة الغرامة" in r["text"] for r in fines.values())
    for page, arabic, english in ((127, "برخصة منتهية", "expired licence"), (193, "مواد ردم", "filling material"), (194, "إعاقة المشاة", "Blocking pedestrians"), (195, "رخصة الحفر", "digging licence"),
                                  (29, "الاستخدام الطبي", "medical use"), (112, "18", "18"), (225, "الآيلة للسقوط", "collapse"), (263, "رسم مختلف", "different fee"), (294, "الممارسين الصحيين", "health practitioners")):
        assert arabic in fines[page]["text"] and english in fines[page]["en"], page


def test_amounts_printed_with_no_space_between_them():
    from sundew.balady import steps_in
    assert steps_in("1000800600400200 201") == [1000, 800, 600, 400, 200] and steps_in("5000 4000 3000 2000 1000 128 72") == [5000, 4000, 3000, 2000, 1000]
    assert steps_in("page 77 with 14 days") is None
