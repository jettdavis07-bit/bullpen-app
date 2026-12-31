# R13 independent review: energy, credit, and startup engines

Reviewed `src/finance/energy/*`, `src/finance/credit/*`, and `src/finance/startup/*` by writing independent first-principles implementations in `test/finance/review/R13-gemini-neon.test.ts` before reading the function bodies, then comparing outputs and prose across edge cases.

All finance conventions in `docs/handbook.md` ("Finance, our way") are sound and interview-ready. No disagreement on conventions.

## Mistakes found (most serious first)

### 1. Single-period bond duration and convexity do not match `fullPrice`, causing negative `moveOf().missed` (`src/finance/credit/bond.ts` `riskOf`, `moveOf`)

- **Certainty:** Certain
- **Inputs:** `{ coupon: 0.05, years: 0.25, perYear: 2 }`, `y = 0.06`, `change = 0.01`
- **What it says:** `riskOf()` returns `modified = 0.242718` and `convexity = 0.17674`. `moveOf(b, 0.06, 0.01)` returns `missed = -0.0030` (and `-0.010` at `y = 0.10, change = 0.02`), violating convexity and the docstring `"Never below zero by more than rounding."`
- **What is right:** Because `fullPrice()` uses simple interest in the final coupon period (`P(y) = (100 + c) / (1 + first * y / f) = (100 + c) / (1 + t * y)`), its exact modified duration is `t / (1 + t * y) = 0.246305` and its exact convexity is `2 * t^2 / (1 + t * y)^2 = 0.12133`. Using those exact derivatives keeps `moveOf().missed >= 0` for every yield move.
- **Why:** `riskOf()` applies the multi-period compound-interest formulas `macaulay / (1 + q)` and `t * (t + 1 / f) / (1 + q)^2` even when `n === 1` and `first < 1`, where `fullPrice()` switched to simple interest.

### 2. US 30/360 day count returns 31 instead of 30 from end of February to March 31 (`src/finance/credit/bond.ts` `days30`, `onDates`)

- **Certainty:** Certain
- **Inputs:** `days30('2026-02-28', '2026-03-31')`
- **What it says:** `31`
- **What is right:** `30`
- **Why:** Under US 30/360 (NASD / SIA bond basis), when the start date is the last day of February, `d1` becomes `30`, and when `d2 === 31` while `d1` is `30` or `31`, `d2` also becomes `30`. The ternary `feb(y1, m1, d1) ? (feb(y2, m2, d2) ? 30 : d2) : d2 === 31 && a === 30 ? 30 : d2` skips the `d2 === 31` cap whenever `from` is the last day of February. This affects `onDates()` accrued interest for month-end bonds with Feb/Aug coupons settling on a 31st.

### 3. `testCovenants` contradicts itself when `debt === 0` and `ebitda < 0`, and fails `fixedCharge` when fixed charges are zero (`src/finance/credit/ratios.ts` `testCovenants`)

- **Certainty:** Certain
- **Inputs:**
  - `{ ebitda: -10, debt: 0, interest: 0 }` with `[{ kind: 'leverage', limit: 4 }]`
  - `{ ebitda: 100, debt: 0, interest: 0, capex: 120 }` with `[{ kind: 'fixedCharge', limit: 1.2 }]`
- **What it says:**
  - For `leverage`: `ok: false` and `say: "The company owes nothing that counts here, so it cannot break this promise."`
  - For `fixedCharge`: `actual: null`, `ok: false`, `lowest: 120`, and `say: "The promise is broken. It takes $120m of EBITDA, and the company has $100m."`
- **What is right:** Both tests should return `ok: true` when there is no debt or no fixed charges (`owed === 0` or `interest + repayments === 0`).
- **Why:** `ok` checks `ebitda >= lowest - 1e-9` without checking `lowest <= 1e-9` (unlike `lbo/run.ts` which checks `needed <= 1e-9`), and for `fixedCharge` `lowest = limit * (interest + repayments) + capex + tax` stays positive even when `interest + repayments === 0`.

### 4. `holdingsOf` drops the discount on open convertible notes in a company sale (`src/finance/startup/exit.ts` `holdingsOf`)

