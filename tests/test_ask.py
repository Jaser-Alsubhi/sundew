from loophole.ask import NOT_FOUND, answer
from loophole.corpus import Chunk
from loophole.search import Index

INDEX = Index([Chunk("law", "20", 1, "The controller shall notify any leak of personal data.", []),
               Chunk("law", "29", 1, "Transfer of data outside the Kingdom.", [])])


def model(reply):
    def ask(prompt):
        if prompt.startswith("Rewrite"):
            return "notify leak\npersonal data breach"
        return "1, 0" if prompt.startswith("Order") else reply
    return ask


def test_without_a_model_only_passages_are_returned():
    result = answer("leak of personal data", INDEX)
    assert result["answer"] == "" and result["passages"][0]["article"] == "20"


def test_cited_answer_is_kept():
    result = answer("leak?", INDEX, model('{"found": true, "answer": "You must notify it [1]."}'))
    assert result["answer"] == "You must notify it [1]."


def test_uncited_or_wrongly_cited_answers_are_not_shown():
    for reply in ('{"found": true, "answer": "Trust me."}', '{"found": true, "answer": "Yes [9]."}', "no json"):
        assert answer("leak?", INDEX, model(reply))["answer"] == NOT_FOUND
