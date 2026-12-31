# R12: a blind check of the buyout engine

Checked: `src/finance/lbo.ts` and everything in `src/finance/lbo/`. The model used to check it was written from the comments on the types before the source was opened. It keeps a full balance sheet that has to balance every year. The tests are in `test/finance/review/r12-claude-lbo.test.ts`, with the same numbers as the findings below.

**In short.** The core model is right. Sources and uses, the years, the sale, the lenders and the parts of the value bridge agree with my own model in thousands of random deals. What is wrong is around it: two wrong results (2 and 3), an empty table (10) and a number of sentences and labels that are false for some deals. No screen shows those sentences today, so no student meets them yet. They should be put right before one does.

None of the buyout conventions in the handbook would embarrass somebody in an interview.

Unless a finding says otherwise, the deal is `g`: revenue 500, EBITDA 100, price 10x, growth 5%, capital spending 3%, depreciation 3%, sale in year 5 at 10x. Loans are made with `loan(kind, terms)`.

## Mistakes

### 1. The value bridge calls all cash "Debt paid down"
`explain.ts`, `valueBridge`, the part `cash` and its step in the chart.

| Deal | Debt | Cash in the bank | What the bridge says |
|---|---|---|---|
| `g`, no debt at all | 0 throughout | 0 to 369.9 | Debt paid down 369.9, 57% of the gain |
| Senior notes of 4x | 400 throughout | 0 to 251.4 | Debt paid down 251.4 |
| Mezzanine of 4x | 400 to 486.7 | 0 to 263.1 | Debt paid down 176.4 |
| Term loan B of 4x, recap in year 3 to 6x | 400 to 615.7 | 0 | Debt paid down 226.9 |
| No debt, `minCash: 150`, growth 0, margin 2% | 0 throughout | 150 to 125 | Debt paid down -25, "so it owes that much more" |

- **Right:** a label such as "Cash made". Debt was paid down only as far as debt fell. In the last row the business owes nothing and has 25 less in the bank. In the mezzanine row the sentence says "the business made $176.4m of cash" while 263.1 is there: interest of 86.7 that was added to the loan has been taken off without a word.
- **Why it matters:** "how much of the return came from paying down debt" is a standard question, and this answers it wrongly.
- **In the app:** `src/drills/lbo/value.ts` uses the numbers of the bridge, not its words. Not met today. Certain.

### 2. `solveEntry` finds no price when the most to pay is far above today's EBITDA
`solve.ts`, `KNOBS.entry.span`, used by `solveEntry` and `solveFor`.

- **Input:** `g` with EBITDA 10, price 30x, term loan B of 4x, margins of 5%, 10%, 15%, 20% and 20%, a sale at 10x. Target 15%.
- **Says:** `null`, which the comment explains as "no price is low enough".
- **Right:** about 77x. My own model still makes 15% there. With a target of 10% it is about 95x. With revenue 500, EBITDA 5, debt of 3x, margins of 3%, 6%, 9%, 12% and 12% and a sale at 9x, it is about 66x at a target of 20%, and the answer is `null` again.
- **Why:** the search stops 60 turns above the lowest price. A business that earns little today and recovers is worth more than that. The return only falls as the price rises, so the upper end can be doubled until the return is below the target.
- **In the app:** the deal simulator and the company engine use this function, and read `null` as "no price works". I asked it 6,000 times, for 3,000 companies made by the app at 20% and 25%. It never gave `null`, and the highest answer was 36x. So the mistake is certain, and I found no way to meet it today.

### 3. Lenders lose more than they are owed
`exit.ts`, `sell`, the field `lost`. It goes on into the warning `wiped-out` and the bridge part `lenders`.

