/**
 * One customer is a third of sales, and its contract ends in the summer. Yolanda rents sound stages to film crews, and one studio rents most of the best ones.
 * It teaches that an open question costs more than a bad answer. Whoever calls the studio, and when, decides what every buyer is afraid of.
 */
import { makeCompany } from '~/finance/company';
import { $ } from '~/drills/kit';
import { roundTo } from '~/core/num';
import { after, effect, line, owner, them, type Spec, type Step } from '../model';
import { onTable } from '../market';
import { demand } from '../stages/close';

/** What buyers hold back while the contract is open, and what is left of that once the last few have spoken to the studio themselves. A third of sales is close to half of the profit, and they put the odds of losing it near one in six. */
const OPEN = 0.07;
const HEARD = 0.035;
/** One more year at the old price. It answers the question for one year. */
const YEAR = 0.045;

const CALLS: Record<string, [did: string, instead: string]> = { now: ['had Yolanda sign the studio again before anybody read the book', 'Have Yolanda sign the studio again before anybody reads the book.'], year: ['asked the studio for one more year at the old price', 'Ask the studio for one more year at the old price.'], later: ['went out with the contract as it was', 'Go out with the contract as it is.'] };
const renew: Step = {
  id: 'buyers.renew', stage: 'buyers', title: 'Who calls the studio',
  arrive: (s) => { s.day += 2; },
  lines: (s) => [
    line('theo', 'The studio is 31% of sales. Its contract ends on June 30. I drew a line on the calendar where we will be asking people for final bids. It is the same week.'),
    owner(s, 'They will sign again. They always do, and they always wait until the last day, because that is when I am nervous.', 'phone'),
    line('dana', `They have already asked for 5% off. That is $1.1m a year, and at ${s.base.multiple}x it is ${$(roundTo(1.1 * s.base.multiple, 1))}. It is a lot of money. A question mark is more.`),
    line('renata', 'So do we call them, and when?'),
  ],
  papers: () => [{ id: 'contract', kind: 'page', title: 'The contract, page one', blocks: [{ type: 'facts', items: [{ label: 'Customer', value: 'A film studio' }, { label: 'Share of sales', value: 0.31, unit: 'pct', decimals: 0 }, { label: 'Customer since', value: '2010' }, { label: 'Ends on', value: 'June 30' }, { label: 'What it has asked for', value: '5% off, for five more years' }] }] }],
  ask: () => ({
    kind: 'choose', prompt: 'What do we do about the studio before the book goes out?', min: 1, max: 1,
    options: [
      { id: 'now', label: 'Yolanda signs them again now, at 5% less, for five years', note: 'It takes about six weeks. They will ask why she is in a hurry.' },
      { id: 'year', label: 'Ask for one more year at the old price', note: 'Two weeks. The buyer has the same conversation a year from now.' },
      { id: 'later', label: 'Go out as it is, and let the last buyers talk to them', note: 'Costs no time. Everybody prices the question themselves.' },
    ],
  }),
  choice: () => ({ ids: ['now', 'year', 'later'], min: 1, max: 1 }),
  tries: () => ['now', 'year', 'later'].map((id) => ({ scene: 'buyers.renew', picks: [id] })),
  usual: () => ({ scene: 'buyers.renew', picks: ['now'] }),
  then: (s, m) => {
    const how = m.picks![0];
    if (how === 'now') { effect(s, 'days', 42, () => 'Six weeks until the studio had signed.'); effect(s, 'secret', 0.05, () => 'The studio knows, and studios talk.'); after(s, 'buyers.renew:now', () => [line({ name: 'Cleo Vance', role: 'Head of production, the film studio', side: 'buyer' }, 'Five years, and 5% off. You were easier than usual, Yolanda. I hope you are not selling.', 'phone'), owner(s, 'I said I was getting old. It is true, too. I will tell them the rest myself, before any buyer calls them.', 'phone'), line('theo', 'I read the new contract twice. It goes on if the company gets a new owner. I looked for that line first.')]); }
    if (how === 'year') { s.doubt += YEAR; s.notes.open = YEAR; effect(s, 'days', 14, () => 'Two weeks for one more year.'); after(s, 'buyers.renew:year', () => [line('theo', 'One year. So the question mark is still there. It has moved to next June.')]); }
    if (how === 'later') { s.doubt += OPEN; s.notes.open = OPEN; after(s, 'buyers.renew:later', () => [line('dana', 'Then I write “the contract ends on June 30” and leave a blank line after it. They will fill it in.')]); }
  },
  did: (_, m) => `You ${CALLS[m.picks![0]][0]}.`,
  instead: (_, m) => CALLS[m.picks![0]][1],
  because: ({ move, mine, money }) => {
    const how = move.picks![0];
    if (how === 'now') return money > 0.05 ? `A signed contract settled the question, and six weeks and a few more ears cost more than the question did, about ${$(money)}.${mine.leaked ? ' Word got out.' : ''}` : `Every buyer read a signed contract instead of a date. The 5% was coming off anyway. What you saved was the fear${money < -0.05 ? `, and that was worth ${$(-money)}` : ''}.`;
    return money > 0.05 ? `Buyers knew that a third of the sales could walk out ${how === 'year' ? 'a year later' : 'in June'}, and each of them took something off for it. The studio wanted 5% whatever you did. A signed contract in the book would have been worth about ${$(money)} more.` : 'Buyers took something off for the open question, and settling it first would have cost as much.';
  },
  lost: ({ move }, other) => (move.picks![0] === 'now' ? `Every buyer read a signed contract instead of a date. ${other}` : `Buyers knew that a third of the sales could walk out ${move.picks![0] === 'year' ? 'a year later' : 'in June'}, and each of them took something off for it. ${other}`),
};

