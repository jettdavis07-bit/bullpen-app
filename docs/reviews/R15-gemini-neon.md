# R15 Independent Review of Engine Sentences

This report audits every sentence produced by the finance engines across all 8 files in `test/finance/said/`, plus targeted Node edge-case probes against `src/finance/`. Findings are ordered most serious first. Taste-only edits are omitted. Every candidate was verified directly in Node before inclusion.

Summary: 10 findings (7 `Certain`, 3 `Likely`).

## Findings

### 1. Asset deal DTL blames 15-year goodwill amortization and year 10 when `slow` cancels to zero
- **Confidence:** Certain
- **File and block:** `test/finance/said/merger.txt:911` (`ppa.yearsAfter`, implemented in `src/finance/ppa.ts`)
- **Input:** `{"price":0,"bookEquity":0,"oldGoodwill":20,"kind":"asset","writeUps":{"ppe":20,"intangibles":-10,"years":1}}`
- **Says now:**
  `In year 1 the books write off $8m less than the target would have, so net income is $6m higher after tax at 25%. The tax return deducts $2m more, which saves $0.5m of cash tax. It writes goodwill off over 15 years while the books keep it, so there is a deferred tax liability, $2.5m by year 10.`
- **Why it is wrong:**
  In `runPurchase`, `deductible.intangibles` is `-$10m` and `deductible.goodwill` is `$10m`, so their combined 15-year pool is `slow = -10 + 10 = 0`. Because `slow` is zero, the engine omits the 15-year tax schedule completely and stops after year 10 (the PP&E life). On the books, `-$10m` of intangibles is written down in year 1 (`amortization = -10`, `depreciation = 2`), while the tax return deducts `$2m` of PP&E and `$0m` of `slow`. That opens the entire `$10m` gap in year 1, so the deferred tax liability is already `$2.5m` (`25% * $10m`) at the end of year 1 and stays flat at `$2.5m` through year 10. It does not build to `$2.5m` by year 10 through 15-year goodwill amortization (10/15 of `$10m` at 25% would be `$1.67m`, not `$2.5m`).
- **Suggested replacement:**
  When `slow === 0` and `deductible.goodwill > 0`, either keep separate 15-year schedules for goodwill and intangibles in `runPurchase`, or state what actually happens: `The intangibles write-down cancels the goodwill on the 15-year tax schedule, so the books gain a $10m head start in year 1. That leaves a deferred tax liability of $2.5m from year 1 through year 10.`

### 2. Asset deal peak DTL attributes the intangibles timing gap solely to goodwill
- **Confidence:** Certain
- **File and block:** `test/finance/said/merger.txt:899` (`ppa.yearsAfter`, implemented in `src/finance/ppa.ts`)
- **Input:** `{"price":500,"bookEquity":100,"kind":"asset","writeUps":{"intangibles":300,"years":20}}`
- **Says now:**
  `In year 1 the books write off $15m more than the target would have, so net income is $11.25m lower after tax at 25%. The tax return deducts $26.7m more, which saves $6.7m of cash tax. It writes goodwill off over 15 years while the books keep it, so there is a deferred tax liability, $43.75m at its largest in year 15 and $25m by year 20.`
- **Why it is wrong:**
  Goodwill is `$100m` (`$500m - $100m - $300m`). Writing `$100m` of goodwill off over 15 years at 25% tax creates a deferred tax liability of `$25m`, not `$43.75m`. The extra `$18.75m` peak in year 15 comes from the `$300m` intangibles write-up, which the tax return deducts over 15 years (`$300m` deducted by year 15) while the books amortize it over 20 years (`$225m` deducted by year 15). That `$75m` timing gap adds `$18.75m` (`25% * $75m`) in year 15 and unwinds to `$0m` by year 20, leaving only goodwill's `$25m`. Blaming goodwill alone implies a goodwill DTL shrinks from `$43.75m` to `$25m` between years 15 and 20.
- **Suggested replacement:**
  `The tax return writes goodwill and intangibles off over 15 years, faster than the books do, so the deferred tax liability peaks at $43.75m in year 15 ($25m from goodwill and $18.75m from the intangibles timing gap). By year 20 the books catch up on the intangibles, leaving $25m from goodwill.`

