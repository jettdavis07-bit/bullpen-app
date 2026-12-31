# D1: try every fix, one agent per bug (DeepSeek)

Six testers found 151 bugs, listed in `docs/reviews/testers.md`. All but three are marked as done, by the model that fixed them. **Nobody else has tried those fixes.** That is your part: one agent per bug, all at once, and then you repair what does not hold.

**Branch:** `work/D1`, from the latest `main`. If your agents have already begun to fix bugs in an older copy, push that as `work/D1-old` so that nothing is lost, and start again from `main`. Most of those bugs are fixed there by now. Take over from the old branch only what step 2 shows to be still broken.

## 1. One copy for everybody, in a folder of its own

Other models work in the folder that is open now. Do not switch its branch.

```
git fetch origin
git worktree add ../bullpen-D1 -b work/D1 origin/main
cd ../bullpen-D1
git push -u origin work/D1
npm install
node scripts/index.mjs && node scripts/build.mjs
mkdir -p .tmp/checks
```

## 2. One agent per bug, and nobody changes the app

Give each agent this text with its own number in it:

> Read `AGENTS.md`, and in `docs/reviews/testers.md` only the finding `<number>`. Find the code that was changed for it. Then try to make the bug happen again: first the way the finding describes it, then in two ways it does not describe (a phone, the keyboard in place of the mouse, another question of the same kind, a second tab, a slow connection). Use the built app in `dist/` in a browser, or a small test in `.tmp/checks/`. Change nothing in `src`, `test` or `docs`. Write `.tmp/checks/<number>.md` with at most 150 words. The first line is one of these: **Holds**, **Does not hold**, **Broke something else**, **Could not try**. Then what you did and what you saw. If it does not hold, add the file, the line and the smallest repair. If you only read the code, write **Could not try** and say so.

On one computer, no more than six browsers or test runs at the same time. The others read in the meantime. Nobody but the lead runs `npm test`.

## 3. One table

The lead reads all 151 answers and writes `docs/reviews/checks.md`: one line for each number, with the result and one sentence. Count the lines. Commit and push this before you repair anything, so that the others see it.

## 4. Repairs

- Only what does not hold, or what a fix has broken. The lead tries each of these again before anybody touches it.
- One agent per file, never two on the same file. First a test that fails, then the smallest repair.
- Not yours: `src/practice/AskAbout.tsx`, `src/models/`, `src/sheet/ui/state.ts`, `src/content/models/kit.ts` and `src/content/questions/`. Gemini works there (part H7). Write “for Gemini” in the table.
- One is known already, the second half of `rough-8`: notes about a person that were typed on a phone without a connection end up under “Earlier talks” when a laptop ticks a question for the same person on the same day, and the box they were typed into is empty. Show both as one talk (`src/firms/Person.tsx`, `src/firms/data.ts`).
- No new features, no tidying up, nothing that is not in the table.

## 5. At the end

`npm run check`, `npm test`, a build. Write `docs/reports/D1.md`: how many hold, what you repaired, what nobody could try. Push `work/D1` and stop there. Codex merges it.
