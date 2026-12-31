# Blind check: startup engines, forecast, tie-out, and the made-up companies

Part r13-claude-startups. Files: `src/finance/startup/`, `src/finance/forecast.ts`, `src/finance/tieout.ts`, `src/finance/company.ts` and `src/finance/company/`.

None of the choices in "Finance, our way" would embarrass somebody in an interview.

The arithmetic is very good. Cap tables, sales, statements, forecasts and ratios agree with my own versions almost everywhere. What is wrong is mostly in the sentences about made-up companies, and those are shown in the deal simulator today. "Fresh N" below is the mandate that `fresh(N)` in `src/deals/engine/mandates/fresh.ts` makes up.

## Met in the app today

### 1. `company/peers.ts`, `peersOf`: size counts against one company and not against the others

One company in the list is a wrong answer because of its size: "Its revenue is $2.31bn, 16 times what this company has. Large companies trade at higher multiples ... so its multiple does not carry over." It gets this from eight times the revenue. The other companies in the same list are never tested for size, and some of them are just as large and count as right answers.

- Fresh 4, Ouellette Attachments, revenue $144.8m. Garrity Truck Bodies with $1,191m (8.2 times) is right. Holcomb Electric Group with $2,307m (15.9 times) is wrong.
- Fresh 21, Evenrow Software, revenue $56.2m. Loomgate Data Systems with $934.7m (16.6 times) is right. Backstay Data Protection with $736.4m (13.1 times) is wrong. The smaller one is out for being too large.
- Fresh 17, Tisdale Air Conditioning Supply, revenue $46.5m. Ashmont Electric (20 times) and Tolliver Roofing & Siding Supply (17 times) are right, Santoro Produce (27 times) is wrong, and Satterfield Provisions, which sells food too and is 45 times as large, counts in the median.

In 98 of 200 fresh mandates a right answer (the same business, or one that earns its money the same way) has eight times the revenue or more. In 48 of 200 the same question has a right one and a wrong one of that size, and in 11 of 150 the right one is the larger of the two. By hand: in the studio deal Avila Movie Company (11 times) is a right answer, in the rival deal Sandglass Workforce (9 times). Companies that are only in the same industry count in the median too: bolts has Kestrel Ridge Oil Company with $5.9bn (84 times) in the median, gifts has Lanternly Bank Technology (20 times) in and Cairnwell (45 times) out, name has Heron Crossing Bedding (15 times) in and Haupt Naturals (27 times) out.

Right: one limit for all of them. A company above it does not belong, whatever it sells, or size is only a remark on every one of them. `deals.ts` does it that way: every past target of more than six times the revenue gets the remark, with no exception in 158 mandates.

Shown in the step `pitch.peers` of the deal simulator (`src/deals/engine/stages/pitch.ts`), where the student picks the companies that belong and then reads these sentences. A student who learned "too large, leave it out" from one line is marked wrong for using it on the next. Certain.

### 2. `company/buyers.ts`, `strategic`: "has no subscriptions of its own" about a company that sells subscriptions

The sentence "It is in a similar line of work and has no X of its own" puts in what the seller sells and never looks at what the buyer sells.

- Rival deal, buyer b4, Evenrow Systems: "It is in a similar line of work and has no subscriptions of its own." Its own segments are Payment processing $963.1m, Subscriptions $459.3m, Screens and card readers $185.6m.
- Fresh 90, Merritt Pump Works: Kestrel Bluff Process Fittings "has no pumps of its own". The same card says that it "makes sanitary pumps and valves for dairy plants and breweries". It has a segment Pumps of $79.2m.
- Fresh 50, Rosterfield Legal Software: Ledgerwell Field Systems "has no subscriptions of its own". Segments: Subscriptions $229.8m, Payment processing $73.6m, Leads and advertising $36.3m.
- Fresh 97, Evenrow Security: Slatebox Data Protection "has no subscriptions of its own", with a segment Backup subscriptions of $709.6m out of $886.3m.
- Fresh 21, Evenrow Software: Lanternly Software "has no licenses of its own", with a segment New licenses of $122.6m.
- Fresh 37, Marsh Bluff Environmental Labs: Eastbrook Safety Labs "has no tests of its own", with a segment Safety tests of $963.4m.
- Fresh 123, Satterfield Surgical Instruments: Sycamore Prairie Orthopedic "has no surgical instruments of its own", with a segment Surgical tools of $59.5m.

