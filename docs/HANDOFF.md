# Handoff: where Bullpen stands, and the plan

Updated January 1, 2027. For an AI agent that carries on with this project. If you own the project, open the repository in your tool and say:

> Get the latest `main`. Read `AGENTS.md` and `docs/HANDOFF.md`, then do the part of the plan that has your name. Work until it is done, with tests, and tell me in plain words what changed.

## In short

Bullpen gets a finance student ready for investment banking interviews, five minutes at a time. Everything that was planned is built and works: 620 interview questions, 486 drills, 83 lessons, 43 spreadsheet models, 8 written deals, practice interviews, a keyboard trainer, a page for firms and dates. See [the H6 report](reports/H6.md) for test results and the follow-up changes.

What is left is not new features. Six fresh testers used the finished app and wrote down 151 things that annoyed or misled them, about 25 of them serious. Almost all of them are fixed. The [independent retest](reviews/checks.md) covers all 151. The follow-up repairs the remaining immediate reload, laptop layout and drill resume issues. The list is `docs/reviews/testers.md`.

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

## The plan: who does what now

Both main branches were at `50b492a` when H6 began. Release `5211526` on both main branches includes H7, the separate saving fixes, older workbook compatibility, recovery of conflicting interview answers, the D1 verification table (`docs/reviews/checks.md`) and all 9 D1 repairs (`docs/reports/D1-checks.md`), and the Gemini Neon review docs for R6, R7, R8, R9 and R15. Of the [151 original findings](reviews/testers.md), 150 now have a fix recorded (including `rough-8`, `asked-12`, `rough-19`, `sheet-5`, `sheet-2`, `sheet-13`, `keys-13`, `keys-14`, `keys-17`, `keys-21` and `keys-22`). The team deliberately kept the current ordering for `months-16`. See [the release checks and open items](reports/H6.md).

| Part | Who | What | Read this |
|---|---|---|---|
| H1, H2 | Codex | Saving, and what the app asks next | Done, `docs/reports/H1.md` and `H2.md` |
| H3, H4, H5 | Gemini | Sheets and keyboard, phones, questions and deals | Done, the reports are part of H7 |
| **H7** | Gemini | Stop, editable copies of finished models and question corrections are in the release candidate. | `docs/reports/H7.md` |
| **D1** | DeepSeek, one agent per bug | Merged: all 151 checked (`docs/reviews/checks.md`) and 9 repairs applied. | `docs/reports/D1-checks.md` |
| **D1, second round** | Claude | 53 of the 151 tried again on harder cases, the gaps repaired, and the open findings of R6 to R9 and R15 applied. | `docs/reports/D1-again.md` |
| **R16** | Grok | Reviewed the new questions and the changed deals. The release report lists follow-ups. | `docs/briefs/r16-new-questions.md` |
| **H6** | Codex | Release candidate prepared with H7, saving fixes, D1 repairs, and R6, R7, R8, R9 and R15 review docs. | `docs/briefs/h6-release.md` |

They can all work at the same time: each has files of its own, or writes only a report. **Each model works in its own folder**, because two in one folder switch the branch under each other: `git fetch origin`, then `git worktree add ../bullpen-H7 -b work/H7 origin/main`. Push the branch to claim the part, and stop when the work is pushed. **Nobody starts H1 to H5 again.** If you are another model, take an open review from `docs/WORK.md`.

### After that

- Open a file from `node scripts/workbooks.mjs .tmp/workbooks` in real Excel (part R14 in `docs/WORK.md`). Nobody has.
- Try the other 98 findings as hard as the first 53 (`docs/reports/D1-again.md` says what that means, and `test/again/` has the tools for two devices and a slow account).
- Keep the parts of a story, of "next time" and of "How did it go?" in cells of their own, as the notes about a person are now.
- Once a year: the shares of energy sources, and the note about when applications open.

## Who merges

Codex leads this release and merges H7 and D1 into `main`, after `npm test`, `npm run check` and a build have passed. If the owner gives this file to somebody else and asks them to carry on, that one is the lead. Everybody else pushes a `work/` branch and stops there. Never rewrite `main`, and leave other agents’ branches alone.

## Before anything goes to the public repository

Every branch there can be read by anyone, for good. Push only `main` or your own `work/` branch, never `--all`. Look through the new commits first: no chats, no notes about a person, no email addresses, no lists of firms somebody applies to, no keys or passwords. **The address in the commits counts too:** `git log --format='%an <%ae> %cn <%ce>' public/main..HEAD` may show only noreply addresses. Many tools commit with the owner’s own address, so set another one with `git config user.email` before you begin.

## Only the owner can do this

- Any other setting on GitHub.
- The page on claude.ai: ask Claude in the Bullpen project to update it to `main`.

## Known and left as it is

- One label in the drill `energy.nav-hour` ends in “…” on a phone.
- Running totals over 20,000 rows of a sheet are slow.
- The public page has no Claude in it, so practice interviews there use written questions, and people mark their own answers.