- **Input:** `minCash: 5`, term loan B of 4x, growth 0, margins of -5%, -5% and 20%, a sale in year 2.
- **Says:** debt is 392, the business sells for nothing, cash is -146.68, and `lost` is 538.68. The warning says lenders "end up $538.68m short". The bridge says "lenders bear that". `lenders()` says 392 for the same sale.
- **Right:** 392. The other 146.68 is money the model spent and the company never had. The warning `cash-short` is about that part. The bridge has to add up, so it needs words of its own there, such as bills that nobody paid.
- **In the app:** not shown. Certain.

### 4. The pencil version gives a false reason for the gap to the model
`paper.ts`, `verdict`, the reason `interest`.

- **a. A base rate that moves.** Term loan B of 4x with `fee: 0, repay: 0, sweep: false`, and `baseRate: [0.01, 0.03, 0.05, 0.07, 0.08]`. It says 15% against 13.2%, "The biggest reason is interest, which the pencil keeps the same while in the model it moves with the debt." The debt is 400 in every year. Right: the base rate moves, and the pencil keeps the first one.
- **b. Losses.** Senior notes of 4x with `fee: 0, call: []`, margins of -5%, 2%, 30%, 32% and 34%, depreciation 5%. It says 27% against 27.6% and gives the same reason. The debt is 400 and interest is 32 in every year. Right: the losses of the first two years save tax in years 3 and 4, and the pencil forgets them. `leftOut` never names that either.
- **Why:** the part `interest` holds everything that differs between the pencil and the model before fees and the like come in.
- **In the app:** the drill and the lesson use the numbers, not this sentence. Certain.

### 5. The pencil version names things that did nothing
`paper.ts`, `skipped`, so `leftOut` and the sentence. All with term loan B of 4x, `fee: 0`, `dealFees: 0.02`. In each case only the fees did anything.

- a. A recap in year 7, a sale in year 5: "The biggest reason is what the pencil leaves out: fees and the recap."
- b. An add-on in year 7: "fees and the add-ons".
- c. `cashRate: 0.03` when there is no cash before the sale: "fees and interest earned on cash".
- d. Options on 10% and a sale at 5x, so they are worth nothing: the list has "what managers and warrant holders get".
- e. `interestLimit: 'ebitda'` with only 2x of debt, so it never bites: the list has "the tax limit on interest".

Right: name a thing only when it changed something before the sale. Not shown in the app. Certain.

### 6. Others "take" part of a gain that is not there
`explain.ts`, `valueBridge`, the part `others`.

- **Input:** mezzanine of 4x with warrants on 10%, options on 10%, growth 0, a sale at 8x.
- **Says:** "Management and Warrant holders takes $52.5m of the gain."
- **Right:** the sponsor put in 610.0 and got back 472.8, so there is no gain. Management got nothing. Warrant holders got 52.5, and the sponsor's loss is larger by that much. With two names it should also be "take".
- Not shown in the app. Certain.

### 7. "So tax is higher" in a year without tax
`explain.ts`, `warnings`, `interest-limit`.

- **Input:** term loan B of 6x, margins of 4% and then 20%, `interestLimit: 'ebitda'`.
- **Says:** "In year 1, $42.2m of interest is over the tax limit. It cannot be deducted yet, so tax is higher."
- **Right:** tax in year 1 is zero with the limit and without it. It is higher from year 2 (14.3 against 2.2). In 421 random deals with this warning and a tax rate above zero, many of them made to lose money at first, tax was no higher in the year it names in 223, and in 97 of those it was not higher in any year before the sale.
- No screen calls `warnings`. Certain.

### 8. The debt a deal needs leaves out what the revolver lends
`solve.ts`, `solveLeverage` and `KNOBS.leverage`.

- **Input:** a revolver of 1x with a limit of 150, term loan B of 4x, growth 6%.
- **Says:** for 25%: "It takes debt of 6.78x EBITDA to reach 25%." For 5%: "The deal makes 12.3% with no debt at all."
- **Right:** debt is 778.1 in the first answer, which is 7.78x. In the second, 100 is drawn on the revolver. The comment on `turns` says it is without the revolver. The sentences do not.
- No screen calls it. Certain.

