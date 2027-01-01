import pytest

from sundew.numbers import figures


@pytest.mark.parametrize("text, number", [
    ("خلال خمسة عشر يوماً من تاريخه", "15"), ("مدة لا تزيد على ستين يوماً", "60"), ("غرامة لا تتجاوز خمسة ملايين ريال", "5000000"),
    ("ثلاثة وعشرون يوماً", "23"), ("مائة وثمانين يوماً", "180"), ("غرامة قدرها خمسمائة ألف ريال", "500000"), ("بالسجن مدة لا تزيد على سنتين", "2"),
    ("ثمان وأربعين ساعة", "48"), ("خلال ٣٠ يوماً", "30"), ("غرامة (1,000,000) ريال", "1000000"), ("one hundred and eighty days", "180"),
    ("five million Riyals", "5000000"), ("twenty-one days", "21"), ("مئتي ألف", "200000"), ("أحد عشر شهراً", "11"), ("تسعون يوماً", "90")])
def test_numbers_in_words(text, number):
    assert number in figures(text)


def test_neighbours_do_not_run_together():
    assert figures("المادة الثالثة: خمسة أيام") >= {"5"} and "8" not in figures("ثلاثة، خمسة")
    assert figures("no numbers here") == set()
