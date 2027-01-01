# R8 Independent Blind Review: Drills

Independent blind review of all 84 skill drill files (649 drills across 12 topics; 99 `.ts` files total under `src/drills/` including helper modules and `walks.ts`), cross-checked against all 83 files in `src/content/questions/` and the underlying engines in `src/finance/`. No `src/` or `test/` files were edited.

Overall structural health is strong: across 100 seeds per drill per level (649 drills), `perfect()` passed `check()` with 0 failures, 0 non-finite numbers, 0 unbalanced `flow` statements, 0 invalid choice configurations, and 0 duplicate sort/match/order items. All regulatory, tax, market-history, and estimation-count claims spot-checked via web search matched current law and primary data (including OBBBA July 2025 permanent 100% bonus depreciation and 21% corporate tax rate, IRC 851(b)(3)(B)(iii) 25% RIC limit on QPTPs/MLPs, 3-month/10-year curve inversion before every US recession since 1969, Jay Ritter 1980 to 2025 average IPO first-day return of 19.0%, and the `math.est/from-nothing` US counts for population, dentists, public school teachers, births, marriages, gasoline consumption, fuel-selling convenience stores, TSA volume, and registered vehicles).

The findings below are ordered from most serious to least serious. All findings are programmatic or text defects verified in Node across 200 to 500 seeds. Note that `check()` in `src/core/check.ts` handles colliding traps by displaying both notes ("Two different slips lead to that number..."), so these do not break grading, but systematic or frequent collisions degrade feedback clarity and indicate redundant or unguarded trap formulas.

---

## Findings

### 1. `val.comps/middle` L2 (`median` field) - 100% systematic trap collision
- **File/line:** `src/drills/val/comps.ts:259`
- **Confidence:** Certain
- **What it says now:** On the `Median` field of a 6-peer comps table with one high outlier (`out` in `18..30`), the trap list contains both:
  - `trap(s[2], 'With six numbers there is no single one in the middle. Take the halfway point between the third and the fourth.')`
  - `trap(statsOf(s.slice(0, 5)).median, 'You left out the ${times(out)}. The median hardly minds it, so keep it in and write a note.')`
- **What is wrong:** Because `out` is always the largest of the six sorted multiples `s = [s[0], s[1], s[2], s[3], s[4], out]`, dropping `out` leaves five sorted numbers whose median is always `s[2]`. The two distinct trap notes collide algebraically on every draw.
- **What is right:** Merge the two notes into one note for `s[2]` (mentioning both the missing halfway step and that dropping the high peer lands on the same third value), or remove the redundant trap.
- **How verified:** Node 500-seed check (`500/500 = 100.0%` exact collisions) and `node scripts/read.mjs drill val.comps/middle --each 1 --seed 7` (both notes hit `10.50x` for answer `10.75x`).

### 2. `dcf.tv/implied` L2 (`multiple` field) - 100% systematic trap collision
- **File/line:** `src/drills/dcf/tv.ts:107`
- **Confidence:** Certain
- **What it says now:** On the `Multiple of EBITDA` field, the trap list contains both:
  - `trap(c.flow / (c.rate - c.g) / c.ebitda, 'You left out one year of growth in the cash flow.')`
  - `trap(m / (1 + c.g), 'You divided by next year’s EBITDA. An exit multiple goes on the last forecast year.')`
- **What is wrong:** Because `m = (c.flow * (1 + c.g)) / (c.rate - c.g) / c.ebitda`, dividing `m` by `(1 + c.g)` cancels `(1 + c.g)` and produces the exact same number as omitting `(1 + c.g)` in the numerator. Both trap notes collide on every draw.
- **What is right:** Combine both explanations into a single note on that value, since omitting growth in the numerator and dividing by grown EBITDA yield the identical multiple algebraically.
- **How verified:** Node 500-seed check (`500/500 = 100.0%` exact collisions; seed 1: both `8.333333333333334` for answer `8.5`).

