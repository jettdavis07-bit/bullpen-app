# DL2: the screens of the deal simulator

Files: `src/deals/*.tsx`, `src/deals/{shelf,state,words}.ts`, `src/deals/deal.css`, `test/deals/{screens.test.tsx,state.test.ts,standin.ts}`.

## What is there

| Where | What |
|---|---|
| `#deals` | Folders on a desk. The one to go on with lies open. A tab says how hard and how long, a stamp says what it sold for, eight bars say how far along it is. A last folder makes up a company on the spot. |
| `#deal-<id>` | The deal: the stage track with the day each stage began, people talking one at a time, papers, buyers and the file on the company on a desk beside them, then the question, the choice or the dials, then what they say to it and what changed. On a narrow screen the papers are handed over in the conversation and open over the page. |
| `#deal-new-<number>` | A made-up deal. The number in the address is the seed, so it opens the same on every device. |
| the end | What the owner got, the glass, Renata, the wire line by line, a waterfall of the judgments, what to say in an interview, and what is next. |

How others use it:

- `standing(slug)` in `src/deals/shelf.ts` says new, started or done, with the stages behind them. `keptOf(slug)` has the day, the stage and how it ended. Neither loads the engine, so Today and Progress can use both.
- `nextDeal()` in `state.ts` gives the deal to point at. This one loads the engine.
- A finished deal is `deal:<slug>` in `done`, with the owner's money over the best possible as its score. A sale is `deal:<slug>` in `toys`. Questions are kept with `where: 'deal'` under `deal:<slug>/<scene>`, and under `deal:new/<scene>` for every made-up deal, so that the list of things missed does not fill up with seeds.

## How it was checked

- 43 tests: `npx vitest run test/deals/screens.test.tsx test/deals/state.test.ts`. They draw every screen with a stand-in engine (`test/deals/standin.ts`: 13 scenes, every kind of scene, paper, choice, dial, question, bidder and ending) and play it through to a sale and to no sale. They read every page the way a screen reader does, leave and return at every single point, open broken and outdated saves, use only the keyboard, and check that the wire, the waterfall and the list of what moved the trust add up as printed.
- 17 mistakes put in on purpose, in a copy of the screens. The tests noticed 16 of them at once. The one they missed was a save with an empty move in it, which has a test of its own now and is noticed too.
- The real engine in the browser. All six mandates were played to an end with choices drawn at random, at 360 and at 1280 pixels, four made-up companies at one of the two, and two mandates also at 768 and 1024. After every step a script looked for anything that sticks out, is squeezed or scrolls sideways, and for console problems. In the last round it found none. The slowest move took a third of a second.
- One whole deal in the browser with the keyboard alone, with motion on: every stop shows a ring, and nothing needs a mouse.
- 48 deals of the mandates and 77 made-up ones, played at random without a browser. Every answer that the screens allow was taken by the engine, every wire ends with what the owner got, and every sentence went through the text checks. One fault came out of it, number 4 under "The engine" below.
- All the pictures were looked at, on a phone and a laptop, light and dark: whole deals to a sale and to no sale, back from the end to one judgment, and on to another end.

## Decisions

- **The save** is the list of moves, plus how many of them have been followed to what they changed. So a person who leaves while reading what came of a choice finds that page again. It also holds how it ended last, how it ended before that, and the best end so far.
- **A mandate that has changed.** Every move that still works is kept and the rest is dropped, and a short note says so. A save with another seed is another company, and begins again. Nothing is written until the next move, so a mandate that is broken for an hour does not cost anybody their deal.
- **Going back from the end** is the same deal seen again: it can raise the best score and change the line on the glass, and it is not one more deal done. Playing it again from the first call is. "Back to how it ended" is in the menu while somebody tries another way.
- **A question that is the same as last time** can be answered with one press, and only the first answer goes on the record.
- **What changed** is in plain ink with a sign and a reason. No green, no red, no icons, whichever way it went.
- **The waterfall** starts at what the owner got, not at zero, because the differences are small beside the price. One choice that is worth the whole deal runs off the edge with a fade, or nobody could see the others. The judgments do not add up to the distance to the best sale, because they depend on each other, and a sentence under the chart says by how much.
- **No sale:** the outcome does not say what the company is worth to its owner, so the best sale is named in words and left out of the chart. Any one of the costs might have saved the deal, so there the bars all start at the same line, and a sentence says not to add them up. No glass.
- **What moved the owner's trust** is listed at the end with its reasons, from where it began to where it ended. The same reason several times is one line, and everything after the five largest is another. A deal can be lost on wrong numbers alone, and the judgments would not show that.
- **Columns of amounts** on papers and in questions are set to the right also when the engine writes them out ("$159m", "12.4x"). The shared `Table` in `src/ui/Blocks.tsx` does this only for amounts that come as numbers. If it learns to do it for written ones, `lined` in `Paper.tsx` and the `deal-r` rules can go.
- **In an interview** the page tells them to say that it was a practice deal.
- **People from outside** are drawn from their name in the manner of the four at the bank, so they always look the same. The owner's side stands in front of a warm wall, buyers in front of a cool one.
- **Lines** come after 0.4 to 3.6 seconds. Enter or a tap brings the next one, "Show the rest" brings all, and nobody hears a scene twice. The page never scrolls the line before the newest one out of sight. With reduced motion everything is there at once.

## The engine, seen from the screens

It fits the types, takes every answer the screens allow and is fast enough. What a reader would stumble over, as of 15:30 UTC:

1. **Lines that count letters or buyers who are not there.** They are true when many were called and wrong when few were.
   - `boat`, `bids.letters`: "One of them pays part of it next year, and one gives a price for the shares", also when both letters are plain cash.
   - `wells`, `bids.letters`: "Three of them mention it in the first paragraph", also with two letters.
   - Usual `bids.letters`: "The word “excited” is in all of them" after "One letter".
   - The question there begins "The letters are written in different kinds of money", also when all of them are in cash and it only asks for a multiple.
   - `close.terms`: "The other offers will still be warm" and "The runner-up will take our call", also when only one buyer was left at the end.
2. **When the deal falls apart,** the words beside a judgment still speak of a better price: "the others would have gone higher. That was worth about $33.4m". Most of that is a sale against no sale.
3. **When the trust was lost on wrong numbers,** Renata still names a judgment as the part to play again. The list of what moved the trust stands under her words now, so the reader can see it. It would be better if she said it.
4. `wells`, `buyers.fund`: the solution says "$283m - -$1.6m - $2.8m". The debt is below zero there.
5. "You called An importer in Long Beach and A search fund in Dallas." Two buyers in `bolts` have names that begin with "An" and "A".
6. "cash" stands in lower case beside values that begin with a capital or a number.
7. For no sale `toOwner` is 0, while the judgments are measured against the value of the company that was kept. If the outcome named that value, the chart could show the best sale there too.

## Not sure about

- A long name of a company goes on a plate, because the other blocks hold three lines of thirteen letters. Long buyers' names on the plate's one line get small.
- The time played counts at most five minutes between two moves.

## Not done

- Nothing on Today or Progress points at a deal yet. `standing` and `nextDeal` are there for it.
- Nobody has listened to it with a real screen reader. The tests check headings, names, the live region and where the keyboard is.
