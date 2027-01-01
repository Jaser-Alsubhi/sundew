# How Sundew works

This page explains the choices, including the ones that did not work at first.

## Reading the law

The official PDFs are untidy: headings broken over two lines, list numbers in full-width characters, footers inside sentences, and one article heading that comes out as `!"#$%&'()*(`. The Implementing Regulation file also ends with old transfer rules that were replaced in August 2024. The loader notices article numbers going backwards and stops there. Tests check that all 43, 38 and 9 articles are read once.

**One clause, one passage.** "a) Upon Data Subject's request." is a real clause and useless alone. So each passage carries its article title and the sentence it hangs from: *"The Controller shall destroy the Personal Data in any of the following cases: a) Upon Data Subject's request."* That whole line is what gets searched.

## Search

- **Keywords.** BM25 with light stemming. A hand-made glossary of about 190 entries maps everyday words, and Arabic ones, to the law's terms: "leak" and «تسرب» to *breach*, "fine" to *penalty*. A glossary word counts for 0.6 of a word the user typed.
- **Meaning.** Gemini embeddings, 768 numbers per passage, compared by cosine. They work across Arabic and English.
- **Merging.** Reciprocal rank fusion, so neither score has to be put on the other's scale.
- **Links.** When an article says "subject to Article 16 of the Law", the linked article comes along. Links from a regulation to the law go to the law, not to the regulation's own article with the same number.

## What is missing

The sixteen requirements come from Articles 12 and 13 of the law and Article 4 of the Implementing Regulation. They are fixed, so there is no point in searching for them: the model always gets those three articles. This was a deliberate step back from "RAG for everything".

One call judges all sixteen and must quote the policy. Ordinary code then looks for the quote in the policy. Layout and punctuation may differ, words may not. A quote that is not there turns the finding into "could not tell".

## What the law forbids

Here search is essential, because a bad promise can touch any of 90 articles.

1. **Written rules.** Sixteen patterns for well known problems, in both languages, each tied to a sentence of the law. A test checks that every one of those sentences is really in the law. They know the limits (30 days, 72 hours) and are not fooled by "we never sell your data".
2. **The model.** Every sentence of the policy is a query. The best passages go to the model, together with the clauses behind the written rules, because those forbid the commonest mistakes. An early version without them missed an Arabic clinic that used medical data for offers: Article 26 says "sensitive data" and never "medical". It must quote the policy and the law, and both quotes are checked.

## The second reading

A separate call gets the first result and tries to break it:

- quotes marked as covered that do not really tell the reader anything
- items marked as missing that are somewhere in the policy
- conflicts that are not conflicts

What both readings agree on is shown as confirmed. When they disagree the item is shown as vague, or as something to check yourself.

## Questions

A question is searched both ways, the ten best passages and the articles they point to go to the model, and the model answers. Rewriting the question in legal wording and re-ranking the passages are also built, but each adds a slow model call, so they stay off unless the tests show they earn it. The answer is shown only if every sentence cites a passage it was given, and every figure in a sentence appears in the passage it cites. Otherwise Sundew says the law loaded here does not answer it.

## Safety

- The policy is treated as data. It sits between markers, and those markers are removed if a policy contains them.
- Invisible characters, which can hide instructions, are stripped. Wording that looks like instructions to an AI is shown to the user.
- Emails, phone numbers, ID, card and bank account numbers are replaced before anything is sent to the model.
- Texts are never logged or stored. The log has the mode and the seconds.

## Speed and bad days

The free model is sometimes overloaded, and one call can take over a minute.

- The written rules answer at once, so the page shows their findings while the model is still reading.
- If the main model fails or takes more than 15 seconds, a second and then a third start alongside it, and the first answer wins. The tests never do this, so a score always belongs to one model.
- If none answers, the visitor gets the word check and is told so.
- The embeddings of the law are kept in the repository. Making them takes six minutes on the free tier, and the host forgets everything when it sleeps.

## Testing

The test writes policies whose faults are known. In each, three items are missing, three are replaced by trick sentences ("You can withdraw cash at any branch"), two illegal promises are planted, and three lawful look-alikes are added ("We answer data requests within ten working days").

Sentences marked `tuning` were used while building. Every published score comes from the others. The glossary and the rules were written by the same person as the questions, so their results are a little kinder than a stranger's questions would be.

The baseline is the strongest simple alternative: the same model gets the whole law and the whole policy in one prompt. Parts are also switched off one at a time to see what each is worth. Shares have 95% Wilson ranges, because the tests are small.

## Known weak spots

- Policies longer than 60,000 characters are cut, and the site says so.
- Scanned PDFs have no text to read.
- The English translation of the law is loose in places. Article 4(5) says "when such Personal Data is no longer needed by Data Subject", where the meaning is clearly the controller.
