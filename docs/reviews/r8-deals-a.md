# R8, deals, part a: `bolts`, `boat`, `studio`, and the scenes from the first call to the sale book

Checked on December 30 and 31, 2026. I played the three deals from their pages first, wrote down my own answers, and only then opened the answers and the sources. To see how often a fault occurs I also made the eight written deals and the first 60 made-up ones and counted, so "34 of 68" below means those.

Every number that a student is asked for came out the same when I worked it out again. What is wrong is around the numbers: facts that two pages tell differently, rules that are told the wrong way around, and hints that wait at the wrong number. Most serious first. Everything that can be repaired by swapping a line or two is in `.tmp/review/r8-deals-a/fixes.json`, under the name in brackets. Findings 2 and 19 were also made by the colleague of part c, and the fixes for those two are in the file of part c. No fix of mine changes the answer to a question or the money in a deal.

## Certain

**1. The student has to leave out a company with a takeover offer, and no page says that there is an offer.** (`pitch/peers.offer`)
Where: `pitch.ts`, "Who it is like", seen in `bolts`. Medeiros Bearing sells bearings to paper mills and mines, has moderate debt and trades at 13.4x. That is all the page and the answer to choose from say. Picking it is marked wrong, because "It has agreed to be bought at $35.04 a share". Dana asks for takeover offers to be taken out, and nobody can see this one. When I answered blind I picked it. The same happens in `wells`, `candles`, `rival`, `gifts` and in 34 of 68 deals. The drill for the same skill leaves such companies out on purpose (`src/drills/val/comps.ts` says why). Right: the offer stands under the table as a fact, the way the page of past deals does it, and the student decides what it means.

