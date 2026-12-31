# R4 Review: Discounted Cash Flow and Buyout Questions (Gemini Neon)

Independent blind review of all 105 interview questions in `dcf` (57 questions across 7 topics) and `lbo` (48 questions across 7 topics). Every question was answered from the prompt alone before reading the model answers, explanations, multiple-choice options, and follow-ups.

This review found 4 substantive issue groups covering 5 questions (1 math and logic reversal in a follow-up, 1 multiple-choice option assuming an unstated 60% debt ratio, 1 tax-shield inconsistency in a worked example, and 2 questions with dated 2026 market quotes that violate handbook Rule 1), plus 15 follow-up self-containment issues where a follow-up prompt refers to specific numbers or phrases only introduced in `Say`, `More`, or `Mistake` rather than `ask`. That is 20 findings across 19 unique questions (`lbo.su-01` has both a dated 2026 quote and a self-containment issue).

IRC Section 163(j) references (interest deductible up to about 30% of EBITDA for large US companies) were verified against current 2025 and 2026 law under the OBBBA, which permanently restored the EBITDA-based ATI calculation.

---

## Substantive Issues

### 1. `dcf.sens-02`: Follow-up 2 reverses the winner for "one more point of growth forever"

- **What it says now:** Follow-up 1 asks `"Make it fair: one point more growth for five years, or one point less WACC?"` (4% vs 17%). Follow-up 2 then asks `"And one more point of growth forever?"` and answers `"Then it's closer: 13% against 17%. The terminal value divides by the gap between WACC and growth, and a point on either side closes that gap by the same amount. WACC still wins, because it also helps the forecast years."`
- **What is wrong:** `+13.0%` (`$361.9m` vs `$320.4m`) only raises terminal growth after year five from 3% to 4% while resetting forecast years 1 to 5 back to 5%. If growth actually rises by one percentage point forever (from year 1 onward: 6% in years 1 to 5 and 4% in perpetuity), value rises to `$377.7m` (`+17.9%`), which beats one point less WACC (`$374.3m`, `+16.8%`). Asking `"one more point of growth forever?"` right after `"for five years"` reads as extending that extra point past year five, not turning it off during years 1 to 5.
- **What it should say:** Either change Follow-up 2's prompt to `"And one more point of long-term growth after year five?"` so the `13%` vs `17%` answer matches, or keep `"forever"` and explain that one extra point in every year (forecast plus perpetuity) adds about 18% (`$378m`) versus 17% (`$374m`) for WACC, while noting that real growth also requires reinvestment.
- **How we know:** Computed exact DCF values on the worked example (`$20m` Year 0 FCF, 5% for 5 years, 3% terminal, 10% WACC): base `$320.4m`, 9% WACC `$374.3m` (`+16.8%`), 5% for 5 years plus 4% terminal `$361.9m` (`+13.0%`), 6% for 5 years plus 4% terminal `$377.7m` (`+17.9%`).
- **Certainty:** Certain

### 2. `lbo.basics-08`: Multiple-choice option assumes an unstated 60% debt ratio ("falls by half")

- **What it says now:** `ask` is `"Six months after the deal closes, EBITDA falls 20%. What happens?"` (no debt ratio or dollar figures). The correct multiple-choice option says `"The debt stays the same, so the fund's part of the value falls by half"`, and its `why` cites `"At $40m of EBITDA the company is worth $400m, and $300m of that belongs to lenders"`.
- **What is wrong:** A 20% drop in enterprise value cuts equity in half only when debt is 60% of the purchase price (`20% / 40% = 50%`). At 50% debt it cuts equity by 40%; at 70% debt it cuts equity by 67%. A student taking the quiz sees only `ask` and the four choices, with no 60% leverage assumption anywhere in `ask`.
- **What it should say:** Either put the leverage in `ask` (`"Six months after a 60%-debt buyout closes, EBITDA falls 20%. What happens?"`), or change the option to `"The debt stays the same, so the fund's part of the value falls by much more than 20%"` and make the `why` self-contained (`"With 60% debt, a 20% drop in company value cuts the fund's equity in half."`).
- **How we know:** Read `ask` and options blind; checked equity losses at 50%, 60%, and 70% debt.
- **Certainty:** Certain

### 3. `lbo.su-05`: Seller note PIK interest is modeled pre-tax (10%) while bank debt in the same table is modeled after-tax (6%)

