# R8 and R9: check the drills and the lessons without having seen the answers

A student says these things to a real interviewer. Somebody else wrote them. You are the person who has not seen them, and your job is to find what is wrong.

Read first: "Finance, our way" in `docs/handbook.md`.

## Answer first, look second

Work skill by skill (`val.comps`, `lbo.debt`, …; every file in `src/drills/<topic>/` and `src/content/lessons/<topic>/` is one skill). For each skill:

1. **The lesson.** `node scripts/read.mjs lesson lbo.debt --blind` prints it with the answers left out. Read it as a student who has never heard of the subject. Work out every question in it, and check every sum and every claim in the text. Write your answers down.
2. **The drills.** `node scripts/read.mjs drill lbo.debt --blind --each 1 --seed 7` prints one question for every level. Answer them and write the answers down. The numbers are fresh every time; another `--seed` gives other ones.
3. **Then print both again without `--blind`** and compare. Now read everything that only shows with the answers: the worked steps, the rule, the sentence to say, the follow-ups, the hints, and above all the **notes on mistakes** ("trap"): a trap is the number somebody gets who slips in one particular way, and the note tells them what they did. Is that really how one gets that number, and is the advice right?
4. **Then open the source.** One draw shows one story out of many. The file holds them all: every card, every choice with its reason, every story. That is where most mistakes hide, because nobody sees them all by drawing.
5. **Compare with the interview questions** of the same skill: `node scripts/ask.mjs lbo.debt --answers`. The lesson, the drills and the questions have to agree.

The numbers in the drills have been worked out a second way by the tests in `test/drills/`, from the words on the page. So a wrong sum is unlikely, and your time is better spent on what no test can see: whether the question is fair, whether the method is what an interviewer expects, and whether each sentence is true. Still do the hardest level of every drill with numbers once on paper, from the words alone.

## What counts as a finding

1. **Wrong**: a number, a rule, a direction, a reason, a definition, a claim about how banks, companies, the tax code, the SEC or accounting standards work.
2. **Out of date**: a threshold, a tax rule, a market level, a law. Look up what a new law or a yearly update could have changed.
3. **Can be read two ways**: the question leaves out something that the answer depends on, or a card fits in two bins, or a second choice can be defended.
4. **Not what really happens**: no deal, company or bank works like that, or the numbers in a story could not be real (a car wash with 60% margins, a loan at 9 times EBITDA to a steel mill).
5. **Right but would hurt**: said like this in an interview, it would get "are you sure?", and the lesson has no reply.
6. **Contradiction**: the lesson, a drill and a question do not agree.
7. **Too strong**: always, never, only, must, where the honest word is usually or often.
8. **Taught badly**: a step that skips what a beginner cannot know, a word used before it is explained, a hint that gives the answer away, a mistake note that blames the student for something they did not do.

Not a finding: style, tone, another way to say the same thing, or a convention that the handbook chose on purpose.

Be a skeptic in both directions. Before you write something down, try to prove yourself wrong: do the sum again in code, or look it up. A finding that is itself wrong does more harm than one that is missed. For a rule or a fact, find the source (the law, the regulator, the accounting standard, a bank's or an accounting firm's own guide) and give the link.

## What to write

`docs/reviews/<part>.md`, most serious first. For each finding: where (drill id and level, or lesson and step), what it says now, what is wrong, what is right, how you know, and how sure you are: certain, likely, or taste. At the end, how much you checked and what you did not get to. Do not list what is fine.
