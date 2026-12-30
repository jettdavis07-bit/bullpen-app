# D1: drills for accounting and mental math

**Yours:** `src/drills/acct/*.ts` except `events.ts`, `src/drills/math/*.ts`, `test/drills/acct.test.ts`, `test/drills/math.test.ts`. Report: `docs/reports/d1.md`.

`src/drills/acct/events.ts` already turns 87 accounting events into "walk me through the statements" questions, for many skills. What is missing is everything else a person should be able to do. Read "Writing a drill" in the handbook, `src/drills/ev/bridge.ts` (the model) and `src/drills/kit.ts`. Look at `src/drills/acct/events.ts` first so that you do not repeat it.

One file per skill. Two to five drills each, more for the skills that are asked most. Use as many kinds of question as suit the skill: a session should feel varied.

## Accounting (13 skills)

Some that should exist; add your own:

- `is`: build an income statement from a list of facts; put lines in order; which statement does this belong on; margins from a statement; what a price rise does to margin compared with a cost cut.
- `bs`: sort items by where they sit; find the missing number; **the balance sheet is off by $20m, which line is wrong?**; roll retained earnings forward.
- `cf`: operating, investing or financing; build the cash flow statement from an income statement and two balance sheets (a grid); cash from operations from net income; free cash flow; why net income and cash differ this year.
- `link`: two things happen at once; roll PP&E, debt and retained earnings forward; given two of the statements, find a number on the third; spot the broken link.
- `da`: straight-line against accelerated; the year-by-year difference between expensing and capitalizing; a gain or loss on a sale; PP&E at year end.
- `wc`: working capital from a balance sheet; the change and what it does to cash; days of receivables, inventory and payables; the cash conversion cycle; how much cash a growth plan needs.
- `accrual`: how much revenue counts this year; a deferred revenue roll; prepaid rent; accrued pay; annual contracts signed mid-year.
- `inv`: FIFO, LIFO and average cost when prices rise (a grid); from a LIFO reserve to FIFO numbers; a write-down; gross margin after each.
- `tax`: book tax against cash tax over the life of an asset; using a loss carried forward, with the 80% limit (say in the question which rule applies); effective rate.
- `sbc`: earnings, cash and share count; dilution over several years.
- `debt`: an amortization table (a grid); PIK interest building up; interest on average and opening balances; is it an operating or a finance lease, by facts.
- `gw`: goodwill from a purchase; a write-down; what stays the same.
- `qoe`: sort add-backs into fair, needs proof and wishful (with a reason each); adjusted EBITDA; what each add-back is worth at the deal multiple; run-rate a price rise that came mid-year.

Compute with `src/finance/statements.ts` and the events where they fit, so that statements in a question always tie.

## Mental math (5 skills)

No calculator, so numbers must be ones a quick person can do in their head, and the worked answer shows **the trick**, not long division.

- `pct`: percent of, percent change, undoing a percentage, margin and markup, basis points, chained changes ("up 20% then down 20%"), share of a total. Rapid rounds (`rapid`) and single questions.
- `mult`: EBITDA times a multiple, dividing to get a multiple, splitting numbers, halves and doubles, fractions to decimals, nearest within two percent (`estimate` or `within`).
- `cagr`: rule of 72, doublings and triplings, growth from two endpoints, IRR from a multiple and years, simple against compound.
- `est`: sizing things up. Break it into parts with a table to fill in, or one number within a factor of two or three. Any real-world figure you rely on has to be stable and looked up; list your sources in the report. Give the pieces in the question whenever the point is the method.
- `teasers`: odds with dice, cards and coins, expected value of a game and what you would pay to play, clock angles, meeting trains, handshakes, weighing coins, working rates, number patterns that have one defensible answer. Compute every answer in code, by brute force as well as by the trick, and compare the two in a test.

## Must hold (tests)

- `DRILLS=acct` and `DRILLS=math npx vitest run test/drills/all.test.ts` pass.
- `test/drills/acct.test.ts` and `math.test.ts`: for each drill, an independent check of the answer: the statements tie, the roll-forward works backwards, brute force agrees with the shortcut. At least one known answer worked out by hand per drill.
- A session must not feel repetitive: over 40 seeds a drill gives at least 25 clearly different questions, unless its subject is truly small.
