# D6b: drills for the business, the price, the measures and the NAV

## What is there

34 drills in four files in `src/drills/energy/`, 62 with their levels counted. Together with the five files in `d6.md` that makes 70 oil, gas and power drills, 141 with their levels.

| Skill | Drills | What they train |
| --- | --- | --- |
| `energy.basics` | 8 | who does what and what each part lives on, a barrel of oil against a barrel of gas, working interest and royalty, what a refinery keeps, a lower price in the profit, why drillers get hit twice, the first month of a well, the basins |
| `energy.price` | 8 | what moves oil and what moves gas, swaps, collars and floors, the slope of the strip, a year that is half hedged, gas that is stuck, a lender's limit, storing a barrel, a view on oil said out loud |
| `energy.metrics` | 8 | what the X puts back, dry holes under both sets of rules, five multiples, the price of a flowing barrel, the netback, a lower price through three statements, the ceiling test, what it takes to stand still |
| `energy.nav` | 10 | what goes in and what stays out, from the wells to one share, the order of it, cash that fades, a higher rate, wells that wait their turn, which oil price for which job, a NAV that disagrees with the market, a small fall in oil, one to say out loud |

`_kit.ts` has what all nine files share: `producer(rng)` ("an oil producer in the Bakken", never a company name), prices for a barrel, money, and cards that are drawn so that no pile is empty.

## How it was checked

- Four tests, `test/drills/energy-basics`, `energy-price`, `energy-metrics` and `energy-nav`. Each question is read back from the page and worked out again without the engine. Sorting, matching and ordering have a key written by hand.
- One question of each of the 62 levels was worked out on paper from the printed page, before looking at what the drill says.
- 41 mistakes put in on purpose, about ten for each file. The tests noticed all of them.
- The shared test with 300 seeds.
- All of them were measured on a phone. No table is wider than the page.

## What it found

- `nav/inventory` 2 kept a rounded number in one blank, so the exact answer was a little off. It takes the exact one now.
- `nav/order` could leave out the last step, and then nothing said that the answer is for one share.
- `nav/inventory` 3 could print two values and a gap that did not add up in the last digit. It draws other numbers now.
- A question about news for the oil price had labels that were too long for a phone.
- In every topic, large whole amounts in a table printed with cents ("$45,000.00"). They print without them now.

## What had to be decided

- **Royalty and tax.** The owner of the minerals pays none of the costs. Production tax is taken of what is left after the royalty.
- **Decline.** The NAV drills let cash fall by the same percentage every year, so that one division gives the answer. The questions say so, and the answer says that real wells fall faster at first.
- **10%.** The rate of a reserve report. The questions name it each time.
- **Undrilled wells** are counted at the end of the year in which they are drilled, and the haircut comes after discounting.
- **Barrels of gas.** Six thousand cubic feet make one boe by heat, and the drills keep saying that the price is another matter.

## Not sure

- The strip and the differentials are made up at sizes that were normal in 2025. If prices move a lot, `price/view` still works, because it gives the prices in the question.
- `price/moves` asks what "usually" happens. Somebody who trades oil could argue about one card or another.
