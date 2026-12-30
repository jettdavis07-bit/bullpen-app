# DL: running a deal

**DL1, the engine:** `src/deals/engine/*`, `test/deals/engine/*`, report `docs/reports/dl1.md`. **DL2, the screens:** `src/deals/*.tsx`, `src/deals/*.ts` (not `types.ts`), `src/deals/*.css`, `test/deals/*.test.ts*`, report `docs/reports/dl2.md`.

`src/deals/types.ts` is the agreement between them. Read it first.

## What it is

An owner calls Brandt & Cruz: they want to sell. The person is the analyst. Over 30 to 40 minutes, in pieces of three to five, they take the company from that call to the closing dinner, and every idea they have met in lessons turns up as something somebody needs by Thursday. It teaches what no question bank can: how the pieces fit, what a process feels like, and why bankers say the things they say. It also has to be the part they open when they do not feel like studying.

It is a sale of a private company, 40 to 400 million dollars, in eight stages:

1. **The call.** The owner talks. The statements arrive. What does the company really earn? The seller's list of add-backs goes line by line: some are fair, some will not survive a buyer's accountants. What you let through now comes back in stage six.
2. **The pitch.** Pick the peers that belong. Work out a range. Then tell the owner a number. A high one wins the mandate with a smile, and has to be lived with.
3. **The papers.** What goes in the one-page teaser that names nobody, what waits for the confidentiality agreement, what waits longer still. The three things the book leads with. And the thing the owner mentioned in passing that a buyer will find.
4. **The list.** Who gets a call. More buyers mean more tension and more people who know. A rival that would pay most is also the one the owner's customers must not hear it from.
5. **First bids.** Letters. One is high and conditional, one is a range, one pays a third later if things go well, one is in shares. Make them comparable. Choose who sees the managers.
6. **Meetings.** The buyers' accountants arrive. What you waved through, and what you did not mention, comes out now. Say it early or wait; hold the price or give a little.
7. **Final bids.** Price, how much is certain, who is paying with whose money, how long they want to be alone with the company. Recommend one to an owner who wants something besides money.
8. **Closing.** The working capital peg, the escrow, the buyer who comes back two days before signing asking for four million off. Then the wire: from the price in the contract to what lands in the owner's account.

## What makes it good

- **Judgments have consequences later, and never a buzzer.** Nobody says "good choice". The person finds out in stage six what stage one cost.
- **At the end, honest arithmetic.** For every judgment: "Keeping the boat in the add-backs cost the owner about $1.9m. The buyer's accountants found it in week eleven, and took it off at 7.4 times." The engine finds this by playing the deal again with that one thing changed. It never guesses.
- **Real numbers, one company.** Everything comes from `~/finance/company`: the statements, the add-backs (`earningsOf`), the peers, the past deals, the owner (`ownerOf`), the buyers with what they open with and the most they could pay (`buyersOf`), the managers and the customers.
- **Tasks are the work an analyst really does**, about one or two a stage: adjust EBITDA in a grid, a bridge, a multiple, an earnout's fair value, what a buyout fund can pay, a working capital peg, the funds flow. They are `Draft`s, marked like any other question, each with hints and a worked answer.
- **People.** The four at the bank as the handbook describes them, an owner who is a person (proud, tired, worried about the crew), buyers with a manner of their own. Short lines. Dry, warm, never cute.
- **Different every time that matters.** The mandates differ in what they are about, not in names.

## The mandates

Eight written by hand, from easy to hard, and `fresh(seed)` for one more:

1. A simple, healthy business and an owner who wants to retire. Several fair buyers. The easy one that teaches the order of things.
2. A family that disagrees with itself: one wants the most money, one wants the name to stay on the door.
3. One customer is a third of sales, and its contract runs out in the spring.
4. The add-backs are half the story. An owner who has run his life through the company.
5. A Houston oilfield service company in a year when the oil price moves while the deal is on.
6. A fund is the seller. It knows every trick, wants speed and certainty, and pays you less.
7. One rival would pay far more than anyone, and may only be there to look.
8. The best offer has a third of it in an earnout and the rest in shares.

Pick a company for each by looking at real ones: print twenty seeds and choose. Write the owner and the turning point by hand, and let the engine do the numbers.

**One file for each mandate**, `src/deals/engine/mandates/<id>.ts`: its seed, its people, its words and what is special about it. Everything the mandates share is in the engine. Somebody else will write some of them, so the report says how: what a mandate must give, what it may change, and how to check it. Finish the engine with the first mandate, played to the end and tested, before writing the second. Then 5, 4, 3, 2, 6, 7, 8.

## DL1, the engine

`export const engine: DealEngine` from `src/deals/engine/index.ts`. Plain functions, no DOM, no clock, no randomness outside the mandate's seed.

