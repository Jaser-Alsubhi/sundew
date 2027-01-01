# Case study: a legal assistant that shows its proof

**Problem.** In Saudi Arabia a contract is often in two languages, the law is in Arabic, and the person signing has one evening to read it. A chatbot will happily check it for them. It will also invent an article number, and they have no way to notice.

**Goal.** Anyone can hold a document up against Saudi law and see the exact words each answer rests on. Free, in Arabic and English, with nothing stored.

## What I built

- A library of 568 laws and regulations in force, 18,284 articles, each with its amendments and the day they took effect.
- A contract checker that returns the document with fixes as tracked changes, on the site and inside Microsoft Word.
- 48 tools on top. Roughly half use no AI.

## Decisions that mattered

**Code checks the model.** The model may say anything. What reaches the screen is only what code could find, word for word, in the law or the document. A number the source does not contain removes the sentence. This one rule is why the site can refuse.

**One search per clause.** My first contract checker asked the model for five searches for the whole contract. On a job contract with seven planted problems it found four, and missed a five-year worldwide non-compete. The contract was in English and the laws are in Arabic, so the clause had nothing in common with its article. Now each sentence is first rewritten into the words an article would use. The same contract gives seven out of seven.

**A second reader.** The first version suggested 21 days of leave after five years of service. The law says 30, in the same article, one line further down. A second pass now gets the first list and has to attack it: what does the law allow after all, what was passed over, which fix is still unlawful.

**No AI where a rule will do.** End of service pay, court fees and Hijri deadlines are ordinary functions with tests. A signature is checked with cryptography. A fake Absher address is caught by a rule, which no message can talk its way around.

**Doing the slow work first.** The free server has a tenth of a processor. Opening the library made the first page so heavy that the host's health check gave up and restarted the site in a loop. I found one function preparing the same 568 titles 21 times over, cut that work from 1.2 seconds to 0.03, and moved the rest to before the site opens its door.

## Results

<!-- duel -->
The same questions and the same three bad contracts, given to Sundew and to the same AI with no law in front of it. Both were asked to name the article ([`duel.py`](../sundew/duel.py)).

| | Right answer | And the right article | Unlawful terms caught, with the article |
|---|---|---|---|
| **Sundew** | 33 of 34 | **32 of 34** | **12 of 14** |
| The same AI on its own | 31 of 34 | 12 of 34 | 8 of 14 |

The plain AI often knows the answer. In 19 of its 31 right answers, though, the article it gives is wrong or missing. We wrote the questions and contracts ourselves, and this was a separate run from the 34 of 34 exam: the model does not answer identically twice.
<!-- /duel -->

- 34 of 34 exam questions answered with the right article, and 6 of 6 that the law does not answer were refused.
- No false alarm on two fair contracts.
- Its mistakes are public, with what each one changed: [Prove us wrong](https://sundew.onrender.com/prove-us-wrong).

## What I would do with more time

- Court rulings and ministry rules. They need permission from the ministries first.
- A bigger exam, written by someone other than me. I wrote the questions, so the score flatters the system.
- A paid model, so that the daily limit goes away.

## Built with

Python, FastAPI, plain JavaScript, PostgreSQL, Gemini, GitHub Actions, Docker and Render. Built by [Jaser Alsubhi](https://jaser-alsubhi.vercel.app).
