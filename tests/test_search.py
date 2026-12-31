from loophole.corpus import chunks
from loophole.search import Index, Keyword, merge, rerank
from loophole.text import tokens

# Invented text, only for testing.
LAW = """Article 1
1- Keep bananas cool.
2- Peel apples as set out in Article (2).

Article 2
Apples must be washed.
"""


def test_arabic_forms_match():
    assert tokens("البيانات الشخصية") == tokens("بيانات شخصيه")


def test_clauses_links_and_search():
    parts = chunks("sample", LAW)
    assert [(c.article, c.part) for c in parts] == [("1", 1), ("1", 2), ("2", 1)]
    found = Index(parts).search("peel apples", limit=1)
    assert {c.article for c in found} == {"1", "2"}


def test_keyword_merge_and_rerank():
    assert Keyword(["red fox", "blue whale"]).rank("whale") == [1]
    assert merge([1, 2], [2, 3])[0] == 2
    assert rerank("q", ["a", "b", "c"], [0, 1, 2], lambda _: "2, 9") == [2, 0, 1]
