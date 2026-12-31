# Blind check of the first half of the energy lessons and drills (r8-energy1)

Skills: `energy.basics`, `energy.decline`, `energy.metrics`, `energy.reserves`. I answered every lesson, one draw of every drill and every card before I opened the answers. I found no wrong sum in a drill. What is wrong sits in the settings (a tax rate that the state does not charge, more rigs than the field has, oil from a dry gas field) and in the sentences that a student repeats out loud.

"Certain" means that I have a source, a sum, or another page of ours that says the opposite. "Likely" means that I would change it and a careful person could disagree. The texts to swap are in `.tmp/review/r8-energy1/fixes.json`.

## Wrong, or not what really happens

### 1. The state takes a share that this state does not take (certain)

Where: `energy.metrics/netback` levels 1 and 2, `energy.metrics/three` levels 2 and 3, `energy.basics/first-month` level 2.

What it says now: "An oil producer in the Midland Basin sells oil for $72 a barrel. The state takes 10%." Or: a new well in the Bakken, and "the state takes 5%".

What is wrong: the rate and the place are drawn apart from each other. In 300 draws of netback level 1, 161 had 10% somewhere outside the Bakken and 19 had 5% inside it. The other drills always use 5%, also for the Bakken.

What is right: 10% is North Dakota: 5% gross production tax and 5% extraction tax ([state tax office](https://www.tax.nd.gov/oil-and-gas-severance-tax)). Texas takes 4.6% of oil ([comptroller](https://comptroller.texas.gov/taxes/crude-oil/)). Oklahoma takes 5% for 36 months and then 7% ([summary](https://okpolicy.org/gross-production-tax/)). Wyoming takes 6%, and its counties take about 6.4% on top ([University of Wyoming, 2026](https://www.uwyo.edu/ser/research/centers-of-excellence/energy-regulation-policy/_files/state-tax-26.pdf)). Our own question `energy.metrics-05` gives the 4.6%. These are numbers that an interviewer in Houston knows by heart.

The fixes tie 10% to the Bakken, and keep the Bakken and the Powder River Basin away from 5%. The number of random draws stays the same, so the answers worked out on paper stay as well.

### 2. One driller with more rigs than the whole field has (certain)

Where: `energy.basics/rigs` levels 2 and 3.

What it says now: "A driller has 150 rigs at work in the Delaware Basin." It can also be 150 rigs in the Bakken or in the DJ Basin.

What is wrong: one driller gets 50 to 200 rigs in one field. On December 18, 2026 all drillers together had 35 rigs in the Bakken, 9 in the DJ Basin, 49 in the Eagle Ford, 278 in the whole Permian and 612 in the country ([Baker Hughes count](https://www.oilandgas360.com/baker-hughes-rig-count-12-18/)). In 301 of my 600 draws, one driller has more rigs in the Bakken, the DJ, the Eagle Ford or the Anadarko than everybody there together. The rig count comes out every Friday, and people in Houston read it.

What is right: rigs across the US. Two large drillers had 142 ([results for the quarter to June 2026](https://www.hpinc.com/helmerich-payne-inc-announces-fiscal-third-quarter-results)) and 103 ([September 2026](https://www.worldoil.com/news/2026/10/9/patterson-uti-averages-103-active-u-s-drilling-rigs-in-september/)) at work in the whole country, so most of our numbers fit there. No number moves, and the pattern in the test still fits.

### 3. A producer far too large for its field (certain)

Where: every drill that names an oil producer and its size, because they all take the place from one list in `src/drills/energy/_kit.ts`. Examples: `energy.decline/still` levels 1 and 3, `energy.metrics/multiples` level 1, `energy.reserves/life` level 1, `energy.reserves/roll` level 2. The second half of the topic uses the same list.

What it says now: "An oil producer in the Uinta Basin makes 200,000 boe a day."

What is wrong: the Uinta is in Utah, and all companies in Utah together made about 186,000 barrels of oil a day in 2025 ([EIA](https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=MCRFPUT2&f=M)). One of the largest producers there reported 43,700 boe a day for that year, and 87% of it was oil ([annual report](https://www.sec.gov/Archives/edgar/data/893538/000089353826000032/sm-20251231.htm)). The oil counties of the Powder River Basin made about 148,000 barrels a day together ([by county, 2025](https://novilabs.com/powder-river-basin/top-oil-counties-2025/)). In my draws, 113 of 600 producers in the Uinta and 110 of 560 in the Powder River Basin made more than 100,000 boe a day. An energy banker sees that at once.

What is right: leave the two small basins out when one producer is picked. That is one line, and it does not move a number in any drill of the topic. I compared 16,920 questions before and after. The table of two fields in `energy.reserves/life` level 2 uses the same list and goes up to 120,000 boe a day. I left it alone, because a shorter list there would change the random numbers that come after it.

### 4. "It pays", from a recycle ratio of 1.12 (certain)

Where: `energy.reserves/roll` levels 2 and 3: what the student says, one point to touch, and the answer in short.

What it says now: a barrel leaves $21 and cost $18 to add, "so drilling pays, at 1.17x".

What is wrong: the ratio does not discount anything. On our own type curve (65% lost in the first year) the cash of a well over 20 to 30 years is worth 63% to 69% of its sum at 10%, so a well needs a ratio of about 1.5 to earn 10% a year. In 300 draws of level 3, 216 say that drilling pays, and 115 of those have a ratio below 1.5. Head office and interest are not in it either. `energy.decline/well` level 2 teaches that a well is worth drilling only if its cash, discounted, is worth more than it costs, and `energy.reserves-08` says of this ratio that "it ignores how long that takes". For scale: listed US producers came to about 2.0 in 2024 and 2.1 in 2025 ([figures](https://novilabs.com/blog/from-reserves-to-returns-capital-efficiency-trends-in-us-upstream/)).

What is right: "drilling pays back 1.17x its cost", and then the question of how many years that takes.

### 5. A gas producer in the Haynesville with 30% oil (level 1 certain, level 2 likely)

Where: `energy.basics/barrel` level 1. The gas producer gets 5% to 30% of oil, and its field can be the Haynesville or the Fayetteville.

What is wrong: these fields make gas and next to nothing else. One of the largest producers in the Haynesville made 450 billion cubic feet of gas and 37,000 barrels of oil in 2025, which is 0.05% oil ([results](https://www.sec.gov/Archives/edgar/data/23194/000119312526046631/crk-ex99_1.htm)). The company that built up the Fayetteville wrote that virtually all of its proved reserves were natural gas ([annual report for 2013](https://www.sec.gov/Archives/edgar/data/7332/000000733214000004/swn-20131231x10k.htm)). `energy.basics/regions` says of the Haynesville that "it is nearly all gas".

What is right: a field with oil beside the gas, such as the Anadarko Basin, the Eagle Ford or the Utica. Level 2 has the opposite case, a producer in the Bakken or the Midland Basin with only 10% to 30% oil, and a fix for that is in the file too.

### 6. A payback of three years is "quick" (certain)

Where: `energy.decline/well` level 1, what the student says.

What it says now: "The money is back after 3 years, which is quick, because a shale well makes most of its oil early."

What is wrong: the drill goes up to three years, and 149 of 300 draws are above two. Two years is where people in the business draw the line. One data house takes a payout within 24 months as its test for breaking even ([article](https://novilabs.com/blog/is-us-shale-really-running-out-of-steam/)). `energy.basics-02` says "a year or two", and the well in `energy.decline-05` pays back in two.

What is right: say how long it takes and why the money comes early, without calling it quick.

### 7. "All of it rests on the type curve and on the cost" (certain)

Where: `energy.decline/well` level 2, what the student says.

What is wrong: it leaves out the oil price, which moves the value of a well as much as anything, and which the interviewer asks about first. The next level of the same drill is about nothing else, and `energy.decline-05` asks "how low can oil go".

What is right: "the type curve, the oil price and the cost".

### 8. A shale well whose cash does not fall like that of a shale well (likely)

Where: `energy.decline/well` levels 1 and 2.

What it says now: a well brings in $6m, then $4.5m, then $2.5m, then $0.5m, and "after four years it makes next to nothing". At level 1 the student says that "a shale well makes most of its oil early" about a well that brings in $3m and then $2.5m.

What is wrong: a shale well falls most in its first year and then by less each year. `energy.decline/path` teaches exactly that. Here a later year loses a larger part than an earlier one in 277 of 300 draws at level 1 and in 272 of 300 at level 2. On our own type curve year two brings in 48% of year one. In the drill it is 58% to 64% in the middle, and up to 90%. The well does not stop after four years either. On our curve 41% of the oil of the first 20 years comes after year four, and in real data an average well in the Permian still makes about 30 barrels a day after five years, and one in the Bakken about 49 ([Journal of Petroleum Technology](https://jpt.spe.org/life-after-5-how-tight-oil-wells-grow-old)). The lesson and `energy.decline-05` have the right shape: $6m, $3m, $2m, $1m.

What is right: a condition in the draw that keeps the shape, and "say that nothing comes in after the fourth year" as an assumption. Both are in the file, and I tried them in 400 draws. The two cases worked out on paper change with it, and the new ones are in the reasons in `fixes.json`.

### 9. The price at the well, and then the cost of moving the oil (likely)

Where: `energy.metrics/netback` levels 1 and 2, and the lesson `energy.metrics`, step 7, first follow-up ("Say it gets $68 at the well … and moving the oil $3").

What is wrong: oil that is sold at the well changes hands there, and the buyer moves it. The government's own price series defines the price at the well that way ([EIA](https://www.eia.gov/dnav/pet/TblDefs/pet_pri_dfp1_tbldef2.asp)). So the cost of moving comes off twice, and the first reply is "who pays for moving it, then?". `energy.metrics-05` has the same sum and never says "at the well". Some producers do show both a wellhead price and a transport cost in their reports, so this is likely and not certain.

What is right: leave out "at the well". The pattern for level 1 in `test/drills/energy-metrics.test.ts` reads those words and changes with it.

### 10. A barrel that earns $64 (likely)

Where: `energy.metrics/flowing` level 1.

What is wrong: the two multiples together say what a boe earns in a year. In 400 draws it was as high as $64 for the first company, and above $46 in 40% of them. For the gas producer it went up to $27 a boe, or $4.45 for each mcf after all costs. Level 2 of the same drill keeps to $32 to $46 and $9 to $18, and `energy.metrics/multiples` to $20 to $42. A student is told to do exactly this division, so the numbers show.

What is right: one more condition in the draw. It is in the file. Half of today's draws still pass, and the case worked out on paper is one of them.

## Contradictions

### 11. Does a write-down belong to the X? (the note certain, the question likely)

Where: `energy.metrics/x` level 2.

What it says now: EBITDA is $877m with a write-down of $400m still in it as a cost. The note for $1,302m says that exploration and the write-down "belong to the X".

What is wrong: question `energy.metrics-01` says that write-downs "get adjusted out of EBITDA at any company. The X is only about exploration", and the handbook says the same. A student who has learned that types $1,277m, is marked wrong, and gets no note. In a real report the write-down is a line of its own next to exploration expense ([example](https://www.sec.gov/Archives/edgar/data/1509991/000150999126000015/kos_ex99x1-q4x2025.htm)). The SEC wants a different name for an EBITDA with a write-down put back ([question 103.01](https://www.sec.gov/corpfin/non-gaap-financial-measures)), so $877m is a fair answer once the question says which EBITDA it means.

What is right: one sentence in the question, a note for $1,277m, and a note for $1,302m that does not hang the write-down on the X.

### 12. Two cards that can change places (likely)

Where: `energy.metrics/multiples` level 2. EV / EBITDAX goes with "How many wells are left to drill", and the free cash flow yield with "Whether the company drills enough to stay the same size".

What is wrong: before I looked, I put EV / EBITDAX on the other card, and I can defend it. EBITDAX comes before all drilling, so it says nothing about whether the company drills enough. A free cash flow yield says nothing about how many wells are left. The spare card, "How much debt the company has", fits the yield as well, because the yield is on the shares alone.

What is right: the sentence to say in the same drill, the lesson and `energy.metrics-03` all have the missing half: EV / EBITDAX misses what new wells cost, and how many are left. With that on the card there is one best answer. The new spare card is the mineral owner's part, which US companies have taken off before they count anything. Two lines in the test change with it.

### 13. Next year's oil, and the next few months (likely)

Where: `energy.basics/who` level 2, the card "A producer that has sold all of next year's oil at a fixed price", under "Hardly".

What is wrong: the question is about "the next few months". Next year may not have started by then, and this year's oil still sells at the market, so "Hurts it" can be defended. The reason ("What it loses on the oil comes back from the contract") describes a swap with a bank. This producer has sold the oil itself and loses nothing on it.

What is right: "has already sold the next twelve months of its oil". The key in `test/drills/energy-basics.test.ts` changes with it.

## Right answers that are marked wrong

### 14. A right way of working is marked wrong (certain)

Where: `energy.reserves/life` level 2.

What is wrong: 30,000 boe a day make 10.95 million a year, and the page prints 11.0. A student who goes on with that divides 138 by 11, types 12.5, and is marked wrong, because the blank wants 12.6. This happened in 113 of 2,000 draws in which I worked every line from the printed line before it.

What is right: a little more room in that row. It is in the file, and then none of the 2,000 is refused.

### 15. The question does not say that it wants two decimals (certain)

Where: `energy.decline/well` level 2.

What is wrong: the blanks accept $0.04m either way. Of 1,145 right answers typed with one decimal, 296 were refused, without a note ($1.7m for $1.65m). `energy.basics/first-month` says "with two decimals", and this drill does not.

What is right: "Use two decimals" in the question.

## Small, and wrong as it stands

16. **Lesson `energy.decline`, step 6 (certain).** The table falls from 57,000 to 49,000 and calls that 15%. It is 14%. The engine has 56,879 and 48,581, which is 14.6%. Rounded to hundreds, every percentage in the table can be checked.
17. **`energy.reserves/roll` level 3, last point (certain).** "A higher oil price adds barrels with no work, and can take them away again." A lower one takes them away.
18. **`energy.basics/who` level 2, what the student says (certain).** Airlines and truckers are better off "because crude is what they buy". They buy fuel.
19. **`energy.metrics/dry`, first row (likely).** "On the balance sheet" can also mean at the end of year one, when a part has been written off: $48m and $66m in place of $64m and $88m. `energy.metrics-02` says "Put on the balance sheet".

## Right, and it would hurt in an interview

20. **`energy.reserves/chances` level 2 (likely).** The drill compares a Canadian producer with a US one, "proved with proved", and stops there. Two differences are left. Canadian reports use a forecast of the oil price ([form 51-101F1, item 2.1](https://osc.gov.on.ca/sites/default/files/2020-09/rule_20150701_51-101f1_unofficial-consolidation.pdf)), and the SEC wants the average of the past twelve months. Canadian companies may also count their barrels before the royalty, and US ones count after it ([a Canadian prospectus explains both to its US readers](https://www.sec.gov/Archives/edgar/data/0001483405/000162828018008958/f10finalshortformbaseshelf.htm)). Our own card in `energy.reserves/classes` level 2 says that US companies report after the royalty. The royalty does not turn the answer around, because barrels before it make the Canadian producer look cheaper than it is. An interviewer who has seen a Canadian report raises this next, and two more sentences cover it.

## Too strong

21. **`energy.reserves/why`, the rule (likely).** "Four things shrink proved reserves apart from production." Higher costs are a fifth, because reserves have to pay at today's costs.
22. **`energy.reserves/five` level 1, the rule (likely).** "Only if there is a plan to drill it within five years." The SEC allows a longer time where special circumstances justify it ([the definition, as a reserve report quotes it](https://www.sec.gov/Archives/edgar/data/1922639/000149315222021664/ex99-2.htm)). The lesson, `energy.reserves-05` and a card in the same file have the exception.

## How much I checked

- All four lessons, all 32 drills on all of their 68 levels, and every card in `cards.txt`: answered before I looked, then compared. Of the cards I had one different, and it is finding 12.
- The sources of the four lessons and the four drill files, and the shared `_kit.ts`, read to the end twice. The printed answers of all four skills, read once. The interview questions of the four skills, to see whether they agree.
- 300 draws of each level (20,400 in all) for numbers that could not be real. All 75,900 blanks in them take the answer when it is typed the way the page prints it.
- The 37 fixes (20 certain, 17 likely) put into a copy of the sources in my scratch folder. The copy passes the type check, every drill draws, and only the numbers in `energy.decline/well` levels 1 and 2 and in four of ten draws of `energy.metrics/flowing` level 1 change.
- The tests read some of these texts. These lines have to change with the fixes: the key for `basics/who` 2 (`energy-basics.test.ts`), the pattern for `metrics/netback` 1 and the two lines for `metrics/multiples` 2 (`energy-metrics.test.ts`), and the cases on paper for `decline/well` 1 and 2 (`energy-fields.test.ts`). I tried the 474 patterns of all five test files on the new questions, and all the others still fit.

## What I did not do

- I did not run the test suite, and I did not look at the pages on a phone.
- I did not work out the exact production taxes of New Mexico, Colorado and Utah. 5% stays as a round number for the fields that are left.
- One doubt is open. `energy.basics/first-month` says that the well "will make less in the second month". Many wells seem to have their best month a little later, while the water from fracking still comes back. I found no source that gives the month, so I do not count it as a finding.
- The second half of the topic takes its places from the same list as finding 3. I only checked that its numbers do not move and that its tests can still read it.
- EV / DACF (enterprise value over cash flow before interest) is nowhere in the app. One guide says that it is used mostly in international energy banking and by research analysts ([guide](https://ibinterviewquestions.com/guides/energy-investment-banking/ebitdax-dacf-energy-adjusted-metrics)). That is a gap and no mistake.
