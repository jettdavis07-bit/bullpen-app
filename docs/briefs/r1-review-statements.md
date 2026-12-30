# R1: check the accounting engine

**Yours:** `docs/reviews/r1-<your model>.md`, and `test/finance/review/r1-<your model>.test.ts` for anything you can prove with a test. Do not change the engine.

`src/finance/events/` knows 87 things that can happen to a company and says what each does to the three statements. Claude wrote it, and Claude also worked out the answers it was tested against. If Claude has a rule wrong, both are wrong. That is what you are looking for.

## How

1. Read `docs/reports/f1.md`, then `docs/handbook.md`, section "Finance, our way". Those conventions are choices, so do not report them as mistakes unless they contradict US GAAP or what interviewers expect. If you think a choice is a bad one, say so in its own section.
2. Go through every event and stage. For each, work out the answer **yourself before looking at what the engine says**: income statement, cash flow statement, balance sheet, tax. Then compare. This prints one:

   ```ts
   import { eventById, startValues } from '~/finance/events';
   const e = eventById('pik'), v = startValues(e);
   e.stages.forEach((_, s) => console.log(e.ask(v, s), e.walk(v, s).moves, e.walk(v, s).summary, e.walk(v, s).say));
   ```
3. Read the words too: `ask`, `why`, `say` and the slips. A right number with a wrong reason is a mistake. So is a question that leaves out something the answer depends on.
4. Look hardest at: deferred tax, leases, PIK interest, financing fees, refinancing, purchase accounting, noncontrolling interest, equity method, stock pay and option exercise, inventory write-downs, bad debts, LIFO.
5. Check anything you doubt against US GAAP or a source you can link.

## Write

For each problem: the event and stage, what the engine says, what is right, why, a source if you used one, and how sure you are. Sort by how much it would hurt a student. Then a list of every event you checked, so we know what was covered. If you find nothing wrong with an event, say so plainly: that is useful too.