37 of 300 fresh mandates have at least one of these for subscriptions, licenses or tests alone. Right: compare with `segmentsOf` of the buyer before saying it, or name the seller's business ("sells nothing to law firms") in place of the kind of product. Shown as "Why it would buy" on the buyer's card. Certain.

### 3. `company/buyers.ts` and `company/deals.ts`: another line of work is called a similar one, or nothing is held against it

Both files ask only whether the two businesses have the same `kind`. The peers page asks `sharedBy` in `alike.ts`, which gives null for these pairs, and there the student learns that such a company is "in the same industry and a different line of work".

Buyers, "It is in a similar line of work":
- Candles deal, buyer b3, Alcott Bedding (mattresses and pillows) for a maker of scented candles.
- Fresh 1, Lindgren Metals (cuts and sells steel): Gentry Chemicals (soaps and solvents) and Delgado Farm Supply (fertilizer).
- Fresh 3, Novak Paper Company (paper towels): Seward Distributing Group (beer).
- 36 of 150 fresh mandates.

Past deals, where `careful` is null, so the page shows no remark and the deal goes into the range like any other:
- Fresh 1: Satterfield Solvents & Chemicals 9.1x, Rushford Chemicals 19.1x and Bascom Chemicals 9.7x, which sell soaps, solvents and acids, for the steel company.
- Candles deal: Chadbourne Mattress Company at 6.4x.
- Studio deal (sound stages): Hendry Learning, which prints school workbooks, at 10.5x, and Ledbetter Brothers Audio, which makes podcasts, at 11.1x. The peers page of the same deal calls a workbook publisher a different line of work.
- 81 of 538 targets without a remark, in 44 of 200 fresh mandates.

Right: use `sharedBy` in both. Certain.

### 4. `company/earnings.ts`, `earningsOf`: a cost "happened once" when it happened before

"It happened once, there are bills for it, and the years before had nothing like it." The add-back is accepted in full. The generator's own history of the same company has a one-time cost in an earlier year too:
- Fresh 80, Jobtrail Systems: $1.8m in 2025 and $1.6m in 2026.
- Fresh 47, Rowland Janitorial Supply: $2.0m in 2024 and $4.8m in 2026.
- `makeCompany(661502, { listed: false, size: 'small' })`: 0, 0, 2.4, 3.8.

2 of 150 fresh mandates, 1 of 400 random companies. A one-time cost that comes back every second year is the classic add-back that a buyer refuses, so this teaches the opposite of what an interviewer wants to hear. Right: when an earlier year has one, either accept less and say why, or leave out the words about the years before. `src/deals/engine/base.ts` adds "The years before have nothing like it." to the same item. Certain.

### 5. `company/peers.ts`, `fair`: "on the low side" for a multiple above what the business is worth on the next page

Fresh 4: "Its expected growth of 5.8% and EBITDA margin of 12.4% are below what this company has, so 12.5x is on the low side" (Garrity Truck Bodies). On the next page `worthOf` puts the company at 11.2x. Fresh 34: 14.6x "is on the low side", and the business is worth 10.9x. The other way round, fresh 11: "would usually trade below 8.8x" (Tolliver Plastics), and the business is worth 9.5x.

More than 5% apart in 40 of 200 fresh mandates for "on the low side" and in 6 of 200 for "below". The largest was 1.52 times. The reason: the sentence looks at growth and margin only, and the multiple also has the line of work and the size in it. Right: say it only when the multiple from `worthOf` bears it out, or say what else is in the peer's multiple. Certain that the two pages disagree, a matter of taste how to mend it.

### 6. `company/buyers.ts`, funds: "which lets it pay more than other funds", and another fund can pay more

A fund that already owns a company in the industry gets the words "It would join the two and save about $500,000 a year, which lets it pay more than other funds." In 41 of 204 mandates the patient fund in the same list has the higher `most`, because it asks for 15% a year and not 20%.
- Fresh 8: Sextant Hill Partners at most $90m with these words, Lantern Rock Capital at most $92m.
- Fresh 15: Whitethorn Partners $198m, Orchard Wharf Partners $200m.
- Fresh 19: Millrace Capital $90m, Sextant Hill Partners $93m.

