# Q1 to Q6: the interview questions

About 530 questions, each with an answer good enough to say out loud. Six people write them at the same time, one share each.

**Yours:** `src/content/questions/<topic>/<skill>.ts` for the skills in your share, `test/content/numbers/<topic>.test.ts`, and your report `docs/reports/q<N>.md`.

| Share | Skills | About |
|---|---|---|
| Q1 | all `acct` (13; `da` has three already, add to it) | 92 |
| Q2 | all `ev`, all `val` (11) | 80 |
| Q3 | all `dcf`, all `lbo` (14) | 98 |
| Q4 | all `ma`, all `mkts` (13) | 80 |
| Q5 | all `energy`, all `founder` (15) | 78 |
| Q6 | all `fit`, all `desk`, all `math` (17) | 105 |

**How many per skill** follows `asks` in `src/core/skills.ts`: 5 means 9 to 11 questions, 4 means 7 or 8, 3 means 5 or 6, 2 means 4 or 5, 1 means 3 or 4. Stop when the skill is covered. A weaker question makes the whole bank weaker.

## How to work

1. Read `docs/handbook.md` in full, especially "How it is written", "Finance, our way" and "Writing a question". Read `src/content/questions/acct/da.ts` and `test/content/questions.test.ts`.
2. Before writing any, list what your share will ask, one line each, for all of your skills together. Check the list for three things: every question a first-round or superday interviewer commonly asks on these topics is there; nothing is asked twice in different words, across skills as well; and it moves from what everybody gets asked to what sorts people. Put the list in your report.
3. Write one file at a time and run `ONLY=<skill id> npx vitest run test/content/questions.test.ts` after each.
4. **Prove the numbers.** Every answer that does arithmetic gets a line in `test/content/numbers/<topic>.test.ts` that works the figures out in code (from `src/finance` when the engine is there, otherwise from the sum itself) and checks that the text says them, using `says` from `test/helpers/says.ts`. An answer with a wrong number is the worst thing we could ship.
5. Look up anything about the world that you are not certain of: accounting rules, tax rules, how a process runs, what a document contains. Prefer the source itself (the SEC, FASB, the IRS, the EIA). List what you checked, with links, in the report. If a rule has changed recently or is due to change, say so in the answer or leave it out.
6. Go back over your first ten questions at the end with fresh eyes. They are usually the weakest.

## What good looks like

- The interviewer's words sound like a person across a table, and vary: some are short ("Why do we add back D&A?"), some set a scene, some push ("Your friend says a higher multiple always means overvalued. Is that right?"), some hand over numbers.
- `short` is what a strong candidate would really say in half a minute. It starts with the answer. It has the numbers. It ends without trailing off. Read it aloud: if you would not say it, rewrite it.
- `full` teaches someone who did not follow, from something they already know, with an example that has numbers. It does not repeat `short` in more words.
- `points` can be ticked off by someone listening. "Says cash rises by $2.5m because of the tax saving" can be ticked; "understands the concept" cannot.
- `trap` is a mistake real people make, and says why it is wrong.
- `follow` is where interviews are won. Ask what a curious or sceptical banker would ask next, and answer it completely.
- `options` on roughly half of them, wherever a multiple-choice version is a fair test. The wrong ones are things people really say.
- Where US GAAP and IFRS differ, or textbooks and practice do, say which one you are giving and mention the other in a clause.
- Nothing that will be wrong next year: no current rates, prices, league tables, tax credits or deal news.
- Do not copy or closely follow any guide, book, website or bank's material. Write from the subject, in our own words and with our own examples.

## Notes for some of the shares

- **Q5, energy.** Houston interviews ask these of people who have not worked in the industry. Assume the reader has never seen a well. `founder` is for someone interviewing with a startup or a venture fund, or running something themselves.
- **Q6, fit.** The person's own answer is what matters, so `short` is an example from an invented student (say so in `full`: "One student's version"), with details as specific as a real one; `full` explains what the interviewer is listening for, how to build your own, and what to avoid; `points` mark the shape of any good answer. Never write a story for people to pass off as theirs. Include the hard ones (a low grade, no finance experience, a school the bank does not visit, a business that was sold, "why not consulting?", "what is your weakness?") and what they should ask back. Avoid advice that is really a cliche.
- **Q6, desk and math.** `desk` covers what the job is, the documents, spreadsheet habits, email and networking calls. `math` questions are asked out loud in an interview: estimates, odds, quick percentages, a brain teaser with one defensible answer. Compute those answers in the numbers test, by brute force where you can.
