# Loophole

Checks a privacy policy against what Saudi Arabia's Personal Data Protection Law (Articles 12 and 13)
and Article 4 of its Implementing Regulation ask a company to tell people: 16 requirements. Study
project, not legal advice.

## Status

| Part | State |
|---|---|
| Website, keyword screen, report download | Works |
| Article and clause splitting, keyword search, link following | Works, tested on the real law |
| Meaning search, re-ranker, AI audit | Written, not yet run against a real model |
| Official law text | Loaded: the law (43 articles), the Implementing Regulation (38) and the Transfer Regulation v2.0 (9). SDAIA refuses downloads from GitHub, so PDFs go in `data/raw/` by hand |
| Arabic sources, guidelines | Not started |

## How it works

```mermaid
flowchart LR
  P[Privacy policy] --> R[Hide personal details]
  R --> A[Audit each requirement]
  L[Official law text] --> S[Keyword and meaning search] --> K[Re-rank and follow links] --> A
  A --> Q[Is the quote really in the policy?] --> C[Second check] --> F[Findings]
```

## Score so far

Keyword screen on 30 generated policies with planted gaps (`make score`). In English it catches 85%
of gaps, but only 46% of its "missing" calls are right. The test sentences are our own and simple.
The Arabic score means little: one sentence per requirement, written to match the screen.
It is also fooled by 14 of 16 trick sentences that use the right words but say nothing. Beating that
is the job of the AI audit, which has not been run yet, and neither has the paste-it-all baseline.

Keyword search alone puts the right article in the top 3 for only 8 of 16 requirements, so the audit
always sends each requirement's own article to the model and uses search only for extra context.
Meaning search and re-ranking have not been run.

One check makes two model calls (judge all requirements, then challenge every "met").

The Implementing Regulation PDF ends with the older transfer rules. The loader drops them because
version 2.0 (August 2024) replaced them.

## On the site

Each finding links to the full article. `/scores` shows the results above from `data/scores.json`,
and a wrong finding can be reported as a GitHub issue.

## Run

    make setup
    make run
    make test

For the AI check, set `LLM_API_KEY` (see `.env.example`).
