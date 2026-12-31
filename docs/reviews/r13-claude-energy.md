# Blind check: energy accounting, asset deals, midstream, downstream and power

Part `r13-claude-energy`. Files: `accounting.ts`, `assetdeal.ts`, `midstream.ts`, `downstream.ts` and `power.ts` in `src/finance/energy`. I wrote my own version of every function from the rules, by another road than the obvious formula, and compared. I never opened the five source files, their tests beyond one call for the shape of an input, or any other review. The tests are in `test/finance/review/r13-claude-energy.test.ts`: 35 that pass, and 23 marked `it.fails`, with what is right beside each. They cover every finding but the last, which is about comments. When something is fixed, its `it.fails` turns red and can become a plain `it`.

**In short.** No number that reaches a student today is wrong. One sentence that a student can read today is wrong (finding 1). Two engines give wrong numbers for inputs that make sense, but nothing in the app asks for them yet (2 and 3). The rest are sentences, tables, refusals and comments that are wrong for some inputs, and none of them can be met in the app either: the energy drills and lessons take only the numbers from these engines and write their own words.

None of the choices in "Finance, our way" would embarrass anybody in this area.

## Findings, most serious first

### 1. A drill teaches that a plant earns nothing while it is off

- **Where:** `src/drills/energy/power.ts`, line 156, drill `energy.power/year`, built on `plantYear`. The numbers are right. The rule under the answer is not.
- **It says:** "A plant without a regulator earns nothing in the hours it stays off. A few very expensive hours can make its year."
- **Right:** it earns nothing from selling power in those hours. In PJM, New York, New England and MISO (much of the Midwest) it is also paid for being available, whether it makes power or not.
- **Why it matters:** the rule is the sentence a student takes away. It also contradicts the engine under it, which says "Some markets pay for each MW that can be counted on, whether or not it runs", and the question and the lesson on the same subject, which are both right.
- **Better:** "In the hours it stays off, a plant without a regulator earns nothing from selling power, though some markets also pay it for being ready."
- **Source:** FERC, https://www.ferc.gov/understanding-wholesale-capacity-markets: generators "earn payments for being available, even if they don't produce electricity".
- **In the app today:** yes, after every try at that drill (level 2). **Certain.**

### 2. `ceilingTest` writes off more than there is when the reserves are worth less than the tax basis