The gap is 2% in the middle and 6% at most. The game uses the same limits, so the sentence points the student at the wrong bidder. Right: "which lets it pay more than it could for this company alone". Also "It moves slowly and rarely wins an auction on price" for the fund that has the highest limit of all six buyers in fresh 119 (Tollhouse Equity Partners $205m). Certain.

### 7. `company/peers.ts`: debt of "5x" is a right answer and a reason to leave a company out

The page says to take out a company with "debt of five times EBITDA or more". Peers with 4.95x to 4.99x are kept and shown as 5x. Fresh 26 and 27, 2 of 150 mandates (Plover Harbor Concrete 4.99x, Culpepper Baking Equipment 4.99x), 14 of 3,200 peers. Right: compare the rounded number, or draw the line where nothing rounds to it. Certain, rare.

Close to it: one company is left out because its gross margin is too different, while a kept one from another line of work is further away. 63 times in 400 companies, for example Dunning Baby Company (36%): Bexhill Skin Products with 56% is out, Haupt Home Fragrance with 61% is in. Likely.

## Not met in the app today

### 8. `startup/exit.ts`, `sellCompany`, `breakPoints`, `exitCurve`: a SAFE gets too much while preferred takes its preference

Founders 8m common shares. Series A 2m shares for $5m, 1x, not participating. SAFE $0.5m at a $10m post-money cap.

| Sale | Engine pays the SAFE | Right |
|---|---|---|
| $15m | $617,284 | $500,000 (its money back) |
| $20m | $925,926 | $750,000 |
| $24m | $1,172,840 | $950,000 |
| $26m | $1,296,296 | $1,050,000 |
| $30m | $1,500,000 | $1,500,000 |

At $20m the Series A takes its $5m and does not convert. $15m is left. The standard post-money SAFE leaves out of its count, by name, preferred shares whose holders take a preference and not their part as common shares. So the count is the founders' 8m and the SAFE's own shares, the SAFE is 5% of it ($0.5m over $10m), and 5% of $15m is $750,000. The engine still counts the 2m preferred shares, which gives the SAFE more shares than the paper does. It already leaves out other SAFEs that take their cash and the unused pool, and forgets the preferred.

`breakPoints` has the SAFE converting from $13.1m, right is $15m. From $26.32m on, when the preferred converts too, both agree. The same comes out of `applyAll` and `holdingsOf`. In 2,400 random sales with SAFEs next to preferred stock 70 differ from mine, all for this reason. Drills sell a company with founders and one SAFE only, so nobody meets it today. Certain. Source: the definition of Liquidity Capitalization in the post-money SAFE, copy at https://innovation.caltech.edu/documents/5785/Postmoney_Safe_with_Valuation_Cap.pdf.

### 9. `forecast.ts`, `nextYear` with `extra.wroteDown.inventory`: below EBITDA

It goes into `is.writeDowns`, so EBITDA does not move. The handbook says that a write-down of goods for sale goes in cost of goods sold and lowers EBITDA. With revenue 100, gross margin 40% and a write-down of 5: right is cost of goods sold 65 and EBITDA lower by 5. The engine leaves cost of goods sold at 60 and EBITDA as it was. Pre-tax income, tax, cash and the balance sheet are right. No company turn uses it (`writesDown.stock` is in the types and nowhere else), so it is not met today. Certain against the handbook.

### 10. `startup/unit.ts`, `customerValue`: words about payback, and a tail that says the opposite of the data

- `{ pays: 20, serve: 10, leaves: 0.1, cost: 200 }`: "0.5x the $200 it costs to win one, and the money is back after 20 months". A customer is worth $100 in all, so the money never comes back. `slowPayback` is null, which is right. The same with cost 100, where the value is exactly the cost.
- `{ pays: 50, serve: 10, leaves: 0.04, cost: 100, group: [1, 0.6, 0.55, 0.55] }`: nobody left in the last month, and the engine gives the months after it no value at all: "A real group gives only $108, because its customers leave faster than 4% a month." With `[1, 0.6, 0.55, 0.545]` it says "A real group gives $2,484, because its customers leave more slowly than 4% a month." Half a point fewer customers makes the group worth 23 times as much, and 45.5% of it left in three months. Right: a last month in which nobody left must not give less than one in which somebody did. Take the yearly pace of the group, or a floor such as `leaves`, for the months that nobody has seen, and compare the pace of the whole group with 4%.