- `play(mandate, moves)` starts from nothing every time and stops at the first scene that has no move. A move that does not fit its scene any more is ignored, with everything after it.
- **How buyers behave** is a small model you can write down on one page, and do, in the report. Each buyer has a value of its own (from `buyersOf`), and bids part of the way there. How far depends on how many serious others there are, how much it believes the numbers, what it has found out for itself, and whether it fears losing. Finding something late costs more than being told early: the price of the thing, plus the price of wondering what else there is. Every constant has a name and a reason. Look up what is known (typical numbers of buyers contacted, letters received, length of a process, escrow sizes, how often prices are cut after exclusivity) and link it.
- **`judgments`** compares each choice with the others by playing the rest of the deal on, with the person's own later moves where they still fit and sensible ones where they do not. `best` comes from a search over all judgments. Fast enough to run when the deal ends (under two seconds).
- A deal can fail: no bids, a leak, an owner who has stopped believing you. That is an outcome with a story and a lesson too, and the person can go back to any judgment and play on from there.
- Tests: every mandate can be played to the end in every way a random player tries (thousands of plays), nothing is ever NaN, negative where it cannot be, or out of order; the wire adds up; sources equal uses; more serious buyers never lower the expected price; hiding something never beats saying it early by more than luck; the same moves give the same deal; no choice in any mandate is always right in every mandate. Texts pass `problems()`. Hand-work the money of two whole deals.

### One way that works (a better one wins)

- **Size:** 18 to 24 scenes, 8 to 10 tasks, 8 to 10 judgments, two or three things only to read.
- **Three numbers for EBITDA:** the books, what the bank shows (the books plus the add-backs somebody let through), and what a careful buyer accepts. The gap between the last two is waiting in stage six.
- **What a buyer writes down:** `floor + (limit - floor) * n / (n + 1)`, where `n` is how many serious others it thinks there are. That is the known answer for sealed bids by buyers who each know only their own value (look it up and link it), so more serious buyers can never lower the price. `floor` is what the company is worth without anybody's savings, `limit` comes from `buyersOf` on the EBITDA this buyer believes.
- **What it finds:** every weak spot of a company is one record: what it is, what it really costs a buyer, who can see it when, and how the bank may deal with it (say it in the book, say it when asked, say nothing). Told early, it comes off the bid at cost. Found late, it comes off at cost plus a doubt about everything else, and after the buyer is alone with the company there is nobody left to hold it to its price.
- **Luck:** drawn once from the seed, before the first move, and the same whatever the person does. A judgment is compared under the same luck. When luck decided it, the sentence says so.
- **Time and trust:** days cost patience and raise the chance that word gets out. Trust decides whether the owner follows advice. Both have to matter for the money, or they are decoration.
- **Files:** `market.ts` (buyers and bids), `money.ts` (peg, escrow, fees, wire), `judge.ts` (what each choice was worth), `stages/<stage>.ts` (scenes that any mandate can use), `mandates/<id>.ts`.

## DL2, the screens

The engine is being written at the same time. Until it is there, work with a stand-in of your own that fits `DealEngine`, in `.tmp/dl2/` or in your tests: one short deal with every kind of scene, paper, choice, dial, bidder and ending in it. The screens take the engine as a value from one place (`src/deals/open.ts`), so the real one can be put in its place. When the real one plays a mandate to the end, go through that mandate in the browser and fix what does not fit.

- **`#deals`**, a new tab called Deals: the mandates as folders on a desk, what each is about, how far along it is, what came of it, and one that stands out as the next. `#deal-<id>` is the deal.
- The deal looks like the inside of a deal room, in the app's own style: the stage track with the days, the people talking (`src/ui/Face.tsx` draws the four; draw the others in the same manner or give them initials), letters and pages that look like letters and pages, the task or the choice, and what changed afterwards. On a laptop, the papers lie beside the conversation; on a phone they open over it. Bidders have a board that shows who is in, who is out and what they have offered.
- `TaskView` (`src/ui/task/TaskView.tsx`) asks and marks tasks. The first try counts, goes to `remember` with `where: 'deal'`, and becomes the move's `score`.
- The moves are saved after each one. A deal can be left anywhere and carried on. Going back to an earlier judgment is offered at the end, not in the middle.
- The end: what the owner got, the wire line by line, a waterfall of what each judgment was worth, "play it again from here" on each of them, Renata's words, the glass block for the shelf (`award`), and how to talk about a deal like this in an interview.
- Light and dark, phone and laptop, keyboard only, reduced motion. `src/deals/screens.ts` is already in `src/main.tsx`, with a tab called Deals and two empty pages, `Deals.tsx` and `DealPage.tsx`: write those.
