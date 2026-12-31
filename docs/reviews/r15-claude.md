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

**A second reading.** Later the same day five new readers, Claude again, went through the 730 or so sentences that had changed, and tried hundreds of thousands of other inputs. No sum in an answer was wrong this time either. They found 168 more sentences to correct: discounted cash flow, multiples and accounting 26, oil and gas, power and mergers 54, buyouts 31, credit 33, startups and other industries 24. Only one of them stood on a page, a question about unused gift cards that could be read the wrong way around.

| What was wrong with it | How many |
|---|---|
| Not true for the numbers beside it | 63 |
| It disagreed with another line of the same answer | 38 |
| True, and not how finance looks at it | 28 |
| Clumsy, or easy to take the wrong way | 26 |
| The input made no sense, and the engine took it all the same | 8 |
| A sum in a sentence that did not come out as written | 5 |

What they saw that the first readers had not:

- **A tie.** Two choices that pay exactly the same, a promise met to the dollar, a month that breaks even, two things that move a score by the same amount. The engine has to say so, and a computer often finds a hair more or less on one side.
- **What comes after the last row.** "Nobody can say yet" was said of money that is gone the month after. Now the engine looks further and names the month.
- **A deal that has gone wrong.** Interest that nobody pays, a dividend out of an empty bank, tax on a loss. Each sentence was written for a company that does well.
- **A rule for a group, said of one of them.** Costs of a court case have no vote, a lender has no preference, and participating stock takes its money back and shares in the rest as well.
- **Walking away.** A drug that costs more than it can bring in is worth nothing and not less than nothing, because the company can stop. The value of a whole pipeline works that way now.

**While the first corrections went in,** one more mistake turned up. With a discount on one early investment and a cap on another, a very low sale paid out a little more than came in. It is fixed, and no page could show it.

**Tests.** The hand-worked cases are in the files `rare.test.ts`, `edges.test.ts` and `short.test.ts` under `test/finance/`, and among the older tests of the other areas. The lists themselves fail when an engine says something new.