- **Where:** `accounting.ts`, `ceilingTest`.
- **Input:** `{ book: 3000, value: 500, basis: 2500 }`, tax 25%.
- **It says:** net book 2,875, ceiling 500, gap 2,375, "Write-down before tax $3,166.7m", and "The other $791.7m comes off deferred tax".
- **Right:** $2,500m. The pool was only $3,000m, so the engine leaves minus $166.7m on the books, and only $125m of deferred tax was there to come off.
- **Why:** the engine stops the tax in the ceiling at zero, but does not stop the tax that comes off the books. The two sides have to be treated alike. If the tax in the ceiling may go below zero, the ceiling is 500 + 500 = 1,000, the gap is 1,875, and 1,875 / 0.75 = 2,500. If both stop at zero, only the $125m that is there can come off, and 2,375 + 125 = 2,500. Both roads give book less value, for every value below the tax basis.
- **Milder cases:** `{ book: 3000, value: 2000, basis: 2400 }` gives 1,133.3 and should give 1,000. `{ book: 3000, value: 2400, basis: 3500 }` (tax basis above book) gives 966.7 and should give 600. There the text also says "subtract the deferred tax that goes with it" while the sum adds $125m.
- **Fix:** let `dt` be the deferred tax on the books and not below zero, `gap` be book less `dt` less the ceiling, and the write-down the smaller of `gap / (1 - tax)` and `gap + dt`. Nothing changes when the value is above the tax basis.
- **Source:** Regulation S-X 4-10(c)(4): the pool less the deferred tax that goes with it cannot be above the ceiling, and the excess is an expense (https://www.law.cornell.edu/cfr/text/17/210.4-10). SAB Topic 12.D.1 (https://www.sec.gov/interps/account/sabcodet12.htm) says that carryforwards cannot take the tax effect below zero, so the stop in the ceiling is fair. The SEC's own example comes out right in the engine (ceiling 345,040, gap 7,360, write-down 13,630).
- **In the app today:** no. The only caller, `src/drills/energy/metrics.ts` line 224, passes no tax. **Certain** when the write-down is larger than the pool. **Likely** for the milder cases, where an accountant who books the whole tax asset could defend the engine's figure.

### 3. `renewable` lends more than the project costs, and the loan does not keep the cover it promises

- **Where:** `power.ts`, `renewable`.
- **The loan can be larger than what is left to pay.** The engine's own `EXAMPLE_PROJECT` with a price of $55 in place of $40 borrows $78.8m when only $73.5m is left after the credit. Under "Left for the owners to pay" it shows minus $5.3m, and then it drops the return to the owners without a word. This starts at $51.77. Just below that, at $51, the owners earn "174%". With `{ capacity: 100, factor: 0.25, price: 90, running: 1.5, cost: 110, years: 25, loan: { rate: 0.05, years: 20, coverage: 1.2 } }` it lends $189.1m on a $110m project and leaves the owners minus $79.1m. A lender also has a limit as a share of the cost. Take a cap as an input, or at least never lend more than the cost less the credit, and say which limit binds.
- **The cover fades.** The comment on `coverage` says "Cash over debt payments, at least", and the text says "The lender wants cash of 1.3x each payment". The loan is sized on the first year only. In `EXAMPLE_PROJECT`, where output falls 0.5% a year, the cover is 1.30x in year 1 and 1.19x in year 15. A loan that keeps 1.3x in every year is $49.8m and not $54.2m. The same project with `fades: 0.03` and a 25-year loan at 1.1x has less cash than the payment from year 4 on, and nothing says so. Size the loan on the lowest year of its life. The comment above the function does admit the first-year sizing, the text for the reader does not.
- **In the app today:** no, nothing calls `renewable`. **Certain** for both. How to fix the second is a matter of taste.

### 4. `plantYear`: the table does not come out when the plant has a variable cost

- **Where:** `power.ts`, `plantYear`, with the engine's own `EXAMPLE_PLANT` (500 MW, heat rate 7, variable cost $2), `EXAMPLE_YEAR` and gas at $3.
- **It says:** the row for the evenings has 1,200 hours, a spark spread of $37.00 and $21.0m made. The row for ordinary hours has 4,000 hours, $13.00 and $22.0m. The text says "Multiply the gap in each block of hours by the hours and the 500 MW, and add them up", and gives $69.31m.
- **Right:** do that and you get $22.2m, $26.0m and $74.57m in all. The $69.31m is the right answer, because it also takes off the $2 for each MWh. The $2 is shown nowhere: not in the table, the text or the sum.
- **Fix:** show what is left after fuel and the $2 (a column of its own, or in place of the spread), and say so in the sentence.
- **In the app today:** no. The drill and the lesson use plants with no variable cost. **Certain.**

### 5. `cashToOwners`: no line gives the whole amount to raise when the payout is not covered

- **Where:** `midstream.ts`, `cashToOwners`, output `toRaise`.
- **Input:** `{ ebitda: 500, interest: 100, upkeep: 90, paidOut: 350, projects: 100 }`. Distributable cash is $310m.
- **It says:** "Paid out beyond what came in $40m", and then "Still to raise $100m: What it keeps does not pay for the new projects, so the rest comes from new debt or new shares. $100m + $0m = $100m".
- **Right:** it keeps minus $40m, so $140m has to come from outside or from cash on hand. With interest of 450, a payout of 200 and projects of 90 it says 90, and 330 is needed. The engine sets what is kept to zero before it takes it off, although `retained` in the same result says minus 40.
- **In the app today:** no. Nothing passes `projects`. **Certain** that 140 is needed and that no line says it. **Likely** that `toRaise` should be that number: read as "for the projects alone", 100 can be defended.

### 6. Sentences that are false for some inputs

None of these is shown in the app today, because the drills and lessons do not print the engines' steps. All are **certain**.

- **`promisedVolume` (`midstream.ts`), more shipped than promised.** `{ promised: 100000, shipped: 130000, fee: 1 }`: "Paid in all, each day $130,000. Add the two. This is what the pipe can count on as long as the customer can pay." It can count on $100,000. The rest comes only on days when the customer ships that much, which is the whole point of the contract.
- **`drillCo` (`assetdeal.ts`), the investor's return.** When the wells turn back in the last period, or `after` is 0, the investor earns exactly the hurdle. `{ wells: 10, each: 10, pays: 0.8, before: 0.8, after: 0, hurdle: 0.15, cash: [60, 60, 60, 60], perYear: 1 }` returns 15.0% and says "This is above 15%, because it keeps its smaller share for as long as the wells run". There is no smaller share here.
- **`drillCo`, the share of the cash.** "Early cash is worth more, so its share of the value is higher than this" is false when the share never drops (the investor is never paid off, for example `cash: [10, 10, 10]` on $180m of wells) or when `before` equals `after`. Then its share of the value is the same 80%.
- **`sideBySide` (`accounting.ts`), the last step.** "Full cost shows more profit early and less later" also appears with no dry wells and no seismic work, where both methods are the same in every year, and with one year (`produced: [1]`), where pre-tax income is $50m under both.
- **`sparkSpread` (`power.ts`) at an exact tie.** Power 21, gas 3, heat rate 7: spread $0.00 and "Power does not cover the fuel, so the plant stays off". It covers it exactly.
- **`buildMultiple` (`midstream.ts`) at a tie.** `{ cost: 900, ebitda: 100, multiple: 9 }`: value created $0m, and "It is worth more than it costs, if the volumes show up."
- **`impairmentTest` (`accounting.ts`), fair value at or above book.** `{ book: 1000, undiscounted: 950, fair: 1200 }`: a write-down of $0m with "Now write it down to what it is worth. That is a second and much lower number, so failing by a little costs a lot". A buyer who discounts cannot pay more than the undiscounted cash, so refusing `fair` above `undiscounted` would be cleaner.
- **`closing` (`assetdeal.ts`) with no months in between but money spent.** `{ price: 500, collected: [], spent: 8 }`: "Closing is on the effective date, so there is nothing to settle", and the next line takes the price to $508m.
- **`regulatoryLag` (`power.ts`), months that are not whole years.** Nine months reads "It falls $87.5m a year short ... for 0.8 years". That gives $70.0m, and the page shows $65.6m. One month reads "for 0.1 years". The sum itself uses months over 12 and is right. Say "for 9 months".
- **`ceilingTest` exactly at the ceiling.** Book 3,000 and ceiling 3,000: "The books are below the ceiling".
- **`crossCheck` (`assetdeal.ts`).** With no production, "Without taking the wells out it would look like $45,000, and that is the mistake to avoid" stands beside the same $45,000. With the wells worth more than the price it goes on to minus $15,000 an acre and minus $1.5m a well. With cash of minus 5 it gives minus 90x and "Fast-falling wells need a low number here".

### 7. Inputs refused that make sense, and accepted that do not

- **Gas below zero is refused** by `sparkSpread`, `plantYear`, `marginalPrice` (`power.ts`) and `plantValues` (`midstream.ts`): "Gas and other costs are zero or more". In West Texas gas sold below zero on 42% of trading days in 2024 (EIA, https://www.eia.gov/todayinenergy/detail.php?id=64445), and what that does to a power plant or a processing plant there is a fair interview question. A power price below zero is accepted. Not in the app. **Certain** as a fact, a matter of taste whether to allow it.
- **`debtFor` (`power.ts`) accepts a cover below 1.** `{ cash: 10, coverage: 0.9, rate: 0.05, years: 10 }` lends $85.8m with a payment of $11.1m out of cash of $10m, and says the cover is there "so a windless or cloudy year does not break the loan". Refuse a cover below 1. **Certain.**
- **`drillCo` accepts `pays: 0`.** The investor pays nothing and still gets 15% of $100m "until it has earned 12% a year on what it paid". **Certain.**
- **`depletion` (`accounting.ts`) can go below zero.** `{ book: 100, future: 400, reserves: 100, produced: 30 }` charges $150m and leaves minus $50m on the books. Cost that has not been spent cannot be charged before it is on the books. Not used in the app. **Certain**, small.

### 8. Two comments that a later writer would trust

- **`sparkSpread.market` (`power.ts`):** the comment says "The heat rate at which it would only break even", but the value is power over gas. With power 24, gas 3 and a variable cost of $3 it gives 8, and the plant breaks even at (24 - 3) / 3 = 7. Power over gas is the usual market-implied heat rate, so change the comment. Not used. **Certain.**
- **`revenueRequirement.blended` (`power.ts`):** the comment says "before tax". With half equity at 10% and half debt at 5% it gives 7.5%, which is the allowed return after tax. Before tax the customers pay (200 + 66.7 + 100) / 4,000 = 9.2%. Not used. **Certain.**

## Facts I looked up

- **Tax credits.** `CREDIT_NOTE` ("depends on current law and on when the project is started and finished. Look it up before using a number.") is right and not dated, and no sentence in the five engines gives a rate or a date. One text in the app does give dates, a follow-up in `src/content/questions/energy/power.ts` line 32: a wind or solar farm "had to start construction by July 4, 2026, or else be running by the end of 2027", and one that started in time "usually has about four years to finish". That is right today (IRS Notice 2025-42, https://www.irs.gov/pub/irs-drop/n-25-42.pdf). So is the line that a developer can sell the credits: the IRS guide of July 2026 still describes it (Publication 5884, https://www.irs.gov/pub/irs-pdf/p5884.pdf). The engine keeps a production credit flat, while the real one is raised with inflation each year. That is worth a line if `renewable` is ever shown.
- **Full cost and the ceiling test:** as in finding 2. The texts in `METHODS` are right, including the hard one: under successful efforts a dry exploration well, seismic work and rentals are an expense, and a dry well in a proved field stays on the books. The policy note of a producer that uses the method says the same (https://www.sec.gov/Archives/edgar/data/315131/000156459016030114/phx-10k_20160930.htm). I did not read ASC 932 and ASC 360 themselves.
- **Refineries above 100%.** `refineryYear` refuses them. The Midwest as a whole has been above 100% in 20 weeks since 2015 (EIA weekly figures), so it happens for a week or two. The function is about a year, and a whole year above 100% is very unlikely, so that refusal is fine.

## What was compared

Every input was drawn from a seed, with the edges mixed in or worked by hand beside them: one year, thirty-five years, a loan at 0%, a tie, nothing shipped, all wells dry, an empty list of months. About 108,500 numbers in all. Apart from the findings above, all of them agree.

| Function | Inputs | My road |
|---|---|---|
| `depletion` | 400 | the cost laid on 4,000 slices of the barrels |
| `sideBySide` | 300 programs, 4,068 rows | well by well, then what is left on the books over the barrels that are left |
| `ceilingTest` | 400, and the SEC's example | cost taken off the pool until it fits |
| `impairmentTest` | 400 | the two steps in turn |
| `priceEffects` | 400, every line | two whole years at two prices, one less the other |
| `writeDownEffects`, `dryHoleEffects` | 200, every line | four accounts, and the sheet has to balance |
| `closing` | 400 | two bank accounts |
| `drillCo` | 80, every period | cash paid out in 4,000 coins a period |
| `crossCheck` | 300 | the wells paid for one flowing barrel at a time |
| `feeLine`, `promisedVolume` | 300 each | day by day, slot by slot |
| `plantValues`, `plantMargins`, `plantMove` | 300 each | one load of gas at a time |
| `cashToOwners` | 300 | one pot of money. `toRaise` only in the 161 where the payout is covered |
| `valuePipeline`, `buildMultiple` | 300 each | a search for the value and for the years |
| `crackSpread`, `grossMargin`, `refineryYear` | 300 each | gallon by gallon, 1,000 barrels, day by day |
| `revenueRequirement` | 300 | a search for the revenue that leaves the allowed profit |
| `regulatoryLag` | 300 | month by month |
| `sparkSpread`, `marginalPrice` | 300 each | from the definition |
| `plantYear` | 80 | hour by hour |
| `debtFor`, `contractValue`, `levelizedCost` | 300 each | a search with a model by the year |
| `renewable` | 200, every year | year by year, with the return found by trying |
| `outputOf` | 12 | hour by hour |

To see whether these checks can fail at all, I broke my own versions in 22 ways. The tests noticed 21, and the last one changes nothing (it only takes another branch to the same split).

**Words.** I read the steps, tables and standing texts for well over 100 inputs, edges included. In 2,853 random projects the sentence on whether borrowing lifts or lowers the return was right every time. I also read the energy lessons that use these engines (`basics`, `metrics`, `midstream`, `finance`, `power`) and checked their sums by hand, and read one or two samples of each level of the drills that do. Finding 1 is the only thing wrong that I saw in them.

## What was not reached

- **Not in these engines, so not checked:** percent-of-index contracts, incentive distribution rights, drop-downs, preferential rights, title and environmental defects with thresholds and deductibles, allocated values, tax in an asset deal, inventory gains, FIFO and LIFO, depreciation for tax, tax equity, and what a project sells for after its contract ends. No sentence in the engines pretends to cover them.
- The tables were read by eye. Only the numbers behind them were compared by a test.
- The made-up examples (`EXAMPLE_...`) look plausible and fit together. I did not compare them with a source.

## What came of it (Claude, December 31)

All eight findings held, and all are fixed. The 23 tests that were expected to fail are ordinary tests now, and each fix has its own tests in `test/finance/energy`, with both sides of every new sentence in the table `FORKS` in `words.test.ts`.

1. **The drill on a gas plant** says that a plant earns nothing from selling power while it is off, and that some markets also pay it for being ready.
2. **The ceiling test** treats both sides alike. Deferred tax does not go below zero, and only as much of it comes off as is there. 2,500, 1,000 and 600 as in the finding, and a hundred random pools end at the value of their barrels. The SEC's own example still gives 13,630.
3. **The wind and solar project** sizes its loan on the lowest cash of the years the loan runs, and says which year that is: $49.8m for the example, with 1.3x in year 15. The loan stops at the cost less a credit, and the text says so. A project that stops covering its costs before the loan is paid back is refused with a sentence.
4. **The year of a gas plant** has a column for what is left after the other costs of running, when there are any.
5. **`toRaise`** counts the hole in the payout: 140 and 330.
6. **The sentences** have a version for ties, for zeros, and for each side. A seller that lost money on the wells before closing was missing too, and is in.
7. **Gas below zero** is allowed for a power plant and a gas plant, with its own words. In `marginalPrice` it has a result worth knowing: the plant that wastes gas comes out ahead. A coverage below 1.0x and an investor who pays nothing are refused, and depletion stops when the books are empty.
8. **The two comments** say what the numbers are.

`impairmentTest` still takes a fair value above the cash before discounting, because the cash is the company's own view of prices and the fair value is a buyer's. It then says that there is nothing to write down.