### 3. Founder who also invests via a SAFE gets contradictory ownership sentences
- **Confidence:** Certain
- **File and block:** `test/finance/said/startup.txt:44-45` (`startup/captable.applyAll`, implemented in `src/finance/startup/captable.ts`)
- **Input:** `[{"type":"found","holders":[{"name":"Ben","shares":4}]},{"type":"safe","from":"Ben","amount":0.2,"cap":4}]`
- **Says now:**
  - `say`: `Ben puts in $200,000 and gets no shares yet. At the $4m cap that is 5% of the company before the next round. With what Ben has already, that makes 100%.`
  - `why`: `Still holds 4m shares. Counting every SAFE and note at its cap, 100% is really 100%.`
- **Why it is wrong:**
  Adding a 5% post-money SAFE dilutes Ben's 4m common shares from 100% to 95%. Ben's combined stake is 95% common plus 5% SAFE, which equals 100%. Because `changes` compares common-only ownership before (`100%`) against combined common-plus-SAFE ownership after (`100%`), `why` prints `"100% is really 100%"` and `say` reads as if `5%` added to `100%` equals `100%`. The same omission occurs with multiple founders: verified in Node with Ben (5m shares), Ali (5m shares), and a `$500,000` SAFE from Ben at a `$10m` cap, which prints `"Still holds 5m shares. Counting every SAFE and note at its cap, 50% is really 52.5%."` without stating that Ben's existing 5m shares fell to 47.5% and the 5% SAFE brought the total to 52.5%.
- **Suggested replacement:**
  - `say`: `Ben puts in $200,000 and gets no shares yet. At the $4m cap that is 5% of the company before the next round. Ben’s existing shares dilute from 100% to 95%, so altogether Ben has 100%.`
  - `why`: `Still holds 4m shares. Counting every SAFE and note at its cap, those shares fall from 100% to 95%, and with the new 5% SAFE Ben holds 100% in all.`

### 4. DrillCo shows `(100.0%)` annualized IRR on a single-month 48% cash recovery without saying it is annualized
- **Confidence:** Certain
- **File and block:** `test/finance/said/energy.txt:297` (`energy/assetdeal.drillCo`, implemented in `src/finance/energy/assetdeal.ts`)
- **Input:** `{"wells":10,"each":10,"pays":1,"before":0.8,"after":0.1,"hurdle":0.1,"cash":[60]}` (default `perYear: 12`)
- **Says now:**
  `What the investor earns, (100.0%): It gets less than it asked for, and the wells are the only thing it can look to.` (with table column headed `Year 1`)
- **Why it is wrong:**
  The investor pays `$100m` and receives `$48m` in month 1 (`multiple: 0.48x`). Because `perYear` defaults to 12, the engine annualizes that single-month flow as `0.48^12 - 1 = -99.985%`, which formats as `(100.0%)`. Neither the step label nor the sentence mentions that the figure is an annualized rate from 1 month of cash, while the table column is labeled `Year 1`. A reader sees `(100.0%)` and reasonably concludes the investor lost everything instead of recovering 48% of its money.
- **Suggested replacement:**
  Label the step `What the investor earns a year` and note both the multiple and the short period: `What the investor earns a year, (100.0%): Over 1 month it gets back 0.48x its money ($48m on $100m), which annualizes to -99.99%. It gets less than it asked for, and the wells are the only thing it can look to.`

### 5. `sectors.growthAdjusted` falsely calls the first peer cheaper on an exact tie
- **Confidence:** Certain
- **File and block:** `src/finance/sectors.ts:185` (`sectors.growthAdjusted`, edge-case probe)
- **Input:** `[{"name":"Alpha","evRevenue":10,"growth":0.2},{"name":"Beta","evRevenue":5,"growth":0.1}]`
- **Says now:**
  `Beta has the lowest multiple. For the growth it brings, Alpha is cheaper.`
- **Why it is wrong:**
  Both companies have the exact same growth-adjusted multiple: Alpha is `10x / 20 = 0.5x` per point of growth and Beta is `5x / 10 = 0.5x` per point of growth. Because `by()` uses `reduce` with strict `<` starting at index 0, `cheapest` stays at index 0 (`Alpha`) while `plain` moves to index 1 (`Beta`), so the sentence falsely declares Alpha cheaper than Beta on a tie.
