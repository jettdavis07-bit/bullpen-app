# F2: the valuation engines

**Yours:** `src/finance/tvm.ts`, `src/finance/wacc.ts`, `src/finance/dcf.ts`, `src/finance/bridge.ts`, `src/finance/dilution.ts`, `src/finance/multiples.ts`, `src/finance/sectors.ts`, `src/finance/field.ts`, `test/finance/valuation/*`. Report: `docs/reports/f2.md`.
**Shapes:** `src/finance/types.ts` (fixed).

These engines compute every valuation answer in the app and feed its interactive pictures, so each function returns the steps as well as the result: a drill shows them, a lab animates them, a deal uses them.

## What to build

**tvm.ts.** Present and future value, annuities, growing annuities, perpetuities, `npv(rate, flows, { mid })`, `irr(flows)` (robust: brackets and bisects, returns null when there is none, says when there is more than one), dated versions with real day counts, loan payment and schedule, effective and nominal rates, rule of 72 helpers.

**wacc.ts.** CAPM with optional size premium; unlever and relever (Hamada, plus the version with debt beta); peer set to relevered beta (median of unlevered, relevered at the target structure) with every step returned; WACC with preferred; after-tax cost of debt; how WACC moves with leverage, with a rising cost of debt and equity, so a chart can show the U shape.

**dcf.ts.** `runDcf(input): DcfResult`. Input takes revenue and drivers per year (growth, EBIT or EBITDA margin, D&A, capex, working capital as a share of the change in revenue or by days) or direct cash flows; discount rate; year-end or mid-year; optional stub period; terminal value by growth, by multiple, or both; the bridge to equity and diluted shares (circular: options dilute at the implied price, so iterate). Result has every line for every year, discount factors, present values, terminal value and its share of the total, implied growth from the multiple and implied multiple from the growth, enterprise value, equity value, price. Also `sensitivity(input, rowVar, rowValues, colVar, colValues)`, `tornado(input, ranges)`, `breakdown` (which years the value comes from), warnings in plain words ("growth forever above the economy", "terminal value is 91% of the total", "terminal capex below depreciation"), a levered version, and an adjusted present value version.

**bridge.ts.** `bridge(items): { steps, ev }` and back; every item with its reason in a sentence. And the question interviewers love, "what happens to enterprise value and equity value when...": `EV_MOVES`, at least 30 events (raises debt and holds the cash; raises debt to buy back stock, to pay a dividend, to buy a factory; issues stock; pays down debt; buys a competitor with cash, debt, stock; converts convertible debt; writes down goodwill; gets a one-off lawsuit bill; beats earnings and the price jumps; sells a division; and so on), each with inputs, the change in each value on the day, the reason, and what an interviewer may add ("in theory... in practice..."). Same shape as `EventKind` in `docs/briefs/f1-statements.md` where it fits: id, name, level, skill, inputs, ask, result, why, slips.

**dilution.ts.** Treasury stock method by tranche, restricted stock, if-converted with the in-the-money test, everything together at a given price; at an offer price; solving price and dilution together from an equity value; how dilution grows with price (for a chart).

**multiples.ts.** LTM from three filings; calendarizing to a common year end; NTM as a blend; comps table with mean, median, high, low, quartiles, and outlier handling that explains itself; applying a range of multiples to metrics and walking to a price range; precedent transactions with premiums (one day, one week, one month), control premium math; which multiples match enterprise value and which match equity value, and why; what drives a multiple: from growth, return on invested capital and discount rate, `EV/EBIT = (1 - t)(1 - g/ROIC)/(r - g)` and its cousins for EV/EBITDA and P/E, two-stage versions for a chart.

**sectors.ts.** Banks (price to tangible book against return on equity, dividend discount, net interest margin), insurers, property (FFO, AFFO, cap rates, NAV), software (rule of 40, net retention, growth-adjusted revenue multiples), airlines and retail (EBITDAR and why), utilities (rate base), biotech (probability-weighted pipeline), sum of the parts, liquidation value.

**field.ts.** A football field from a set of methods, with overlap and a point estimate that shows how it was reached.

## Must hold (tests)

- Known answers worked out by hand or with a published formula, at least 60 across the files. `irr([-100, 0, 0, 0, 0, 200])` is 14.87%. A perpetuity of 100 at 10% is 1,000. Check `irr` and dated versions against values you compute independently with bisection.
- Growth-method and multiple-method terminal values agree when one is set from the other's implied number.
- Walking the bridge up and back returns to the start. Treasury method with a price below every strike dilutes nothing.
- Mid-year value is year-end value × (1 + r)^0.5 for the growth method with no stub.
- EV moves: when the event is pure financing, enterprise value does not change on the day.
- Nothing returns NaN or infinity for any input inside the documented ranges; outside them it throws a plain-worded error or returns null, as documented.
