# R8, part deals C: `rival`, `gifts`, two made-up deals, and the scenes from the final bids to the wire

What was checked: the deals `rival`, `gifts`, `fresh-3` and `fresh-12`, and the shared files `final.ts`, `close.ts`, `market.ts`, `money.ts`, `run.ts`, `judge.ts` and `words.ts`. I answered every question first and opened the answers afterwards. Where I write "68 deals", I let the engine play the eight written deals and the made-up deals 1 to 60 and counted.

Every number that the student is asked for came out the same as mine, and so did every line of the four wires. What is wrong sits elsewhere: in the comparison at the end, in the law, in what the closing scenes say about contracts, and in the past deals behind the first number. The most serious findings come first. "Certain" means that a sum, a source or the page itself settles it. "Likely" means that a careful interviewer would object. The names in brackets are the entries in `.tmp/review/r8-deals-c/fixes.json`. An entry with no new text needs a change in the code, and it says when numbers move.

## Would teach something wrong

### 1. The comparison at the end blames the wrong decision (certain) (`judge/compare`, `judge/how`)

- **Where:** `src/deals/engine/judge.ts`, so the verdicts of every deal, and with them the last page.
- **What it says now:** In `rival`, make every sensible choice and only open all files to Tallyhouse. Tallyhouse leaves, and Larch Street Capital buys the company for $212.7m. The verdict on the files is "In the end the company went to somebody else for as much, so it made no difference." Renata names "Who gets a call" as the largest mistake. The same play with a few outsiders reading the prices leaves the owner $271.2m and not $206.9m, so the files cost $64.3m. In `bolts`, make every sensible choice and invite only Larch Street Capital to meet the managers. That costs $23.2m. The page charges $19.8m to the invitation and the same $19.8m to the list of calls, which was fine, and Renata names the calls.
- **What is wrong:** The page plays the deal again with one other choice and keeps all the later ones. In the other `rival` Tallyhouse is still there, and the student takes Larch Street anyway, because that is what the student did later on. So the choice seems to cost nothing. It also happens the other way around. A later mistake does not fit the other deal any more, it is repaired there and only there, and its cost lands on an earlier decision that was right.
- **How I know:** I played 1,299 deals with one mistake that costs more than $3m and sensible choices after it. In 445 of them (34%) an earlier decision that was right is charged more than $3m. In 507 (39%) another scene is named as the largest mistake. In 130 the mistake itself is said to cost nothing. Sales that fail show it best. I played 2,208 deals with several mistakes at once, and 118 of them failed. On 15 of those pages no decision is said to have cost anything, and the last line still says "Go back and find the day it turned".
- **What is right:** Keep the student's later choices for as long as they still make sense in the other deal, and let the same sensible person finish both. I built this in a copy. The 445 become 41, the 15 pages without a culprit become 6, and in `rival` the files are charged $58.4m and named first. The entry describes it step by step, and the working version is `.tmp/blind/r8-deals/c/run/judge.patched.ts`. No price and no wire moves. If there is no time for it, take the sentence about "no difference" away at least, because it is false.

### 2. The last page tells the student to call insurance a mistake because nothing happened (certain) (`judge/luck`, `guard/no-claim-policy`, `guard/no-claim-escrow`, `guard/usual`)

- **Where:** `src/deals/words.ts`, "A decision you would change", and `close.ts`, "What is held back".
- **What it says now:** Play `rival` the best way and have the promises insured. The page then offers this for the interview: "You had the promises insured. The better way: leave a tenth of the price in escrow. The policy cost $1m, and nothing ever turned up." The same comes in `gifts`, `boat`, `wells`, `studio`, `bolts` and `fresh-3`.
- **What is wrong:** Whether a claim comes is luck, and nobody can know it on the day. In 51 of the 68 deals no claim comes, and the escrow is "better" in all of them. In 17 one comes, and the policy is better in all of them. That is hindsight. By the simulator's own odds the policy is the better choice: a claim comes in about three deals of ten and takes 2% of the price, so 0.6% on average, and the policy costs 0.3% and $0.1m. The owner also does not wait eighteen months for a tenth of the price. In `gifts` that tenth is $10.8m of the $13.0m in cash that is left on the day.
- **What is right:** Leave this row out when the page looks for the decision to change. Say in both verdicts that it was luck. Let the engine's sensible person take the policy. The verdict also has a wrong number: with a policy half a percent is still held back, so in `rival` it is $27.4m more on the day and not $28.9m. Parts a and b found pieces of this as well.

