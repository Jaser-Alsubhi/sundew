from sundew import llm


def test_a_groq_key_is_enough(monkeypatch):
    for name in ("SECOND_AI_NAME", "SECOND_AI_MODELS", "SECOND_AI_URL"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("SECOND_AI_KEY", "gsk_test")
    assert llm.second_name() == "Groq" and llm._second()[0] == "openai/gpt-oss-120b"


def test_long_articles_are_shortened_but_the_question_stays():
    prompt = "Rules\nPassages:\n" + "".join(f"[{n}] " + "x" * 4000 + "\n" for n in range(1, 9)) + "Question: how long?\nReply with JSON only"
    fitted = llm._fit(prompt)
    assert len(fitted) <= llm.ROOM + 100 and "Question: how long?" in fitted and "[8] " in fitted
