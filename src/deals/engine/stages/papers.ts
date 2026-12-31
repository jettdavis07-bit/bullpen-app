/** Stage three: what buyers read and when, and what to do about the thing the owner mentioned in passing. */
import { last, roundTo } from '~/core/num';
import { customersOf } from '~/finance/company';
import { $, pct, solution, step as work, x as times } from '~/drills/kit';
import { snagCost } from '../market';
import { after, effect, line, wordsFor, type Step, type Spoke } from '../model';

/** Below this the owner will not have something awkward put in writing on the bank’s word. */
export const WILL_SAY = 35;
const SAID: Record<Spoke, [did: string, instead: string]> = {
  early: ['put it in the book, with what it costs', 'Put it in the book, with what it costs.'],
  asked: ['put the papers in the data room and waited for the question', 'Put the papers in the data room and wait for the question.'],
  never: ['left it out and told nobody', 'Leave it out and tell nobody.'],
};

export const papers: Step[] = [
  {
    id: 'papers.teaser', stage: 'papers', title: 'Who gets to read what',
    arrive: (s) => { s.day += 14; },
    lines: (s) => wordsFor(s, 'papers.teaser', () => [
      line('renata', 'The letter with the owner is signed. For a year no other bank may sell the company. We are paid when it sells, and also if somebody we called buys it in the year or two after that.'), line('theo', 'One page goes to everybody on the list, and it names nobody. The book goes to those who sign. The rest waits.'),
      line('dana', 'Read each line as a competitor would. If it tells them who we are, or what our customers pay, it is on the wrong page.'),
    ]),
    ask: (s) => {
      const c = s.base.company, y = last(c.history), top = customersOf(c), first = top.top[0], card = (text: string, bin: string, why: string): { text: string; bin: string; why: string } => ({ text, bin, why });
      return {
        kind: 'task', skills: ['desk.docs', 'ma.process'], level: 1,
        task: {
          kind: 'sort', prompt: 'Where does each of these go first?', bins: [{ id: 'teaser', label: 'The page without a name' }, { id: 'book', label: 'The book, after they sign' }, { id: 'late', label: 'Late, to the last few' }],
          cards: [
            card(`Revenue of about ${$(y.is.revenue, 0)} and an EBITDA margin near ${pct(s.shown / y.is.revenue, 0)}`, 'teaser', 'A buyer needs the size to know whether to answer, and many companies have that size.'),
            card(`What it does, in one sentence without ${/^\w+ing\b/.test(c.name) ? 'its' : 'the'} name or the city`, 'teaser', 'Enough to be interested. The name comes after a signature.'),
            card(`That it is ${c.name} of ${c.city.split(',')[0]}, founded in ${c.founded}`, 'book', 'The name only goes to people who have promised in writing to keep it to themselves.'),
            card(`EBITDA of ${$(s.shown)}, with every add-back on a line of its own`, 'book', 'This is what a first offer is built on, so everybody who makes one has to see it.'),
            card(`That ${top.kind === 'accounts' ? `its largest customer, ${first.what}, brings in ${pct(first.share, 0)} of sales` : `${pct(first.share, 0)} of its revenue comes under “${first.what}”`}`, 'book', 'Described, and not named. It tells a buyer how much depends on one source of money.'),
            card(top.kind === 'accounts' ? 'What each customer pays, by name' : 'The contracts behind each price', 'late', 'To a competitor this is worth more than the company. It waits until a few are left, and then goes to people who do not set prices.'),
            card('Salaries, by name', 'late', 'Most buyers will never own it. They do not need to know whom to call and what to offer.'),
          ],
          hints: ['Ask who could do harm with it, and whether a buyer can make its next decision without it.', 'The first page has to make somebody curious without telling them who it is.'],
          solution: solution('Size and trade go on the first page, the name and the full accounts in the book, and prices and people come last.', [
            work('Before a signature, nothing may point to the company. Size and a sentence on what it does are enough to raise a hand.'), work('After a signature, a buyer gets what it needs for a price: the name, the history, the earnings, how the sales are spread.'), work('What could hurt the company if the sale fails waits until only a few buyers are left.'),
          ], 'Each step shows a buyer more and asks more of it.', 'The teaser has no name. After a confidentiality agreement the buyer gets the book. The most sensitive files, such as prices by customer, open near the end and to few people.'),
        },
      };
    },
    then: (s) => after(s, 'papers.teaser:after', () => []),
  },
  {
    id: 'papers.snag', stage: 'papers', title: 'The thing in passing',
    arrive: (s) => { s.day += 9; },
    lines: (s) => wordsFor(s, 'papers.snag', () => [
      line('theo', `Remember ${s.spec.snag.name}? I looked it up. It would cost the next owner about ${s.spec.snag.yearly ? `${$(s.spec.snag.yearly)} a year` : $(s.spec.snag.once)}.`),
      line('renata', 'Do we say it, or do we wait to be asked?'),
    ]),
    papers: (s) => [{ id: 'snag', kind: 'note', title: 'Theo’s note', blocks: [{ type: 'text', text: `${s.spec.snag.told} ${s.spec.snag.yearly ? `At ${times(s.base.multiple)} EBITDA, ${$(s.spec.snag.yearly)} a year is about ${$(snagCost(s))} of price.` : `It costs ${$(s.spec.snag.once)} once, and that is what it takes off the price.`}` }] }],
    ask: (s) => ({
      kind: 'choose', prompt: `What do we do about ${s.spec.snag.name}?`, min: 1, max: 1,
      options: [
        { id: 'early', label: 'Put it in the book, with what it costs', note: 'Every buyer reads it before the first letter.', ...(s.trust < WILL_SAY ? { shut: `${s.spec.client.short} does not want it in writing, and does not trust us enough to be talked into it.` } : {}) },
        { id: 'asked', label: 'Put the papers in the data room and wait for the question', note: 'It opens in the second round. Nobody can say it was hidden.' },
        { id: 'never', label: 'Leave it out and tell nobody', note: 'It is not in the book and not in the data room.' },
      ],
    }),
    choice: (s) => ({ ids: [...(s.trust < WILL_SAY ? [] : ['early']), 'asked', 'never'], min: 1, max: 1 }),
    tries: () => ['early', 'asked'].map((id) => ({ scene: 'papers.snag', picks: [id] })),
    usual: (s) => ({ scene: 'papers.snag', picks: [s.trust < WILL_SAY ? 'asked' : 'early'] }),
    then: (s, m) => {
      s.spoke = m.picks![0] as Spoke;
      if (s.spoke === 'never' && s.spec.snag.shows === 'close') s.notes.hidden = 1;
      const who = s.spec.client.short;
      if (s.spoke === 'early') { effect(s, 'trust', 2, () => `It was awkward for a minute. Then ${who} told you two more things that were not on the list.`); after(s, 'papers.snag:early', () => [line('dana', 'Page eleven, with the number next to it. If they are going to do the sum, I want them to do it with ours.')]); }
      if (s.spoke === 'asked') after(s, 'papers.snag:asked', () => [line('dana', s.spec.snag.guarded ? 'Then the book says that there is something to ask about, and folder nine says what it is. It opens for the last few.' : 'Folder nine, then. They will find it. Everybody finds folder nine.')]);
      if (s.spoke === 'never') { effect(s, 'trust', 2, () => `${who} would sooner not talk about it.`); after(s, 'papers.snag:never', () => [line('hollis', 'I have done this both ways, a long time ago. You should know that I remember the second way better.')]); }
    },
    did: (_, m) => `You ${SAID[m.picks![0] as Spoke][0]}.`,
    instead: (_, m) => SAID[m.picks![0] as Spoke][1],
    because: ({ at, move, other, mine, theirs, money }) => {
      const how = move.picks![0] as Spoke, cost = snagCost(at), name = at.spec.snag.name, week = Math.round((mine.notes.foundOn ?? mine.day) / 7);
      if (at.spec.snag.guarded && how === 'early' && mine.notes.spilled && money > 0.05) return `It was right to say it, and the book was the wrong place. A competitor read it there and used it. In the data room, in the second round, only the last few would have seen it. That was worth about ${$(money)}.`;
      if (at.spec.snag.guarded && how === 'asked' && money <= 0.05) return `Buyers knew from the book that there was something to ask about, and the last few read what it was. No competitor had it from us before that. It cost what it costs, about ${$(cost)}, and no more.`;
      const who = at.spec.client.short, ignored = theirs.notes.followed !== mine.notes.followed || theirs.over !== mine.over;
      if (how === 'early') return money > 0.05 ? ignored ? `Saying it early was right, and it cost what it costs. The other way would have brought ${$(money)} more for an odd reason. ${who} would have trusted you less and gone against your advice at the end, and that advice was the expensive part.` : `Saying it early came off every offer, about ${$(cost)}. This time the other way would have brought ${$(money)} more, and that was luck.`
        : `Every buyer had ${name} in its first letter, so it cost what it costs, about ${$(cost)}.${money < -0.05 ? ` Found late, it would have cost ${$(-money)} more.` : ' This time it would have come to the same if they had found it late.'}`;
      if (money <= 0.05) return theirs.over === 'unsold' ? 'With the other choice there would have been no sale.' : how === 'never' ? `You told nobody, and the buyers found ${name} anyway. This time it cost no more than saying it. That was luck. Had they found it only after the closing, ${who} would have signed a promise that was false, and for a deliberate lie the money in escrow is no limit.` : `The buyers found ${name} in the data room. They took off what it costs, and it made little difference that you had not said it first.`;
      return how === 'asked' ? `The buyers found ${name} in week ${week}. It would have cost about ${$(cost)} either way. The other ${$(money)} is what it costs to be asked “what else is in here?”.`
        : `${at.spec.snag.found} It would have cost about ${$(cost)} in the book. Found late, it cost ${$(money)} on top, because ${at.spec.snag.shows === 'close' ? 'by then one buyer was left and it could name its price for the surprise' : 'every buyer who was still there began to wonder what else had been left out'}. If nobody had found it, ${who} would have signed a promise that was false.`;
    },
    lost: ({ at, move, mine }, other) => {
      const how = move.picks![0] as Spoke, { name, shows } = at.spec.snag, read = mine.notes.foundOn !== undefined, late = !!mine.notes.hidden && mine.notes.asked !== undefined;
      if (how === 'early') return mine.notes.spilled ? `It was right to say it, and the book was the wrong place. A competitor read it there and used it. ${other}` : mine.suits.some((x) => x.first) ? `Every buyer had ${name} in its first letter, so nobody could bring it up later as a surprise. ${other}` : other;
      if (how === 'asked') return read ? `The buyers read about ${name} in the data room, and took off what it costs. ${other}` : other;
      return (shows === 'meetings' ? read : late) ? `You told nobody, and the buyers found ${name} anyway. Then they wondered what else had been left out. ${other}` : `Nobody had asked about ${name} by then. Had there been a sale, ${at.spec.client.short} would have signed a promise that was false. ${other}`;
    },
  },
];
