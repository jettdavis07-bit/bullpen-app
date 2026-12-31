# R15: every kind of sentence the engines can say

December 31. Eight readers, all of them Claude, none of whom had written the engines.

**What was read.** The lists in `test/finance/said/`: about 5,000 sentences and lines of math, one example of each kind, with the input behind it. The readers worked out the numbers for themselves and tried other inputs with the engines, several of them at random.

**What came out.** No sum in an answer was wrong. 233 sentences were corrected: accounting 28, mergers, banks and the walk to a share price 17, discounted cash flow and multiples 37, buyouts 29, credit 35, oil and gas 40, startups 47. Most of them belong to rare cases or to parts that no page shows yet.

| What was wrong with it | How many |
|---|---|
| Not true for the numbers beside it | 72 |
| It disagreed with another line of the same answer | 55 |
| Clumsy, or easy to take the wrong way | 52 |
| True, and not how finance looks at it | 33 |
| The input made no sense, and the engine took it all the same | 11 |
| A sum in a sentence that did not come out as written | 10 |

**What to look for when you write a new one.** These came up again and again:

- **A reason that fits one case.** "Growth slows down, so the multiple is lower" was also said of a company that shrinks. Say why only when the engine has checked that it is why.
- **First, last, newest, all, every, both.** Each of them claims something about the ones in between. Look at those as well.
- **Two stakes in one hand.** An investor can take the money back on one and convert the other, so the sentence has to name the stake.
- **Two numbers that look the same.** "The cap would give a higher price, $0.697" next to a price of $0.697. Write as many digits as it takes to tell them apart: `prices` and `amounts` in `src/finance/startup/words.ts` do that.
- **Nothing left.** A computer leaves a crumb where the answer is zero, and a share of a crumb can come out at 989,560%. Count less than half a dollar as nothing.
- **The start.** The lowest point of a year can be the day before it begins.
- **What the reader does next.** "Waiting leaves only 9 months" is true and sounds like six months lost. Counted from today it is two.

**While the corrections went in,** one more mistake turned up. With a discount on one early investment and a cap on another, a very low sale paid out a little more than came in. It is fixed, and no page could show it.

**Tests.** The hand-worked cases are in `test/finance/credit/rare.test.ts`, `energy/rare.test.ts`, `startup/rare.test.ts` and `deals/short.test.ts`, and among the older tests of the other areas. The lists themselves fail when an engine says something new.