### 3. `dcf.levered/shield` L3 (Year 3 `Tax saved` cell) - 100% systematic trap collision in Year 3
- **File/line:** `src/drills/dcf/levered.ts:132`
- **Confidence:** Certain
- **What it says now:** For each year `s` of a 3-year linear paydown (`[debt, 2*debt/3, debt/3, 0]`) at fixed `TAX = 0.25`, the `Tax saved` cell includes both:
  - `trap(s.interest * (1 - TAX), 'That is what the interest costs after tax. The question asks what it saves.')`
  - `s.year > 1 && trap(c.debt * c.kd * TAX, 'That is on the whole loan. Part of it has been paid back.')`
- **What is wrong:** In Year 3, opening debt is `c.debt / 3` and `1 - TAX = 0.75 = 3 * TAX`, so `s.interest * (1 - TAX) = (c.debt / 3) * c.kd * 0.75 = c.debt * c.kd * 0.25 = c.debt * c.kd * TAX`. The two distinct notes always collide in Year 3.
- **What is right:** Either vary `TAX` or the paydown schedule, or note both mistakes when `s.year === 3` and `TAX === 0.25` (or omit one of the colliding traps in Year 3).
- **How verified:** Node 500-seed check (`500/500 = 100.0%` exact collisions in Year 3; `0/1000` in Years 1 and 2; seed 1 Year 3: both `13.5` for answer `4.5`).

### 4. `acct.tax/nol` L1 (`tax` and `left` fields) - 100% collision on capped draws (`tax`) and uncapped draws (`left`)
- **File/line:** `src/drills/acct/tax.ts:88-89`
- **Confidence:** Certain
- **What it says now:**
  - `tax` field (line 88): includes `trap(r.taxable[0], 'That is the profit that is taxed. The tax is 25% of it.')` and `trap(r.used[0] * TAX, 'That is the tax it saves.')`.
  - `left` field (line 89): includes `trap(loss, 'Take off what it used this year.')` and `trap(r.used[0], 'That is what it used.')`.
- **What is wrong:**
  - On `tax`, with `TAX = 0.25` and `LIMIT = 0.8`, whenever the 80% cap binds (`bound === true`), `r.taxable[0] = 0.2 * profit` and `r.used[0] * TAX = 0.8 * profit * 0.25 = 0.2 * profit`. Both notes collide on 100% of capped draws (seed 1: profit `$260m`, loss `$328m`, both traps `52` for answer `13`).
  - On `left`, whenever the loss is uncapped (`bound === false`), `r.used[0] === loss`, so both notes collide on 100% of uncapped draws (seed 6: loss `$32m`, profit `$120m`, both traps `32` for answer `0`).
- **What is right:** Guard `trap(r.used[0] * TAX, ...)` with `!bound` (or merge the notes when capped), and guard `trap(r.used[0], ...)` on `left` with `bound` (or merge the notes when uncapped).
- **How verified:** Node 500-seed check: `tax` collided `315/315` (`100.0%`) on capped draws (and `10/185` on uncapped draws); `left` collided `185/185` (`100.0%`) on uncapped draws (and `1/315` on capped draws).

### 5. `acct.tax/asset-life` L2 (`Tax expense in the books` row) - 100% collision whenever tax depreciation is zero
- **File/line:** `src/drills/acct/tax.ts:54`
- **Confidence:** Certain
- **What it says now:** The `Tax expense in the books` row includes both:
  - `trap(paid[i], 'That is the bill from the tax return. The books use their own depreciation.')`
  - `trap(TAX * v.profit, 'You left out depreciation.')`
- **What is wrong:** `SCHEDULES` includes `[1, 0, 0]`, `[0.5, 0.3, 0.2, 0]`, and `[1, 0, 0, 0]`. Whenever `dep[i] === 0`, `paid[i] = TAX * v.profit`, so the two notes collide on every zero-depreciation year. On the very next row (`Tax paid`, line 55), the author already guarded `dep[i] > 0 && trap(TAX * v.profit, ...)`, but missed that guard on line 54.
- **What is right:** Guard `dep[i] > 0 && trap(TAX * v.profit, 'You left out depreciation.')` on line 54 to match line 55.
- **How verified:** Node 500-seed check: `dep === 0` collided `751/751` (`100.0%`, `45.5%` of all `1651` cells); `dep > 0` collided `0/900`.

