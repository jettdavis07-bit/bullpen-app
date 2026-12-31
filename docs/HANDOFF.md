# Handoff: where Bullpen stands, and the plan

Written December 31, 2026. For an AI agent that carries on with this project. If you own the project, open the repository in your tool and say:

> Read `AGENTS.md` and `docs/HANDOFF.md`, then take the first open part of the plan. Work until it is done, with tests, and tell me in plain words what changed.

## In short

Bullpen gets a finance student ready for investment banking interviews, five minutes at a time. Everything that was planned is built and works: 589 interview questions, 486 drills, 83 lessons, 43 spreadsheet models, 8 written deals, practice interviews, a keyboard trainer, a page for firms and dates. There are about 10,900 tests.

What is left is not new features. Six fresh testers used the finished app and wrote down 151 things that annoyed or misled them, about 25 of them serious. **The plan is to work through that list, worst first.** The list is `docs/reviews/testers.md`.

## Where things are

| What | Where |
|---|---|
| The code, public | https://github.com/jettdavis07-bit/bullpen-app |
| The code, private | the owner’s own copy, which T3 Code and Codex open. Its `main` is the same as the public one |
| The private page of the app | on claude.ai. Only Claude can update it, so it can be behind `main` |
| The public web page | prepared, not switched on yet: see “Only the owner can do this” |

Read these, in this order: `AGENTS.md` (the rules), `docs/handbook.md` (how code, words and finance are done here, checked by tests), this file. `docs/WORK.md` says who built what, and lists the reviews that are still open.

```
npm install
npm run check                                 types, a few seconds
npx vitest run test/core/store.test.ts        one group of tests
npm test                                      everything, two to five minutes
node scripts/index.mjs && node scripts/build.mjs    the app, in dist/
node test/helpers/look.mjs today firms --phone      pictures of pages (build first)
```

## The plan

Take the first part that has no branch `work/<part>` yet, push that branch to claim it, and do only that part. Parts 2 to 5 touch different files, so several agents can work at once. **Try each finding yourself before you change anything**, write a test that fails, then fix it. Mark it in `docs/reviews/testers.md`.

### H1. Finish saving (started, do this first)

The new saving code is in `src/core/store.ts`, with 55 tests in `test/core/store.test.ts`. It never puts an old sheet over a newer one, joins the account again by itself, merges two open tabs, and can copy and restore everything. The screens do not use all of it yet:

1. `src/core/app.ts`, `openStore()`: call `store.expect()` before `open()` when `framed()`. Call `store.wake()` on `online` and when the page becomes visible again. Use `store.flush(true)` on `pagehide`.
2. `src/settings/Preferences.tsx`: save with `store.copy()` and say so when `whole` is false. Before loading a copy, ask: whose it is, from which day, how many answers, and whether to add what is missing (`add`) or put everything back as it was (`back`). Then say how many things came back, with an Undo. Say it plainly when `store.keeps` is false. (rough-6, 9, 12, 13)
3. `src/ui/Shell.tsx` and `src/today/Welcome.tsx`: while `store.isLooking`, show “Looking for your work” and, after ten seconds, a button “Start new”. The welcome then writes with `me.guess()`. (rough-7)
4. `src/models/state.ts`, `openWork()`: do not turn a failed `books.get` into an empty sheet. The page already has a “try again” view.
5. Dates typed with a two-digit year are lost, and the “On” box of a firm’s next step cannot be typed into. (rough-1, 15)
6. A model, a deal or an interview that is open on one computer must notice newer work from another. (rough-2)
7. Typed answers and the last three seconds of formulas must survive a reload. (rough-4, 21)
8. Stories: one cell for each part, as firms have it, so that two devices can write the same story. (rough-8)
9. The first page must notice a new day, and that today’s interview is over. (rough-3, 18)

Done when every `rough` finding is marked.

### H2. What the app asks next

`src/core/planner.ts`, `src/core/mastery.ts`, `src/core/memory.ts`, `src/today/Today.tsx`. Findings `months-1` to `months-18`. The serious ones:

- Somebody who practiced only accounting is told that they would probably pass the whole interview. Judge only once at least three topics were practiced, and say what is missing until then. (months-1, 11)
- Five minutes a day brings almost only warm-up questions, even for strong students. When a drill comes back and its level is likely to go right, ask the next level. (months-2)
- A review counts as “the same day” when it starts a minute earlier than yesterday. Count calendar days that end at 4 in the morning. (months-3, 18)

Measure before and after: play 90 days for a weak, an average and a strong student, and compare the share of each level and how many topics they met. Every topic must still come up.

### H3. Spreadsheets and the keyboard

`src/models`, `src/sheet`, `src/ui/task`, `src/deals/DealPage.tsx`. Findings `sheet-1` to `sheet-22` and `keys-1` to `keys-26`. The serious ones: Tab in the timed tests jumps over what was typed (sheet-1), the marks name the wrong cells (sheet-2), the sheet moves under the mouse after a check (sheet-3), Enter in “Ask about this” jumps to the next question (keys-1), one Enter too many decides something in a deal (keys-2), ordering questions lose the focus (keys-3), and a keyboard user cannot reach “Next step” (keys-4).

### H4. Phones

`src/ui/rich.css`, `src/ui/Keypad.tsx`, `src/today`. Findings `phone-1` to `phone-25`. The serious one: held sideways, the number pad covers the field. One line of CSS fixed it for the tester.

### H5. Questions and deals

`src/content/questions`, `src/deals/engine`, `src/firms/likely.ts`. Findings `asked-1` to `asked-33`. First the two texts in deals that are wrong (asked-1, asked-2). Then the questions that are missing, most asked first: walk me through the three statements in one go, strategic or financial buyer, a conflict in a team, “are you sure?” after a right answer, several deadlines at once. Work out every answer in code and check facts against a source. Practice first rounds should hold more of the classics.

### H6. Put it together

Merge, run everything once, look at the main pages on a phone and a laptop, light and dark, and check that work saved by the version before still opens. Push `main` to both repositories.

### After that

- Open a file from `node scripts/workbooks.mjs .tmp/workbooks` in real Excel (part R14 in `docs/WORK.md`). Nobody has.
- Another model than Claude reads R15, R6, R7, R8 and R9.
- Once a year: the shares of energy sources, and the note about when applications open.

## Who merges

Claude has merged into `main` until now. If the owner gave you this file and asked you to carry on, you are the lead and may merge, after `npm test`, `npm run check` and a build have passed. Everybody else pushes a `work/` branch and stops there. Never rewrite `main`, and leave other agents’ branches alone.

## Before anything goes to the public repository

Every branch there can be read by anyone, for good. Push only `main` or your own `work/` branch, never `--all`. Look through the new commits first: no chats, no notes about a person, no email addresses, no lists of firms somebody applies to, no keys or passwords.

## Only the owner can do this

- Switch on the web page: https://github.com/jettdavis07-bit/bullpen-app/settings/pages, “Build and deployment”, Source: **GitHub Actions**. After that, every push to the public `main` that passes the check puts the app at https://jettdavis07-bit.github.io/bullpen-app/. To start it the first time: Actions, “Web page”, “Run workflow”.
- Any other setting on GitHub.
- The page on claude.ai: ask Claude in the Bullpen project to update it to `main`.

## Known and left as it is

- One label in the drill `energy.nav-hour` ends in “…” on a phone.
- Running totals over 20,000 rows of a sheet are slow.
- The public page has no Claude in it, so practice interviews there use written questions, and people mark their own answers.