- **What it says now:** `More` compares filling a `$50m` debt shortfall with a bigger equity check (`$567m` exit equity, `2.3x`, `18%`, because avoiding `$50m` of 8% bank debt saves 6% after 25% tax, or `$66.9m` over five years) versus a 10% seller note (`"The seller's $50m grows to $81m by the end"`, leaving `$486m`, `2.4x`, `19%`).
- **What is wrong:** The seller note compounds at the full pre-tax 10% (`$50m * 1.10^5 = $80.5m`) with zero tax shield, while the replaced bank debt in the exact same calculation receives the full 25% tax shield (`8%` to `6%`). Elsewhere in this bank (`lbo.debt-06`), PIK interest is explicitly modeled as tax-deductible (`"$12m, at a 25% tax rate... cash goes up by the $3m of tax it saved"`). Including the 25% annual tax shield on the accrued PIK interest (swept against 6% after-tax senior debt) adds about `$8.5m` at exit, leaving roughly `$495m` (`2.5x`, `19.9%` IRR) instead of `$486m`.
- **What it should say:** Either apply the 25% tax shield to the seller note consistently with `lbo.debt-06` (giving about `$495m`, `2.5x`, about `20%`), or explicitly note that the `$81m` and `$486m` figures assume the seller note interest is not deductible (for instance, due to the 30% interest deductibility cap).
- **How we know:** Verified in code: `$50m * 1.06^5 = $66.91m`, `$50m * 1.10^5 = $80.53m`, `$500m + $66.91m - $80.53m = $486.38m`. Adding 25% yearly tax savings on the PIK accrual compounded at 6% adds `$8.51m`, yielding `$494.89m` (`2.47x`, `19.87%` IRR).
- **Certainty:** Likely

### 4. `dcf.capm-05` and `lbo.su-01`: Dated 2026 market quotes violate handbook Rule 1

- **What it says now:**
  - `dcf.capm-05` Follow-up 2: `"In late December 2026 the ten-year paid about 5%, and I'd look it up again on the day."`
  - `lbo.su-01` Follow-up 2: `"In 2026 many private lenders want the owners to put in at least half of the money, so 43% would look a little thin."`
- **What is wrong:** `docs/handbook.md` Rule 1 states: `"Never quote prices, rates or league tables that will be out of date next year."` Hardcoding a specific late-December-2026 Treasury yield and 2026 private-credit equity-check market norm goes stale and contradicts the evergreen rule.
- **What it should say:**
  - `dcf.capm-05`: `"Today's. The valuation is as of today, and an investor could buy the bond today, so I'd look up the current ten-year Treasury yield on the day."`
  - `lbo.su-01`: `"When interest rates are high, many private lenders want the owners to put in at least half of the money, so a 40% to 45% equity share can look a little thin."`
- **How we know:** Checked directly against `docs/handbook.md` Rule 1.
- **Certainty:** Certain

---

## Follow-up Self-Containment Issues

Each follow-up below presupposes specific numbers or details that only appear in `Say`, `More`, or `Mistake`, never in `ask`. A student answering cold does not know what the follow-up refers to.

### 5. `lbo.debt-04`: Follow-up 2 assumes an unstated `$250m` debt balance

- **What it says now:** `ask` is `"What's a covenant, and what happens when a company breaks one?"` (no numbers). Follow-up 2 asks `"EBITDA is now $40m. What would the owners have to put in to get back to six times?"`
- **What is wrong:** The question is unsolvable without the `$250m` debt balance and the 6x covenant cap from `Say`.
- **What it should say:** `"Suppose the company owes $250m and the covenant cap is six times EBITDA. EBITDA falls to $40m. What would the owners have to put in to get back to six times?"`
- **How we know:** Checked `ask` against Follow-up 2 in the blind dump; neither `$250m` nor six times appears in `ask`.
- **Certainty:** Certain

### 6. `lbo.exit-02`: Follow-up 3 assumes unstated recap and debt numbers

- **What it says now:** `ask` is `"What's a dividend recap, and what does it do to the fund's return?"` (no numbers). Follow-up 3 asks `"After the recap, EBITDA falls and you can only sell for $400m. How do you look?"`
- **What is wrong:** Answering requires the `$200m` equity check, `$120m` recap dividend, and `$335m` ending debt balance from `Say` and `More`.
- **What it should say:** Either rephrase conceptually (`"After a dividend recap, EBITDA falls and the sale price barely covers the debt. How does the fund look compared to no recap?"`) or state the `$200m` equity, `$120m` dividend, and `$335m` debt in the follow-up.
- **How we know:** Checked `ask` against Follow-up 3 in the blind dump; no dollar figures appear in `ask`.
- **Certainty:** Certain