- **Suggested replacement:**
  Detect ties on `perPoint` within floating-point tolerance (and prefer the plain-cheapest peer or name all tied peers): `Beta has the lowest multiple. Adjusted for growth, Alpha and Beta tie at 0.5x per point.`

### 6. `merger.mergerNotes` says EPS "would not fall" when cash EPS actually rises for a loss-making buyer
- **Confidence:** Certain
- **File and block:** `src/finance/merger.ts:397` (`merger.mergerNotes`, edge-case probe; compare `test/finance/said/merger.txt:214` where `buyer.netIncome` is omitted)
- **Input:** `{"buyer":{"netIncome":-100,"shares":50,"price":40},"target":{"netIncome":-10,"shares":20,"price":20},"offer":{"perShare":20},"mix":{"stock":1},"writeUps":{"intangibles":1000,"years":10}}`
- **Says now:**
  `Without the amortization, EPS would not fall. Amortization uses no cash, so many buyers quote EPS before it.`
- **Why it is wrong:**
  The buyer's standalone EPS is `-$2.00` (`-$100m / 50m`). With amortization, combined EPS is `-$3.08`. Without amortization, combined cash EPS is `-$1.83` (`-$110m / 60m`), which is up `$0.17` a share. Because `first.cashPercent` is `null` whenever standalone EPS is zero or negative, `(first.cashPercent ?? 0) < 0.0005` evaluates to `true` and claims EPS merely "would not fall" instead of stating that it rises by `$0.17` a share.
- **Suggested replacement:**
  When `first.cashPercent === null` and `first.cashEps - first.alone > 0.0005`, report the dollar-per-share gain: `Without the amortization, EPS would rise $0.17 a share. Amortization uses no cash, so many buyers quote EPS before it.`

### 7. `energy/reserves.rollForward` claims barrels were bought when `bought` is zero
- **Confidence:** Certain
- **File and block:** `test/finance/said/energy.txt:2079` (`energy/reserves.rollForward`, implemented in `src/finance/energy/reserves.ts`)
- **Input:** `{"opening":300,"produced":20,"drilled":10,"spent":200,"paid":90}` (`bought` omitted, defaults to `0`)
- **Says now:**
  `With the ones it bought, $29.00: Add what it paid for wells, and the barrels that came with them.  [($200m + $90m) / (10 + 0) = $29.00]`
- **Why it is wrong:**
  Here `bought` is `0`, so no barrels were added by buying, yet both the label and the explanation tell the reader barrels came with the purchase. Similarly, in our edge-case probe with `drilled: 0, bought: 10, spent: 50, paid: 100`, the standalone `"Cost of each new barrel"` step is omitted while this step still says `"Add what it paid for wells, and the barrels that came with them"` without mentioning that `$50m` of drilling spend is also in the numerator.
- **Suggested replacement:**
  - When `bought === 0` and `paid > 0`: `All-in finding and buying cost, $29.00: Add what it paid for wells and land, with no proved barrels coming with them.  [($200m + $90m) / 10 = $29.00]`
  - When `drilled === 0` and `bought > 0`: `Cost of each barrel added, $15.00: Add what was spent on drilling and on buying wells, and divide by the barrels bought.  [($50m + $100m) / 10 = $15.00]`

### 8. `multiples.compsTable` uses "the group" for both all peers and the other peers in consecutive sentences
- **Confidence:** Likely
- **File and block:** `test/finance/said/value.txt:1949-1950` (`multiples.compsTable`, implemented in `src/finance/multiples.ts`)
- **Input:** `[{"name":"Peer A","ev":4000,"metrics":{"revenue":300,"ebitda":300}},{"name":"Peer B","ev":2000,"metrics":{"revenue":700,"ebitda":240}},{"name":"Peer C","ev":3000,"metrics":{"revenue":700,"ebitda":400}},{"name":"Peer D","ev":4000,"metrics":{"revenue":100,"ebitda":410}},{"name":"Peer E","ev":200,"metrics":{"revenue":500,"ebitda":300}},{"name":"Peer F","metrics":{}}], ["ebitda"]`
- **Says now:**
  - Peer A: `Peer A trades at 13.3x, and the middle half of the group runs from 7.5x to 9.76x. Its EBITDA is 100% of revenue, and for the group that is 58.6%, so look for another reason, such as a takeover offer in the share price or faster growth.`
  - Peer E: `Peer E trades at 0.67x, and the middle half of the group runs from 7.5x to 9.76x. Its EBITDA is 60% of revenue, and for the group that is 78.6%, so look for another reason, such as a lawsuit hanging over it or slower growth.`
