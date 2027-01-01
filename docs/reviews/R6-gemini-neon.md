# R6 Independent Blind Review (Gemini Neon): Energy and Founder Questions

Scope: all 87 interview questions in `energy` (62) and `founder` (25), read blind first via `node scripts/ask.mjs energy --blind` and `node scripts/ask.mjs founder --blind`, then compared against `--answers`, worked tables, rubrics, multiple-choice options, and follow-ups.

## Findings

### 1. `founder.terms-01` (Follow-up 1): Liquidation-preference ownership math conflates 1% of common shares with 1% of the company (Certain)
- **What it says now:** In `ask`, an investor puts in `$10m` for `25%` of a company with a 1x non-participating preference, and the company sells for `$30m` (investor takes `$10m`, common shareholders split `$20m`). Follow-up 1 asks: "You own 1% of the common shares. What do you get in the $30m sale?" The answer says: "1% of the $20m, so $200,000. Somebody who was told 'you own 1%' may have been expecting $300,000."
- **What is wrong:** The two sentences contradict each other on the denominator of "1%".
  - If an employee owns 1% of the **company** on a fully diluted basis (which is why they expected `1% * $30m = $300,000`), they own `1% / 75% = 1.333%` of the common class and receive `1.333% * $20m = $266,667`, not `$200,000`.
  - If they literally own 1% of the **common class** (`0.75%` of the company), they receive `1% * $20m = $200,000`, and without the preference their pro rata share of `$30m` would have been `0.75% * $30m = $225,000`, not `$300,000`.
- **What is right:** Pick one basis and make both sentences match:
  - Option A (most realistic for an employee told "you own 1%"): change the follow-up to "You own 1% of the company in common shares. What do you get in the $30m sale?" and answer "About $267,000. Common owns 75% of the company, so your 1% of the company is 1/75 (about 1.33%) of the $20m common pool, versus the $300,000 you might have expected."
  - Option B (keep 1% of the common class): keep `$200,000` (`1% * $20m`) and change the expected pro rata comparison from `$300,000` to `$225,000` (`0.75% * $30m`).
- **How verified:** Direct cap-table waterfall arithmetic (`0.01 / 0.75 * 20 = 0.2667m`; `0.0075 * 30 = 0.225m`).

### 2. `energy.metrics-06` (Ask, MC options, rubric, Follow-up 2): Unstated 25% corporate income tax rate collides with a 21% federal rate distractor (Certain)
- **What it says now:** `ask` says: "Oil drops $10 a barrel. The company sells 10 million barrels a year after royalty, with no hedges, and pays 5% of its sales in production tax. Walk me through its three statements." No corporate income tax rate is stated in `ask`. Yet the rubric (`must Net income is down about $71m`), `Say`, `More`, and all four multiple-choice options assume a 25% corporate income tax rate (`$95m * 0.75 = $71.25m`, rounded to `$71m`). Also, Follow-up 2 (a `$200m` write-down) says "deferred taxes are down $50m" on the balance sheet.
- **What is wrong:** Without a stated corporate tax rate in `ask`, a student using the 21% US statutory federal corporate rate gets `$95m * (1 - 0.21) = $75.05m`, which directly collides with the wrong multiple-choice option ("Net income and cash are both down about $75m", whose explanation tells the student they forgot the 5% production tax). In Follow-up 2, "deferred taxes are down $50m" does not specify deferred tax liabilities (as opposed to deferred tax assets, which would rise by `$50m` on the asset side).
- **What is right:** Add "Assume a 25% income tax rate." to `ask`, and write "deferred tax liabilities are down $50m" in Follow-up 2.
- **How verified:** `$100m * (1 - 0.05) = $95m`; `$95m * (1 - 0.25) = $71.25m`; `$95m * (1 - 0.21) = $75.05m`.

### 3. `energy.metrics-05` (Follow-up 2): Follow-up references unstated `$36` from `Say`/`More` (Certain)
- **What it says now:** `ask` is "Oil is $70. What does the producer really keep on each barrel?" Follow-up 2 asks: "Is a $36 netback good?"
- **What is wrong:** `$36` only appears in the worked assumptions inside `Say` and `More`, which are hidden during blind practice. A student who chose different royalty, lifting, or transport assumptions has no `$36` in the prompt.
- **What is right:** Make Follow-up 2 self-contained, e.g., "Say the netback comes out to $36 a barrel. Is that good?"

### 4. `energy.metrics-08` (MC distractor 2): Unstated `$1bn` example number inside multiple-choice option (Check)
- **What it says now:** `ask` is "Say a pipeline company trades at ten times EBITDA and a producer at four times EBITDAX. Is the producer cheap?" Distractor 2 reads: "Yes. Both make $1bn, and one of them costs less than half as much as the other."
- **What is wrong:** `$1bn` appears only in `Say` and `More`, never in `ask`.
- **What is right:** Rephrase Distractor 2 as "Yes. For the same earnings, one costs less than half as much as the other."

## Coverage Summary
- **Checked (87 of 87):** All 62 `energy` questions and all 25 `founder` questions reviewed blind first, then verified against full answers, rubrics, multiple-choice options, and follow-ups.
- **Math and law verified:**
  - All worked numerical examples in `energy` and `founder` checked in Node (`basics-02`, `basics-05`, `basics-06`, `decline-05`, `finance-03`, `metrics-04`, `metrics-05`, `metrics-06`, `metrics-08`, `midstream-04`, `midstream-07`, `nav-02`, `nav-03`, `nav-07`, `power-01`, `power-03`, `power-04`, `power-05`, `price-03`, `price-05`, `reserves-07`, `captable-01`, `captable-02`, `runway-01`, `runway-02`, `safe-02`, `safe-03`, `safe-04`, `terms-01` main table, `terms-02`, `terms-03`, `terms-04` including the `$80m` non-participating crossover, `unit-01`, `unit-05`, `vc-03`).
  - Statutory tax references verified: Section 1202 QSBS post-July 4, 2025 OBBBA rules and 2027 inflation-adjusted limits via Rev. Proc. 2026-35 (`$15.48m` gain cap, `$77.39m` gross assets limit) in `founder.captable-03`; OBBBA wind/solar ITC and PTC deadlines (July 4, 2026 construction start or end of 2027 placed in service) in `energy.power-03`; 2026 MLP qualifying income expansion in `energy.midstream-03`.
