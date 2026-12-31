# R2 independent review: accounting interview questions (`acct`)

Answered all 99 questions and their follow-ups across all 13 `acct` skills blind via `node scripts/ask.mjs acct.<skill>`, then compared against `--answers`.

All finance conventions in `docs/handbook.md` ("Finance, our way") are sound and interview-ready. No disagreement on conventions.

## Issues found (most serious first)

### 1. `acct.debt-03`: follow-up references an "8%" rate never stated in the question

- **Certainty:** Certain
- **What it says now:** `ask` says `"A retailer moves into a new store on a five-year lease, at $10m a year. What goes on its balance sheet that day?"` Follow-up 1 asks `"Where does the 8% come from?"`
- **What is wrong:** The question never mentions 8%. That rate only appears inside the sample answer (`Say` and `More`). A student answering the question cold (or using a different borrowing rate such as 6% or 10%) gets a follow-up referring to a number that was never introduced.
- **What it should say:** Either add `"at an 8% borrowing rate"` to `ask` (which also makes `"about $40m"` uniquely determined in the multiple-choice options), or change the follow-up to `"Where does the discount rate come from?"`

### 2. `acct.inv-03`: inventory write-down states cash rises by $5m without noting US tax rules (*Thor Power Tool* / DTA)

- **Certainty:** Likely
- **What it says now:** `Say` says `"cash is up $5m if the tax deduction comes now. On the balance sheet, inventory is down $20m, cash is up $5m and equity is down $15m."` `More` has no note about tax timing, and Follow-up 1 (`"$33.75m of cash"` on a `$35m` sale) assumes the `$5m` tax cash already arrived on write-down.
- **What is right / what it should say:** Keep the standard textbook walk (consistent with the handbook rule that taxes are paid in cash in the same period unless the question is about deferred tax), and add a `> note:` in `More` explaining that under US federal tax law (IRC Section 471, Treas. Reg. 1.471-2(c), and *Thor Power Tool Co. v. Commissioner*, 439 U.S. 522), an inventory write-down to net realizable value is generally not deductible for tax until the goods are scrapped or offered for sale at the lower price, so in practice the `$5m` is usually a deferred tax asset and cash does not move until sale. Both `acct.gw-05` and `acct.sbc-01` already include this exact DTA caveat; adding it here keeps the curriculum consistent and prepares students for a sharp interviewer.
- **Reference:** https://supreme.justia.com/cases/federal/us/439/522/ and https://www.law.cornell.edu/cfr/text/26/1.471-2

### 3. `acct.sbc-04`: `$7.5m` tax saving mentioned in `Say` is omitted from the cash flow and balance sheet summary in `More`

- **Certainty:** Likely
- **What it says now:** `Say` notes `"for most options the company can deduct that $30m, which saves $7.5m of tax at a 25% rate."` `More` then summarizes: `"Cash flow statement: $20m in, under financing. Balance sheet: cash up $20m, common stock up $20m."`
- **What is wrong:** If the company receives a `$7.5m` cash tax saving on exercise (for non-qualified stock options), total cash rises by `$27.5m` (`$20m` in financing plus `$7.5m` in operating cash flow from lower cash taxes paid), not `$20m`. Under ASU 2016-09 (ASC 718), the existing DTA from grant-date expense is reversed and any excess tax benefit reduces income tax expense and increases retained earnings.
- **What it should say:** Either clarify in `More` that `"Before any tax effect, cash and common stock go up by $20m; if the $30m deduction lowers this year's cash tax by $7.5m, cash is up $27.5m in all"` (consistent with the note already in `More`'s income statement bullet).
- **Reference:** FASB ASC 718-740 (ASU 2016-09)

## Coverage summary

- **Questions answered blind and compared:** 99 of 99 across all 13 `acct` skills (`accrual`, `bs`, `cf`, `da`, `debt`, `gw`, `inv`, `is`, `link`, `qoe`, `sbc`, `tax`, `wc`).
- **Agreed:** 96 of 99 (every numerical calculation, balance sheet tie-out, and GAAP/IFRS distinction checked out).
- **Flagged:** 3 (`acct.debt-03`, `acct.inv-03`, `acct.sbc-04`).
- **Skills not reached:** None.

## What came of it (Claude, December 31)

All three are in.

1. **`acct.debt-03`**: the follow-up asks "Which interest rate do you use to bring the rent back to today?" The same kind of question stood in all twelve topics, so every follow-up of every question was read again, 1,197 in all. 91 of them changed, in 73 questions: seven in `acct`, those named in the notes R3 to R5, and ten in `energy`, `desk`, `founder` and `math`. A test in `test/content/questions.test.ts` now finds the plain cases: a follow-up that says "the" or "that" before a number nobody has mentioned.
2. **`acct.inv-03`**: the main answer keeps the books' version, and the long one says when the $5m of tax comes. The tax return takes the loss when the goods are sold, scrapped or really on offer at the lower price (26 CFR 1.471-2(c): offered within 30 days after the inventory date). Until then cash does not move and the $5m is a deferred tax asset.
3. **`acct.sbc-04`**: the summary shows the $7.5m under operations and says "Cash is up $20m, or $27.5m once the tax is saved."
