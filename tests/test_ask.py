from sundew.ask import NOT_FOUND, NOT_FOUND_AR, answer, supported, whole
from sundew.corpus import Chunk
from sundew.search import Index

INDEX = Index([Chunk("regulation", "24", 1, "The controller shall notify any breach within (72) hours.", []),
               Chunk("law", "29", 1, "Transfer of data outside the Kingdom.", [])])


def model(reply):
    def ask(prompt):
        if prompt.startswith("Rewrite"):
            return "notify breach\npersonal data breach"
        if prompt.startswith("Check an answer"):
            return '{"ok": true}'
        return "0, 1" if prompt.startswith("Order") else reply
    return ask


def test_without_a_model_only_passages_are_returned():
    result = answer("a leak", INDEX)
    assert result["answer"] == "" and result["passages"][0]["article"] == "24"


def test_a_cited_answer_is_kept():
    text = "Report it within 72 hours [1]."
    assert answer("leak?", INDEX, model(f'{{"found": true, "answer": "{text}"}}'))["answer"] == text


def test_answers_without_real_support_are_not_shown():
    for reply in ("Trust me.", "Yes [9].", "Report it within 48 hours [1].", "Within 72 hours [1]. Also pay a fee."):
        assert answer("leak?", INDEX, model(f'{{"found": true, "answer": "{reply}"}}'))["answer"] == NOT_FOUND
    assert answer("متى؟ تسرب", INDEX, model("no json"))["answer"] == NOT_FOUND_AR


def test_citations_after_the_full_stop_and_arabic_figures():
    passages = [{"n": 1, "article": "24", "lead": "", "text": "within (72) hours"}, {"n": 2, "article": "3", "lead": "", "text": "(30) days"}]
    assert supported("Within 72 hours. [1] Requests get 30 days. [2]", passages)
    assert supported("خلال ٧٢ ساعة [1]. والرد خلال 30 يوماً [2].", passages)
    assert not supported("Within 72 hours [2].", passages)


def test_a_badly_cited_answer_gets_one_chance_to_be_fixed():
    prompts = []

    def ask(prompt):
        if prompt.startswith("Check an answer"):
            return '{"ok": true}'
        if prompt.startswith("Rewrite"):
            return "notify breach"
        prompts.append(prompt)
        good = "It was rejected" in prompt
        return '{"found": true, "answer": "Within 72 hours%s."}' % (" [1]" if good else "")
    assert answer("leak?", INDEX, ask)["answer"] == "Within 72 hours [1]." and len(prompts) == 2


def test_an_answer_that_twists_the_law_is_sent_back():
    def ask(prompt):
        if prompt.startswith("Check an answer"):
            return '{"ok": false, "fault": "It is the other way round."}'
        return '{"found": true, "answer": "%s [1]."}' % ("Report it" if "the other way round" in prompt else "Hide it")
    assert answer("leak?", INDEX, ask)["answer"] == "Report it [1]."


def test_a_found_clause_brings_its_article():
    from sundew.corpus import load
    index = Index(load())
    found = [(next(c for c in index.chunks if (c.source, c.article) == ("law", "29")), ["keywords"])]
    assert len(whole(found, index)) == sum((c.source, c.article) == ("law", "29") for c in index.chunks) > 1


def test_an_incomplete_answer_is_kept_and_a_wrong_one_is_not():
    def reader(wrong):
        def ask(prompt):
            if prompt.startswith("Check an answer"):
                return '{"ok": false, "wrong": %s, "fault": "x"}' % wrong
            return '{"found": false}' if "It was rejected" in prompt else '{"found": true, "answer": "Report it [1]."}'
        return ask
    assert answer("leak?", INDEX, reader("false"))["answer"] == "Report it [1]."
    assert answer("leak?", INDEX, reader("true"))["answer"] == NOT_FOUND


def test_everyday_arabic_is_put_into_legal_words_first():
    prompts = []

    def ask(prompt):
        prompts.append(prompt[:7])
        if prompt.startswith("Rewrite"):
            return "notify breach"
        return '{"ok": true}' if prompt.startswith("Check") else '{"found": true, "answer": "72 [1]."}'
    assert answer("وش نسوي لو انسرقت", INDEX, ask)["passages"][0]["article"] == "24" and prompts[0] == "Rewrite"
