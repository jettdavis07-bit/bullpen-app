# F1: the accounting engine

**Yours:** `src/finance/accounts.ts`, `src/finance/statements.ts`, `src/finance/events.ts`, `src/finance/events/*.ts`, `src/finance/walk.ts`, `test/finance/statements/*`. Report: `docs/reports/f1.md`.
**Shapes:** `src/finance/types.ts` (fixed; do not change it).

This engine answers the most asked question in banking interviews: "X happens. Walk me through the three statements." Everything else that teaches accounting (drills, lessons, a play-with-it lab, tutoring) is built on it, so it has to be exactly right and able to explain itself.

## How it works

Double entry underneath, statements on top.

- `accounts.ts`: the chart of accounts, matching the fields of `BalanceSheet` and `IncomeStatement`, each with its side and its name as a person would read it. Names on screen: "Accounts receivable", "PP&E", "Retained earnings".
- An **event** is a list of postings (debit and credit, amount) plus tags for the cash flow statement: which line a cash movement belongs to, which income items used no cash. From postings alone, derive all three statements' changes. A posting set that does not balance is an error, thrown at build time. Taxes follow from the income effect unless the event says otherwise (deferred, not deductible, no tax effect).
- `events/*.ts`: the library, at least 70 events in groups: everyday operations, inventory, revenue timing, capital spending and depreciation, debt and leases (borrow, pay interest, PIK, repay at a premium, operating and finance leases), equity (issue, buy back, dividends declared and paid, stock pay, option exercise), taxes (deferred liability from faster tax depreciation, its reversal, losses creating and using a deferred tax asset, a change in tax rate), write-downs (goodwill that is and is not deductible, PP&E, inventory, bad debts through the allowance), sales of assets at a gain and a loss, purchases of companies (cash, debt, stock; with write-ups, goodwill and deferred tax), investments in others (equity method, consolidation with a noncontrolling interest), prepaid and accrued items, warranties, lawsuits accrued then paid, capitalized interest, customer deposits, gift cards.
- Many events have **stages** ("buys the inventory", "sells it for cash a year later"; "borrows and builds", "one year on"). Support a list of stages, each its own walk, and the running total.

## What it exposes

```ts
export type Line = string;                       // "is.revenue", "cf.da", "bs.ppe": statement.field
export interface Walk {
  /** Every line that moves, by id. Lines not listed do not move. */
  moves: Record<Line, number>;
  /** Why a line moves, in one plain sentence using this walk's numbers. Every line in `moves` has one. */
  why: Record<Line, Rich>;
  tax: number;
  /** "Net income falls by $7.5m, cash rises by $2.5m, and both sides fall by $7.5m." */
  summary: Rich;
  /** What to tell an interviewer, 40 to 90 words. */
  say: Rich;
}
export interface EventKind {
  id: string;                                    // "depreciation-up"
  group: string;
  name: string;                                  // "Depreciation goes up"
  level: 1 | 2 | 3;
  skill: SkillId;
  /** Dials with sensible ranges and round steps: amount, tax rate, life in years, coupon... */
  inputs: { id: string; label: string; unit: Unit; value: number; min: number; max: number; step: number }[];
  /** The interviewer's sentence for these inputs. One per stage. */
  ask(v: Values, stage: number): Rich;
  stages: string[];                              // [""] when there is only one
  walk(v: Values, stage: number): Walk;
  /** The mistakes people make on this one: which line, what they put, and what to tell them. */
  slips?: (v: Values, stage: number) => { line: Line; value: number; note: Rich }[];
}
export const EVENTS: readonly EventKind[];
export function eventById(id: string): EventKind;
export function addWalks(...w: Walk[]): Walk;
/** For the drill runner: the walk as `FlowLine`s in statement order, with subtotals (EBITDA, EBIT, pre-tax income, net income, the three cash flow sections, total assets as `assets`, liabilities and equity as `claims`), and extra lines that do not move as decoys. */
export function flowLines(w: Walk, o?: { ask?: Line[] | 'movers'; decoys?: number; rng?: Rng }): FlowLine[];
/** Puts a change into full statements and brings back statements that still tie. */
export function applyTo(year: Year, w: Walk): Year;
/** Fills in every subtotal from the lines above it. */
export function totalIs(p: Partial<IncomeStatement>): IncomeStatement; // and totalBs, totalCf
/** Everything wrong with a set of statements, in words; empty when they tie. */
export function audit(prev: Year | null, year: Year): string[];
```

Add what you need beyond this. Keep `Walk` exactly as above.

## Must hold (test these for every event, every stage, over the whole range of its inputs)

- Assets change by exactly as much as liabilities plus equity.
- The cash flow statement's total equals the change in cash.
- Net income reaches retained earnings (less dividends).
- Every line that moves has a `why`, every `why` belongs to a line that moves, and the text passes `problems()` in `test/helpers/text.ts`.
- Known answers worked out by hand, at least 25 of them: $10m of depreciation at 25% tax gives net income -7.5, cash +2.5, PP&E -10. $100m of inventory bought with cash and later sold for $180m. $100m borrowed at 10% to buy a factory lasting ten years, day one and one year on. $100m goodwill write-down, not deductible. And so on: the classics.

## Care

- Say what you assume when a question turns on it (is the write-down deductible, is interest paid in cash) in the event's `ask` or `why`.
- Interview convention: taxes are paid in cash in the same period unless the event is about timing.
- Dividends come out of retained earnings and never touch the income statement. Stock pay: expense up, paid-in capital up, tax effect through current tax. Goodwill write-down not deductible: no tax effect (mention the alternative when it is deductible: a deferred tax effect).
- `why` sentences are the red pen's voice: short, exact, using the numbers.