### 3. Large sales close without the antitrust filing that the law asks for (certain) (`wire/filing`, `wire/filing-line`, `rival/filing`)

- **Where:** The morning of the wire, in every deal in which more than $133.9m is paid for the shares. That is 33 of the 68: `rival` ($287.9m), `fresh-12` ($216.6m), `wells`, `candles`, `name` and 28 more made-up ones.
- **What it says now:** Nothing. The money moves about nine days after the signing. In `rival` the page of offers says that "a regulator will want to read about it", and nobody mentions the regulator again.
- **How I know:** [Since February 17, 2026 the line is $133.9m](https://www.ftc.gov/enforcement/competition-matters/2026/01/new-hsr-thresholds-filing-fees-2026), if the two companies are also large enough, and [after the filing nobody may close for thirty days](https://www.everycrsreport.com/reports/LSB11418.html). The second test asks for a company with $267.8m of sales or assets on one side. In 25 of the 33 the buyer's sales alone are above that, `rival` and `fresh-12` among them. In seven more its assets would decide, and in one the buyer is a fund. The glossary of this app explains the filing, and question `ma.process-01` ends with "close once the approvals are in".
- **What is right:** One line on closing morning: a sale of this size usually has to go to the agencies first, it went there when the letter of intent was signed, and the thirty days are over. The days fit, because in all 33 deals 45 to 105 days pass between that letter and the wire. `rival` gets a line of its own, in which the agencies take sixty days. Part b has the matching line for `candles`.

### 4. `rival`: the deal about what a competitor may see never says that there is a law (certain) (`rival/less-label`, `rival/less-verdict`, `rival/clean-law`, `rival/all-law`)

- **What it says now:** The three ways to handle Tallyhouse are judged by money alone. One of them is "No prices and no customers until it has signed".
- **What is wrong:** Until the sale has closed the two are competitors, and antitrust law does not let competitors show each other their prices. The signing changes nothing about that. The good answer, a few outsiders who read the prices and report without names, also has a name that an interviewer will ask for: a clean team.
- **How I know:** [The Federal Trade Commission on what buyer and seller may show each other](https://www.ftc.gov/node/54281). It suggests hiding names, adding prices up, and giving the files to people who do not set prices.
- **What is right:** Take "until it has signed" away, name the clean team, and say in the verdict on the open files that they can also break the law.

### 5. The note on the insurance says the opposite of what the policy does (certain) (`guard/covers`)

- **What it says now:** "It covers what nobody knew. It does not cover what we knew and did not say."
- **What is right:** The usual policy belongs to the buyer. It leaves out what the buyer knew. It does cover what the seller hid, and the insurer can then go after the seller. [A law firm explains it](https://www.lowenstein.com/media/6106/20200914-reps-warranties-insurance-five-myths-dispelled-eric-jesse.pdf), and question `ma.process-08` of this app has it right. Part a found the same.

### 6. With a policy a claim costs the owner nothing (certain, moves numbers) (`guard/first-loss`)

- **Where:** `money.ts`, seen in `fresh-12`, `name` and `candles`: "The insurer paid it", and the small escrow comes back in full.
- **What is wrong:** No such policy pays from the first dollar. [The part that it does not pay is near half a percent of the price today](https://www.hubinternational.com/products/proex/the-advocate/2026/03/2026-transactional-risk-briefing-for-private-equity/), and the small escrow is held back for exactly that. A student who says that the insurer paid everything will be asked what the escrow was for.
- **What is right:** A claim takes the small escrow first. The owner gets $1.1m less in `fresh-12`, $0.7m less in `name` and $0.9m less in `candles`. Insurance stays the better choice in all three. Part b has the same finding, a second source and the words to put in. [Sellers bear this first part much less often than they used to](https://www.deallawyers.com/blog/2026/05/rwi-who-pays-the-premium-retention.html), and then nothing is held back at all. As long as the simulator does hold a small escrow back, a claim has to take that first, because it is there for nothing else.

### 7. The owner always pays for the policy, and nobody says that this is the exception (certain) (`guard/who-pays`)

- **Where:** `close.ts`, "What is held back", in every deal.
- **What it says now:** Theo says "somebody pays an insurer to stand behind it", and the choice reads "An insurer, and the owner pays for the policy".
- **What is wrong:** In most sales with such a policy the buyer pays for it. [As of 2025 the seller pays about 17% of the time, and sharing the cost has nearly died out](https://www.deallawyers.com/blog/2026/05/rwi-who-pays-the-premium-retention.html). That page reports what an insurance broker counted and does not say how many sales it looked at. A student who says in an interview that the seller buys this insurance will be corrected.
- **What is right:** Two sentences from Theo: in most sales the buyer pays for that, and this buyer wants the 10%, so the owner would have to. No number moves.
- **In the same entry, likely:** What is held back comes up forty days after the letter of intent, when the buyer has the company to itself. [A law firm tells sellers to settle it in that letter](https://www.mintz.com/insights-center/viewpoints/2871/2025-03-31-seller-considerations-when-negotiating-letter-intent), because a buyer gives more while others are still there. That is a question interviewers like. One line from Renata says it, and the scene stays where it is.

### 8. The student can break a promise that was made on the same day (certain) (`final/promised`)

- **Where:** `final.ts`, after "Tell the best one what it would take to sign this week".
- **What it says now:** Renata reports: "Wexcombe Paper Company said yes before I had finished the sentence. The others have been told." On the same day the next page shows all four offers again and asks which one to take, and every one of them can be taken (seen in `fresh-3`).
- **What is right:** Only the buyer that said yes is still there to choose. The runner-up can still be called later, if the first one fails.

### 9. `gifts`: other people's money counts as the owner's cash, and nobody says why (certain) (`gifts/cash`)

- **What it says now:** In week 6 Dana says "$2.1m in the bank, $1.2m of it ours". On closing morning the student has to count all $2.1m. Somebody who listened to Dana gets $94.6m in place of $95.5m and is marked wrong.
- **What is wrong:** The sum is right, because every offer already has the $0.9m taken off. No page says so. On a real page the price would stay as it is, and the $0.9m would stand below it as something that counts like a debt.
- **What is right:** At least one sentence from Dana on closing morning. The entry has it. The better lesson, a line of its own below the price, would move every number of this deal.

### 10. `gifts`: a verdict of $34.7m that is mostly bad luck (certain) (`gifts/leave`)

- **What it says now:** Whoever leaves the later part tied to EBITDA reads that the owners would have had $34.7m more, with no word about odds. The verdicts on the other two answers name them.
- **What is wrong:** On the day of the choice the change was worth $6.3m, by the engine's own count. The rest is how the dice fell.
- **What is right:** Name the 62%, and give the student the fact that helps in an interview: over many real deals, sellers got [about 21 cents for every dollar that their later parts could have paid](https://learn.srsacquiom.com/rs/664-KLJ-520/images/2026-ma-earnout-and-milestone-trends.pdf?version=1).

### 11. The words that an interviewer listens for are missing (certain) (`words/process-1` to `-3`, `terms/letter`, `guard/names`, `pegs/below-zero`)

- **Where:** The last page has an answer to say out loud to "How does the sale of a private company work?". It speaks of a full book, first letters and records.
- **What is wrong:** It never says CIM, indication of interest, data room, letter of intent, purchase agreement or approvals, and the lesson and the questions of `ma.process` teach all of them. "Letter of intent", "exclusivity" and "representations and warranties" appear nowhere in the simulator, although three scenes are about them. In `rival` and in nine of sixty made-up deals the normal working capital is below zero (-$6.6m in `rival`), and nobody says why.
- **What is right:** The entries put the names into the sentences that are there. `terms/letter` also says which part of the letter binds, and it turns Dana's picture around: signing does not add another store, it sends all customers but one away.

### 12. When word gets out, the bank has the founder promise what nobody can know (certain in `rival`, likely in `gifts`) (`rival/leak`, `gifts/leak`)

- **What it says now:** In `rival` Renata writes to all landlords: "Prices stay, the name stays, and here is who to call." In `gifts` it is "What changes for them, which is nothing".
- **What is wrong:** Tallyhouse says on the page of offers that it would move every customer to its own system within two years, and prices are up to whoever owns the company next. In `gifts` Dunmere has not said which of the two help desks stays. A careful banker never lets a founder promise something for the next owner.
- **What is right:** What is true on that day: nothing has been sold, and their contracts stay as they are.

### 13. Made-up deals: being paid by the day is not what breaks the law (certain) (`fresh/day-rate`)

- **What it says now:** "For two years some people were paid by the day when the law says by the hour." It comes up in 12 of the made-up deals 1 to 60.
- **What is right:** [Paying by the day is legal](https://www.law.cornell.edu/cfr/text/29/778.112). What the law asks for is half as much again for the hours above forty in a week. The deal itself calls it "the unpaid overtime", so one sentence repairs it.

## The page contradicts itself

### 14. The range from past deals rests on the ones that the page warns about (certain, moves numbers) (`pitch/deals-warned`, `deals/listed-import`, `deals/listed-names`, `deals/listed-skip`)

- **Where:** Day 14 to day 19: "Who it is like", "What it could sell for" and "The number you say out loud".
- **What it says now:** In `rival` six past deals are on the page, and five of them count. Four of the five have a warning beside them: two are a different line of work, two are more than three years old. They give a range of 15.2x to 17.6x, so the student works out $261.4m to $302.7m. Four days later the right number to say is $205m to $240m, all of it below that range. The page even adds "Three out of four past deals brought 15.2x or more". Nobody says why the number is lower.
- **How often:** 166 of the 349 past deals that count in the 68 deals have a warning. In 23 deals it is more than half of them. In `rival` and four made-up deals (1, 41, 44 and 45) the number to say lies wholly below the range.
- **One company is on both pages:** Yardarm Technical Software is among the listed companies on day 14, with $34m of revenue and at 15.9x. On day 15 the student reads that it was bought in June 2026 for $475m, at 25.5x. A company that was sold is not listed any more. This happens only in `rival`.
- **What is right:** Three small swaps keep a listed company out of the past deals. I tried them in a copy. In `rival` the range becomes $237.4m to $242.5m, and the price and what the owners get do not move. Among the made-up deals 1 to 60 only `fresh-17` changes, because another company comes up there. For the rest: where at least three deals have no warning, count only those and name the ones that are left out. Everywhere else Renata should say why the number is lower.

### 15. The weeks alone with one buyer (certain) (`terms/no-difference`, `terms/step-in`, `terms/waiting`)

- In `rival`, played the best way, the row says "Brought $0.9m" and the sentence under it "It made no difference to the money".
- When a buyer asks for three more weeks, the page says "Nobody else was ready to step in". The note beside that very choice says that the runner-up "will still take our call".
- Whoever offers to sign this week has told the others that it is over. With 60 days alone the verdict then says that the runner-up "had stopped waiting", though it was not waiting on the first day either.

### 16. The letter gives another reason than the phone call (certain) (`retrade/letter`, `rival/retrade`)

- Two days before signing the buyer calls and gives a reason: customers in `rival`, the price of wax in `candles`, its own numbers in `gifts`. The letter on the same page always says "After a review of recent trading".
- In `rival` the buyer also says "We have looked at how many of your customers are also ours", even when the student showed it no customers. The new line ("We have thought again about how many of your customers are already ours") needs no list and fits every way of playing it.

### 17. Everything lands "in Wendell's account" (certain) (`wire/account`, `ending/owners`)

- The task on the wire asks what lands in one person's account. Wendell says on the first call that he owns 60% and that twelve relatives and others own the rest. The founders of `rival` and `fresh-12` own most of their companies, not all. "How much cash do the sellers get today?" is right for every deal.
- The last page does the same in large type: "$85.5m to Wendell Achterberg", "From the price to Wendell's account", "Reached Wendell". In `candles` it names a partner of the fund that owns the company. It also never says that tax comes off. The entry adds one sentence. The better repair is to write "the owners", "the family" or "the fund", which the engine knows already.

### 18. Two sentences that do not fit rare endings (certain) (`final/level-line`, `final/level-verdict`, `bids/enough-others`)

- In `fresh-27` the two best final offers are the same. Renata says "$0m is between them", and the verdict says "The two best were $0m apart".
- Invite one buyer in `gifts` and it drops out, so the sale fails. The verdict on the invitation says "there were enough others". The last line of the same page says "nobody was left".

## Likely

### 19. Every buyer asks for money back at the end (`retrade/always`, moves numbers)

- It happens in 68 of 68 deals, for 3% of the price on average, and in 67 of them nothing had happened that would explain it. The simulator's own source says that about one signed letter in three does not close on its first terms. A student will think that every buyer does this. Let it happen in about half of the deals when the buyer had little time alone and the runner-up is still there, and let Renata say why nobody called. That also rewards the choices that kept the runner-up there.

### 20. "There is no standard" for the peg (`pegs/standard`)

- Question `ma.process-07` says that the peg is often the average of the last twelve months, that a business with a season needs the same month of other years, and that the average is too low for a growing one. Here Renata says that there is no standard. The plain average also wins in `gifts`, where churches pay in January, and in `fresh-12`, which grows 12% a year. The new line agrees with the question. No number moves.

### 21. More time alone is never given for something in return (`terms/extension`, moves numbers)

- An extension always lasts three weeks. A buyer that needs 50 days and got 45 ends up with 66, so 45 days are worse for the owner than 30 or 60. In 64 of 68 deals 45 days are the best answer. "Thirty days, and more only if you confirm the price in writing" is a common answer of a sell-side bank, and there is no way to give it. [A law firm that writes for sellers](https://www.mintz.com/insights-center/viewpoints/2871/2025-03-31-seller-considerations-when-negotiating-letter-intent) advises 30 to 45 days at the start and one extension at most. It says nothing about a confirmed price, so that part rests on practice.

### 22. "The safer offer often comes out ahead" (`final/often`)

- This is a sentence to say in an interview, and the simulator does not bear it out. I built 6,101 tables of final bids. The runner-up was the safer one in 899 of them, and the odds put it ahead in 139, or 15%. "Sometimes" is right.

### 23. Made-up deals: the largest customer is called too early (`fresh/discount`)

- The text says that every buyer calls the largest customer before it signs. That call comes at the very end, from the one buyer that is left, because no owner lets four buyers ring its largest customer. The engine lets the hidden discount come out in the second round. Only somebody who hides it gets other numbers.

### 24. `gifts`: four smaller things (`gifts/escrow`, `gifts/shares`, `gifts/later-in-full`, `gifts/state`)

- The escrow is a tenth of the whole headline. $36m of that is the later part, which may never be paid. A tenth of what is paid at closing would be $7.2m and not $10.8m, and a buyer that still owes $36m would rather ask to take its claims off that. This moves numbers in every deal with a later part.
- $43m of the price is shares, and nobody says whether their number or their value is fixed. The end takes $6.5m off for "what the shares lost", which fits a number that was fixed at the signing. An interviewer asks exactly this. One sentence repairs it.
- On the page of offers the student learns to count later money at 12% a year less, so $36m after two years are $28.7m. The last page adds the $36m in full and does not say so. The order of the three answers stays the same.
- The gifts without a name are called money that "a buyer could not keep", and nothing more. [In Texas money whose owner nobody can find goes to the state after three years](https://codes.findlaw.com/tx/property-code/prop-sect-72-101.html), and Underhill in Dallas has kept it since 2014. A buyer's lawyer would find that in the first week. I did not check whether gifts to churches have an exception, so the new sentence only says that a lawyer looks at it first.

### 25. `rival`: two things that a careful bank would not let pass (`rival/nda`, `rival/customers`)

- Tallyhouse signed a confidentiality agreement before it got the book. When its salespeople then call the best customers with what was in the files, nobody mentions that. "What about the NDA?" is the first thing an interviewer would ask. The answer is the lesson of this deal: a signature helps little against a competitor, so you do not hand over what it could use.
- On the day she picks the offer Rosalind says that she is now going to call her customers. The closing is 78 days away, it can still fail, and in this deal word getting out costs 5% of what the company is worth. "On the day it closes" repairs it.

### 26. The fee stops falling at $150m (`money/fees`, moves numbers)

- The guide behind the fee has nothing above $150m, and the simulator stays at 1.8% from there on, so `rival` pays $5.2m on $288.6m. In the guide the share falls with size. On the line between its last two points it would be about 1.5%, or $4.3m. That is my estimate and no survey, so look for a source first.

## The constants marked "Chosen" in `docs/reports/dl1.md`

- **Keep:** `WONDER`, `LATE`, `WONDER_LATE`, `PASSED_ON`, `FAILED`, `LATER_RATE` and `SHARES_CUT`. I would have picked numbers like these. `FOLLOWS`, `SIGNS` and `LOST` are rules of the game and claim nothing about the world.
- **Keep, and say what they mean:** `CLOSE`, `FELT`, `UNFELT` and `TODAY`. One more round brought 2.7% in `fresh-12`, 1.8% in `fresh-3` and 0.3% in `gifts`, which is modest and believable. Played sensibly to the end, one more round is the best answer in 61 of the 68 deals, an offer to sign this week in 7, and taking the bids as they are in none. In life a bank that says "final" and then asks again is believed less the next time. The simulator has no price for that, which is fine for a game and worth knowing.
- **Fine here, misleading outside:** `WRITES_BACK`. Half of those called write back because the list is six hand-picked names. A bank that calls dozens gets far fewer answers. Part b has a sentence for the list.
- **Too friendly:** the odds of the later parts, 40% to 62% for the whole sum, against the 21 cents per dollar in finding 10. Something between 25% and 40% would be closer to life. This moves numbers.
- **The size fits and the frequency does not:** `TRIES`, see finding 19.

## How much was checked

All tasks and all judgments of the four deals, with their options, letters, hints and verdicts. The shared files `final.ts`, `close.ts`, `market.ts`, `money.ts`, `run.ts`, `judge.ts` and `words.ts`, the words of `rival.ts`, `gifts.ts` and `fresh.ts`, and the last page (`Ending.tsx`) were read to the end. The counts come from the engine itself and can be repeated with the scripts in `.tmp/blind/r8-deals/c/run/`.

The corrections of all three deal reviews were put into one copy of the source. They fit together, the copy passes the type check, and 1,222 plays with 1.3 million texts brought no complaint from the project's own check for wording. Another 4,400 plays had several mistakes at once. A program looked through half of them for verdicts that contradict their own amount, and through the other half for empty names and broken sentences. What it found is in findings 1 and 18. The test suite was not run, because this review may not run it. A test that holds one of the old sentences or numbers will need the new one.

Looked up for this review: the thresholds and the waiting time of the antitrust filing, what buyer and seller may show each other before the closing, what the insurance covers, who pays for it and who bears the first part of a claim, how much of the later parts sellers get in the end, what belongs in a letter of intent, overtime for people paid by the day, and unclaimed money in Texas.

These rest on practice and not on a page: a confirmed price in return for more time, how the escrow is counted when part of the price comes later, and fees above $150m.

Not reached: how the pages look on a phone, and the made-up deals other than the two, which I only counted and did not read. Plays with three or more mistakes were only read by the program, not by me.