The drills use the value, the ratio and the payback. They do not show these words, and none passes `group`. Certain.

### 11. `startup/runway.ts`, `forecast`: "It makes money from the first month" for a company that runs out of money

`{ cash: 2, sales: 0.3, growth: 0, costs: 0.2, serving: 0.2, hires: [{ month: 6, people: 10, each: 0.02 }] }` gives "It makes money from the first month.", `alive: true` and `needs: 0`. It also gives `outIn: 19`, and the cash ends at minus $2.76m. 14 of 600 random plans lose money again after the first good month. Right: `alive` is false when `outIn` is not null, and the sentence has to say that it loses money again from month 6. No drill or lesson passes `hires`. Certain.

Also `change.price` raises the cost of serving by the same part as the price, because serving is a part of sales. A higher price costs nothing more to deliver, as `bridgeEbitda` itself says. Not used in the app. Likely.

### 12. `startup/exit.ts`, `compareOffers`: misses a crossing at low prices

A: $7.536932880524546m at $16.911079147830606m pre, 1x participating, capped at 3x. B: $8.139465126674622m at $23.83411193266511m pre, 1x. The engine says "B leaves the others at least as much at every price". At a sale of $8m, A takes its $7.54m and 31% of the rest and leaves $0.32m, and B takes everything. The two cross at $9.495m. 3 of 399 random pairs.

Alder $4m at $16m pre, participating, capped at 2x, against Birch $5m at $20m pre, 1.5x: "Birch leaves more above that" ($21.5m). From $40m on both leave the same. Not used in the app. Certain.

### 13. `startup/captable.ts`: words

- Founders 8m shares, seed $2m at $8m pre, Series A $5m at $15m pre with a 10% pool and `proRata: ['Fund']`: "Puts in $1m more to keep its part of the company. In all, 20% becomes 18%." The right to take part keeps its part of the new money, and the pool still dilutes it. No drill uses `proRata`.
- "The round is priced below the cap, so the cap does nothing" when the pre-money value ($8m) is above the cap ($7.5m) and a 15% pool pulls the price of a share ($0.75) below the cap price ($0.865). The 666,667 shares are right.
- "The cap is post-money, so that is 10% of the company before the new money" when the round also makes the pool larger before the money. Founders 9m, pool 1m, SAFE $0.5m at $5m, Series A $4m at $12m pre with a 15% pool: the SAFE has 1.11m of the 12.64m shares that the $12m is spread over, which is 8.8%. It is 10% before the new money and the larger pool. The shares are right.

Certain. None of these sentences is shown.

### 14. `company/turns.ts` through `storyOf`

- "EBITDA fell ... mostly because ..." when the reason it names is less than half of the fall. 237 times in 3,300 companies. `industrial-mid-listed-troubled-i` 2026: sales 40%, overhead 37%, gross margin 23%.
- `industrial-mid-listed-steady-1a0` 2025: "Capital spending went up to $63.2m" after $72.4m the year before.
- `consumer-mid-listed-troubled-1fs` 2025 and `consumer-small-private-stretched-28`: the costs jumped and prices were fixed, and then "Gross margin stayed at 16%".
- `upstream-small-private-strong-c2` 2023: "at 1.1x EBITDA it weighs no more than before", from 1.08x to 1.15x.
- `software-small-listed-strong-n3` 2025: "It bought back $14.8m of its own shares in 2025, far more than in the years before", after $15.4m two years earlier. 4 of 110 such sentences.

`storyOf` is not used outside `src/finance`. Certain.

### 15. `company/cases.ts` through `forecastOf(c, 5, 'downside')`

"Revenue falls 8.6% in the first year and stays flat in the second." For companies whose base case still shrinks in the second year it falls again. `healthcare-mid-listed-troubled-4u`: 1% more, `midstream-mid-listed-troubled-4u`: 1.5% more, and 5.5% more in the worst case. 342 of 1,146 such sentences, 255 of them by 1% or more. The numbers are right. Not used outside `src/finance`. Certain.

### 16. Smaller things

