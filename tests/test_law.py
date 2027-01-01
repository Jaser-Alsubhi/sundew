"""Checks against the official documents as published by SDAIA."""
from sundew.articles import split
from sundew.conflicts import rules
from sundew.corpus import load
from sundew.audit import definitions, quoted, requirements

ENGLISH = """Preamble

Article 1
Words and their meanings.

Article 2: Scope of
the Rules
1- This applies as set out in Article (1), Articles (5) and (7) and Article (9) of the Law.
"""


def whole(source, number):
    return " ".join(c.text for c in load() if c.source == source and c.article == number)


def test_titles_and_links_are_read():
    first, second = split("regulation", ENGLISH)
    assert (first.number, second.number, second.title) == ("1", "2", "Scope of the Rules")
    assert second.refers_to == [("law", "9"), ("regulation", "1"), ("regulation", "5"), ("regulation", "7")]


def test_arabic_articles():
    first, second = split("sample", "المادة الأولى\nتعريفات.\n\nالمادة الثانية:\nيطبق وفق المادة (1).\n")
    assert first.number == "المادة الأولى" and second.refers_to == [("sample", "1")]


def test_every_article_is_read_once():
    for source, count in (("law", 43), ("regulation", 38), ("transfer", 9)):
        assert [c.article for c in load() if c.source == source and c.part == 1] == [str(n) for n in range(1, count + 1)]


def test_no_page_footers_or_stray_marks():
    for chunk in load():
        assert not any(mark in chunk.text for mark in ("Classification", "Public Public", ")!", "-!", "\"#", "\n")), chunk


def test_a_clause_carries_the_sentence_it_hangs_from():
    clause = next(c for c in load() if c.source == "regulation" and c.article == "8" and "request." in c.text)
    assert "shall destroy the Personal Data in any of the following cases" in clause.context


def test_every_rule_quotes_the_law_word_for_word():
    for rule in rules():
        assert quoted(rule["law_quote"], whole(rule["source"], rule["article"])), rule["id"]


def test_requirements_point_to_real_articles():
    assert len(requirements()) == 16
    for need in requirements():
        assert whole(need["source"], need["article"])
        assert need["clause"] and need["clause_ar"] and need["ask_ar"]
    assert any("Personal Data:" in c.text for c in definitions(requirements(), load()))


def test_the_saved_embeddings_belong_to_this_text():
    from sundew.search import saved_vectors
    assert saved_vectors([c.context for c in load()]).shape == (len(load()), 768)


def test_our_own_suggestions_do_not_break_the_rules():
    from sundew.audit import requirements
    from sundew.conflicts import by_rule, rules
    ours = [t for r in rules() for t in (r["instead"], r["instead_ar"])] + [t for n in requirements() for t in (n["clause"], n["clause_ar"])]
    assert [(t, c["id"]) for t in ours for c in by_rule(t)] == []
