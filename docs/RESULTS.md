# Test results

Written by `python -m sundew.report` from [`data/scores.json`](../data/scores.json). How the tests work is explained in [HOW_IT_WORKS.md](HOW_IT_WORKS.md#testing).

## Checking policies

Each cell shows the share, the count and the 95% range. For *good items wrongly flagged*, lower is better.

| | Missing items caught | Trick sentences caught | Illegal promises caught | Good items wrongly flagged | Reported conflicts that were real |
|---|---|---|---|---|---|
| Word check, no AI | 87% (78/90, 78%–92%) | 63% (57/90, 53%–73%) | 8% (5/60, 4%–18%) | 72% (215/300, 66%–76%) | 100% (5/5, 57%–100%) |
| Word check, no AI, Arabic | 76% (68/90, 66%–83%) | – | 0% (0/60, 0%–6%) | 67% (260/390, 62%–71%) | – |

## Finding the right article

Forty questions, each with an article known to answer it.

| | First | In first 3 | In first 8 |
|---|---|---|---|
| Keywords only | 35% (14/40, 22%–50%) | 42% (17/40, 28%–58%) | 50% (20/40, 35%–65%) |
| Keywords with the glossary | 68% (27/40, 52%–80%) | 72% (29/40, 57%–84%) | 78% (31/40, 62%–88%) |
| Keywords with the glossary, Arabic questions | 90% (9/10, 60%–98%) | 90% (9/10, 60%–98%) | 90% (9/10, 60%–98%) |

## The live site, 2027-01-01

Tested from outside like any visitor. Half the replies took under 1.7 seconds.

| | Missing items caught | Trick sentences caught | Illegal promises caught | Good items wrongly flagged | Reported conflicts that were real |
|---|---|---|---|---|---|
| English | 97% (29/30, 83%–99%) | 83% (25/30, 66%–93%) | 80% (16/20, 58%–92%) | 18% (18/100, 12%–27%) | 100% (16/16, 81%–100%) |
| Arabic | 87% (13/15, 62%–96%) | – | 80% (8/10, 49%–94%) | 8% (5/65, 3%–17%) | 100% (8/8, 68%–100%) |

| Questions | |
|---|---|
| Right, with the right article | 80% (32/40, 65%–90%) |
| Answered at all | 82% (33/40, 68%–91%) |
| Refused when the law has no answer | 100% (10/10, 72%–100%) |
