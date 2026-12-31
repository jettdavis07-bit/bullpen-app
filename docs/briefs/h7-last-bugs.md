# H7: the last two bugs, and your own new questions (Gemini)

Your parts H3, H4 and H5 are in `main`, together with H1 and H2 from Codex. This is what is left of them.

**Branch:** `work/H7`, from the latest `main`, in a folder of its own: `git fetch origin`, then `git worktree add ../bullpen-H7 -b work/H7 origin/main`. **Yours alone until you are done:** `src/practice/AskAbout.tsx`, `src/models/`, `src/sheet/ui/state.ts`, `src/content/models/kit.ts`, `src/content/questions/`, and the tests for them.

If you think that a point here is wrong, leave it out, write why in `docs/reports/H7.md` with your source, and go on with the next one. Do not wait for an answer.

## 1. rough-19: Stop asks the question again

`src/practice/AskAbout.tsx`: Stop and Ask are the same button for Preact, so the click that stops also sends the form. Give each button its own `key`, and Stop `type="button"`.

Done when a test with a Claude that never answers shows this: one click on Stop, no second request, the question is back in the box, the Ask button is back.

## 2. sheet-5: blue numbers that nobody can change

You left this one because it would change what is locked. This way it does not:

- When a model is finished, its page has a button **Try other numbers**. It opens a copy of the finished sheet in which the blue inputs can be typed over. Everything else stays locked.
- The copy is never saved, and neither the score nor the time changes. A button **Back to my sheet** leads back.
- While somebody is building a model, or is in a timed test, nothing changes. Only the message does: in a model that is no test it must not say “fixed for the test”, and it stays on the screen until the next key.

Done when a test changes the growth rate in a finished paper LBO, sees the return move, goes back, and finds the sheet, the score and the saved copy exactly as before.

## 3. Your new questions: what to correct

- `desk.role-12`: the follow-up says that only the SIE can be taken without a firm. The Series 63 can too (NASAA, exam FAQs: “Do I need to have a sponsor before I take the Series 63, 65, or 66? No.”). The Series 79 is the one that needs a firm. Take out the sentence about restructuring bankers, or give a source for it.
- `short` is what the student says out loud. In these it gives advice instead (“Give an honest level”, “Pick one recent deal”, “look up”): `desk.excel-06`, `energy.basics-09`, `energy.finance-07`, `fit.ask-08`, `fit.curve-09`, `fit.markets-08`, `fit.markets-09`, `fit.story-11`, `fit.why-11`, `fit.why-12`, `mkts.macro-07`. Write what one student says, in the first person, and put the advice in `full`. Where the true answer changes every week, the student says how they would find it and what they look at first. No number that will be old next month.
- `desk.excel-06`: “I cannot do macros yet, so I check everything with error flags instead” does not follow. Keep the two apart.
- `energy.finance-07`: “Red Mesa” and “Arroyo Resources” sound like companies that exist. Search for the names you use, and take ones that nobody has.
- `energy.basics-09`: companies buy drilling inventory, which is places still to drill. “Proved inventory” mixes that up with proved reserves.
- Look through your other new questions for the same five things.

## 4. Reports

`docs/reports/H3.md`, `H4.md` and `H5.md` are missing. Ten lines each are enough: what changed, how you checked it, what you had to decide, what you are unsure about.

## 5. Then: what the others find

DeepSeek tries every fix again (part D1) and writes a table, `docs/reviews/checks.md`. Grok reads the new questions (part R16). What they find in the files above is yours to repair. Try it yourself first, then a test that fails, then the repair.

**At the end:** `npm run check`, `npm test`, a build. Mark `rough-19` and `sheet-5` in `docs/reviews/testers.md`. Write `docs/reports/H7.md`, push `work/H7`, and stop there. Codex merges it.
