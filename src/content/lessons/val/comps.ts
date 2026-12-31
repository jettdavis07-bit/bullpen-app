/** Six companies on a page, one that does not belong, and what each choice does to the price of a family’s school buses. */
import { applyMultiple, statsOf } from '~/finance/multiples';
import { $, ask, companyName, dial, fact, facts, field, keep, options, out, play, same, scene, solution, step, sum, text, trap, until, x, type Lesson, type Rng } from './_kit';

/** The five that are paid under contracts, and the one that is not. */
const GROUP = [
  { name: 'School buses in the Midwest', short: 'School', growth: '3%', multiple: 7 },
  { name: 'School buses and tour buses', short: 'Tour', growth: '3%', multiple: 7.5 },
  { name: 'City buses, run for towns', short: 'City', growth: '4%', multiple: 8 },
  { name: 'Vans for hospital patients', short: 'Hospital', growth: '5%', multiple: 8.5 },
  { name: 'Shuttles for airports', short: 'Airport', growth: '6%', multiple: 9 },
];
const FIVE = statsOf(GROUP.map((p) => p.multiple)), APP = 20, SIX = statsOf([...GROUP.map((p) => p.multiple), APP]);
/** The family’s company. */
const OWN = { ebitda: 40, netDebt: 80 }, HOPE = 300;
const worth = (multiple: number, ebitda = OWN.ebitda) => applyMultiple('ebitda', ebitda, { low: multiple, high: multiple }, { claims: { debt: OWN.netDebt } }).mid;

/** Another private company and five peers, one of them far away from the rest. */
const another = (rng: Rng) => until(rng, (r) => {
  const middle = r.step(6.5, 10, 0.5), peers = r.shuffle([middle - r.pick([1, 1.5, 2]), middle - 0.5, middle, middle + r.pick([0.5, 1, 1.5]), middle + r.pick([8, 10, 12])]);
  return { peers, middle, ebitda: r.step(20, 60, 2), debt: r.step(40, 120, 10), cash: r.step(5, 25, 5) };
}, (d) => d.peers[2] !== d.middle);