### 7. `lbo.debt-03`: Follow-up 3 refers to unstated `six times` and `$30m`

- **What it says now:** `ask` is `"How do you decide how much debt a company can take on?"` (no numbers). Follow-up 3 asks `"At six times, can it deduct all $30m of interest?"`
- **What is wrong:** `six times`, `$50m` EBITDA, and `$30m` interest (at a 10% rate) only appear in `Say` and `More`.
- **What it should say:** `"Suppose a company has $50m of EBITDA, borrows six times ($300m) at 10%, and owes $30m of interest. Can it deduct all $30m for US taxes?"`
- **How we know:** Checked `ask` against Follow-up 3 in the blind dump; no numbers appear in `ask`.
- **Certainty:** Certain

### 8. `lbo.value-06`: Follow-ups 1 and 2 refer to unstated `$120m` and `nine times`

- **What it says now:** `ask` is `"A fund buys a company, and then has it buy five small competitors. How does that make money?"` (no numbers). Follow-up 1 asks `"Where does the $120m come from?"` and Follow-up 2 asks `"And if the small ones cost nine times?"`
- **What is wrong:** `$120m` (five companies with `$4m` EBITDA at 6x) and the platform's 10x exit multiple only appear in `Say` and `More`.
- **What it should say:** `"How does the platform company pay for those five add-ons?"` and `"What if the platform is worth ten times EBITDA and the small competitors cost nine times?"`
- **How we know:** Checked `ask` against both follow-ups in the blind dump; no dollar values or multiples appear in `ask`.
- **Certainty:** Certain

### 9. `lbo.basics-01`: Follow-ups 1 and 2 refer to unstated `$300m` and `ten`

- **What it says now:** `ask` is `"Walk me through an LBO."` Follow-up 1 asks `"Where did the $300m of profit come from?"` and Follow-up 2 asks `"What if it sells for nine times instead of ten?"`
- **What is wrong:** `$300m` of profit and the `ten times` entry and exit multiple only appear in `Say` and `More`.
- **What it should say:** Ask conceptually about profit drivers (`"Where does the profit in an LBO come from?"`) and exiting one turn below entry (`"What happens to the return if it sells for one turn less than you paid?"`).
- **How we know:** Checked `ask` against both follow-ups in the blind dump; no numbers appear in `ask`.
- **Certainty:** Certain

### 10. `lbo.basics-03`: Follow-up 1 refers to unstated `$500m`

- **What it says now:** `ask` is `"Why does borrowing raise the return in an LBO?"` (no numbers). Follow-up 1 asks `"Then why not borrow all $500m?"`
- **What is wrong:** `$500m` only appears in `Say` and `More`.
- **What it should say:** `"Then why not borrow 100% of the purchase price?"`
- **How we know:** Checked `ask` against Follow-up 1 in the blind dump; `$500m` does not appear in `ask`.
- **Certainty:** Certain

### 11. `lbo.basics-07`: Follow-up 1 refers to unstated `$500m`

- **What it says now:** `ask` is `"Why does an LBO analysis usually give a lower value than a DCF?"` (no numbers). Follow-up 1 asks `"How would you use that $500m in front of a client?"`
- **What is wrong:** `$500m` only appears in `Say` (rounded from `$499m` in `More`).
- **What it should say:** `"How would you use the LBO valuation in front of a client?"`
- **How we know:** Checked `ask` against Follow-up 1 in the blind dump; `$500m` does not appear in `ask`.
- **Certainty:** Certain

### 12. `lbo.basics-10`: Follow-up 1 refers to unstated `8%`

- **What it says now:** `ask` is `"How does a private equity firm itself make money?"` (no numbers). Follow-up 1 asks `"What does the 8% do?"`
- **What is wrong:** `8%` (the hurdle rate) only appears in `Say` and `More`.
- **What it should say:** `"What does the hurdle rate (typically 8%) do?"`
- **How we know:** Checked `ask` against Follow-up 1 in the blind dump; `8%` does not appear in `ask`.
- **Certainty:** Certain