- **Certainty:** Likely
- **Inputs:** Founding table plus `{ type: 'note', month: 0, from: 'Angel', amount: 1, rate: 0.08, discount: 0.2 }`, followed by `holdingsOf(table, { month: 12 })`
- **What it says:** The returned `Holding` for the note has `discount: undefined`.
- **What is right:** Preserve `own.discount` on convertible notes (or document that change-of-control note payouts ignore discounts).
- **Why:** Line 52 explicitly sets `discount: p.kind === 'safe' ? own.discount : undefined`, stripping the discount from notes while keeping it on SAFEs.

## Coverage summary

| File | Functions compared | Cases tested |
|---|---|---|
| `src/finance/energy/decline.ts` | `switchTime`, `rateAt`, `declineAt`, `cumulative`, `timeToRate`, `monthly`, `effective`, `nominal`, `eur`, `fitCurve` | 7 curves x 6 time points (numerical Simpson integral + finite-difference decline), 12 effective/nominal round-trips, 2 `fitCurve` cases |
| `src/finance/energy/rbl.ts` | `borrowingBase`, `liquidity`, `cures`, `sellWells`, `leverageTest` | 5 scenarios including 30% non-producing cap |
| `src/finance/energy/hedging.ts` | `payoff`, `settle`, `realizedPrice`, `hedgeBook`, `markToMarket` | 12 hedge payoffs across all 5 hedge kinds, over-hedged realized price, multi-quarter book & MTM |
| `src/finance/energy/reserves.ts` | `secPrice`, `fiveYearRule`, `pvTen`, `standardizedMeasure`, `fading`, `valueGroup`, `reserveReport`, `rollForward` | 8 reserve calculations |
| `src/finance/energy/accounting.ts` | `depletion`, `ceilingTest`, `impairmentTest` | 4 accounting tests |
| `src/finance/credit/bond.ts` | `accruedInterest`, `priceAt`, `priceBond`, `yieldAt`, `yieldsOf`, `riskOf`, `moveOf`, `holdBond`, `days30`, `onDates` | 5 multi-period bonds x 3 yields (numerical duration/convexity/DV01), callable YTW, holding return, 30/360 dates, 2 `it.fails` |
| `src/finance/credit/waterfall.ts` | `shareOut`, `waterfall`, `planOf`, `sevenOrEleven` | 6 enterprise values with secured collateral deficiency claims, reorg plan, Ch. 7 vs Ch. 11 |
| `src/finance/credit/rates.ts`, `ratios.ts`, `equity.ts` | `readCurve`, `swapFlows`, `swapValue`, `ratiosOf`, `testCovenants`, `debtCapacity`, `ipo`, `greenshoe`, `followOn`, `rightsOffering`, `convertibleBond`, `acceleratedBuyback` | 13 cases + 1 `it.fails` (2 covenant sub-cases) |
| `src/finance/startup/captable.ts`, `exit.ts` | `vestedShare`, `applyAll`, `owners`, `holdingsOf`, `sellCompany`, `breakPoints` | 4 vesting cases, post-money SAFE, convertible note, broad WA & full ratchet anti-dilution, 6 exit prices with participating/capped preferences, 1 `it.fails` |
| `src/finance/startup/unit.ts`, `runway.ts`, `fund.ts`, `valuation.ts` | `customerValue`, `retention`, `orderProfit`, `runwayOf`, `forecast`, `fundPlan`, `fundResult`, `ventureMethod`, `scorecard` | 9 startup finance scenarios |

## What came of it (Claude, December 31)

Three of the four are corrected, and the fourth is answered in the code.

1. **Duration in the last coupon period** follows the plain interest that the price uses: 0.246305 and 0.12133 in the example. Claude's own reviewer had found the same.
2. **30/360 days** count the last day of February as the 30th. The spreadsheet's own function keeps the way Excel counts, which leaves a 31st alone there, and the comment in both files says why.
3. **Promises to lenders** cannot be broken by a company that owes nothing or has no fixed charges. Tax falls with EBITDA now, unless a caller gives an amount.
4. **The discount of a note in a sale** stays out on purpose. In the usual note the discount belongs to the next priced round, and in a sale the holder gets money and interest back, or shares at the cap if those are worth more. Two published forms say so: [the sample term sheet of a Canadian law firm](https://www.torys.com/-/media/project/zenith-tenant/zenith-site/assets/startup-legal-playbook/sample-docs-with-nda/sample-convertible-note-financing-term-sheet.pdf) and [an annotated note for angel investors](https://www.holloway.com/g/angel-investing/sections/annotated-convertible-note). Contracts differ, and some pay a premium on top. The type and `holdingsOf` say it now, and the test asks for $1.08m, which is the money with a year of interest.