### 9. A covenant broken by a company that owes nothing
`run.ts`, `covenant`, and the warning `covenant` in `explain.ts`.

- **Input:** term loan B of 0.5x with `fee: 0`, a fixed charge covenant of 1.1x, capital spending of 3%, 3% and then 25%.
- **Says:** "The covenant on fixed charge coverage is broken in year 3, because there is no EBITDA to test."
- **Right:** EBITDA is 115.8 in year 3. The loan was gone in year 2, so there is no interest and no repayment to cover, and no lender to complain. The sentence is certainly false. That `ok` should be true as well is likely: the other three tests already pass when there is nothing to pay.
- No screen shows it.

### 10. An empty table for a business that shrinks
`solve.ts`, `sensitivity`, the rows it picks by itself.

- **Input:** `g` with term loan B of 4x, `rows: { knob: 'growth' }`, growth of -3%.
- **Says:** a table without rows. At -2% it has one row (0%), at -1% two (0% and 1%), and the deal itself is in neither.
- **Right:** five rows around the deal, as the comment promises: -5% to -1%. The filter that keeps out values below zero is right for multiples and wrong for growth.
- No screen calls it. Certain.

### 11. Loans that run out before the sale without a warning
`explain.ts`, `warnings`, `refinance`.

- **a.** Senior notes of 2x with `term: 12, call: []`, a recap in year 1 to 5x with a loan of `term: 3, sweep: false, repay: 0`, a sale in year 7. The recap loan falls due in year 4 with 325 owed, and is carried to year 7. No warning, because only the loans of the first day are looked at.
- **b.** A revolver with a limit of 100 and `term: 3`, term loan B of 5x, a margin of 2% in year 4 and 20% in the others. Year 4 draws 41.3 on a revolver that ran out in year 3. No warning, because it was empty when it ended.
- **Right:** the warning that is given for the other loans. Certain. No screen shows it.

### 12. Cash that paid for an add-on is said to be with lenders and owners
`explain.ts`, `valueBridge`, the part `cash`.

- **Input:** term loan B of 4x, growth 3%, `addOns: [{ year: 2, ebitda: 10, multiple: 6, synergies: 2, fees: 0.03 }]`.
- **Says:** "the business made $282.9m of cash. It repaid lenders, was paid out, or is still there".
- **Right:** debt fell by 221.1, and 61.8 bought the add-on. Nearby, "Revenue goes from $500m to $579.6m" is the old business alone. The company has 634.3 in that year, and the sentence does not say that add-ons are left out.
- Not shown in the app. Certain.

### 13. "Debt pays for the whole deal" when there is none
`explain.ts`, `warnings`, `no-equity`. `g` with `rollover: 1000` and no debt. The managers' own shares pay for it. Rare, and not shown. Certain.

## Less sure, or a matter of taste

- **14. Fees of a loan that is gone** (`run.ts`, `spread`). Term loan B of 1x, growth 3%: the debt is zero from year 2, and `feeCost` stays at 0.286 a year to the end of the term, and tax with it. Under US GAAP what is left of the fee and the discount is written off when the loan is repaid (ASC 470-50-40-2). I am certain of the rule. Leaving it out is a fair simplification, but the comment on `term` should say so.
- **15. A sweep of 100% and of 99.9%** (`run.ts`, `sweepShare`). Senior notes of 2x with `call: []`, growth 3%, a recap in year 3 to 5x with a term loan B, a sale in year 6. With `sweep: 1`, year 4 repays 203.3 and the IRR is 9.90%. With `sweep: 0.999` it repays 35.9 and the IRR is 9.58%. Cash kept from earlier years is used only at exactly 100%. The comment explains the rule for a part of a sweep, not the jump.
- **16. The tail of a loan with PIK interest** (`run.ts`). Mezzanine of 1x with `sweep: true, call: [], fee: 0`. At the end of year 2 the loan is repaid, 26.1 is in the bank, and 1.68 of the year's PIK interest is still owed. The tail gets smaller each year and never goes. A real company would pay it with the rest.
- **17. A premium for repaying early, in a failed sale** (`exit.ts`). Term loan B of 4x and subordinated notes of 2x, growth 2%, a sale for nothing in year 2. The notes lent 200 and "lost" 219, because the premium counts as owed. Whether lenders have that claim is argued in court. I would leave it out of what they lost.
- **18. Inputs that cannot be right** are accepted: EBITDA above revenue, a margin of 150%, fees of 200% of the price.

