<p align="center"><img src="docs/banner.png" alt="Sundew" width="100%"></p>

<p align="center">
<a href="https://github.com/Jaser-Alsubhi/sundew/actions/workflows/ci.yml"><img src="https://github.com/Jaser-Alsubhi/sundew/actions/workflows/ci.yml/badge.svg" alt="Tests"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-c5dc5c" alt="MIT licence"></a>
</p>

Sundew checks a privacy policy against Saudi Arabia's Personal Data Protection Law, in Arabic and English. It answers two questions:

1. **What did the policy leave out?** Sixteen things the law requires a policy to say.
2. **What does it promise that the law forbids?** For example, "we reply within 90 days" when the limit is 30.

Give it a website, a file, a photo or the text. It can also write a corrected draft for you to finish.

Around that sits a small kit:

| | |
|---|---|
| **Says vs does** | Opens a website, finds its policy, and lists the trackers, forms and cookies the policy never mentions |
| **Policy writer** | Turns a few answers into a full policy, in Arabic or English, and checks it |
| **Letters** | Resignation, late salary, end of service pay, refunds and data requests, each with the article behind it |
| **End of service calculator** | What a worker is owed on leaving, step by step. Runs in the browser and is tested against cases worked out by hand |
| **Job contract builder** | Writes the contract in Arabic and English, and warns at once when a term breaks the Labour Law |
| **Compare two contracts** | Point by point, quoting both. A point with an invented quote is dropped |
| **What now, and deadlines** | The steps to take when something goes wrong, and the legal dates, saved to a calendar |
| **Data leaked?** | A 72 hour clock, the notice to SDAIA and the message to the people affected |
| **Does reject mean reject?** | A Chrome extension that watches which trackers a site calls before you answer its cookie banner, and after you say no |
| **What did they change?** | A policy today against the copy the Internet Archive kept a year ago |
| **Check an app** | The privacy label in the store against the policy |
| **Data map, risk assessment** | The two records the law asks companies to write |
| **Ask Sundew** | An assistant on every page that answers from the law or says it cannot. You can talk to it, and it can read its answer aloud |
| **Anywhere** | Chrome extension, phone app with Share, AI assistants through MCP, command line, API and a [GitHub Action](action.yml) |
| **Law watch** | Looks at the official documents every week and opens an issue when one changes. SDAIA's site often refuses GitHub's servers, and then it only says so |

Every result comes with the exact sentence from the policy and the article behind it. You can also ask the law a question and get an answer with sources.

**[Try it](https://sundew.onrender.com)** · [How it works](docs/HOW_IT_WORKS.md) · [Test results](docs/RESULTS.md)

![A checked policy: the logo turns into the result](docs/result.png)

## Why it is hard

The easy version of this pastes a policy into a chatbot. It sounds right and is often wrong, and nobody can tell which parts. Three ideas do most of the work here:

- **Quotes are checked by code, not by the model.** For every finding the model must copy the words it relies on. If those words are not in the policy, or not in the law, the finding is dropped.
- **Every sentence of the policy is a search query.** That is how a promise in one paragraph meets the one clause, out of 495, that forbids it.
- **A second reading argues against the first, in both directions.** It attacks what was marked as covered and looks for what was marked as missing. Only what survives is shown as confirmed, and a third reading settles the disputes.

The name comes from a plant that ignores rain and curls around real food.

## How it works

```mermaid
flowchart LR
  P[Policy] --> H[Hide personal details,<br>flag planted instructions]
  H --> J[Judge 16 requirements]
  H --> C[Look for forbidden promises]
  R[16 written rules] --> C
  L[(Law and 2 regulations<br>495 clauses)] --> S[Keyword + meaning search,<br>merged]
  S --> C
  L --> J
  J --> Q[Check every quote<br>against the source]
  C --> Q
  Q --> A[Second reading<br>argues back]
  A --> F[Findings with<br>confidence]
```

| Part | What it does | File |
|---|---|---|
| Reading the law | One passage per clause. Each carries its article title and the sentence it hangs from | [`corpus.py`](sundew/corpus.py) |
| Search | BM25 with an Arabic and English glossary, embeddings, reciprocal rank fusion, links between articles, optional re-ranking | [`search.py`](sundew/search.py) |
| Missing items | One call judges all sixteen. Quotes are checked, then challenged | [`audit.py`](sundew/audit.py) |
| Forbidden promises | Written rules plus a model that must quote both sides | [`conflicts.py`](sundew/conflicts.py) |
| Questions | Finds clauses, reads whole articles. Every sentence needs a source, and a second call checks the meaning | [`ask.py`](sundew/ask.py) |
| Websites | Opens public pages safely, finds the policy, compares it with the page's own code | [`page.py`](sundew/page.py) [`site.py`](sundew/site.py) |
| For AI assistants | The same three tools over the Model Context Protocol | [`mcp.py`](web/mcp.py) |
| Safety | Hides emails, phones, IDs, cards and IBANs. Removes invisible characters | [`safety.py`](sundew/safety.py) |
| Testing | Planted faults, trick sentences, look-alikes, baselines | [`evaluate.py`](sundew/evaluate.py) |

## Results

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
```

It works without a key, using the word check and the written rules. For the full check, get a free [Gemini key](https://aistudio.google.com/apikey) and put it in the environment as `LLM_API_KEY`.

```sh
make test       # the tests, no key needed
make score      # what can be measured without AI
make score-ai   # everything, needs a key
python -m sundew check shop.sa        # from the command line
```

With Docker: `docker build -t sundew . && docker run -p 8000:8000 -e LLM_API_KEY sundew`

The API is described at `/api/docs` on the running site.

## Limits

- It reads what a policy says. It cannot know what a company does.
- It uses SDAIA's official English text. The Arabic original is the binding one.
- It does not cover sector rules (central bank, health, telecoms).
- The test sentences are written by hand and shorter than real policies.
- It is not legal advice, and it has no connection to SDAIA.

## Licence

Code: [MIT](LICENSE). The legal texts in `data/raw` are published by SDAIA.
