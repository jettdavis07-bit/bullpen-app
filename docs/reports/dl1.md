# DL1: the engine of the deal simulator

## What is there

`src/deals/engine/index.ts` exports `engine: DealEngine`, which fits `src/deals/types.ts` without any change to it.

- `mandates` holds the eight deals of the brief, written by hand, easiest first. `fresh(seed)` makes one more from a number.
- `play(mandate, moves)` starts from nothing every time and stops at the first scene without a move. When the deal is over, `outcome` holds the wire, every judgment compared with its best alternative, and the best this deal could bring.
- `money` in a judgment is what the best other choice would have added for the owner. Above zero the choice cost money, below zero it was the better one. `instead` is that other choice in words, also when it was worse, and `null` when nothing else would have changed anything.
- `outcome.best` comes from a search that runs once for each mandate and is then kept. The first finished deal takes about a third of a second on a busy machine, later ones much less.
- `outcome.say` can have two paragraphs.
- A mandate that has been through JSON has lost its functions. `play` then looks it up by its `id`, so a saved game needs to keep only the id (`fresh-<seed>` for a made-up one) and the moves.

| File | What it holds |
|---|---|
| `model.ts` | the shapes: what a mandate gives, the state of a deal, a scene |
| `market.ts` | how buyers behave, with every constant |
| `money.ts` | fees, escrow, peg, claims, the wire, what the owner has at the end |
| `base.ts` | what a mandate starts from: company, buyers, luck |
| `run.ts` | plays a deal and checks whether a move fits |
| `judge.ts` | plays it again with one choice changed; the search for the best |
| `stages/*.ts` | the 24 scenes every mandate shares: 1 to read, 10 tasks, 13 choices. In a made-up deal the call before signing does not always come |
| `mandates/<id>.ts` | one mandate each |

## The mandates

| Id | The brief's | Company | What is different about it | Its own choices |
|---|---|---|---|---|
| `bolts` | 1 | Cantu Fasteners | Nothing hidden but her brother's cheap rent. Teaches the order of things | |
| `boat` | 4 | Zielinski Air Supply | Nine add-backs, five of them fair. The founder talks too much | who answers the accountants |
| `studio` | 3 | Larch Ridge Studios | One customer is 31% of sales. What it asks for belongs in the data room, because a rival reads the book | who calls the customer, and when |
| `name` | 2 | Hathorne Footwear | Brother and sister want different things. Insurance pays off here | settle it early; what to do when she will not sign |
| `wells` | 5 | Villarreal Field Services | Oil goes from $74 to $84 to $59. The best offer cannot finish, and one buyer means what it says | how fast |
| `candles` | 6 | Westmere Home Fragrance | A fund sells. It pays us less, its own list is full of tricks, and the wire shows what each day and the escrow cost it at 20% a year. The best offer is one a regulator can stop | who checks the books first |
| `rival` | 7 | Yarrow Property Systems | The largest competitor offers far more and asks for the price list first | what it gets to see |
| `gifts` | 8 | Underhill Software | The best letter is a third later and four tenths in shares | what to ask that buyer to change |
| `fresh-<n>` | | drawn | One of five hidden things, one of three arguments with the accountants, one of three owners | |

The best way through differs. The hidden thing goes in the book in seven and in the data room in one. The accountants are wrong in three, half right in two and right in three. Over the eight deals and the first 60 made-up ones, the best way through takes:

| Choice | How often each answer is on the best way |
|---|---|
| The thing said in passing | in the book 54, in the data room 14 |
| What the accountants found | hold 16, split 20, give 32 |
| Days alone with one buyer | thirty 22, 45 in 46 |
| The peg | the average of the year 24, the buyer's 44 |
| Behind the promises | escrow 51, insurance 17 |
| Before the final choice | one more round 46, sign this week 22 |
| The call that asks for money back | it comes in 55: split 32, hold 22, give 1 |

