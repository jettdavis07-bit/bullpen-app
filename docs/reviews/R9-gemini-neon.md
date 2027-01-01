# R9: Independent blind review of all lessons

Independent review of all 83 lessons (94 files including `_kit.ts` helpers) across all 12 topics in `src/content/lessons/`, checking every worked sum, formula, interactive `play` dial calculation and `goal` reachability, every embedded `try` exercise across 500 seeds, finance, accounting, tax, SEC, and Excel accuracy, contradictions with `src/content/questions/`, jargon ordering, overclaims, and Handbook Rule 1 compliance.

Automated sweeps confirmed:
- All 83 lesson files load cleanly and match their file paths.
- Every `play` step renders finite outputs, keeps consistent readout labels across extreme dial settings, starts with its `goal` unsatisfied, and has at least one reachable `goal` solution within the dial bounds and step sizes.
- Zero `try` exercises throw errors, produce `NaN` or `Infinity`, leave a `flow` unbalanced, omit `choice` explanations, duplicate `choice` text, or place a trap equal to or within rounding tolerance of the answer (tested across 500 seeds for every seeded `try` step).
- Zero em dashes, en dashes, ASCII or Unicode arrows, or emoji appear in lesson copy strings.

All verified issues found are listed below, most serious first.

## Findings

### 1. Dated live Treasury yield violates Handbook Rule 1 (and is already stale)
- **Where:** `dcf.capm` step 4 (`src/content/lessons/dcf/capm.ts:62`) and `dcf.wacc` step 3 (`src/content/lessons/dcf/wacc.ts:43`).
- **What it says now:**
  - `dcf.capm`: `"At the end of 2026 a ten-year one paid about 5%."`
  - `dcf.wacc`: `"At the end of 2026 everybody would ask for more, because the US government itself paid about 5% on a ten-year bond."`
- **What is wrong:** Handbook Rule 1 forbids quoting market prices or rates that go out of date next year. Both lines embed a date-stamped 10-year US Treasury yield. On December 31, 2026, the 10-year US Treasury yield closed around 5.21%, so "about 5%" is also already roughly 21 bps low.
- **What is right:** Remove the date-stamped quote and tell the student to look up the current 10-year Treasury yield on the day, matching the sentence immediately before it in `dcf.capm`.
- **How verified:** Checked against `docs/handbook.md` Rule 1, inspected both source files, and checked the December 31, 2026 10-year US Treasury close via web search (Trading Economics and Investing.com report 5.20% to 5.22%, closing at 5.21%).
- **Confidence:** Certain.

### 2. Trap collision in `founder.runway` step 6 (35.2% of seeds)
- **Where:** `founder.runway` step 6 (`src/content/lessons/founder/runway.ts:81` and lines 91 to 94), field `"Months they can wait"`.
- **What it says now:** `takes = r.pick([4, 5, 6])` with `SPARE = 6`. The two traps are `d.months - d.takes` (`"Then the money arrives on the day the bank is empty. Take off the months they want left as well."`) and `d.months - SPARE` (`"That leaves no time for the round itself."`).
- **What is wrong:** Whenever `takes === 6` (176 of 500 seeds; for example, seed 5: `$4.5m` cash, `$320,000` monthly spend, `$120,000` revenue, `10` new hires, `6`-month round, answer `3`), both traps equal `d.months - 6` (`9`). The grader in `src/core/check.ts` catches collisions and shows both notes together (`"Two different slips lead to that number. One: ... The other: ..."`), which makes feedback noisy on over a third of draws.
- **What is right:** Ensure `takes !== SPARE` in the generator (for example, restrict `takes` to `[4, 5]` or set a different buffer) so each trap maps to a distinct wrong number.
- **How verified:** Programmatic 500-seed sweep against `taskFor` and inspection of `src/core/check.ts:60-65` and `src/content/lessons/founder/runway.ts`.
- **Confidence:** Certain.

