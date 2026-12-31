# R13: blind check of the credit engines

Files checked: `bond.ts`, `rates.ts`, `ratios.ts`, `waterfall.ts` and `equity.ts` in `src/finance/credit`. I wrote my own version of every function from the rules and from the promises in the types, ran both on random inputs, and opened the sources only after that. The tests are in `test/finance/review/r13-claude-credit.test.ts`. A finding that could be tested is there as `it.fails`, with what is right beside it.

No convention in the handbook would embarrass a student in front of a finance person.

**What a student can meet today: only finding 21, which is small.** The lessons and drills take numbers from these engines and almost none of their sentences, and their inputs stay clear of the wrong numbers below. The rest matters as soon as somebody uses more of the engines.

In the waterfall findings, "the three claims" are a loan of 200, bonds of 300 behind it, and junior bonds of 100 behind those.

## Wrong numbers

### 1. `waterfall.ts`, `shareOut` and `waterfall`: a claim can jump the line, depending on how ranks are written (certain)

- First lien 100 with `rank: 1`, second lien 100 listed after it without a rank, value 100: 50 and 50. Right: 100 and 0. At a value of 150 it says 75 and 75. Right: 100 and 50.
- Secured 100 with rank 10, unsecured 100 with rank 20, junior 100 without a rank, value 100: the junior claim gets all of it. Right: the secured claim does.
- Loan 100 on assets of 50, second lien 100, junior 100, value 150. With ranks 1, 2 and 3 it says 50, 100 and 0, which is right. With ranks 1, 1.5 and 1.9 it says 100, 50 and 0.
- Loan 100 on assets of 50 (rank 1), bonds 100 (rank 2), trade 100 (rank 3), value 150. Listed in that order the bonds get 66.67. Listed as trade, bonds, loan, with the same ranks, they get 100.

Why: the type says that a claim without a rank comes after the one before it. The engine gives it its position in the list, counted from zero, and that number collides with the ranks that were given. A shortfall is put half a rank before the junior claims, which is ahead of the second lien when ranks are less than a half apart. And it joins the first unsecured claim in the list, not the first by rank.

A fix that worked in a copy: give a claim without a rank a place right after the one listed before it, number the places 0, 1, 2 and so on, and look for the first unsecured place by number. App: not met, because every caller gives a rank to all claims or to none, in whole numbers, in line order.

### 2. `waterfall.ts`, `planOf`: cash and new debt go down the list, not down the line (certain)

Value 400, new debt 150, bonds 300 listed first with rank 2, loan 200 listed second with rank 1. It says that the bonds get all $150m of the debt and 20% of the stock, and "Secured lenders now hold 80% of it." Right: the loan gets the debt and 20% of the stock, and the bondholders own 80%.

Why: the promise is "each handed out from the top of the line down". What each claim is due follows the ranks, but the loop that pays it out follows the list. In 461 random plans with the list out of order, 328 were wrong and 175 named the wrong owner. App: not met, because the claims are listed in order.

### 3. `waterfall.ts`, `planOf`: two claims in the same place get different things (certain for the mix, the totals are right)

Two bonds of 100 with rank 1, value 150, cash 50. It says that the first gets $50m of cash and 25% of the stock, the second gets no cash and 75%, and the second is the owner. Right: $25m of cash and half of the stock each. In 600 random plans with two claims in one place, 437 were wrong and 121 named the wrong owner.

