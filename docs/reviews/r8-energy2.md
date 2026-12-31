# Blind check of the second half of the energy lessons and drills (r8-energy2)

Skills: `energy.price`, `energy.nav`, `energy.finance`, `energy.midstream`, `energy.power`. I answered every lesson, every printed drill and every card before I opened the answers. No number was wrong. What I found is in the sentences. Three of the points come from corrections that were made in the interview questions and never reached the lessons and drills (4, 5 and 7).

The texts to swap are in `.tmp/review/r8-energy2/fixes.json`.

## Certain

### 1. A swap is worth something against the futures, and not against today's price

Where: drill `energy.nav/parts`, level 1, two cards. Question `energy.nav-03` says it too, in the follow-up "Where would hedges go?".

What it says now: "Swaps that lock in a price above today's" add to the value, because "The bank will pay the company, so they are worth something now." "Swaps that lock in a price below today's" take something off, because "The company will have to pay the bank."

What is wrong: a swap for next year is measured against the futures for next year. When the futures slope down, a swap signed today at a fair price lies below today's price and is worth nothing to either side. An older swap that lies between the futures and today's price is worth money to the producer, and our card takes it off. This is how the market looks right now: in late December 2026 US oil was near $82 for delivery in January, and the futures sloped down to about $60 for 2032.

What is right: compare the swap with the futures for the months it covers. We say so ourselves in three other places. Drill `energy.price/strip`: "A swap is priced off the futures for the months it covers. Today's price is for oil today." Lesson `energy.price`, step 6: oil is at $75 and the bank offers $70, because that is what oil for next year costs. Question `energy.price-06`: "At a fair price, a swap is worth nothing on the day it is signed."