### 3. Trap collision in `mkts.debt` step 7 (16.8% of seeds)
- **Where:** `mkts.debt` step 7 (`src/content/lessons/mkts/debt.ts:94` and line 100), field `"In all"`.
- **What it says now:** `more = rng.pick([0.01, 0.015])`, `years = rng.pick([3, 4])`, `premium = rng.pick([0.02, 0.03, 0.04])`, `interest = debt * more * years`, `leave = debt * premium`. The two traps are `interest` (`"That leaves out what it costs to repay the bond early."`) and `leave` (`"That is only the cost of leaving early. Add the extra interest."`).
- **What is wrong:** Whenever `more * years === premium` (84 of 500 seeds; for example, seed 2: `$400m`, `6.5%` loan vs `7.5%` bond, `4` years, `4%` call premium, answer `$32m`, both traps `$16m`), both traps collapse onto the same value and trigger the combined two-slip message.
- **What is right:** Reject draws where `Math.abs(more * years - premium) < 1e-9` so the extra-interest trap and the early-repayment trap are always distinct.
- **How verified:** Programmatic 500-seed sweep against `taskFor` and source inspection of `src/content/lessons/mkts/debt.ts`.
- **Confidence:** Certain.

### 4. Trap collision in `acct.qoe` step 5 (9.0% of seeds)
- **Where:** `acct.qoe` step 5 (`src/content/lessons/acct/qoe.ts:27` and lines 84 to 88), field `"EBITDA you would accept"`.
- **What it says now:** `layoffs = rng.pick([1.6, 2.4, 3.2])`, `won = rng.pick([1.2, 1.4, 1.8, 2.2])`. Traps include `c.adjusted + c.layoffs` (`"You added back the layoffs. They come every year, so they are a cost of running the company."`) and `c.adjusted + 2 * c.won` (`"You added the lawsuit money. It is already in EBITDA, and it will not come again, so it comes off."`).
- **What is wrong:** Whenever `layoffs === 2.4` and `won === 1.2` (45 of 500 seeds; for example, seed 6: answer `$21.4m`, both traps `$23.8m`), the two traps land on the exact same dollar value and produce the combined two-slip message.
- **What is right:** Reject pairs where `Math.abs(layoffs - 2 * won) < 1e-9` inside `another()`.
- **How verified:** Programmatic 500-seed sweep against `taskFor` and source inspection of `src/content/lessons/acct/qoe.ts`.
- **Confidence:** Certain.

### 5. Trap collision in `val.precedents` step 5 (5.6% of seeds)
- **Where:** `val.precedents` step 5 (`src/content/lessons/val/precedents.ts:13-16` and line 67), field `"Multiple paid"`.
- **What it says now:** Traps include `equity / d.ebitda` (`"That is only the shares. Add the net debt first."`) and `d.before` (`"That is the multiple before the offer."`).
- **What is wrong:** Whenever `(d.offer - d.price) * d.shares === d.netDebt` (28 of 500 seeds; for example, seed 6: `$50` closing, `$70` offer, answer `13.5x`, both traps `10.5x`), forgetting net debt gives the same multiple as the pre-offer EV/EBITDA.
- **What is right:** Add `Math.abs((d.offer - d.price) * d.shares - d.netDebt) > 1e-6` to the filter in `another()`.
- **How verified:** Programmatic 500-seed sweep against `taskFor` and source inspection of `src/content/lessons/val/precedents.ts`.
- **Confidence:** Certain.

