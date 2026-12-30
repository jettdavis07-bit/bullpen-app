# F3: buyouts and mergers

**Yours:** `src/finance/lbo.ts`, `src/finance/lbo/*.ts` (if you split it), `src/finance/merger.ts`, `src/finance/ppa.ts`, `src/finance/returns.ts`, `src/finance/structure.ts`, `test/finance/deals/*`. Report: `docs/reports/f3.md`.
**Shapes:** `src/finance/types.ts` (fixed). You may import `src/finance/tvm.ts` for `irr`, written by someone else at the same time; until it exists, keep a private helper and swap it in at the end if the file is there.

## What to build

**returns.ts.** MOIC, IRR from dated or yearly flows, the shortcuts bankers carry in their heads (2x in 5 years is about 15%; 3x is about 25%; 2x in 3 is about 26%; and the rule behind them), a table of IRR by multiple and years, and how good a mental estimate is.

**lbo.ts.** A real buyout model, for teaching, drills, a lab and the deal simulator.
- Entry: LTM EBITDA × multiple (or a price per share and premium for a public target), minimum cash, transaction and financing fees. Sources and uses that always match, with sponsor equity as the plug; management rollover; seller note.
- Debt: any number of tranches (revolver, term loan A and B, senior notes, subordinated, mezzanine with PIK), each with amount in turns of EBITDA or dollars, rate (fixed or base plus spread with a floor), required amortization, whether it is swept, call price, OID.
- Projection: revenue growth, margins, capex, working capital, D&A, new intangibles amortized, financing fees amortized, tax with an interest limit switch (163(j), 30% of EBIT; explain in a sentence), management fee. Interest on opening or average balances; the average case is circular and is solved by iteration to a tolerance.
- Cash sweep in order of priority, revolver drawn when cash is short, minimum cash held. Credit statistics each year: total and senior leverage, interest coverage, fixed charge coverage, share of debt repaid. Covenants with headroom and a flag in the year one is broken.
- Exit in any year at a multiple, with exit fees; equity split between sponsor, management (rollover, options with a strike or a ratchet) and any warrants. IRR and MOIC for each holder and each exit year.
- `valueBridge`: how much of the gain came from EBITDA growth (split into revenue and margin), multiple change, debt paid down, and fees; adds up exactly.
- `solveEntry(targetIrr)`: the most a sponsor can pay; `solveLeverage`; sensitivity tables; dividend recap in a year of your choice; add-on acquisitions at a lower multiple.
- `paperLbo(input)`: the five-minute pencil version, with each step written out in rounded numbers, the way someone does it at a table, and how far it is from the full model.
- Plain-word warnings: "Interest is covered only 1.3 times in year 1."

**merger.ts.** Accretion and dilution between two companies.
- Inputs: each side's net income, shares, price, tax rate, cash, debt; offer price or premium; mix of cash on hand, new debt and stock; interest rates on each; fees; synergies with a phase-in; write-ups.
- Output with every step: purchase price, shares issued, exchange ratio, funding costs after tax, amortization of write-ups, pro forma net income and shares, EPS, accretion in dollars and percent, cash EPS, ownership split, contribution analysis, pro forma leverage.
- The quick rules, each as a function with its proof in words: an all-stock deal is accretive when the buyer's P/E is above the price paid as a P/E; compare the seller's earnings yield at the price paid with the after-tax cost of each source of money; the blended test. Show when the rules fail.
- Solvers: synergies needed to break even, highest premium that is not dilutive, best mix under a leverage limit. Sensitivity tables.

**ppa.ts.** Purchase accounting: equity purchase price, book value, removing old goodwill, write-ups of PP&E and intangibles, deferred tax liability (stock deal) or none (asset deal, 338(h)(10)), target debt refinanced or carried over, goodwill, opening balance sheet adjustments that tie, yearly amortization and how the deferred tax liability unwinds.

**structure.ts.** Earnouts (value with probabilities), fixed and floating exchange ratios with collars and what each side is worth as the price moves, asset against stock deal: tax to the seller, step-up value to the buyer, and the price at which both are happy; working capital peg adjustments; break-up fee math.

## Must hold (tests)

- Sources equal uses to the cent. Debt never goes below zero. Cash never falls below the minimum unless the revolver is full, in which case the model says so.
- The value bridge adds up to the gain. Every holder's proceeds add up to the exit equity.
- Interest on average balances converges and matches an independent check.
- `solveEntry` put back into the model gives the target IRR.
- The quick rules agree with the full merger model whenever their assumptions hold (test over hundreds of random cases).
- Purchase accounting ties: opening balance sheet balances with goodwill as the plug, and goodwill equals the formula.
- Hand-worked cases, at least 40: buy at 10x $100m with 60% debt, no paydown, flat, exit 10x; and so on.