**2. The note on insurance says the opposite of what such a policy does.** (part c: `guard/covers`)
Where: `close.ts`, "What is held back", in every deal. It says: "It covers what nobody knew. It does not cover what we knew and did not say." The policy that lets the escrow fall to half a percent is written for the buyer. It leaves out what the *buyer's* people knew before the closing. It does pay the buyer when the seller hid something, and that is the one case in which the insurer may then go after the seller. A student who repeats the note in an interview is wrong on the one point that gets asked. How I know: [a broker's guide](https://www.thomsonreuters.com/en-us/posts/wp-content/uploads/sites/20/2023/09/Guide-to-Representations-Warranties-Insurance-2023-Woodruff-Sawyer.pdf) (fraud cover that only the buyer's policy has, and an exclusion for what the buyer knew), and [another broker](https://wtwco.com/en-us/insights/2023/09/the-importance-of-being-earnest-about-subrogation-rights) and [a law firm](https://www.carltonfields.com/files/Uploads/Documents/2016/RWI/RWI_SubrogationRights-1.pdf) on what the insurer can claim back from the seller. A policy written for the seller would fit the note, but it would not free the escrow.

**3. A fund that "has not owned a company in this industry yet" bought one on an earlier page.** (`bolts/b6.name`, `boat/b6.name`)
In `bolts` the page of past deals says that Tannery Row Capital bought Westmere Bolt & Screw in November 2023 for $327m. In `boat` it says that Millrace Capital bought Beckett Exteriors Supply in April 2026 for $75m. Both are then introduced on the list of buyers as new to the industry. This happens in 7 of 68 deals. Both names come from one list of funds and nothing compares them. The fixes give the two funds other names. The lasting repair is in `financial()` in `src/finance/company/buyers.ts`: for a fund of the kind "platform", also skip the buyers in `pastDealsOf(c)`. That moves names, so tests that mention a buyer may move.

**4. What was in the book is taken off the price a second time.** (`all/price.twice`)
Where: `meetings.ts`, "What a finding costs", in `bolts` and `boat` when the student tells early, which is the best answer there. The ending says "Every buyer had the rent on the warehouse in its first letter". Six weeks after the first letters the same rent is on the list of findings, "from our own book", and the student works out that $1.9m should come off for it. A seller's bank answers that the letters have it already. The fix lets Dana say that. The sum stays. The colleague of part b found the same in `wells`.

**5. What the ending says about hiding something is wrong in three ways.** (`papers/snag.never`, `papers/snag.room`, `papers/snag.tries`)
Where: `papers.ts`, "The thing in passing". First, the verdict: "Found late, it cost $4.7m on top, because by then one buyer was left and it could name its price for the surprise." In `studio`, `wells`, `candles`, `gifts` and in 43 of 68 deals the thing comes out in the second round, and two to four buyers are still there at the final choice. Right there: every buyer begins to wonder what else was left out.
Second, when hiding cost nothing extra, the page says "The buyers found the rent on the warehouse in the data room." The student had chosen "Leave it out and tell nobody", with the note "It is not in the book and not in the data room". I got this in `bolts` and eight made-up deals after a weak start (the first four numbers wrong and a low price range), and once in `gifts` with random choices.
Third, somebody who did tell can read "Leave it out and tell nobody" as the better way. That is rare: 3 of 189 random plays, two of them in `candles`, and 14 of 272 plays with a weak start. In the made-up deal 8 the text beside it praises the data room. The test in `deals.test.ts` knows that hiding can look clever, and leaves those plays out.
The seller signs that everything has been told, and [a limit in the contract does not protect a deliberate lie](https://www.hunton.com/insights/legal/de-court-addresses-fraud-claims-in-manda-no-recourse-transaction). The fixes say so, and hiding is no longer offered as the better way. A student can still choose it and is still judged on it. This changes the amount in that one row and nothing else: no price, no wire and no best result in 68 deals. It matters most in `bolts`, where hiding the rent costs $0.4m and the data room $0.6m, so a student who tries all three finds that hiding is the better of the two.

**6. After a poor sale the ending praises ways in which nothing would have been sold.** (`judge/unsold.skip`, `judge/unsold.limit`, `judge/unsold.call`, `judge/unsold.say`, `pitch/number.tries`)
Where: `judge.ts`, which looks for the best other choice in every row. In `studio`, play the sensible way and call only the last two funds on the list. Five rows then name a better way, each for the same $15.7m: "Say $186m to $218m", "Leave it out and tell nobody", "Leave out the whole list", "Go out with the contract as it is" and "Name a larger number". Beside the first one stands "The offers came in below the $148m you had named", and the advice is to name more.
In the plays behind these rows Yolanda has been promised so much, or trusts the bank so little, that she refuses every offer. The game counts the company she keeps as worth more than the poor price. That can be so, and the lesson would then be to say no at the end. No row says that nothing would have been sold. I counted 225 such rows, in 31 of 136 plays with two of the weaker buyers and in 81 of 400 plays with random choices, and none of them mentions it. It never happens on the sensible or the best path, so it only meets the students who need the advice most.
Right: for somebody who sold, a way that sells nothing is not a better way. Four small swaps in `judge.ts` (a file of part c) do that, and one in `pitch.ts` stops offering a range 25% above the fair one. With them no such row is left, and all 68 deals end the same. In the `studio` play above only the real mistake is left: not calling Sycamore Ridge, which cost $35.8m.

**7. `studio`: the competitor from New Mexico is introduced as a company in Louisiana.** (`studio/b1.what`)
The list of buyers says that Sycamore Ridge "rents out sound stages, lights and cameras to film crews in Louisiana", which is where our own company is. The next line says "two states further west", and its promise, its risk and three people say New Mexico. The first line is written by the company maker. The fix writes it by hand with the same numbers.

**8. The hints for a forgotten line wait at a number nobody gets.** (`call/books.taxes`, `call/books.interest`)
Where: `call.ts`, "The statements arrive". The hint "The taxes are missing" is worked out without the line called Other. In `bolts` a student who forgets the taxes writes $6.3m and is told nothing, because the hint sits at $6.4m. In `boat` it sits at $7.2m, where both taxes and Other are missing, and the real mistake, $7.8m, gets the note about depreciation. The hint for taxes or for interest fails in 66 of 68 deals. There is no hint at all for leaving out Other, the likeliest slip. In `boat` taxes and depreciation are both $1.5m, so those two mistakes cannot be told apart; the first hint could say that one line of $1.5m is missing.

**9. Two pages give two answers to "what can a fund pay".** (`all/fund.basis`)
On day 19 the chart says that a fund that wants 20% can pay up to $79m in `bolts`, $101m in `boat` and $138m in `studio`. Later the student works out the same thing and gets $72.9m, $95.0m and $131.8m. The chart (`field4` in `pitch.ts`) adds the add-backs in the book. The question (`fundSums` in `buyers.ts`) stays at EBITDA of $7.9m, $10.4m and $19.3m, and no page says so. The fix says it. Better would be to add them in the question too, which moves its answer in every deal.

**10. Size is a reason to leave a company out in one line and no reason in the next.** (no text fix)
Where: `peersOf` in `src/finance/company/peers.ts`. A company that is eight times larger or more can be marked wrong with "its multiple does not carry over". In the same question one that is even further away can count as right. In the made-up deal 17 the wrong one is 16.5 times larger and the right one 24.7 times; deals 32, 51 and 60 do the same. In the three written deals nothing is marked wrong for its size, and the median still counts Kestrel Ridge Oil (84 times the revenue of the bolt company), Kingsmere Beverage (11 times) and Avila Movie Company (11 times). Repair: in `peersOf`, do not take a company into the group that belongs when its revenue is eight times apart or more. That moves peers, medians and charts in most deals.

**11. "Told late, it would have cost $0m more, and two weeks of arguing."** (`papers/snag.early`)
Where: `papers.ts`, the verdict on telling early. In `boat`, played the sensible way, it prints exactly this. In `bolts` it names $0.4m, and that is what hiding the rent would have cost; telling late costs $0.6m. The same mix-up is in three of the made-up deals, and `papers/snag.tries` under 5 repairs it too. And in no deal does telling late take a day longer: `bolts` closes on day 246, `boat` on day 230 and `studio` on day 274 in all three cases, and so it is in all 68.

**12. `boat`: "A bank has to answer when a buyer's lawyer asks what the company has promised."** (`boat/snag.found`)
It does not. A bank keeps its customer's business to itself and answers the customer, or somebody the customer has allowed to ask. Illinois, for one, [has it in its banking law](https://lig.ilga.gov/legislation/ilcs/documents/020500050K48.1.htm). In practice the buyer's lawyer has the company ask, and the seller signs a list of everything it has guaranteed.

**13. After a low number, "Another bank had said more, and Stan asked why."** (`pitch/number.low`)
No other bank has said anything in `boat` (a brother-in-law who sold a car wash), in `studio` (a studio in Georgia) or in `name` (a friend who sells tractors).

**14. The chart called "Four ways to look at it" has three.** (`pitch/number.title`)
Listed peers, past deals, and what a fund could pay. The fourth way is the share price, and none of the companies for sale is listed. No deal of the 68 has four.

**15. `boat`: 95 branches "to the north of here" that are in the Great Plains.** (`boat/b1.west`)
The line above says "in nine states in and around the Great Plains", which lie [to the west of Indiana](https://plainshumanities.unl.edu/encyclopedia/intro.html).

**16. `boat`: the ending holds the student to something Stan never said.** (`boat/owner.karen`)
"Set that next to what he asked for on the first day" and "Stan asked for more than money on the first day". On the first day he says that Karen runs the company better than he did. That she has to stay is only written in the file next to his name, and he says it for the first time on day 165.

**17. `bolts`: a lease that ends "next June" and is still running in September.** (`bolts/snag.june`)
Theo writes in late February 2027 that "The lease ends next June". In September the buyer's lawyer says "It ends in June". It has to be June 2028, so the note should say "in June of next year".

**18. "The statements stop at net income, because that is what the tax office asks for."** (`call/books.why`)
Theo says this in every made-up deal. The tax office works from taxable income, which is another number. Statements end at net income because the accounting rules do, and EBITDA is missing because [it is not one of their measures](https://www.sec.gov/corpfin/non-gaap-financial-measures).

**19. After a sale with insurance the owner "had $9.8m on the day of the closing".** (part c: `guard/no-claim-policy`)
A tenth of the price would have been held without insurance. With it, half a percent still is, for a year. So it is 9.5% of the price, $9.3m in `bolts`.

**20. `boat`: Dana wants the logbook of a boat that is not in the book.** (`boat/logbook`)
"Then the book says $10.9m. I will need a paper for every line. For the boat I will need the logbook." She says it whatever the student chose, and on the sensible path the boat has just been left out.

**21. The ending speaks of a half-right line as if all of it stood, or all of it fell.** (`call/addbacks.real`, `call/addbacks.tookout`)
Where: `call.ts`, the verdict on the list of add-backs. Leave the boat out, and it says "You left out the boat and its captain. That was real." Half of the boat was for customers. Put it in and leave another fair line out, and it says "The buyers' accountants took out the boat and its captain." They took $0.1m of $0.2m. 25 of 68 deals have such a line. In 22 of them, `boat` and `studio` too, the sensible play is told that all of it was real, and "took out" came in all 25 plays in which I tried it. Part b repairs the same slip in the scene before (`all/found.gone`).

## Likely

**22. `studio`: the best way through sends out a book that leaves out the most important number.** (`studio/snag.asked`, `studio/renew.owner`)
The student is praised for keeping the 5% out of the book and in the data room, and then for having the largest customer sign for five years at 5% less before the book goes out. So the book tells of a signed contract with a customer that is 31% of sales, it does not say that the price fell, and it still shows EBITDA of $20.0m, which the bank by then knows to be $1.1m too high. The best first letter says $168.5m and the best final offer $160.6m. What a careful bank keeps from the competitor is the rate. That the price went down, and what it does to EBITDA, goes to everybody. The ending says that "Buyers knew from the book that there was something to ask about", and no page shows it. The first fix makes the book say so. The same sentence about the book stands in 13 of the 60 made-up deals, where Dana has only said "They will find it" (`papers/snag.folder`). Taking the $1.1m out of the EBITDA in the book after the signature would be the full repair, and it moves numbers.
In the same scene the customer says "I hope you are not selling", gets half of the truth, and signs. And nobody checks whether the contract goes on under a new owner, which is [the first thing a buyer looks for](https://www.potomaclaw.com/news-Change-of-Control-Problem-Nobody-Owns-in-M-and-A-Until-Its-Too-Late) in a contract like this one. The second fix adds a line for each.

**23. How the bank gets the job is never explained.** (`papers/teaser.letter`)
Amparo asks "Where do I sign?" and nobody says what. The letter between owner and bank is a common interview question. Nearly every bank wants the job alone, [six to twelve months are standard and a tail of twenty-four months is typical](https://www.axial.net/forum/how-to-structure-the-investment-banking-engagement/). [Three quarters of advisers charge something before the sale, and three quarters have a minimum fee](https://www.firmex.com/wp-content/uploads/2024/07/Firmex-MAFeeGuide-US.pdf). The glossary explains the letter, the retainer and the tail, and no deal uses any of the three words. The game only shows a success fee, "paid only because it closed". The fix lets Renata say it in one line before the first page goes out. The wire (`money.ts`, part c) could add that many banks also charge a smaller fee before the sale, and that about half of them take it off this one.

**24. A line that is half right can only go in whole or not at all.** (`call/addbacks.half`)
In `boat` half of the boat was for customers ($0.2m on the list, $0.1m stands). In `studio` one of two bills comes every year ($0.4m and $0.2m). The page tells the student so, and the best answer is to put in all of it. The ending agrees: "They left the rest of it in, and that was worth more than the questions it raised." So the game rewards a number that everybody knew to be half wrong. On a real desk only the part that stands goes in, and [an adviser's guide for sellers](https://ctacquisitions.com/?p=8053) says the same of costs that are partly private. The fix says that. A third choice, "put in the part that stands", would be right and moves numbers.

**25. `bolts`: nobody asks the brother for a new lease.** (`bolts/snag.early`)
The building belongs to a relative, the rent is far below the market, and the lease ends nine months after the sale. Taking the difference off EBITDA is right ([the usual adjustment](https://www.benchmarkintl.com/insights/ebitda-adjustments-for-a-related-party-rent-expense/)). The other half is [a new lease at a market rent, signed with the buyer](https://djholtlaw.com/owner-perks-and-related-party-payments-before-selling-a-minnesota-practice/), and it is missing. It costs nothing more, because the price already carries the higher rent.

**26. `boat`: the one thing that could stop the best buyer is never mentioned again.** (`boat/b1.brand`)
The card of Sycamore Crossing says that one of our brands does not sell to it, and the company's page says that each brand can choose its distributors again. In the final comparison it says "It has the money" and 95%. Whether the brands will stay is the first thing one asks about a distributor. I looked for a page from this trade that says so and found none, so take that sentence as practice. The rest is the game's own text. The fix repeats the risk where the student decides. The 95% is too good for it.

**27. `boat`: nobody asks what the boat did to the taxes.** (`boat/boat.taxes`)
The company has paid for a boat and a hunting lease for years. A yacht and a hunting lodge are the first two examples that the tax office gives of [places whose cost a business generally cannot deduct at all](https://www.irs.gov/pub/irs-prior/p463--2025.pdf), with customers on board or without. Whoever buys the shares takes over the old tax years, so it is one of the first things a buyer's accountants ask, and at the end Stan promises in the contract that "the taxes are paid". The whole deal is built around this list, and no page mentions it. The fix puts the question into the scene in which the accountants arrive.

**28. `boat`: "It goes in with the debts, at $1.4m."** (`boat/snag.debt`)
On every later page, and in the wire that the student works out, the debt stays at $15.5m, because the game takes the $1.4m off the price. A student who believes Dana adds it to the debt and gets the wire wrong.

**29. The teaser question says that earnings only come with the book.** (`papers/teaser.answer`)
Its own first card puts revenue and the EBITDA margin on the page without a name, and that is right.

**30. `studio`: "What the founders pay themselves", with payslips for three people.** (`studio/pay.founder`)
There is one founder. She bought the first warehouse alone, and the company's page says "Its founder still owns most of it".

**31. `bolts`: "her page ends four lines below it".** (`bolts/books.lines`)
Below EBITDA come depreciation, interest, other, taxes and net income. The page ends at the fifth.

**32. The sentence for the interview quotes a multiple that a banker would not.** (no text fix)
Where: `story()` in `src/deals/words.ts`. It tells the student to say that `bolts` sold for 12.4x "the EBITDA in its books", `boat` for 14.0x and `studio` for 10.2x. On the EBITDA the buyers were shown it is 11.5x, 11.7x and 8.2x, and those are the numbers people compare. 14x for a distributor of air conditioners invites a question that the student cannot answer. `Deal` has no field for the EBITDA in the book, so this needs one.

**33. Two things an owner asks on the first day are missing in all three deals.** (`pitch/number.tax`)
What is left after tax, and whether the buyer takes the shares or the assets. The dial on day 19 says "before tax", and that is the last word on it. These companies pay taxes of their own, so a sale of the assets would be taxed twice. That is why every offer in the game is for the shares, and nobody says so. The drills of `ma.structure` teach the topic. The fix gives Dana one line after the owner has heard the number.

## How much was checked

All of the three deals: every scene, every single choice and what it leads to, every possible list of add-backs and of buyers (641 plays), every number, every ending, and every line in the three mandate files and in `call.ts`, `pitch.ts`, `papers.ts`, `bids.ts` and `run.ts`. I also read the later scene files, the market and money files, and the part of the company maker that writes peers, past deals and buyers. For findings 5 and 6 I also played all 68 deals with a weak start, with only two of the weaker buyers, and about 700 times with random choices.

Looked up and found right: that rent below the market lowers EBITDA, and the size of the bank's fee. The three shares in `money.ts` all stand in the fee guide above, but only 1.8% at $150m is called an average there. The 3.9% at $20m and the 2.0% at $100m come from its sample letter, which is made of the most common answers. The comment in the code calls all three averages. Part c asks the same under `money/fees`. The $133.9m threshold for an antitrust filing is [the one for 2026](https://www.ftc.gov/enforcement/competition-matters/2026/01/new-hsr-thresholds-filing-fees-2026). Part c has a line for it (`wire/filing`). It will not show in `studio`, where $163.8m is paid for the business and about $109m of it for the shares. Whether the repaid debt counts there is a question for a lawyer, and I left it.

The fixes were put into a copy of the source. The copy passes the type check. All 68 deals, played the sensible way and the best way, end with the same buyer, price, dates and wire as before. The project's own checks for wording and sums report nothing on the changed pages. The fixes of parts a, b and c, as they stood at 06:00 UTC on December 31, also go together: nothing collides, the types are right, and my three deals end the same. The test suite itself was not run, because this review may not run it.

Not reached: how the pages look on a phone. The usual escrow and the price of the insurance belong to parts b and c, and I did not look them up. The limit on pages that can be fetched ran out several times. In none of my three deals does anybody order a report from accountants of the seller's own. The source of part b sees one in about half of the sales by founders, so I count that as a choice and not as a mistake; only `candles` shows the step. Three calls to buyers are few; [an advisers' site](https://www.axial.net/forum/how-many-buyers-to-approach-selling-your-business/) gives 5 to 20 for a narrow sale and more for a broad one. Part b has a fix for that.
