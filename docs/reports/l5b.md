# L5b report: decline, pipelines, loans against wells, and power

`energy.decline`, `energy.midstream`, `energy.finance` and `energy.power` each have a lesson of nine steps. With the five of L5a, every `energy` skill has one now. Each starts from a story and one question to guess at, has two things to move with a goal each, a short scene, one or two more questions, and ends with saying the interview answer out loud. Between the story, the questions and the follow-ups, all 21 interview questions of the four skills come up.

| Lesson | What the person finds out by moving something |
|---|---|
| `energy.decline` | A shareholder wants all $1bn of EBITDAX paid out. One well loses 65% in a year, and the whole company 30%, so standing still costs $600m. To pay out $700m it would need older wells. After that: a falling decline rate can mean that nobody drills any more. |
| `energy.midstream` | You try to break the payout of a pipeline with the oil price, and nothing happens. Take away 12% of the barrels and it breaks. Then you cut the payout until a yield of 10% makes sense, and see what the price expects. |
| `energy.finance` | Oil falls 19% and the limit on the loan falls 25%. A dollar of land closes a dollar of the gap, and a dollar of flowing wells closes only 50 cents, because the limit comes down with them. |
| `energy.power` | You run a gas plant for one day. Running all day leaves $39,000, and the right rule leaves $106,500, most of it from three hours in the evening. Then three companies, each with its own dial: new lines, the price of gas, interest rates. Expensive gas turns out to be good for the gas plant. |

The numbers come from `src/finance/energy/`: `decline`, `metrics`, `midstream`, `rbl`, `reserves`, `assetdeal` and `power`. `_kit.ts` was used as it is.

## How it was checked

- The check for all lessons passes on the four, and passed once more with every question drawn 500 times.
- `test/learn/lessons-energy-2.test.ts` (23 tests) holds the numbers worked out by hand, three settings or more for every play, and compares them with what the dials show. It puts every dial through its whole range and holds the sentences against the numbers there. It draws every question with numbers 40 times and works the answer out again from what the page says, and it does the sums in the follow-ups again.
- Twenty-four mistakes were put into a copy one at a time: a cost that is too low, a gap measured from the wrong number, "more" and "less" swapped, a card in the wrong bin. The tests noticed all of them.
- Each lesson was read as plain words with at least three sets of numbers, and looked at step by step on a phone and on a laptop in the dark. All eight plays were also looked at on a phone with the goal met, when the panel is at its tallest.
- What that changed: the chart of the single well has eight bars, because eleven were laid on their side and ran off the phone. A sentence in `finance` said that wells "closed $80m of the gap" when the gap was only $60m. It now says how much they helped.

## Please look at this: typing beside a dial can break a page

A person can type a number beside a dial, and `commit` in `src/ui/controls.tsx` passes it on without rounding it to a stop of the dial. A play that looks up year 3 in a list then gets year 3.7. I tried this on all 135 plays there were at 20:05 UTC, in a copy, and ten do not hold up. In `acct.debt` I typed 3.7 in the browser, and the page said "Something broke on this page".

- The play throws an error, and the page breaks: `acct.debt` step 3, `desk.docs` step 3, `desk.excel` step 5, `energy.price` step 5, `fit.behav` step 4, `lbo.exit` step 8, `val.ltm` step 6.
- A result has no number, or a sentence says "undefined": `energy.basics` step 3, `math.cagr` step 5, `math.pct` step 3.

Rounding to the nearest stop inside `commit` would fix all ten at once. My own well dial had the same fault, and I rounded it inside the lesson. My test types 300 odd numbers into each of my plays.

## What I decided

- **All numbers are made up**, and the first screen of every lesson says so. No company has a name. The places are real: Eagle Ford, West Texas, DJ Basin, Texas.
- **Decline** uses one curve: 65% in the first year, and slower after that. Fourteen years of such wells lose 30% together in the first year without new ones, then 19% and 15%. Interest and tax are left out, and the lesson says so.
- **Midstream** treats all costs of the pipe as fixed. The lesson says that distributable cash flow is also called DCF, because a student who hears that in Houston will think of the other one.
- **Finance** uses the bank’s price of 10% below the market and a loan of 60% of the flowing wells, as the engine does. Costs per barrel are set so that every $5 on oil moves the limit by $40m. That the bank takes 50 cents off the limit for each dollar of wells sold is an assumption, and the play says it as a rule of this loan. The land counts for nothing with the bank, because nothing has been drilled on it.
- **Power** has one Sunday in eight blocks of three hours. Starting and stopping cost nothing in the play. The question with numbers later on says that starting up has to be paid for. The utility owns wires only, as it does in the part of Texas where customers choose who sells them power.
- In the second play of `power` the utility’s profit does not move with interest rates, because customers pay its interest. The spoken answer says what does happen: new debt costs more until the regulator agrees to a higher return.

## Where the facts come from

- What a home uses: 10,791 kWh in 2022, or about 900 a month: [EIA](https://www.eia.gov/tools/faqs/faq.php?id=97&t=3).
- Power below zero in West Texas on a mild day in April 2026: [EnergyNow](https://energynow.com/2026/04/us-power-and-natgas-prices-turn-negative-in-texas-and-california-as-mild-weather-cuts-demand/). Across the country in about 4% of all hours, and in more than 25% in the Permian Basin: [Berkeley Lab](https://www.osti.gov/biblio/1846172).
- The cheapest hours are around midday and the most expensive in the evening after sunset: [Modo Energy on Texas in 2024](https://modoenergy.com/research/ercot-power-prices-2024-energy-arbitrage-ancillary-services-hub-load-zone-west-north-south-houston-panhandle).
- Texas pays plants for the power they make, the state sets the rates of the wires, and the price is capped at $5,000 a megawatt-hour: [Texas House Research Organization](https://hro.house.texas.gov/pdf/focus/gridreliability.pdf). The cap is why a follow-up can say "a hundred times".
- Longer wells need land side by side, and producers buy each other for it: [a news report](https://finance.yahoo.com/news/shale-wells-grow-longer-buyouts-153036148.html). They cost less for each foot: [Journal of Petroleum Technology](https://jpt.spe.org/the-trend-in-drilling-horizontal-wells-is-longer-faster-cheaper).
- How fast shale wells fall, borrowing bases, asset deals, DrillCos, minimum volumes, partnerships and contracts in bankruptcy: the sources in `docs/reports/q5.md` and `f4.md`.

## What I am unsure about

- **Two one-mile wells at $6m against one two-mile well at $9m** saves 25%. The numbers are those of the interview question `energy.finance-04`. The Journal of Petroleum Technology gives 15% to 20% for longer wells in general. If somebody changes the question, change the lesson as well.
- The solar farm is paid at noon, when power is worth nothing. As far as I know, some real contracts let the buyer switch the farm off in such an hour. I did not look for a source, and the lesson does not go into it.
- That a neighbor pays more for land that fits is well supported. How much more is not, so the lesson gives no number.
- All four say 7 minutes, and the check’s own estimate is between 7.7 and 7.9. If real people take longer, the easiest steps to drop are the sort question in `power` and the order question in `midstream`.

## What is not done

Nothing from the task is missing. DrillCos, partnerships, tax equity and the difference between buying wells and buying a company are follow-ups to the last question and have no play of their own.
