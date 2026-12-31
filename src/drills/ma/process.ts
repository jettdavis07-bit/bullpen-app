/** How a company is sold: the order of things, the papers, two offers side by side, the bank’s fee, a price cut two weeks before signing, what to do next, who pays for a broken promise, and working capital on the last day. */
import { closingPrice, compareBids } from '~/finance/structure';
import { companyName, companyNames, drill, fact, facts, list, options, pct, roundTo, solution, step, trap, type Drill, type Rich, type Rng } from '~/drills/kit';
import { ask, blank, claim, dollars, draw, fine, mx, successFee, usd, whole } from './_kit';

/** The stages of a sale, in order. `name` uses the words of the trade, and `scene` tells what somebody would see. */
const STAGES: { name: string[]; scene: string[]; why: string }[] = [
  { name: ['Check the numbers, write the book and agree on a list of buyers'], scene: ['The bankers spend a month with the numbers and write forty pages about the company'], why: 'Nothing can go out before it is written and checked.' },
  { name: ['Send out the teaser, which does not name the company', 'Send a one-page teaser with no name on it'], scene: ['A page with no name on it goes to sixty possible buyers', 'Fifty buyers get one page that says “a maker of valves in the South”'], why: 'It finds out who is interested, without telling anybody who is for sale.' },
  { name: ['Buyers who are interested sign a confidentiality agreement', 'Get signed NDAs from the buyers who reply'], scene: ['Thirty of them promise in writing to keep it private', 'Half of them sign that they will not tell anybody'], why: 'The name and the numbers come only after a signature.' },
  { name: ['Send the book, called the CIM, to those who signed'], scene: ['They get the forty pages and learn which company it is', 'They read the company’s name for the first time'], why: 'Now they have what they need for a first offer.' },
  { name: ['Collect first offers, mostly price ranges', 'Indications of interest come in, each with a price range'], scene: ['Ten of them send a letter with a price range in it'], why: 'They decide who is worth a day of the managers’ time.' },
  { name: ['The best few meet the managers and see the data room'], scene: ['Four of them spend a day with the managers and get into the files', 'Four buyers sit across from the managers and ask about every customer'], why: 'Only the ones who might really buy get this far.' },
  { name: ['Collect firm offers, with a marked-up contract', 'Final bids come in, each with one price'], scene: ['Three of them send one price each, with their changes to the contract'], why: 'They have seen the files, so the number means something.' },
  { name: ['Give one buyer exclusivity while it finishes its checks'], scene: ['One of them gets five weeks in which the seller may talk to nobody else'], why: 'It comes after the firm offers, because it ends the competition.' },
  { name: ['Sign the purchase agreement'], scene: ['Both sides sign'], why: 'From here on both are bound, and the contract says what still has to happen.' },
  { name: ['Close: approvals are in, and the money is paid', 'Closing, when the shares change hands'], scene: ['The regulators have no objection, the money is wired and the company has a new owner'], why: 'Between signing and closing there are approvals to wait for.' },
];

/** The papers of a sale: what each one is, and a moment in which somebody needs it. */
interface Paper { name: string; is: string[]; need: string[]; why: string }
const PAPERS: Paper[] = [
  { name: 'Teaser', is: ['One or two pages about the business, without its name'], need: ['You want to know which of sixty buyers care at all, and nobody may learn who is for sale'], why: 'It goes to everybody on the list, so it says what the business does and leaves out who it is.' },
  { name: 'NDA', is: ['A promise to keep it private, often with a promise not to hire the staff'], need: ['A buyer likes the first page and asks which company it is about'], why: 'The name and the numbers come only after a signature.' },
  { name: 'CIM', is: ['The full book about the company, often fifty pages or more'], need: ['Buyers who have signed want enough to come up with a price range'], why: 'It is what a first offer is based on.' },
  { name: 'Process letter', is: ['It says when offers are due, who gets them and what they have to cover'], need: ['You want ten offers that all answer the same questions on the same day'], why: 'Offers that cover the same points can be compared.' },
  { name: 'Indication of interest', is: ['A first offer, usually a price range, that binds nobody'], need: ['You have to choose which four of ten buyers get to meet the managers'], why: 'It comes before the buyer has seen the detailed files.' },
  { name: 'Data room', is: ['Thousands of files online: contracts, tax returns, customer detail'], need: ['The last few buyers want to read every contract before they name one price'], why: 'Only the few who get to the second round see it.' },
  { name: 'Letter of intent', is: ['One price from one buyer, usually with a request that the seller talks to nobody else'], need: ['The seller has picked a winner, and the buyer wants a few weeks alone before the contract'], why: 'Most of it does not bind. The promise not to talk to others does.' },
  { name: 'Purchase agreement', is: ['The contract itself: price, promises, conditions, and who pays if something turns out false'], need: ['Both sides want to be bound, and to know what happens if a regulator says no'], why: 'It is the one that counts in court.' },
  { name: 'Fairness opinion', is: ['A letter from a bank to the board which says that the price is fair in money terms'], need: ['The board of a listed company wants to show its shareholders that it checked the price'], why: 'It protects the board. It does not say that nobody would have paid more.' },
  { name: 'Engagement letter', is: ['The contract between the company and its bank, with the fee in it'], need: ['The owner asks what the bank gets if the sale takes a year, or never happens'], why: 'It is signed before any work starts.' },
];

/** What a buyer’s accountants find. "every" changes what the company earns each year. "once" is a bill that comes one time. "up" was counted against the company and will not come back. */
interface Found { text: (x: string) => string; kind: 'every' | 'once' | 'up'; why: string }
const FOUND: Found[] = [
  { text: (x) => `The owner takes ${x} a year less than a new manager will cost`, kind: 'every', why: 'The new manager has to be paid every year.' },
  { text: (x) => `Last year’s profit has ${x} in it from an order that will not come again`, kind: 'every', why: 'Without the order, a normal year is that much lower.' },
  { text: (x) => `The rent is ${x} a year below the market, and the lease is about to end`, kind: 'every', why: 'From the next lease on it will be paid every year.' },
  { text: (x) => `Insurance costs will be ${x} a year higher under the new contract`, kind: 'every', why: 'It comes back every year.' },
  { text: (x) => `Taxes of ${x} from two years ago were never paid`, kind: 'once', why: 'It is paid once, like a loan that nobody mentioned.' },
  { text: (x) => `The roof of the plant has to be replaced, for ${x}`, kind: 'once', why: 'Somebody has to pay for it once.' },
  { text: (x) => `A customer’s lawsuit was settled, and ${x} is still to be paid`, kind: 'once', why: 'It is a bill from before the sale, and it is paid once.' },
  { text: (x) => `Bonuses of ${x} for last year are in the costs already, and they are still to be paid`, kind: 'once', why: 'Last year’s profit has the cost in it. What is left is a bill, and the new owner would pay it.' },
  { text: (x) => `Moving the warehouse cost ${x}, and it was booked as a normal cost`, kind: 'up', why: 'It will not happen again, so a normal year is that much higher.' },
  { text: (x) => `A legal bill of ${x} for a finished case was booked as a normal cost`, kind: 'up', why: 'The case is over, so a normal year is that much higher.' },
];

