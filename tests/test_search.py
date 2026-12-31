import numpy as np

from sundew import search
from sundew.corpus import chunks, load
from sundew.search import Index, Keyword, merge, rerank
from sundew.text import expand, squash, stem, tokens

# Invented text, only for testing.
LAW = """Article 1
1- Keep bananas cool.
2- Peel apples as set out in Article (2).

Article 2
Apples must be washed.
"""


def test_word_forms_match():
    assert tokens("البيانات الشخصية") == tokens("بيانات شخصيه")
    assert stem("collected") == stem("collection") == stem("collecting") == "collect"
    assert squash("within (30)\n days.") == "within 30 days"


def test_glossary_crosses_languages():
    assert stem("breach") in expand("تسرب البيانات") and stem("breach") in expand("a leak")
    assert Index(load()).search("متى يجب الإبلاغ عن تسرب البيانات؟", links=False)[0].article == "24"


def test_clauses_links_and_search():
    parts = chunks("sample", LAW)
    assert [(c.article, c.part) for c in parts] == [("1", 1), ("1", 2), ("2", 1)]
    assert {c.article for c in Index(parts).search("peel apples", limit=1)} == {"1", "2"}


def test_meaning_search_runs_as_one_batch():
    calls = []

    def embed(texts):
        calls.append(len(texts))
        return [[float("cool" in t), float("wash" in t), .1] for t in texts]

    index = Index(chunks("sample", LAW), embed)
    found = index.search_many(["wash", "cool"], limit=1)
    assert calls == [3, 2] and [f[0].article for f in found] == ["2", "1"]


def test_saved_vectors_are_used_only_for_the_same_text(tmp_path, monkeypatch):
    monkeypatch.setattr(search, "VECTORS", tmp_path / "v.npz")
    index = Index(chunks("sample", LAW), lambda texts: np.eye(3)[:len(texts)])
    search.save_vectors(index)
    assert search.saved_vectors(index.texts).shape == (3, 3)
    assert search.saved_vectors(["something else"]) is None


def test_keyword_merge_and_rerank():
    assert Keyword(["red fox", "blue whale"]).rank("whale") == [1]
    assert merge([1, 2], [2, 3])[0] == 2
    assert rerank("q", ["a", "b", "c"], [0, 1, 2], lambda _: "2, 9") == [2, 0, 1]
