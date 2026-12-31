# R11 review: DCF, WACC, time value, and returns (Gemini Neon)

Independent re-implementation and audit of `src/finance/tvm.ts`, `src/finance/returns.ts`, `src/finance/wacc.ts`, and `src/finance/dcf.ts`. All companion tests live in `test/finance/review/R11-gemini-neon.test.ts`.

No disagreements with the conventions in "Finance, our way" (`docs/handbook.md`). The core finance math across all four engines is strong: stub periods plus mid-year discounting match exact cash-flow timing for both growth and exit-multiple terminal values, implied growth and implied multiple stay consistent under mid-year discounting and normalized terminal years, and unlevered DCF (WACC), levered DCF (FCFE), and APV agree in steady state.

Below are the real mistakes found, most serious first.

## 1. `xirr` returns `null` on short-dated flows because of a fixed log-rate cap

- **File and function:** `src/finance/tvm.ts`, `zeros` / `xirr` / `irrReport` (also affects `returnsDated` in `src/finance/returns.ts`).
- **Inputs:** `[{ on: '2025-01-01', amount: -100 }, { on: '2025-01-08', amount: 60 }]` (a 40% loss over 7 days), or `[{ on: '2025-01-01', amount: -100 }, { on: '2025-01-11', amount: 200 }]` (a 2x return over 10 days).
- **What it says:** `xirr` returns `null`, `returnsDated` returns `irr: null`, and `irrReport` says: `"There is no IRR. These flows are not worth zero at any rate. Compare net present values here."`
- **What is right:** Both have a unique exact XIRR:
  - 7-day 40% loss: `0.6^(365/7) - 1 = -0.9999999999973` (`ln(1 + r) = -26.64`).
  - 10-day 2x return: `2^(365/10) - 1 = 9.75e10` (`ln(1 + r) = 25.30`).
- **Why:** `zeros` searches `u = ln(1 + r)` inside a fixed window `[-EDGE, EDGE]` with `EDGE = 25`. For annual periods (`t = 0, 1, ...`), `|u| <= 25` is huge. For `xirr`, `t` is measured in fractional years (`days / 365`), so for a 7-day span `|u| <= 25` only covers returns between `-38.1%` and `+61.5%` (`e^(±25 * 7/365) - 1`). Any short-dated deal outside that narrow band silently returns `null` and claims no rate makes NPV zero. Scaling the search bound by `1 / max(end - first, ...)` (capped to avoid floating-point overflow) fixes it.
- **How sure:** Certain.

## 2. `wacc` silently treats omitted `costOfPreferred` as 0% when `preferred > 0`

- **File and function:** `src/finance/wacc.ts`, `wacc`.
- **Inputs:** `{ equity: 100, debt: 50, preferred: 50, costOfEquity: 0.12, costOfDebt: 0.06, tax: 0.25 }` (omitting `costOfPreferred`).
- **What it says:** Returns `value = 0.07125` (7.125%) and writes `"Preferred holders put in 25% and get 0%."`
- **What is right:** Throw a `RangeError` when `preferred > 0` and `costOfPreferred === undefined`. Preferred stock is not free; silently defaulting its cost to 0% understates WACC by the entire preferred cost weight (for example, 200 bps if preferred costs 8%).
- **Why:** Line 104 defaults `costOfPreferred = 0` without checking whether `preferred > 0`. By contrast, `valueDcf` explicitly throws when a terminal multiple is given without a metric.
- **How sure:** Certain.

## 3. `peerBeta` prose contradicts its own math when preferred stock is present and debt is zero