/** What would you do next? The first line is the good one, and each has its reason. */
interface Moment { level: 1 | 2; ask: (name: string, r: Rng) => string; right: [string, Rich]; wrong: [string, Rich][] }
const MOMENTS: Moment[] = [
  { level: 1, ask: (n) => `You have sent out the teaser for ${n}. A buyer likes it and asks for the name of the company.`, right: ['Send a confidentiality agreement. The name comes after it is signed', 'Customers and staff may leave when they hear about a sale, so everybody who knows the name has signed first.'], wrong: [['Tell them on the phone and ask them to keep it private', 'Then nothing stops them from telling others. A signature costs a day.'], ['Say that the name comes with their first offer', 'Nobody can make an offer for a company they do not know.'], ['Ask what they would pay before you say more', 'They know nothing yet, so any number would be made up.']] },
  { level: 1, ask: (n, r) => { const low = r.step(50, 90, 5); return `Nine buyers have sent first offers for ${n}, from ${usd(low)} to ${usd(low + r.step(25, 45, 5))}. All of them are ranges.`; }, right: ['Invite the best three or four to meet the managers', 'It keeps several of them in the race, and the managers can still do their work.'], wrong: [['Sign with the highest one before it changes its mind', 'A first offer binds nobody. The buyer has not seen the detailed files yet.'], ['Invite all nine, so that nobody feels left out', 'Nine full days of meetings, and nine groups that know everything about the company.'], ['Give the highest one exclusivity for two months', 'Then the other eight stop competing, and there is no firm price yet.']] },
  { level: 1, ask: (n) => `Two bidders are left for ${n}. One of them calls and asks how many others there are.`, right: ['Say that there is competition, and nothing about who or how many', 'It is true, and it breaks no promise to the other side.'], wrong: [['Say that there are five, so that it bids more', 'That is a lie. If it comes out, nobody believes the rest of what you say.'], ['Name the other bidder, because a rival helps the price', 'The other one was promised that its interest stays private.'], ['Say that it is only two, to be fair', 'The seller pays you to keep that to yourself. It makes the seller weaker.']] },
  { level: 1, ask: (n) => `A competitor is in the second round for ${n}. It asks for the prices that each customer pays.`, right: ['Hold them back until late, and then show them to a few people who do not set prices', 'If the sale fails, the competitor has read everything. Antitrust law does not allow sharing prices either.'], wrong: [['Send them, because it has signed the confidentiality agreement', 'It cannot forget what it has read, and the signature does not make sharing prices legal.'], ['Take it out of the process, because it only wants to look', 'It may be the best buyer. There is a way to show it later.'], ['Send last year’s prices and call them this year’s', 'That is a false statement in a sale. It can cost the seller far more than the sale brings.']] },
  { level: 1, ask: (n, r) => `The highest offer for ${n}, ${usd(r.step(80, 200, 10))}, has one line that says “subject to financing”.`, right: ['Ask which lenders are behind it and what they have signed', 'The price is only worth something if the money comes.'], wrong: [['Take the offer out, because the buyer has no money', 'Most buyers borrow a part. The question is how far they are.'], ['Accept it, because every offer has that line', 'Some have a signed letter from a bank, and some have made one phone call. You need to know which.'], ['Ask for a slightly higher price to make up for the risk', 'A higher number does not make the loan more likely.']] },
  { level: 1, ask: (n) => `The owner of ${n} has called one of the bidders and told them which price would be enough.`, right: ['Find out what was said, and agree that calls with bidders go through you', 'That bidder now knows where it can stop. The others should not learn it as well.'], wrong: [['Tell the other bidders the same number, to be fair', 'Then all of them stop there.'], ['Tell that bidder that the owner did not mean it', 'It heard the owner say it. It will not believe you.'], ['Do nothing, because the owner may talk to anybody', 'It is the owner’s company, and it is your job to say what such a call costs.']] },
  { level: 2, ask: (n, r) => `The offers for ${n} are in. Last night the client’s numbers for the quarter arrived, and sales are ${r.int(6, 14)}% below plan. No buyer knows.`, right: ['Tell all of them soon, with the reason and what is being done about it', 'It will come out before signing. If you say it first, it is news. If they find it, it is a reason to cut the price and to trust nothing else.'], wrong: [['Wait until a buyer asks', 'They will ask in the last week, when the others have gone home.'], ['Tell only the highest bidder', 'The others are bidding on numbers that you know are out of date.'], ['Put it into the small print of the contract', 'The buyer’s lawyers read the small print. It would look as if you had hidden it.']] },
  { level: 2, ask: (n, r) => `One bidder for ${n} offers ${usd(r.step(4, 12, 1))} more if you stop talking to everybody else today. It has not seen the detailed files.`, right: ['Ask for proof of the money, few conditions and a short deadline, and let the client decide', 'You would give up the competition. The price has to pay for that, and it has to be real.'], wrong: [['Accept, because more money is always better', 'The number can still change after it has seen the files, and then nobody else is there.'], ['Refuse, because a process always has two rounds', 'The two rounds serve the client. If this is better for the client, it is worth a look.'], ['Accept, and keep talking to the others quietly', 'That would break the promise you had just made.']] },
  { level: 2, ask: (n, r) => `The winner’s exclusivity for ${n} ends on Friday. It asks for ${r.pick(['two', 'three', 'four'])} more weeks.`, right: ['Ask what is left to do, and give a short extension if the price is confirmed in writing', 'The extra time is worth something to the buyer, so the client should get something for it.'], wrong: [['Say yes, because it has already spent so much on lawyers', 'So has the client. With no deadline the buyer has no reason to hurry.'], ['Say yes, and call the others in the meantime', 'If you extend it, you cannot talk to them.'], ['Let it run out without an answer and see what happens', 'The buyer may walk away. Say what you need and by when.']] },
  { level: 2, ask: (n) => `While one buyer has exclusivity for ${n}, the bidder who came second calls. It would now pay more.`, right: ['Say that you cannot talk about it now, and tell the client that the call came', 'The seller has promised not to talk to others. The number is good to have if the first buyer fails.'], wrong: [['Ask how much more, so that the client can compare', 'That is already a negotiation, and the seller promised not to have one.'], ['Tell the first buyer that it has to pay more or lose it', 'The price in the letter was agreed. You would also be telling it about the call.'], ['Hang up and forget about it', 'The client should know. If the first buyer fails, this is the first number to call.']] },
  { level: 2, ask: (n) => `The contract for ${n} was signed last week and closes in two months. The buyer wants to set its prices from Monday on.`, right: ['Say no. Until the closing they are two separate companies', 'Acting as one before that breaks antitrust law. They may plan together, and nothing more.'], wrong: [['Say yes, because the contract is signed', 'Signing is a promise to sell. The seller still owns the company and runs it.'], ['Say yes, but only for customers that both have', 'Those are the ones where it does the most harm.'], ['Say no, because the seller may still find a better buyer', 'The reason is the law. It would be the same if no other buyer existed.']] },
  { level: 2, ask: (n) => `The buyer’s lawyers send a contract for ${n}. The seller has to pay for any loss from any wrong statement, with no limit and no end date.`, right: ['Send it back with a floor, a cap and an end date', 'Those three are normal: small losses stay with the buyer, there is a most, and after a year or two it is over.'], wrong: [['Sign it, because honest sellers have nothing to fear', 'Statements can be wrong without anybody lying. An open bill could be larger than the price.'], ['Take out all of the seller’s promises', 'No buyer signs that. Without promises it carries every risk that it could not see.'], ['Ask for a higher price and leave the rest', 'No price is high enough for a risk that has no limit.']] },
];

