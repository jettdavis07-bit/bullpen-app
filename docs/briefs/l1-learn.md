# L1: lessons, and the first thirteen

**Yours:** `src/learn/*`, `src/content/lessons/acct/*.ts`, `test/content/lessons.test.ts`, `test/learn/*`. Report: `docs/reports/l1.md`.
**Shape:** `src/core/lesson.ts` (fixed). `src/learn/LessonPage.tsx` and `src/learn/screens.ts` are there as a stub: `#lesson-acct-link` opens the lesson for that skill, `#lesson` with nothing after it lists them all.

A lesson answers one question in about seven minutes, and in ten at the most. It should feel like sitting next to someone good who hands you the mouse. Reading alone does not stick, so something is asked of the person at least every second step.

## The page

- One column, one step at a time. "Go on" brings the next step in underneath and moves to it; what came before stays above to look back at. Enter does the same as the button. A thin line at the top says how far along they are ("3 of 9").
- `text`, `show`, `scene`, `walk`, `keep`: use `Rich`, `Blocks`, `Face`, `Formula` and `Chart` from `src/ui`. A `scene` looks like people talking, and can be read aloud with `speaker` when `me.aloud` is on or on a press. A `walk` shows one line at a time.
- `try` uses `TaskView` from `src/ui/task`. The answer counts: `remember(...)` with `where: 'lesson'` and an item id like `l:acct.link:3` (check that `readItem` and the memory in `src/core/mastery.ts` do something sensible with it).
- `play` is the heart. Dials (`Slider` from `src/ui/controls`) on one side, results on the other, side by side from 800px and stacked on a phone with the results staying in view while a finger is on a dial. Numbers move smoothly to their new value and what changed is easy to see. Blue is yours to change, black is worked out, green is linked. When the goal is reached, say so once, plainly, with `after`. A goal is never a locked door: "Go on" always works. A reset puts the dials back.
- The place is kept, so closing the page at step 5 comes back to step 5. At the end: the `keep` line on its own, then "Practice this" (a session on that skill), the next lesson, and the way back. `finish('lesson', id)` marks it done. A finished lesson opens with everything showing.
- The list: by topic, in the order to take them, with how long each takes and which are done. No percentages, no locks.
- Works at 360px, with a keyboard alone, with a screen reader (new steps are announced, focus goes somewhere sensible), in dark, and with reduced motion.

Match how the rest of the app looks: read `src/ui/tokens.css`, `src/ui/base.css`, `src/practice/*` and `docs/design.md`, and open the app to see it. Put your styles in `src/learn/learn.css`; every `.css` file under `src` is picked up.

## The lessons

One for each accounting skill in `src/core/skills.ts` (13), in `src/content/lessons/acct/<skill>.ts`, exporting `lesson`. Follow "Writing a lesson" in the handbook. Every `play` runs on the real engine (`src/finance/events`, `src/finance/statements`) wherever the engine covers it, so the lesson can never disagree with the drills.

Ideas worth having: watch cash and net income part ways as customers pay later (`acct.wc`); depreciate a machine two ways and see the total never change (`acct.da`); balance a sheet that is off by finding which line was forgotten (`acct.bs`); grow a company fast enough to run out of money (`acct.wc`); follow one box of inventory from the dock to the income statement (`acct.inv`); decide add-back by add-back what a seller's EBITDA is really worth (`acct.qoe`); write goodwill off and see what does and does not move (`acct.gw`).

Two lessons should not feel the same. Change what the person does: guess first, find the mistake, make a target, explain it back, choose between two people's answers.

## Must hold (tests)

`test/content/lessons.test.ts` checks every lesson there will ever be, so others will rely on it:

- The file name, the id and the skill match; the text passes `problems()`; tasks pass `taskProblems()` for 20 seeds; blocks pass `blockProblems()`.
- `play`: at the lowest, highest and 60 random settings of its dials, every result is finite, the labels and their order never change, and any chart has matching lengths. A goal is not already met at the start and can be met with settings the dials can reach.
- 5 to 14 steps, one `keep`, at the end. Never three steps in a row with nothing to do. `minutes` is within a third of an honest estimate (200 words a minute, plus the seconds each task takes, plus a minute for each `play`).
- `test/learn`: the page logic (moving on, coming back, finishing, a lesson that has changed since the place was saved).

Look at every lesson in a real browser, on a phone and a desktop, light and dark, before you call it done.