How I know: our own three texts, the [futures in December 2026](https://commodity-board.com/crude-oil-prices-rise-as-futures-curve-steepens-on-holiday-trade), and a [producer's quarterly report](https://capedge.com/filing/1705873/0001705873-23-000056/BRY-10Q-2023Q1/file/53/data) that values its hedges with forward curves.

For whoever puts it in: the test `test/drills/energy-nav.test.ts` looks for the old words in lines 18 and 74.

### 2. A producer with no money left pays $88m

Where: drill `energy.finance/drillco`, level 2, the exercise.

What it says now: the producer has places for 40 wells "and no money left to drill them". Then an investor pays 80% of the cost, and the student works out that the company pays the other $88m.

What is right: it has not enough money to drill them all.

How I know: the exercise itself.

### 3. The company that has stopped drilling drills 10 wells a year

Where: lesson `energy.nav`, steps 1 and 5.

What it says now: step 1 says "An oil producer in the Eagle Ford has stopped drilling." That is why its cash falls 15% every year. Step 5 says about the same company "The company drills 10 wells a year."

What is right: say in step 5 that it starts to drill again.

How I know: the lesson itself.

## Likely

### 4. "Nobody shuts a good oil well because gas is cheap"

Where: lesson `energy.price`, step 7, the follow-up about gas in West Texas.

What is wrong: in the spring of 2026 large oil producers in the Permian did shut wells, because the gas that came with the oil cost them money. They chose the wells with the most gas for each barrel. Question `energy.price-03` was changed from "nobody" to "few companies" for this reason, and it now says that some wells were shut in 2026. The lesson still says "nobody".

What is right: "few companies shut a good oil well because gas is cheap". The drill `energy.price/basis` says "Nobody shuts that well" about one well with its numbers next to it, and that can stay.

How I know: [Rigzone, June 8, 2026](https://www.rigzone.com/news/wire/texas_gas_drillers_shut_out_of_oil_price_rally_shut_off_wells-08-jun-2026-183879-article/) names two large producers. One of them said on its [call for the second quarter](https://www.webull.com/news/15393481122276352) that it held back gas-heavy wells, which cut its gas output by about 20%.

### 5. A NAV before income tax, held against a share price

Where: lesson `energy.nav`, step 5 and the follow-ups to step 7. Drill `energy.nav/walk`, level 2, the sentence to say.

What it says now: "That leaves $2,700m, or $27 a share, against a price of $21.50." Income tax is not mentioned.

What is wrong: question `energy.nav-01` says "Take off cash income tax too if you want to compare the answer with a share price", and question `energy.nav-04` says that people do both, "so say which". The lesson and the drill make the comparison and leave out the warning. The shares then look cheaper than they are.

What is right: one sentence in each place. The numbers can stay.

How I know: our own two questions.

### 6. When producers sign DrillCos

Where: drill `energy.finance/drillco`, level 3, the end of the sentence to say.

What it says now: "If oil falls, it takes longer, and the company waits. That is why these deals are easier to sign when prices are good."

What is wrong: these deals spread when prices were bad. Oil had fallen below $30, banks had cut their limits, bonds were hard to sell, and producers took the money they could get. A banker in Houston may well remember it that way round.

What is right: draw the practical conclusion. "So I would run it again at a lower oil price before anybody signs."

How I know: [a law firm in November 2015](https://www.kirkland.com/publications/article/2015/11/trends-and-issues-with-drillco-transactions), [a report from early 2016](https://gulfnews.com/business/energy/distress-in-the-shale-oil-patch-spurs-new-type-of-joint-venture-1.1660264) and the [Oil & Gas Journal](https://www.ogj.com/home/article/17294123/private-equity-jvs), which calls them "marriages of necessity".

### 7. Brent "usually trades a few dollars higher"

Where: drill `energy.price/view`, level 2, the first follow-up.

What is wrong: on December 24, 2026 Brent closed at $90.80 and US oil at $80.93, so the gap was almost $10. Question `energy.price-01` was given a second half for this reason ("and the gap grows when a war or an outage hits oil that moves by ship"). The drill was not.

What is right: the same sentence as in the question.

How I know: [prices of December 24, 2026](https://www.nationthailand.com/news/world/40075037).

### 8. "Cash that belongs to the buyer" can be two numbers

Where: drill `energy.finance/closing`, level 2, the first box.

What is wrong: the wells brought in $38m between the two dates, and the seller also paid $22m for a new well that now belongs to the buyer. On balance the buyer is owed $16m, and that is what I wrote when I did the exercise blind. The drill wants $38m, and no note explains the difference.

What is right: a label that can be read only one way, such as "Cash the wells made, January to March". Level 1 has "Cash the wells brought in since", which is clear.

How I know: I fell for it myself.

### 9. Ohio's utilities have no power plants

Where: drill `energy.power/grows`, level 1, the exercise.

What it says now: "A state commission sets what a utility in Ohio may charge." The cards then speak of "gas for its plants" and say that "its plants get older".

What is wrong: in Ohio the utilities run the wires, and other companies make the power. A state law of 2025 bars the utilities from owning power plants. The other five states in the list fit.

What is right: Indiana in its place. The list keeps its length, so no random draw moves.

How I know: [Ohio's consumer advocate](https://www.occ.ohio.gov/content/governor-dewine-signs-house-bill-15-marking-win-ohio-consumers?page=4) and [a summary of House Bill 15](https://www.environmentenergyleader.com/articles/1348-ohio-advances-energy-reform-to-power-growth-cut-costs-for-ratepayers). In Indiana the five large utilities own their power plants, as [the state itself](https://secure.in.gov/oed/resources-and-information-center/about-indiana-resources/infrastructure/investor-owned-utilities) says.

### 10. "Oil is at $65" without a warning

Where: lesson `energy.price`, step 7, the follow-up "Where do you think oil goes from here?".

What is wrong: the example gives $65 today and $62 for next year, and US oil was near $81 on December 24, 2026. Question `energy.price-01` tells the student that the prices in its example are made up. The lesson does not.

What is right: "For example, with made-up prices:".

How I know: the same page as for point 7, and our own question.

## The open question: does a long well save 25%, or 15 to 20%?

The two do not contradict each other, and nothing has to change. Question `energy.finance-04` and lesson `energy.finance`, step 6, use the same example: two wells of one mile at $6m each against one well of two miles at $9m. That saves $3m of $12m, which is 25%. The "15 to 20%" is in no lesson and no drill. It is in the writer's notes (`docs/reports/l5b.md`, line 51) and comes from an [article about longer wells in general](https://jpt.spe.org/the-trend-in-drilling-horizontal-wells-is-longer-faster-cheaper), which does not say from which length to which.

For one mile to two miles, 25% is a fair number. One gas producer paid $32m where four short wells would have cost $40m, and called it ["23% or $8 million"](https://uk.investing.com/news/stock-market-news/earnings-call-comstock-resources-details-q3-2024-performance-93CH-3766795). An oil producer [saved about $10m](https://www.sec.gov/Archives/edgar/data/1520006/000152000623000192/a20230930mtdr8ker-ex991.htm) with two long wells in place of four short ones. That is roughly 30% by my own sum, which uses the company's average cost for a foot of well that year.

## How much I checked

- All five lessons, 43 steps, with their dials, choices and follow-ups.
- All 73 printed drill exercises, which is every level of every drill, and some 200 more draws to see whether the numbers could be real.
- All cards: 162 that stand on their own, and the made-up pipeline projects of `energy.midstream/build`, which I checked in code over 300 draws.
- The 12 pairs of notes in my skills that can appear together. Each is true next to the other.
- Bank loans against reserves (what counts for each kind of well, two reviews a year, six months to pay back, limits on debt) against the [handbook of the bank regulator](https://www.comptrollerofthecurrency.gov/publications-and-resources/publications/comptrollers-handbook/files/oil-gas-exploration-prod-lending/pub-ch-oil-and-gas.pdf), and the banks' own oil price against a [survey of December 2026](https://www.haynesboone.com/news/press-releases/energy-price-deck-survey-finds-banks-expect-higher-oil-prices-to-persist-until-2030). They agree with what we say.
- The rules for partnerships at the source: [90% of income](https://www.law.cornell.edu/uscode/text/26/7704) and [25% of a mutual fund](https://www.law.cornell.edu/uscode/text/26/851).
- Prices for solar power. $35 looks low next to the average for new contracts, and it fits Texas, where new long contracts were at [about $41 in March 2026](https://www.spglobal.com/energy/en/news-research/blog/electric-power/033026-north-americas-ppa-market-beyond-volumes) and short ones in the middle of the $30s.
- I also read the 33 interview questions of these skills, only to find places where they disagree with a lesson or a drill.

What I did not get to: I did not open the pages in the app, and I did not run any tests. No lesson and no drill of these skills says anything about volumetric production payments or about the general partner's growing share of a partnership's payout, so there was nothing to check on those two. The second is in a question.
