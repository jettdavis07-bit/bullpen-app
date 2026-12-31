/** A factory that is only partly owned: when all of its EBITDA is in the numbers, when none of it is, and what that does to the bridge. Then the other items people argue about. */
import { bridge, type Claims } from '~/finance/bridge';
import { $, ask, dial, fact, facts, field, keep, n, options, out, pct, play, scene, solution, step, text, trap, until, whole, x, type Lesson } from './_kit';

const OWN = 60, FACTORY = 40, TIMES = 9, MOST = 0.75, SOME = 0.25;
/** The group at one share of the factory: everything trades at nine times, and there is no debt. */
function group(share: number, times = TIMES) {
  const counted = share > 0.5, market = (OWN + share * FACTORY) * times, ebitda = OWN + (counted ? FACTORY : 0);
  const claims: Claims = counted ? { nci: (1 - share) * FACTORY * times } : { investments: share * FACTORY * times };
  const move = counted ? (1 - share) * FACTORY * times : -share * FACTORY * times;
  return { counted, market, ebitda, move, ev: bridge({ equity: market, ...claims }).ev };
}
const now = group(MOST), later = group(SOME);

export const lesson: Lesson = {
  id: 'ev.other',
  title: `Every part is worth ${TIMES} times EBITDA. Why does the whole show ${n(now.market / now.ebitda, 1)}?`,
  blurb: 'What to add and what to take off when a company owns part of another one, and a few more items people argue about.',
  minutes: 7,
  steps: [
    text(`A company bakes crackers. Its own ovens make ${$(OWN)} of [[EBITDA]] a year. It also owns ${pct(MOST)} of a factory that makes ${$(FACTORY)}, and a local family owns the rest.\n\nBusinesses like these sell for ${TIMES} times EBITDA. The company has no debt and no spare cash. It reports ${$(now.ebitda)} of EBITDA, and its shares are worth ${$(now.market)}, which is ${x(now.market / now.ebitda)}.`),
    ask({
      kind: 'choice', seconds: 30,
      prompt: `Nobody got a discount. So where does ${x(now.market / now.ebitda)} come from?`,
      options: options('The EBITDA covers more of the factory than the shares do', `With control, the company counts all ${$(FACTORY)}. Its shareholders own ${pct(MOST)} of that.`, [
        ['Investors do not trust the family that owns the rest', `Every part of this group is priced at ${TIMES} times. Trust has nothing to do with it.`],
        ['The factory is a worse business than the ovens', `Both are worth ${TIMES} times what they earn.`],
        [`${$(FACTORY)} is too small to be worth ${TIMES} times`, `The factory alone is worth ${$(FACTORY * TIMES)}, which is ${TIMES} times.`],
      ]),
      solution: solution('The two halves of the multiple do not cover the same thing.', [
        step('The accounting rules make a company that controls another one count all of its EBITDA.', `${$(OWN)} + ${$(FACTORY)} = ${$(now.ebitda)}`),
        step('The share price covers only what its own shareholders have.', `${TIMES} * ${$(OWN)} + ${pct(MOST)} * ${TIMES} * ${$(FACTORY)} = ${$(now.market)}`),
      ]),
    }),
    play({
      title: 'Make the multiple fair again',
      text: `One dial is the part of the factory that the company owns, and the other is your correction to the value. Above half, a company normally has control and counts all of the factory’s EBITDA. At half or less it normally counts none. Start by getting this company back to ${x(TIMES)}.`,
      dials: [dial('share', 'Part of the factory it owns', 'pct', MOST, [0.25, 1, 0.25], 0), dial('fix', 'You add or take off', 'usdm', 0, [-180, 180, 30], 0)],
      work: ({ share, fix }) => {
        const g = group(share), value = g.market + fix, fair = Math.abs(value - g.ev) < 0.5;
        const outside = $((1 - share) * FACTORY * TIMES), stake = $(share * FACTORY * TIMES);
        return {
          out: [out('EBITDA it reports', g.ebitda, { decimals: 0 }), out('Value of its shares', g.market, { decimals: 0 }), out('Your enterprise value', value, { decimals: 0 }), out('EV / EBITDA', value / g.ebitda, { unit: 'x', strong: true })],
          say: fair
            ? share === 1 ? 'It owns the whole factory, so the shares and the EBITDA cover the same thing already.'
              : g.counted ? `Fair again. All of the factory is in the EBITDA, and now the family’s ${outside} is in the value.`
              : `Fair again. None of the factory is in the EBITDA, and now the ${stake} stake is out of the value.`
            : share === 1 ? 'It owns the whole factory, so there is nothing to correct.'
              : g.counted ? 'All of the factory is in the EBITDA, but the shares cover only the company’s part of it.'
              : 'None of the factory is in the EBITDA, but the shares include the company’s part of it.',
        };
      },
      goal: {
        text: `A rival has the same ovens and owns only ${pct(SOME)} of a factory like this one. Get its multiple to ${x(TIMES)}.`,
        done: ({ share, fix }) => share === SOME && fix === later.move,
        hint: `The rival reports none of the factory’s EBITDA, but its shares include ${pct(SOME)} of what the factory is worth.`,
        after: `At ${pct(MOST)} the fix is to add the family’s ${$(now.move)}, which is the [[noncontrolling interest]]. At ${pct(SOME)} it is to take off the rival’s own ${$(-later.move)}, which is an [[equity investment]]. Each time, the value ends up covering the same businesses as the EBITDA.`,
      },
    }),
    scene(
      ['renata', 'Do we add [[noncontrolling interest]] because we owe those people money?'],
      ['theo', 'No. It is the family’s part of the factory, and nobody has to pay it back. We add it because all of the factory’s EBITDA is already in the number we divide by.'],
      ['renata', 'And does the balance sheet tell you what it is worth?'],
      ['dana', 'It gives you an accounting figure, often an old one. Most people use it when it is small. When it is big, value the factory and take the family’s share of that.'],
    ),
    ask((rng) => {
      const v = until(rng, (r) => ({ share: r.pick([0.6, 0.7, 0.8, 0.9, 0.2, 0.3, 0.4]), sub: r.step(20, 80, 10), own: r.step(80, 240, 20), times: r.pick([6, 7, 8, 10, 11, 12]) }), (q) => whole((1 - q.share) * q.sub * q.times) && whole(q.share * q.sub * q.times));
      const counted = v.share > 0.5, market = (v.own + v.share * v.sub) * v.times, other = (1 - v.share) * v.sub * v.times, stake = v.share * v.sub * v.times, ebitda = v.own + (counted ? v.sub : 0);
      const ev = bridge({ equity: market, ...(counted ? { nci: other } : { investments: stake }) }).ev;
      return {
        kind: 'number', seconds: 70,
        prompt: `A company with no debt and no cash owns ${pct(v.share)} of a warehouse business. What is its enterprise value, and what multiple is that?`,
        show: [facts([fact('Market cap', market, 'usdm', 0), fact('EBITDA it reports', ebitda, 'usdm', 0), fact('Worth of all the warehouses', v.sub * v.times, 'usdm', 0)])],
        fields: [
          field('ev', 'Enterprise value', ev, 'usdm', { decimals: 0, traps: [
            trap(market, `That leaves the warehouses as they are. ${counted ? 'All of their EBITDA is reported, but only part of their value is in the market cap.' : 'Their value is in the market cap, but none of their EBITDA is reported.'}`),
            trap(counted ? market - other : market + stake, counted ? 'That takes off the part other people own. It is missing from the market cap, so it goes on.' : 'That adds the stake a second time. The market cap already has it.'),
            trap(counted ? market + v.sub * v.times : market - v.sub * v.times, counted ? `That adds the whole business. The market cap already has ${pct(v.share)} of it.` : `That takes off the whole business. Only ${pct(v.share)} of it is in the market cap.`),
            trap(counted ? market + stake : market - other, counted ? 'That adds the part it owns, which is in the market cap already.' : 'That takes off the part other people own. It was never in the market cap.'),
          ] }),
          field('multiple', 'EV / EBITDA', ev / ebitda, 'x', { decimals: 1, traps: [trap(market / ebitda, 'That is market cap over EBITDA. The two do not cover the same businesses.')] }),
        ],
        hints: [`Is ${pct(v.share)} enough for control? That decides whether the EBITDA has all of the warehouses in it or none.`, counted ? 'The part other people own is missing from the market cap.' : 'The market cap includes a business that adds nothing to EBITDA.'],
        solution: solution(`${$(ev)}, which is ${x(ev / ebitda)}.`, [
          counted ? step(`At ${pct(v.share)} the company has control, so all of the EBITDA is reported. Add what other people own.`, `${$(market)} + ${pct(1 - v.share)} * ${$(v.sub * v.times)} = ${$(ev)}`)
            : step(`At ${pct(v.share)} it has no control, so none of the EBITDA is reported. Take the stake off.`, `${$(market)} - ${pct(v.share)} * ${$(v.sub * v.times)} = ${$(ev)}`),
          step('Now the value and the EBITDA cover the same businesses.', `${$(ev)} / ${$(ebitda)} = ${x(ev / ebitda)}`),
        ]),
      };
    }),
    text('The other odd items take one question. **Has EBITDA already paid for it?** If it has, leave the item out. If it has not, and somebody will have to pay, it counts like debt.'),
    ask({
      kind: 'sort', seconds: 60,
      prompt: 'Getting to enterprise value for a US company. Which of these count like debt?',
      bins: [{ id: 'in', label: 'Counts like debt' }, { id: 'out', label: 'Stays out' }],
      cards: [
        { text: 'A gap in the pension plan', bin: 'in', why: 'EBITDA covers only the pensions earned this year. The old gap still has to be filled. What the company pays in can be deducted, so many people count the gap after tax.' },
        { text: 'Trucks on a finance lease', bin: 'in', why: 'This is close to buying the trucks with a loan. The cost sits below EBITDA, as depreciation and interest.' },
        { text: 'A lawsuit settled, not paid', bin: 'in', why: 'It is a fixed bill from the past. Bankers leave one-time costs out of EBITDA, so EBITDA has not paid for it.' },
        { text: 'Stores on an operating lease', bin: 'out', why: 'The rent is a cost inside EBITDA already. Under IFRS it is not, so there the lease goes in.' },
        { text: 'Bills from suppliers', bin: 'out', why: 'Those costs are in EBITDA already. Paying them is part of running the business every day, so they stay in working capital.' },
      ],
      solution: solution('The pension gap, the finance lease and the settlement count like debt.', [
        step('Each of those is owed, and EBITDA has not paid for it.'),
        step('Store rent is inside EBITDA under US rules. Adding the lease as well would charge for the stores twice.'),
        step('When a company is sold, the buyer calls items like these “debt-like” and wants them taken off the price.'),
      ]),
    }),
    ask((rng) => {
      const { share, sub } = until(rng, (r) => ({ share: r.pick([0.6, 0.7, 0.8, 0.9]), sub: r.step(150, 600, 50) }), (q) => whole((1 - q.share) * q.sub)), rest = pct(1 - share), stake = 0.3 * sub;
      return {
        kind: 'recall', talk: 40, seconds: 65,
        prompt: `Your turn, out loud. “A company owns ${pct(share)} of a subsidiary that is worth ${$(sub)}. Why do you add noncontrolling interest to get to enterprise value, and how much is it here?”`,
        points: [
          { id: 'all', must: true, text: 'The company controls the subsidiary, so all of its EBITDA is counted.' },
          { id: 'part', must: true, text: `The market cap covers only the ${pct(share)} that belongs to its own shareholders.` },
          { id: 'add', must: true, text: `Adds the other ${rest}, which is ${$((1 - share) * sub)}, so that the value and the EBITDA match.` },
          { id: 'reverse', text: 'Says a small stake works the other way: none of the EBITDA is counted, so the stake comes off.' },
        ],
        solution: solution(`I add it so that enterprise value covers the same businesses as EBITDA. With ${pct(share)}, the company has control, so it counts all of the subsidiary’s EBITDA. Its market cap covers only its own ${pct(share)}. So I add the ${rest} that other people own, which is ${$((1 - share) * sub)} here. Now both cover the whole subsidiary. If I left it out, the company would look cheaper than it is.`, [step('The part that belongs to other people.', `${rest} * ${$(sub)} = ${$((1 - share) * sub)}`)]),
        follow: [
          { ask: 'And if it owned only 30% of that business?', answer: `Then none of the EBITDA is counted, but the ${$(stake)} stake is in the share price. So I take ${$(stake)} off.` },
          { ask: 'Its pension plan is $80m short. What do you do?', answer: 'I treat it like debt and add it. The company can deduct what it pays in, so at a 25% tax rate that is $60m. Some people add the full $80m, so I say which one I used.' },
        ],
      };
    }),
    keep('Make the value cover the same businesses as the EBITDA. Add what other people own of a company you count in full, and take off what you own of a company you do not count.'),
  ],
};