### 13. `lbo.debt-02`: Follow-up 1 refers to unstated `1%`

- **What it says now:** `ask` is `"What's the difference between a term loan A and a term loan B?"` (no numbers). Follow-up 1 asks `"If only 1% has to be paid, does the company sit on the rest of its cash?"`
- **What is wrong:** `1%` mandatory amortization only appears in `Say` and `More`.
- **What it should say:** `"On a term loan B where only 1% amortizes each year, does the company sit on the rest of its cash?"`
- **How we know:** Checked `ask` against Follow-up 1 in the blind dump; `1%` does not appear in `ask`.
- **Certainty:** Certain

### 14. `lbo.exit-03`: Follow-up 1 refers to unstated `"that money"`

- **What it says now:** `ask` is `"Why don't private equity funds take every good company public?"` Follow-up 1 asks `"What would the company do with that money?"`
- **What is wrong:** `"that money"` refers to primary share proceeds, which are only mentioned in `Mistake` (`"A lot of what is sold that day is often new shares, and that money goes to the company."`), not in `ask`.
- **What it should say:** `"If the IPO sells new shares that raise cash for the company, what does the company usually do with that money?"`
- **How we know:** Checked `ask` against Follow-up 1 in the blind dump; no mention of primary IPO proceeds appears in `ask`.
- **Certainty:** Certain

### 15. `lbo.su-01`: Follow-up 2 refers to unstated `43%`

- **What it says now:** `ask` is `"What's a sources and uses table?"` (no numbers). Follow-up 2 asks `"Why do lenders care about that 43%?"`
- **What is wrong:** `43%` (the equity share `$225m / $525m`) only appears in `More`.
- **What it should say:** `"Why do lenders care about the equity share (the sponsor's percentage of total sources)?"`
- **How we know:** Checked `ask` against Follow-up 2 in the blind dump; `43%` does not appear in `ask`.
- **Certainty:** Certain

### 16. `dcf.discount-03`: Follow-up 2 asks `"Why 5%?"` when `5%` is never in `ask`

- **What it says now:** `ask` is `"What's the mid-year convention?"` (no numbers). Follow-up 2 asks `"Why 5%? Would it be 5% for every company?"`
- **What is wrong:** `5%` (from a 10% discount rate in `Say` and `More`) only appears in the model answer.
- **What it should say:** `"Roughly how much does mid-year discounting raise the forecast years, and is that percentage the same for every company?"`
- **How we know:** Checked `ask` against Follow-up 2 in the blind dump; `5%` does not appear in `ask`.
- **Certainty:** Certain

### 17. `dcf.levered-03`: Follow-up 1 refers to unstated `$1bn`

- **What it says now:** `ask` is `"When would you actually use a levered DCF?"` (no numbers). Follow-up 1 asks `"How would you check that $1bn?"`
- **What is wrong:** `$1bn` (from the bank DCF example in `Say` and `More`) never appears in `ask`.
- **What it should say:** `"How would you sanity-check the equity value you get from a bank DCF?"`
- **How we know:** Checked `ask` against Follow-up 1 in the blind dump; `$1bn` does not appear in `ask`.
- **Certainty:** Certain

### 18. `dcf.tv-01`: Follow-up 2 asks `"Eight times which EBITDA?"` when `Eight` is never in `ask`

- **What it says now:** `ask` is `"What's a terminal value, and how do you get one?"` (no numbers). Follow-up 2 asks `"Eight times which EBITDA?"`
- **What is wrong:** `Eight times` only appears in `Say` and `More` as the illustrative exit multiple.
- **What it should say:** `"When you use an exit multiple, which year's EBITDA do you apply it to?"`
- **How we know:** Checked `ask` against Follow-up 2 in the blind dump; `eight` does not appear in `ask`.
- **Certainty:** Certain

### 19. `dcf.wacc-08`: Follow-up 1 refers to `"your five"` when no five peers appear in `ask`

- **What it says now:** `ask` is `"To get WACC, you need to know what the equity is worth. To know what the equity is worth, you need WACC. How do you get out of that?"` Follow-up 1 asks `"One of your five has 60% debt. Does it belong?"`
- **What is wrong:** `"your five"` refers to the five comparable companies invented in `Say`.
- **What it should say:** `"Suppose you use five comparable companies for target debt weights, and one of them has 60% debt. Does it belong?"`
- **How we know:** Checked `ask` against Follow-up 1 in the blind dump; no peer count appears in `ask`.
- **Certainty:** Certain