- **Why it is wrong:**
  In the same peer table, `"the group"` refers to two different sets of companies. `"the middle half of the group"` includes all 5 peers with data (`7.5x` to `9.76x`). Immediately after, `"for the group"` gives the median of only the **other** 4 peers, excluding the outlier itself: excluding Peer A yields median `[34.3%, 57.1%, 60%, 410%] = 58.6%`; excluding Peer E yields median `[34.3%, 57.1%, 100%, 410%] = 78.6%`; the median of all 5 is `60%`. Notably, `GROUPS.deals` in `src/finance/multiples.ts` already separates `all: "the deals"` from `rest: "the others"`, while `GROUPS.companies` sets both to `"the group"`.
- **Suggested replacement:**
  Set `GROUPS.companies.rest` to `"the others"` (and `GROUPS.companies.theirs` to `"that of the others"`, with `does` using `"the others"`), so Peer A reads `"and for the others that is 58.6%"` and Peer E reads `"and for the others that is 78.6%"`.

### 9. `startup/exit.sellCompany` prints `$0m` without explaining why a cap pays nothing
- **Confidence:** Likely
- **File and block:** `test/finance/said/startup.txt:533` (`startup/exit.sellCompany`, implemented in `src/finance/startup/exit.ts` and `src/finance/startup/words.ts`)
- **Input:** `{"value":4,"holdings":[{"holder":"Angel","name":"SAFE","kind":"safe","shares":0,"money":0.5,"valuationCap":5,"discount":0.2}]}`
- **Says now:**
  `Its 20% discount buys shares worth $625,000. Its money back would be $500,000. At its cap it would get $0m.`
- **Why it is wrong:**
  `cash(0)` in `src/finance/startup/words.ts` formats zero as `$0m` rather than `$0` or `nothing` (unlike other startup sentences that say `nothing`). More importantly, there are no common shares in the cap table (`shares: 0`), so the cap cannot solve for a positive share price and pays nothing, which reads as puzzling next to `"Its 20% discount buys shares worth $625,000"`.
- **Suggested replacement:**
  `Its 20% discount buys shares worth $625,000. Its money back would be $500,000. At its cap it would get nothing (there are no common shares to convert alongside).`

### 10. `sectors.bankYear` and `sectors.insurerYear` say "of tax" instead of "for tax" / "tax at"
- **Confidence:** Likely
- **File and block:** `test/finance/said/sectors.txt:470` (`sectors.bankYear`) and `test/finance/said/sectors.txt:571` (`sectors.insurerYear`, implemented in `src/finance/sectors.ts`)
- **Input:**
  - `sectors.txt:470`: `{"interestIncome":100,"interestExpense":60,"earningAssets":3000,"fees":20,"costs":50,"provision":5,"tangibleEquity":300}`
  - `sectors.txt:571`: `insurerYear` with positive pre-tax profit and 25% tax rate
- **Says now:**
  - `Net income, $3.8m: Take off the costs and what is set aside for bad loans, then 25% of tax.`
  - `Net income, $360.0m: Insurers invest premiums until claims are paid. Add what that earned to the $420m made on insurance. Take off 25% of tax.`
- **Why it is wrong:**
  `"25% of tax"` reads as one quarter of the tax bill rather than a 25% tax rate on pre-tax income.
- **Suggested replacement:**
  - `sectors.bankYear`: `Take off the costs and what is set aside for bad loans, then tax at 25%.`
  - `sectors.insurerYear`: `... Take off tax at 25%.`

## Candidates Checked and Cleared

