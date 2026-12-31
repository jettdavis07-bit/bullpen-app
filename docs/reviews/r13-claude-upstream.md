# R13: the upstream engines, checked blind

Files: `units.ts`, `decline.ts`, `well.ts`, `reserves.ts`, `nav.ts`, `rbl.ts`, `hedging.ts` and `metrics.ts` in `src/finance/energy`. I wrote my own version of each function from the definitions, ran it against the engine, and only then looked at anything else. The test is `test/finance/review/r13-claude-upstream.test.ts`. It has 31 comparisons that pass and 34 tests marked `it.fails`, one or more for each finding below that is not a matter of taste.

**In short.** I found no wrong number among those that the app takes from these engines today. The wrong numbers (1 to 7) are in functions that no page calls, or at inputs that no drill draws. The wrong sentences (8 to 19) are in the `steps` and `say` of the engines, and no energy lesson, drill or model shows those. They matter as soon as somebody puts them on a screen.

**The house rules.** Nothing under "Oil and gas" in the handbook would embarrass anybody in an interview.

## Wrong numbers

**1. `well.ts`, `runWell` and `priceTable`: the IRR of a well that pays back very fast. Certain.**
Inputs: `area('midland').well` with `cost: 1.5, wait: 1`, oil at $70 and gas at $3.50. It says an IRR of -32.7%, next to an NPV of $14.4m and "The money is back after 2 months of sales." Right is about 5,869% a year, which is also what the engine says when plugging is zero. `priceTable` on that well at $20, $30, $40, $50, $70 and $90 says 64%, 316%, 827%, -32.9%, -32.7% and -33.0%. The last three should be 1,762%, 5,869% and 15,326%. It also happens at less extreme costs: `cost: 5, wait: 0` at $110 oil gives -32.9% where 1,356% is right.
Why: sealing the well makes the last flow negative, so the cash changes sign twice and two rates fit. `irr` in `tvm.ts` takes the one nearest 10%. That is meant for yearly flows, and `runWell` (line 175) gives it monthly ones, so it picks the rate nearest 10% a month. This well flips to the negative rate once the right one passes 23% a month, about 1,130% a year. With no wait and oil at $70 that is any cost below $3.2m.
A cure I tried on 277 random wells, with every answer right: take the last entry of `irrReport(v.flows).all`, which is the highest rate that fits.
Not met in the app: nothing calls `runWell` or `priceTable`.

**2. `nav.ts`, `runArea` and `runNav`: places that are not drilled in a bad year disappear. The sentence is certain, the number is likely.**
Inputs: the Delaware land of the first producer (320 places, 40 a year), oil at $25 for four years and $70 after that, gas at $3.50. In the first year a new well would lose money, so by the engine's own rule none is drilled. The engine still uses up 40 places at a value of zero and says "320 wells, 40 a year, so the last is 8 years away. The first ones are worth $0m each on the day they are drilled." Only 280 are drilled.
Right: a place that was not drilled is still there. If those 40 wait their turn, the land is worth $1,482m before the haircut. The engine says $1,309m. Not met in the app, which uses `inventory` with one value for every well.

**3. `reserves.ts`, `priceMove`: a gain shown as a fall. Certain.**
Inputs: `EXAMPLE_GROUPS` from $45 to $70. The undrilled wells go from -$50.2m to $244.0m, and `rows[2].value` is -5.86, which reads as a fall of 586%. From $45 to $48 they go from -$50.2m to -$15.0m, and it says -70%. A value below zero is no base for a percentage. Right: null whenever the value before is zero or less. Not used in the app.

**4. `hedging.ts`, `markToMarket`: the premium is left out and nobody is told. Likely.**
Inputs: `{ kind: 'put', floor: 60, premium: 3 }`, volumes `[1, 1]`, forwards `[70, 55]`. It says $5m if forward prices come true and $4.9m today, "This is an asset". The top of the file says "A premium counts on the day the hedge pays out", `payoff` and `settle` do it that way, and `hedgeBook` with the same put and the same prices says -$1m (-$3m and then $2m). Right: take off the premium that is still owed, or say in the step that it has been paid already. Not used in the app.

**5. `nav.ts`, `priceLever`: shares that lose more than everything. Certain.**
Inputs: `{ kept: 50, cost: 20, wells: 3000, debt: 2700, move: -0.2 }`. It says the shares change by -333.33%, "What is left for shareholders goes from $300m to -$700m." With `debt: 1000, move: -0.7` the margin turns negative, and it says the wells are worth -$500m and the shares lose 175%. Right: shares lose 100% at most, and the lenders are $700m short in the first case. Wells that lose money on every barrel get shut, so they are worth nothing, not less. The drill `energy.nav/lever` uses this function and only draws falls that leave more than 30% of the equity, so nobody sees it today.