---

## Coverage Summary

- **Total reviewed:** 105 questions (all `dcf` and `lbo` topics, blind pass followed by full answer, explanation, choice, and follow-up check)
- **`dcf` (57 questions):**
  - `dcf.capm` (8 questions): 1 issue (`dcf.capm-05`: dated 2026 rate)
  - `dcf.discount` (7 questions): 1 issue (`dcf.discount-03`: follow-up self-containment)
  - `dcf.fcf` (11 questions): 0 issues
  - `dcf.levered` (5 questions): 1 issue (`dcf.levered-03`: follow-up self-containment)
  - `dcf.sens` (8 questions): 1 issue (`dcf.sens-02`: follow-up winner reversal)
  - `dcf.tv` (8 questions): 1 issue (`dcf.tv-01`: follow-up self-containment)
  - `dcf.wacc` (10 questions): 1 issue (`dcf.wacc-08`: follow-up self-containment)
- **`lbo` (48 questions):**
  - `lbo.basics` (10 questions): 5 issues (`lbo.basics-08`: unstated 60% debt in multiple-choice option; `lbo.basics-01`, `lbo.basics-03`, `lbo.basics-07`, `lbo.basics-10`: follow-up self-containment)
  - `lbo.debt` (6 questions): 3 issues (`lbo.debt-02`, `lbo.debt-03`, `lbo.debt-04`: follow-up self-containment)
  - `lbo.exit` (6 questions): 2 issues (`lbo.exit-02`, `lbo.exit-03`: follow-up self-containment)
  - `lbo.paper` (6 questions): 0 issues
  - `lbo.returns` (7 questions): 0 issues
  - `lbo.su` (6 questions): 2 questions with 3 findings (`lbo.su-05`: seller note PIK tax-shield inconsistency; `lbo.su-01`: dated 2026 market quote and follow-up self-containment)
  - `lbo.value` (7 questions): 1 issue (`lbo.value-06`: follow-up self-containment)
- **Totals:**
  - Math / winner reversal: 1 (`dcf.sens-02`, Certain)
  - Multiple-choice unstated leverage: 1 (`lbo.basics-08`, Certain)
  - Tax-shield modeling inconsistency: 1 (`lbo.su-05`, Likely)
  - Dated 2026 handbook Rule 1 violations: 2 (`dcf.capm-05`, `lbo.su-01`, Certain)
  - Follow-up self-containment issues: 15 (all Certain)
  - Unique questions with issues: 19 (6 in `dcf`, 13 in `lbo`)

## What came of it (Claude, December 31)

All nineteen are in.

1. **`dcf.sens-02`**: the follow-up asks about growth in the terminal value only, and the answer adds what happens when the forecast years grow a point faster as well: 18% against 17%, about even. Both are worked out in `test/content/numbers/dcf.test.ts`.
2. **`lbo.basics-08`**: the option says that the fund's part falls by much more than 20%, and the reason beside it gives the case with 60% debt.
3. **`lbo.su-05`**: the interest on the seller's note is deducted each year, like every other interest in our sums: $495m, 2.5 times, 20%. The test works it out year by year, with the tax saved going to the bank loan.
4. **Dated figures**: `dcf.capm-05` no longer quotes a yield, and says to look it up on the day. `lbo.su-01` gives the average share of equity in US buyouts over the ten years to 2021 (about 41%) and says that it passed half in 2023 for the first time. That is history and stays true. Source: Axios, October 24, 2023, with data of PitchBook LCD, https://www.axios.com/2023/10/24/high-interest-rates-private-equity-lbos. Every other recent year in the questions belongs to a law or to a dated event.
5. to 19. **Follow-ups**: each of them makes sense by itself now. Where the point was a sum, the numbers moved into the follow-up (`lbo.debt-03`, `lbo.debt-04`, `lbo.exit-02`, `lbo.basics-01`). Where it was an idea, it is asked in words (`lbo.basics-03`, `lbo.basics-07`, `dcf.discount-03`, `dcf.tv-01`).

Reading the rest of `dcf` and `lbo` for the same thing changed the follow-ups of `dcf.capm-01`, `dcf.capm-07`, `dcf.discount-04`, `dcf.fcf-05`, `lbo.basics-02`, `lbo.returns-07`, `lbo.su-04` and `lbo.value-01` too.
