import json

from sundew.court import draft
from sundew.library import Library, build

LAW = build([{"id": "w", "title": "نظام العمل", "info": "الحالة\nساري", "items": [{"k": "article", "c": "", "h": ["المادة التسعون :"], "t": "يجب دفع أجر العامل بالعملة الرسمية للبلاد مرة كل شهر على الأقل."}]}])
STORY = "عملت لدى الشركة منذ 2025 براتب 8,000 ريال، ولم تدفع راتب شهر مارس رغم مطالبتي لها أكثر من مرة كتابة."


def test_a_draft_keeps_to_the_story_and_to_the_words_of_the_law():
    def ask(prompt):
        if "Titles" in prompt:
            return json.dumps({"search": ["دفع أجر العامل"], "laws": [1]})
        return json.dumps({"subject": {"ar": "مطالبة بأجر", "en": "Unpaid wages"}, "missing": ["كشف الحساب"],
                           "facts": [{"ar": "يعمل المدعي براتب 8,000 ريال.", "en": "The claimant earns 8,000 riyals."}, {"ar": "لم تُدفع 50,000 ريال.", "en": "50,000 unpaid"}],
                           "grounds": [{"passage": 1, "quote": "يجب دفع أجر العامل بالعملة الرسمية للبلاد مرة كل شهر", "ar": "تأخر الأجر مخالفة.", "en": "x"},
                                       {"passage": 1, "quote": "للعامل تعويض مضاعف عن التأخير", "ar": "مختلق", "en": "x"}, {"passage": 9, "quote": "يجب دفع أجر العامل", "ar": "x"}],
                           "requests": [{"ar": "إلزام المدعى عليها بدفع 8,000 ريال.", "en": "Pay 8,000 riyals."}]})
    made = draft("claim", STORY, "دفع راتبي", Library(LAW), ask)
    assert len(made["facts"]) == 1 and made["dropped"] == 1 and len(made["requests"]) == 1  # 50,000 was never in the story
    assert [g["article"] for g in made["grounds"]] == ["المادة التسعون"] and made["missing"] == ["كشف الحساب"]
    assert draft("reply", STORY, "", Library(LAW), lambda _: "?")["facts"] == []
