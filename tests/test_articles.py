from loophole.articles import split

# Invented text, only to check the splitting.
ENGLISH = """Preamble

Article 1
Words and their meanings.

Article 2: Scope
This applies as set out in Article (1) and Article (5).
"""

ARABIC = """المادة الأولى
تعريفات.

المادة الثانية:
يطبق وفق المادة (1).
"""


def test_english_articles_and_links():
    first, second = split("sample", ENGLISH)
    assert (first.number, second.number) == ("1", "2")
    assert second.refers_to == ["1", "5"]


def test_arabic_articles_and_links():
    first, second = split("sample", ARABIC)
    assert first.number == "المادة الأولى"
    assert second.refers_to == ["1"]
