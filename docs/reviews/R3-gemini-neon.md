# R3 Review: Enterprise Value and Valuation Questions (Gemini Neon)

Independent blind review of all 85 interview questions in `ev` (39 questions across 5 topics) and `val` (46 questions across 6 topics). Every question was answered from the prompt alone before reading the model answers, explanations, multiple-choice options, and follow-ups.

All finance logic, worked-example arithmetic, and multiple-choice options across the 85 questions checked out with no errors. The 9 issues below are all the same structural problem: a follow-up question presupposes a specific number that only appears in the model answer (`Say` or `More`) and never in `ask`. A student answering cold, or using their own illustrative numbers, is asked about a figure they were never given.

---

### 1. `val.sectors-05`: Follow-up 1 asks about `$500m` that is never in `ask`

- **What it says now:** `ask` is `"Two restaurant chains are alike, except that one owns its buildings and the other rents. How do you compare them?"` (no numbers). Follow-up 1 asks `"Where does the $500m come from?"`
- **What is wrong:** `$500m` only appears in `Say` and `More` as the illustrative value of the renter's leased buildings. If a student answers without seeing the model answer, `"the $500m"` has no referent.
- **What it should say:** `"How do you estimate the value of the rented buildings (or lease liability) to add to enterprise value?"`
- **How we know:** Checked `ask` against Follow-up 1 in the blind dump; `$500m` does not appear in `ask`.
- **Certainty:** Certain

### 2. `ev.other-02`: Follow-up 1 asks about `$150m` that is never in `ask`

- **What it says now:** `ask` is `"Why do you take equity investments off when you work out enterprise value?"` (no numbers). Follow-up 1 asks `"The balance sheet has the stake at $60m. Do you take off $60m or $150m?"`
- **What is wrong:** `$60m` is introduced in the follow-up, but `$150m` (the market value of the stake) only appears in `Say` and `More`. A student answering cold does not know what `$150m` represents.
- **What it should say:** `"The balance sheet has the stake at $60m, and its market value today is $150m. Do you take off $60m or $150m?"`
- **How we know:** Checked `ask` against Follow-up 1 in the blind dump; `$150m` is never introduced in `ask` or in the follow-up itself.
- **Certainty:** Certain

### 3. `ev.pairs-02`: Follow-up 2 asks about `10.5 times` that is never in `ask`

