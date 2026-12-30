# D2b: drills on valuation

## What is there

`src/drills/val/`: 29 drills on six skills, 71 levels in all.

| Skill | Drills |
|---|---|
| `val.comps` | pick the peer group, fill in the comps table, find the median and quartiles, turn peers into a share price, find the peer that sticks out |
| `val.methods` | choose the right method, read a football field, build one, test a DCF against the peers, price it like a buyout fund |
| `val.precedents` | work out what the buyer paid, pick the deals that count, turn past deals into a price, judge a price above past deals |
| `val.multiples` | sort what lifts a multiple, work out what multiple it deserves, see what higher rates do, convert multiples in your head, value it on a normal year |
| `val.ltm` | choose a year or a date, build the last twelve months, line up different year ends, count a business it just bought, compare last and next twelve months |
| `val.sectors` | pick the yardstick for a business, work out what a bank is worth, price buildings by their rent, add up a group part by part, compare owning stores with renting them |

`_kit.ts` is small. It hands on the helpers of accounting and adds `times` (a multiple with the digits that the next sum needs), `clean`, `normal` and `slips`.

## A mistake in the engine, please fix it

`perShare` in `src/finance/multiples.ts` (line 206) can give a price of **$0**. It looks for the price between 0 and equity / shares. When equity / shares times shares comes out a hair under the equity, as with $1,740m over 50m shares, it finds nothing and falls back to 0. So `applyMultiple('netIncome', 87, { low: 20, high: 20 }, { stack: { basicShares: 50 } })` says $0 and not $34.80. Looking a little further than equity / shares cures it, for example `(equity / stack.basicShares) * (1 + 1e-9)`. I tried 4,686 pairs of round numbers: 188 give $0 today, and none with the wider search.

It only touches multiples of equity value (P/E, price to book) with a share count. About one draw in fifty of `val.comps/to-price` level 3 showed it, and the run on 40 seeds did not. That drill now divides by the shares itself, and its test looks at 200 seeds. Nobody else in `src` calls `applyMultiple` that way today. The file is not mine, so I left it.

## How it was checked

- `test/drills/val.test.ts` reads each question back from the page and works it out again, for 40 seeds a level. Where there is a formula, the test avoids it: a multiple is 3,000 years of cash added up, a year end is laid out month by month, and what the market pays for one part of a group is found by halving.
- Every drill has at least one answer worked out on paper, or a key written by hand where it is about sorting and matching.
- Every sum in a worked answer has to be true as printed, and forty questions in a row have to be at least 25 different ones.
- Last run, 15:27 UTC: 174 of 174 passed. The shared test passes with `DRILLS=val.` (101 of 101). No type errors in the folder.
- One run on 200 seeds a level found the mistake in the engine. After the way around it, 173 passed. The one test left out of that run is the one that counts whether a drill runs out of tries. It always looks at 80 seeds. A few sentences and one draw in `ltm` and `sectors` changed after that, so those two went through 200 seeds once more, and passed.
- 12 mistakes were put into a private copy, at least one in each skill: an average in place of a median, a cost taken off twice, months the wrong way round, a gain left in, one wrong card, one false line in a worked answer. All 12 were noticed.
- Pictures of all six skills on a phone and on a dark laptop. The script found no problem on any page. I looked at most of the phone pictures and at about a third of the laptop ones by eye. That changed four tables: with three columns to fill in, the last one lay outside the phone. `comps/table` now has two companies to finish and a third that is done, `comps/middle` level 3 shows the two ends of the range, `ltm/build` level 2 has revenue and EBITDA, and `precedents/to-value` level 1 asks for two numbers under a table.
- Of `comps` only the two changed tables were photographed again. Its other pictures are from before the last small changes to its words. On the football field, the line for today’s price runs through the price next to a bar when the two are close. That is in the shared chart.

## What had to be decided

- **A peer with a takeover bid** stays in the group at its price from before the offer, as the question bank says (`val.comps-10`). The engine `peersOf` marks such a peer as not belonging. Bids are left out of the sorting drill, so that the two never contradict each other on one page.
- Stock pay counts as a cost and is not added back. Operating leases stay out of enterprise value, except in the drill about owning and renting.
- Quartiles are those of Excel’s QUARTILE.INC, and the question says how to find them.
- The 52-week range is shown on the football field and does not count as a method.
- Past deals are put on the last twelve months. Peers can be on next year.
- A buyer’s savings do not go into the multiple on the page of past deals. They explain why it could pay more.
- A buyout fund doubles its money for about 15% a year over five years, makes 2.5 times for 20% and 3 times for 25%. Fees are left out, and the question says so.
- A one-time cost goes back on only while its month is inside the last twelve.
- Lining up year ends treats all months alike, and the worked answer says so.
- A bank’s price to book is (return less growth) / (cost of equity less growth), on tangible book from level 2 on. A bank below book is not called cheap unless its return says so.
- Leases count at 8 times the rent as the old shortcut, next to what the stores would sell for. The drill shows how far the answer moves.
- Head office comes off a group at a multiple close to the average of its parts, weighed by EBITDA.

## Facts that were looked up

- The economy grows about 4% a year with inflation: 4.7%, 4.5% and 4.2% expected for 2027 to 2029, https://www.cbo.gov/publication/63032
- Most drugs that enter testing never reach the market: 7.9% of those that started phase 1 were approved, 2011 to 2020, https://www.bio.org/clinical-development-success-rates-and-contributing-factors-2011-2020 (the number is in the full report linked there)

## What is unsure

- The multiples of the lines of business in `sectors/parts` and the sizes of made-up peers and deals are ours. They are meant to be believable and are not taken from data.
- `sectors/measure` gives one yardstick for each business. An interviewer may well accept a second one, such as a P/E for a bank.
- Which peers belong together, and which past deals count, is a judgment. Each card says why, and the clear cases were kept.