### 6. `acct.tax/asset-life` L3 (`Depreciation in the books` row) - 100% collision when capex stops
- **File/line:** `src/drills/acct/tax.ts:72`
- **Confidence:** Certain
- **What it says now:** In the `'stops'` scenario (`spend = [x0, x0, 0, 0]`), the `Depreciation in the books` row includes both:
  - `i > 0 && trap(spend[i] / 4, 'That is only the machines bought this year. The older ones are still wearing out.')`
  - `trap(spend[i], 'That is what the tax return deducts. The books spread it over four years.')`
- **What is wrong:** In Years 3 and 4 of the `'stops'` scenario, `spend[i] === 0`, so both `spend[i] / 4` and `spend[i]` equal `0`. Both distinct notes collide on every zero-spend year.
- **What is right:** Guard `trap(spend[i], ...)` with `spend[i] > 0 &&`, and when `spend[i] === 0` replace or merge into a single note explaining that zero new capex still leaves older machines depreciating.
- **How verified:** Node 500-seed check: `spend === 0` collided `288/288` (`100.0%`, `14.4%` of all `2000` cells); `spend > 0` collided `0/1712`.

### 7. `dcf.discount/mid-year` L3 (`t1` and `t2` fields) - 100% collision on June 30 draws
- **File/line:** `src/drills/dcf/discount.ts:119-120`
- **Confidence:** Certain
- **What it says now:**
  - `t1` (line 119): `trap(left, 'That is the end of this year. Go to the middle of the time that is left.')` and `trap(0.5, 'That is the middle of a full year. Only part of the year is left.')`
  - `t2` (line 120): `trap(1.5, 'That counts this year as a full one. Only part of it is left.')` and `trap(left + 1, 'That is the end of next year. Go to the middle.')`
- **What is wrong:** When the valuation date is June 30 (`left = 0.5`), `left === 0.5` on `t1` and `left + 1 === 1.5` on `t2`. Both pairs of distinct trap notes collide identically on every June 30 draw (one third of draws).
- **What is right:** Guard the `0.5` and `1.5` traps with `left !== 0.5`, or combine the two notes when `left === 0.5`.
- **How verified:** Node 500-seed check: June 30 draws collided `161/161` (`100.0%`, `32.2%` of all 500 draws) on both `t1` and `t2`; March 31 and September 30 draws had `0` collisions.

### 8. `desk.role/next` L1 (`MOMENTS[0]` wrong-option explanation) - missing word "hours"
- **File/line:** `src/drills/desk/role.ts:89`
- **Confidence:** Certain
- **What it says now:** `` `Together they take ${a + b} hours. There are ${32 - now / 60} until 8 a.m., even without any sleep.` ``
- **What is wrong:** The word `hours` is missing after `${32 - now / 60}`. On seed 2 it renders: `"Together they take 17 hours. There are 13.5 until 8 a.m., even without any sleep."`
- **What is right:** `` `Together they take ${a + b} hours. There are ${32 - now / 60} hours until 8 a.m., even without any sleep.` ``
- **How verified:** Node 200-seed check (`23/200` draws hit this moment, all missing `hours`).

### 9. `math.cagr/simple` L3 (`hints[1]`) - "1 times the start" when net return is zero
- **File/line:** `src/drills/math/cagr.ts:142`
- **Confidence:** Certain
- **What it says now:** `` `It ends with ${$(end)}, which is ${n(end / v.from, 4)} times the start. What times itself gives that?` ``
- **What is wrong:** Over 60% of draws pick offsetting up/down pairs such as `+25%` then `-20%` (seed 2: `$280m` ends at `$280m`), so `end / v.from === 1`. The hint renders `"It ends with $280m, which is 1 times the start. What times itself gives that?"`, which is both ungrammatical (`1 times`) and misleading phrasing when the fund is flat.
- **What is right:** Branch when `Math.abs(end - v.from) < 1e-6` to say `"It ends back where it started, at ${$(end)}, so the yearly return is 0%."` (or adjust the draw filter if a non-zero compound return is intended).
- **How verified:** Node 200-seed check (`122/200 = 61.0%` of draws render `"1 times the start"`).

