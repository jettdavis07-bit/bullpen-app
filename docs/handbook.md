# Handbook

Read this before writing anything. `docs/design.md` says what Bullpen is and for whom. This says how it is built and written.

## The reader

A college student who is recruiting for a summer analyst seat, often at a smaller bank. Smart and busy. Knows the words from class and gets stuck at "why?". They read on a phone between classes and on a laptop at night. Every sentence is for them.

## Rules for everyone

1. **Right beats everything.** A wrong answer learned here costs someone an offer. Compute answers in code from the engines. When you state a fact about the world (a rule, a date, a market convention), be sure; if you are not, look it up with WebSearch or leave it out. Never copy text from guides, books or websites. Never quote prices, rates or league tables that will be out of date next year.
2. **Stay in your files.** Your brief lists the files that are yours. Do not touch other files. If something shared is missing or wrong, work around it inside your own files and say so in your report.
3. **No new packages.** TypeScript, Preact, and what is in `src/core`. No `any`, no `@ts-ignore`, no `eval`, no network calls, no `innerHTML`.
4. **Mind the others.** If you are working in a folder that other people are using at the same time, do not run any git command, `npm install`, `npm run format` or the whole test suite. If you have your own clone or worktree, follow `AGENTS.md`: your own branch, never `main`.
5. **No filler.** Bullpen is meant to be big because it does a lot. Do not pad: no repeated content with the names swapped, no dead options, no comments that restate the code, no helpers nobody calls.
6. **Do not start other agents** unless the person you work for asked for that.
7. **Report** in the file named in your brief, and reply with a short summary: what you made, what you checked and how, what you are unsure about.

## Sharing one folder

When several people build in the same folder at once:

- Work in your own files. Scratch files and browser scripts go in `.tmp/<part>/` (git ignores it; scripts there can `import` playwright and the app's tools).
- `node scripts/index.mjs --skip-broken` finds new drills, questions and lessons, leaving out files others have half written. Never use plain `npm run build`: build into your own folder with `node scripts/build.mjs --quiet --out .tmp/<part>/dist` and look at it with `node scripts/serve.mjs 0 .tmp/<part>/dist`, or `serve(0, dir)` from a script.
- Look at screens with Playwright (`chromium.launch()`, nothing to install) and `test/helpers/claude.mjs`, which pretends to be claude.ai around the page: storage, Claude, a voice, a microphone, files. `.tmp/try/walk.mjs` is an example that gets past the welcome.
- Run only your own tests (`npx vitest run test/<your area>`), and see your own type errors with `npx tsc --noEmit 2>&1 | grep <your folder>`. Close browsers and servers you started, and only those.

## Code style

- Small modules with one job. A comment at the top says what the file is for in a sentence or two. Comments say why, not what.
- Pure functions and plain data wherever possible. Anything random takes an `Rng` (`src/core/rng.ts`), never `Math.random`. Anything about time takes it as an argument or uses `now()` from `src/core/time.ts`.
- Names are full words. Money is in **millions of dollars** unless the name says otherwise. Percentages are **fractions** (0.125). Shares are in millions.
- Import from `~/core/...`. Use what is there: `fmt`/`say`/`delta`/`plain` (`fmt.ts`), `readNumber` (`parse.ts`), `Rng`, `clamp`/`sum`/`roundTo`/`bisect` (`num.ts`).
- Tests go in `test/<your area>/`. Write the ones that would catch a real mistake: known answers worked out by hand, things that must always hold (it balances, sources equal uses), and edge cases.
- The text files in `test/finance/said/` hold one example of every kind of sentence the finance engines can say, each under the numbers it belongs to. When you change what an engine says, a test there fails. Run `npx vitest run test/finance/said -u`, read the difference, and ask of each sentence whether it is true for the numbers above it. When you add a sentence, add a line to the `.json` file that brings it out.
- Check your work with `npx tsc --noEmit 2>&1 | grep <your folder>` and `npx vitest run test/<your area>`. Other people's half-finished files may show errors; ignore those.

## How it is written

Everything a person reads follows these rules, from a button to a lesson. Tests check many of them.

- Plain words and full sentences, the way a good second-year analyst explains something to a friend. Say "money the company owes suppliers" before "accounts payable".
- **Be literal.** No metaphors that need decoding, no jokes that get in the way, no hype. Never "crucial", "robust", "leverage your", "deep dive", "unlock".
- **No em dashes, no arrows, no emoji.** Use a period, a comma or a colon.
- Do not build sentences as "not X but Y". Say Y.
- Lead with the answer, then the reason.
- Numbers: `$10m`, `$1.2bn`, `8.5x`, `12.5%`, `$42.50`, `(4.0)` for negatives in tables, `-$4m` in sentences. Never "$10MM".
- "You" is the reader. Buttons say what they do.
- Kind and exact when something is wrong: say what happened, then what to do. "You added the cash. A buyer gets it back, so it comes off." Never "Oops", never "Incorrect!".
- No streaks, no guilt, no urgency.
- US spelling. US accounting (GAAP) unless the point is a difference with IFRS.
- For a person whose pronouns are unknown, "they". Made-up companies get names from `companyName(rng)` or invented ones like "Alder Foods". Never use a real company as a made-up example. A real company may be mentioned only for a fact that is well known, stable and checked.

### Markup

`src/core/rich.ts` reads a small markup. In any `Rich` string:

- `**bold**`, `*italic*`, `` `=SUM(B2:B5)` `` for cells and formulas, `==highlight==` (rarely: one per screen at most).
- `[[Net debt]]` links to the glossary, `[[net debt|debt, less cash]]` shows other words. Only terms listed in `docs/terms.md`. Link a term the first time it matters, at most once per text, at most three or four in a text.
- Blank line for a new paragraph. `- item`, `1. item`, `| a | b |` tables with a `|---|---|` line under the heading, `### Heading`.
- Callouts on their own line: `> tip: ...`, `> trap: ...`, `> rule: ...`, `> say: ...` (what to tell an interviewer), `> note: ...`.
- Math in double braces, written the way you would type it: `{{ TV = FCF * (1 + g) / (WACC - g) }}`. A slash stacks a fraction, `//` stays on the line (`EV//EBITDA`), `^` and `_` raise and lower, `sqrt(x)`, `sum(t = 1, n, x)`. Alone on a line it is shown large. In a `math:` field leave the braces off. A dollar sign is always just a dollar sign.
- In a template string, `$` followed by `{` starts code, so write `` `$${n}m` `` or, better, `$(n)` from the drill kit.

## Finance, our way

When there is more than one convention, this is the one we use, so that every engine, drill, lesson and question agrees. Mention the other when an interviewer might.

- **Tax rate** is 25% unless the question gives one.
- **EBITDA** = EBIT + D&A. Stock pay is a real cost: we do not add it back in EBITDA or free cash flow. Say that many banks and companies do. Write-downs of plants, goodwill and other things the company keeps are left out, as bankers do. Say that a public company has to call that adjusted EBITDA. A write-down of goods for sale goes in cost of goods sold and does lower EBITDA.
- **Unlevered free cash flow** = EBIT × (1 − t) + D&A − capital spending − increase in net working capital.
- **Net working capital** = (receivables + inventory + other operating current assets) − (payables + accrued + deferred revenue). No cash, no debt.
- **Enterprise value** = equity value + debt + preferred + noncontrolling interest − cash − stakes in companies that are not consolidated. Equity value uses diluted shares.
- **Interest and tax.** Our sums deduct all interest, because interviewers expect it. Where interest is above 30% of EBITDA, say that US law lets a large company deduct only about that much.
- **Leases.** US GAAP: rent on operating leases sits inside EBITDA, so leave the operating lease liability out of enterprise value. Finance leases count as debt.
- **Diluted shares** use the treasury stock method on all options outstanding that are in the money. A convertible in the money counts as shares and comes out of debt; otherwise it stays debt.
- **Discounting** is at year end unless the question says mid-year. With mid-year, an exit-multiple terminal value is still discounted from the end of the last year; a perpetuity-growth one uses the mid-year factor.
- **Terminal value**, growth method: {{ FCF_n * (1 + g) / (r - g) }}.
- **Betas** unlever with Hamada: {{ beta_u = beta_L / (1 + (1 - t) * D/E) }}.
- **LTM** = last fiscal year + this year to date − last year to date.
- **Buyouts** buy cash-free and debt-free at a multiple of LTM EBITDA, hold five years, and exit at the entry multiple unless told otherwise. No dividends on the way, so {{ IRR = MOIC^(1/n) - 1 }}.
- **Mergers.** Accretion compares pro forma EPS with the acquirer's own EPS for the same year. Cash used costs the after-tax interest it was earning; debt used costs its after-tax interest. New intangibles are amortized; goodwill is not. A stock deal creates a deferred tax liability on write-ups.
- **Flow through the statements** in the order income statement, cash flow statement, balance sheet. Changes are plus for up. Taxes are paid in cash in the same period unless the question is about deferred tax.
- **Oil and gas.** 6 mcf = 1 boe. PV-10 is before tax at 10%. Under SEC rules, reserves are priced at the average of the first-of-month prices over the prior twelve months. EBITDAX adds back exploration expense.
- **Rounding.** Choose inputs that work out cleanly at levels 1 and 2. Answers count when they are within half of the last digit shown, or half a percent.

## The shapes

Read these files; they are short and they are the contract:

| File | What it holds |
|---|---|
| `src/core/skills.ts` | Topics and skills. Every piece of content names its skills. |
| `src/core/exercise.ts` | `Draft` (a question of any kind), `Drill`, `Question`, `Block` (facts, tables, charts), `Solution`. |
| `src/core/check.ts` | How each kind is marked. |
| `src/core/lesson.ts` | `Lesson` and its steps. |
| `src/core/rich.ts` | The markup. |
| `src/core/fmt.ts` | `Unit` and how numbers are written. |

## Writing a drill

A drill makes a fresh question from a seed. `src/drills/ev/bridge.ts` is the model to follow, and `src/drills/kit.ts` has the helpers.

- One file per skill: `src/drills/<topic>/<skill>.ts`, exporting `drills: Drill[]`. Ids are `<skill id>/<short-name>` and never change once out.
- **Levels.** 1 is a warm-up a student can do in their head. 2 is what a good interviewer asks. 3 adds the wrinkle that sorts people. A level changes the thinking needed, not just the size of the numbers. Offer only the levels that make sense.
- **Numbers** should be ones a person can work with on paper: round inputs, clean results. Vary the situation as well as the numbers, so that ten in a row do not feel like the same question.
- **Every wrong answer worth making gets a `trap`** with a note that says what they did and why it is wrong. That note is the teaching. When two of them come to the same number, both are shown, so a general remark next to a more exact one is a `spare`: it steps back when the number has a better explanation. A mistake that comes out close to the answer is still caught, as long as it is another number on the page.
- **Hints** go from a nudge to nearly there. Two is usually right.
- **Solutions** have one short sentence and one line of math per step, using this question's own numbers. `rule` is the sentence to remember. `say` is what to tell an interviewer.
- **Kinds.** Pick the one that makes them do the real thing: `flow` for the three-statement walk, `grid` for small tables, `sort` and `match` for classifying, `order` for processes, `choice` for judgment (every option gets a `why`), `estimate` when the right order of magnitude is the point, `rapid` for speed.
- In a `flow`, use ids `assets` and `claims` for the two balance sheet totals; tests check that they agree. Ask for the lines that matter, including one or two that do not move.
- Check with `DRILLS=<topic> npx vitest run test/drills/all.test.ts`.

## Writing a question

A question is what an interviewer says, with an answer to say back. `src/content/questions/acct/da.ts` is the model.

- One file per skill: `src/content/questions/<topic>/<skill>.ts`, exporting `questions: Question[]`. Ids are `<skill id>-NN`.
- `ask` sounds like a person talking. `short` is a spoken answer: 40 to 95 words, no lists, no markup, numbers included. Read it out loud.
- `full` is for someone who did not follow the short one: 60 to 220 words, built up from something they already know, with an example that has numbers. It may use lists, tables, math and callouts.
- `points` is the marking scheme: two to five things a good answer has to touch, `must` on the ones it fails without. Write them so that Claude or the student can tick them off.
- `trap` is the mistake people really make.
- `follow` is one to three follow-ups an interviewer would really ask, each with a complete answer in a sentence or three. In a practice interview they are asked aloud right after the student’s own answer, before ours is shown. So a follow-up brings along every number and every thing it talks about, unless the question already has it. "Where does the 8% come from?" makes no sense to somebody who has not read our answer.
- `options` for anything that works as multiple choice: four of them, about the same length, wrong ones tempting, each with a `why`.
- Cover the skill: the questions everybody gets, the "why" behind them, the variations, and one or two that sort people. No two that ask the same thing.
- Check with `ONLY=<topic> npx vitest run test/content/questions.test.ts`.

## Writing a lesson

A lesson answers one question in about seven minutes, and in ten at the most. Write down the time that a real reader needs: the test holds it against 200 words a minute, the time each question gets, and a minute for each thing to play with. One per skill: `src/content/lessons/<topic>/<skill>.ts`, exporting `lesson: Lesson` (shape in `src/core/lesson.ts`).

- Start from a situation, not a definition. Someone is asked something, or a number looks wrong.
- Something to do at least every second step: a `try`, a `play` with a goal, a guess before the reveal. Reading alone does not stick.
- `play` steps are the heart. A few dials, live results, one thing to notice. The `work` function uses the finance engines.
- The four people (see `docs/design.md`) can talk in `scene` steps. Theo explains, Dana corrects, Renata pushes, Hollis has seen it happen. Keep each line under 50 words.
- End with one `keep` step: one or two sentences.

## Made-up dates, names and firms

Brandt & Cruz is our made-up bank. Never use the name of a real bank, fund or person in a scenario.
