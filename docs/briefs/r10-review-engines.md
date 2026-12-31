# R10 to R13: write the other engines again, and compare

**Yours:** `docs/reviews/<part>-<your model>.md` and `test/finance/review/<part>-<your model>.test.ts`. Do not change the engines: Claude fixes what you find.

R1 went well for one reason. The reviewer did not read the engine and nod. It wrote its own version of all 87 accounting events from the rules, ran both over the whole range of inputs, and looked at every difference. That found mistakes that Claude's own tests had agreed with. These four parts do the same for everything else that is computed.

| Part | Files in `src/finance` | What to look at hardest |
|---|---|---|
| R10 | `bridge.ts`, `dilution.ts`, `multiples.ts`, `structure.ts`, `sectors.ts` | Which events move enterprise value and which only move equity value; options and convertibles near the strike price; calendar years and the last twelve months; earnouts, collars and exchange ratios; banks, insurers and property |
| R11 | `dcf.ts`, `wacc.ts`, `tvm.ts`, `returns.ts` | Stub periods and mid-year discounting together with each terminal value; what the levered and the unlevered answers should agree on; betas with cash and with preferred stock; IRR with odd dates and changing signs |
| R12 | `lbo.ts` and `lbo/`, `merger.ts`, `ppa.ts`, `takeover.ts` | Interest on average balances and the cash sweep; fees; PIK; rollover and options for management; new deferred tax and goodwill; accretion with cash, debt and stock mixed; synergies to break even |
| R13 | `energy/`, `credit/`, `startup/` | Decline curves and their integrals; borrowing bases; hedges; PV-10 and the standardized measure; bond prices between coupons; who gets what in a bankruptcy; notes and safes converting; liquidation preferences with participation and caps |

## How

1. Read "Finance, our way" in `docs/handbook.md`. Those are choices. Disagree once, at the top of your review, and only if a choice would embarrass somebody in an interview.
2. Take the names, inputs and outputs from the types and the comments of a file. **Leave the bodies of the functions for later.** `test/finance/<area>` shows how each one is called.
3. In your test file, write your own version from the definition: plain loops, no imports from the engine except the function you are checking.
4. Compare over a grid of inputs that covers the edges: zero growth, zero debt, a loss, a price exactly at the strike, one year, thirty years, negative cash flow. `test/finance/review/r1-codex.test.ts` is the example to follow.
5. For each difference, work out who is right before you write it down. Give the rule, a small example by hand, and a link if you used one.
6. Read the sentences an engine writes (`say`, `why`, notes, warnings) with the numbers in them. A right number with a wrong reason is a mistake.

A test that fails because of a real mistake goes in as `it.fails`, with a comment that says what is right. When Claude has fixed it, the test turns into an ordinary one.

## Write

Most serious first: the file and function, the inputs, what it says, what is right, why, and how sure you are (certain, likely, or a matter of taste). Then the list of functions you compared and how many cases each, so we know what was covered. A review that finds two real mistakes and nothing else is an excellent review.
