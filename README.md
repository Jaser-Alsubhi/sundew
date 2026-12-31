# Loophole

Checks a privacy policy against what Saudi Arabia's Personal Data Protection Law (Articles 12 and 13)
asks a company to tell people. Study project, not legal advice.

## Status

| Part | State |
|---|---|
| Website, keyword screen, report download | Works |
| Article and clause splitting, keyword search, link following | Works, tested on the real law |
| Meaning search, re-ranker, AI audit | Written, not yet run against a real model |
| Official law text | The law is loaded (43 articles). The two regulations are not yet. SDAIA refuses downloads from GitHub, so PDFs go in `data/raw/` by hand |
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

Keyword screen on 30 generated policies with planted gaps: see `make score`. In English it catches 88%
of gaps, but only 50% of its "missing" calls are right. The test sentences are our own and simple.
The Arabic score is meaningless for now: one sentence per requirement, written to match the screen.
It is also fooled by 12 of 13 trick sentences that use the right words but say nothing, such as
"All rights reserved". Beating that is the job of the AI audit.
The paste-it-all baseline and the AI audit have not been run yet.

Keyword search puts the right article in the top 3 for only 6 of 13 requirements. Meaning search and
re-ranking have to fix this, and have not been run yet.

## Run

    make setup
    make run
    make test

For the AI check, set `LLM_API_KEY` (see `.env.example`).
