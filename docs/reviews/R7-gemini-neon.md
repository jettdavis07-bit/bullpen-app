# R7 Independent Blind Review (Gemini Neon): Fit, Desk, and Math Questions

Scope: all 128 interview questions in `fit` (58), `desk` (31), and `math` (39), read blind first via `node scripts/ask.mjs fit --blind`, `node scripts/ask.mjs desk --blind`, and `node scripts/ask.mjs math --blind`, then compared against `--answers`, worked tables, rubrics, multiple-choice options, and follow-ups.

## Findings

### 1. `fit.deals-02` (Ask, MC option 1, rubric, Follow-up 1): Question depends on hidden deal figures from `fit.deals-01` (Certain)
- **What it says now:** `ask` is: "So they paid 12 times EBITDA, and companies like it trade at 10. Did they overpay?" No dollar EBITDA, deal price, or synergy estimate is given in `ask`. Yet:
  - The correct multiple-choice option says: "Not if at least $8m a year of the savings is real, because that covers the extra $80m"
  - `Has to touch` requires: `must Works out what was paid over the value of the business alone: $80m` and `must Compares it with what the savings are worth, and says at least $8m a year is needed`
  - Follow-up 1 answers: "With all $12 million of savings it's worth $520 million to them, or 13 times... Alder"
- **What is wrong:** `$480m` price, `$40m` EBITDA, `$12m` synergies, and the buyer name Alder exist only in the sample story of `fit.deals-01`. Opened on its own or in multiple-choice mode, `fit.deals-02` gives the student no way to derive `$8m` or `$80m`.
- **What is right:** Either put the deal figures into `ask` (for example: "They paid $480m, or 12 times $40m of EBITDA, when similar companies trade at 10 times, and expect $12m a year in savings. Did they overpay?"), or rewrite the correct MC option and rubric in multiple/percentage terms ("Not if annual savings are at least 20% of EBITDA, which covers the extra 2 times multiple").

### 2. `fit.deals-05` (Follow-up 2): Follow-up answer cites `$12 million` of savings never introduced in `fit.deals-05` (Certain)
- **What it says now:** `ask` is: "The buyer was worth $2 billion, and its stock fell 6% the day it announced. What does that tell you?" `Say` mentions an `$80 million` premium, but never mentions `$12 million` of annual savings. Follow-up 2 ("When would the buyer's stock go up on a deal like this?") answers: "When people think the savings are worth more than the extra it's paying. If they believed all $12 million a year, that's worth about $120 million, against $80 million. They clearly didn't."
- **What is wrong:** "all $12 million a year" assumes context from `fit.deals-01` and `fit.deals-02` that does not appear anywhere in `fit.deals-05`.
- **What is right:** Introduce the figure hypothetically inside the answer (for example: "Say the buyer promised $12 million a year of savings; at 10 times that is worth $120 million against an $80 million premium") or keep Follow-up 2 general.

### 3. `math.est-04` (Follow-up 1): Follow-up references unstated `$225,000` from `Say`/`More` (Certain)
- **What it says now:** `ask` is: "What do you think a dentist makes?" Follow-up 1 asks: "So if I bought the practice, I'd be buying $225,000 a year?"
- **What is wrong:** `$225,000` comes only from the worked assumptions in `Say` and `More`, which are hidden during blind practice. A student who estimated a different figure has no `$225,000` in the prompt.
- **What is right:** Phrase Follow-up 1 as "Say the owner keeps $225,000 a year. If I bought the practice, would I be buying $225,000 of profit?"

### 4. `fit` (15 questions): Follow-ups drill directly into the sample student's story from `Say` (Check)
- **What it says now:** Because `fit` answers are framed as "One student's version," 15 `fit` questions have follow-up prompts that reference specific made-up details from `Say` rather than `ask`:
  - `fit.ask-04` (FU2: "Which of the 14...")
  - `fit.behav-01` (FU2: "on day four")
  - `fit.behav-02` (FU1: "the two who didn't sign")
  - `fit.behav-08` (FU2: "the rainy night")
  - `fit.behav-09` (FU1: "Isn't stock pay already an expense?")
  - `fit.curve-05` (FU1: "How did you get to $17,000?")
  - `fit.deals-01` (FU1: "2 times to 3.4"; FU2: "Juniper")
  - `fit.markets-01` (FU1: "12 times... why did you use 11?")
  - `fit.markets-05` (FU1: "Is 3.6 a lot?")
  - `fit.markets-06` (FU1: "New gyms take time to fill up...")
  - `fit.story-01` (FU1: "How did your trade-in sheet work?")
  - `fit.story-04` (FU2: "the penalty")
  - `fit.story-07` (FU1: "72% of sales")
  - `fit.story-09` (FU2: "the same filter")
  - `fit.why-05` (FU1: "one of those ten words")
- **What is wrong / design check:** In blind mode (or when a student answers with their own personal story), these follow-ups read oddly because they assume the student gave the app's fictional story. This appears deliberate as a demonstration of how an interviewer probes the sample version, unlike Findings 1 and 2 where numbers leak across separate questions.
- **What is right:** Decide whether to keep `fit` follow-ups tied to the sample persona and label that section "Follow-ups to this version" in the UI, or make them generic.

## Coverage Summary
- **Checked (128 of 128):** All 58 `fit`, 31 `desk`, and 39 `math` questions read blind first, then verified against full answers, rubrics, multiple-choice options, and follow-ups.
- **Math and regulatory checks verified:**
  - All worked calculations across `math` (`cagr-01` to `07`, `est-01` to `08`, `mult-01` to `08`, `pct-01` to `08`, `teasers-01` to `08`), `desk` (`excel-05`, `format-02`, `format-05`), and `fit` (`curve-05`, `deals-01` to `05`, `markets-01` to `07`, `story-07`) verified in Node. Note on `desk.format-02`: the unrounded difference `$245.67m - $243.33m = $2.34m` rounds to `$2.3m`, while subtracting the rounded table cells `$245.7m - $243.3m` gives `$2.4m`; standard rounding behavior, not an error.
  - Regulatory reference verified: `desk.docs-04` accurately notes the SEC's May 5, 2026 proposed optional semiannual reporting framework (Form 10-S) and includes a reminder to check whether the rule has changed.