export const studio: Spec = {
  id: 'studio', title: 'The last day of June', level: 2, minutes: 40, seed: 286,
  hook: 'She rents out sound stages. One film studio pays almost a third of her bills, and its contract ends in the same week as your auction.',
  teaches: ['ma.process', 'val.comps', 'acct.qoe', 'ma.structure', 'ev.bridge'],
  company: () => makeCompany(286, { listed: false, size: 'small' }),
  client: { name: 'Yolanda Wojcik', short: 'Yolanda', role: 'Founder, Larch Ridge Studios', wants: 'She wants the lights to stay on in the stages and the people in her office to keep their jobs, and she would like to sleep through a June.', who: 'the owners', he: 'she', him: 'her', his: 'her' },
  trust: 58, leakCost: 0.05,
  extras: (found) => found.map((x) => ({ ...x, ...({
    once: { what: 'The roof of stage four', proof: 'One set of bills from May to July. Hail went through the roof, and the insurer paid for the ceiling and not for the steel.' },
    pay: { what: 'What Yolanda pays herself', proof: 'Payslips for Yolanda, and a survey of what hired managers earn. The difference is $0.3m.' },
    lawyers: { what: 'The lawyer for the permits', proof: 'A bill for $0.2m. Whoever blocks a street for a film needs a permit, and there is a bill like it every year.', verdict: 'There will be films next year too, so this is a cost of doing business.' },
    savings: { what: 'Moving the office into stage two', proof: 'A drawing. The office still pays rent across the street, and stage two is booked until September.' },
  } as Record<string, Partial<typeof x>>)[x.id] })),
  snag: {
    name: 'the 5% off for the studio', yearly: 1.1, once: 0, shows: 'meetings', guarded: 0.02,
    told: 'The film studio pays $22.6m a year, 31% of sales, and its contract ends on June 30. It has written to Yolanda that it will sign for five more years at 5% less, which is $1.1m a year.',
    found: 'Every buyer calls the largest customer before it signs. The studio mentioned the 5% in the first minute.',
  },
  challenge: {
    name: 'the power bills', cut: 0.5, fair: 0,
    claim: 'Power cost less last year than in the year before. It will cost more again, so EBITDA should be $0.5m lower.',
    file: 'The contracts with the film crews. They pay for their own power, by the meter, and always have.',
  },
  repair: { what: 'The lifting beams over two stages need new motors, for $0.8m.', amount: 0.8 },
  season: [0.8, 0.9, 1.05, 1.15, 1.2, 1.2, 1.15, 1.1, 1.05, 0.9, 0.78, 0.72], onTheDay: 0.8,
  luck: { leak: 0.5, close: 0.85, goal: 0.4, shares: -0.12, drops: 'b3' },
  suits: (found) => found.map((x) => ({ ...x, ...({
    b1: { what: 'Sycamore Ridge Studio Company rents out sound stages, lights and cameras to film crews in New Mexico. It has $236.9m of revenue, and its shares trade at 15.7x EBITDA.', talks: 0.08, needs: 30, asks: 45, certain: 0.93, risk: 'It has the money. It also rents to the same film studio, in New Mexico.', promise: 'It would keep the stages and run them from New Mexico. The office in Shreveport would close.', notes: [{ label: 'Why it would buy', value: 'It rents stages to the same kind of people, two states further west.' }, { label: 'What could stop it', value: 'The film studio might not like to have one landlord in both places.' }] },
    b2: { form: { kind: 'shares', part: 0.3 }, certain: 0.93, risk: 'It has the cash part. The rest is its own shares.', promise: 'It would leave the company alone. It owns movie theaters and says that it wants to own “the other end”.', notes: [{ label: 'Why it would buy', value: 'It shows films and has started to worry about where they come from.' }, { label: 'What could stop it', value: 'Somebody on its board who has seen how empty the theaters are.' }] },
    b3: { letter: 'range', certain: 0.92, promise: 'It would keep everybody. It prints school books and has never been on a film set.', notes: [{ label: 'Why it would buy', value: 'School books are shrinking, and it has cash.' }, { label: 'What could stop it', value: 'One visit to a film set.' }] },
    b4: { form: { kind: 'later', part: 0.2, odds: 0.55, years: 2, goal: 'the film studio still rents three stages' }, certain: 0.84, promise: 'It would keep Yolanda for three years and the crews for longer.', notes: [{ label: 'Why it would buy', value: 'It owns a company that makes cooking shows, which needs stages too.' }, { label: 'What could stop it', value: 'Its lenders will ask about June 30 on the first page.' }] },
    b5: { letter: 'shares only', certain: 0.85 },
    b6: { needs: 40, certain: 0.97, promise: 'It would keep Yolanda, the crews and the name.' },
  } as Record<string, Partial<typeof x>>)[x.id] })),
  more: [{ before: 'buyers.fund', step: renew }],
  words: {
    'call.owner': (s) => [
      line('hollis', 'Yolanda Wojcik. She was the person on a film set who says where the lights go. Then she bought the building.', 'room'),
      owner(s, 'I bought one empty warehouse in 2004, because I was tired of crews standing in the rain. Now there are nine. People come, they build a kitchen or a submarine, they shout for eight weeks, and they leave. And then it is quiet, and I sweep.', 'phone'),
      line('renata', 'Who pays you?', 'phone'),
      owner(s, 'Everybody. Well. One studio has been here since 2010, and they take the big stages. If they sneeze, I send flowers.', 'phone'),
      line('hollis', 'How long is their contract?', 'phone'),
      owner(s, 'Until the end of June. Every few years there is an end of June. I would like the next one to be somebody else’s. And I would like the people in my office to still have an office.', 'phone'),
      line('renata', 'Send us three years of statements, your list, and that contract.', 'phone'),
    ],
    'call.books': (s) => [
      owner(s, 'Attached. The bad line in the last column is the roof. It hailed.', 'email', 'Three years'),
      line('theo', 'EBITDA went down last year, and she says that it did not really. I would like to believe her. Can we walk it up from the bottom?'),
      line('dana', 'First the books. Then the hail.'),
    ],
    'call.addbacks': (s) => [
      owner(s, 'The roof was one time. I hope. I cannot promise you the weather.', 'phone'),
      line('dana', `The roof alone is $3.2m, and at ${s.base.multiple}x that is ${$(roundTo(3.2 * s.base.multiple, 1))} of price. It is the most expensive hail I have ever seen, so I want every bill.`),
      line('renata', 'Which lines go in?'),
    ],
    'pitch.number': (s) => [
      owner(s, 'Somebody told me that a studio in Georgia trades at twelve times. I would settle for eleven.', 'phone'),
      line('hollis', 'That one is growing three times as fast, and nobody pays a third of its bills. Tell her what that does to a price, and tell her gently.'),
      line('renata', 'Bottom and top.'),
    ],
    'pitch.number:fair': (s) => [owner(s, 'I spent my life telling directors that the sun will not stay where they want it. So. All right.', 'phone')],
    'pitch.number:high': (s) => [owner(s, 'See, I knew it. Eleven.', 'phone'), line('dana', 'I have written that down with the date.')],
    'pitch.number:low': (s) => [owner(s, 'That is what the bank said in 2004, before it hung up.', 'phone')],
    'papers.snag': (s) => [
      line('theo', 'I read the letter from the studio. They want 5% off for the next five years. It is in the third paragraph, after the part about how much they love her.'),
      owner(s, 'It is not signed. Until it is signed it is only a letter.', 'phone'),
      line('dana', 'It has to be told. The question is where. Sycamore Ridge rents to the same studio in New Mexico, and the book goes to everybody who signs.'),
    ],
    'papers.snag:early': (s) => [owner(s, 'Tell them. If they run away from 5%, they should not own a studio.', 'phone'), line('dana', 'Page nine. The studio, the date, the 5%, and what it comes to.')], 'papers.snag:asked': () => [line('dana', 'Then the book says that the studio wants a lower price for the next five years, and that the number comes in the second round. The letter goes into folder nine, for the last few.')],
    'buyers.list': (s) => [
      owner(s, 'Sycamore Ridge rents to the same people I do. If they call the studio before I do, I will hear it from the caterer.', 'phone'),
      line('hollis', 'A school book publisher is on the list. I sold a cement plant to a dentist once. You never know who is bored.'),
      line('renata', 'Who gets a call?'),
    ],
    'bids.invite': (s) => [
      owner(s, 'They can come on a Thursday. On Thursdays somebody always blows something up.', 'phone'),
      line('dana', 'Every visitor will want to talk to the studio in the end. The fewer there are, the fewer times it hears about it.'),
    ],
    'meet.found': (s) => [
      line('dana', s.notes.open ? 'They sent their first pass. Every one of them has a paragraph on June 30, and in every one it is the longest.' : 'They sent their first pass. They looked for June 30 and found a signature.'),
      line('renata', 'And they want $0.5m off for the power bills. What do we say?'),
    ],
    'final.pick': (s) => [
      owner(s, onTable(s).length === 1 ? 'I will miss the shouting. Will they still sweep?' : 'I will miss the shouting. Which one of them will still sweep?', 'room'),
      line('hollis', onTable(s).length === 1 ? 'I do not think that is on the table. You could ask them on Monday.' : 'I do not think that is on the table. But I know which one Dana would write it next to.'),
    ],
    'final.pick:b1': (s) => [owner(s, 'Sycamore Ridge. They know what a stage is. I will find something for the people in the office, and I will do it before I sign.', 'phone')],
    'final.pick:b2': (s) => [owner(s, 'The theater people. They asked me if they could come and watch. Nobody has asked me that in years.', 'phone')],
    'final.pick:b6': (s) => [owner(s, 'Slipway. They were the only ones who took off their shoes on the fresh paint.', 'phone')],
    'close.pegs': (s) => [them(s.chosen!, 'We always use the last three months.', 'phone'), line('theo', 'The last three months were summer. Everybody films outside, and half of the stages were empty. I would like somebody to check my sign before I say anything.')],
    'close.peg': (s) => [
      line('dana', 'Normal working capital. Film crews pay a deposit before they come, so here it is below zero. That is fine. Below zero has a normal too.'),
      line('theo', 'They sent the average of the last three months. I made a chart.'),
    ],
    'close.retrade': (s) => {
      const { ask } = demand(s), x = s.chosen!;
      return [
        them(x, `Two shows were cancelled in Georgia last week. They are not yours, I know. But my board reads the news. We can sign on Thursday, at ${$(ask)} less.`, 'phone'),
        owner(s, 'Shows are cancelled every week. That is why I have nine stages.', 'phone'),
        line('renata', `They have been alone with us for ${s.alone} days. This is what the last of those days sound like.`, 'phone'),
      ];
    },
    'close.wire:after': (s) => [
      owner(s, 'I am standing in stage four. It is empty until Monday. Somebody left a submarine.', 'phone'),
      line('hollis', 'How does it feel?', 'phone'),
      owner(s, 'Quiet. I was going to sweep, and then I thought, no. And then I swept.', 'phone'),
    ],
    leak: (s) => [owner(s, 'The caterer asked me who the new owner is. The caterer! And she had it from the studio.', 'phone'), line('renata', 'Then the studio hears it from Yolanda in the next hour. The whole story, and what stays the same.')],
  },
};
