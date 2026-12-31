/** Stage four: what a fund could pay, and who gets a call. */
import { cap } from '~/core/fmt';
import { roundTo } from '~/core/num';
import { buyoutOf } from '~/finance/company';
import { solveEntry } from '~/finance/lbo';
import { $, fact, facts, field, solution, step as work, trap, x as times } from '~/drills/kit';
import { after, effect, inWords, less, line, names, suit, wordsFor, type Base, type State, type Step } from '../model';

const GOAL = 0.2;
interface FundSums { sells: number; owes: number; costs: number; gets: number; puts: number; borrows: number; fees: number; pays: number }
const sums = new WeakMap<Base, Map<number, FundSums | null>>();
/** The buyout behind the plain fund on the list, on the EBITDA in the book: what it borrows, what is left when it sells, and what that lets it pay. Worked out once for each book. */
export function fundSums({ base: b, shown }: Pick<State, 'base' | 'shown'>): FundSums | null {
  const all = sums.get(b) ?? new Map<number, FundSums | null>(), known = all.get(shown);
  if (known !== undefined) return known;
  const answer = solveEntry(buyoutOf(b.company, { extra: shown - b.ebitda }), GOAL);
  let found: FundSums | null = null;
  if (answer) {
    const { opening: o, exit: x } = answer.result, r = (v: number): number => roundTo(v, 1), sells = r(x.ev), owes = r(x.debt - x.cash), costs = r(x.fees + x.premium), gets = r(sells - owes - costs), puts = r(gets / (1 + GOAL) ** 5), borrows = r(o.debt), fees = r(o.total - o.ev);
    found = { sells, owes, costs, gets, puts, borrows, fees, pays: r(puts + borrows - fees) };
  }
  sums.set(b, all.set(shown, found));
  return found;
}