export const lesson: Lesson = {
  id: 'val.comps',
  title: `The average says ${$(worth(SIX.mean).ev)}. Why would you say ${$(worth(FIVE.median).ev)}?`,
  blurb: 'Six companies on a page, and one of them does not belong there.',
  minutes: 9,
  steps: [
    text(`A family owns 1,200 school buses and the contracts to run them. They may sell, and they ask your bank what the company is worth. Its shares are not traded, so nobody can look up a price.\n\nTheo found six listed companies that carry people on the road. For each one he divided [[enterprise value]] by [[EBITDA]]. The average was ${x(SIX.mean)}. The family’s company makes ${$(OWN.ebitda)} of EBITDA, so he wrote ${$(worth(SIX.mean).ev)}.\n\nDana read the page and wrote ${$(worth(FIVE.median).ev)}. A page like this is called [[comparable companies]], or comps. She and Theo disagree about only one of the six.`),
    ask({
      kind: 'choice', seconds: 40,
      prompt: 'Here are Theo’s six. Dana leaves out the app. What is the best reason to do that?',
      show: [{ type: 'table', head: ['', 'Growth', 'EV / EBITDA'], rows: [...GROUP.map((p) => [p.name, p.growth, `${p.multiple.toFixed(1)}x`]), ['An app that finds you a ride', '20%', `${APP.toFixed(1)}x`]] }],
      options: options('It earns its money in another way, from other people.', 'Riders pay it one ride at a time and can leave tomorrow. A school district signs for years. The two grow, and go wrong, for different reasons.', [
        ['Its multiple is too far away from all of the others.', 'That tells you to look at it. If a school bus company traded at 20x, you would keep it on the page and find out why.'],
        ['It pulls the average up, and the family may expect too much.', 'That is what it does to your answer. Leave a company out because of what it is, or somebody will say you chose the answer first.'],
        ['It is a technology company, and those cost too much.', 'Investors pay for its growth, and they may be right. It still tells you nothing about school buses.'],
      ]),
      solution: solution('Leave it out because of what it does, and say so on the page.', [
        step('The other five run vehicles under contracts, for schools, towns, hospitals and airports. The app takes a cut of rides in cars it does not own.'),
        step('Without it, the average is lower.', '(7 + 7.5 + 8 + 8.5 + 9) / 5 = 8'),
        step('That is Dana’s number.', `8 * ${$(OWN.ebitda)} = ${$(worth(FIVE.median).ev)}`),
      ]),
    }),
    play({
      title: 'What one company can do',
      text: 'Put the app back for a moment. The average counts every company. The **median** is the one in the middle when you put them in order. With six there are two in the middle, so you take the point halfway between them.',
      dials: [dial('app', 'What the app trades at', 'x', APP, [6, 30, 0.5], 1)],
      work: (v) => {
        const s = statsOf([...GROUP.map((p) => p.multiple), v.app]), gap = s.mean - s.median;
        return {
          out: [out('Average of the six', s.mean, { unit: 'x', decimals: 2 }), out('Median of the six', s.median, { unit: 'x', decimals: 2, strong: true }), out('Value at the average', worth(s.mean).ev, { decimals: 0 }), out('Value at the median', worth(s.median).ev, { decimals: 0 })],
          say: same(gap, 0) ? 'The two are the same.' : Math.abs(gap) < 0.2 ? 'The two are close, because the app is priced much like the others.' : s.mean > FIVE.high ? 'The average is higher than what any of the other five trades at.' : 'The app pulls the average up. The median stays where it was.',
          chart: { kind: 'bar', labels: [...GROUP.map((p) => p.short), 'App'], values: [...GROUP.map((p) => p.multiple), v.app], unit: 'x', highlight: GROUP.length },
        };
      },
      goal: {
        text: 'Find a multiple for the app at which the average and the median agree.',
        done: (v) => { const s = statsOf([...GROUP.map((p) => p.multiple), v.app]); return same(s.mean, s.median); },
        hint: 'They disagree because one company is far away from the others. Bring it closer.',
        after: `They agree when the app is priced like the other five, so an average is fine for a group that is alike. When one company is far away, use the median. With the app at ${x(APP)} it gives ${$(worth(SIX.median).ev)}, and without the app ${$(worth(FIVE.median).ev)}. The average gives ${$(worth(SIX.mean).ev)} and ${$(worth(FIVE.mean).ev)}.`,
      },
    }),
    scene(
      ['renata', 'So we take the app off the page, and nobody asks.'],
      ['dana', 'It stays on the page, at the bottom, with a line that says why it does not count. If the family finds it first, they will wonder what else we left out.'],
      ['theo', 'And how do I find the ones that do count?'],
      ['dana', 'Ask what a company does and who pays it. After that, look at size, growth and margin. Five that you can explain are better than fifteen that you cannot.'],
    ),
    ask({
      kind: 'sort',
      prompt: 'Theo searches again and comes back with six more names. What do you do with each one?',
      bins: [{ id: 'count', label: 'Count it' }, { id: 'fix', label: 'Fix, then count' }, { id: 'out', label: 'Leave it out' }],
      cards: [
        { text: 'School buses in New England', bin: 'count', why: 'It does the same work, and a school district signs for years there too.' },
        { text: 'Vans for riders in wheelchairs, paid by cities', bin: 'count', why: 'Drivers, vehicles and a contract with a city. It has good and bad years for the same reasons.' },
        { text: 'A factory that builds buses', bin: 'out', why: 'It sells each bus once. When districts are short of money they keep the old ones, and its orders fall.' },
        { text: 'A website for bus tickets', bin: 'out', why: 'It takes a cut of every ticket and runs no buses. That is the app again.' },
        { text: 'School buses, and last week somebody offered to buy it', bin: 'fix', why: 'Use the share price from before the offer. Today’s price has a buyer’s premium in it, and the other prices do not.' },
        { text: 'City buses, after a $20m lawsuit, the first in its history', bin: 'fix', why: 'The payment is in this year’s costs, so EBITDA is too low and the multiple too high. Add it back, because a normal year does not have it.' },
      ],
      solution: solution('Two count, two need a repair first, and two stay out.', [
        step('The ones that count do the same kind of work for the same kind of customer.'),
        step('The two you fix belong as well, once you use a price and a profit from a normal time.'),
        step('A company can have the word “bus” in its name and still make its money in another way.'),
      ]),
    }),
    play({
      title: 'The family wants $300m',
      text: `That is what they hope to have left after the debt is paid. The company owes ${$(OWN.netDebt)} more than it has in the bank, and that comes off first. You decide which multiple to argue for, and how much EBITDA you can prove.`,
      dials: [dial('multiple', 'Multiple', 'x', FIVE.median, [6, 12, 0.5], 1), dial('ebitda', 'EBITDA you can prove', 'usdm', OWN.ebitda, [36, 52, 1], 0)],
      work: (v) => {
        const w = worth(v.multiple, v.ebitda), more = v.ebitda - OWN.ebitda;
        return {
          out: [out('The whole business', w.ev, { decimals: 0 }), out('Net debt', OWN.netDebt, { decimals: 0, linked: true }), out('Left for the family', w.equity, { decimals: 0, strong: true })],
          say: v.multiple > FIVE.high ? `None of the five trades above ${x(FIVE.high)}. A buyer will ask why this company is worth more than all of them.`
            : v.multiple < FIVE.low ? `All five trade higher than ${x(v.multiple)}, so this is too low a place to start.`
            : more > 0 ? `${x(v.multiple)} is inside the range. You have to show ${$(more)} of EBITDA that is not in last year’s accounts.`
            : more < 0 ? `${x(v.multiple)} is inside the range, but last year’s accounts show ${$(-more)} more EBITDA than this.`
            : `${x(v.multiple)} is inside the range, and ${$(v.ebitda)} is what the accounts show.`,
        };
      },
      goal: {
        text: 'Get the family to $300m with a multiple that one of the five really has.',
        done: (v) => v.multiple <= FIVE.high && worth(v.multiple, v.ebitda).equity >= HOPE,
        hint: `The highest of the five is ${x(FIVE.high)}. If that is not enough, what else is there to move?`,
        after: `At ${x(FIVE.high)} it takes ${$((HOPE + OWN.netDebt) / FIVE.high)} of EBITDA, and at ${x(FIVE.median)} it takes ${$((HOPE + OWN.netDebt) / FIVE.median)}. Nobody at the table can choose what the market pays. The family can show what a normal year earns, and why they belong near the top of the range.`,
      },
    }),
    ask((rng) => {
      const d = another(rng), sorted = [...d.peers].sort((a, b) => a - b), average = sum(d.peers) / 5, ev = d.middle * d.ebitda, net = d.debt - d.cash, equity = ev - net;
      return {
        kind: 'number', seconds: 90,
        prompt: `Your turn. ${companyName(rng, 'services')} is private. These five listed companies all do the same work as it does. What do its owners get at the median?`,
        show: [
          { type: 'table', head: ['', 'EV / EBITDA'], rows: d.peers.map((m, i) => [`Company ${'ABCDE'[i]}`, `${m.toFixed(1)}x`]) },
          facts([fact('EBITDA', d.ebitda, 'usdm', 0), fact('Debt', d.debt, 'usdm', 0), fact('Cash', d.cash, 'usdm', 0)]),
        ],
        fields: [
          field('median', 'The median', d.middle, 'x', { decimals: 1, within: { abs: 0.051 }, traps: [trap(average, 'That is the average. One company far away pulls it up.'), trap(d.peers[2], 'That is the third one on the list. Put them in order first.')] }),
          field('ev', 'The whole business', ev, 'usdm', { decimals: 0, traps: [trap(average * d.ebitda, 'That is the value at the average.')] }),
          field('equity', 'Left for the owners', equity, 'usdm', { decimals: 0, traps: [trap(ev - d.debt, 'You took off the debt. The cash belongs to the owners, so it goes back on.'), trap(ev + net, 'The debt has to be paid out of the price, so it comes off.'), trap(ev, 'That is the whole business. The lenders are paid out of it first.')] }),
        ],
        hints: ['Write the five in order, from low to high, and take the third.', `Net debt is ${$(d.debt)} less ${$(d.cash)}.`],
        solution: solution(`The median is ${x(d.middle)}, the business is worth ${$(ev)}, and the owners get ${$(equity)}.`, [
          step(`In order they are ${sorted.map((m) => x(m)).join(', ')}. The third is the median.`),
          step('Put it on the company’s own EBITDA.', `${d.middle} * ${d.ebitda} = ${ev}`),
          step('Take off the debt and add back the cash.', `${ev} - ${d.debt} + ${d.cash} = ${equity}`),
          step('Before you use it, find out why one company is so far away from the others.'),
        ]),
      };
    }),
    ask({
      kind: 'recall', talk: 40, seconds: 75,
      prompt: 'Now say it. “Walk me through a comparable companies analysis.” Use the school buses as your example.',
      points: [
        { id: 'pick', must: true, text: 'Pick listed companies in the same business, with the same kind of customer and similar size and growth.' },
        { id: 'multiple', must: true, text: 'For each one, divide enterprise value by EBITDA.' },
        { id: 'apply', must: true, text: `Put the range on your own company: 7x to 9x on ${$(OWN.ebitda)} is ${$(worth(FIVE.low).ev)} to ${$(worth(FIVE.high).ev)}, with ${$(worth(FIVE.median).ev)} in the middle.` },
        { id: 'where', text: 'Say where in the range it belongs, and why.' },
        { id: 'debt', text: `Take off ${$(OWN.netDebt)} of net debt. That leaves ${$(worth(FIVE.low).equity)} to ${$(worth(FIVE.high).equity)} for the owners.` },
      ],
      solution: solution(`I find listed companies that do the same work for the same kind of customer, and I look at what investors pay for each dollar of EBITDA. For a school bus company that might be five others with contracts, at 7 to 9 times. On ${$(OWN.ebitda)} of EBITDA, that is ${$(worth(FIVE.low).ev)} to ${$(worth(FIVE.high).ev)}. Then I decide where in the range it belongs, from its growth and its margins. Last, I take off net debt of ${$(OWN.netDebt)}, and what is left is for the owners.`, [step('Say what you do, use one number, and finish with who gets the money.')]),
      follow: [
        { ask: 'Why the median and not the average?', answer: 'If the group is alike, they come out nearly the same. If one company is far away, it moves the average a lot and the median hardly at all.' },
        { ask: 'The company is private. Does that change your answer?', answer: 'Yes. Nobody can sell its shares in a day, and people pay less for something that is hard to sell. A buyer of the whole company gets control, and that pulls the other way. I would check both against what private companies like it were sold for.' },
        { ask: 'What can go wrong with this method?', answer: 'It tells you what the market pays today. If the whole group is priced too high, my answer is too high as well. So I would put a DCF and past deals next to it.' },
      ],
    }),
    keep('The companies you choose decide the answer, so choose them by what they do and who pays them. Quote the median, show the range, and be ready to explain every name.'),
  ],
};
