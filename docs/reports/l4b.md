# L4b report: the six lessons on markets and credit

All six `mkts` skills have a lesson. Each one starts from a story and one question to guess at, has two things to move with a goal each, one question with fresh numbers, and ends with saying the interview answer out loud. The follow-ups after that answer cover the questions of the skill that the story itself does not reach, such as what a credit spread pays for, or why anyone would lend to a bankrupt company.

| Lesson | What the person finds out by moving something |
|---|---|
| `mkts.bonds` | A price tells you how long a bond still runs, because a buyer misses the same dollar every year. Duration is close enough for one point and off by more than a dollar at two. |
| `mkts.credit` | A company that covers its interest 2.8 times has nothing left when sales fall 10%. Start from a bad year and you lend $50m instead of $90m. |
| `mkts.equity` | What an IPO’s buyers gain on the first day and what the company raises always add up to the same amount. A convertible is cheap or expensive depending on where the stock goes. |
| `mkts.macro` | Three points on the Fed’s rate take $41m off the price of a company that earns the same. The Fed can cut and the ten-year yield can still go up. |
| `mkts.debt` | A bond that costs a point more turns out cheaper if rates go up and the money is kept. A bank’s limit can break while every bill is paid. |
| `mkts.rx` | One number, the value, decides who owns the company. Every month in court is paid for by the layer where the money runs out. |

The lessons are in `src/content/lessons/mkts/`. `_kit.ts` there passes on `~/learn/kit` and adds two small things: `times(2.8)`, which writes “2.8 times”, and `cents`, for a result in dollars and cents. The numbers come from `~/finance/credit`. Two sums are the lessons’ own, because the engine has nothing like them: the short yield curve in `macro` and the loan against the bond in `debt`.

## How it was checked

- The check for all lessons passes on the six, and passed once more with every question drawn 500 times.
- `test/learn/lessons-mkts.test.ts` (25 tests) holds the numbers worked out by hand, three or more for every play, and compares them with what the dials show. It puts every dial through its whole range and holds the sentences against the numbers there. It draws every question with numbers 40 times and works the answer out again from what the page says.
- Twelve mistakes, two for each lesson on average, were put into a copy of the lessons one at a time: a sign turned around, a wrong limit, two creditors swapped. The tests noticed all twelve.
- Each lesson was read as plain words with two sets of numbers, and looked at step by step on a phone and a laptop, one of the two in the dark.

## What I decided

- **Bonds** count one payment a year, and the lesson says that real government bonds pay twice.
- **Credit** leaves out the US limit on deducting interest, as the engine and the interview questions do. Tax is 25%.
- **Equity** assumes that the market pays $26 tomorrow whatever the price is tonight, and says so. Tax and timing are left out of the convertible, and it says that too.
- **Macro** builds its own curve: the Fed’s rate for a year, then what investors expect, plus up to half a point for waiting. The lesson calls these invented numbers. Nothing in it depends on where rates are today. It names five numbers to look up and says where (FRED has all five, for example [the VIX](https://fred.stlouisfed.org/series/VIXCLS) and [the S&P 500](https://fred.stlouisfed.org/series/sp500)). That SOFR stays close to the Fed’s own rate is from [CME Group](https://www.cmegroup.com/articles/2025/is-the-sofr-benchmark-becoming-more-volatile.html).
- **Debt** has invented terms for leaving the bond early: 4% after three years, 2% after four, then nothing. The shape is the usual one, three years or more without a call and then a premium that shrinks ([a law firm’s summary](https://carpenterwellington.com/post/call-and-redemption-features-of-high-yield-bonds/)). Loans sold to funds are shown without a quarterly check, which is what covenant-lite means ([another one](https://www.whitecase.com/sites/default/files/files/download/publications/Covenant-Lite-Quick-Card.pdf)).
- **Rx** says that the shares go to the layer where the money runs out, as the interview answer does. When the value is high enough to reach the junior bonds, it only says what they get, and does not say that they own the company. In a real plan the company could not carry the loan and all of the bonds, so the bondholders would still hold most of the shares.
- Facts that the questions already use (the first-day average since 1980, the 15% greenshoe, 180 days, the vote in Chapter 11, the curve before recessions, late 2024) are taken from `docs/reports/q4.md`, where the sources are.

## What I am unsure about

- All six say 7 minutes. The check’s own estimate is between 8.0 and 8.8, which it allows. If real people take longer, the match question in `macro`, `debt` and `rx` is the easiest step to drop.
- $5m a month for the case in `rx` is high for a company worth $220m. It includes the customers who stay away, and it makes the months easy to count.
- In `debt`, “many insurers and funds may own little or nothing below investment grade” is general knowledge. I did not look for a source.

## What is not done

Nothing from the brief is missing. Two subjects of `mkts` are only touched: an exchange offer is named and explained in a sentence and has no sum of its own, and inflation is one follow-up in `macro`.
