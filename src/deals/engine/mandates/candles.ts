/**
 * A fund is the seller. Corinne has sold nineteen companies, knows every trick, pays us less, and counts what each month costs.
 * It teaches that money has a date on it. A tenth of the price in escrow for a year and a half is a cost, a buyer that a regulator can stop is a cost, and so is a slow month.
 */
import { many } from '~/core/fmt';
import { makeCompany } from '~/finance/company';
import { $ } from '~/drills/kit';
import { after, effect, line, owner, suit, them, type Spec, type State, type Step } from '../model';
import { onTable } from '../market';
import { demand } from '../stages/close';

const craig = (s: State, text: string, by?: 'phone' | 'room' | 'email', subject?: string) => line({ name: 'Craig Sharpe', role: `President, ${s.base.company.name}`, side: 'client' }, text, by, subject);
/** What accountants of our own cost, and the days they save each buyer later. */
const OWN = 0.4;
const SAVED = 12;

const CHECKS: Record<string, [did: string, instead: string]> = { own: ['paid our own accountants to go through the books first', 'Pay our own accountants to go through the books first.'], old: ['sent out the report from 2022', 'Send out the report from 2022.'], none: ['let every buyer bring its own accountants', 'Let every buyer bring its own accountants.'] };
const report: Step = {
  id: 'papers.report', stage: 'papers', title: 'Who checks the books first',
  arrive: (s) => { s.day += 1; },
  lines: (s) => [
    owner(s, 'I would like to talk about the calendar. The fund is meant to make 20% a year. At that rate a month costs me about $2m, and I can show you the spreadsheet.', 'phone'),
    line('dana', 'Buyers send accountants, and each set of accountants takes three weeks to find the same things. We could pay for one set now. They write it all down, and every buyer starts from that.'),
    line('theo', 'The fund had a report like that made when it bought the company. I have it here. It has a coffee mug on the cover.'),
    line('renata', 'So who checks the books first?'),
  ],
  ask: () => ({
    kind: 'choose', prompt: 'Who checks the books before the buyers do?', min: 1, max: 1,
    options: [
      { id: 'own', label: 'Accountants that we pay, now', note: `It costs ${$(OWN)} and holds the book up by twelve days. Every buyer starts from what they write.` },
      { id: 'old', label: 'Send out the fund’s report from 2022', note: 'It is free, and it is there already.' },
      { id: 'none', label: 'Nobody. Each buyer brings its own', note: 'Many sellers do it like this, and it costs nothing today.' },
    ],
  }),
  choice: () => ({ ids: ['own', 'old', 'none'], min: 1, max: 1 }),
  tries: () => ['own', 'old', 'none'].map((id) => ({ scene: 'papers.report', picks: [id] })),
  usual: () => ({ scene: 'papers.report', picks: ['own'] }),
  then: (s, m) => {
    const how = m.picks![0];
    if (how === 'own') { s.notes.extra = OWN; s.notes.hurried = SAVED; for (const x of s.suits) { x.needs = Math.max(20, x.needs - SAVED); x.asks = Math.max(30, x.asks - 15); } effect(s, 'days', 12, () => 'Twelve days for accountants of our own.'); effect(s, 'money', -OWN, () => `They cost ${$(OWN)}.`); after(s, 'papers.report:own', () => [owner(s, 'Good. The last bank I hired asked me what that was.', 'phone')]); }
    if (how === 'old') { s.doubt += 0.008; effect(s, 'trust', -3, () => 'Corinne asked whether you had read the date on it.'); after(s, 'papers.report:old', () => [line('dana', 'It describes a company that made four scents and had one customer in Ohio. The first thing a buyer reads is the date.')]); }
    if (how === 'none') after(s, 'papers.report:none', () => [line('dana', 'Then I book three meeting rooms for the summer, and a lot of coffee.')]);
  },
  did: (_, m) => `You ${CHECKS[m.picks![0]][0]}.`,
  instead: (_, m) => CHECKS[m.picks![0]][1],
  because: ({ move, money, days }) => {
    const how = move.picks![0];
    if (how === 'own') return money > 0.05 ? `It cost ${$(OWN)} and saved less than that this time.` : 'One set of accountants wrote it all down once. The buyers’ people checked their work and did not start again, and the last buyer needed twelve days less alone with the company.';
    return money > 0.05 ? `${how === 'old' ? 'Nobody trusts a report that is four years old, and it made them wonder why there was no new one.' : 'Every buyer started from an empty page.'} Accountants of our own would have cost ${$(OWN)} and brought the closing ${days < 0 ? `${many(-days, 'day')} closer` : 'no later'}. All in all that was worth about ${$(money)}.` : 'It cost nothing, and this time it did no harm.';
  },
  lost: ({ move }, other) => `${{ own: `One set of accountants wrote it all down once, for ${$(OWN)}.`, old: 'Nobody trusts a report that is four years old, and it made them wonder why there was no new one.', none: 'Every buyer started from an empty page.' }[move.picks![0]] ?? ''} ${other}`.trim(),
};

