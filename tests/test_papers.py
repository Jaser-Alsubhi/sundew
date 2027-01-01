import json

from sundew.case import case
from sundew.translate import missing, translate, veil


def test_translation_hides_people_and_keeps_numbers():
    text = "يلتزم الطرف الأول بدفع 9,000 ريال خلال 30 يوماً إلى 0551234567.\nينتهي العقد في 2027."
    seen = []

    def ask(prompt):
        seen.append(prompt)
        if "earlier try" in prompt:
            return json.dumps({"2": "The contract ends in 2027."})
        return json.dumps({"1": "The first party shall pay 9,000 riyals within thirty days to ⟦1⟧.", "2": "The contract ends next year."})
    result = translate(text, ask)
    assert result["to"] == "en" and not any("0551234567" in p for p in seen)
    assert result["parts"][0]["to"].endswith("to 0551234567.") and result["parts"][0]["lost"] == []
    assert result["parts"][1]["to"] == "The contract ends in 2027." and result["parts"][1]["lost"] == []


def test_a_lost_number_is_shown_not_hidden():
    result = translate("Pay within 45 days.", lambda _: json.dumps({"1": "ادفع قريباً."}))
    assert result["to"] == "ar" and result["parts"][0]["lost"] == ["45"]
    assert translate("Pay within 45 days.", lambda _: "no")["parts"][0] == {"from": "Pay within 45 days.", "to": "", "lost": ["all"]}
    assert missing("١٥ يوماً", "خمسة عشر يوماً") == ["١٥"] or missing("15 days", "خمسة عشر يوماً") == []
    assert veil("a@b.com and 0551234567")[0] == "⟦1⟧ and ⟦2⟧"


def test_a_case_keeps_only_facts_the_papers_show():
    papers = "On 3 March the owner wrote: I received the full rent for the year. On 9 May he asked for it again."
    reply = json.dumps({"about": "A tenant and an owner disagree over rent.", "gaps": ["The bank transfer"], "against": [{"say": "It was for last year", "reply": "No answer in these papers"}],
                        "facts": [{"fact": "The rent was paid", "when": "3 March", "quote": "I received the full rent for the year", "strength": "strong"},
                                  {"fact": "There were witnesses", "quote": "two witnesses saw the payment", "strength": "strong"}]})
    result = case(papers, lambda _: reply)
    assert [f["fact"] for f in result["facts"]] == ["The rent was paid"] and result["gaps"] and result["against"]
    assert case(papers, lambda _: "?") == {"about": "", "facts": [], "gaps": [], "against": []}


def test_every_page_opens_in_both_languages_with_and_without_the_library(monkeypatch):
    from fastapi.testclient import TestClient

    from sundew import library
    from web import app as web
    law = {"id": "w", "title": "نظام العمل", "info": "الحالة\nساري", "items": [{"k": "article", "c": "", "h": ["المادة الأولى :"], "t": "يسمى هذا النظام نظام العمل."}]}
    for laws in (library.Library([]), library.Library(library.build([law]))):
        monkeypatch.setattr(library, "load", lambda *_, laws=laws: laws)
        monkeypatch.setattr(library, "OPEN", library.DATA)
        for name in ("numbers", "fields"):
            getattr(getattr(web, name), "cache_clear", lambda: None)()
        client = TestClient(web.app)
        for path in set(web.PAGES) - {"account", "team"}:
            for prefix in ("", "/ar"):
                assert client.get(f"{prefix}/{path}" if path else prefix or "/").status_code == 200, (prefix, path)
    web.numbers.cache_clear()
    getattr(web.fields, "cache_clear", lambda: None)()