### 10. `math.teasers/rates` L2 (`solution.answer`) - unpluralized "1 hours."
- **File/line:** `src/drills/math/teasers.ts:221`
- **Confidence:** Certain
- **What it says now:** `` solution(`${n(q.answer)}${q.label === 'Miles an hour' ? ' miles an hour' : ` ${q.label.toLowerCase()}`}.`, ...) ``
- **What is wrong:** When `q.answer === 1` (for example seed 4: truck at 40 mph with 1-hour head start, car at 80 mph catches it in 1 hour), the solution answer renders `"1 hours."`.
- **What is right:** Singularize the unit when `q.answer === 1` (for example `q.answer === 1 ? q.label.toLowerCase().replace(/s$/, '') : q.label.toLowerCase()`, or use `many()`).
- **How verified:** Node 500-seed check (`31/500 = 6.2%` of L2 draws render `"1 hours."`, `"1 minutes."`, or `"1 days."`).

### 11. `founder.terms/down` L2 (`has` field) - frequent exact trap collision (44.4%)
- **File/line:** `src/drills/founder/terms.ts:122`
- **Confidence:** Certain
- **What it says now:** `traps: [trap(v.had, 'With the same money at the lower price, the investor would have more shares.'), trap(hard.has - v.had, 'That is what is added. The investor has the old ones too.')]`
- **What is wrong:** Whenever `v.old === 2 * v.now`, the full ratchet doubles the investor's shares, so `hard.has - v.had === v.had`. Both notes hit the exact same number (seed 2: `$2.40` to `$1.20` on `2.5m` shares; both traps `2.5` for answer `5`).
- **What is right:** Guard the second trap with `Math.abs(hard.has - 2 * v.had) > 1e-6`, or merge the two notes when the share count doubles.
- **How verified:** Node 500-seed check (`222/500 = 44.4%` exact collisions on `has`; `74/500 = 14.8%` on `with`).

### 12. `energy.nav/shrink` L2 (`worth` field) - frequent exact trap collision (36.2%)
- **File/line:** `src/drills/energy/nav.ts:124`
- **Confidence:** Certain
- **What it says now:** `traps: [trap(roundTo(v.cash / v.real, 1), 'Add your 10% to the decline.'), trap(asks, 'That is what the seller asks.')]`
- **What is wrong:** Because `asks = v.cash / (0.1 + v.fall)` and `v.real = v.fall + pick([0.05, 0.1, 0.15])`, roughly one third of draws set `v.real === v.fall + 0.1`, making `v.cash / v.real === asks` identically (seed 3: both traps `1050` for answer `840`).
- **What is right:** Exclude `0.1` from the offset or guard the second trap when `Math.abs(v.real - (v.fall + RATE)) < 1e-9`.
- **How verified:** Node 500-seed check (`181/500 = 36.2%` exact collisions).

### 13. `energy.decline/ages` L3 (`Drilled this year / After 2 years` cell) - frequent exact trap collision (35.2%)
- **File/line:** `src/drills/energy/decline.ts:270`
- **Confidence:** Certain
- **What it says now:** `traps: [i < 2 && trap(one[i] * (1 - v.falls[i]), 'The wells are a year older now, so they fade more slowly.'), trap(one[i] * next[i], 'That is what it loses. How much is left?')]`
- **What is wrong:** `v.falls[0]` is drawn from `[0.6, 0.65, 0.7]` and `v.falls[1]` (`next[0]`) from `[0.3, 0.35, 0.4]`. On 3 of the 9 pairs (`0.6/0.4`, `0.65/0.35`, `0.7/0.3`), `1 - v.falls[0] === v.falls[1]`, so both notes collide identically (seed 6: both traps `5400` for answer `12600`).
- **What is right:** Guard `i < 2` with `Math.abs(1 - v.falls[i] - next[i]) > 1e-9` or avoid pairs summing to `1`.
- **How verified:** Node 500-seed check (`176/500 = 35.2%` exact collisions).

### 14. `acct.tax/asset-life` L2 (`Deferred tax liability, end of year` row) - frequent exact trap collision (25.0%)
- **File/line:** `src/drills/acct/tax.ts:56`
- **Confidence:** Certain
- **What it says now:** `traps: [i > 0 && trap(expense - paid[i], 'That is only this year’s part. The balance adds up all the years so far.'), trap(-dtl[i], 'Tax has been put off, so the company owes it. Put it as a plus.'), trap(dep[i] - book, ...)]`
- **What is wrong:** Whenever a reversing year brings `dtl[i]` halfway back down (`expense - paid[i] === -dtl[i]`), the first two traps hit the exact same negative value (seed 1 col 3: `ans = 9`, both traps `-9`). In other years, `trap(dep[i] - book, ...)` also occasionally equals `-dtl[i]`.
- **What is right:** Guard `trap(expense - paid[i], ...)` with `Math.abs((expense - paid[i]) + dtl[i]) > 1e-9` or adjust the wording when both hit the same number.
- **How verified:** Node 500-seed check (`412/1651 = 25.0%` cells collide across the DTL row; `390/1651 = 23.6%` are the `expense - paid[i]` vs `-dtl[i]` pair).