- `earningsOf`, lawyers of $0.1m: "Part of it was for this sale", and nothing is accepted. 92 in 400 companies. `base.ts` works around it. Certain.
- `peersOf`: "better than here" or "below" when growth or margin is the same number on the screen (38 of 3,200 peers), "keeps less" with the same margin shown (5). Met today, rare. Certain.
- `earningsOf`: "The plan is to run two shifts with fewer people" at software, media and restaurant companies (fresh 70, 97 and 145, and the rival deal). Met today. A matter of taste.
- `pastDealsOf`: "It is more than three years old" stands on deals of 3.5 to 4.5 years. 64 of 132 of them are more than four years old on the day the page is written (fresh 2, Pecan Bend Boat Works, November 17, 2022, read on April 14, 2027), and a deal of 3.0 to 3.5 years gets no remark at all. Right: give the real number of years, and start at three. Met today. Certain, small.
- `warningsOf`: "It loses money in 2024" when net income is zero up to rounding error, minus 0.00000000000002 (12 in 1,980 companies, for example `industrial-large-private-troubled-215`). Not shown. Certain.
- `customersOf.say`: "Commercial insurers 57% ... and Medicare 27%. Those rates are negotiated every few years." Medicare sets its own rates and negotiates with nobody. About 9 in 300. Not shown. Likely.
- `ownerOf.why`: "Debt is 1.1x EBITDA ... It has to put in more money" for `makeCompany(763412, { listed: false, size: 'small' })`. Not shown for the companies of families and founders that the deals use. Likely.
- `storyOf` prints "$997,383.7" (`healthcare-small-private-steady-kp`). Certain, not shown.
- Payers' revenue in `customersOf` differs from share times revenue by $0.1m (76 of 1,500). Rounding.
- `ventureMethod` without dilution still says "and later dilution". `orderProfit` says "the most you can pay for ads" when nothing is left. `costToWin` gives $0 for a channel that won nobody, where there is no answer. Captable words: "0m shares", "Nothing is earned for 0 months". Not shown. Certain.
- `nextYear` accepts a purchase below net assets (goodwill of minus 3) and a goodwill write-down larger than the goodwill. No caller does this. Certain.
- Two SAFEs with only a discount and too little money in the sale: the engine pays 1.0151 and 0.4831, the paper gives 0.9846 and 0.5136 at $1.498m. The engine says itself that it simplifies here.

### 17. Not my file

`src/deals/engine/base.ts` says of the funds "It has to borrow about half of the price". The engine's own plan borrows over 60% or under 40% of it in 49 of 150 fresh mandates, and by hand in the studio deal, where Whitethorn Partners borrows 71% and Plumb Line Partners 73%. Met today. Certain.

## What I compared

My own versions were written from the types and the rules before the engine was run on the same input.

- Cap tables: 1,500 random ones with 2,921 priced rounds (SAFEs before and after the money, caps, discounts, notes with interest, pools made before and after the money, average and full ratchet protection). No difference. Five down rounds are refused by the engine where the ratchet drives the price to zero, and it is right to refuse. The two examples of the Y Combinator user guide come out to the share. By hand: leaving before the cliff, after 18 and 60 months, options going back to the pool, grants, a most favoured SAFE that takes later terms, and what the engine refuses.
- Sales: 2,400 with preferred stock and 2,400 with preferred stock and options, against every combination of who converts. No difference. 2,400 with SAFEs next to preferred: finding 8. 2,400 with SAFEs and options: only the last line of 16. 240 sets of break points with 930 points, all real. 4,389 values of `compareOffers`, all right.
- Funds: 17 inputs and 400,000 draws of the odds. The engine has no hurdle, no catch-up and no fee on invested money, so there was nothing to check there. Customers, orders, groups and valuation: about 60 inputs. Runway: 600 plans, 400 for `growthNeeded`.
- Statements: 400 companies and 1,415 years of `nextYear` and `forecast` line by line against my own, and 500 forecasts with purchases, sales, write-downs, new shares and rounding. Everything balances and carries forward.
- Made-up companies: 3,828 years of ratios and 2,838 bridges of EBITDA. All right. Return on equity leaves preferred stock and its dividends out, which is the usual way. 7,648 warnings read by pattern. 1,320 outlooks: the differences add up to the change in EBITDA and in cash. 660 listed companies: diluted shares, EV and P/E right. 4,400 companies looked at for margins, days, debt and multiples by industry: nothing implausible.
- Stories: 3,300 draws (some of them the same company twice), 11,319 claims about revenue, margins, EBITDA, debt, interest and days and about 4,000 more about purchases, sales, new shares, buybacks, write-downs, prices, rates and openings. All right apart from 14.
- Worth, peers, past deals, buyers and add-backs: 400 random small companies (3,200 peers, 2,400 past deals, 2,360 buyers, 1,189 add-backs) and up to 300 fresh mandates, and the eight deals written by hand. The sums are right. A simple buyout of my own at the price a fund can pay gives the return it is said to give within two points in 158 of 175 cases. I did not look into the rest, because my version is simpler than the engine's.
- 880 companies for the sentences about managers and the counts of branches, clinics and restaurants, 300 for `aboutOf`, segments, owners and customers, and all 11 descriptions of industries and 98 of seasons. Nothing wrong apart from 16.

