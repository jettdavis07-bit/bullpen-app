# M: models to build, tests against the clock, and models with mistakes in them

The spreadsheet engine (`src/sheet/engine`, reports `s1.md` and `s1b.md`) works models out and marks them. The grid (`src/sheet/ui`, report `s2.md`) shows them. This part gives people something to build. The shape of a model is in `src/core/model.ts`: read it first, it is short.

A sophomore who has built a three-statement model, a discounted cash flow and a buyout with their own hands says different things in an interview from one who has read about them. That is what this is for.

## The parts

| Part | Yours | Report |
|---|---|---|
| M1 | `src/models/*`, `test/models/*`: the screens | `docs/reports/m1.md` |
| K1 | `src/keys/*`, `test/keys/*`: the keyboard trainer | `docs/reports/k1.md` |
| M2 | `src/content/models/acct/*`, `test/content/models/acct.test.ts` | `docs/reports/m2.md` |
| M3 | `src/content/models/ev/*`, `val/*`, `dcf/*`, `test/content/models/value.test.ts` | `docs/reports/m3.md` |
| M4 | `src/content/models/lbo/*`, `ma/*`, `test/content/models/deals.test.ts` | `docs/reports/m4.md` |
| M5 | `src/content/models/energy/*`, `mkts/*`, `founder/*`, `test/content/models/other.test.ts` | `docs/reports/m5.md` |

`scripts/index.mjs` finds every file in `src/content/models/<topic>/` (names that start with `_` are helpers), puts them in `src/generated/models-<topic>.ts`, and lists them in `modelList` in `src/generated/catalog.ts` for the screens.

## M2 to M5: writing models

One file per model or per small family: `export const models: ModelTask[]`. Build the finished one with `buildBook` and take the blanks out with `blanked(..., { lock: true })`. `s1b.md` has a whole model written out.

| Part | Labs (guided, 6 to 25 blanks, 8 to 20 minutes) | Tests (against the clock) | Fixes (3 to 6 mistakes, 10 to 15 minutes) |
|---|---|---|---|
| M2 | Linking the three statements for one year; working capital from days; a depreciation waterfall; a loan with a cash sweep; deferred tax and an old loss; adjusted EBITDA from a seller's list | Three statements over five years with a revolver, 60 minutes, laid out for you | A forecast whose balance sheet does not balance |
| M3 | From share price to enterprise value with options; comparable companies with quartiles; last twelve months and lining up year ends; EBITDA to free cash flow; WACC from peers' betas; a five-year DCF with both terminal values and a sensitivity table; a football field from four methods | A DCF from an empty page with an input sheet, 45 minutes; comps and a DCF cross-check, 20 minutes | A DCF with five mistakes; a comps page with four |
| M4 | Sources and uses; a paper LBO on a sheet; a five-year buyout with a sweep; where the return came from; accretion and dilution; purchase accounting with deferred tax; what a buyer can afford to pay | A buyout, one hour, laid out for you; a buyout from an empty page, 90 minutes; a merger, 45 minutes | A buyout with five mistakes |
| M5 | One well by year; a producer's net asset value; a borrowing base after a price fall; a pipeline partnership's coverage; pricing a bond and its duration; a recovery waterfall; a cap table from founding to Series A with a SAFE; who gets what at an exit; whether a customer pays back | A net asset value from an input sheet, 45 minutes | A cap table that does not add up to 100% |

Rules:

- **The answer comes from two places.** Every finished model is compared in its test with our own engines (`src/finance/...`) or with a sum worked by hand, for at least three seeds. `review(new Book(key))` is empty for the finished model.
- **Fresh numbers.** `make(rng)` draws them, so a model can be done again. They come out sensible for every seed (test twenty): no negative cash, no 60% returns, no company that needs a miracle. Use a made-up company from `~/finance/company` or `companyName(rng)`.
- **Laid out the way a bank does it.** Inputs in one place and blue, years across, one line per idea, subtotals with a rule above, checks at the bottom. A student learns the layout as well as the math.
- **Small enough.** A lab fits on a laptop screen, and one that can be done on a phone has no more than five columns of years.
- **Blanks that teach.** Leave the formulas that carry an idea, not the tenth copy of the same one. Where a row is the same formula across, blank the whole row: filling right is part of the skill.
- **Steps** (labs only) go in the order somebody would build it. Each says what to do and why it matters, has two hints that do not give the formula away, and an `after` that points at something in the numbers.
- **From an empty page.** The start has a locked input sheet and an answer block with labels at the top of an empty sheet. Only the answers are marked, and `flex` changes the inputs to see whether the model is alive. The note says exactly which conventions to use (year-end discounting, opening balances for interest, and so on), because an answer is only right against stated rules.
- **Fixes** use mistakes people really make: a sum one row short, a sign, a typed number where a formula was, an average where a closing balance belongs, a rate that points one row down, last year's column, cash that is added to debt. Plant with `changed`. Each one changes the answer, `review` or a check finds at least half of them, and the rest take thinking.
- **`note` and `say`** follow the handbook. The note sounds like a busy person who is not unkind.
- Run `node scripts/index.mjs --skip-broken --quiet` to see it found.

