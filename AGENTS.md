# For any model working on this code

Bullpen is a web app that trains finance students for investment banking interviews. Several models work on it at once, so the work is cut into parts that do not touch each other's files.

## Do this

If you were asked to carry on with the project, read `docs/HANDOFF.md` first: it has the plan.

1. Read `docs/handbook.md`. It has the rules for code, writing and finance conventions, and they are not optional: tests check many of them.
2. Read `docs/WORK.md` and find your part. If you were not given one, take the first open part and say which. The review parts (R1 to R15) are the most useful thing a new model can do here. R14, R15, R6, R7, R8 and R9 come first: nobody but Claude has been over those.
3. Run `git fetch` and check that nobody has pushed a branch called `work/<part>`. Then make that branch from the latest `main` and push it straight away, even empty. That is how a part is claimed.
4. Read the brief for your part in `docs/briefs/`. It lists the files that are yours. Do not change any others. If a shared file is missing something, work around it and say so in your report.
5. Build it, with tests. For drills use `test/helpers/drillbook.ts`. Look at `test/finance/statements` for the standard: answers worked out by hand and compared with the engine, things that must always hold, and mistakes put in on purpose to see whether the tests notice.
6. Write `docs/reports/<part>.md`: what you built, how you checked it, what you had to decide, and what you are unsure about.
7. Run your own tests and `npm run check`, commit, and push your branch. Do not merge into `main` and do not push to `main`.

## Know this

- **Right beats everything.** A student will repeat these answers in a real interview. Compute answers in code. Look facts up. If you are not sure, leave it out and say so.
- Money is in millions of dollars, percentages are fractions, shares are in millions.
- No new packages. TypeScript strict, no `any`.
- The app is published as a private web page with no access to other sites, so nothing may call the network.
- **This repository is public, and so is every branch.** Never push a chat, notes about a person, a list of firms somebody is applying to, or a key or password.
- Never put a real person's name, email, school or firm in the code, the tests or a commit message. That goes for the address your tool commits with too: `git config user.email` must be a noreply address, never the owner's own.
- Never copy text from books, guides or websites.
- Do not write filler to make a part bigger.

## Commands

```
npm install
npx vitest run test/<your area>     your tests
npm run check                       types
npm run size                        size by folder
node scripts/ask.mjs acct.link      the interview questions of one skill (--answers shows the answers)
node scripts/read.mjs lesson acct.link    a lesson as plain words, with every answer
node scripts/read.mjs drill acct.wc       two of each drill of one skill, with answers and the mistakes they name
node scripts/read.mjs task d:acct.wc/days:2@k3    exactly the question that a report of a wrong answer is about
node test/helpers/walk.mjs lesson acct.link --phone    pictures of every step, joined together (build first). Also: drill acct.wc, deal gifts
node test/helpers/wide.mjs acct.wc        tables that are wider than a phone (build first)
node scripts/workbooks.mjs .tmp/workbooks    every spreadsheet model as an Excel file, with what we say is in each cell
npx vitest run test/finance/said -u          after you change what an engine says: writes its list of sentences again. Read the difference
```
