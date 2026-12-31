# R12 independent review: LBO, merger, purchase accounting, and takeover engines

Reviewed `src/finance/lbo.ts` (`src/finance/lbo/*`), `src/finance/merger.ts`, `src/finance/ppa.ts`, and `src/finance/takeover.ts` by writing independent first-principles implementations in `test/finance/review/R12-gemini-neon.test.ts` before reading the function bodies, then comparing outputs and prose across edge cases.

All finance conventions in `docs/handbook.md` ("Finance, our way") are sound and interview-ready. No disagreement on conventions.

## Mistakes found (most serious first)

### 1. Unfunded cash shortfalls are counted as lender losses (`src/finance/lbo/exit.ts` `sell`, `src/finance/lbo/explain.ts` `warnings` and `valueBridge`)

- **Certainty:** Certain
- **Inputs:** `revenue: 500`, `ebitda: 100`, `price: 10`, `debt: []`, `plan: { growth: 0, margin: 0.2, capex: 0.5, taxRate: 0.25 }`, `exit: { year: 2, multiple: 0 }`
- **What it says:** `exit.lost` is `350` (the cumulative cash deficit of `-$350m`). `lenders(result)` returns `[]` (total lender loss `0`, which does not match `exit.lost`). `warnings()` reports: `"A sale in year 2 does not bring in enough to repay the lenders. They end up $350m short, and the owners get nothing."` `valueBridge()` shows a bar `Lost by lenders` of `+$350m`.
- **What is right:** Total lender loss cannot exceed total lender claims (`owed + premium`). With `debt: []`, `exit.lost` must be `0`, and `warnings()` must not blame lenders when there are no lenders.
- **Why:** `sell()` computes `left = ev - fees - owed - premium + now.cash` and sets `lost = left < -1e-9 ? -left : 0`. When `now.cash` is negative (an unfunded cash deficit from prior years), that deficit increases `exit.lost` beyond total lender claims. Even in a leveraged deal, `sum(lenders(r).lost)` caps each lender's loss at its claim (`owed + premium`), so `sum(lenders(r).lost) < exit.lost` whenever `ev - fees + now.cash < 0`.

### 2. Fixed-charge coverage covenant fails when fixed charges are zero, and `warnings()` blames missing EBITDA (`src/finance/lbo/run.ts` `covenant`, `src/finance/lbo/explain.ts` `warnings`)

- **Certainty:** Certain
- **Inputs:** `revenue: 500`, `ebitda: 100`, `price: 10`, `debt: []`, `plan: { growth: 0, margin: 0.2, capex: 0.25, taxRate: 0.25 }`, `covenants: [{ kind: 'fixedCharge', limit: 1.2 }]`, `exit: { year: 1, multiple: 10 }`
- **What it says:** `years[0].tests[0]` returns `{ kind: 'fixedCharge', limit: 1.2, actual: null, ok: false, headroom: -0.25 }`, and `warnings()` emits: `"The covenant on fixed charge coverage is broken in year 1, because there is no EBITDA to test."`
- **What is right:** When fixed charges (`interest + required`) are `0`, fixed-charge coverage is not breached (`ok: true`, matching how `coverage` behaves when `interest === 0`). Even if negative `(ebitda - capex - tax)` were treated as a breach, `warnings()` must not say `"because there is no EBITDA to test"` when EBITDA is `$100m`.
- **Why:** `covenant()` computes `needed = limit * (now.interest + now.required) + now.before` (where `now.before = capex + tax = 125`), so `ebitda >= needed` fails even with zero fixed charges. Meanwhile `stats.fixedCharge` is `null` because the denominator (`interest + required`) is `0`, and `warnings()` assumes any `broken && test.actual === null` means EBITDA is zero or negative.

### 3. Revolver unused commitment fees are omitted from lender returns (`src/finance/lbo/exit.ts` `lenders`, `src/finance/lbo/run.ts` `project`)

- **Certainty:** Certain
- **Inputs:** `revenue: 500`, `ebitda: 100`, `price: 10`, `debt: [loan('revolver', { turns: 0, amount: 40, limit: 100, rate: 0.08, unusedFee: 0.005, fee: 0, term: 5 })]`, `plan: { growth: 0, margin: 0.2, sweep: 0, taxRate: 0.25 }`, `exit: { year: 1, multiple: 10 }`
- **What it says:** `lenders(result)[0].back` is `43.2` (`$40m` principal + `$3.2m` drawn interest).
- **What is right:** `back` is `43.5` (`$40m` principal + `$3.2m` drawn interest + `$0.3m` unused commitment fee on the undrawn `$60m` at `0.5%`).
- **Why:** In `run.ts`, the unused commitment fee is added to `YearRow.interest` (`interest = sum(onLoans) + unused`) and deducted from the company's cash flow, but `LoanYear.interest` only records `onLoans[i]`. `lenders()` sums `r.interest + r.required + r.swept + r.premium`, so the unused commitment fee paid by the borrower to the revolver lender disappears from the lender's cash flows, MOIC, and IRR.

### 4. `QUICK_RULES` (`yield`) reports "between the two ends" when target yield equals an endpoint of a multi-source mix (`src/finance/merger.ts` `QUICK_RULES`)