export const candles: Spec = {
  id: 'candles', title: 'Twenty percent a year', level: 3, minutes: 40, seed: 23,
  hook: 'The seller is a fund. It has sold nineteen companies, it knows every trick that you know, it pays you less, and it counts what every month costs.',
  teaches: ['ma.process', 'lbo.returns', 'acct.qoe', 'val.precedents', 'acct.wc'],
  company: () => makeCompany(23, { listed: false, size: 'small' }),
  client: { name: 'Corinne Haldane', short: 'Corinne', role: 'Partner, Larch Street Capital', wants: 'She wants speed, and a buyer that can finish. Her fund is meant to make 20% a year, so a month has a price. She would like to give the money back to them on the day it arrives, all of it.', who: 'the fund', he: 'she', him: 'her', his: 'her' },
  trust: 52, leakCost: 0.04, fee: 0.78, hurdle: 0.2,
  extras: (found) => [
    ...found.map((x) => ({ ...x, ...({
      fee: { what: 'What the fund charges the company for advice', proof: 'The contract between the company and the fund. It ends on the day of a sale.' },
      lawyers: { what: 'Advisers for the taxes and the insurance', proof: 'Two bills. Both came last year as well.', verdict: 'The next owner will have a tax return and insurance too.' },
    } as Record<string, Partial<typeof x>>)[x.id] })),
    { id: 'line', what: 'A packing line that starts in the autumn', amount: 0.8, accepted: 0, proof: 'A quote from the maker of the line, and a sheet with what it will save. The line has not been ordered.', verdict: 'It has not been bought, it has not saved anything, and the next owner would be paying for it.' },
    { id: 'price', what: 'A full year of the October price rise', amount: 0.6, accepted: 0, proof: 'The new price list from October. Next to it are the orders of the two largest stores for November and December. They are lower than a year ago.', verdict: 'Prices went up, and the largest stores ordered less. Nobody can say yet what a full year of that comes to.' },
  ],
  snag: {
    name: 'the skipped spring scents', yearly: 0.4, once: 0, shows: 'meetings',
    told: 'The company brought out no new scents in the spring of 2026 and saved $0.4m. It has spent that money in every other year, and the next owner will have to spend it again.',
    found: 'The accountants laid four years of costs for new scents next to each other. The last one was short.',
  },
  challenge: {
    name: 'the wax', cut: 0.5, fair: 0,
    claim: 'Wax was cheap in 2026, and it has gone up again since. At today’s price it costs $0.5m a year more.',
    file: 'The contract for the wax. The price is fixed until the end of next year.',
  },
  repair: { what: 'Two pumps on the pouring line have to be replaced this year, for $0.8m.', amount: 0.8 },
  season: [0.86, 0.8, 0.78, 0.8, 0.86, 0.94, 1.02, 1.08, 1.14, 1.2, 1.25, 1.27], onTheDay: 1.24,
  luck: { leak: 0.58, close: 0.84, goal: 0.5, shares: -0.05, drops: 'b3', claim: 1.9 },
  claim: 'A chain of stores had sent back a dozen trucks of candles in December, and the sale was still in the books.',
  suits: (found) => found.map((x) => ({ ...x, ...({
    b1: { needs: 60, asks: 75, finish: 'Our lawyers finish the papers for the regulator', certain: 0.78, keeps: false, promise: 'It would need about four months from the letter to the closing, and closer to a year if the regulator asks for more papers.', risk: 'Together the two would sell a large part of all scented candles in the country. A regulator will want to read about that, and regulators read slowly.', notes: [{ label: 'Why it would buy', value: 'It makes the same candles, and one plant would do for both.' }, { label: 'What could stop it', value: 'A regulator. The two of them stand next to each other on every shelf.' }] },
    b2: { needs: 38, asks: 45, certain: 0.94, keeps: true, promise: 'It can sign in six weeks, and it asked for the calendar before it asked for the price.', notes: [{ label: 'Why it would buy', value: 'People buy patio chairs in spring and candles in autumn.' }, { label: 'What could stop it', value: 'Very little. It has bought three companies in two years.' }] },
    b3: { letter: 'range', certain: 0.93, keeps: true, promise: 'It can sign in six weeks.' },
    b4: { letter: 'shares only', needs: 35, asks: 45, certain: 0.88, keeps: true, promise: 'It does this for a living, and it is quick.', risk: 'It has to borrow about half of the price. Its lender has written a letter, and that is more than most have.' },
    b5: { needs: 60, asks: 75, certain: 0.97, keeps: false, promise: 'It would keep the managers for twenty years. It would also like to think about it over the summer.' },
    b6: { form: { kind: 'later', part: 0.15, odds: 0.5, years: 2, goal: 'candles sell for more than $70m in the second year' }, certain: 0.84, keeps: false, promise: 'It would pay the last part in two years. By then the fund wants to be closed.' },
  } as Record<string, Partial<typeof x>>)[x.id] })),
  more: [{ before: 'papers.teaser', step: report }],
  words: {
    'call.owner': (s) => [
      line('hollis', 'Corinne Haldane, at Larch Street Capital. She has done this nineteen times. Do not explain anything to her.', 'room'),
      owner(s, 'Three points. We bought it in 2022, we want to be out this year, and I have four banks on the list. What do you charge?', 'phone'),
      line('renata', 'Less than usual. You knew that before you called.', 'phone'),
      owner(s, 'I did. Craig runs the company, and he is on the line. Craig, say something about candles.', 'phone'),
      craig(s, 'We sell the smell of rain to people who live in Phoenix. It is our best one. And we skipped the new scents last spring, which was not my idea, but it does look good in the numbers.', 'phone'),
      owner(s, 'Thank you, Craig.', 'phone'),
      line('renata', 'Send us the statements and your list. I am sure that there is a list.', 'phone'),
    ],
    'call.books': (s) => [
      owner(s, 'Attached. The model has fourteen tabs. The list is on tab four, and the lines are in the order in which people usually complain about them.', 'email', 'Westmere, all of it'),
      line('theo', 'This is the best file anybody has ever sent us.'),
      line('dana', 'That is what worries me. Start from the bottom.'),
    ],
    'call.addbacks': (s) => [
      owner(s, 'You will want to take out the packing line. The last three banks did not.', 'phone'),
      line('dana', 'The last three banks wanted the job. We have it.'),
      line('renata', `She knows which of these stand. She wants to see if we do. ${s.base.multiple} times, each dollar.`),
    ],
    'pitch.number': (s) => [
      owner(s, 'I have my own number. I would like to hear yours first.', 'phone'),
      line('renata', 'She is not going to be flattered by a high one. She will ask you for the arithmetic.'),
    ],
    'pitch.number:fair': (s) => [owner(s, 'That is close to mine. Carry on.', 'phone')],
    'pitch.number:high': (s) => [owner(s, 'I have heard that number from three other banks. Now I have to find out which of you believes it.', 'phone')],
    'pitch.number:low': (s) => [owner(s, 'Then you do not want the job very much.', 'phone')],
    'papers.snag': (s) => [
      line('theo', 'The spring scents. They skipped them, and it saved $0.4m. Every other year has that cost in it.'),
      craig(s, 'I had four scents ready. One of them was “library”.', 'phone'),
      owner(s, 'I know what it does to the number. I also know what a buyer does when it finds it. What do you advise?', 'phone'),
    ],
    'papers.snag:early': (s) => [owner(s, 'Correct. I would have done it in the footnote, but correct.', 'phone')],
    'papers.snag:never': (s) => [owner(s, 'I did not hear that. If anybody asks, I did not hear it from you.', 'phone')],
    'buyers.list': (s) => [
      owner(s, 'Copper Crossing will pay the most, and it will take the longest. I have a view on that. I would like yours.', 'phone'),
      line('hollis', 'I waited fourteen months for a regulator once. I learned to play the banjo.'),
      line('renata', 'Who gets a call?'),
    ],
    'bids.invite': (s) => [
      craig(s, 'They can smell anything they like. We have had people cry at “first snow”.', 'phone'),
      line('dana', 'Every visit takes days, and here a day has a price. Who comes?'),
    ],
    'final.pick': (s) => [
      owner(s, onTable(s).length === 1 ? 'There is one, so I will not ask you which. Can I write it into my calendar?' : 'I do not need the highest one. I need the one that I can write into my calendar.', 'room'),
      line('dana', 'It is in the table. Price, odds, and days.'),
    ],
    'final.pick:b1': (s) => [owner(s, 'Copper Crossing. Then I will tell my investors “by winter”, and I will not say which one.', 'phone')],
    'final.pick:b2': (s) => [owner(s, 'The patio people. They asked for the calendar first. I like people who ask for the calendar.', 'phone')],
    'final.pick:b4': (s) => [owner(s, 'Another fund. We will be very polite to each other, and nobody will believe a word.', 'phone')],
    'close.guard': (s) => [
      owner(s, 'I give the money back to my investors on the day it lands. If a tenth of it sits somewhere for a year and a half, I have to explain that to every one of them.', 'phone'),
      line('theo', 'So the promises in the contract, which lawyers call representations and warranties, need somebody behind them. Either 10% of the price waits with a third party, or somebody pays an insurer. In most sales the buyer pays. This one wants the 10%, so the fund would have to.'),
    ],
    'close.retrade': (s) => {
      const { ask, found } = demand(s), x = s.chosen!;
      return [
        them(x, found ? `Four years of new scents, and one of them is missing. We need ${$(ask)} off.` : `Our board has looked at the price of wax again. We can sign on Thursday, at ${$(ask)} less.`, 'phone'),
        owner(s, 'I have made this call myself. More than once. I would have asked for a little less, because then people say yes.', 'phone'),
        line('renata', 'So what does somebody who has made this call think we should do?', 'phone'),
        owner(s, 'I will tell you after you have told me.', 'phone'),
      ];
    },
    'close.wire': (s) => [
      line('theo', s.chosen?.id === 'b1' ? 'We showed the sale to the antitrust agencies on the day the letter of intent was signed. They read slowly, as everybody had said, and now they have let it go. Nobody closes a sale like this one before that.' : 'A sale of this size usually has to be shown to the antitrust agencies before it can close. We filed when the letter of intent was signed, and their thirty days are over.'),
      line('dana', 'Closing morning. Everybody gets paid out of one number, in order, and the owner gets what is left. If my page and the bank’s page differ by a dollar, nobody gets anything.'),
      line('renata', 'So check it. Then check it again.'),
    ],
    'close.wire:after': (s) => [
      owner(s, 'Received. I have sent it on already. It was here for nine minutes.', 'phone'),
      craig(s, 'I am still here, by the way. The new people like “library”.', 'phone'),
      line('hollis', 'She will call again.'),
      line('dana', 'She has already sent me tab one of the next one.'),
    ],
    leak: (s) => [craig(s, 'A buyer at one of the stores asked if she should order for Christmas. She has never asked me that before.', 'phone'), line('renata', 'You call every store today, Craig. The candles come, the prices stay, and here is your own number.')],
  },
};
