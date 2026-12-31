# r8-deals-b: `name`, `wells`, `candles`, and the scenes from the buyer list to the management meetings

Checked blind on December 31, 2026. Every task and every judgment of the three deals was answered before the answers were opened. Then the sources of the three deals and the shared files `buyers.ts`, `bids.ts` and `meetings.ts` were read to the end, and the other shared scenes and the engine as far as these three deals use them. Most serious first.

All 27 number and sorting tasks of the three deals came out as printed. On the three pages of listed companies my ticks differed from the printed ones each time (finding 8). What is wrong sits around the numbers: a legal step that is missing, a claim that is paid by the wrong party, reasons that do not hold, and sentences that say something else than they mean.

What can be fixed by swapping text is in `.tmp/review/r8-deals-b/fixes.json`. Those fixes were put into a scratch copy, and all eight deals were played there with their options. No price and no day moves, every sentence passes the writing checks, and the types are right. Five entries have no new text, because they need a change in the code. **Three of these move numbers** (findings 3, 6 and 7). Some findings touch files of parts a and c, because they show in these three deals. The entry says so each time.

## Certain

**1. `name` and `wells`: a sale to a direct competitor closes without the antitrust filing that the law asks for.**
- *Now:* Ruth sells to Dogwood Junction, which "makes the same boots for the same feet", for $145.6m. Gail sells to Stallings, which "does the same work in the same counties", for $175m. No scene of either deal mentions a regulator, a filing or a wait. Only `candles` and `rival` do.
- *Wrong:* under the Hart-Scott-Rodino Act a purchase above $133.9m (2026) has to be filed when one side has at least $267.8m of sales or assets and the other at least $26.8m. After that nobody may close for 30 days. By the app’s own numbers both sales are over every line. Dogwood has $375m of sales, and Ruth’s company has $74.4m. Stallings has $323m, and Gail’s company has $107m of assets. $175.1m is paid for Gail’s shares. $135.5m is paid for Ruth’s, and the $13.3m of debt that is paid off on the same day counts too, so she stays above the line even if it goes up in February 2027 as it did in the years before. "Did you have to file?" is the first thing an interviewer asks about a sale to the largest rival.
- *Right:* a signed letter of intent is enough to file on, so the calendar of both deals already leaves room for the 30 days. Part c has the text for it (`wire/filing` and `terms/letter`): Theo says on closing morning that it was filed and let through. My list adds two things. The cards of the two competitors get half a sentence about a regulator, as in `rival`. And `candles` gets its own line, because "their thirty days are over" would be wrong after a sale to Copper Crossing, which takes four months.
- *How I know:* [FTC, thresholds and fees for 2026](https://www.ftc.gov/enforcement/competition-matters/2026/01/new-hsr-thresholds-filing-fees-2026) ($133.9m, and a fee of $35,000 below $189.6m), [16 CFR 803.5](https://www.law.cornell.edu/cfr/text/16/803.5) (a signed letter of intent is enough, if it says enough about the deal) and [a law firm on debt that is paid off](https://www.akingump.com/en/insights/alerts/bureau-of-competition-rescinds-treatment-of-debt-as-consideration-under-the-hart-scott-rodino-antitrust-improvements-act) (it counts since 2021). The two amounts for the size of the parties are twice and a fifth of $133.9m by the way the law is written.

**2. `name`: a student who takes the buyer that keeps the name is told that the buyer list and the invitations were the mistake.** (`judge.ts`, `buyers.ts`, `bids.ts`, all deals; part c found the cause)
- *Now:* play the sensible way all along, and at the end take Rushford, which keeps the name and the plant, as Ruth wants. The last page charges $18.6m for that choice, which is right. It also charges $18.6m for the buyer list and $20.7m for the invitation to meet the managers, and marks the invitation as the choice that cost the most. About the list it says: "Rushford Uniform Company and Harrow Gate Capital brought no offer worth having and one more way for things to go wrong." Rushford has just bought the company for $125.7m.
- *Wrong:* one decision is charged three times, and the two earlier ones were right. When Dogwood is taken at the end, the same invitation is charged $2.1m. In the comparison the deal without Rushford is played on by somebody who takes the best offer, so the last choice is repaired on one side only. I took each of the final buyers once in all eight written deals and played everything else the sensible way. In all 16 cases in which the last choice cost more than $3m, the list or the invitation was charged as much or more, and in 11 the page says that the company that bought the business brought no offer worth having. The words that the last page offers for an interview then say, under "A decision you would change": "Who meets the managers. … That was worth about $20.7m."
- *Right:* `judge/compare` in part c has the repair. I tried it on the same plays, and the 16 become 0. The words about the buyer itself are wrong in a few plays even then, so my list has new ones (`all/list.own` and `all/invite.own`).

**3. `name` and `candles`, the wire: the insurer pays the whole claim, and the owner gets the small escrow back.** (`money.ts`, `close.ts`, moves numbers; part c has it too)
- *Now:* "Escrow paid back: 0.7. The buyer claimed $2.6m, and the insurer paid it." In `candles` the same with $0.9m and $1.9m.
- *Wrong:* a policy does not pay the first part of a claim. In 2026 that part is often about half a percent of the price, and in earlier years it was about 1%. The small escrow of half a percent is there for exactly that part. So in `name` the $0.7m is gone, and the insurer pays about $1.9m. In `candles` the $0.9m is gone. A student who says "the insurer paid it and we got everything back" is asked what the escrow was for.
- *Right:* a claim takes the escrow first. Tried in a copy: Ruth’s family gets $130.5m in place of $131.2m and Corinne $142.8m in place of $143.4m. Insurance stays the better choice in both, by $1.4m and $4.3m, and no other choice changes. The entry `all/wire.deductible` says which two places to change and what to say.
- *How I know:* [a broker’s report for 2026](https://www.hubinternational.com/products/proex/the-advocate/2026/03/2026-transactional-risk-briefing-for-private-equity/) (the part that is not paid begins near half a percent) and [a law firm](https://www.quinnemanuel.com/media/tyzjhywi/client-alert-representation-and-warranty-insurance-developments.pdf) (about 1% a few years ago, often split evenly between the two sides).

**4. `wells`, two days before signing: Renata’s "$6.5m of that is the oil price" contradicts our own page.**
- *Now:* the page "The number on the wall" says that prices move by about half as much as oil. Oil falls from $75 to $66, the buyer wants $10.1m off $181.5m, and Renata says: "About $6.5m of that is the oil price, and they would get it from anybody. The rest is a try."
- *Wrong:* a student who uses the rule gets a fall of about 6%, which is $11m to $13m. That is more than the buyer asks for, so the demand looks fair and "the rest is a try" looks like a mistake. The engine passes on only half of the fall and tells nobody. The other buyer in the same scene does say it ("Half of that is our problem and half of it is yours").
- *Right:* the fix lets Renata say all of it: what the fall is worth, that half of it is the buyer’s to carry because everybody knew that oil could move, and what is left. The option "No, and here is the file" should also change when the market has moved, because there is no file and Gail does pay the $6.5m. That needs a line of code (`wells/retrade.label`).

**5. The parking lot with one buyer left: the page gives the wrong amount, and it is far too small.** (`meetings.ts`, all deals)
- *Now:* in `name`, with Dogwood as the only one who meets the managers, a student who says "we do not discuss the others" reads: "They guessed that one other was in it and bid that way. The real number would have cost the owner $2.7m."
- *Wrong:* $2.7m is what the lie would have cost. The real number costs $20.9m. Dogwood pays $110.6m when it hears that it is alone and $131.9m when it does not. The verdict is measured against the better of the two other answers, and its words always speak about the truth. With one buyer left the amount is too small in every play that ends in a sale, by a factor of 1.5 to 11. So a student learns that telling the only buyer that it is alone costs next to nothing.
- *Right:* the fix puts the right answer next to each amount. It also repairs two sentences that came up when I played the deals with random choices: "There were one, more than each of them had guessed. The truth was the better sales pitch here, by about $7.4m" (there was one, and the better answer was the lie), and "Silence would have brought -$15.1m less". The entries `all/asked.other`, `cost`, `lie`, `silence` and `relax` have to go in together.

**6. `candles`: a fund that owns a maker of strollers saves as much as the direct rival.** (`src/finance/company/buyers.ts`, all deals, moves numbers)
- *Now:* Wren Hollow Partners owns a company that sells strollers and car seats, and its card says: "It would join the two and save about $5m a year, which lets it pay more than other funds." Copper Crossing, which makes the same candles as our company, is given $5m a year by the same file, and Cavanaugh, which makes furniture, $2.8m.
- *Wrong:* $5m is 29% of our company’s EBITDA. Strollers and candles share no factory and no wax, so what is left is part of a head office. The comment in the code has it right ("large next to a rival, small next to a neighbour"). The line for funds then counts every company that a fund owns as a direct rival. It does other work in six of the eight written deals and in 69 of 86 made-up deals with such a fund. "Why can a strategic buyer pay more than a fund?" is a standard question, and here the page blurs the answer.
- *Right:* count about half of that where the fund’s company does other work. Tried in a copy: price, money for the owner and days of the best way through stay the same in all eight deals, and what these funds can pay falls, in `candles` from $180m to $166m and in `wells` from $195m to $188m. In `wells` the best final offer then comes from Blue Norther and no longer from Turning Bit, so the texts of that deal need a second look. The entry `all/savings.kin` has the line of code.

**7. `wells`, the first page: the best answer puts in $0.4m that everybody in the room knows is wrong.** (moves numbers)
- *Now:* "Two bills. One for $0.3m, for getting ready to sell. One for $0.4m, about land, and there is one like it every year." The student can put in both or none. The best choice is both, and the verdict says: "They left the rest of it in, and that was worth more than the questions it raised."
- *Wrong:* no bank would put in the $0.4m. It puts in the $0.3m and leaves the other bill out. As it stands the scene rewards padding a line and hoping that part of it survives.
- *Right:* make two lines out of it. Tried in a copy: with only the $0.3m Gail gets $171.5m, with both bills $170.7m, and with neither $169.8m. The honest answer wins by itself.

**8. The listed companies: what decides about four of them is not on the page.** (`pitch.ts`; the first half was also found in part a)
Vartanian Brothers (wells) and Hawthorn Branch Home Fragrance (candles) have to be left out because they have "agreed to be bought". Neither the table nor the option says so. Dana only warns that there may be such a thing. Hawthorn Branch makes the very same candles as our company, so a careful student ticks it and is marked wrong. The page needs a note under the table, as the page of past deals has one. Part a has the text for it (`pitch/peers.offer`).
Dana also says to take out "a balance sheet on fire", and nobody says where the fire begins. Haddon (candles) owes 4.6 times EBITDA, with a margin of 7% and growth of 1%. Crandall (name) owes 4.6 times too, with a margin of 6%. They are the heaviest debtors on their pages, I took both out, and both count as mistakes. The code draws the line at five times, so Dana should say it. This half is likely and not certain.

**9. `candles`, who checks the books first: "That is how it is usually done with a company of this size."**
This is the note beside "Nobody. Each buyer brings its own". It is the other way around. Above $5m of EBITDA a report by the seller’s own accountants is now the standard, and one accountant sees it in at least 90% of the sales by funds and in about half of the sales by founders ([an article on deal data, fall 2025](https://middlemarketgrowth.org/fall-2025-gf-data-quality-of-earnings-reports/)). Here a fund sells a company with $17.5m of EBITDA.

**10. `wells`, the peg, "Ask for the lowest month": the reason is false.** (`close.ts`)
It says: "The average of the year would have saved $1m." In this deal the average of the year is $12m and the buyer’s number is $11m, so the average would have cost Gail $1m. What cost her money were the eight days of arguing. The fix tells the two cases apart.

**11. The offer to take: the verdict gives the promise to the wrong buyer.** (`final.ts`, all deals)
In `name`, after taking Rushford: "Dogwood Junction Boot Company would have paid about $21.4m more. It would keep the name and the plant." The one that keeps them is Rushford, and Dogwood is the one that would not. After taking the best offer it says: "Set that next to what she asked for on the first day. It would move the work to its own plant in time", with no company named, or with the wrong one just before (Moretti in `name`, Turning Bit in `wells`). Both sentences now name the company.

**12. `wells`, the accountants write back: "Lawyers and advisers: gone."** (`meetings.ts`)
The table next to it takes off $0.4m of $0.7m, and its note says that the rest stays. The effect says that they "took out lawyers and advisers" too. This comes out wrong in every deal where a line stands in part. The fix says how much was taken out, and for what.

**13. `wells`, how fast: "By the signing it was at $63."**
That is the price on the day of the closing. Two days before the signing the buyer itself says $66. It has to be "By the closing".

**14. `name`, the first month: "The question never came up again, because the buyer kept the name. That was luck."** (`name.ts`)
The page also says this when there was no sale at all, and when Dogwood or Moretti stepped in as the second buyer and does not keep the name. That happened in 12 and in 7 of 400 plays with random choices. The scene at the kitchen table comes before the second buyer steps in, so in those plays nobody ever asks Ruth. The fix has a sentence for each case.

**15. `candles`, the first page: the best answer is told "It made no difference to the owner in the end."** (`call.ts`)
Putting in the fund’s fee and nothing else is the right answer to the hardest first page of the three, and it gets the emptiest verdict, because $0.1m of a line that was left out had been fair. The fix says what happened: nothing was taken off, and asking for the whole line would have cost at least as much as it brought.

**16. `candles`, the first letters: both hints are about something else.** (`bids.ts`)
The task asks for the middle of a range and for a multiple. The hints say that "a price for the shares, a promise and a share certificate" are different things, and how to count a promise. No letter has any of them. The same happens in `bolts`, `name` and `gifts` when only such letters come in.

**17. `name`, listed companies: "so 9.8x is more than this company should get."** (`src/finance/company/peers.ts`)
That is said about the closest match. On the next page our company is worth 10.4x, and it is sold for more. The first is the price of a few shares and the second the price of a whole company, so the sentence should speak about shares. The drill `val.comps` uses the same sentence.

**18. `wells`, the buyer list: "It works in Louisiana and would like Texas."**
The line above it on the same card says that Quarry Bluff works "in Texas, Oklahoma, Arkansas, and Louisiana". The fix gives it a reason that holds.

**19. `wells` is offered to students who want to practice oil and gas reserves.**
The deal is filed under the skill `energy.reserves` (proved, probable and possible), and no scene is about reserves. The company builds roads for drillers. `energy.basics`, who does what in oil and gas, has services in it and fits.

**20. Sentences that break when several choices go wrong.** (`close.ts`, `final.ts`, `buyers.ts`, `meetings.ts`, all deals)
These came up in about 2,900 plays with random choices. With nobody else to call, a no and the middle come to the same price, and the page still praises the no: "saying no to that part was worth $0m" (52 of 1,200 plays, all of them in `wells`). "Asking once more was worth $0m." "The offers came from , and that was enough to keep each of them honest." "Offering Rushford Uniform Company the company that week." And in `gifts` and `boat` "They were right about the card fees", where every other verdict of that scene says half right. None of them is common, and the fixes mend them.

**21. Two words that fit only some of the companies.** "Good floor" (`meet.asked`) is said to a company that builds roads in the desert, to a film studio and to makers of software. "The buyers’ accountants found the ground in Odessa" (`papers.ts`) is about diesel in the soil, and somebody with a drill finds that.

**22. What a fund can pay: the chart and the sum do not agree.** (`buyers.ts`, found in part a, checked here for these three deals)
In `wells` the bar "What a fund could pay" ends at $195m, and that end stands for a fund that wants 20% a year. Weeks later the student works out the most that such a fund can pay, and the answer is $181.9m. In `name` it is $108m and $102.6m, in `candles` $156m and $153m. The chart counts the add-backs in the book and the sum does not, and nobody says so. The entry `all/fund.basis` in part a says it. Working out the sum on the EBITDA in the book would be better, and it moves the answer in every deal.

## Likely

**23. The parking lot: the scene teaches to say the number when it is high and to be silent when it is low.** (`meetings.ts`, all deals)
- *Now:* with three or more buyers left, saying how many there are is the best answer or as good as silence on the best way through all eight deals ($2.4m better in `name`), and the verdict praises it: "Hearing it made all of them reach further." With one or two left it costs a lot.
- *Wrong:* the note on the option says it best: "Every banker says this, whatever the answer is." Silence gives nothing away only as long as it is always the answer. A bank that names a high number has told every buyer what its silence means next time. It is also not for an analyst to decide in a parking lot. A student who repeats our best answer in an interview gives the one that the interviewer does not want.
- *Right:* the arithmetic may stay. Both verdicts should say what a bank does and why. An adviser who writes about this says that the seller should behave the same however many buyers there are, [so that nothing gives the number away](https://potomaccompany.com/?p=710).

**24. `candles`, Copper Crossing: "about four months from the letter to the closing".**
The same card says that the two would sell a large part of all scented candles in the country. Four months is what it takes when the agencies look for a while and let it go. When they ask for more papers it is far longer: such reviews took 12.3 months on average in 2025 and 10.1 months in the first nine months of 2026, by [a law firm’s count](https://www.dechert.com/content/dechert/en/knowledge/publication/2026/10/DAMITT-Q3-2026.html). Hollis even remembers fourteen.

**25. `candles`: "My investors count 20% a year."** (three places)
What the investors of a fund get before the fund shares in the gain is 8% a year in about four funds out of five ([a law firm’s count](https://www.goodwinlaw.com/en/insights/publications/2023/11/insights-otherindustries-pif-half-of-private-investment-funds-set-hurdle-rates)). 20% is what the fund aims at, and it is also its usual share of the gain. A student who learns it from Corinne mixes up the three, and the question comes up in every interview about buyouts. The fixes say that the fund is meant to make 20% a year. No number changes.

**26. `wells`: nobody says that a record year is not a normal year.**
EBITDA was $15.2m, $18.6m and $27.2m. The company is valued at 6.1x the last one and "above the middle of its peers, because it grows faster". Whoever values a company that lives from the oil price asks what it earns in the middle of the cycle, and near the top the multiple is usually low and not high ([appraisers on oilfield services](https://mercercapital.com/insights/blogs/energy-valuation-insights-blog/2026/how-do-business-appraisers-account-for-cyclicality-when-valuing-oilfield-services-companies/)). The average of the three years is about $20m, and the $178m is 8.8 times that. Dana already asks how much of the growth was oil, and one more sentence from her closes the gap.

**27. `name`, the page with six signatures: nobody says where its $2.9m come from.**
The verdict says that settling it in the first month was worth $2.9m, because that was the only week in which the conversation was cheap. The reason that holds is another one. Dogwood’s final offer is $144.6m with the page and without it. Asked at the kitchen table, after it has been chosen, Dogwood takes 2% off for keeping the name for ten years. With the page it makes the same promise for nothing, because every buyer knew of it before it bid against the others. That is the lesson to repeat in an interview, and the fix says it.

**28. `name`, the kitchen table: 55% cannot sell Ruth’s 45%.**
"Let them vote" works, and the page does not say how. In a sale of shares everybody has to sign for their own. A majority gets there through a merger, or where the family’s agreement lets it sell for everybody. In Nebraska, where the company is, a majority of the votes cast at a meeting is enough for a merger unless the company’s own papers ask for more ([the statute](https://www.nebraskalegislature.gov/laws/statutes.php?statute=21-2%2C164)). Ruth could then ask a court for the fair value of her shares, and buyers know that. "How did you sell it if she said no?" is the obvious question.

**29. `name`, the old plant: nobody tries the obvious.**
An empty building takes $2.1m off the price. Any banker would first ask whether the family can keep it out of the sale, and the page does not say why it cannot. One sentence in the mandate is enough.

**30. The first letters lack what makes them first letters.** (`bids.ts`)
They do not say that they bind nobody. They do say how many days of time alone each buyer asks for, and that belongs in the letter of intent at the end. The app’s own glossary and the question `ma.process` have it there, and guides to such sales say that a first letter [has no exclusivity](https://mnacommunity.com/insights/ioi-in-mergers-and-acquisitions/) or [rarely asks for it](https://waveup.com/blog/ioi-vs-loi/). And no letter says that the price assumes a normal amount of working capital, although Dana builds on that later ("The price assumes a normal amount of working capital in the business on the day we hand it over"). What a first letter has to contain is a standard question.

**31. The buyer list has six names, and no letter tells them what to write.** (`buyers.ts`)
The app’s own glossary describes an auction with 60 teasers, 30 signed NDAs, ten first bids, four meetings with the managers and two final bids. Even a narrow sale goes to between five and twenty buyers, and a broad one to many more ([a marketplace for such sales](https://www.axial.net/forum/how-many-buyers-to-approach-selling-your-business/)). A student who says "we had a list of six and called three" will be asked why. The process letter, which says when offers are due and what they have to cover, is in the glossary and in the drill `ma.process`, and the simulator goes from the book to the first offers without it. Two short additions repair both.

**32. `wells`, what a finding costs: the ground in Odessa is "found" again.**
On the best way through it was in the book, and the first letters already had the $1.6m off. Four weeks later it stands among the findings, and nobody says that it must not be taken off a second time. That is the point a seller’s banker would make first.

**33. `wells`: "Every buyer of a company like this sends somebody to drill a few holes in the yard."**
The first step is a visit, the old records and a few interviews, and nobody drills. Holes come second, where the first step has found something ([the EPA](https://www.epa.gov/sites/default/files/2020-07/documents/assessing_brownfield_sites.pdf)). Here the old tank is a good reason for them, and the fix puts the two steps in order.

**34. What is held back, when no claim comes.** (`close.ts`, every deal without a claim)
When there is a claim, the verdict says that it was luck. When there is none, it says only that the escrow was free. So the lesson of `wells` is that leaving $17.5m with a third party for eighteen months beats a policy for $0.6m. It was luck there too, and at 4% a year the wait alone is worth about $1m to Gail. Part c has better words for both answers (`guard/no-claim-policy` and `guard/no-claim-escrow`), so I took mine out.

**35. One more round: "what it would take to sign this week".** (`final.ts`)
What is signed that week is the letter that gives the buyer time alone. The contract comes five to eight weeks later, and a scene after that is called "Two days before signing". "To sign the letter this week" is clear.

**36. `candles`, who checks the books first: the report takes twelve days.**
Such a report takes roughly four to five weeks ([an accounting firm](https://www.sikich.com/insight/sell-side-due-diligence-focus-on-needs-with-quality-of-earnings-report/)). Twelve days can only be what it adds while the book is being written anyway, and the page should say so.

**37. `name`, the statements: "They made boots that nobody bought. That sits in the balance sheet and not here."**
Most of it does. Making more than is sold also lifts profit, because the rent and the wages of the plant are spread over more pairs, and the share of the unsold ones waits in inventory. Accountants look for that first when a company has made too much. "Most of that sits" is enough.

**38. `candles`, `bolts` and `rival`: the same fund is two different people.**
In `candles` Larch Street Capital has sold nineteen companies and has to sell this one within the year. In `bolts` and `rival` it is one of the buyers, "invests the money of a few families" and "has no date by which it must sell". The fix gives the family fund in those two deals another name from the app’s own list. (The name in `candles` comes from the company maker and stands on two more pages, so it cannot be swapped there.)

Seen here too, and already in part c’s list: "It does not cover what we knew and did not say" on the page about the policy is the wrong way around. What is left out is what the buyer knew.

## For whoever puts the lists in

The texts of parts a, b and c fit together. All of them were put into one copy at 06:00 UTC, together with the repaired comparison of part c (`judge.patched.ts`), and all eight deals were played there. No price and no day moved, the types are right, and in 1,680 plays with random choices no verdict spoke of $0m or called the buyer of the company useless. Two texts of part c are too long for the tests, where a colleague may say 50 words at most: `terms/letter` has 51 when the buyer has a long name, and `gifts/shares` has 62.

## How much was checked

All 30 tasks and all 42 judgments of the three deals, each with the options that the paper prints, the sources of the three mandates, `buyers.ts`, `bids.ts` and `meetings.ts` in full, and `call.ts`, `pitch.ts`, `papers.ts`, `final.ts`, `close.ts`, `market.ts`, `money.ts` and `judge.ts` as far as these deals reach them. The three deals were also played 1,200 times with several random choices each, and after that all eight written deals and 45 made-up ones another 1,680 times. Every play came to an end, and none broke. I read the 380 sentences that appear only in the first 1,200, and of the others what the scenes from the buyer list to the meetings say. Most of findings 5, 14 and 20 come from there. The fees, the odds and the buyers’ rule for bids were taken as they are.

Not checked: the made-up deals beyond that, and how the pages look on a phone. Links were checked on December 31, 2026. That a first letter already speaks of working capital (finding 30) is general knowledge of the trade. The pages I found put it in the letter of intent.
