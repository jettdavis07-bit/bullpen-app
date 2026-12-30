# L6b report: the five lessons on mental math and brain teasers

All five `math` skills have a lesson. Each one starts from a question somebody asks out loud and a guess, has something to move with a goal, makes the reader do numbers in the head, and ends with saying an answer out loud. The words are those of the drills: 72 for a double and 114 for a triple, one number up and the other down, say the pieces first, half to double, one car wash at a time.

| Lesson | What the person finds out by doing |
|---|---|
| `math.pct` | Lose one part in five and you need one part in four to get back. Growth and margin multiply: ten points of margin can be 50% more EBITDA. Two analysts went back a year, and one small sum shows which of them is right. |
| `math.mult` | A last digit and a rough size find the right answer to 14 × 37 before you have worked it out. $66m at 8.6x is 11% off when you round both up the way you learned at school, and 1% off when one goes up and the other down. |
| `math.cagr` | Growth and years move a lot, and the two multiplied stay near 72. From $5m to $80m in 24 years is four doublings, so it is the same 12% a year as the last six. |
| `math.est` | One guess that is corrected changes the answer by as much, and nothing has to be started again. A second way of counting shows which other guess then has to give way. |
| `math.teasers` | The birthday bet. The quick answer (8%) is wrong. Two people, then three, then pairs: Hollis starts to win at 23 people. Then the reader picks the best way to take back a wrong answer. |

The lessons are in `src/content/lessons/math/`. `_kit.ts` there passes on `~/learn/kit` and the short ways from the math drills, and adds two things: numbers as words, and a row of quick questions where every answer comes with its short way and a check.

## How it was checked

- The check for all lessons passes on the five, and passed once more with every question drawn 500 times.
- `test/learn/lessons-math.test.ts` (29 tests) holds the numbers worked out by hand, at least four settings for every play. It puts every dial through its whole range and holds the sentences against the numbers, draws every question with fresh numbers 40 times (`DRAWS=400` for a wide run, which passed), and works the answer out again from what the page says. The odds in `teasers` are counted there by going through every case, for all but the largest one.
- 28 mistakes were put into copies of the lessons one at a time. The tests noticed 27. The one they missed took away the note that a reader gets for a common slip. The tests now hold those notes as well, and notice it.
- Each lesson was read as plain words with two sets of numbers, and looked at step by step on a phone and on a laptop in the dark. That found a sum that was drawn wrongly on the page (see the end), a “worse year” that was a better one in one draw out of four, and several sentences that could be read two ways.

## What I decided

- **`mult`** takes the short ways for a price and for a multiple straight from the drill (`ways` and `back` in `~/drills/math/mult`), so that the lesson and the drill can never teach two different ways.
- **`cagr`** says that the rule of 72 is closest near 8%, and that above 15% you add a point or two. For growth above 30% the page says that the rule is too low.
- **`est`** gives 1,900 as the reader’s answer and 1,500 as the likely truth, and calls that the same number for a guess. Two digits are all it ever shows. The guesses are called guesses: 7 cars for ten people, one wash a month, 100 cars a day at one site, and Dana’s town. The bank already asks about gas stations, so “the city or the whole area?” is not repeated here.
- **`teasers`** is about one puzzle, as the brief asked. The drills already have dice, cards, clocks, eggs, lockers and the bridge at night. The birthday question was only mentioned there in one line. Every day of the year counts as equally likely, and so does every month and weekday in the last question. The lesson says so both times. The skill also promises clocks, so one follow-up is a clock at twenty past four. It shows how to start when you do not see the answer yet.
- Renata says that she does not mind a wrong first answer. That is Renata, and not a claim about interviewers.

## Where the facts are from

- People in July 2025: Houston 7.90, Phoenix 5.23 and Atlanta 6.48 million, from [the Census Bureau](https://census.gov/newsroom/press-releases/2026/2025-popest-metro-micro-counties.html). Denver 3.09 million, from [a site that passes on the same estimates](https://worldstats.io/us/metro-areas) and has the other three right to the last digit.
- 5.77 million registered vehicles in the ten counties of the Houston area in December 2024 (Harris alone has 3.5 million), added up from [the Texas DMV’s list by county](https://www.txdmv.gov/sites/default/files/report-files/Registered-Vehicles-by-County-Dec2024.pdf). That is 0.73 for each person. The list has vehicles of every kind, so the lesson says that too, and only calls the guess of 7 for ten people close.
- About 62,750 car washes of all kinds in the US in 2020 (17,500 with a conveyor, 29,000 automatic ones, 16,250 where you do it yourself): [the International Carwash Association](https://carwash.org/industry-information). The same page has the Census count for 2020, 17,584 with paid employees. The lesson says “about 63,000” and “about 17,600”, both with the year.
- People in the US in the 2020 census: 331.4 million.
- 100 cars a day at one site is a guess, and it holds up: a trade magazine had 2.3 billion washes a year in 2014, which is about 100 a day for each of 62,750 sites, and about 55 a day for an automatic one ([Convenience Store Decisions](https://www.cstoredecisions.com/2014/04/08/opportunities-abound-car-wash/)).
- “About one tire a year for each car” is a guess in a follow-up. The makers expected to ship 259 million replacement tires for cars and light trucks in 2025 ([US Tire Manufacturers Association](https://www.ustires.org/newsroom/ustma-november-2025-forecast)), and 297 million vehicles were registered in 2024 (the source is in `d1.md`), so 0.9.

## What I am unsure about

- I found no count of car washes for Houston itself. 1,500 is the national rate times the people, and Dana says “if Houston is like the rest”.
- That a machine at a gas station is counted by the census as a gas station follows from how it sorts businesses, by what they mostly do. I did not look for a page that says it about car washes.

## For whoever joins the parts together

- **A fault in a shared file.** In a printed sum, a slash takes only the last word before it. “2 million / 2.5” comes out as 2 and then “million over 2.5”. It is in `math()` in `src/core/rich.ts`. The drill `math.est/pieces` prints such a line whenever it starts from homes. Brackets, `(2 million) / 2.5`, print it correctly, and that is what the lesson does.
- The follow-ups in `teasers` and `est` are where the questions of the skill that the story does not reach would go, if somebody wants more. Rates of work are only in the drills and the bank, and so are clocks, apart from the one follow-up.
