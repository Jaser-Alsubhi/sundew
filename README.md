<p align="center"><a href="https://sundew.onrender.com/demo"><img src="docs/demo.webp" alt="Sundew reads a contract, marks five illegal lines and fixes them" width="100%"></a><br><a href="https://sundew.onrender.com/demo"><b>Watch the demo</b></a> (80 seconds, with sound)</p>

<p align="center">
<a href="https://github.com/Jaser-Alsubhi/sundew/actions/workflows/ci.yml"><img src="https://github.com/Jaser-Alsubhi/sundew/actions/workflows/ci.yml/badge.svg" alt="Tests"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-c5dc5c" alt="MIT licence"></a>
</p>

**Know where you stand.** Sundew holds a contract, a policy, a message or a question up against Saudi law, in Arabic and English, and shows the exact line it relies on.

**[Try it](https://sundew.onrender.com)** · [Case study](docs/CASE_STUDY.md) · [How it works](docs/HOW_IT_WORKS.md) · [Test results](docs/RESULTS.md) · [Its mistakes](https://sundew.onrender.com/prove-us-wrong)

<table><tr>
<td width="50%"><img src="docs/contract.png" alt="A job contract with its unlawful lines marked"></td>
<td width="50%"><img src="docs/talk.png" alt="A question asked aloud in Arabic, answered with its article"></td>
</tr><tr><td align="center">A contract, with the traps marked</td><td align="center">A question asked aloud, in Arabic</td></tr></table>

It reads 550+ laws and regulations in force, 18K+ articles, with every amendment. Nobody needs an account and no document is kept.

| | |
|---|---|
| **Before you sign** | Contract check with a corrected copy back, Arabic against English, what if, what is missing, a clause writer, a signing room |
| **When something happens** | Talk to it out loud, a plan from your own words, is this true, scam check, chat to evidence, court papers, should I sue, deadlines, letters, practice for a hard talk |
| **Your job** | What you have earned so far, two job offers compared, end of service, take-home pay |
| **Running a company** | Health check, business guide, 50 contracts at once, a handbook people can ask, city fines, privacy policy tools |
| **The laws** | The whole library, any law on any past date, what changed for you |
| **Anywhere** | Word add-in, Chrome extension, phone app, AI assistants through MCP, API, command line and a [GitHub Action](action.yml) |

About half of it uses no AI at all. Dates, money and deadlines are worked out by ordinary code, in the browser, and tested against cases done by hand.

## Why it is hard

Paste a contract into a chatbot and it sounds right. It is often wrong, and nobody can tell where. Four ideas do most of the work:

- **Quotes are checked by code, not by the model.** For every finding the model copies the words it relies on. If they are not in the contract, or not in the law, the finding is dropped.
- **Every sentence gets its own search.** A contract in English shares no word with a law in Arabic, so each clause is first put into the words an article would use.
- **A second reader argues with the first.** It removes what the law allows, adds what was passed over, and repairs a suggested fix that is still unlawful.
- **It refuses.** When no article settles a question, it says so.

The name comes from a plant that ignores rain and curls around real food.

## How it works

```mermaid
flowchart LR
  D[Contract or question] --> H[Hide personal details]
  H --> P[Pick the laws,<br>write Arabic searches]
  P --> S[(550+ laws<br>18K+ articles)]
  S --> J[Judge every sentence]
  J --> A[Second reader<br>argues back]
  A --> Q[Check every quote<br>and number by code]
  Q --> F[Findings, each with<br>its article]
```

| Part | File |
|---|---|
| The law library, search and contract check | [`library.py`](sundew/library.py) |
| Old wordings and amendments | [`past.py`](sundew/past.py) |
| Plans, clauses, evidence, scams, practice | [`desk.py`](sundew/desk.py) |
| Rumours, and Arabic against English | [`claim.py`](sundew/claim.py) |
| Court papers | [`court.py`](sundew/court.py) |
| Privacy policies, article by article | [`audit.py`](sundew/audit.py) [`conflicts.py`](sundew/conflicts.py) |
| Money, dates and signatures, in the browser | [`web/static/*.calc.js`](web/static) |
| Hiding personal details | [`safety.py`](sundew/safety.py) |

## Results

Exam on the whole library, 1 January 2027: **34 of 34** questions answered with the right article, and **6 of 6** that the law does not answer were refused. The questions are in [`questions.json`](data/library/questions.json).

<!-- duel -->
The same questions and the same three bad contracts, given to Sundew and to the same AI with no law in front of it. Both were asked to name the article ([`duel.py`](sundew/duel.py)).

| | Right answer | And the right article | Unlawful terms caught, with the article |
|---|---|---|---|
| **Sundew** | 33 of 34 | **32 of 34** | **12 of 14** |
| The same AI on its own | 31 of 34 | 12 of 34 | 8 of 14 |

The plain AI often knows the answer. In 19 of its 31 right answers, though, the article it gives is wrong or missing. We wrote the questions and contracts ourselves, and this was a separate run from the 34 of 34 exam: the model does not answer identically twice.
<!-- /duel -->

The privacy check has its own, harder test:

<!-- scores -->
| | Missing items caught | Trick sentences caught | Illegal promises caught | Good items wrongly flagged |
|---|---|---|---|---|
| Word check, no AI | 87% | 63% | 8% | 72% |

Only the word check, which uses no AI, has been measured on this test so far. The AI rows appear once they have really been run.
<!-- /scores -->

## Run it

```sh
git clone https://github.com/Jaser-Alsubhi/sundew && cd sundew
make setup
make run        # http://localhost:8000
make test       # no key needed
```

Everything without AI works at once. For the rest, get a [Gemini key](https://aistudio.google.com/apikey) and set it as `LLM_API_KEY`. With Docker: `docker build -t sundew . && docker run -p 8000:8000 -e LLM_API_KEY sundew`. The API is described at `/api/docs`.

## Limits

- The library holds laws and some regulations. Most ministry rules and all court rulings are missing.
- The exam has 40 questions. That is enough to catch a bad change, not enough to promise a rate.
- The AI has a daily limit. When it is used up, the tools without AI keep working.
- It is not legal advice, and it has no connection to any authority.

## Licence

Code: [MIT](LICENSE). The laws are public texts from the Bureau of Experts, Balady and SDAIA.
