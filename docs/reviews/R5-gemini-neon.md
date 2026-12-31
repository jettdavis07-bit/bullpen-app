# R5 Review: Mergers and Markets Questions (Gemini Neon)

Independent blind review of all 85 interview questions in `ma` (51 questions across 7 topics) and `mkts` (34 questions across 6 topics). Every question was answered from the prompt alone before reading the model answers, explanations, multiple-choice options, and follow-ups.

All finance logic, worked-example arithmetic (verified in code), and regulatory references (including the April 2026 SEC exemptive order on 10-business-day friendly all-cash equity tender offers in `ma.public-03`) checked out with zero errors. This review found 9 self-containment issues (all Certain): 1 multiple-choice distractor referencing a dollar figure only invented in `Say` and `More`, and 8 follow-up prompts presupposing numbers, facts, or entities only introduced in `Say` and `More` rather than `ask`.

---

## Multiple-Choice Self-Containment Issue

### 1. `ma.rules-06`: Multiple-choice distractor refers to `$1bn` that never appears in `ask`

- **What it says now:** `ask` is `"A company at 30 times earnings buys one at 10 times, in stock, and its earnings per share jump 50%. How much value did it create?"` (no dollar figures). Option 3 reads `"$1bn, the value of the target"`.
- **What is wrong:** `$1bn` only appears in `Say` and `More` (where the worked example gives each company `$100m` of net income, making the target worth `$1bn`). A student taking the quiz sees only `ask` and the four choices, so `$1bn` comes out of nowhere and telegraphs that Option 3 is a broken distractor.
- **What it should say:** `"The full value of the target, because the buyer now owns it"` (with `why`: `"The buyer paid for the target in new shares of equal value, so its shareholders are no better off."`).
- **How we know:** Checked `ask` and options in the blind dump; `$1bn` does not appear in `ask`.
- **Certainty:** Certain

---

## Follow-up Self-Containment Issues

Each follow-up below presupposes specific numbers, facts, or entities that only appear in `Say` and `More`, never in `ask`. A student answering cold does not know what the follow-up refers to.

### 2. `mkts.macro-05`: Follow-up 3 says `"You said $183m"` when `$183m` never appears in `ask`

- **What it says now:** `ask` is `"Is inflation good or bad for a company's value?"` (no numbers). Follow-up 3 asks `"You said $183m. What if it can go on raising its prices every year?"`
- **What is wrong:** `$183m` only appears in `Say` (`"$22m a year at 12% is worth $183m"`). A student answering cold never said `$183m`.
- **What it should say:** `"If a company can keep raising its prices along with inflation every year, does higher inflation still lower its value?"`
- **How we know:** Checked `ask` against Follow-up 3 in the blind dump; `$183m` does not appear in `ask`.
- **Certainty:** Certain

### 3. `mkts.credit-03`: Follow-up 1 asks about `"The rigs"` when `ask` never mentions drilling rigs

- **What it says now:** `ask` is `"One company owes 3 times its EBITDA. Another owes 5 times. Which is the safer loan?"` Follow-up 1 asks `"The rigs are under contract for two years. Does that change your mind?"`
- **What is wrong:** Drilling rigs only appear in `Say` and `More` as the model answer's invented example of a cyclical business. A student answering cold has no idea what `"The rigs"` refers to.
- **What it should say:** `"Suppose the 3x company rents out drilling rigs, and the rigs are under contract for two years. Does that change your mind?"`
- **How we know:** Checked `ask` against Follow-up 1 in the blind dump; neither rigs nor contracts appear in `ask`.
- **Certainty:** Certain

### 4. `mkts.credit-06`: Follow-up 2 asks `"You are hired in January"` without stating the March maturity date from `Say`

- **What it says now:** `ask` is `"A company owes only 2 times its EBITDA and still runs out of money. How can that happen?"` (no dates). Follow-up 2 asks `"You are hired in January. What do you do?"`
- **What is wrong:** `"in January"` only carries urgency because `Say` and `More` invent a `$200m` loan due in March (two months away). Without `Say`, being hired in January has no meaning.
- **What it should say:** `"Suppose a $200m loan comes due in March and you are hired in January. What do you do?"`
- **How we know:** Checked `ask` against Follow-up 2 in the blind dump; no maturity date or calendar month appears in `ask`.
- **Certainty:** Certain

### 5. `mkts.rx-02`: Follow-ups 1 and 2 assume unstated `$300m` valuation and `$200m` senior loan from `Say`

- **What it says now:** `ask` is `"When a company goes through bankruptcy, which creditors end up owning it? And why would a fund want to be one of them?"` (no numbers or debt tranches). Follow-up 1 asks `"Who decides that it is worth $300m?"` and Follow-up 2 asks `"At what value would the loan get the shares?"`
- **What is wrong:** Both `$300m` and `"the loan"` (`$200m` senior loan ahead of `$250m` bonds) only appear in `Say` and `More`.
- **What it should say:** Follow-up 1: `"Who decides what the bankrupt company is worth?"` Follow-up 2: `"Suppose the company owes $200m on a senior loan and $250m on bonds. At what company value would the loan lenders end up owning the shares?"`
- **How we know:** Checked `ask` against both follow-ups in the blind dump; neither `$300m` nor a loan tranche appears in `ask`.
- **Certainty:** Certain

