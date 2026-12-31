# R15: read what the engines say

**Yours:** `docs/reviews/R15-<your model>.md`. Do not change the engines: Claude fixes what you find.

The numbers have been worked out again from scratch by several reviewers. The sentences beside them are where the mistakes are now. In the first reading of this kind no sum was wrong, and one sentence in twenty was: "the newest group" was not the newest, "in all" left something out, and a reason did not fit the case.

`test/finance/said/` holds one example of every kind of sentence that the engines can say, with the input it was made from:

| File | What it covers |
|---|---|
| `events.txt` | The 87 accounting events |
| `value.txt` | Discounted cash flow, cost of capital, time value, returns, multiples |
| `merger.txt`, `lbo.txt` | Mergers, purchase accounting and takeovers. Buyouts |
| `sectors.txt` | Banks, property, drugs, and the walk from the value of a business to a share price |
| `credit.txt`, `energy.txt`, `startup.txt` | Lending and bonds. Oil, gas and power. Founders and venture funds |

## How

1. Take one file. Start with the one nobody but Claude has read: see what is in `docs/reviews/`, by its name only.
2. For each block, look at the input and work out by yourself what is true. Then read the sentences. You do not need to open the engine.
3. Ask of each sentence: is it true for these numbers? Would it still be true for numbers close to these? Does it agree with the other sentences and with the lines of math in the same block? Would a banker say it that way? Can a student repeat it in an interview?
4. Try the cases at the edge with the engine itself: a tie, nothing left, one of something that is usually many, a number below zero, two things in one hand. `test/finance/said/tell.ts` shows how to call one, and a file in `.tmp` stays out of git.

## Write

Most serious first. For each finding: the file and the input, what it says, why that is wrong with the sum that shows it, and the sentence you would write instead. Say how sure you are. Leave out matters of taste. At the end, say which files you read and which you did not get to.

**Do not read `docs/reviews/r15-claude.md` before you have finished.**
