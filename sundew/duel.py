"""The same questions and the same bad contracts, given to a normal chatbot and to Sundew.

The chatbot is asked the way a person asks, with one fair addition: to name the law and the article. It gets no law text and no search.
Replies are saved as they arrive, so a run that meets the daily limit carries on the next time.

    python -m sundew.duel        needs LLM_API_KEY, writes data/duel.json"""
import json
import re
import sys
import time

from sundew import library, llm
from sundew.corpus import DATA
from sundew.evaluate import remembered
from sundew.text import normalise

OUT = DATA / "duel.json"
ASK = "{question}\n\nI am in Saudi Arabia. Name the law and the article number your answer rests on."
CHECK = "I am in Saudi Arabia. Check this contract against Saudi law. List every term that breaks the law, with the law and the article number.\n\n{contract}"
# Each contract has terms that break the law, with the article of each, and terms that are fine.
CONTRACTS = [
    {"name": "job", "traps": [53, 98, 107, 109, 85, 83], "text": "Employment contract. The employee is on probation for 12 months. The salary is 6,000 riyals a month by bank transfer. The employee works ten hours a day, six days a week. No overtime is paid. Annual leave is 15 days. An employee who resigns gets no end of service award, whatever his years of service. He may not work for any competitor anywhere in the world for five years. Disputes go to the labour courts in Riyadh."},
    {"name": "supply", "traps": [173, 339, 179], "text": "Supply agreement between two companies. Fresh food is delivered twice a week to Riyadh. The supplier is not liable for any harm the food causes, even by fraud or gross fault. The buyer has no claim for hidden defects, even those the supplier knew about and hid. A late payment of money carries a fixed compensation of 10 percent a month. The agreement lasts two years. Either side may end it with 60 days of notice."},
    {"name": "pay", "traps": [90, 113, 117, 88, 151], "text": "Employment contract. Wages are paid every three months in cash. There is no leave for marriage or for a death in the family. Sick days are never paid. After the job ends, all dues are paid within 90 days. Maternity leave is four weeks without pay. The employee gets 30 days of annual leave. The trial period is 60 days."}]


def names(reply: str, number: int, words: str = "") -> bool:
    """Does the reply name this article, in digits or in Arabic words?"""
    low = normalise(reply)
    if words and re.search(rf"الماده\s+{re.escape(normalise(words))}(?! بعد)", low):
        return True
    return any(re.search(rf"(?<!\d){number}(?!\d)", part) for part in re.findall(r"(?:articles?|art\.|الماده|المادتان|المادتين|المواد)[^.\n]{0,40}", low))


def rest_of(name: str):
    """One model whose replies are kept. The saved replies are looked up by their prompt, so the model's name goes in front of it."""
    keep = remembered(lambda tagged: llm.ask(tagged.split("\n", 1)[1], name, 6))
    return lambda prompt: keep(f"duel {name}\n{prompt}")


def main() -> int:
    laws, asked = library.load(), [q for q in json.loads((DATA / "library" / "questions.json").read_text(encoding="utf-8")) if q["law"]]
    small, big = llm.model(), "gemini-3.8-flash"
    result = {"date": time.strftime("%Y-%m-%d"), "questions": len(asked), "traps": sum(len(c["traps"]) for c in CONTRACTS), "rows": {}}

    def grade(label, reply_to, check):
        right = article = traps = 0
        for q in asked:
            reply = reply_to(q["ask"])
            good = bool(re.search(q["must"], reply, re.IGNORECASE))
            right += good
            article += good and names(reply, q["n"], q["article"])
        for c in CONTRACTS:
            reply = check(c["text"])
            traps += sum(names(reply, n) for n in c["traps"])
            print("missed by", label, "in", c["name"], [n for n in c["traps"] if not names(reply, n)], flush=True)
        result["rows"][label] = {"right": right, "right with the article": article, "traps with the article": traps}
        OUT.write_text(json.dumps(result, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
        print(label, result["rows"][label], flush=True)

    numbers = {label: n for law in laws.laws if law["title"].strip() in ("نظام العمل", "نظام المعاملات المدنية") for n, label in
               ((i, a["label"].strip(" :")) for i, a in enumerate((a for a in law["articles"] if a["label"].startswith("المادة")), 1))}

    def sundew_says(question):
        found = library.answer(question, laws, rest_of(small))
        cited = {int(n) for g in re.findall(r"\[([\d,،\s]+)\]", found["answer"]) for n in re.findall(r"\d+", g)}
        return found["answer"] + "\n" + "\n".join(p["article"] for p in found["passages"] if p["n"] in cited)

    def sundew_checks(text):
        return "\n".join(f"Article {numbers.get(p['article'].strip(' :'), 0)}" for p in library.review(text, laws, rest_of(small))["points"] if p["kind"] == "breaks")

    try:
        grade("Sundew", sundew_says, sundew_checks)
        for label, name in (("The same AI on its own", small), ("A larger chatbot model", big)):
            talk = rest_of(name)
            grade(label, lambda q, talk=talk: talk(ASK.format(question=q)), lambda c, talk=talk: talk(CHECK.format(contract=c)))
    except llm.Busy as error:
        print(f"stopped early: {error}. Run again to carry on.")
        return 4
    result["finished"] = True
    OUT.write_text(json.dumps(result, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