### 6. `mkts.equity-04`: Follow-up 2 asks `"if the stock goes to $40"` without an IPO price in `ask`

- **What it says now:** `ask` is `"What's a greenshoe, and how does it hold the price up after an IPO?"` (no numbers). Follow-up 2 asks `"Do the banks lose if the stock goes to $40?"`
- **What is wrong:** `$40` only represents a sharp rally relative to the `$20` IPO price invented in `Say` and `More`. Without an IPO price in `ask`, a student does not know whether `$40` is above or below the offer price.
- **What it should say:** `"If the IPO priced at $20 and the stock jumps to $40, do the banks lose money on the extra shares they sold?"`
- **How we know:** Checked `ask` against Follow-up 2 in the blind dump; no IPO price appears in `ask`.
- **Certainty:** Certain

### 7. `ma.ppa-01`: Follow-up 2 refers to `"the customer list"` that never appears in `ask`

- **What it says now:** `ask` is `"A buyer pays $500m in cash for all the shares of a company with $200m of book equity. Where does the other $300m go?"` Follow-up 2 asks `"Who decides what the customer list is worth?"`
- **What is wrong:** `"the customer list"` only appears in `Say` and `More` (`"$100m"` customer list). A student answering conceptually about identifiable intangibles never mentioned a customer list.
- **What it should say:** `"Who decides what identifiable intangibles, such as a customer list or brand, are worth?"`
- **How we know:** Checked `ask` against Follow-up 2 in the blind dump; no customer list appears in `ask`.
- **Certainty:** Certain

### 8. `ma.process-09`: Follow-up 2 refers to `"the letter"` and post-termination fees that never appear in `ask`

- **What it says now:** `ask` is `"How does a small bank get paid for selling a company?"` Follow-up 2 asks `"Why is the fee still owed after the letter ends?"`
- **What is wrong:** Both `"the letter"` (engagement letter) and the fact that the fee remains owed after it ends (the tail period) only appear in `Say` and `More`.
- **What it should say:** `"Why do engagement letters include a tail period where the fee is still owed after the contract ends?"`
- **How we know:** Checked `ask` against Follow-up 2 in the blind dump; neither the engagement letter nor a tail period appears in `ask`.
- **Certainty:** Certain

### 9. `ma.accretion-08`: Follow-up 2 refers to `"the savings"` that never appear in `ask`

- **What it says now:** `ask` is `"Forget earnings per share. How else would you judge whether the buyer is paying the right price?"` Follow-up 2 asks `"What about the cost of getting the savings?"`
- **What is wrong:** `"the savings"` refers to the `$40m` of cost savings introduced only in `Say` and `More`, never in `ask`.
- **What it should say:** `"If the return depends on cost synergies, how do you treat the one-time cost of achieving them?"`
- **How we know:** Checked `ask` against Follow-up 2 in the blind dump; no mention of savings or synergies appears in `ask`.
- **Certainty:** Certain

---

## Coverage Summary

- **Total reviewed:** 85 questions (all `ma` and `mkts` topics, blind pass followed by full answer, explanation, choice, and follow-up check)
- **`ma` (51 questions):**
  - `ma.accretion` (10 questions): 1 issue (`ma.accretion-08`)
  - `ma.ppa` (6 questions): 1 issue (`ma.ppa-01`)
  - `ma.process` (9 questions): 1 issue (`ma.process-09`)
  - `ma.public` (5 questions): 0 issues
  - `ma.rules` (7 questions): 1 issue (`ma.rules-06`)
  - `ma.structure` (6 questions): 0 issues
  - `ma.synergy` (8 questions): 0 issues
- **`mkts` (34 questions):**
  - `mkts.bonds` (6 questions): 0 issues
  - `mkts.credit` (6 questions): 2 issues (`mkts.credit-03`, `mkts.credit-06`)
  - `mkts.debt` (5 questions): 0 issues
  - `mkts.equity` (6 questions): 1 issue (`mkts.equity-04`)
  - `mkts.macro` (6 questions): 1 issue (`mkts.macro-05`)
  - `mkts.rx` (5 questions): 1 issue (`mkts.rx-02`)
- **Totals:**
  - Finance, arithmetic, or regulatory errors: 0
  - Multiple-choice self-containment issues: 1 (`ma.rules-06`, Certain)
  - Follow-up self-containment issues: 8 (all Certain)
  - Unique questions with issues: 9 (4 in `ma`, 5 in `mkts`)

## What came of it (Claude, December 31)

All nine are in. The option of `ma.rules-06` has no figure any more. `mkts.credit-03`, `mkts.credit-06`, `mkts.rx-02`, `mkts.equity-04`, `ma.ppa-01`, `ma.process-09` and `ma.accretion-08` say in the follow-up itself what they are about, and `mkts.macro-05` asks about raising prices every year without "You said $183m".

Reading the rest of `ma` and `mkts` for the same thing changed the follow-ups of `ma.accretion-09`, `ma.public-03`, `ma.rules-07`, `ma.structure-01`, `ma.structure-04`, `mkts.bonds-03`, `mkts.debt-02` and `mkts.rx-04` too. The questions about first emails and first calls (`desk.email-01` to `-05`) no longer come up in a practice interview, because "Hi, thanks for calling" makes no sense there.