export const drills: Drill[] = [
  drill('ma.process/order', 'What comes next in a sale?', [1, 2], (rng, level) => {
    const name = companyName(rng), take = rng.some(STAGES.map((_, i) => i).filter((i) => i !== 1 && i !== 7), 4), kept = [...new Set([1, 7, ...take])].sort((x, y) => x - y), items = kept.map((i) => rng.pick(level === 1 ? STAGES[i].name : STAGES[i].scene));
    return {
      kind: 'order', prompt: level === 1 ? `${rng.pick([`${name} is for sale, and you work for the bank that sells it.`, `The owner of ${name} has hired your bank to sell it.`])} Put these six steps in order.` : `Here is the sale of ${name}, told in six scenes. ${rng.pick(['Somebody dropped the pages.', 'The pages are out of order.'])} Put them back in order.`,
      items, first: 'First', last: 'Last',
      hints: ['Every step tells the buyers more and asks for more: a signature, then a range, then one price.', 'Nobody learns the name before signing, and nobody gets the seller alone before the firm offers are in.'],
      solution: solution('Teaser, confidentiality agreement, book, first offers, meetings, firm offers, exclusivity, signing, closing.', kept.map((i, k) => step(`**${items[k]}.** ${STAGES[i].why}`)), 'Each stage shows the buyers more and asks for more from them. The seller stays strong as long as two buyers are left.', 'First we get the numbers and the book ready. A teaser goes out with no name on it, and those who sign an NDA get the book. They send ranges, the best few meet the managers and send firm offers, and then one gets exclusivity, signs, and closes.'),
      seconds: level === 1 ? 50 : 60,
    };
  }),

  drill('ma.process/papers', 'Which paper is it?', [1, 2], (rng, level) => {
    const picks = rng.some(PAPERS, 6), used = picks.slice(0, 5), name = companyName(rng);
    return {
      kind: 'match', prompt: level === 1 ? `${rng.pick([`These papers are on the table in the sale of ${name}, and the covers are gone.`, `A new analyst on the sale of ${name} asks what all these papers are.`])} Match each one with its name.` : `Five moments in the sale of ${name}. Which paper does each one call for?`,
      pairs: used.map((p) => ({ left: rng.pick(level === 1 ? p.is : p.need), right: p.name })), extra: picks.slice(5).map((p) => p.name),
      hints: ['Think of the order in which buyers get them, from one page to thousands of files.', 'An indication of interest is a range and binds nobody. A letter of intent names one price and asks for time alone.'],
      solution: solution('Each paper tells the buyers more, or binds somebody more, than the one before it.', used.map((p) => step(`**${p.name}.** ${p.is[0]}. ${p.why}`)), 'Teaser, NDA, book, process letter, first offers, data room, letter of intent, contract.', 'The teaser finds out who is interested, the NDA keeps it private, and the book leads to first offers. The data room leads to firm ones. Then there is a letter of intent with one buyer, and a contract that binds both.'),
      seconds: level === 1 ? 50 : 65,
    };
  }),

  drill('ma.process/offers', 'Two offers side by side', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const v = draw(rng, (r) => { const b = r.step(60, 300, 5), a = b + r.step(5, 40, 5), later = r.step(10, 80, 5), odds = r.pick([0.2, 0.25, 0.3, 0.4, 0.5, 0.6]), other = r.pick([0, 0, 5, 10]); return { a, b, later, odds, other }; }, (v) => whole(v.later * v.odds * 2, v.other * v.odds * 2) && v.later < 0.4 * v.a && v.later > v.a - v.b && v.other < 0.2 * v.b && Math.abs(v.a - v.later * (1 - v.odds) - (v.b - v.other * (1 - v.odds))) >= 2);
      const A = { day: v.a - v.later, late: v.later * v.odds }, B = { day: v.b - v.other, late: v.other * v.odds }, wa = A.day + A.late, wb = B.day + B.late, better = wa > wb;
      return {
        kind: 'grid', unit: 'usdm', decimals: 1, prompt: `Two offers for ${name}. A part of the price is paid later, and only if the company reaches a goal. You and the client think that this happens ${v.odds === 0.5 ? 'half of the time' : `with a chance of ${pct(v.odds)}`}. What is each offer worth to the client, if it closes?`,
        head: ['$ in millions', 'Offer A', 'Offer B'],
        rows: [
          { label: 'Price on the first page', cells: [v.a, v.b] }, { label: 'Of that, paid later if the goal is met', cells: [v.later, v.other] },
          { label: 'Paid on the day it closes', cells: [ask(A.day, 'usdm', { decimals: 1, traps: [trap(v.a, `${usd(v.later)} of that is paid later, and maybe never.`)] }), v.other ? ask(B.day, 'usdm', { decimals: 1, traps: [trap(v.b, `${usd(v.other)} of that is paid later, and maybe never.`)] }) : B.day] },
          { label: 'The later part, at its odds', cells: [ask(A.late, 'usdm', { decimals: 1, traps: [trap(v.later * (1 - v.odds), 'That is the part that does not come. Take the chance that it does.')] }), v.other ? ask(B.late, 'usdm', { decimals: 1 }) : 0] },
          { label: 'Worth to the client', total: true, cells: [ask(wa, 'usdm', { decimals: 1, traps: [trap(A.day + v.later, 'You counted all of the later part, as if it were certain.')] }), ask(wb, 'usdm', { decimals: 1 })] },
        ],
        hints: ['Take what is paid on the day, and add the later part times its chance.', `Offer A pays ${usd(A.day)} on the day, and ${pct(v.odds)} of ${usd(v.later)} counts on top.`],
        solution: solution(`Offer A is worth ${usd(wa)} and offer B ${usd(wb)}, so offer ${better ? 'A' : 'B'} is better by ${usd(Math.abs(wa - wb))}.`, [
          step('What offer A pays on the day.', `${usd(v.a)} - ${usd(v.later)} = ${usd(A.day)}`), step('Its later part, times the chance.', `${usd(v.later)} * ${pct(v.odds)} = ${usd(A.late)}`), step('Offer A in all.', `${usd(A.day)} + ${usd(A.late)} = ${usd(wa)}`),
          step(v.other ? 'Offer B, the same way.' : 'Offer B pays everything on the day.', v.other ? `${usd(B.day)} + ${usd(v.other)} * ${pct(v.odds)} = ${usd(wb)}` : undefined), step('The client also has to wait for the later part, and hope that the new owner tries. So it is worth a little less than this.'),
        ], 'Read past the first page. Count what is paid on the day in full, and what comes later at its odds.', `On paper A is ${usd(v.a - v.b)} higher. But ${usd(v.later)} of it only comes if a goal is met, and I would count ${pct(v.odds)} of that. So A is worth ${usd(wa)} and B ${usd(wb)}. I would tell the client to ${better ? 'take A, and to ask for more of it on the day' : 'take B, or to ask A for more on the day'}.`),
        seconds: 110,
      };
    }
    const v = draw(rng, (r) => { const b = r.step(80, 300, 10), a = b + r.step(5, 40, 5); return { a, b, ca: r.pick([0.5, 0.6, 0.7, 0.75]), cb: r.pick([0.85, 0.9, 0.95]), back: roundTo(b * r.pick([0.7, 0.75, 0.8, 0.85]), 0) }; }, (v) => whole(v.back / 5, (v.ca * v.a + (1 - v.ca) * v.back) * 10, (v.cb * v.b + (1 - v.cb) * v.back) * 10) && Math.abs(v.ca * v.a + (1 - v.ca) * v.back - v.cb * v.b - (1 - v.cb) * v.back) >= 1.5);
    const { bids } = compareBids([{ name: 'A', perShare: v.a, chance: v.ca, fallback: v.back }, { name: 'B', perShare: v.b, chance: v.cb, fallback: v.back }], 1), wa = bids.find((x) => x.bid.name === 'A')!.worth, wb = bids.find((x) => x.bid.name === 'B')!.worth, better = wa > wb, even = (v.cb * v.b + (1 - v.cb) * v.back - (1 - v.ca) * v.back) / v.ca;
    return {
      kind: 'number', prompt: `Two firm offers for ${name}, both in cash. Offer A is ${usd(v.a)}, but its loan is not signed, and you give it a chance of ${pct(v.ca)} to close. Offer B is ${usd(v.b)} with the money in the bank, and closes with a chance of ${pct(v.cb)}. If a sale falls through after two months alone with one buyer, the others will pay about ${usd(v.back)}. What is each offer worth, once you count that it can fail?`,
      fields: [
        blank('a', 'Offer A', wa, 'usdm', { decimals: 1, traps: [trap(v.a * v.ca, `If it fails, the client still has a company, worth about ${usd(v.back)}.`), trap(v.a, 'That is what it pays if it closes.')] }),
        blank('b', 'Offer B', wb, 'usdm', { decimals: 1, traps: [trap(v.b * v.cb, `If it fails, the client still has a company, worth about ${usd(v.back)}.`), trap(v.b, 'That is what it pays if it closes.')] }),
        blank('even', 'Price at which A would be as good as B', even, 'usdm', { decimals: 1, traps: [trap(v.a + wb - wa, `A higher price only helps when the deal closes, which is ${pct(v.ca)} of the time. Divide the difference by that.`), trap(wb, 'That is what B is worth. A pays only when it closes, so it has to offer more.')] }),
      ],
      hints: ['Two things can happen with each offer. Weight what the client has in each case.', `A: ${pct(v.ca)} of ${usd(v.a)} and ${pct(1 - v.ca)} of ${usd(v.back)}.`],
      solution: solution(`Offer A is worth ${usd(roundTo(wa, 1))} and offer B ${usd(roundTo(wb, 1))}.`, [
        step('Offer A closes or fails.', `${pct(v.ca)} * ${usd(v.a)} + ${pct(1 - v.ca)} * ${usd(v.back)} = ${usd(roundTo(wa, 1))}`), step('Offer B, the same way.', `${pct(v.cb)} * ${usd(v.b)} + ${pct(1 - v.cb)} * ${usd(v.back)} = ${usd(roundTo(wb, 1))}`),
        step(`They differ by ${usd(roundTo(Math.abs(wb - wa), 1))}. A dollar more in A’s price only arrives ${pct(v.ca)} of the time, so its price would have to be this.`, `${usd(v.a)} ${wb >= wa ? '+' : '-'} ${usd(roundTo(Math.abs(wb - wa), 1))} // ${pct(v.ca)} = ${usd(roundTo(even, 1))}`),
      ], 'An offer is worth its price times the chance that it closes, plus what is left if it does not.', `A is ${usd(v.a - v.b)} higher, and it is less likely to close. Counting that, A is worth about ${usd(roundTo(wa, 1))} and B ${usd(roundTo(wb, 1))}. I would tell the client to ${better ? 'go with A, and to press for the signed loan before giving up B' : `take B, unless A can show a signed loan or pay about ${usd(roundTo(even, 1))}`}.`),
      seconds: 140,
    };
  }),

  drill('ma.process/fee', 'What the bank is paid', [1, 2], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ price: r.step(30, 300, 5), rate: r.pick([0.01, 0.0125, 0.015, 0.02, 0.025, 0.03]), least: r.pick([1, 1.5, 2, 2.5, 3]), monthly: r.pick([0.025, 0.05, 0.075, 0.1]), months: r.pick([4, 5, 6, 8, 10]) }), (v) => whole(v.price * v.rate * 100, v.monthly * v.months * 100) && Math.abs(v.price * v.rate - v.least) > 0.2 && v.price * v.rate > 0.4 * v.least && v.price * v.rate < 3.5 * v.least);
      const f = successFee(v.price, { steps: [{ rate: v.rate }], least: v.least, credit: v.monthly * v.months }), low = f.earned < v.least, paid = v.monthly * v.months;
      return {
        kind: 'number', prompt: `Your bank sold ${name} for ${usd(v.price)}. Its contract says: ${fine(v.rate)} of the price, but at least ${usd(v.least)}. The client also paid ${dollars(v.monthly)} a month for ${v.months} months, and that comes off the fee. What does the client owe on the day of the closing?`,
        fields: [
          blank('rate', 'The rate times the price', f.earned, 'usdm', { decimals: 2, traps: [trap(v.price * v.rate * 10, 'That is ten times too much. Check the decimal point.')] }),
          blank('fee', 'The fee in the contract', f.fee, 'usdm', { decimals: 2, traps: [trap(low ? f.earned : v.least, low ? 'That is below the least that the contract promises.' : 'The least only counts when the rate brings less than that.')] }),
          blank('due', 'Still to be paid', f.due, 'usdm', { decimals: 2, traps: [trap(f.fee, `Take off the ${usd(paid)} that was paid along the way.`), trap(f.fee + paid, 'The monthly payments come off the fee.'), trap(f.fee - v.monthly, `It was paid for ${v.months} months.`)] }),
        ],
        hints: ['Work out the rate first. Then look at the least.', `${fine(v.rate)} of ${usd(v.price)} is ${usd(f.earned)}. The client has paid ${usd(paid)} so far.`],
        solution: solution(`${usd(f.due)}.`, [step('The rate times the price.', `${usd(v.price)} * ${fine(v.rate)} = ${usd(f.earned)}`), step(low ? `That is below ${usd(v.least)}, so the fee is ${usd(v.least)}.` : `That is above ${usd(v.least)}, so the least does not matter.`), step('What was paid month by month.', `${v.months} * ${dollars(v.monthly)} = ${usd(paid)}`), step('What is still owed.', `${usd(f.fee)} - ${usd(paid)} = ${usd(f.due)}`)],
          'A sale fee is a rate on the price, with a least. Monthly payments usually come off it.', `${fine(v.rate)} of ${usd(v.price)} is ${usd(f.earned)}${low ? `, below the least of ${usd(v.least)}, so the fee is ${usd(v.least)}` : ''}. The client has paid ${usd(paid)} along the way, so ${usd(f.due)} is due at closing.`),
        seconds: 60,
      };
    }
    const v = draw(rng, (r) => ({ line: r.step(50, 250, 25), over: r.step(10, 80, 5), low: r.pick([0.01, 0.0125, 0.015, 0.02]), high: r.pick([0.03, 0.04, 0.05, 0.06]), flat: r.pick([0.0125, 0.015, 0.02, 0.025]) }), (v) => whole(v.line * v.low * 100, v.over * v.high * 100, (v.line + v.over) * v.flat * 100) && Math.abs(v.line * v.low + v.over * v.high - (v.line + v.over) * v.flat) > 0.1 && v.over < 0.6 * v.line);
    const price = v.line + v.over, steps = [{ upTo: v.line, rate: v.low }, { rate: v.high }], f = successFee(price, { steps }), more = successFee(price + 10, { steps }).fee - f.fee, flat = successFee(price, { steps: [{ rate: v.flat }] }).fee;
    return {
      kind: 'number', prompt: `A bank sells ${name} for ${usd(price)}. The contract pays it ${fine(v.low)} of everything up to ${usd(v.line)}, and ${fine(v.high)} of everything above that. Another bank had offered to do it for ${fine(v.flat)} of the whole price. What does each contract cost, and what would the bank earn on another $10m of price?`,
      fields: [
        blank('steps', 'Fee with the two rates', f.fee, 'usdm', { decimals: 2, traps: [trap(price * v.high, `The higher rate is only for the part above ${usd(v.line)}.`), trap(price * v.low, `You left out the higher rate on what is above ${usd(v.line)}.`)] }),
        blank('flat', 'Fee of the other bank', flat, 'usdm', { decimals: 2 }),
        blank('more', 'Earned on another $10m of price', more, 'usdm', { decimals: 2, traps: [trap(10 * v.low, `The price is above ${usd(v.line)} already, so the higher rate counts.`), trap(10 * v.flat, 'That is what the other bank would earn on it.')] }),
      ],
      hints: ['Cut the price into two pieces, and give each one its own rate.', `${usd(v.line)} at ${fine(v.low)}, and ${usd(v.over)} at ${fine(v.high)}.`],
      solution: solution(`${usd(f.fee)} with the two rates, ${usd(flat)} with one. Another $10m of price brings the bank ${usd(more)}.`, [
        step(`The first ${usd(v.line)}.`, `${usd(v.line)} * ${fine(v.low)} = ${usd(f.slices[0].fee)}`), step('What is above that.', `${usd(v.over)} * ${fine(v.high)} = ${usd(f.slices[1].fee)}`), step('Together.', `${usd(f.slices[0].fee)} + ${usd(f.slices[1].fee)} = ${usd(f.fee)}`),
        step('One rate on everything.', `${usd(price)} * ${fine(v.flat)} = ${usd(flat)}`), step('Another $10m of price.', `$10m * ${fine(v.high)} = ${usd(more)}`),
      ], 'With one flat rate, the last dollars of price bring the bank almost nothing. A higher rate at the top gives it a reason to fight for them.', `The two rates come to ${usd(f.fee)}, against ${usd(flat)} for the flat fee. But the bank earns ${usd(more)} on another $10m of price, where the flat fee brings ${usd(10 * v.flat)}. The seller wants a bank that cares about the last $10m.`),
      seconds: 100,
    };
  }),

  drill('ma.process/cut', 'The buyer wants a lower price', [2, 3], (rng, level) => {
    const name = companyName(rng), deep = level === 3;
    const v = draw(rng, (r) => {
      const ebitda = r.step(8, 40, 1), multiple = r.pick([6, 7, 7.5, 8, 9, 10]), every = r.some(FOUND.filter((f) => f.kind === 'every'), deep ? r.pick([1, 2]) : r.pick([1, 2])), once = r.some(FOUND.filter((f) => f.kind === 'once'), deep ? 1 : r.pick([1, 2])), up = deep ? r.some(FOUND.filter((f) => f.kind === 'up'), 1) : [];
      const lines = r.shuffle([...every, ...once, ...up]).map((f) => ({ ...f, x: r.step(2, 20, 1) / 10 }));
      return { ebitda, multiple, lines, of: (k: Found['kind']) => lines.filter((l) => l.kind === k).reduce((s, l) => s + l.x, 0) };
    }, (v) => v.lines.length >= 3 && v.lines.length <= 4 && new Set(v.lines.map((l) => l.x)).size === v.lines.length && v.of('every') - v.of('up') > 0.25 && v.of('every') < 0.15 * v.ebitda && whole(v.of('every') * v.multiple * 100));
    const every = roundTo(v.of('every'), 2), once = roundTo(v.of('once'), 2), up = roundTo(v.of('up'), 2), net = roundTo(every - up, 2), price = v.ebitda * v.multiple, part = net * v.multiple, fair = part + once, wanted = deep ? (every + once) * v.multiple : (every + once) * v.multiple;
    const says = { every: 'This one counts every year.', once: 'This one is paid once.', up: 'This one was counted against the company, and it helps the seller.' };
    const steps = v.lines.map((l) => step(`**${l.text(usd(l.x))}.** ${says[l.kind]} ${l.why}`));
    if (!deep) return {
      kind: 'number', prompt: `${name} was going to be sold for ${usd(price)}, which is ${mx(v.multiple)} its EBITDA of ${usd(v.ebitda)}. Two weeks before signing the buyer’s accountants find ${v.lines.length === 3 ? 'three' : 'four'} things. The buyer adds them up, multiplies by ${v.multiple} and wants ${usd(roundTo(wanted, 2))} off. All of the findings are true. How much should come off?`,
      show: [{ type: 'table', title: 'What they found', rows: v.lines.map((l) => [l.text(usd(l.x))]) }],
      fields: [
        blank('every', 'For what changes every year', part, 'usdm', { decimals: 2, traps: [trap(every, `The price is ${mx(v.multiple)} a normal year, so a lower year takes ${v.multiple} times as much off.`), trap(wanted, 'That is what the buyer wants. Some of it only happens once.')] }),
        blank('once', 'For what happens once', once, 'usdm', { decimals: 2, traps: [trap(once * v.multiple, 'It is paid once, so it comes off once.')] }),
        blank('all', 'What should come off', fair, 'usdm', { decimals: 2, traps: [trap(wanted, 'That is what the buyer wants. Which of these come back every year?'), trap(every + once, 'What comes back every year costs more than one year of it.')] }),
      ],
      hints: ['Ask about each line: does it happen every year, or once?', `${usd(every)} of it changes a normal year. The other ${usd(once)} is paid once.`],
      solution: solution(`${usd(fair)}, and not ${usd(roundTo(wanted, 2))}.`, [...steps, step('What changes every year is multiplied.', `${usd(every)} * ${v.multiple} = ${usd(part)}`), step('What happens once comes off as it is.', `${usd(part)} + ${usd(once)} = ${usd(fair)}`)],
        'Multiply what comes back every year. Take off a one-time bill as it is.', `I would first check whether it is true. Then I sort it: ${usd(every)} changes every year, and at ${mx(v.multiple)} that is ${usd(part)}. The other ${usd(once)} is paid once, so it comes off once. That makes ${usd(fair)}, and the buyer asked for ${usd(roundTo(wanted, 2))}.`),
      seconds: 100,
    };
    return {
      kind: 'number', prompt: `${name} was going to be sold for ${usd(price)}, which is ${mx(v.multiple)} its EBITDA of ${usd(v.ebitda)}. Both sides’ accountants have now looked at the books and agree on these ${v.lines.length === 3 ? 'three' : 'four'} lines. The buyer mentions only the ones that lower the price, and asks for ${usd(roundTo(wanted, 2))} off. What is a normal year’s EBITDA, and what is the fair price?`,
      show: [{ type: 'table', title: 'What they found', rows: v.lines.map((l) => [l.text(usd(l.x))]) }],
      fields: [
        blank('ebitda', 'EBITDA of a normal year', v.ebitda - net, 'usdm', { decimals: 2, traps: [trap(v.ebitda - every, 'One of the lines makes a normal year better.'), trap(v.ebitda - every - up, 'A cost that will not come back raises a normal year. Add it.'), trap(v.ebitda - net - once, 'A bill that is paid once does not change a normal year.')] }),
        blank('price', 'The fair price', price - fair, 'usdm', { decimals: 2, within: { abs: 0.06 }, traps: [trap(price - part, `You left out the ${usd(once)} that is paid once.`), trap(price - roundTo(wanted, 2), 'That is what the buyer wants.'), trap(price - (net + once) * v.multiple, 'What is paid once comes off once. Do not multiply it.')] }),
      ],
      hints: ['Sort the lines into three: lowers every year, raises every year, and paid once.', `A normal year changes by ${usd(every)} down and ${usd(up)} up.`],
      solution: solution(`EBITDA of ${usd(v.ebitda - net)}, and a price of ${usd(price - fair)}.`, [
        ...steps, step('A normal year.', `${usd(v.ebitda)} - ${usd(every)} + ${usd(up)} = ${usd(v.ebitda - net)}`), step(`At ${mx(v.multiple)}.`, `${usd(v.ebitda - net)} * ${v.multiple} = ${usd(price - part)}`), step('Less what is paid once.', `${usd(price - part)} - ${usd(once)} = ${usd(price - fair)}`),
      ], 'Sort findings by whether they come back every year, and look for the ones that help the seller too.', `A normal year is ${usd(v.ebitda - net)}, because one of the costs will not come back. At ${mx(v.multiple)} that is ${usd(price - part)}, less ${usd(once)} that is paid once, so ${usd(price - fair)}. That is ${usd(fair)} off, and the buyer asked for ${usd(roundTo(wanted, 2))}.`),
      seconds: 140,
    };
  }),

  drill('ma.process/next', 'What do you do now?', [1, 2], (rng, level) => {
    const m = rng.pick(MOMENTS.filter((x) => x.level === level)), name = companyName(rng);
    return {
      kind: 'choice', prompt: `${m.ask(name, rng)} What do you do?`, options: options(m.right[0], m.right[1], m.wrong),
      hints: ['Ask who gets stronger and who gets weaker with each answer.', 'You work for the seller. What you say to one buyer has to be true, and what you know about the others stays with you.'],
      solution: solution(`${m.right[0]}.`, [step(m.right[1]), ...m.wrong.map(([text, why]) => step(`**${text}.** ${why}`))], 'Keep more than one buyer in the race, keep promises, and tell bad news before somebody finds it.', `${m.right[0]}. ${m.right[1]}`),
      seconds: 45,
    };
  }),

  drill('ma.process/claim', 'A promise was false. Who pays?', [2, 3], (rng, level) => {
    const name = companyName(rng), loss = rng.pick([`a permit that had run out before the sale`, `a lawsuit that nobody had mentioned`, `machines that were sold as working and are not`, `a customer contract that had already been cancelled`]);
    if (level === 2) {
      const v = draw(rng, (r) => ({ price: r.step(50, 400, 10), basket: r.pick([0.005, 0.01]), cap: r.pick([0.05, 0.08, 0.1]), size: r.pick([0.003, 0.02, 0.03, 0.04, 0.06, 0.09, 0.12, 0.15]) }), (v) => whole(v.price * v.basket * 10, v.price * v.cap * 10, v.price * v.size * 10) && Math.abs(v.size - v.basket - v.cap) > 1e-6);
      const [basket, cap, size] = [v.price * v.basket, v.price * v.cap, v.price * v.size].map((x) => roundTo(x, 2)), c = claim(size, { basket, cap });
      return {
        kind: 'number', prompt: `${name} was sold for ${usd(v.price)}. Eight months later the buyer finds ${loss}, and it costs ${usd(size)}. The contract says that the seller pays for false statements, with two limits: only for the part of a loss above ${usd(basket)}, and never more than ${usd(cap)}. Who pays what?`,
        fields: [
          blank('counts', 'Part of the loss that counts', c.counts, 'usdm', { decimals: 2, traps: [trap(size, `The first ${usd(basket)} stays with the buyer.`), trap(basket, 'That is the part that does not count.')] }),
          blank('seller', 'The seller pays', c.seller, 'usdm', { decimals: 2, traps: [trap(c.counts, `The seller never pays more than ${usd(cap)}.`), trap(cap, 'That is the most the seller could owe.'), trap(size, `The first ${usd(basket)} stays with the buyer.`)] }),
          blank('buyer', 'The buyer carries', c.buyer, 'usdm', { decimals: 2, traps: [trap(basket, c.capped ? 'That is the start. The part above the limit stays with the buyer too.' : 'Is the loss larger than that?')] }),
        ],
        hints: ['First take off what stays with the buyer. Then check whether the rest is above the most the seller owes.', `${usd(size)} less ${usd(basket)}, and never more than ${usd(cap)}.`],
        solution: solution(c.counts === 0 ? `The loss is below ${usd(basket)}, so the buyer carries all of it.` : `The seller pays ${usd(c.seller)} and the buyer carries ${usd(c.buyer)}.`, [
          step(c.counts === 0 ? `The loss is smaller than ${usd(basket)}, so nothing of it counts.` : `The first ${usd(basket)} stays with the buyer.`, c.counts === 0 ? undefined : `${usd(size)} - ${usd(basket)} = ${usd(c.counts)}`), step(c.capped ? `That is more than ${usd(cap)}, so the seller pays ${usd(cap)}.` : c.counts === 0 ? 'The seller pays nothing.' : `That is below ${usd(cap)}, so the seller pays all of it.`), step('The rest stays with the buyer.', `${usd(size)} - ${usd(c.seller)} = ${usd(c.buyer)}`),
        ], 'Small losses stay with the buyer, and there is a most that the seller can owe. Between the two, the seller pays.', `The seller promised that this was not there, so it pays whatever is inside the limits. ${c.counts === 0 ? `The loss is under the ${usd(basket)} that the buyer carries, so the seller owes nothing.` : `Above the first ${usd(basket)} that is ${usd(c.counts)}${c.capped ? `, but the cap is ${usd(cap)}` : ''}. So the seller pays ${usd(c.seller)}, usually out of money that was held back from the price.`}`),
        seconds: 80,
      };
    }
    const v = draw(rng, (r) => ({ price: r.step(60, 400, 20), basket: r.pick([0.005, 0.01]), cap: r.pick([0.05, 0.08, 0.1]), size: r.pick([0.015, 0.02, 0.03, 0.04, 0.05, 0.06, 0.09, 0.12]) }), (v) => whole(v.price * v.basket * 10, v.price * v.cap * 10, v.price * v.size * 10) && v.size > v.basket && Math.abs(v.size - v.basket - v.cap) > 1e-6 && Math.abs(v.size - v.cap) > 1e-6);
    const [basket, cap, size] = [v.price * v.basket, v.price * v.cap, v.price * v.size].map((x) => roundTo(x, 2)), d = claim(size, { basket, cap }), t = claim(size, { basket, cap, tipping: true }), cells = (x: number, traps: ReturnType<typeof trap>[] = []) => ask(x, 'usdm', { decimals: 2, traps });
    return {
      kind: 'grid', unit: 'usdm', decimals: 2, prompt: `${name} was sold for ${usd(v.price)}. The two sides still argue about one line of the contract. In both versions nothing is paid for losses up to ${usd(basket)}, and the seller never pays more than ${usd(cap)}. In version one the seller pays only what is above ${usd(basket)}. In version two, a loss above ${usd(basket)} counts from the first dollar. A year later the buyer finds ${loss}, which costs ${usd(size)}. What does each version mean?`,
      head: ['$ in millions', 'Version one', 'Version two'],
      rows: [{ label: 'Part of the loss that counts', cells: [cells(d.counts, [trap(size, `Only what is above ${usd(basket)} counts in this version.`)]), cells(t.counts, [trap(d.counts, `Once the loss is above ${usd(basket)}, all of it counts here.`)])] }, { label: 'The seller pays', cells: [cells(d.seller, [trap(d.counts, `The most is ${usd(cap)}.`)]), cells(t.seller, [trap(t.counts, `The most is ${usd(cap)}.`)])] }, { label: 'The buyer carries', total: true, cells: [cells(d.buyer, [trap(basket, 'What is above the limit stays with the buyer too.')]), cells(t.buyer)] }],
      hints: ['Version one is a deductible, like on a car. Version two is a threshold: once you are over it, everything counts.', `The loss is ${usd(size)}. In version one ${usd(basket)} of it does not count.`],
      solution: solution(`The seller pays ${usd(d.seller)} in version one and ${usd(t.seller)} in version two.`, [
        step('Version one takes the first part off.', `${usd(size)} - ${usd(basket)} = ${usd(d.counts)}`), step(`Version two counts all of it, because ${usd(size)} is above ${usd(basket)}.`), step(d.capped || t.capped ? `The seller never pays more than ${usd(cap)}${d.capped ? ', and both versions reach that' : ', and version two reaches that'}.` : `Both are below ${usd(cap)}, so the limit does not matter.`),
        step('What stays with the buyer.', `${usd(size)} - ${usd(d.seller)} = ${usd(d.buyer)}, ${usd(size)} - ${usd(t.seller)} = ${usd(t.buyer)}`),
      ], 'A deductible keeps the first part with the buyer for good. A threshold that tips only decides whether the claim is big enough to matter.', `With a deductible the seller pays ${usd(d.seller)}, and with a threshold that tips ${usd(t.seller)}. ${d.seller === t.seller ? 'Here the cap makes them the same.' : `So that one line is worth ${usd(t.seller - d.seller)} in this case.`} Sellers ask for the deductible and buyers for the other one.`),
      seconds: 110,
    };
  }),

  drill('ma.process/peg', 'Working capital on the last day', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ headline: r.step(60, 400, 10), peg: r.step(8, 40, 1), off: r.pick([-5, -4, -3, -2, 2, 3, 4, 5, 6]) }), (v) => v.peg < 0.25 * v.headline && Math.abs(v.off) < 0.4 * v.peg);
      const c = closingPrice({ headline: v.headline, peg: v.peg, workingCapital: v.peg + v.off }), more = v.off > 0;
      return {
        kind: 'number', prompt: `${name} is being sold for ${usd(v.headline)}. ${rng.pick([`Both sides agreed that ${usd(v.peg)} of working capital stays in the business.`, `The contract says that the seller leaves ${usd(v.peg)} of working capital behind.`])} On the day of the closing there is ${usd(v.peg + v.off)}. What does that do to the price, and what is paid? Write a lower price with a minus.`,
        fields: [
          blank('adjust', 'Change in the price', c.adjustment, 'usdm', { decimals: 0, traps: [trap(-c.adjustment, `There is ${more ? 'more' : 'less'} in the business than agreed, so the ${more ? 'buyer pays for the extra' : 'buyer has to put it back and pays less'}.`)] }),
          blank('paid', 'Paid at closing', c.paid, 'usdm', { decimals: 0, traps: [trap(v.headline, 'The price changes by the difference.'), trap(v.headline - c.adjustment, 'The amount is right and it goes the other way.')] }),
        ],
        hints: ['The business has to run on the first day. Who pays if there is less in it than agreed?', `There is ${usd(Math.abs(v.off))} ${more ? 'more' : 'less'} than agreed.`],
        solution: solution(`The price goes ${more ? 'up' : 'down'} by ${usd(Math.abs(v.off))}, to ${usd(c.paid)}.`, [step('What is there, against what was agreed.', `${usd(v.peg + v.off)} - ${usd(v.peg)} = ${usd(v.off)}`), step(more ? 'The seller left more than it had to, so the buyer pays for it.' : 'The buyer has to put that much in, so it pays that much less.', `${usd(v.headline)} ${more ? '+' : '-'} ${usd(Math.abs(v.off))} = ${usd(c.paid)}`)],
          'More working capital than agreed raises the price, and less lowers it, dollar for dollar.', `The peg is ${usd(v.peg)} and there is ${usd(v.peg + v.off)}, so the price goes ${more ? 'up' : 'down'} by ${usd(Math.abs(v.off))}. Without this, a seller could collect from customers early, keep the cash and hand over an empty business.`),
        seconds: 45,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const base = r.step(10, 40, 1), months = Array.from({ length: 6 }, () => base + r.int(-5, 6)); return { headline: r.step(80, 400, 10), months, cash: r.step(2, 20, 1), debt: r.step(10, 90, 5), day: base + r.int(-6, 7) }; }, (v) => whole(v.months.reduce((a, b) => a + b, 0) / 6) && new Set(v.months).size >= 5 && Math.abs(v.day - v.months.reduce((a, b) => a + b, 0) / 6) >= 2 && v.debt < 0.4 * v.headline);
      const c = closingPrice({ headline: v.headline, cash: v.cash, debt: v.debt, peg: v.months, workingCapital: v.day }), more = c.adjustment > 0, names = ['July', 'August', 'September', 'October', 'November', 'December'];
      return {
        kind: 'number', prompt: `${name} is sold for ${usd(v.headline)}, without cash or debt, and with a normal amount of working capital. Normal is the average of the last six months. On the day of the closing it has ${usd(v.cash)} of cash, ${usd(v.debt)} of debt and ${usd(v.day)} of working capital. What does the seller get? Write a change that lowers the price with a minus.`,
        show: [{ type: 'table', title: 'Working capital, end of month', rows: v.months.map((m, i) => [names[i], usd(m)]) }],
        fields: [
          blank('peg', 'Normal working capital', c.peg, 'usdm', { decimals: 0, traps: [trap(v.months[5], 'That is the last month alone. The contract takes the average of all six.')] }),
          blank('adjust', 'Change for working capital', c.adjustment, 'usdm', { decimals: 0, traps: [trap(-c.adjustment, `There is ${more ? 'more' : 'less'} than normal, so the price goes the other way.`)] }),
          blank('paid', 'The seller gets', c.paid, 'usdm', { decimals: 0, traps: [trap(v.headline + c.adjustment, 'The price was without cash or debt. The seller gets the cash and pays back the debt.'), trap(v.headline - v.cash + v.debt + c.adjustment, 'The cash belongs to the seller and the debt has to be paid back, so the signs are the other way.'), trap(v.headline + v.cash - v.debt, 'You left out working capital.')] }),
        ],
        hints: ['Average the six months first. Then compare the day of the closing with it.', `The average is ${usd(c.peg)}. Cash adds to what the seller gets, and debt comes off.`],
        solution: solution(`${usd(c.paid)}.`, [
          step('Normal is the average.', `(${v.months.map((m) => usd(m)).join(' + ')}) // 6 = ${usd(c.peg)}`), step('Against the day of the closing.', `${usd(v.day)} - ${usd(c.peg)} = ${usd(c.adjustment)}`),
          step('Cash goes to the seller, and debt is paid back out of the price.', `${usd(v.headline)} + ${usd(v.cash)} - ${usd(v.debt)} ${more ? '+' : '-'} ${usd(Math.abs(c.adjustment))} = ${usd(c.paid)}`),
        ], 'From the headline price to what the seller gets: add cash, take off debt, and add or take off the difference in working capital.', `The headline is ${usd(v.headline)} for the business alone. The seller adds its ${usd(v.cash)} of cash and pays back ${usd(v.debt)} of debt. Working capital is ${usd(Math.abs(c.adjustment))} ${more ? 'above' : 'below'} the average, so that ${more ? 'adds' : 'takes off'} the same amount. The seller gets ${usd(c.paid)}.`),
        seconds: 110,
      };
    }
    const v = draw(rng, (r) => { const usual = r.step(12, 40, 2), high = usual + r.step(6, 16, 2); return { headline: r.step(80, 400, 10), usual, high, day: high + r.pick([-3, -2, -1, 1, 2, 3]), band: r.pick([1, 1.5, 2]) }; }, (v) => v.high < 0.25 * v.headline && Math.abs(v.day - v.high) !== v.band);
    const year = closingPrice({ headline: v.headline, peg: v.usual, workingCapital: v.day, band: v.band }), month = closingPrice({ headline: v.headline, peg: v.high, workingCapital: v.day, band: v.band }), inside = month.adjustment === 0;
    return {
      kind: 'number', prompt: `${name} sells ${rng.pick(['toys', 'garden furniture', 'snow shovels', 'school supplies'])} and closes its sale for ${usd(v.headline)} at the end of the month in which its shelves are fullest. Working capital averages ${usd(v.usual)} over a year, but in that month it is usually ${usd(v.high)}. On the day it is ${usd(v.day)}. Differences up to ${usd(v.band)} are ignored, and beyond that all of the difference counts. What is paid if the peg is the yearly average, and what if it is the usual amount for that month?`,
      fields: [
        blank('year', 'Peg from the whole year', year.paid, 'usdm', { decimals: 0, within: { abs: 0.5 }, traps: [trap(v.headline - year.adjustment, 'There is more than the peg, so the price goes up.'), trap(v.headline, `The difference is more than ${usd(v.band)}, so it counts.`), trap(year.paid - v.band, 'Once it is beyond the band, all of the difference counts.')] }),
        blank('month', 'Peg from the same month', month.paid, 'usdm', { decimals: 0, within: { abs: 0.5 }, traps: [trap(v.headline + v.day - v.high, inside ? `That difference is inside the ${usd(v.band)} that both sides ignore.` : 'Check the band.'), trap(v.headline - month.adjustment, 'It goes the other way.')] }),
        blank('gap', 'What the choice is worth to the seller', year.paid - month.paid, 'usdm', { decimals: 0, traps: [trap(month.paid - year.paid, 'The seller does better with the lower peg.')] }),
      ],
      hints: ['Compare the day with each peg. Then ask whether the difference is outside the band.', `Against the year the difference is ${usd(v.day - v.usual)}, and against the month it is ${usd(v.day - v.high)}.`],
      solution: solution(`${usd(year.paid)} with the yearly average and ${usd(month.paid)} with the usual amount for the month.`, [
        step('Against the yearly average.', `${usd(v.day)} - ${usd(v.usual)} = ${usd(v.day - v.usual)}`), step('That is outside the band, so the buyer pays for all of it.', `${usd(v.headline)} + ${usd(v.day - v.usual)} = ${usd(year.paid)}`), step('Against the same month.', `${usd(v.day)} - ${usd(v.high)} = ${usd(v.day - v.high)}`),
        step(inside ? `That is inside the band of ${usd(v.band)}, so the price stays at ${usd(v.headline)}.` : 'That is outside the band too, so all of it counts.', inside ? undefined : `${usd(v.headline)} ${month.adjustment > 0 ? '+' : '-'} ${usd(Math.abs(month.adjustment))} = ${usd(month.paid)}`), step('The choice of the peg is worth this much.', `${usd(year.paid)} - ${usd(month.paid)} = ${usd(year.paid - month.paid)}`),
      ], 'Take the peg from the season in which the sale closes. For a business with seasons the yearly average is rarely near what is usual in the month of the closing. Expect the seller to answer that its own cash went into the full shelves.', `Nothing about the business is unusual. The shelves are full because it is that month. With a yearly peg the buyer would pay ${usd(year.adjustment)} extra for that. So for a business with seasons I would use the same month in earlier years. The seller will argue for the lower peg and the buyer for the higher one.`),
      seconds: 130,
    };
  }),
];