To avoid false positives, the following candidates were verified directly against engine code and math and confirmed accurate:
- `value.txt` (`dcf.apv`, `debtGrowth: 0.02`): `shieldAfter = 190.476m` matches beginning-of-period interest convention (`interest_y2 = closing_y1 * r = 20`, `shield_y2 = 6`, `shield_y3 = 6 * 1.02`, so `6 / (0.05 - 0.02) / 1.05 = 190.476`).
- `lbo.txt` (`lbo/paper.paperLbo`, OID direction): removing the 2% discount actually lowered IRR from `-53.88%` to `-54.14%` (`-0.27` points) because the deal nearly wipes out equity (`0.0096x`), so the tax saving in year 1 and smaller exit shortfall slightly outweigh the larger upfront sponsor check. The sentence claiming the discount pulled the other way is accurate for that case.
- `lbo.txt` (`lbo/paper.paperLbo`, 5-year cash rounding): `$6.3m + $6.6m + $7m + $7.3m + $7.6m = $34.8m` matches the rounded year 5 table (`ebitda: 10.2`, `tax: 2.6`, `cash: 7.6`).
- `value.txt` (`multiples.applyMultiple`, convertible partial conversion): EV stays at `$2,200m` across P/E `20x`, `20.5x`, and `21x` because each extra `$50m` of equity value converts `$50m` of convertible debt into shares, reducing remaining `convertibleDebt` from `$200m` to `$150m` to `$100m`.
- `credit.txt` (`credit/waterfall.planOf`, admin gift): with `value: 60, admin: 50, senior: 40, junior: 60, gift: 20% to junior`, admin gets `$48m` (80%, after gifting `$2m`), senior gives all `$10m`, and junior gets `$12m` (20%). Sums match `$60m`.
- `merger.txt` (`merger.mergerNotes`, year 2 vs year 3): the deal turns accretive in year 2 (`$2.14`) and remains accretive in year 3 (`$2.14`), so `"accretive by year 3"` is factually true.
- `sectors.txt` (`sectors.ownOrRent`, `ev: 2000, ebitdar: 200, rent: 3`): renting trades at `10.03x` versus `10.00x` owning (0.3% gap, below the 0.5% threshold and both rounding to `10x`).
- `lbo.txt` (`lbo.valueBridge`): all 5 parts sum exactly to `gain` (`$240.87m`), and with no sweep/amortization all `$78.5m` of free cash flow stays in cash at exit.
- `credit.txt` (`credit/equity.followOn` and `acceleratedBuyback`, negative EPS): `"the $0.50 before"` omits the minus sign, which is clear from `"The same loss"` immediately preceding it.

## Coverage Summary

All 8 files in `test/finance/said/` were read in full and scanned by script for malformed tokens, singular/plural errors, doubled words, punctuation defects, and mismatched numbers:
1. `test/finance/said/events.txt` (2,140 lines): full read plus automated scan of all 87 `EVENTS` across start, min, and max dial values for every stage.
2. `test/finance/said/value.txt` (2,422 lines): full read plus Node probes for `dcf.apv`, `multiples.applyMultiple`, `multiples.compsTable`, and `field.footballField` (2-way and 3-way exact ties, zero weight).
3. `test/finance/said/merger.txt` (1,384 lines): full read plus Node probes for `ppa.yearsAfter`, `ppa.unwindChart`, `ppa.purchaseSteps`, `structure.valueEarnout`, `merger.mergerNotes` (buyer loss + amortization), `merger.bestMix` (exact tie), and `merger.valueSplit` (negative premium).
4. `test/finance/said/lbo.txt` (1,959 lines): full read plus Node probes for `lbo/paper.paperLbo` (individual left-out item ablations and year-by-year rounding), `lbo.valueBridge`, `lbo.warnings`, and `lbo.lenders`.
5. `test/finance/said/sectors.txt` (839 lines): full read plus Node probes for `sectors.ownOrRent`, `sectors.bankYear`, and `sectors.growthAdjusted` (exact tie).
6. `test/finance/said/credit.txt` (2,332 lines): full read plus untruncated Node probes for `credit/waterfall.planOf` (admin/secured/senior gifts), `credit/ratios.scorecard`, and `credit/equity` negative EPS wording.
7. `test/finance/said/energy.txt` (2,221 lines): full read plus Node probes for `energy/reserves.rollForward` (`bought: 0, paid > 0` and `drilled: 0, bought > 0`), `energy/reserves.fiveYearRule` (1 left), `energy/assetdeal.drillCo` (1 well, 1 month, `perYear: 1`, never pays off), and `energy/assetdeal.closing` (1 month).
8. `test/finance/said/startup.txt` (1,427 lines): full read plus Node probes for `startup/captable.applyAll` (single founder + SAFE, two founders + founder SAFE, separate SAFE) and `startup/exit.sellCompany` (SAFE-only cap table, participating preferred cap, preference/convert tie).