### 6. Five rare trap collisions in seeded `try` steps (0.2% to 2.6% of seeds)
- **Where and rates across 500 seeds:**
  - `ev.diluted` step 6 (`src/content/lessons/ev/diluted.ts:95`), field `"Diluted shares"`: 13/500 (seed 29, `67m`), `"The stock units are missing."` collides with `"The options are missing."` when new option shares equal RSUs.
  - `mkts.rx` step 8 (`src/content/lessons/mkts/rx.ts:127`), field `"The bondholders get"`: 10/500 (seed 19, `$100m`), forgetting case costs collides with pro rata sharing.
  - `math.mult` step 4 (`src/content/lessons/math/mult.ts:62`), field `"Together"`: 4/500 (seed 90, `12 * 34 = 408`, both traps `308`), cross-term error collides with off-by-100.
  - `val.comps` step 7 (`src/content/lessons/val/comps.ts:116`), field `"The median"`: 4/500 (seed 56, `8.5x`), average collides with the unsorted third peer.
  - `val.ltm` step 4 (`src/content/lessons/val/ltm.ts:68`), field `"LTM EBITDA"`: 4/500 (seed 46, `$320m`), 15-month sum collides with annualizing the interim period.
  - `ev.diluted` step 6 (`src/content/lessons/ev/diluted.ts:92`), field `"New shares from options"`: 1/500 (seed 13, `1.4m`), shares bought back collides with averaged strike prices.
- **What is wrong:** Because `check.ts` merges colliding traps into a `"Two different slips..."` message, the feedback is less crisp on those seeds.
- **What is right:** Add a distinctness check to each generator's selection predicate so each trap maps cleanly to one mistake.
- **How verified:** Programmatic 500-seed sweep against `taskFor` and source inspection of each cited file.
- **Confidence:** Certain.

### 7. Inventory write-down lacks the US tax-law caveat on immediate deductibility
- **Where:** `acct.inv` step 7 (`src/content/lessons/acct/inv.ts:108`, calling `statements(rng, 'inventory-write-down')`).
- **What it says now:** Prompt states `"Assume the loss is deductible now at 30%."` (using the sampled rate), and the solution records current tax falling and cash rising immediately by the tax shield.
- **What is wrong:** The explicit assumption keeps the math accurate. In an interview, however, students are often challenged on whether a GAAP inventory write-down to net realizable value produces an immediate cash tax saving. Under US federal tax law (*Thor Power Tool Co. v. Commissioner*, 439 U.S. 522, 1979; Treas. Reg. 1.471-2 and 1.471-4), a subjective NRV write-down is generally not deductible until the goods are physically scrapped or actually offered for sale at the reduced price within 30 days. Notice that `acct.sbc` step 4 explicitly gives this real-world deferred-tax caveat for stock-based compensation, while `acct.inv` step 7 omits it.
- **What is right:** Keep the clean assumption for the walkthrough, and add one sentence in the solution or a follow-up noting that US tax law usually delays the deduction until disposal or actual markdown sale (creating a deferred tax asset in the meantime).
- **How verified:** Inspected `src/content/lessons/acct/inv.ts`, `src/content/lessons/acct/sbc.ts`, and confirmed *Thor Power Tool* and Treas. Reg. 1.471-2/1.471-4 rules via web search.
- **Confidence:** Likely.

### 8. Post-2017 NOL non-expiry statement omits the date scope
- **Where:** `acct.tax` step 3 (`src/content/lessons/acct/tax.ts:62`).
- **What it says now:** `"These losses do not expire, so it only takes longer."`
- **What is wrong:** The source comment on line 6 accurately specifies federal losses from 2018 onward (26 U.S.C. 172(a)(2)), while the student-facing sentence omits that qualifier. Pre-2018 US federal NOLs expire after 20 years, and state rules vary.
- **What is right:** Say `"Federal losses from 2018 on do not expire, so it only takes longer."`
- **How verified:** Source inspection of `src/content/lessons/acct/tax.ts:6` and line 62.
- **Confidence:** Likely.

## Spot-checked rules that passed verification

