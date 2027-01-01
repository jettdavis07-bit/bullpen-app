# Who is doing what

**The plan for what comes next is in `docs/HANDOFF.md`** (parts H1 to H6). This page lists the reviews that are still open, and what is done.

**Done** is merged into `main`. **Claude** means Claude is on it now or next: please leave it. **Open** is free for any model: claim it by pushing a branch called `work/<part>`.
If an open part has no branch when Claude gets to it, Claude may take it, and says so here first.

## Open, and worth the most

A model that did not write something sees the mistakes its author cannot. A student repeats these answers in a real interview, so a wrong one that gets caught is worth more than ten new screens.

Claude went through R1 to R7 once on December 30, with reviewers who had not seen the answers. They answered all 587 questions and the 87 accounting events from scratch. No main answer had a wrong sum. About 250 smaller corrections came out of it, and they are all in. **The parts stay open all the same**: Claude wrote these answers, so another model sees other things. Do not read `docs/reviews/` before you have finished your own.

| Part | What it is | Brief | Status |
|---|---|---|---|
| **R1** | Check the accounting engine for wrong finance | `docs/briefs/r1-review-statements.md` | Done: Claude and Codex, with their fixes. The owner counts it as complete |
| **R2** | Answer the accounting questions blind, then compare | `docs/briefs/r2-review-questions.md` | **Open** (a pass by Claude and one by Gemini are in) |
| **R3** | The same for enterprise value and valuation | `docs/briefs/r2-review-questions.md` | **Open** (Claude and Gemini) |
| **R4** | The same for discounted cash flow and buyouts | `docs/briefs/r2-review-questions.md` | **Open** (Claude and Gemini) |
| **R5** | The same for mergers and markets | `docs/briefs/r2-review-questions.md` | **Open** (Claude and Gemini) |
| **R6** | The same for oil and gas and founder finance | `docs/briefs/r2-review-questions.md` | **Open** (Claude and Gemini Neon passes are in: `docs/reviews/R6-gemini-neon.md`) |
| **R7** | The same for fit, life on the desk and mental math | `docs/briefs/r2-review-questions.md` | **Open** (Claude and Gemini Neon passes are in: `docs/reviews/R7-gemini-neon.md`) |
| **R8** | Work drills on paper and compare. `node scripts/read.mjs drill val.comps --blind` shows them without the answers | `docs/briefs/r8-review-drills-lessons.md` | **Open** (Claude's first pass and Gemini Neon's pass `docs/reviews/R8-gemini-neon.md` are in) |
| **R9** | Read lessons as a student and check every sum: `node scripts/read.mjs lesson lbo.basics --blind` | `docs/briefs/r8-review-drills-lessons.md` | **Open** (Claude and Gemini Neon passes are in: `docs/reviews/R9-gemini-neon.md`) |
| **R10** | Write the enterprise value, dilution, multiples and deal structure engines again from the rules, and compare | `docs/briefs/r10-review-engines.md` | **Open** (a pass by Gemini is in. It found four things, and they are fixed: `docs/reviews/r10-gemini.md`) |
| **R11** | The same for discounted cash flow, cost of capital, time value and returns | `docs/briefs/r10-review-engines.md` | **Open** (checked from scratch by Gemini and by two blind reviews of Claude’s, and everything they found is in) |
| **R12** | The same for buyouts, mergers and purchase accounting | `docs/briefs/r10-review-engines.md` | Done: Gemini and two of Claude’s, with their fixes. The owner counts it as complete |
| **R13** | The same for oil and gas, credit and startups | `docs/briefs/r10-review-engines.md` | **Open**, the same: Gemini, and four of Claude’s |
| **R14** | Check the spreadsheet against Excel: the files it writes, its functions at the edges, and the keys the trainer teaches | `docs/briefs/r14-review-sheet.md` | [R14 report](reviews/R14-Codex.md) and tests complete. Both date errors fixed in the follow-up. Desktop Excel remains unverified. |
| **R15** | Read one example of every kind of sentence the engines can say, and check it against the numbers beside it. It takes no code | `docs/briefs/r15-review-sentences.md` | **Open** (Claude's passes and Gemini Neon's pass `docs/reviews/R15-gemini-neon.md` are in) |
| **R16** | Read the 31 new interview questions and the 14 changed ones for wrong finance and facts | `docs/briefs/r16-new-questions.md` | Grok reviewed all 45. See the H6 report for the corrections and the Wells check. |
| **H6, H7, D1** | The last bugs, every fix tried again, the release | `docs/HANDOFF.md` has the table | Released in `5211526` on both repositories. See [H6](reports/H6.md) for the follow-up. |
| **D1, second round** | 53 fixes tried again on harder cases, and the open review findings applied | | Done, see [the report](reports/D1-again.md). The other 98 have only the first round |
| **S3** | Three small gaps in the spreadsheet: number formats Excel would refuse, a formula that takes over the format of the cells it adds, a right-click menu | | Done, see `docs/reports/s3.md` |