Why: claims with the same rank are promised to share alike, and inside a class a plan has to give everybody the same treatment (11 U.S.C. 1123(a)(4), https://www.law.cornell.edu/uscode/text/11/1123). Which of the two gets the cash depends only on the order of the list. A fix that worked in a copy for this and for finding 2, with no mistake left in 1,661 plans: walk the places in line, and split the cash and then the debt of each place by what each claim there is due. App: not met.

### 4. `waterfall.ts`, `waterfall`: no fulcrum when a lender's assets take all of the value (certain)

Land loan of 200 on assets of 120, trade 240, value 120. The lender gets 60%, `fulcrum` is null, and the sentence is "The value is used up exactly where one claim ends, so nobody below that gets anything." Right: the fulcrum is the land loan, which is what the type promises (the first claim that is not paid in full although something was left for it). `planOf` on the same input says that this lender owns 100%.

It is the same for every value up to 120, for 130 with costs of the case of 10 ahead, and for 250 with a bankruptcy loan of 50, a land loan of 300 on assets of 200, and trade of 100. Why: the part that the assets cover counts as a claim of its own, and that part is paid in full. App: not met. The one drill with collateral always leaves something after the land.

### 5. `waterfall.ts`, `recoveryCurve`: the turning points leave out collateral (certain)

The same land loan and trade claim, up to a value of 500. It says that the land loan is whole at 200 and that trade runs from 200 to 440. Right: trade starts at 120, and both are whole at 440. Its own series says so: at a value of 300 the land loan gets 165, and at 439 it gets 199.75. Why: the turning points are worked out with `collateral` taken off. App: not used.

### 6. `waterfall.ts`, `planOf` with `management`: lenders who should be whole pay for the managers while old owners keep stock (likely)

Value 700, the three claims, new debt 150, managers 10%. It says loan 195 (97.5%), bonds 270 (90%), junior bonds 90 (90%), and old common stock keeps $90m. Right: 200, 300 and 100, managers $55m, and $45m for the old owners. At a value of 400 it says 195 and 180, and right is 200 and 175.

Why: owners may keep nothing while a class of creditors that votes no is short (11 U.S.C. 1129(b)(2)(B)(ii), https://www.law.cornell.edu/uscode/text/11/1129). The engine shrinks every holder by the same 10%. Real plans do often say that all new shares are diluted by the managers' part, and when one class holds all of the stock that gives the same answer. Take the managers' part off the value first and then go down the line. App: not used.

### 7. `waterfall.ts`, `planOf` with `gift` (certain for the unknown name and the words, likely for the rest)

- Value 400, the three claims, new debt 150, a gift of 5% to the junior bonds: the loan drops to 98.75%, although the bonds behind it still get 63.3%. A gift comes out of what the giver was due. Here that is the bonds, and the loan stays whole.
- The reason says "Part of that is a gift from those ahead of it", but all of it is.
- A gift to a name that is not in the list: 5% of the stock, worth $12.5m, vanishes, and the shares add up to 95%. It should be refused.
- A gift to `common` past junior bonds that get nothing goes through without a word. The Second Circuit refused such a plan in 2011 (634 F.3d 79). At least the words should say that it can be fought.

App: not used.

### 8. `rates.ts`, `rateChange`: a floor is left out of what one point costs and of the even rate (certain)

- Floating 400, margin 3%, floor 2%, base rate 1%: "One point more costs. Only the floating part moves. $400m * 1% = $4m." Right: $0m, because one more point only brings the base rate up to the floor. Its own row for 1.5% shows a change of 0. With floating 1,000, floor 3% and a base rate of 1.7% it says $10m, and right is $0m.
- Floating 400, margin 3%, floor 4%, fixed 200 at 6%: "Base rate at which both cost the same" is 3%. Right: there is none, because the loan never costs less than 7%.

Fix: the bill at one point more less the bill today, and no even rate when it lies below the floor. App: not met, no caller gives a floor.

### 9. `bond.ts`, `days30`: one day too many from the last day of February to a 31st (certain)

2025-02-28 to 2025-03-31 gives 31, right 30. To 2025-05-31 it gives 91, right 90. 2024-02-29 to 2024-05-31 gives 91, right 90. 2025-02-28 to 2025-08-31 gives 181, right 180. So a 5% bond that falls due on 2030-08-31 and changes hands on 2026-03-31 has 31 days and $0.43 of interest, and right is 30 days and $0.42.

Why: the rules are applied one after the other. The first date turns into the 30th, and after that a 31st in the second date turns into the 30th too (https://en.wikipedia.org/wiki/Day_count_convention, 30/360 US). The engine skips the second rule when the first date is the end of February. App: not used. The spreadsheet has a `days30` of its own in `src/sheet/engine/functions/dates.ts`, which is not my part and is worth the same look.

### 10. `bond.ts`, `onDates` with `priceBond` or `accruedInterest`: a whole coupon is lost on the last day of a period (certain, one day in some half years)

6% paid twice a year, due 2030-12-01, changes hands on 2026-05-31. `onDates` says 180 of 180 days and $3.00 of interest, but it hands on a bond with 4.5 years to run. `accruedInterest` of that bond is 0 and the full price at 6% is $100.00. Right: $3.00 and $103.00. One day earlier it says $2.98 and $102.98. The quoted price is right both days.

The same thing one day before the end, settled 2030-05-30 and due 2030-05-31: 0 years are left, and `priceBond` refuses with "A bond needs some time left to run." App: not used.

### 11. `ratios.ts`, `testCovenants` for `fixedCharge` (likely, and certain without charges)

- EBITDA 100, debt 400 at 8%, capital spending 20, repayments 10, limit 1.25: "EBITDA can fall by 15.5%, to $84.5m, before the promise is broken." Put $84.5m back in and `ratiosOf` gives 1.342, not 1.25, because tax falls with EBITDA. Right: it breaks at $79.33m, a fall of 20.7%. The type admits that tax is held still, the sentence does not, and `breakEven` in the same file lets it fall.
- No interest and no repayments, EBITDA 50, capital spending 60, limit 2: "The promise is broken. It takes $60m of EBITDA, and the company has $50m." With no capital spending: "EBITDA can fall by 75%, to $12.5m, before the promise is broken." There is no charge to cover, so it cannot break. The other three tests say that.

App: not met. It tests leverage and interest cover only, and those are right.

### 12. `bond.ts`, `moveOf` in the last coupon period (certain for the sentence, a choice for the number, small)

5% paid once a year, half a year left, yield 5%, two points up: "The real price is -$0.01 better, and that is what convexity means." `missed` is below zero, which the type rules out. The printed sum "-0.48 * 2% = -0.95%" does not work out either.

Why: the engine prices that period with plain interest, which is the market's way, and that price moves by 0.4878. The duration it gives is 0.4762, the one for interest that compounds. A spreadsheet's MDURATION has no special case and gives 0.4762 as well (https://learn.microsoft.com/en-us/dax/mduration-function-dax), so the number can stay if the sentence goes. To make the two fit, with t years left: duration t / (1 + y * t), and convexity twice the square of that. App: not met, the drills use whole years.

### 13. `bond.ts`, `yieldsOf`: the yield to a call that is not on a coupon day (certain, small)

8% once a year, 7.5 years left, callable at 104 in 3 years, price 107: 6.601%. Right: 6.597%. The buyer pays $111.00 with the interest earned so far, gets $8 after 0.5, 1.5 and 2.5 years, and $108 after 3 years. The engine counts coupon days back from the call and so gets the interest earned so far wrong. (A spreadsheet that is given the call day as maturity does the same.) In 2,496 random cases with a call a year or more away it was off by 3.7 basis points at most. Close to the call it is more: 5.6%, 7.5 years, callable at 102 in a quarter of a year, price 88.5, gives 64.3%, and right is 65.3%. App: not met, calls fall on whole years.

### 14. `ratios.ts`: answers to inputs that need another one (certain, edges)

- `scorecard`: EBITDA 100 and debt 100 with no interest is graded BB. The same company with $1m of interest is graded AA-. No interest counts as the worst cover there is, and it should count as the best.
- `stress`: EBITDA of -10, debt 100 at 8%, capital spending 5. A fall of 20% gives an EBITDA of -8. The bad year makes the loss smaller, and the cash burned goes from $23m to $21m. Refuse it, or make the loss bigger.
- `debtCapacity`: EBITDA 0 and cash of 10 a year for 5 years gives "about $39.9m of debt, or ∞x EBITDA", and an EBITDA of -5 gives "-7.99x EBITDA".
- `ratiosOf({ ebitda: 100, debt: 0 })` is refused with "Say how much interest the company pays". No debt means no interest.

App: not met.

### 15. `bond.ts`, `yieldAt`: refuses long bonds without a coupon when they are counted monthly (certain, edge)

No coupon, 26 years or more, 12 times a year, or 78 years and 4 times a year: "No yield gives that price." At 7% the 30-year bond has a price, and its yield is 7%. Why: at the low end of the search, -90% a period, the price is too big for a number. App: not met.

## False sentences beside right numbers

### 16. `waterfall.ts`, `sevenOrEleven` (certain)

- Pieces of 200 at 50% and 300 at 40%, selling costs 10%, running 150, case costs 10. The step "Kept running" says "The business is worth more alive, and the longer case costs more." The last line of the same answer says "Selling the pieces brings $58m more, so there is no case for keeping it running." The step is written whenever there are case costs, whatever wins.
- Land of 900 that sells for all of it, running 1,200, the three claims: "Keeping it running is worth $300m more to the creditors as a group. Common stock gain from it." The creditors are whole both ways, and all of the $300m goes to the shareholders.
- Selling costs of 5% are taken when `costs` is left out. The type does not say so.

App: the numbers are used, the sentences are not shown.

### 17. `waterfall.ts`, `waterfall` (certain)

- The three claims at a value of exactly 600: every creditor is paid in full, and common stock says "Creditors are not paid in full, so nothing is left for them." It is the same when the money runs out among the preferred holders, who are not creditors.
- The money runs out at the costs of the case: "If the company comes through this, they are the ones who end up owning most of it." A plan has to pay those costs in full and in cash unless their holders agree to less (11 U.S.C. 1129(a)(9)(A)). Without that there is no plan, and the case ends in a sale or in Chapter 7. A bankruptcy loan can turn into shares, but only if its lenders agree.
- Costs 10, the land loan of finding 4 and trade 240, value 290: "Mortgage lender are owed $120m and get all of it." It is owed $200m and gets $160m. $120m is what its assets cover.
- Three bonds in one place, 100, 110 and 90, value 150: "The value runs out at bond B, who get 50% [...] they are the ones who end up owning most of it." Bond B gets 36.7% of the value.
- A value of 0: "The value is used up exactly where one claim ends", and the first in line is told "Everybody ahead of it takes all there is".

App: not shown.

### 18. `bond.ts`, `priceBond` between two coupons (certain)

- 6% once a year, 4.75 years left, yield 6%: "the bond is worth $99.97. It pays 6% and buyers want 6%, so it has to sell below $100.00."
- 4.5 years left, yield 5.99%: "It pays 6% and buyers want 5.99%, so it has to sell below $100.00." The bond pays more than buyers want.
- Right: it is a bond at face value. It is quoted a few cents under because the interest earned so far is counted plainly and the price compounds. Take the reason from the coupon and the yield, and mention the few cents.
- For 4.75 years left the step says "The $100.00 comes 5 years from now."

App: `priceBond` is not used.

### 19. `bond.ts`, `holdBond` with more than one coupon a year (certain)

6% twice a year, 10 years, bought at 6%, held 3 years, sold at 6.01%: "or 6.07% a year. That is less than the 6% it was bought at." With no change in yields: "6.09% a year. That is the yield it was bought at". 8% monthly, sold at 8.1%: "8.15% a year. That is less than the 8%". Growth over a year is held against a yield that compounds twice or twelve times. The engine has the number that fits, `asYield`: 5.98%, 6% and 7.86%. Print that one next to the yield. App: not used.

### 20. `equity.ts`, `greenshoe` (likely for the first, certain for the others)

- 20m shares at $20, stock at $25: "They sold at the IPO price and bought at the IPO price, so nothing is made on the extra shares." The banks buy at the IPO price less their part, so they earn that part on these shares too: 3m shares at $20 and 7% is $4.2m. The cover of a 2023 IPO prospectus shows it: the option is priced at the IPO price after the underwriting discount (https://www.sec.gov/Archives/edgar/data/1639438/000162828023022472/cava-424b4x61623.htm). Say "beyond their usual part". The drill on this already does.
- Stock at exactly $20: "Nobody pays the company $20.00 for that" and "They sold high and bought back lower. 3m * ($20.00 - $20.00) = $0m". They bought back at the same price.
- `size: 0`, stock at $25: "the option to buy at $20.00 is worth using", "It sells the extra shares too" and "the banks buy 0m shares from the company". There is no option.

App: the sentences are not shown.

### 21. `ratios.ts`, `ratiosOf`: depreciation is taken to be the same as capital spending, and nobody is told (likely, small, **on a page today**)

When `depreciation` is left out it is set to `capex`. The type does not say so and no step shows how tax comes about. The slider "Take the sales down" in `src/content/lessons/mkts/credit.ts` prints EBITDA $25m, new lanes $8m, interest $9m, tax $2m and $6m left. A reader who takes 25% of $25m less $9m gets $4m. The number is fine if the spending on lanes counts as depreciation. One sentence on the page and one in the type would do.

### 22. `rates.ts`, `readCurve`: a hump is called flat (likely)

1 year 4%, 5 years 5.5%, 10 years 4.1%: "The curve is flat. Long loans pay about the same as short ones." The middle is 1.4 points higher. Only the two ends are compared. App: the lesson reads `shape`, but its two sliders cannot make a hump like that.

### 23. `ratios.ts`, `stress` when tax was given (certain)

EBITDA 100, debt 400 at 8%, capital spending 20, a fall of 20%. With `tax: 10`: "Only tax falls, to $10m." It was $10m before and is held there. With `tax: 0`: "there is no profit to tax", next to a profit of $28m. With a fall of 0% and no tax given: "Only tax falls, to $12m", and it does not fall. App: not used.

### 24. `bond.ts`, `riskOf` and `yieldsOf` (certain)

- One year left, 5% once a year: "The average is 1 year, which is less than 1 year because the coupons bring some of the money back sooner. Only one payment is left here."
- `yieldsOf` between two coupons, 8%, 7.5 years, price 107: "the rate at which every payment together is worth $107.00". It is $111.00, the price and the interest earned so far. For 6% twice a year, 4.75 years and a price of 98 it is $99.50.

App: not shown.

### 25. `waterfall.ts`, `planOf` with `cash` (likely, or a matter of definition)

Value 400, new debt 150, cash 30: stock of $220m, and the creditors share $400m in all. The type calls `value` what the business is worth as a going concern, and that leaves cash out. Then the stock is worth $250m and the creditors share $430m. Change the sum, or say that `value` includes the cash. App: not used.

### 26. Small ones, all seen in the output

- `creditSpread` with a yield below the Treasury's: "pays -50 basis points more than a Treasury".
- `buyerPrice` with two equal rates: "At 8% the same EBITDA carries more debt", and the debt is the same.
- `rateChange` with EBITDA of -20: "EBITDA covers it -0.63x then, against -0.71x today."
- `ratiosOf` with debt of 800 on a value of 700: "What share of a sale would go to lenders. 114.29%". It cannot be more than all of it. With tax and no capital spending: "What is left after interest, tax."
- `testCovenants` with no debt and EBITDA below zero: `ok` is false, and the sentence says "it cannot break this promise".
- `convertibleBond`: "How far the stock has to rise before the shares are worth as much as the bond" says 30% also when the bond trades at $1,100, where it takes 43%, and -13.33% when the stock is above the conversion price already. With a coupon above what a normal bond pays: "In return the company pays 9.5% and not 7%, which saves -$5m a year" and "The company had cheap debt and saved -$25m of interest."
- `followOn` with a loss: "The same profit is spread over more shares", and `eps.change` is -9.1% while the loss for each share gets smaller. At the market price: "the stock goes from $50.00 to $50.00". At 1% under a price of $2.00: "Selling at the market price takes nothing from them."
- `rightsOffering` at the market price: "down from $50.00" to $50.00.
- `priceBond` with no coupon at a yield of -1%: "the way from $105.15 up to $100.00".
- `shareOut` with two lenders on different assets worth 80 each and a value of 100: the first one listed gets 80 and the other 20. Assets cannot be worth more than the whole, so it should be refused or shared. `sevenOrEleven` also uses one figure for collateral in both chapters, although a quick sale brings less.

### 27. Matters of taste

- `CLAIM_KINDS` says "in the usual order" and has senior bonds ahead of trade creditors. In law they rank alike unless somebody agreed to wait.
- It also has junior bonds behind trade creditors. Such bonds usually agreed to wait for the senior debt only, so trade creditors gain nothing from it. The order of the list decides, so a caller can set it right.

## What was compared

The first number is what I ran while checking, the second is what stays in the test file.

| What | Cases run | In the test file |
|---|---|---|
| Bonds: price, interest earned, payments, yield, duration, convexity, basis point | 696 | 600 |
| Prices turned back into yields, on a grid | 1,056 | in the row above |
| Yields to maturity, call and worst | 400, and 2,496 calls off a coupon day | 200 |
| Real moves against the estimate | 397 | 200 |
| Holding a bond | 400 | 300 |
| Credit spreads, price curves | 100 and 4 | 1 and 1 |
| 30/360 days between two dates | 1,481 | 1,500 |
| Dated bonds, both day counts | 1,500 | 600, a third close to the end |
| Published examples of a spreadsheet's own bond functions | 4 | 4 |
| Yield curves with 1,213 forwards | 298 | 300 |
| Floating loans, buyers, swaps, swap values | 400, 200, 200, 200 | 200 each |
| Borrowers: every ratio, a bad year, break-even | 800 | 600 |
| Covenants put back in | 3,200 | 1,500 |
| Debt capacity | 295 | 200 |
| Scorecard: a weaker borrower never gets a better grade | 18,000 | 1,500 |
| Who gets what | 3,992 | 800 |
| Recovery curves | 60 | 1 |
| Plans | 3,125 | 400 |
| Chapter 7 next to Chapter 11 | 400 | 200 |
| IPO, greenshoe | 500 each | 300 each |
| Follow-on, rights, convertible, accelerated buyback | 400, 400, 400, 300 | 300 each |

Everything agreed apart from the findings above. I read the words for about 150 inputs, and then every sentence in the five sources. I also put 22 mistakes into a copy of the engines, one at a time, and the tests noticed all of them.

In a copy I tried fixes for findings 1 to 5, 8, 9, 11 and 12. Their marked tests then passed, and so did all comparisons.

## What was not reached

- The fixes were tried against my own tests only, not against the engines' own tests or the pages.
- Leases, interest paid in kind, debt of a parent behind debt of its subsidiary, sinking funds, notes with a floating coupon, and a first coupon that is longer or shorter than the others. The engines have no inputs for them.
- The tables behind the scorecard are the engine's own. I checked their order, not whether an agency would agree.
- `ipoRange` was looked at once.
- The screens. I read the code that calls the engines, and did not open the app.

## What came of it (Claude, December 31)

The findings held, and the corrections are in. The tests that were expected to fail are ordinary tests now, and the two places where the comparison left out a known mistake leave out nothing anymore. Each correction also has its own tests, worked out by hand, in `test/finance/credit`.

1. to 5. and 17. **The line** has whole places now: 0, 1, 2 and so on. A claim without a rank stands one step behind the claim listed before it, and only the order of the ranks counts, so 0, 1, 2 and 10, 20, 30 give the same line. Two lenders with different assets share a place when they get the same rank. The rest of a loan that its assets do not cover stands with the first unsecured place. `planOf` hands out cash, debt and shares along the same line, with the same mix for everybody in a place, and the turning points of the recovery curve count collateral.
6. **Managers' shares** come off first, so nobody is paid in full while the managers dilute them.
7. **A gift** comes out of the shares of those who stand ahead of whoever takes it, last in line first. An unknown name, or a gift that nobody can give, is refused.
8. **A floor** counts in what one point costs, and there is no even rate when the floor keeps the loan above the fixed one.
9. **Months of 30 days**: `days30` counts the last day of February as the 30th, and a 31st after it as well. The same function in the spreadsheet stays as it was, because it stands behind YEARFRAC and the bond functions, and Excel leaves that 31st alone there. A comment in both places says so.
10. **The last day of a period** keeps its coupon: $3.00 earned and $103.00 to pay. `Bond` can hold the number of coupons still to come, and `onDates` sets it on such a day.
11. **Fixed charges**: tax falls with EBITDA, so $79.3m and 20.7%. When a caller gives an amount of tax it is held, and the sentence says "as long as tax stays at $8m". Without charges the promise cannot be broken.
12. and 24. **The last coupon** is discounted with plain interest, and duration and convexity follow from that.
13. **A call between two coupons** has a yield of its own, from what is paid that day and interest earned so far on both sides.
14. **Edges of the ratios**: debt that costs nothing is the easiest to carry, a loss cannot fall by a percentage, nothing is a multiple of an EBITDA of zero, and a company without debt needs no interest rate.
15. **Long bonds without a coupon** have a yield, however often they are counted.
16. `sevenOrEleven` says who gains from each way, and does not praise the way that brings less.
18. to 23., 25. and 26. The sentences have a version for each side, the ties and the zeros. A bond is compared with one whose coupon is the yield, not with $100, a hump has its own name, and the convertible's premium is the way to the conversion price. In `convertibleBond` there is no even price when the bond pays more than a normal one, so `even` can be null.

Of the matters of taste, one is in: the type of `CLAIM_KINDS` says that trade creditors and senior bonds rank alike unless somebody agreed to wait, and that the list decides.
