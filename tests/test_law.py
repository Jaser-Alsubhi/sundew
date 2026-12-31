"""Checks against the official law as published by SDAIA."""
from loophole.audit import definitions, requirements
from loophole.corpus import DATA, load
from loophole.search import Index


def test_every_article_of_the_law_is_read_once():
    chunks = [c for c in load() if c.source == "law"]
    assert [c.article for c in chunks if c.part == 1] == [str(n) for n in range(1, 44)]
    assert not any("Public Public" in c.text or "-!" in c.text for c in chunks)


def test_search_reaches_the_privacy_policy_article():
    found = Index(load()).search("privacy policy available before collecting", limit=3, links=False)
    assert "12" in {c.article for c in found}


def test_regulations_are_read_without_the_replaced_transfer_rules():
    chunks = load()
    for source, count in (("regulation", 38), ("transfer", 9)):
        assert [c.article for c in chunks if c.source == source and c.part == 1] == [str(n) for n in range(1, count + 1)]


def test_defined_terms_are_sent_with_the_requirements():
    found = definitions(requirements(), load())
    assert any("Personal Data:" in c.text for c in found)