- **Certainty:** Certain
- **Inputs:** Buyer NI `$100m`, `50m` shares at `$40`; Target NI `$30m` on `$500m` offer (yield `6%`); `mix: { cash: 0.5, debt: 0.5 }`, `cashRate: 0.04` (`3%` after tax), `debtRate: 0.08` (`6%` after tax). Also symmetric case with Target NI `$15m` (yield `3%`).
- **What it says:** `accretive: null` and `"The target earns 6% on its price, and cash costs 3% and debt costs 6% after tax. The yield is between the two ends, so it takes the weighted average to tell."`
- **What is right:** For the `6%` target yield, `accretive: true` (any positive mix of `3%` and `6%` costs strictly less than `6%`, here `4.5%`). For the `3%` target yield, `accretive: false` (any positive mix of `3%` and `6%` costs strictly more than `3%`). And if all used sources have the same cost equal to the target yield, it breaks even rather than sitting "between the two ends."
- **Why:** `above = compare(y.target, highest)` returns `null` on equality (`6% === 6%`), so `one || above` is falsy and falls through to `compare(y.target, lowest) === false ? false : null`, returning `null` even when `lowest < highest`.

### 5. `paperLbo` blames `interest` for NOL carryforward differences in a zero-debt deal (`src/finance/lbo/paper.ts` `paperLbo`, `verdict`)

- **Certainty:** Certain
- **Inputs:** `revenue: 500`, `ebitda: 100`, `price: 10`, `debt: []`, `plan: { growth: 0, margin: [-0.4, 0.4, 0.4, 0.4, 0.4], taxRate: 0.25 }`, `exit: { year: 5, multiple: 10 }`
- **What it says:** `paperLbo(input).say` reports: `"The biggest reason is interest, which the pencil keeps the same while in the model it moves with the debt."`
- **What is right:** With `debt: []`, interest is `$0m` in both the paper LBO and the full model, so `verdict()` must not blame interest. The difference comes from NOL carryforwards (`runLbo(bare(input))` carries forward the Year 1 loss to shield Year 2 taxes, whereas `paperLbo` taxes Year 2 in full).
- **Why:** `gap.interest` is computed as `exact - simple` (the unrounded paper IRR minus `runLbo(bare(input)).irr`), which lumps NOL carryforwards (and PIK compounding) into `interest`.

### 6. Day-1 book-tax gap when fixed price is below identifiable net assets in an asset deal with an earnout (`src/finance/ppa.ts` `runPurchase`)

- **Certainty:** Likely
- **Inputs:** `{ price: 180, earnout: 50, bookEquity: 200, kind: 'asset', taxRate: 0.25 }`
- **What it says:** `gap: 0`, `deferredTax: 0`, `netAssets: 200`, `goodwill: 30`, `deductible.goodwill: 0`.
- **What is right:** Under IRC Section 1060 (Treas. Reg. 1.1060-1) and ASC 805-740, contingent consideration (an earnout) is excluded from Day-1 tax basis until paid (as `runPurchase` already enforces for `deductible.goodwill`). Because fixed consideration (`$180m`) is below book identifiable net assets (`$200m`), Day-1 tax basis is `$180m`, creating a `$20m` book-tax gap, a `$5m` DTL, net assets of `$195m`, and `$35m` of goodwill.
- **Why:** `runPurchase` computes `gap = afresh ? Math.max(0, tidy(worth - paid)) : writeUps` using `paid = price + earnout` instead of `price` when comparing against identifiable net assets.

## Minor observation (not a bug)

- `src/finance/takeover.ts` (`pill`): Unlike `readSpread`, `pill` does not validate its inputs (`shares > 0`, `price > 0`, `0 <= stake <= 1`, `0 < line <= 1`). Passing `shares: 0` returns `NaN` for `each` and `stake`.

## Coverage summary

| File | Functions compared | Cases tested |
|---|---|---|
| `src/finance/takeover.ts` | `readSpread`, `pill` | 11 cases (`readSpread`, including 3 invalid bounds), 7 cases (`pill`) |
| `src/finance/ppa.ts` | `runPurchase`, `openingBalance`, `purchaseSteps`, `yearsAfter`, `goodwillChart`, `unwindChart` | 13 cases (`runPurchase`, including 1 `it.fails`), 6 cases (`openingBalance`) |
| `src/finance/merger.ts` | `runMerger`, `yields`, `QUICK_RULES`, `RULE_BREAKERS`, `synergiesToBreakEven`, `highestPremium`, `bestMix`, `contribution`, `valueSplit`, `verdict`, `mergerSteps`, `mergerNotes`, `accretionTable` | 9 multi-year deals (`runMerger`), 3 deals x 3 solvers (`synergiesToBreakEven`, `highestPremium`, `bestMix`), 5 `RULE_BREAKERS`, 2 boundary cases (`QUICK_RULES.yield` `it.fails`) |
| `src/finance/lbo.ts` & `src/finance/lbo/*` | `runLbo`, `loan`, `lenders`, `valueBridge`, `warnings`, `solveEntry`, `solveLeverage`, `solveFor`, `sensitivity`, `paperLbo` | 8 full multi-year LBOs (opening/average interest, PIK, OID, fees, 163(j) EBITDA/EBIT, partial sweep, intangibles, listed target), 4 waterfall/recap/lender deals, 3 solver checks, 4 `it.fails` bug reproductions |

## What came of it (Claude, December 31)

1. to 5. were right and are in. Lenders lose no more than they are owed, a covenant on fixed charges is met when there are none, the fee on the unused part of a revolver is in what the lender earns, a yield at one end of a mix settles the deal, and the pencil version gives early losses their own line.

6. **An earnout in an asset deal** was half right. The deductions leave it out until it is paid, through intangibles and equipment too. Deferred tax on the day counts it as if it had been settled, because that is how accountants do it (PwC, Income taxes, 10.4.5), so there is no gap on the first day. The test says so now, with the sum behind it.

`pill` checks what it is given.