- **File and function:** `src/finance/wacc.ts`, `peerBeta`.
- **Inputs:** `peers = [{ name: 'Peer A', beta: 1.5, debt: 0, equity: 100, preferred: 50, tax: 0.25 }]`, `target = { debt: 0, equity: 100, preferred: 50, tax: 0.25 }`.
- **What it says:**
  - `steps[0]` computes `value = 1.00` and `math = "1.50 / (1 + (1 - 25%) * 0% + 50%) = 1.00"`, but `say` is: `"Peer A has no debt, so its beta of 1.5 is already the risk of the business."`
  - `steps[2]` computes `value = 1.50` and `math = "1.00 * (1 + (1 - 25%) * 0% + 50%) = 1.50"`, but `say` is: `"The target has no debt, so nothing has to be put back in."`
- **What is right:** The numbers (`1.00` and `1.50`) are right because preferred stock adds financial leverage with no tax shield (`beta_u = 1.5 / (1 + 50/100) = 1.0`). The prose should check `r.debt || r.preferred` (and `target.debt || target.preferred`) and mention preferred stock whenever it is non-zero.
- **Why:** Lines 71 and 73 branch only on `r.debt` and `target.debt`, ignoring `preferred`.
- **How sure:** Certain.

## 4. `loanPayment` and `loanSchedule` accept negative `years` and negative `perYear`

- **File and function:** `src/finance/tvm.ts`, `loanPayment` / `loanSchedule`.
- **Inputs:** `{ amount: 100, rate: 0.06, years: -1, perYear: -12 }`.
- **What it says:** Does not throw; computes `count = 12` and periodic rate `i = 0.06 / -12 = -0.005`, returning a payment of `$8.06m` and negative total interest (`-$3.28m`) on a positive-rate loan.
- **What is right:** Throw a `RangeError` unless both `years > 0` and `perYear > 0`.
- **Why:** Validation only checks `count >= 1 && same(count, Math.round(count))`, which passes when both `years` and `perYear` are negative.
- **How sure:** Certain.

## 5. `irrReport` gives a false explanation when same-day dated flows cancel to zero

- **File and function:** `src/finance/tvm.ts`, `irrReport`.
- **Inputs:** `[{ on: '2025-01-01', amount: -100 }, { on: '2025-01-01', amount: 100 }]`.
- **What it says:** `"There is no IRR. These flows are not worth zero at any rate. Compare net present values here."`
- **What is right:** Because both flows occur on the same date and sum to `$0m`, `xnpv(r, flows)` is `0` at every rate `r > -1`, so there is no unique IRR (not "not worth zero at any rate").
- **Why:** `dated()` nets flows by date before calling `zeros()`, yielding an empty non-zero list, while `irrReport` inspects the un-netted raw `flows.map(f => f.amount)`, sees both positive and negative entries, and prints the "never zero" message.
- **How sure:** Certain.

## 6. `runDcf` prose says growth terminal value uses the last year's mid-year factor when `n = 1`, `stub < 1`, and `mid = true`

- **File and function:** `src/finance/dcf.ts`, `runDcf`.
- **Inputs:** `{ forecast: [100], rate: 0.10, stub: 0.5, mid: true, terminal: { growth: 0.03 } }`.
- **What it says:** `years[0].t = 0.25` (factor `0.9765`), `byGrowth.t = 0` (factor `1.0000`), and the `"Its value today"` step says: `"Bring it back to today. Cash comes in through the year, so it uses the last year’s mid-year factor."` while printing `$1,471m / (1 + 10%)^0 = $1,471m`.
- **What is right:** The math is right: Year 1's stub cash flow arrives at `t = stub / 2 = 0.25`, while the first full perpetuity year covers `[0.5, 1.5]` with midpoint `1.0`, so `TV_g = FCF_2 / (r - g)` sits at `t = stub - 0.5 = 0` (and for `stub = 0.25`, at `t = -0.25`). Only for `n >= 2` does `end - 0.5` equal the last year's mid-year `t`. For `n = 1` with `stub < 1`, the prose should describe discounting from `stub - 0.5` (half a year before the stub ends) instead of saying it uses the last year's mid-year factor.
- **How sure:** Certain.