Must hold, for every model and ten seeds: the finished one is all right under its own checks; the empty one scores zero; the start and the key have the same layout; steps cover every blank exactly once; every planted mistake changes the answer; texts pass `problems()`; `toXlsx` makes a file. Write these once in `test/content/models/_all.ts` if you are M2, and the others import it (or write your own until it is there).

## M1: the screens

- **`#models`**, a new tab called Models: labs, tests and fixes, in the order somebody should do them (skills they have, asked most, easiest first), with what they have done and how well. The keyboard trainer has its place on it (a link to `#keys`, which K1 builds). One thing to do next stands out. Say how each kind works in a line.
- **`#model-<slug>`**, the model itself: fills the window (`full: true`). On a laptop, the grid with a side panel; on a phone, the grid with the step in a strip that opens. A lab goes step by step: what to do, hints one at a time, "Check this step", and then what to notice. A wrong cell gets the red pen (`mark` gives the sentence). "Show me" fills one cell in and says why (`stepsOf` helps). A test shows the note first, then the clock starts with the first change. The time can be hidden, and paused. Handing in marks everything: the score, each cell's verdict on the grid, what `review` circles, and what `flex` finds ("Change the growth rate and your interest line does not move"). A fix asks them to repair the cells; a repaired one gets its story.
- Everything is saved as they go (a drawer from `kit`; a book's `toData()` is small) and carries on after a reload, on another device too. Starting again makes fresh numbers.
- When it is done: `finish('sheet', id, { score, ms })`, attempts for its skills with `remember` (see `src/core/app.ts` for how scores are kept; where: 'sheet'), and a glass block for a test passed at 80% or better (`award`). Then: how to talk about it (`say`), the Excel file (`toXlsx`, offered the way `src/core/platform.ts` offers files), and what to do next.
- Before the content arrives, work with two models of your own in `test/models/`. The other parts are being written at the same time.

## K1: the keyboard trainer

Analysts lose the mouse in their first month. This teaches it in the real grid, five minutes at a time.

- **Missions** at `#keys`: about 30, in a sensible order, from moving around to cleaning up a messy page. Each is a small sheet with a goal the grid can check ("Fill the growth formula across to 2031", "Turn these into percentages with one decimal", "Paste only the values", "Find the cell that breaks the total"), the two or three keys it teaches, and a par in key presses. The mouse is off: a click says so, kindly, once. It counts presses and time, shows the shortest way afterwards, and lets them try again. Nobody fails.
- **Quick keys**: the name of a command, and the person presses it. Twenty at a time, the ones they miss come back sooner (`src/core/memory.ts` has the schedule, or something simpler).
- **The list** of every command with its keys, searchable, Windows or Mac, straight from `src/sheet/ui/commands.ts`. Where the browser takes a key, say what the real one is in Excel.
- On a phone there are no keys. Say so, and offer the quick keys as cards to turn over.
- `finish('mission', id, ...)`, `finish('shortcut', ...)`, and attempts for `desk.excel`.
- Tests drive `SheetState` with `press`: every mission can be solved with the keys it teaches, in par or fewer, its goal is not met at the start, and it cannot be met without doing the thing.

Both M1 and K1: tokens and controls from `src/ui`, the handbook's voice, light and dark, phone and laptop, keyboard only. Export `screens` from `src/models/screens.ts` and `src/keys/screens.ts` the way `src/learn/screens.ts` does; I add them to `src/main.tsx`. To see them, `src/main.tsx` may be copied into your scratch folder and built from there.