The best way knows how the luck fell, so escrow looks better here than it is: by the odds the policy is the cheaper of the two. A test checks for five of the shared choices that no answer wins everywhere. One answer comes close to it: saying how many buyers are left is best, or as good as silence, in 67 of the 68. With two or fewer left, silence is better.

## The buyer model on one page

Every buyer has a **floor** (what the company is worth without anybody's savings, or its own opening price if that is lower) and a **limit** (the most it could pay, from `buyersOf`). It writes down

`floor + (limit - floor) * n / (n + 1)`

where `n` is how many serious others it thinks there are. That is the equilibrium of a sealed first-price auction with private values spread evenly [1], so one more serious buyer can never lower a price.

A fund that has a company of the same kind already saves 0.8 of what a competitor would save by joining the two, and 0.4 when the two do different work (`buyers.ts` in the company engine). Listed companies that owe five times their EBITDA or more are kept off the page of peers, or do not belong there.

Floor and limit both move by `(EBITDA it believes - EBITDA the company engine starts from) * multiple`, then by the market on that day, by doubt, and by a leak. What is paid once comes off once.

| Constant | Value | Why |
|---|---|---|
| `WRITES_BACK` | 0.5 | in the first round a buyer expects half of those called to write. Chosen |
| `USUAL_OTHERS` | 2 | told nothing in the second round, it reckons with two others. Three or four in that round is common |
| `WONDER` | 0.5 | what the accountants find costs its price and half of it again as doubt about everything else. Chosen |
| `LATE` | 0.25 | found when one buyer is left, even a firm seller pays a quarter more. Chosen |
| `WONDER_LATE` | 0.6 | what the buyer asks for on top at that point. Chosen |
| `TRIES` | 0.02 for 30 days | what a buyer alone with the company asks for with nothing in its hand. One adviser puts it at about one signed letter in three that does not close on its first terms [6], so the pages say that such a call is the exception |
| `luck.calm` | half of the made-up deals | a buyer that does not call when nothing was hidden, prices have not fallen and somebody else is still waiting. In the written deals the call always comes, because it is what they teach |
| `needs`, `asks` | 30 to 60 days | how long a buyer needs is on the plan in its letter, and it asks for a little more. Given less, it comes back for as many whole weeks as are missing. Chosen |
| `WAITS`, `SECOND_WARM`, `SECOND_COLD` | 45 days, 97%, 90% | how long the runner-up waits, and what it offers then or later, against its own final bid. Nobody waits once they were told that it is over. Chosen |
| `CORNERED` | 0.5 | how much of an unfounded demand has to be paid when nobody else is left. Chosen |
| `PASSED_ON` | 0.5 | how much of a falling market comes back as a demand between bid and signing. Chosen |
| `CLOSE`, `FELT`, `UNFELT`, `TODAY` | 7%, 0.4, 0.08, 0.3 | one more round moves two close buyers 40% of the way to their limits, and a lone leader 8%. Offered the company today, a leader moves 30%. Chosen |
| `LATER_RATE`, `SHARES_CUT` | 12%, 10% | an earnout is counted at its odds and discounted; shares that cannot be sold for half a year count for a tenth less. Chosen |
| `HELD`, `HELD_INSURED` | 10%, 0.5% | of what is paid at the closing, since nobody holds back money that may never be owed. The median escrow is 10.0% without insurance and 0.35% with it, where the average is 1.4% [2]. With insurance the first part of a claim comes out of that small escrow |
| `INSURANCE`, `UNDERWRITING` | 0.3% of the price, $0.1m | about 3% of a cover of a tenth of the price. From general knowledge |
| `FEES` | 3.9% at $20m, 2.0% at $100m, 1.8% at $150m, 1.5% at $300m | average success fees in a survey [3], joined on a logarithmic scale. The last one lies in the middle of the 1% to 2% that is usual between $100m and $500m [7] |
| `FILING` | $133.9m | above this price for the shares the sale goes to the antitrust agencies first, since February 17, 2026 [8]. It moves every February |
| `FAILED` | 10% | what a company that did not sell loses with the next buyers. Chosen |
| `FOLLOWS`, `SIGNS`, `LOST` | trust 45, 40, 15 | below 45 the owner picks a favorite, below 40 does not sign for much less than promised, below 15 ends it. Chosen |

"Chosen" means that I found no number to lean on. These are the ones to argue about.

**Luck** (whether word gets out, whether a weak buyer can finish, whether a goal is met, who drops out, a claim after closing) is fixed by the mandate and is the same whatever the person does.

## How to write a mandate

Copy `mandates/bolts.ts`. A mandate is one object of type `Spec`:

- **It must give:** `company()` (a seed; print some first and take one whose peers, past deals and buyouts overlap), `client`, `trust`, `extras` (the add-backs, with proof and verdict), `snag` (the thing said in passing), `challenge` (what the accountants attack; `fair` is how much of it is right), `repair`, `suits` (the buyers, changed by id `b1` to `b6`), `season` and `onTheDay`, `leakCost`, `words`.
- **It may give:** `fee` (our share of the usual fee), `hurdle` (what a year of waiting costs the owner), `luck`, `market(day)`, `favorite`, `usual`, `starts`, `skip`, `claim`, `last`, and `more`: scenes of its own, each put before one of the usual ones. `boat.ts`, `studio.ts`, `wells.ts`, `candles.ts`, `rival.ts` and `gifts.ts` have one judgment of their own. `name.ts` has two, and the second only happens if the first went one way.
- **Words** take the place of the usual lines, by scene (`call.owner`) or by what follows a move (`papers.snag:early`, `pitch.number:high`, `final.pick:b2`, `leak`). Whatever is left out uses the usual lines.
- **Keep `extras` honest:** what is accepted should add up to the same total as in the company engine, or prices stop fitting the company. Every line stands in full or not at all, so that one answer is right for it. Where only a part of a bill will not come back, make two lines.
- **A signal has to be on the page.** If a buyer means what it says (`proud`), or its lenders are nervous (`certain` below `luck.close`), the list or the letters must say so before it matters.
- **Check it** with `npx vitest run test/deals/engine`. Then play it as text and read it.

## How it was checked

- `test/deals/engine`. For every mandate: random plays to the end, every text through `problems()`, every task through `taskProblems()`, days and stages in order, no broken numbers, the wire adds up, the same moves give the same deal, all choices compared in under two seconds, and telling the awkward thing the open way never pays less than hiding it.
- **Four deals worked out by hand** and compared with the engine: one all in cash, one with a part paid later, one with a part later and a part in shares, and the fund's with its price on time.
- **Random plays:** 400 of each mandate and 480 made-up ones (120 numbers), 3,680 in all. After the last changes to the texts, 120 more of each mandate and 160 more made-up ones (40 numbers). The first wide run found two texts that said "$0m" or tripped the filler check; both are fixed.
- **Thirteen mistakes put in on purpose**, each in a copy: debt added, peg the wrong way, `1/(n+1)`, doubt raising prices, escrow taken twice, fee on the price less the debt, leaks free, shares in full, a missed goal paid anyway, luck drawn again on each play, a late surprise at cost, an earnout without a discount, a one-time cost multiplied. Eight were noticed at first. Five were not (leaks, shares, the missed goal, the late surprise, the one-time cost), so `one rule at a time` and the third deal by hand were added. All thirteen are noticed now.
- **Read as text**, best way and a bad way: all eight. What that found: conceding a point the accountants had no case on could raise the price (it lowered doubt that came from something else), a dead line about the name on the box after the vote was lost, "right" where "half right" was true, and three explanations that named the wrong reason when a buyer had not been able to finish.
- **Three reviewers who had not seen the answers** played every deal from its pages and worked out every number, on December 30 and 31 (`docs/reviews/r8-deals-a.md`, `-b.md`, `-c.md`). Every number that a student is asked for came out the same. They left 156 suggestions, and all of them are in, one in another form (below).
- **Twelve more mistakes put in on purpose** after that, in the promise to one buyer, the plan for its days, the call before signing, the claim under a policy, the owner's list, the reason beside past deals, and what a fund can pay. One was not noticed at first (a calm buyer that never calls, whatever was hidden). All twelve are now.
- The search for the best way takes 30 to 230 ms on a busy machine, comparing all judgments of one play 13 to 81 ms.

## What I had to decide

- **Luck is the same for every way of playing**, so a comparison never mixes a better choice with a better day. The text says so where luck decided it.
- **Every form of payment costs the buyer the same.** Only the headline differs, which is why the highest headline can be the least money.
- **The best way is found by climbing** from sensible starting points, one choice at a time. It is the best I could find, and nobody has proved that no better way exists. If a play beats it, that play becomes the best.
- **Owners are not taxed.** The wire ends before tax, as a bank's own page would.
- **What waiting costs the fund stands in the wire**, in two lines that say that no money moves there. Leaving it out would have made the slow way look free. The number the owner has at the end is after it.
- **Old sales and sales next door stay in the range of past deals.** A reviewer suggested to count only those without a note beside them. I tried it on 68 deals: with three or four sales left, the right number to say lay wholly outside the range in 11 of them, against 5 with all of them in. So they stay, the question says why, and where the right number lies outside, the page of day 19 names what the sold companies had more or less of.
- **What a fund can pay** is the buyout run on the EBITDA in the book, on the chart of day 19 and in the question of day 40. The two agree now.
- The fee is paid at closing on the whole headline, the later part included. Some engagement letters pay that part only when it arrives.

## What I am unsure about

- The constants marked "Chosen". `FELT` and `TODAY` decide whether one more round or signing this week is better.
- In `gifts` the goal is worth $36m and is met or missed as a whole. The difference is large, and it is meant to be.
- The odds of a buyer closing (70% to 97%) and the chance that word gets out are mine.
- `fresh` leaves out oil and gas and companies owned by a fund. Its rival is almost always the best buyer, so it is a good exercise and not a surprising one.

## What is not done

- The two or three scenes that every deal shares word for word (what an offer is worth if it might not close, the question in the parking lot, the wire) get familiar by the third deal. A mandate can replace any of them through `words`.
- No banker has played it. Everybody who has checked it so far is a model.

## Sources

1. Equilibrium bids in a sealed first-price auction: https://users.ssc.wisc.edu/~dquint/econ899%20S2018/lecture%201.pdf
2. Escrow sizes and how long they last, earnouts: https://media.taftlaw.com/wp-content/uploads/2025/04/15175412/2025-SRS-Acquiom-MA-Deal-Terms-Study-2-page-quick-reference.pdf, and the whole study: https://media.taftlaw.com/wp-content/uploads/2025/04/15171308/SRSA_2025_Deal_Terms_Study.pdf
3. Success fees by deal size: https://www.firmex.com/wp-content/uploads/2024/07/Firmex-MAFeeGuide-US.pdf
4. How long each stage takes, six to nine months in all: https://www.pcecompanies.com/resources/ma-process-stages-timeline
5. How long buyers get alone with a company: https://www.goodwinlaw.com/en/insights/publications/2023/05/insights-privateequity-ma-durations-exclusivity-periods
6. Deals that change after the letter of intent, one adviser's own estimate, without a dataset: https://windsordrake.com/process/what-breaks-deals/
7. Fees between $100m and $500m: https://mnacommunity.com/insights/ma-fees-by-deal-size/
8. When a sale has to be shown to the antitrust agencies: https://www.ftc.gov/enforcement/competition-matters/2026/01/new-hsr-thresholds-filing-fees-2026

I found no solid count of how many buyers are called and how many write back.