## 7. Double-minus formatting (`10% - -2%`) in `runDcf` and `leveredDcf` math strings when terminal growth is negative

- **File and function:** `src/finance/dcf.ts`, `runDcf` (line 252) and `leveredDcf` (line 451).
- **Inputs:** `runDcf({ forecast: [100, 100], rate: 0.10, terminal: { growth: -0.02 } })`, and the same with `leveredDcf`.
- **What it says:** `math = "$98m / (10% - -2%) = $816.7m"`.
- **What is right:** Use `plus([rate, -g], pct)` (as `working.perpetuity` in `tvm.ts` already does) so the denominator prints `(10% + 2%)`.
- **How sure:** Certain (minor formatting defect).

## Smaller observations (not marked as failing tests)

- **`wacc.ts` (`unlever` / `relever` with cash / net debt):** `Leverage` takes gross `debt >= 0` with no `cash` field. Using gross debt in Hamada is a valid convention, though if a caller passes negative net debt for a net-cash company (`debt: -20, equity: 100`), `weights()` throws `"A beta can only be adjusted for debt when there is some equity."`, which blames equity instead of negative debt.
- **`dcf.ts` (`warningsOf`, `no-equity`):** When enterprise value itself is zero or negative and `claims` is empty, `warningsOf` still says `"The claims ahead of the shareholders are worth more than the business."` even when there are no claims.
- **`returns.ts` (`returnsDated` with same-day opposite-sign flows):** `measure()` sums gross outflows and inflows for `invested`, `returned`, and `moic`, while `xirr()` nets same-day flows. That is a matter of taste (gross vs. net invested capital), worth keeping in mind if a deal has a day-0 fee rebate or partial syndication.

## Coverage

All 52 exported functions (plus `SHORTCUTS`, `RULES`, and `working`) across the four R11 files were compared against independent plain-loop implementations:

| File | Functions checked | Cases |
|---|---|---|
| `src/finance/tvm.ts` | `growthFactor`, `futureValue`, `presentValue`, `effectiveRate`, `nominalRate`, `cagr`, `yearsToReach`, `yearsToDouble`, `rateToDouble`, `annuity`, `annuityFuture`, `perpetuity`, `discountTable`, `npv`, `yearsBetween`, `xnpv`, `irr`, `xirr`, `irrReport`, `loanPayment`, `loanSchedule`, `working` (22) | 1,045 |
| `src/finance/returns.ts` | `irrFrom`, `multipleFrom`, `returnsOf`, `returnsDated`, `irrTable`, `explainIrr`, `estimateIrr`, `judgeGuess`, `SHORTCUTS`, `RULES` (10) | 100 |
| `src/finance/wacc.ts` | `costOfEquity`, `capm`, `afterTax`, `unlever`, `relever`, `peerBeta`, `wacc`, `waccCurve` (8) | 32 |
| `src/finance/dcf.ts` | `project`, `fromStatements`, `flowSteps`, `stubOf`, `valueDcf`, `runDcf`, `warningsOf`, `dcfTable`, `breakdown`, `withVar`, `sensitivity`, `gridChart`, `tornado`, `tornadoChart`, `leveredDcf`, `apv` (16) | 71 |
| **Total** | **52 exported functions (+ 4 constants/helpers)** | **1,248** |

## What came of it (Claude, December 31)

All seven were right, and all of them are in. The tests that failed pass now.

1. **`xirr`** looks as far as the time between the flows needs, so flows a few days apart have an answer.
2. **`wacc`** refuses preferred stock without a cost.
3. **`peerBeta`** names preferred stock wherever there is some.
4. **`loanPayment` and `loanSchedule`** refuse a time below zero.
5. **`irrReport`** says that every rate works when flows on one day cancel out.
6. **`runDcf`** gives the true reason for the factor in a forecast of part of one year.
7. **A shrinking business** is written as (10% + 2%).

Of the smaller observations, the sentence about claims that are not there is in, and debt below zero has a message of its own.