export const buyers: Step[] = [
  {
    id: 'buyers.fund', stage: 'buyers', title: 'What a fund can pay',
    arrive: (s) => { s.day += 16; },
    when: (s) => fundSums(s) !== null,
    lines: (s) => wordsFor(s, 'buyers.fund', () => [
      line('theo', 'Half the list is funds. They all say they love the company. They all pay what their spreadsheet says.'),
      line('renata', 'So do the spreadsheet before they do. Start where they end: the day they sell it.'),
    ]),
    ask: (s) => {
      const f = fundSums(s)!, k = roundTo((1 + GOAL) ** 5, 2);
      return {
        kind: 'task', skills: ['lbo.returns', 'lbo.paper', 'lbo.su'], level: 3,
        task: {
          kind: 'number', prompt: `A fund reads in our book that EBITDA is ${$(s.shown)}. It buys the company, holds it for five years and wants to make 20% a year. What is the most it can pay today?`,
          show: [facts([fact('It sells in year five for', f.sells, 'usdm'), fact('Debt left then, less cash', f.owes, 'usdm'), fact('Costs of selling', f.costs, 'usdm'), fact('It borrows today', f.borrows, 'usdm'), fact('Fees and starting cash today', f.fees, 'usdm'), fact('20% a year for five years', k, 'x', 2)])],
          fields: [
            field('gets', 'What the fund gets in year five', f.gets, 'usdm', { traps: [trap(f.sells, 'That is the whole price. The lenders and the costs come out of it first.'), trap(roundTo(f.sells - f.owes, 1), 'The costs of selling still have to come off.')] }),
            field('puts', 'The most it can put in today', f.puts, 'usdm', { traps: [trap(roundTo(f.gets * 0.8, 1), 'That takes off 20% once. It wants 20% in each of five years, so its money has to grow 2.49 times.'), trap(roundTo(f.gets / 2, 1), 'Dividing by 2 is 15% a year. For 20%, divide by about 2.5.')] }),
            field('pays', 'The most it can pay for the company', f.pays, 'usdm', { traps: [trap(roundTo(f.puts + f.borrows, 1), 'The fees and the cash the company starts with have to be paid from the same money.'), trap(f.puts, 'That is its own money. It also has what it borrows.')] }),
          ],
          hints: ['Start at the end. Take the lenders and the costs out of the sale price, and what is left belongs to the fund.', `Its money has to grow ${times(k, 2)}, so divide by that. Then add what it borrows today, and take off the fees.`],
          solution: solution(`About ${$(f.pays)}.`, [
            work(f.owes < 0 ? 'By year five there is more cash than debt. What is over comes on top, and the costs come off.' : 'In year five the lenders and the costs come first.', `${$(f.sells)} - ${less(f.owes)} - ${$(f.costs)} = ${$(f.gets)}`),
            work('At 20% a year, a dollar has to become $2.49 in five years.', `${$(f.gets)} / ${times(k, 2)} = ${$(f.puts)}`),
            work('Its own money and the loans pay for the company and the fees.', `${$(f.puts)} + ${$(f.borrows)} - ${$(f.fees)} = ${$(f.pays)}`),
          ], 'A fund works backward: what it will sell for, what its lenders get, what return it needs, and only then what it can pay.', 'A fund’s limit comes from its exit. I take the sale price in year five, repay the debt, divide by about two and a half for 20% a year, and add back what it can borrow today.'),
        },
      };
    },
    then: (s) => after(s, 'buyers.fund:after', () => []),
  },
  {
    id: 'buyers.list', stage: 'buyers', title: 'Who gets a call',
    arrive: (s) => { s.day += 3; },
    lines: (s) => wordsFor(s, 'buyers.list', () => [
      line('hollis', 'The best price usually comes from somebody you did not expect. So does the phone call from a customer who has heard.'),
      line('renata', 'Every name on this list is one more bidder and one more person who knows. Tell me who gets a call.'),
    ]),
    ask: (s) => ({
      kind: 'choose', prompt: 'These are the names that are left of a much longer list. Who gets a call? Everybody who signs will get the book.', min: 2, max: s.suits.length,
      options: s.suits.map((x) => ({ id: x.id, label: `**${x.name}**`, note: x.what, facts: x.notes })),
    }),
    choice: (s) => ({ ids: s.suits.map((x) => x.id), min: 2, max: s.suits.length }),
    tries: (s) => Array.from({ length: 2 ** s.suits.length }, (_, k) => s.suits.filter((_, i) => (k >> i) & 1).map((x) => x.id)).filter((x) => x.length > 1).map((picks) => ({ scene: 'buyers.list', picks })),
    usual: (s) => ({ scene: 'buyers.list', picks: s.suits.filter((x) => x.limit > 0).map((x) => x.id) }),
    then: (s, m) => {
      let talk = 0;
      for (const x of s.suits) if (m.picks!.includes(x.id)) { x.state = 'reading'; talk += x.talks; } else { x.state = 'out'; x.why = 'Nobody called it.'; }
      const n = m.picks!.length, { snag } = s.spec, rival = s.suits.find((x) => x.rival && x.state === 'reading');
      if (snag.guarded && s.spoke === 'early' && rival) { s.doubt += snag.guarded; s.notes.spilled = 1; effect(s, 'money', -roundTo(snag.guarded * s.base.worth.ev, 1), () => `${rival.name} has read about ${snag.name}, and has started to use it.`); }
      effect(s, 'secret', talk, () => `${inWords(n, true)} buyers now know that the company is for sale.`);
      after(s, 'buyers.list:after', () => [line('theo', `${inWords(n, true)} calls, ${inWords(n)} signatures, ${inWords(n)} books out the door. I put a different comma on page three of each one, so we know whose copy it is if one turns up somewhere. Each came with a letter that says when offers are due and what they have to cover.`)]);
    },
    did: (s, m) => `You called ${names(s.suits.filter((x) => m.picks!.includes(x.id)))}.`,
    instead: (s, m) => `Call ${names(s.suits.filter((x) => m.picks!.includes(x.id)))}.`,
    because: ({ at, move, other, mine, theirs, money }) => {
      const missed = at.suits.filter((x) => other.picks!.includes(x.id) && !move.picks!.includes(x.id)), extra = at.suits.filter((x) => move.picks!.includes(x.id) && !other.picks!.includes(x.id)), won = missed.find((x) => x.id === theirs.chosen?.id);
      const fell = mine.notes.fell ? extra.find((x) => /^It could not finish/.test(String(suit(mine, x.id).why ?? ''))) : undefined;
      if (fell && money > 0.05) return `${fell.name} could not finish, and by then the others had cooled down. Without it the owner would have had about ${$(money)} more.`;
      const bids = mine.suits.filter((x) => x.last);
      if (money <= 0.05) return `No other list would have brought more. ${mine.leaked ? 'Word got out all the same.' : bids.length > 1 ? `The offers came from ${names(bids)}, and that was enough to keep each of them honest.` : `The one offer came from ${names(bids)}.`}`;
      if (mine.leaked && !theirs.leaked) return `Word got out, and it cost the owner about ${$(money)}. ${extra.length ? `Without ${names(extra)} on the list it would have stayed inside.` : 'A shorter list would have kept it inside.'}`;
      if (won) return `You did not call ${won.name}. It would have ended up with the company at ${$(theirs.bid!.headline)}, and the owner would have had about ${$(money)} more.`;
      if (missed.length) return `With ${names(missed)} in the race too, the others would have had one more reason to go higher. That was worth about ${$(money)}.`;
      const own = extra.find((x) => x.id === mine.chosen?.id);
      if (own) return `${own.name} was on the list, and in the end it got the company. Without it the owner would have had about ${$(money)} more. The list only made that possible, and it was decided later.`;
      return `${cap(names(extra))} brought no offer worth having and one more way for things to go wrong. Without ${extra.length === 1 ? 'it' : 'them'} the owner would have had about ${$(money)} more.`;
    },
    lost: ({ mine }, other) => (mine.leaked ? `Word got out on the way, and every name on a list is one more person who can talk. ${other}` : other),
  },
];