### 15. `energy.nav/shrink` L1 (`worth` field) - frequent exact trap collision (22.8%)
- **File/line:** `src/drills/energy/nav.ts:109`
- **Confidence:** Certain
- **What it says now:** `traps: [trap(v.cash / RATE, 'That would be right if the cash never fell. Add the decline to the rate.'), trap(v.cash / v.fall, 'That is the decline alone. Add the 10% that the buyer wants.'), ...]`
- **What is wrong:** `RATE` is `0.1`, and `v.fall` is picked from `[0.1, 0.15, 0.2, 0.25, 0.3, 0.4]`. Whenever `v.fall === 0.1`, both traps equal `v.cash / 0.1` (seed 2: both traps `5800` for answer `2900`).
- **What is right:** Guard `trap(v.cash / v.fall, ...)` with `v.fall !== RATE`.
- **How verified:** Node 500-seed check (`114/500 = 22.8%` exact collisions).

### 16. `acct.da/schedule` L1 (`Book value at the end of the year` row) - deterministic middle-year collision
- **File/line:** `src/drills/acct/da.ts:37`
- **Confidence:** Certain
- **What it says now:** `traps: [trap(book(i) + v.dep, 'That is the value at the start of the year. Take off this year’s depreciation.'), trap(v.dep * (i + 1), 'That is the depreciation so far. Book value is what is left.'), ...]`
- **What is wrong:** When salvage value `v.left === 0` and `v.life` is odd (3 or 5), in the middle year (`i = 1` for 3 years, `i = 2` for 5 years), `book(i) + v.dep === v.dep * (i + 1)`. Seed 1 (`$90m`, 5 years, `$18m`/year) collides in Year 3: both traps `54` for answer `36`.
- **What is right:** Guard the second trap when `book(i) + v.dep === v.dep * (i + 1)` (or combine the notes on that cell).
- **How verified:** Node 500-seed check (`298/1928 = 15.5%` cells collide; `178/500 = 35.6%` in Year 2).

### 17. `val.multiples/rates` L2 (`fast` field) - frequent exact trap collision (24.8%)
- **File/line:** `src/drills/val/multiples.ts:148`
- **Confidence:** Certain
- **What it says now:** `traps: [trap((to - g) / (v.from - g) - 1, ...), trap(v.up / v.from, 'That is the change in the rate against the old rate. What counts is the gap between the rate and the growth.'), trap(1 - v.from / to, ...), trap(falls[1 - i], 'That is the other company.')]`
- **What is wrong:** On the `fast` field (`i = 1`), `falls[0] = v.up / (v.from + v.up - v.g1)` equals `v.up / v.from` whenever `v.g1 === v.up` (for example seed 7: `g1 = 1%`, `up = 1%`, `from = 10%`, both traps `0.10` for answer `0.1667`).
- **What is right:** Guard `trap(v.up / v.from, ...)` when `Math.abs(v.up / v.from - falls[1 - i]) < 1e-9` (or add `v.g1 !== v.up` to the draw predicate).
- **How verified:** Node 500-seed check (`124/500 = 24.8%` exact collisions).

