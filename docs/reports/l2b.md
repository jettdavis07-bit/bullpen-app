# L2b report: the six valuation lessons

All six `val` skills have a lesson. This page covers `val` only.

| Lesson | The story | What the person finds out by moving something |
|---|---|---|
| `val.comps` | A family with 1,200 school buses, and a ride app on the comps page | One company far away moves the average a lot and the median hardly at all. The family gets its $300m by proving more EBITDA, because no peer trades high enough. |
| `val.methods` | A maker of garage doors, valued four ways before a board meeting at five | The usual order of the methods changes when the market goes up. One point on either input of a DCF is enough to bring it back to the others. |
| `val.precedents` | Two companies that deliver water to the same offices | A 35% premium has to be paid for with $21m of savings every year. |
| `val.multiples` | Two chains of day care centers with the same EBITDA | Growth does nothing for a multiple until new money earns more than investors want. When they want more, the fast grower loses the most. |
| `val.ltm` | A pool company whose year ends in March | The new quarter goes in and the same quarter of last year comes out. A peer with another year end can look a full turn too expensive. |
| `val.sectors` | A bank, warehouses, a gold mine, software and a pizza chain | A bank is worth its book when it earns what investors want. With a terminal value, a mine is worth $400m however little gold is left. |

The lessons are in `src/content/lessons/val/`. `_kit.ts` there only passes on `~/learn/kit` and a few helpers. The numbers come from `~/finance/multiples`, `sectors`, `field`, `tvm` and `returns`. The buyout price in `val.methods` is the lesson’s own short sum, on the numbers of a fund’s plan that are written next to it.

## How it was checked

- The check for all lessons passes on the six.
- `test/learn/lessons-val.test.ts` (33 tests) holds numbers worked out by hand, three or more for each lesson. It puts every dial through its whole range, alone and together with the others, and holds each sentence against the numbers there. It draws every number question 40 times and works out the answers from what the page shows. It also makes the axis of every chart at every setting, for the reason below.
- Fifteen mistakes were put into the lessons one at a time, such as a premium on the debt, two years in the wrong order and a goal that accepts too much. The tests noticed all fifteen. A sixteenth change was no mistake after all, because the goal still accepted only the one right setting, so I do not count it.
- Each lesson was read as plain words with two sets of numbers, and looked at step by step on a phone and a laptop, one of the two in the dark. The picture helper only turns dials to the end, so I also took a picture of every goal being reached on a phone. The results and the sentence under them stay in view each time.

## What I decided

- **The DCF in `val.methods` is one line**: next year’s cash, growing at one rate forever. The lesson says that this is its shortest form.
- **The fund sells at what the market pays today.** So its bar moves with the market, and it stays at the bottom in every market the dial can reach.
- **Savings are valued at the company’s own multiple before the deal**, 10x, and before the cost of getting them. The lesson says the buyer still has to pay for the work.
- **The two chains in `val.multiples` differ in growth and in the return on new centers only.** Depreciation is a fifth of EBITDA and tax is 25% at both. That gives 8.0x and 15.0x exactly. EBITDA is next year’s, as in the engine.
- **The formula for price to book comes last.** The dials show what it does, and it is written out once, under the spoken answer, with the numbers of the story.
- **The mine’s terminal value has no growth.** That way the wrong answer is the same $400m at every setting, which is easier to remember than the size of the mistake. The interview question uses 2% growth.
- **The lessons do not try to cover all 45 interview questions.** They prepare for the most asked ones and give the words for the rest. Companies with no profits, sum of the parts, a small private business, normal years for a steel maker and where to look numbers up are left to the questions and the drills.

## Looked up

The size of a control premium, “often between 20% and 40%” in past US deals: [Acquisition Premia, University of Bologna](https://cris.unibo.it/bitstream/11585/947073/3/Acquisition_Premia.pdf). It quotes a study with an average of 40% in the US, and finds 28.5% on average in its own 403 deals from 2007 to 2015, most of them in North America.

## For whoever joins the parts together

- **A line chart that is flat except for rounding crashes the page.** In `val.multiples` the line is 8x at every growth rate, and the values differ by 0.000000000000001. `axis` in `src/ui/charts/scale.ts` only sees a flat line when the lowest and the highest value are exactly equal, and then `ticks` in `src/core/num.ts` runs until the browser gives up. The page says “Something broke on this page”. I round the values in my lessons. The better place is `axis`: treat a gap that is tiny next to the values as no gap. The check for all lessons cannot see this, because it draws nothing. I went through the charts of every lesson that was there at 15:09 UTC, 89 plays at up to 1,500 settings each, and found no other. I did not go through the models or the drills.
- **Chart axes can print a rounded label.** With steps of 2.5, `tickText` in the same file writes 13x next to the line for 12.5x. You can see it in `val.multiples` with new centers at 24%.
- The glossary has no entry for EBITDAR, so `val.sectors` explains it in a sentence.

## What I am unsure about

- **Time.** All six say 7 minutes, which is the most the check allows. Its own estimate is between 6.9 and 8.7. Nobody has timed a real person.
- Nobody has seen these on a real phone. The pictures come from a browser with a phone’s size.
- `val.sectors` puts five industries on ten pages. The pizza chain gets one card and one explanation. If people get that card wrong, it needs a page of its own.