**6. `reserves.ts`, `haircut`: wells nobody would drill take money off the price. Likely.**
Inputs: PDP worth 300 and PUD worth -50. It counts -$30m for the undrilled wells and says a buyer would pay $270m. Nobody has to drill them, so they count for nothing and the answer is $300m. `rbl.ts` does this right (a class below zero counts as zero), and `priceMove` says it in words ("a buyer would give nothing for it"). The drills only use values above zero.

**7. `metrics.ts`, `multiples`: multiples of a value below zero. Likely.**
Inputs: `{ equity: 100, netDebt: -500, ebitdax: 400, production: 40000, proved: 150 }`. It gives -1.0x EBITDAX, -$10,000 for a flowing boe and -$2.67 for a proved one. A multiple of a value below zero means nothing, and bankers print n.m. The function leaves out debt to EBITDAX when there is net cash, so it can leave these out as well. The drills only use values above zero.

## Wrong sentences

**8. `metrics.ts`, `ebitdax`: EBITDA and EBITDAX "are the same" when they are not. Certain.**
Inputs: `{ netIncome: -300, interest: 60, tax: -80, dda: 300, impairment: 500 }`. It gives -$20m and $480m, and says "Put back the write-down as well. A company on full cost has none on its income statement, so its EBITDA and EBITDAX are the same on this line." They differ by $500m. "None" was meant for the exploration cost and now points at the write-down, and companies on full cost are the ones that have to write wells down when they fail the ceiling test (Regulation S-X 4-10(c)(4), https://www.law.cornell.edu/cfr/text/17/210.4-10). The same happens with `paperHedgeLoss: 40` and `-40`. Right: say the sentence only when nothing else is put back, and name the exploration cost in it.

**9. `hedging.ts`, `hedgeBook`: three sentences that hold for swaps and not for every book. Certain.**
Two puts with a $60 floor on 1.5m barrels a quarter, with 1m produced and the market at $70 and $72: "If prices rise it owes money on barrels it never had to sell." A bought put never costs more than its premium. Say it for swaps, collars and three-ways only.
A $60 put for $3, with the market at $59 and $58: "The hedges cost the company money, and its barrels sold for more to make up for it." The loss of $3m is the premium, and the barrels sold for less than the floor.
A $68 swap on 2m barrels with 1m produced, at $80 and $82: the same sentence. The hedges lose $52m, and the barrels bring in $26m more than at $68. Only half is made up.

**10. `reserves.ts`, `priceMove`: "There is no change to compare." Certain.**
Inputs: `EXAMPLE_GROUPS` from $15 to $70. Nothing pays at $15 and every class pays at $70, so proved reserves go from nothing to 106.2m boe. Right: say that, and leave out the percentage.

**11. `reserves.ts`, `haircut`: "These are flowing or as good as flowing" for wells that are not drilled. Certain.**
Inputs: `{ category: 'pud', value: 200, keep: 1 }`. The sentence hangs on `keep` being 100%, whatever the class is. Right: say it for PDP only.

**12. `metrics.ts`, `capitalEfficiency`: new wells "made up for that too" when production fell. Certain.**
Inputs: `{ spent: 700, start: 70000, end: 60000, decline: 0.35 }`. "The old wells lost 24,500 on the way, and new ones made up for that too." New wells brought 14,500, so they made up for part of it.

**13. `nav.ts`, `runNav`: "a new well here does not earn back its cost, so none is drilled". Certain.**
Inputs: the first producer with oil at $38 and gas at $3.50. The Delaware well brings back 1.05 times its cost and earns 1.3% a year. It earns back its cost from about $37 and passes the test at 10% from about $43, so the sentence is false in between (for the Midland well, between $35 and $42). Right is what `reserves.ts` says: it earns back its cost, but not 10% a year on top.

**14. `decline.ts`, `afterDrillingStops` with `b: 0`. Certain.**
Inputs: `{ initial: 100, decline: 0.4, b: 0 }` and 5 years. "Most of it came from young wells, which fall fastest", and then "older wells fall more gently". On an exponential curve every well falls by the same share at every age, and the engine's own numbers say 32.97% each year. One lesson uses this function, with a curve that does ease, and it shows only the numbers.

**15. `hedging.ts`, `settle` and `realizedPrice` with a local price. Certain.**
`realizedPrice` with the market at $90, local barrels at $86 and a $78 cap: "sold at the market price of $86.00", and then "costs $12.00 on each". The $90 that explains the $12 is never named. `settle` for a $68 swap with the market at $75 and a local price of $71 says "The barrel is sold at the market price as always" over a sum that starts from $71. Right: call it the local price, and name the benchmark the hedge settles on.

**16. `well.ts`, `runWell` for a company with half of a well. Certain.**
The Midland well with `working: 0.5`: "Take off the $4m the well costs", "The $0.05m it costs to seal the well". The well costs $8m and $0.1m, and the company pays half of each.

**17. `well.ts`, `monthSteps`: "The state takes a share of what is left, for production tax and property tax." Certain for Texas.**
In Texas, where several of the example wells could stand, there is no state property tax. Counties, school districts and other local bodies set it and collect it (https://comptroller.texas.gov/taxes/property-tax/basics.php). Right: the state and the county take a share.

**18. Sentences that are false when two numbers are equal or one is zero. Certain, and each is small.**
- `standStill`, 70,000 boe a day, 35%, $25,000, EBITDAX $612.5m: "Standing still costs more than the company earns". It costs exactly that.
- `allInCost`, $30 against an all-in cost of $30: "cannot replace what it sells and cover its bills". It can, with nothing left.
- `flowingBarrel`, paid $36,500, 1,000 boe a day, margin $30, decline 20%: "fall $0m short of the price, so the rest has to come from wells that are still to be drilled".
- `landPrice` with no production, $480m for 10,000 acres: "it would look like $48,000, and that is the mistake to avoid". $48,000 is the right answer there.
- `closeTheGap` with the price at NAV: "believes something better than the model does". With a gap equal to the undrilled wells ($20 each): "would not close the gap". It closes it exactly. With `perDollar: 0.2` and a gap of $20 it offers -$30 a barrel as "the price that explains the whole gap".
- `impliedByPrice` with the share price at NAV: "The market pays more than that".
- `eur` for a well that starts at 5 barrels a day with a limit of 10: "The well falls to 10 barrels a day after 0 years". It starts below. When the limit is reached on the last day of the forecast it says "before the well falls to the rate".

**19. Sums on the screen that cannot be done by hand. Certain, and small.**
- `fiveYearRule` takes 1.5 wells a year, prints "2 * 5 = 8" and counts 7.5 wells. Refuse it or print the 1.5.
- `inventory` with `rate: 0` prints "/ 0%".
- Taking off nothing prints as adding: "$500m + $0m = $500m" in `liquidity`, and the same in `standardizedMeasure` with no tax, `sellWells` with no cut and `standStill` with no decline. It comes from the shared helper in `tvm.ts`.
- `rollForward` with wells sold: the sum ends in "- 60" and the sentence lists only what was drilled, bought and revised.
- "1 wells a year", "1 wells, 1 a year", "The other 1 stay out".

**20. `PEERS` in `metrics.ts` against `PRODUCERS` in `nav.ts`. Certain, and small.**
The comment says they are the same company. Cinder Mesa Energy makes 60% oil in one and 55% in the other. Shares, net debt, EBITDAX, production, decline and NAV all fit 55%.

## Matters of taste

- `ebitdax` calls it EBITDA while a write-down is still taken off (-$20m in finding 8). The handbook leaves write-downs out of EBITDA. The drill `energy.metrics/x` says openly that it keeps the write-down in, and the word taken strictly allows it, so this is a choice between two rules in the same app.
- `afterUpkeep` says "Little has to go back in, so most of what it earns is really there" up to 40% of EBITDA. At 40% a multiple of 5x is really 8.3x. I would stop at about 25%.
- `rollForward`: "Replaced in all" leaves out the wells that were sold. Many companies report it that way. A company that sold 60 and ended lower still reads 150%, so a word about it would help.
- `well.ts`: when gas sells below zero at the well, the production tax goes down, as if the state paid some back. The Delaware well with a benchmark of $0.50 pays $3,846 less tax in its first month than it would at a local price of zero. I think the tax on gas stops at zero, and I did not look for a source.

## What I compared

My own versions, in scratch scripts first (the larger counts below) and then a smaller set in the test file, all with seeded random inputs and the edges.

- **Decline.** Rate, decline and volume against a walk of the curve in small steps, 1,950 points each. Months 7,800. First-year, nominal and tangent decline 325 each. Time to a rate 1,561, the switch 108, EUR 300, `curveFrom` 200, `fitCurve` 198 put back in, economic limit, `program` and `afterDrillingStops` 60 each. No differences.
- **Well.** 220 random wells: month it stops, every row, flows, NPV, cash, EUR before and after royalty, payback, multiple, finding cost, margins, years, interests. IRR against every root for 1,120 wells (finding 1). 314 breakevens put back in to an NPV of zero. Prices by year, and prices that dip and come back.
- **Reserves.** SEC price, five-year rule, PV-10, standardized measure, fading and haircuts 200 each, `valueGroup` 400, `reserveReport` 100, `rollForward` 150, reserve life, recycle ratio and `rateLikeHaircut` 50 to 60 each. No differences in the numbers other than findings 3 and 6.
- **NAV.** 40 random producers with price lists by year, mid-year, own rates and late starts: flowing wells, areas, overhead, NAV, what is implied, and the implied price put back in. 300 each of `inventory`, `closeTheGap`, `priceLever` and `navFromParts`, and 24 cells of `navGrid`.
- **Loan.** `borrowingBase` 263, `liquidity` 200, `redetermine` 60, `cures` 80, `sellWells` and `leverageTest` 60 each. No differences.
- **Hedging.** 9,032 payoffs of all five kinds on both sides of every strike, with a premium and with a local price. `realizedPrice` 300, `hedgeBook` 120, `markToMarket` 78, `protect` 74, the chart and the table.
- **Metrics and units.** 250 each of nine functions, comps, medians and `valueAt`. No differences in the numbers other than finding 7.
- **Words.** All steps of every function, read at about ten inputs each.
- **Facts.** The rules and classes in `reserves.ts` agree with Regulation S-X 4-10 (a)(10), (17), (18), (22), (24) and (31), https://www.law.cornell.edu/cfr/text/17/210.4-10. Everything in `rbl.ts` (100%, 70%, 35%, the 30% cap, the 60% advance, a price below futures, twice a year, 30 days or six months, 3.5x) is inside the ranges of the bank regulator's handbook on oil and gas lending, pages 11 and 23 to 26, https://www.comptrollerofthecurrency.gov/publications-and-resources/publications/comptrollers-handbook/files/oil-gas-exploration-prod-lending/pub-ch-oil-and-gas.pdf.

To see whether the tests notice anything, I put eight mistakes into my own versions (360 days, NGLs at 31% of oil, tax on dry gas only, plugging paid in full by a part owner, a 34% count, a 31% cap, a three-way without the sold put, a quarter less of discounting). Each one was caught.

**Not reached.** I did not open the Society of Petroleum Engineers' own definitions, only the SEC's. I looked at `curveChart`, `paybackChart` and `wellTable` against the numbers by eye, for one well. I did not check whether the example wells and producers are realistic.

## What came of it (Claude, December 31)

All 20 findings held, and all 20 are fixed. The 34 tests that were expected to fail are ordinary tests now. Each fix also has its own tests, worked out by hand, in `test/finance/energy`. The sentences with two sides stand in one table there, `FORKS` in `words.test.ts`.

1. **A well that pays back very fast** gets the highest rate that fits, as proposed. Sixty random quick wells are checked for a rate above it that would also fit, and there is none.
2. **Places in a bad year** wait now. They are drilled once a new well earns back its cost again, and what is never drilled is counted and said. Delaware land with oil at $25 for four years comes to $1,482.2m before the haircut, which is the number in the finding.
3. and 10. **A price move** has no percentage when there was nothing before, or less than nothing, and it says in words what happened. Working on it turned up one more case: from $43 to $44 a barrel the value of the example's proved reserves falls 3.6%, because wells that earn back their cost but not 10% on top join the list. The sentence said that costs do not move with the price, so value moves more. It has its own words now.
4. **A hedge book** at market prices takes off a premium that is still owed, like the two functions beside it. Leave the premium out once it is paid.
5. **Shares** lose 100% at most, and then the sentence is about the lenders.
6. **A haircut** counts a class that would lose money as zero, because nobody has to drill it.
7. **Multiples** of an enterprise value below zero are left out, with a sentence that says why.
8. to 20. The sentences have a version for each side, the ties and the zeros, and Cinder Mesa Energy makes 55% oil in both places.

Of the matters of taste, `afterUpkeep` has three bands now (up to 20%, up to 40% and above), and `rollForward` tells the reader to ask about barrels that were sold. Two stay as they are. `ebitdax` keeps a write-down inside EBITDA, and the drill that uses it says so. Production tax on gas sold below zero can fall below zero, because nobody has found a source for the opposite.
