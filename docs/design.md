# Bullpen: design

Bullpen trains a finance student for investment banking interviews, five minutes at a time.

It lives as a private claude.ai artifact, works on a phone and in a Windows browser, keeps its data privately per person, and uses the viewer's own Claude account for anything that needs a real conversation. Everything else works with no AI and no connection.

## Who it is for

A college sophomore or junior studying finance, recruiting for a summer analyst seat, often at a smaller bank, often from a school the big banks do not visit. They know they should be preparing. The hard part is starting, and not knowing whether they are ready. Many also care about startups. Many are aiming at Houston, where the interviews turn to oil and gas.

## What it must do

1. **Get them started in one press.** The first screen has one button. It picks what to work on.
2. **Tell the truth about readiness.** "If the interview were today you would get about 7 of 12" beats a progress bar.
3. **Teach by doing.** Change a number and watch the three statements move. Build the model. Run the deal.
4. **Correct like a good associate.** Precise, kind, on the page, in red pen: what is wrong, where, and what it should have been.
5. **Rehearse the real thing.** Out loud, on a clock, with follow-up questions.

## What it must never do

- No streaks, no "missed", no red numbers for days off, no fake urgency. Work only adds up.
- No badges for opening the app. A glass deal toy stands for one real thing done: a deal closed, a timed model passed, a superday finished.
- Never state a finance fact it cannot back. A wrong answer learned here costs someone an offer.
- Never send, post, apply or email anything.

## The look

Three things from the world of the work, each with a job:

- **Input blue.** In a bank's model, blue means a person typed it, black means it was calculated, green means it came from another sheet. Bullpen keeps the rule everywhere: anything blue is yours to change or press. The first screen is one flat field of that blue.
- **The red pen.** Associates mark up an analyst's pages in red. Feedback here is drawn on the answer itself: circles, strikes, a note in handwriting.
- **Glass deal toys.** Bankers get a block of clear acrylic when a deal closes. They are drawn live, with real refraction, and stand on a shelf on the first screen.

White page, black ink, thin ruled lines, highlighter yellow for the one thing to look at. Dark theme is the same page after hours.

Type is Archivo (its width axis does the headings and the dense tables), Kalam for the red pen, Libre Caslon for the engraving on the glass.

## The people

Four fictional colleagues at a fictional Houston boutique, Brandt & Cruz. They appear in lessons, interviews and deals, always with the same voice.

| Who | Role | Sounds like |
|---|---|---|
| Theo Lindqvist | Second-year analyst | Your friend who just did this. Plain words, short sentences. |
| Dana Okafor | Associate | The red pen. Exact, dry, fair. |
| Renata Cruz | Vice president | Fast. Interrupts. Asks "why" three times. |
| Hollis Brandt | Managing director | Forty years of oil and gas deals. Unhurried stories, then a hard question. |

## The parts

| Part | What a person does there |
|---|---|
| Today | One button. The next interview, how ready they are, today's puzzle, the shelf. |
| Practice | Topics and skills, each with its lesson, drills and questions. |
| Learn | Lessons with working pictures. |
| Models | Labs to play with, a real spreadsheet, timed modeling tests, keyboard shortcuts. |
| Interviews | A talking interviewer, recorded-video practice, a full superday, their own stories. |
| Deals | Run a deal from the first call to the closing. |
| Firms | Who they are talking to, dates, people, and a prep sheet for each. |
| Progress | What they have done and how sure we are of it. |

## Topics

Accounting, enterprise value, valuation, discounted cash flow, mergers, buyouts, oil and gas, markets and credit, founder finance, mental math, fit, life on the desk. Each splits into skills; `src/core/skills.ts` is the list.

## Approaches considered

1. **A question bank with flashcards.** Cheapest. Exists many times over, and memorised answers fall apart at the first follow-up.
2. **A chat interviewer.** Impressive for a day. Without drills and real math under it, it cannot teach, and it stops when the usage limit does.
3. **Working finance engines with everything built on top.** The same accounting engine writes the drill, checks the answer, draws the statements, runs the lab and scores the deal. Chosen: it is the most work, and it is the only one where the answers are computed instead of written down.

## Constraints

- Published as files: `index.html`, one stylesheet, readable (not minified) JavaScript split by screen.
- No scripts from other sites. Fonts from Google Fonts, with fallbacks.
- The page address can only hold a plain `#name` (letters, digits, hyphens).
- `claude.use(...)` gives storage, Claude, speech and files, or `null`. Every feature has a plan for `null`.
- 360 px wide phones, keyboard only, screen readers, reduced motion, light and dark.
- App code about ten times Day winner's 345 KB, all of it doing something.
