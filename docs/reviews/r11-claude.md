# Review r11-claude: dcf.ts, wacc.ts, tvm.ts, returns.ts

Checked blind on December 31, 2026: my own version of every function that values something was written and run before I opened the sources. The forecast table, the charts, finding 6 and parts of findings 7 and 13 came afterwards, from reading them. The tests are in `test/finance/review/r11-claude.test.ts`: 20 comparisons that pass, and 31 tests marked `it.fails`, one for each mistake that a test can hold.

**In one paragraph.** With plain inputs every number I compared is right, in all four files. One set of sentences is wrong and reaches students today: the working behind every WACC says who "put in" how much, and the weights are market values (finding 1). The other findings are in functions the app does not call yet, or in inputs it does not pass. Two of those give wrong numbers: tax savings in a year without a tax bill (finding 2), and a value of 28 quintillion where the rate equals the growth (finding 3).

**About our conventions.** None of those in the handbook would embarrass somebody in an interview. The line at 4% for growth forever holds up too: the Congressional Budget Office expects the US economy to grow 3.8% a year in dollars, inflation included, from 2029 to 2036 ([outlook of February 2026](https://www.cbo.gov/system/files/2026-02/61882-Outlook-2026.pdf), Table 2-1).

## In the app today

### 1. `wacc()`, the words in `parts[].why` and `steps[].say`: a share of the value is not what somebody put in
**Certain.** It says "Shareholders put in 60% of the money and want 11% for it", "Lenders put in 40% and charge 7%", "Preferred holders put in 10% and get 10%", and with a single part "Only one group put money in". The weights are market values, and the file says so at the top. What shareholders and lenders put in is close to the book value, which is the mistake that our own drill "Market value or book value" warns against.

Three questions where a student can see that it is false:

- `dcf.wacc/market`, level 3, seed 1. Bonds were sold for $1,000m with a 4% coupon. They are worth $820m today at a yield of 7%, next to shares worth $1,230m. The answer says lenders "put in 40% and charge 7%". They put in $1,000m and they get 4%.
- `dcf.wacc/target`, level 2, seed 1. The company is private and "nobody can see what its equity is worth", so the weights come from three other companies. The answer says "Shareholders put in 75% of the money".
- `dcf.wacc/blend`, level 3, seed 1. Preferred stock was sold at $100, pays $8 and trades at $80. The answer says its holders "put in 10% and get 10%". They get 8% on what they put in. 10% is what a buyer gets today.

It is in every question of `dcf.wacc/blend` (levels 1 to 3), `check` (2 and 3), `market` (3) and `target` (1 to 3): 40 of 40 seeds each. They print it through `works` in `src/drills/dcf/wacc.ts`, line 17.

Right: "Equity is 60% of the value, and shareholders want 11%." "Debt is 40% of the value, and new lenders would charge 7%. Interest lowers the tax bill, so it really costs 5.25%." "Preferred stock is 10% of the value and costs 10%. Its dividend saves no tax." With one part: "The company is paid for in one way only, so that cost is the whole answer." The comment on `WaccPart.weight` ("Its share of everything put in") has the same slip.

## Wrong numbers, not in the app today

### 2. `apv()` and `leveredDcf()`: interest saves tax in years without a tax bill
**Certain under our own rule**, which is written on `FlowYear.taxes`: "A loss pays none and gets nothing back." With drivers the engine knows EBIT and does not look at it.

Inputs: revenue 200, 4 years, growth 40%, 30%, 20%, 10%, EBIT margin -20%, -5%, 2%, 15%, D&A 4%, capital spending 5%, working capital 10%, tax 25%. Debt of $300m at 8%, growth 3%, unlevered cost 12%. EBIT is -56.0, -18.2, 8.7 and 72.1, so the tax bill without debt is 0, 0, 2.18 and 18.02.

| | Engine | Right |
| --- | --- | --- |
| Tax saved, years 1 to 4 | 6, 6, 6, 6 | 0, 0, 2.18, 6 |
| Value of the savings | $75.0m | $61.3m |
| Enterprise value | $342.6m | $328.8m |
| Equity value | $42.6m | $28.8m |
| `leveredDcf` at 15%, cash to shareholders in year 1 | -$84.8m | -$90.8m |

The words are wrong for the same reason: "Interest is deductible, so it saves 25% of itself in tax every year." The rule is tax times the smaller of interest and EBIT, and nothing when EBIT is below zero.

It also happens without a loss. Revenue 1,000, 5 years, growth 5%, EBITDA margin 25%, D&A 4%, debt of $2,500m at 9%: interest of $225m on EBIT of $220.5m saves $56.25m of a tax bill of $55.1m. That interest is 86% of EBITDA, and nothing says that US law lets a large company deduct only about 30%, which the handbook asks for.

The lesson and the drill on `dcf.levered` use both functions with plain cash flows, a profit every year and level or falling debt, so nobody meets this now.

### 3. `sensitivity()`, `valueDcf()`, `perpetuity()`, `working.perpetuity`, `working.annuity`: a rate equal to the growth, except for the last digit
**Certain.** `sensitivity({ forecast: [100, 100], rate: 0.05, terminal: { growth: 0.02 } }, 'rate', [0.05, 0.04, 0.05 - 0.01 * 2], 'terminalGrowth', [0.02, 0.03], 'ev')` writes 27,983,531,665,214,730,000 in the cell for 3% and 3%. It should be null, which the chart shows as n/a. The rate is 3.0000000000000002% after two steps down from 5%, which passes the test "growth below the rate". Of 140 pairs that are equal on paper, 24 got a number.

`working.annuity(100, 0.07, 10, { growth: 0.06999999999999999 })` prints "$100m / (7% - 7%) = $7,205,759,403,792,807,000m". `annuity()` itself gives the right $934.58m.

Right: treat a gap below about 0.0000001% as no gap at all, in `checkGrowth`, in `cell`, in `perpetuity` and in the branch of `working.annuity`. The app's tables stay clear of this: rates from 7% to 12% against growth from 1% to 4%.

### 4. `withVar()`, `sensitivity()`, `tornado()` with `terminal.normal`: the change does not reach the years after the forecast
**Likely.** The names say "Margin, change each year", and the comment says it is "added to every year". A normal year that gives its own margin, capital spending or working capital stays as it was, although it stands for every year after the forecast.

Revenue 1,000, 5 years, growth 5%, EBIT margin 20%, D&A 4%, capital spending 4.5%, working capital 10%, tax 25%, rate 10%, growth forever 2.5%. Two points of margin either way move the value by $455.7m when the normal year takes over the last year's 20%, and by $130.7m when it gives the same 20% itself. It is the same company with the same value to start with. In a tornado beside the rate, revenue growth and capital spending (a point either way) and growth forever (half a point), the margin drops from second place to last. Right: move the normal year's figure as well, or say in the label that only the forecast years change. `terminal.normal` and `tornado` are not used in the app.

## Wrong or misleading words, not in the app today

### 5. `waccCurve().say`: three cases where it is false
**Certain.** The lesson only takes the first point, never the sentence.

- No tax and lenders who never ask for more (`tax: 0, spread: () => 0`, risk-free 4%, premium 5%, unlevered beta 0.8): "WACC starts at 8%, bottoms out at 8% with 20% debt, and is back up to 8% at 90%. Past the bottom, lenders and shareholders raise their price faster than the cheap debt helps." WACC is 8% everywhere, and the bottom is the last digit of the computer. Right: without tax the mix makes no difference.
- `debtShares: [0.4, 0.5, 0.6]`, beta 1, tax 25%: "Debt never helps here. WACC is lowest, at 8.74%, with the least debt." The same company has 9.00% without debt and 8.69% at 30%. Debt helps, and the list starts past the best point.
- `debtShares: [0.6, 0.3, 0]`: "is back up to 9% at 0%". The list has to be put in order first.

### 6. `apv()`, "because the debt moves with the business" when it does not
**Certain.** It says so whenever `shieldRate` equals the unlevered cost. Flows 100, 105, 110, debt of $400m at 6%, tax 25%, growth 2%, unlevered cost 10%, `shieldRate` 10%: the debt stays at $400m forever while the business grows 2% a year. The savings of $60m are those of level debt. Debt that did move would save $71.3m. Right: say it only when the debt grows with the business, or let `debtGrowth` follow the growth in that case.

### 7. `runDcf().warnings`
**Certain, each of them small.** `runDcf` is not used in the app.

- `no-equity` with no claims at all (flows -10, -10): "The claims ahead of the shareholders are worth more than the business." There are none, and the business itself is worth less than nothing. It also says "more" when the debt is exactly the value of the business.
- `last-flow` for flows 10, 0: "Free cash flow is still below zero when the forecast ends". It is zero. It also says this when the last forecast year is positive and only the normal year is negative.
- A multiple of a loss gives no warning. EBITDA of -$63.8m in the last year at 8x, with $2,000m of cash: "Suppose the business is sold at the end of year 5 for 8x that year's EBITDA. 8x * -$63.8m = -$510.5m", which takes $317m off today's value, and the list of warnings is empty. A multiple of a loss means nothing, and bankers write NM. `last-flow` even advises "or use a multiple" to a company in that place.
- `capex-below-da` for a company that shrinks 5% a year forever: "It cannot use things up faster than it replaces them forever." It can, and that is how it shrinks. The warning should stay away when growth forever is below zero.
- `methods-apart` with `use: 'growth'`: "and you used 30x". The multiple was only there to compare with.
- Numbers too small to print: "only 0 points above the growth rate" (9.99% against 10%), "cash flow then shrinks 0% a year forever".

### 8. `runDcf().steps`, one forecast year with a part of it left and mid-year cash: the reason is not the reason
**Certain, small.** Flow 100, rate 10%, half a year left, growth 2%: "Cash comes in through the year, so it uses the last year's mid-year factor. $1,275m / (1 + 10%)^0 = $1,275m". The table shows 0.9765 for that year. With a quarter left it prints a power of -0.25. The number is right: the value by growth stands half a year before the end of the last year, which here is today, or even before today. With two years or more the sentence is true.

### 9. `runDcf().steps` with `terminal.normal`: nobody says that the year was made normal
**Likely, small.** "After year 5, cash flow grows 2.5% a year forever, and the first one is $150.5m" stands under a table that ends at $172.6m, which would give $176.9m (margin 20%, normal margin 17%). A reader takes it for a mistake.

### 10. `peerBeta().steps`: three reasons that contradict the sum beside them
**Certain, small.** The drill does not print them.

- A peer with preferred stock and no debt: "Peer has no debt, so its beta of 0.9 is already the risk of the business. 0.9 / (1 + (1 - 25%) * 0% + 11.11%) = 0.81".
- A target with preferred stock and no debt: "The target has no debt, so nothing has to be put back in. 0.81 * (1 + (1 - 25%) * 0% + 11.11%) = 0.9".
- Two peers: "Take the middle of the 2 unlevered betas, so that one odd peer cannot pull the answer." The middle of two is their average. Betas of 1 and 3 give 2.

### 11. `wacc()` without tax, and with preferred stock that has no cost
**Certain, small.** At a tax rate of 0: "Interest lowers the tax bill, so it really costs 6%", on debt that charges 6%. Two drills pass a tax of 0 and do not print it. And `preferred: 200` without `costOfPreferred` counts as free money: equity 500 at 12%, debt 300 at 6% and preferred 200 give 7.35%, with the words "get 0%". It should ask for the cost.

### 12. Signs: a plus or a minus in front of a minus
**Certain, small.** "$98m / (9% - -2%)" in `runDcf` and `leveredDcf` when cash flow shrinks forever, "(-$1,336.8m + -$137.6m) / 2" in `runDcf`, "(1 + -5%)^3" in `working.futureValue`, `presentValue` and `effectiveRate`, "4% + -1.5%" in `capm` with a beta below zero. `plus()` in `tvm.ts` already writes these properly. No drill reaches them: I found none in 6,600 questions.

### 13. Five edges
**Certain, small, none of them used in the app.**

- `apv` with no debt and an interest rate of 0 refuses: "The tax savings need a discount rate above zero." A company without debt has no savings, and the answer is the value of the business.
- `tornado` with a starting point that has no answer (rate 3%, growth 4%) returns `base: null` under a type that promises a number. It should refuse, as it does for the ends of the bars.
- `explainIrr(4, 2)`: the rule of thumb gives 72% and the truth is 100%. "That runs a little low at high returns" covers a gap of 28 points. `judgeGuess` would call the same guess "far".
- `yearsToReach(0.5, -0.05)` refuses with "money never grows", but money that loses 5% a year is down to half after 13.5 years, and that was the question.
- `irrReport` for 100 that becomes 110 in one day says "There is no IRR". There is one, past the end of the search at 72 billion times a year.

## Not mistakes, and good to know

- **Mid-year cash.** With year-end cash the three ways agree exactly where theory says they have to. With mid-year cash they drift apart, because interest and new loans are pulled half a year forward as well. Flows 100, 105, 110, growth 2%, debt always 40% of the value at 6%, WACC 9%, cost of equity 12%: both ways give equity of $901.7m at year end, and $941.4m against $947.3m with mid-year cash. In 300 random cases the gap went up to 5.4%. That is the convention and nothing is broken, but no sentence says so.
- **After the forecast** `leveredDcf` lets the debt grow with the business and `apv` holds it level, so one set of inputs describes two different companies. For the flows above with $400m of debt at 6% and an unlevered cost of 10%, `apv` gives $1,414.0m, and $1,456.0m if the debt grows 2%. The comments say it. The printed words of `apv` do not.
- `perpetuity` refuses growth above the rate with "have no value". The refusal in `valueDcf`, "The value would have no end", is the better one, because a student can read "no value" as zero. A matter of taste.

## What was compared

My versions pay out one year or one payment at a time, search by halving, or build the balance year by year. The counts are from before I opened the sources, or from the test file where that was the only run. The test file repeats the rest with fewer cases, in about a second.

| Engine | Cases | Different |
| --- | --- | --- |
| Growth factors, future and present values, effective and nominal rates | 336 and 36 combinations, with interest added 1 to 365 times a year or all the time | 0 |
| `cagr`, `yearsToReach` | 300 each | 0 |
| Annuities, their future value, perpetuities, `npv`, `discountTable`, with growth and due or not | 400 each | 0 |
| Dates: days over 365 around leap days, `xnpv` | 9 pairs, 600 lists | 0 |
| IRR, one or several or none | 201 lists and 126 dated lists against a search of 40,000 steps, 150 more lists made from rates chosen beforehand | 0 |
| The example in the [documentation of XIRR](https://support.microsoft.com/en-us/excel/functions/xirr-function) | 37.336% | 0 |
| Loans, every row, with and without a balloon | 400 loans | 0 |
| Returns: 12 pairs to know, 3 rules, the table, estimates, grades | 32 estimates, 160 guesses, 150 lists of flows | 0 |
| Betas with debt, preferred stock and a beta of debt, peers, `capm` with a size premium, `wacc` | 500 each, 1,969 peers | 0 |
| `waccCurve`, point by point | 8 curves | 0 |
| `valueDcf`: year end and mid-year, full and part first year, growth, multiple, one of the two or the average, normal year, losses, working capital from days or from a share | 600 valuations with 4,958 forecast years | 0 |
| Implied growth and implied multiple | 797 and 239, found by search | 0 |
| Equity value and price with every claim, options, stock units and convertibles | 500 | 0 |
| `fromStatements` | 250 company years | 0 |
| Tables and tornados | 250 tables with 3,162 cells, 1,673 bars | 0 without a normal year, see finding 4 |
| `dcfTable`, `breakdown`, both charts | 60 tables, 400 breakdowns, one chart each | 0 |
| `leveredDcf`, `apv` | 400 each | 0 with plain flows, see finding 2 |
| Constant debt to value, level debt, growing debt: the three ways against each other | 300, 200, 200 | below 0.000001% at year end |
| Warnings just on both sides of each limit | 12 limits | 0 |

Words: about 176,000 lines of working were read by a program for odd wording and for sums that do not come out, some 300 by eye, and 6,600 questions from 12 drill files were searched for the sentences in this review. To see whether the tests notice anything, I put 29 slips into the engines one at a time (a wrong half year, 360 days, tax given back on a loss, a limit moved by a point). Every one was caught.

## Not covered

- The files have no search for the input that gives a price, no beta adjusted for cash, and no WACC whose weights follow from its own value. There was nothing to check there.
- `events/words.ts`, `core/fmt.ts` and the words of the bridge and the share count print parts of these lines. I read them only where they showed up.
- I read the lessons on `dcf` by eye and searched the drills by program. Interview questions and models that repeat these ideas in their own words were not part of this.
- The comment that riskier debt has a beta of 0.1 to 0.3 has not been checked against a source. No student sees it.

## What came of it (Claude, December 31)

All thirteen findings were right, and all of them are in. The tests that failed pass now.

1. **WACC** names a share of the value. Nothing says any more who "put in" what.
2. **Interest saves no more tax than there was to pay**, in `apv` and in `leveredDcf`, also in the years after the forecast.
3. **A rate that equals the growth** but for the last digit has no value, in tables and in the formulas.
4. **"Change each year"** reaches the normal year after the forecast.
5. to 9. The best point of the WACC curve, debt that stays level, the warnings, the last factor and the normal year: each sentence has a version for the cases where it was false.
10. and 11. Betas say what preferred stock does, two peers have no middle, and preferred stock without a cost is refused.
12. No sign stands in front of a minus.
13. All five edges.

Of the remarks: how fast debt grows after the forecast can be set in `apv` now, and "has no end" took the place of "has no value". That mid-year cash pulls the three ways apart a little is the convention, and stays.