Selected legal, accounting, tax, SEC, and statistical facts checked via web search and Node math during this review required no finding (briefly recorded so future reviewers know they were verified, not missed):
- Section 163(j) 30% of EBITDA limit (`lbo.debt`, `lbo.paper`, `mkts.credit`): restored permanently for tax years beginning after December 31, 2024 under the July 4, 2025 OBBBA.
- ASU 2024-03 expense disaggregation effective date (`acct.is` step 3): fiscal years beginning after December 15, 2026 for public business entities.
- IFRS 18 interest paid under financing (`acct.cf` step 7): effective January 1, 2027 for entities without a specified main business activity.
- QSBS Section 1202 (`founder.captable` step 7): 2025 OBBBA tiered schedule (50% after 3 years, 75% after 4 years, 100% after 5 years).
- SEC Reg S-K Item 10(e) two-year non-recurring labeling rule (`acct.qoe` step 6): accurate.
- ASC 740 asset-deal Section 197 goodwill impairment deferred tax adjustment (`acct.gw` step 5): accurate for Component 1 goodwill.
- SEC Rule 4-10(a)(31)(ii) five-year PUD development rule (`energy.reserves` step 7): accurate.
- Historical statistics (`math.est`: Census NAICS 811192 ~17,600 vs ICA ~63,000, Houston MSA ~7.9m / Denver MSA ~3.09m; `founder.vc`: Correlation Ventures ~21k investments, ~65% losing money, ~4% 10x+; `mkts.equity`: Jay Ritter ~19% average US IPO first-day return since 1980; `mkts.macro`: 10Y-3M inversion preceding every US recession since 1969 and rising 10Y yield during late 2024 cuts): all matched published sources.
- Key math checks verified in Node (`lbo.basics`, `lbo.paper`, `ma.public` pill loss of `$137.84m` at 15%, `dcf.levered` `$134.40m` gap, `dcf.sens`, `acct.debt` PMT `$14.87`, `mkts.bonds` duration `7.44` and bond prices, `energy.power`, `math.teasers` 70.63% and 61.81%): all exact.

## Coverage summary

All 12 topics and all 83 lessons checked (full text read for every lesson, source inspection of flagged files, automated `play.goal` reachability and output checks on all 83 lessons, and 500-seed `try` and trap checks):

- **acct (13):** `acct.accrual`, `acct.bs`, `acct.cf`, `acct.da`, `acct.debt`, `acct.gw`, `acct.inv`, `acct.is`, `acct.link`, `acct.qoe`, `acct.sbc`, `acct.tax`, `acct.wc`
- **dcf (7):** `dcf.capm`, `dcf.discount`, `dcf.fcf`, `dcf.levered`, `dcf.sens`, `dcf.tv`, `dcf.wacc`
- **desk (5):** `desk.docs`, `desk.email`, `desk.excel`, `desk.format`, `desk.role`
- **energy (9):** `energy.basics`, `energy.decline`, `energy.finance`, `energy.metrics`, `energy.midstream`, `energy.nav`, `energy.power`, `energy.price`, `energy.reserves`
- **ev (5):** `ev.bridge`, `ev.diluted`, `ev.moves`, `ev.other`, `ev.pairs`
- **fit (7):** `fit.ask`, `fit.behav`, `fit.curve`, `fit.deals`, `fit.markets`, `fit.story`, `fit.why`
- **founder (6):** `founder.captable`, `founder.runway`, `founder.safe`, `founder.terms`, `founder.unit`, `founder.vc`
- **lbo (7):** `lbo.basics`, `lbo.debt`, `lbo.exit`, `lbo.paper`, `lbo.returns`, `lbo.su`, `lbo.value`
- **ma (7):** `ma.accretion`, `ma.ppa`, `ma.process`, `ma.public`, `ma.rules`, `ma.structure`, `ma.synergy`
- **math (5):** `math.cagr`, `math.est`, `math.mult`, `math.pct`, `math.teasers`
- **mkts (6):** `mkts.bonds`, `mkts.credit`, `mkts.debt`, `mkts.equity`, `mkts.macro`, `mkts.rx`
- **val (6):** `val.comps`, `val.ltm`, `val.methods`, `val.multiples`, `val.precedents`, `val.sectors`

Total: 83 of 83 lessons reviewed. Zero `src/` or `test/` files modified.