### 18. `acct.inv/layers` L2 (`FIFO/COGS` and `LIFO/COGS`) - frequent exact trap collision (24.8%)
- **File/line:** `src/drills/acct/inv.ts:56`
- **Confidence:** Certain
- **What it says now:** `traps: [trap(other, 'That is the other way round. ...'), trap(all - cost, 'That is what is left. Cost of goods sold is for the units that were sold.'), ...]`
- **What is wrong:** Whenever total inventory value `all` equals `first + last` (i.e., when the remaining units cost the same as the other method's COGS), `other === all - cost` (seed 2: FIFO COGS `84`, both `other` and `all - cost` equal `114`).
- **What is right:** Guard `trap(all - cost, ...)` with `all - cost !== other`.
- **How verified:** Node 500-seed check (`124/500 = 24.8%` exact collisions on both FIFO and LIFO rows).

### 19. `dcf.wacc/market` L2 (`wacc` field) - frequent exact trap collision (27.0%)
- **File/line:** `src/drills/dcf/wacc.ts:107`
- **Confidence:** Certain
- **What it says now:** `rate('wacc', 'WACC', right.value, [trap(wrong.value, 'That uses the equity on the balance sheet, which puts too much cheap debt into the mix.'), ..., trap((c.ke + c.after) / 2, 'That is a plain average. The larger part has to count for more.')])`
- **What is wrong:** `c.booked` (book debt share) is drawn from `[0.5, 0.6, 0.4, 0.8]`. Whenever `c.booked === 0.5` (seed 10: debt `$720m`, book equity `$720m`), `wrong.value` equals the plain average `(c.ke + c.after) / 2` (both `0.08` for answer `0.095`).
- **What is right:** Guard the plain-average trap when `c.booked === 0.5` (or remove `0.5` from `c.booked`).
- **How verified:** Node 500-seed check (`135/500 = 27.0%` exact collisions on `wacc`; `60/500 = 12.0%` on `debt` when `c.booked === 1 - c.d`).

### 20. `dcf.fcf/build` L2 (`Unlevered free cash flow` row) - frequent exact trap collision (21.8%) and duplicate trap note
- **File/line:** `src/drills/dcf/fcf.ts:12` (`flowTraps`)
- **Confidence:** Certain
- **What it says now:** `flowTraps(l)` includes separate traps for `'You left out working capital.'` (`v.flow + l.tied`), `'That is profit after tax. D&A, capital spending and working capital still have to go in.'` (`v.nopat`), and `'You left out the tax.'` (emitted twice with identical note text when `l.ebit * l.tax === ...`).
- **What is wrong:** Whenever `l.da === l.capex` (seed 5: both `$40m`), adding back `l.tied` gives the exact same value as `v.nopat` (both `150` for answer `118`), and the helper also emits two identical `'You left out the tax.'` trap entries at `168` (deduplicated by `check.ts`, so user-invisible, but redundant).
- **What is right:** Guard `v.flow + l.tied !== v.nopat` and remove the duplicate `'You left out the tax.'` entry in `flowTraps`.
- **How verified:** Node 500-seed check (`109/500 = 21.8%` exact collisions on `working capital` vs `profit after tax`).

---

## Coverage Summary

All 84 skill drill files (649 drills) across all 12 topics were source-read in full and tested programmatically across 100 seeds per drill per level (with targeted 200 to 500 seed verification on flagged drills), plus cross-checks against `src/content/questions/` (83 files), `src/finance/` engines (`tvm.ts`, `multiples.ts`, `takeover.ts`, `startup/captable.ts`), and rendered samples via `node scripts/read.mjs drill`.

| Topic | Skill files | Drills | Status |
|---|---:|---:|---|
| `acct` | 14 | 235 | Source read + 100-seed audit + verified |
| `dcf` | 7 | 33 | Source read + 100-seed audit + verified |
| `desk` | 5 | 33 | Source read + 100-seed audit + verified |
| `energy` | 9 | 70 | Source read + 100-seed audit + verified |
| `ev` | 5 | 26 | Source read + 100-seed audit + verified |
| `fit` | 7 | 35 | Source read + 100-seed audit + verified |
| `founder` | 6 | 36 | Source read + 100-seed audit + verified |
| `lbo` | 7 | 33 | Source read + 100-seed audit + verified |
| `ma` | 7 | 48 | Source read + 100-seed audit + verified |
| `math` | 5 | 25 | Source read + 100-seed audit + verified |
| `mkts` | 6 | 46 | Source read + 100-seed audit + verified |
| `val` | 6 | 29 | Source read + 100-seed audit + verified |
| **Total** | **84** | **649** | **12 topics complete** |

Additional files under `src/drills/`: 12 topic `_kit.ts` files, `kit.ts`, `_year.ts`, and `walks.ts` (99 `.ts` files total).