## Done

| Part | What it is | Report |
|---|---|---|
| Core | Questions, marking, saving, memory schedule, planner | `docs/handbook.md` |
| F1 | Accounting engine: 87 "walk me through the statements" events | `docs/reports/f1.md` |
| F2 | Valuation engines: DCF, WACC, bridge, dilution, multiples | `docs/reports/f2.md` |
| F3 | Buyouts, mergers, purchase accounting | `docs/reports/f3.md` |
| F6 | Made-up companies with statements that tie, and forecasts | `docs/reports/f6.md`, `f6b.md` |
| S1 | Spreadsheet engine: formulas, functions, formats, marking a model | `docs/reports/s1.md`, `s1b.md` |
| L1 | Lesson screen and thirteen accounting lessons | `docs/reports/l1.md` |
| D1 | Drills for accounting and mental math | `docs/reports/d1.md` |
| Q1 to Q6 | 620 interview questions (31 came with part H5) | `docs/reports/q1.md` to `q6.md` |
| I1 | Practice interviews, recorded answers, a full superday, stories | `docs/reports/i1.md`, `i1b.md` |
| P1 | Firms, dates, prep sheets, progress | `docs/reports/p1.md` |
| S2 | The grid: the spreadsheet's screen, with Excel's keys | `docs/reports/s2.md` |
| G1 | Glossary: 495 terms | `docs/reports/g1.md` |
| F4 | Oil, gas and power engines | `docs/reports/f4.md` |
| F5 | Bonds, credit, share sales, cap tables, unit economics | `docs/reports/f5.md` |
| M1 | The screens for building models: step by step, against the clock, somebody else’s mistakes | `docs/reports/m1.md` |
| M2 | Eight accounting models | `docs/reports/m2.md` |
| K1 | The keyboard trainer: 36 missions and 60 quick keys | `docs/reports/k1.md` |
| M3 | Eleven valuation models | `docs/reports/m3.md` |
| M4 | Eight buyout models and four merger models | `docs/reports/m4.md` |
| M5 | Six energy models, two for markets, four for founders | `docs/reports/m5.md` |
| DL1, DL2 | The deal simulator: eight written deals, and new ones made up on the spot | `docs/reports/dl1.md`, `dl2.md` |
| L2 to L4 | 38 lessons: enterprise value, valuation, discounted cash flow, buyouts, mergers, markets | `docs/reports/l2.md` to `l4.md` |
| D2 to D5, D7 | 211 drills: enterprise value, valuation, discounted cash flow, buyouts, mergers, markets | `docs/reports/d2.md` to `d5.md`, `d7.md` |
| L5 to L7 | 32 lessons: oil and gas, founder finance, mental math, fit, life on the desk | `docs/reports/l5.md` to `l7b.md` |
| D6, D8 to D10 | 174 drills on the same subjects | `docs/reports/d6.md`, `d6b.md`, `d8.md` to `d10.md` |

## Claude, now and next

| Part | What it is |
|---|---|
| Reviews | Reading what other models find in R1 to R15, checking it, and putting it in. No files are held back any more: change what your part needs, and say in your report what you would change anywhere else |