## What I compared

| What | Against | Cases |
|---|---|---|
| Sources and uses, line by line | my own | 1,800 deals, listed targets included |
| 29 lines a year, every loan, the recap | my own model, with a balance sheet that balances each year | 2,384 deals, 24 of them over 30 years |
| Ratios, covenants and headroom | definitions, and taking EBITDA away until the test fails | 1,160 deals |
| Sales: every holder, options by share count, ratchets, warrants, premiums, IRR by halving | my own | about 320 deals, more than 1,600 sales |
| Lenders: lent, back, lost, IRR | flows of my own, worth nothing at that rate | the same sales, except those with cash below zero (finding 3) |
| Value bridge: parts, sum, shares, picture | my own definitions | more than 700 bridges |
| `solveEntry`, `solveFor`, `solveLeverage` | the answer put back into my own model, and dense scans, also where there is no answer | about 200 deals |
| `sensitivity` | my own model, cell by cell | 12 tables |
| `paperLbo`: every line of math, each year, the three parts of the gap | a small calculator, and a pencil of my own | about 2,000 pages |
| `warnings` | the first year in which my own model has the problem | 1,050 deals |
| `lenders`, `LIMITS`, `DEBT_KINDS`, `apart` and `toMarket` | read as an interviewer, and 20,000 pairs of numbers | all texts |

Worked out by hand as well: a loan that takes all the cash (closed form), the same with interest on the average, notes with PIK interest, and a pencil page of five years.

Rules I looked up: the limit on interest is 30% of a tax version of EBITDA again for tax years that begin after 2024 (the IRS page on Section 163(j), https://www.irs.gov/node/153731). Fees for arranging a loan and for an unused revolver are not interest for that limit, and a discount is. The engine has all of that right.

## What I did not get to

- The screens. I looked only at which functions they call.
- Whether the usual terms in `DEBT_KINDS` are what lenders ask this year. They look sensible to me, and I did not look them up.
- Interest that adds up on long loans with a high yield (AHYDO), which the engine says it leaves out.
- `solveFor` looks at 41 values before it closes in. Two answers that lie between two of them are missed. That happened once in 102 deals, and the comment says how it looks.
- Mistakes put into the engine on purpose. I tried one (old losses may cover all of a year's income, not 80%), and 11 tests noticed it. I did not try others, so this says little about the rest.

## What came of it (Claude, December 31)

All thirteen findings were right, and all of them are in. The tests that failed pass now, and each says first that its scene still holds.

1. and 12. **The bridge** says cash made or cash used, has a place for bills that were never paid, and names the add-on that some of the cash bought.
2. **`solveEntry`** looks further when the most to pay lies far above today's EBITDA.
3. **A sale that falls short** pays the loans first, then a premium for paying early, then bills nobody paid, then the owners.
4. and 5. **The pencil version** names what it leaves out only when that changes the answer, and gives early losses their own line.
6. to 9. No part of a gain where there is none, no higher tax in a year without tax, the revolver counts as debt, and a covenant on fixed charges is met when there is nothing to pay.
10. A table works for a business that shrinks.
11. Loans that ran out and are drawn on again have a warning, and so do loans of a recap.
13. A deal without debt and without equity from the fund says who pays for it.

Of the matters of taste: 17 is in (a premium that was not paid is no loss of principal). 14, 15 and 16 stay as they are, with a comment on the type that says what is simplified and what US GAAP does. 18 stays: the engine takes what it is given.