- **What it says now:** `ask` is `"Both companies make $100m of EBITDA, and one spends much more on new equipment. Would you use EV/EBITDA or EV/EBIT?"` Follow-up 2 asks `"So is the one at 10.5 times the better buy?"`
- **What is wrong:** `10.5 times` only appears in `Say` and `More` (from the model answer's invented `$800m` EV and `$76m` EBIT example). A student answering from `ask` alone was never given any multiples.
- **What it should say:** `"So is the one with the lower EV/EBIT multiple automatically the better buy?"`
- **How we know:** Checked `ask` against Follow-up 2 in the blind dump; `10.5` does not appear in `ask`.
- **Certainty:** Certain

### 4. `val.precedents-06`: Follow-up 1 refers to `"the $120m"` that is never in `ask`

- **What it says now:** `ask` is `"Two similar companies sold in the same year, one for 7 times EBITDA and one for 12. How can that be?"` Follow-up 1 asks `"Suppose $30m of the $120m was an earnout. What multiple do you show?"`
- **What is wrong:** `"the $120m"` (and the `$10m` EBITDA underneath it) only appear in `Say` and `More`. A student answering cold was only given the multiples `7` and `12`.
- **What it should say:** `"Suppose the 12x deal was $120m on $10m of EBITDA, and $30m of the $120m was an earnout. What multiple do you show?"`
- **How we know:** Checked `ask` against Follow-up 1 in the blind dump; `$120m` does not appear in `ask`.
- **Certainty:** Certain

### 5. `val.precedents-05`: Follow-up 1 asks `"is it a 12 or an 8?"` when `8` is never in `ask`

- **What it says now:** `ask` is `"Your client wants to pay $600m for a company with $50m of EBITDA. Similar companies sold for 9 to 10 times. Can you defend that price?"` Follow-up 1 asks `"When this deal goes in someone's table of past deals, is it a 12 or an 8?"`
- **What is wrong:** `12` follows from `$600m / $50m` in `ask`, but `8` only comes from the `$25m` of synergies invented in `Say` and `More` (`$600m / $75m`). A student who used a different synergy number (or spoke conceptually) will not know where `8` came from.
- **What it should say:** `"When this deal goes in someone's table of past deals, do they show 12 times or the lower multiple after synergies?"`
- **How we know:** Checked `ask` against Follow-up 1 in the blind dump; neither `8` nor `$25m` of synergies is in `ask`.
- **Certainty:** Certain

### 6. `val.sectors-02`: Follow-up 1 refers to `"the $100m building"` and `6%` that are never in `ask`

- **What it says now:** `ask` is `"How would you value an apartment building? And a listed company that owns a hundred of them?"` (no numbers). Follow-up 1 asks `"Cap rates go from 6% to 7%. What happens to the $100m building?"`
- **What is wrong:** `"the $100m building"` (and its `$6m` NOI at a `6%` cap rate) only appear in `Say` and `More`.
- **What it should say:** `"Suppose a building makes $6m of NOI and is worth $100m at a 6% cap rate. Cap rates go to 7%. What happens to its value?"`
- **How we know:** Checked `ask` against Follow-up 1 in the blind dump; `$100m` and `6%` are not in `ask`.
- **Certainty:** Certain

### 7. `val.methods-08`: Follow-up 1 refers to `$1.2bn` being `"less than the parts"` without a sum-of-the-parts figure in `ask`

- **What it says now:** `ask` is `"A company has two very different businesses in it. How do you value it?"` (no numbers). Follow-up 1 asks `"Investors value the whole company at $1.2bn. Why less than the parts?"`
- **What is wrong:** `$1.2bn` is only `"less than the parts"` relative to the `$1.4bn` sum-of-the-parts total invented in `Say` and `More`.
- **What it should say:** `"Suppose your sum of the parts comes to $1.4bn, but investors value the whole company at $1.2bn. Why might it trade for less than the parts?"`
- **How we know:** Checked `ask` against Follow-up 1 in the blind dump; no dollar values appear in `ask`.
- **Certainty:** Certain

### 8. `val.multiples-02`: Follow-up 1 refers to growth slowing `"from 4% to 3%"` when `4%` is never in `ask`

- **What it says now:** `ask` is `"Two companies in the same industry. One trades at 15 times EBITDA and the other at 8. Why might that be?"` Follow-up 1 asks `"Growth at the first one slows from 4% to 3%. What happens to its multiple?"`
- **What is wrong:** `4%` long-run growth (along with `$60m` cash flow and an `8%` required return) only appears in `Say` and `More`. Without those assumptions, a student cannot compute the exact move from 15x to 12x, and `"from 4%"` reads like a reference to an unstated prompt detail.
- **What it should say:** `"If long-run growth at the 15x company slows by one percentage point (say from 4% to 3% with an 8% required return), what happens to its multiple?"`
- **How we know:** Checked `ask` against Follow-up 1 in the blind dump; `4%` does not appear in `ask`.
- **Certainty:** Certain

### 9. `val.multiples-06`: Follow-up 2 asks `"Why is 5 times a warning?"` when `5 times` is never in `ask`

- **What it says now:** `ask` is `"A steel company trades at 20 times EBITDA. A good software company trades at 15. Is steel the better business?"` Follow-up 2 asks `"Why is 5 times a warning?"`
- **What is wrong:** `5 times` only appears in `Say` and `More` as the peak-of-cycle multiple (`$1bn / $200m`), never in `ask`.
- **What it should say:** `"Why can a very low multiple, like 5 times EBITDA, be a warning on a cyclical company?"`
- **How we know:** Checked `ask` against Follow-up 2 in the blind dump; `5 times` does not appear in `ask`.
- **Certainty:** Certain

---

## Coverage Summary

- **Total reviewed:** 85 questions (all `ev` and `val` topics, blind pass followed by full answer/explanation/choice/follow-up check)
- **`ev` (39 questions):**
  - `ev.bridge` (8 questions): 0 issues
  - `ev.diluted` (6 questions): 0 issues
  - `ev.moves` (11 questions): 0 issues
  - `ev.other` (6 questions): 1 issue (`ev.other-02`)
  - `ev.pairs` (8 questions): 1 issue (`ev.pairs-02`)
- **`val` (46 questions):**
  - `val.comps` (10 questions): 0 issues
  - `val.ltm` (6 questions): 0 issues
  - `val.methods` (10 questions): 1 issue (`val.methods-08`)
  - `val.multiples` (8 questions): 2 issues (`val.multiples-02`, `val.multiples-06`)
  - `val.precedents` (7 questions): 2 issues (`val.precedents-05`, `val.precedents-06`)
  - `val.sectors` (5 questions): 2 issues (`val.sectors-02`, `val.sectors-05`)
- **Finance / arithmetic / multiple-choice errors found:** 0
- **Follow-up self-containment issues found:** 9 (all Certain)

## What came of it (Claude, December 31)

All nine are in, and each follow-up now brings along the numbers it talks about. `val.sectors-05` asks what the buildings are worth if you treat the chain that rents as if it owned them. `ev.other-02` gives both values of the stake. `val.precedents-05` and `-06`, `val.sectors-02`, `val.methods-08`, `val.multiples-02` and `-06` set up a small case inside the follow-up, so there is still a number to work out. In `ev.pairs-02` the one asked about is the follow-up on the P/E of 10.5 against 13.3.

Reading the rest of `ev` and `val` for the same thing changed the follow-ups of `ev.other-01`, `val.comps-08`, `val.methods-01`, `val.methods-07`, `val.multiples-03` and `val.multiples-04` too.
