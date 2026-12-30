# F6b: eight more industries of made-up companies

## What is there

`src/finance/company/` has eight new files, each exporting one `Trade` with the name of its file, written to the shape and standard of `industrial.ts`, `consumer.ts` and `healthcare.ts`.

| File | Businesses | Its own stories | EBITDA multiple aimed at | Beta without debt |
| --- | --- | --- | --- | --- |
| `software.ts` | 19 | 7 | 15 | 1.2 |
| `services.ts` | 20 | 8 | 10.5 | 0.85 |
| `distribution.ts` | 20 | 7 | 9.5 | 0.85 |
| `restaurants.ts` | 18 | 10 | 9.5 | 0.8 |
| `media.ts` | 19 | 22 | 8.5 | 0.75 |
| `upstream.ts` | 19 | 23 | 4.8 | 0.85 |
| `midstream.ts` | 18 | 26 | 9 | 0.6 |
| `oilfield.ts` | 23 | 14 | 5 | 1.05 |

They are used through `trades.ts`, which already imports them. Nothing else has to be called. Stories that depend on what markets did carry the years in which it happened, so oil can only fall in 2015, 2016, 2019, 2020, 2023 or 2025.

## Where the numbers come from

- **All eight.** Gross and EBITDA margins, multiples and betas start from the US averages of January 2026 that NYU Stern publishes (`margin.html`, `vebitda.html` and `Betas.html` under pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile). Working capital and capital spending come from the same site through the notes in `.tmp/f6/research.md`. Each kind of business is then moved away from its average on purpose. A testing lab does not earn what a staffing firm does.
- **Software.** Private growth from SaaS Capital (median 22%), multiples from the Kroll software report of summer 2026.
- **Services.** Staffing gross margins from Staffing Industry Analysts: 26.2% in 2025, 28.1% in 2022.
- **Restaurants.** Food and pay at about a third of sales each, from the National Restaurant Association. Sales per restaurant from reported figures collected by Restaurant Dive.
- **Media.** Reported results of a large station owner for 2024 and 2025 (revenue down 15% in the odd year, EBITDA down 42%), a large billboard owner (EBITDA 47% of revenue, debt about 3.2 times), and S&P on campaign spending in 2026.
- **Upstream.** Yearly oil prices from the EIA (WTI: 65.39 in 2025, 77.58 in 2023, 94.90 in 2022, 39.16 in 2020). The Dallas Fed survey of March 2026: about $43 covers the running costs of an existing well and about $66 is needed to drill a new one. Hedging and the twice-yearly borrowing base from the Haynes Boone survey. A listed mineral owner’s 2025 results for that kind.
- **Midstream.** How acreage dedications, minimum volume commitments and percent-of-proceeds contracts work, from the 2018 annual report of a listed gatherer on sec.gov. Compression margins from the 2025 results of a listed compressor owner.
- **Oilfield.** The Dallas Fed survey of December 2026 for crews, data centers and steel, and the rig count for 2023 to 2026. That drilling fell in 2015, 2016, 2019 and 2020 and rose in 2017, 2018, 2021 and 2022 is from memory.

Names of real companies appear in none of the files. Sales per rig, truck, well or terminal are my own estimates from day rates and fees, and they are wide on purpose.

## How it was checked

A script in `.tmp/f6b/` makes 480 companies per industry (three sizes, four states of health, listed and private, 20 of each) through the real engine: 3,840 in all. Every year balances. No margin leaves its range, nothing is negative that cannot be, no `{name}` is left in a sentence, every company has at least one story, and all text passes `problems()`. I read between five and nineteen companies per industry, from the first sentence to the last story. That reading led to about forty changes, such as acquisitions whose described size could not match the price, a seller of cotton seed in Illinois, and pipelines that lost miles when their fees fell. The types compile, and the 90 tests in `test/finance/company` pass with all eight in the list. I wrote no test files of my own, because those tests go through every trade.

## What I had to decide

- **Restaurants** count food and restaurant pay as cost of goods. The published average gross margin, 32%, only makes sense on that basis.
- **Upstream beta** is 0.85 and the published average is 0.58. A number that low would give a small oil producer a cheaper cost of equity than a restaurant chain.
- **Upstream has no count of barrels a day**, only producing wells. The engine works counts out from revenue, so a year in which oil fell 18% would have shown production falling too. If `countsFor` divided the change in revenue by one plus `turn.does.price`, a daily volume would be right, and that is the first number people in this business ask for: about $0.017m to $0.021m of revenue for each barrel a day in the Midland Basin.
- **Upstream and midstream** have their own words for buying and selling assets, and the common stories about customers and prices are switched off there.
- **Random price moves (`swing`)** are small for steel, pipe, seed and gas processing. The engine leaves costs where they are when the price moves, and what these companies pay follows the price within months.

## What I am unsure about

- **2026 oil.** The EIA put the 2026 average near $87, up a third. The engine picks one to three stories for each company, so some producers show a 2026 with little growth and no reason given. A yearly price path shared by upstream and oilfield would fix it.
- **Gas prices before 2025** (about $6.40 in 2022, $2.50 in 2023 and $2.20 in 2024) are from memory. Only their direction is used.
- **A few sentences read oddly:** in about 1 story in 100, good news comes with a weaker year or bad news with a better one, because something else moved more.

## Not done

Counts of barrels a day, as above. Nothing else in the brief for these eight files is open.
