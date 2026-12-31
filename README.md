# Loophole

Checks a privacy policy against what Saudi Arabia's Personal Data Protection Law (Articles 12 and 13)
asks a company to tell people. Study project, not legal advice.

## Status

| Part | State |
|---|---|
| Website, keyword screen, report download | Works |
| Article and clause splitting, keyword search, link following | Works, tested on invented text only |
| Meaning search, re-ranker, AI audit | Written, not yet run against a real model |
| Official law text | Not loaded. SDAIA refused the automatic download from GitHub, so the PDFs go in `data/raw/` by hand |
| Arabic sources, guidelines | Not started |

## Score so far

Keyword screen on 30 generated policies with planted gaps: see `make score`. In English it catches 88%
of gaps, but only 50% of its "missing" calls are right. The test sentences are our own and simple.
The Arabic score is meaningless for now: one sentence per requirement, written to match the screen.
The paste-it-all baseline and the AI audit have not been run yet.

## Run

    make setup
    make run
    make test

For the AI check, set `LLM_API_KEY` (see `.env.example`).