## What I did not get to

- The rarer half of the 1,060 sentence patterns in the stories. I read the most frequent ones, and code tested the numbers in most of the others.
- `buyoutOf` in detail. It uses the buyout engine, which is somebody else's part.
- There are no last-twelve-month figures in these files.

## How I worked

To see the shape of the input I printed about 30 lines of `test/finance/startup/captable.test.ts`, which is more than the one call the brief allows. I opened `peers.ts`, `buyers.ts`, `deals.ts` and `earnings.ts` only after my own checks had run, to name the cause. The tests are in `test/finance/review/r13-claude-startups.test.ts`: 14 that agree and 23 marked `it.fails`, one or more for every finding from 1 to 15.

Sources: the user guide for the post-money SAFE from Y Combinator (https://bookface-static.ycombinator.com/assets/ycdc/Website%20User%20Guide%20Feb%202023%20-%20final-28acf9a3b938e643cc270b7da514194d5c271359be25b631b025605673fa9f95.pdf) and the SAFE itself, copy at https://innovation.caltech.edu/documents/5785/Postmoney_Safe_with_Valuation_Cap.pdf.

## What came of it (Claude, December 31)

Every finding was checked against the code and by hand first. All of them were right, and all of them are in, apart from the last lines of 16. The tests that failed pass now.

1. **Size of a peer**: one limit for all of them. A company above eight times the revenue does not belong, whatever it sells.
2. and 3. **Similar lines of work**: the buyers' page and the page of past deals ask the same question as the peers' page, and a sentence about what a buyer does not have looks at what it sells.
4. **One-time costs that come back**: `earningsOf` names the earlier years that had one, and the owner's list in a deal does too.
5. **"On the low side"** is said only when the multiple is below what the business is worth on the next page.
6. **Funds that own a company in the trade** can pay more than they could for this company alone. Nothing is said about other funds.
7. **Debt of five times** is compared as it is written on the page. The remark below it led to more: in 34 of 330 lists a company was left out for its line of work while another in the same line stayed on. Neither that nor a kept company that is further away can happen now.
8. **A capped SAFE beside preferred stock** takes its part of what is left once the preference is paid, as the SAFE defines it. Checked against every combination of who converts, 300 times.
9. **A write-down of goods for sale** is in cost of goods sold and lowers EBITDA. Nothing is written down past zero.
10. **What a customer is worth**: the sentence says so when the money never comes back, and when nothing is left over. The months of a real group that nobody has seen are counted up to five years, at the pace of the later half of the ones we have, and compared with the same five years at the rate that was given.
11. **How long the cash lasts**: a company is alive only when the cash never runs out and it makes money in the last month shown. The forecast says from which month it loses money again, and what it needs is the most it is ever down. A higher price does not raise the cost of serving.
12. **Where two offers cross**: found at low prices too, straight from the terms of both.
13. **Cap table words**: taking part in a round keeps the part only where nothing else is added, the cap is compared with the price of the round, and "before the new money" names the larger pool.
14. **Stories**: "mostly" needs half of the fall, and two reasons are named where none has that much. A buyback is set beside the one of the year before. When a cost jumped and the margin did not move, the sentence says that something else came down.
15. **The bad case** says what the second year does.
16. Small bills for lawyers, a loss of nothing, Medicare, owners who owe little, "$997,383.7", the words of `ventureMethod`, `orderProfit` and `costToWin`, empty pools and options without a wait: in. A purchase below its net assets has a remark on the type, because nothing makes one. Two SAFEs with only a discount and too little money stay as they are: the engine says that it simplifies there. The payers' revenue differs by rounding.
17. `src/deals/engine/base.ts` says "a large part of the price" now, which holds at 40% and at 70%.
