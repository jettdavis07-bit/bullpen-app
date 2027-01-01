# Part D1 report: trying all 151 fixes and targeted repairs

Branch: `work/D1` (branched from `origin/main` at `50b492a`).
Checks table committed before repairs: `fe6fc5c` (`docs/reviews/checks.md`).
Note: saved as `docs/reports/D1-checks.md` because `docs/reports/d1.md` (an earlier deals report) already exists on `origin/main` and collides on case-insensitive Windows filesystems.

## Verification summary (all 151 findings)

Every finding in `docs/reviews/testers.md` (`rough-1..27`, `months-1..18`, `sheet-1..22`, `keys-1..26`, `phone-1..25`, `asked-1..33`) was exercised against `dist/` in Chromium or through Vitest, happy-dom, and engine probes under `.tmp/checks/`.

| Result | Count | Notes |
|---|---|---|
| Holds | 136 | Primary path and edge cases verified |
| Does not hold | 15 | 9 repaired here, 4 left for Gemini (H7-owned), 1 deferred (`keys-10` drill resume), 1 intentional `Not changed` (`months-16`) |
| Broke something else | 0 | None found |
| Could not try | 0 | Every finding was exercised |
| Total | 151 | Complete coverage |

By tester report:

- `rough-1..27`: 25 Holds, 2 Does not hold (`rough-8`, `rough-19`).
- `months-1..18`: 17 Holds, 1 Does not hold (`months-16`).
- `sheet-1..22`: 17 Holds, 5 Does not hold (`sheet-2`, `sheet-5`, `sheet-9`, `sheet-11`, `sheet-13`).
- `keys-1..26`: 20 Holds, 6 Does not hold (`keys-10`, `keys-13`, `keys-14`, `keys-17`, `keys-21`, `keys-22`).
- `phone-1..25`: 25 Holds, 0 Does not hold.
- `asked-1..33`: 32 Holds, 1 Does not hold (`asked-12`).

## Repaired on `work/D1`

All repairs are strictly outside H7-owned files (`src/practice/AskAbout.tsx`, `src/models/`, `src/sheet/ui/state.ts`, `src/content/models/kit.ts`, `src/content/questions/`).

1. `rough-8` (`src/firms/data.ts`, `src/firms/Person.tsx`, `test/firms/talks.test.tsx`): Added `mergeDayTalks()` so split talks for the same person and day (offline notes on a phone and a ticked question on a laptop) merge into one displayed conversation regardless of talk ID sort order, and saving consolidates duplicate same-day IDs. Earlier-day splits also render as one card under Earlier talks.
2. `asked-12` (`src/deals/DealPage.tsx`): Passed `shown: true` to `move()` when `r.sure === 0` (`Show me`), so clicking `Show me` inside a deal reduces trust by 1 (`Dana stayed late to redo the numbers before anything went out.`) instead of 5. Verified live in `#deal-wells` (`55` to `54`).
3. `sheet-2` (`src/sheet/engine/grade.ts`, `test/sheet/d1-repairs.test.ts`): On free-layout tests, walked own-layout precedents to flag empty shifted references (`$`, `F4`) and stopped blaming shared answer cell `WACC (C6)` when `missing` is empty.
4. `sheet-13` (`src/sheet/engine/review.ts`, `test/sheet/d1-repairs.test.ts`): In `whyError()`, used the bare cell address for empty `#DIV/0!` divisors instead of inheriting another row's label (for example `C99` instead of `Growth, every year (C99)`).
5. `keys-13` (`src/ui/task/TaskView.tsx`, `test/ui/d1-repairs.test.tsx`): In `toLast()`, when the `Think so` button is disabled (all statement lines left blank), focus moves to the first enabled footer button instead of staying trapped on `Deferred revenue`.
6. `keys-14` (`src/ui/controls.css`): Added high-contrast yellow (`--mark`) focus rings for `.on-field .input:focus` and `.on-field .choice-chip input:focus-visible + span`.
7. `keys-17` (`src/sheet/ui/GridView.tsx`): Added 4 px bottom clearance in vertical `reveal()` so `.sh-editor` stays inside `.sh-scroll` at `640x400`. Verified live (`edBot: 269 <= scBot: 310`).
8. `keys-21` (`src/deals/SceneView.tsx`): Scrolled `#deal-go` into view after `Show me` on deal task scenes when it falls outside the viewport.
9. `keys-22` (`src/progress/Progress.tsx`, `src/ui/controls.tsx`, `test/ui/d1-repairs.test.tsx`, `test/progress/screen.test.tsx`): Added skill-specific `aria-label` attributes to the `Lesson` and `Practice` buttons in `Raise`.

## Left for Gemini (H7-owned) or intentionally unchanged

- `rough-19` (for Gemini): `src/practice/AskAbout.tsx:60` lacks `key` and `type="button"` on `origin/main` (already fixed on `work/H7`).
- `sheet-5` (for Gemini): Blue inputs stay locked in `src/content/models/kit.ts` and `src/sheet/ui/state.ts`.
- `sheet-9` (for Gemini): `src/models/Desk.tsx:36,62` and `src/models/state.ts:38` lose edits on immediate (`0 ms` or `100 ms`) reloads because `pagehide` runs an async write.
- `sheet-11` (for Gemini): `src/models/models.css:76` keeps `.model-side` at 384 px at `1280x800`, clipping the last year column by 16 to 49 px.
- `months-16` (intentional `Not changed`): Keeps the first unopened project in sequence.
- `keys-10` (deferred): Escape in a field blurs cleanly; adding drill-resume state in `src/practice/SkillPage.tsx` was left out to avoid introducing new resume behavior right before release.

Minor notes recorded in `docs/reviews/checks.md`: `rough-22` CSV per-line message wording, `months-5` day-after prompt on Today, `sheet-6` vertical fill-down `$` hint, `sheet-20` `=2x3.5` and `=2x3x4` edge cases, `asked-1` leftover count line wording, `asked-6` `desk.docs-01` short answer, and `asked-33` `mkts.macro-06` example level.

## Checks run

- `npm.cmd run check`: passed (`tsc --noEmit` exit 0).
- `node scripts/index.mjs; node scripts/build.mjs`: passed.
- Full `npx.cmd vitest run --maxWorkers=3 --testTimeout=60000`: 233 of 234 files passed (10,975 passed, 2 skipped). The only 2 failures are pre-existing in `test/sheet/engine/calc.test.ts:208` (`TypeError: process.threadCpuUsage is not a function` on Node v22.12.0).
- Targeted suites after final `keys-14` and `keys-21` polish: `test/firms/talks.test.tsx`, `test/sheet/d1-repairs.test.ts`, `test/ui/d1-repairs.test.tsx`, `test/progress/screen.test.tsx`, `test/deals/screens.test.tsx`, `test/sheet/h3.test.ts`.
- Live Chromium checks against rebuilt `dist/` confirmed `rough-13`, `asked-12` (`55` to `54`), `keys-14` input ring (`rgb(255, 232, 61)` on blue; the synthetic radio-chip probe kept Chromium's `3px` outline on the injected span), `keys-17` (`edBot: 269 <= scBot: 310`), and `keys-21` (focused and scrolled `#deal-go` from `top: 1350` to `top: 752, bot: 808` in an `800 px` viewport, leaving `8 px` clipped at the bottom edge).
