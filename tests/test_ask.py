from sundew.ask import NOT_FOUND, NOT_FOUND_AR, answer, supported
from sundew.corpus import Chunk
from sundew.search import Index

INDEX = Index([Chunk("regulation", "24", 1, "The controller shall notify any breach within (72) hours.", []),
               Chunk("law", "29", 1, "Transfer of data outside the Kingdom.", [])])


def model(reply):
    def ask(prompt):
        if prompt.startswith("Rewrite"):
            return "notify breach\npersonal data breach"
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
        prompts.append(prompt)
        good = "It was rejected" in prompt
        return '{"found": true, "answer": "Within 72 hours%s."}' % (" [1]" if good else "")
    assert answer("leak?", INDEX, ask)["answer"] == "Within 72 hours [1]." and len(prompts) == 2
