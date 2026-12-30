/** A seller's adjusted EBITDA, taken apart one add-back at a time, with the price moving as each one goes. */
import { same } from '~/core/num';
import { totalIs } from '~/finance/statements';
import { $, ask, companyName, dial, fact, facts, field, keep, out, play, scene, solution, step, text, trap, x, type Lesson, type Rng } from './_kit';

const MULTIPLE = 8, REPORTED = totalIs({ revenue: 90, cogs: 60, sga: 20 }).ebitda;
/** What the seller adds back, and the part of it a buyer can accept. */
const CLAIMS = { owner: { asks: 2, fair: 1.5 }, flood: { asks: 1, fair: 0.6 }, layoffs: { asks: 1.2, fair: 0 }, savings: { asks: 1.8, fair: 0 } };
type Claim = keyof typeof CLAIMS;
const NAMES = Object.keys(CLAIMS) as Claim[], LABEL: Record<Claim, string> = { owner: 'Owner’s pay', flood: 'Flood', layoffs: 'Layoffs', savings: 'Savings to come' };
const ASKED = REPORTED + NAMES.reduce((n, k) => n + CLAIMS[k].asks, 0), FAIR = REPORTED + NAMES.reduce((n, k) => n + CLAIMS[k].fair, 0);

/** What to say about the first thing on the list that a buyer could not defend. */
function doubt(v: Record<string, number>): string {
  const over = (k: Claim) => v[k] > CLAIMS[k].fair + 1e-9, under = (k: Claim) => v[k] < CLAIMS[k].fair - 1e-9, worth = (k: Claim) => $(v[k] * MULTIPLE);
  if (over('savings')) return `The savings add ${worth('savings')} to the price. The computer system that is supposed to bring them starts next year.`;
  if (over('layoffs')) return `The layoffs add ${worth('layoffs')} to the price. There were layoffs last year, too, and the year before.`;
  if (over('owner')) return 'The owner takes home $2m. She is leaving, and whoever runs the company after her will cost $0.5m.';
  if (over('flood')) return 'The clean-up cost $1m. The insurer paid back $0.4m of it, and that is in EBITDA already.';
  if (under('owner') || under('flood')) return 'Now you have taken out something the seller can prove. A buyer who does that may lose the deal.';
  return 'Every dollar left on the list is one you can explain.';
}

/** Another seller: some costs that go, one that comes back every year, and one gain that will not. */
const another = (rng: Rng) => {
  const reported = rng.step(12, 30, 1), pay = rng.step(1.5, 3, 0.5), manager = rng.pick([0.4, 0.5, 0.6, 0.8]), storm = rng.pick([0.7, 0.9, 1.1, 1.3]), layoffs = rng.pick([1.6, 2.4, 3.2]), won = rng.pick([1.2, 1.4, 1.8, 2.2]), multiple = rng.pick([6, 7, 8]);
  return { reported, pay, manager, storm, layoffs, won, multiple, adjusted: Math.round((reported + pay - manager + storm - won) * 10) / 10 };
};

export const lesson: Lesson = {
  id: 'acct.qoe',
  title: `The seller says EBITDA is ${$(ASKED)}. What would you pay for?`,
  blurb: 'Go through the add-backs one at a time, and watch what each one does to the price.',
  minutes: 6,
  steps: [
    text(`Copperfield Supply sells pipes and valves, and it is for sale. Its income statement says [[EBITDA]] was ${$(REPORTED)}. The seller’s bankers say ${$(ASKED)}.\n\nThe ${$(ASKED - REPORTED)} in between is a list of [[add-back|add-backs]]: costs that the bankers say a new owner will not have. At ${x(MULTIPLE)} EBITDA, that list is ${$((ASKED - REPORTED) * MULTIPLE)} of the price. You work for the buyer, and the list is on your desk.`),
    play({
      title: 'Go down the list',
      text: 'The dials start where the seller has them. Turn each one to what you would accept. The line under the numbers tells you what your team has found out so far.',
      dials: [dial('owner', 'Owner’s pay', 'usdm', CLAIMS.owner.asks, [0, 2, 0.5], 1), dial('flood', 'Clean-up after a flood', 'usdm', CLAIMS.flood.asks, [0, 1, 0.2], 1), dial('layoffs', 'Layoffs', 'usdm', CLAIMS.layoffs.asks, [0, 1.2, 0.4], 1), dial('savings', 'Savings from a new system', 'usdm', CLAIMS.savings.asks, [0, 1.8, 0.6], 1)],
      work: (v) => {
        const adjusted = REPORTED + NAMES.reduce((n, k) => n + v[k], 0);
        return {
          out: [out('EBITDA you accept', adjusted), out(`Price at ${x(MULTIPLE)}`, adjusted * MULTIPLE, { strong: true })],
          say: doubt(v),
          chart: { kind: 'waterfall', unit: 'usdm', steps: [{ label: 'Reported', value: REPORTED, total: true }, ...NAMES.map((k) => ({ label: LABEL[k], value: v[k] })), { label: 'You accept', value: adjusted, total: true }] },
        };
      },
      goal: {
        text: 'Get to a number you could defend, line by line, to the seller’s bankers.',
        done: (v) => NAMES.every((k) => same(v[k], CLAIMS[k].fair, 1e-6)),
        hint: 'Take the dials one at a time, from the bottom up. Would the cost be there under a new owner, in a normal year?',
        after: `EBITDA is ${$(FAIR)}, and the price is ${$(FAIR * MULTIPLE)}. The seller’s list asked for ${$(ASKED * MULTIPLE)}. You kept the two things that were real and will not come back: the pay that leaves with the owner, and the part of the flood that nobody paid for.`,
      },
    }),
    scene(
      ['renata', 'Their banker says everybody accepts layoffs as one-time.'],
      ['dana', 'This company has had them three years in a row. That makes them part of what it costs to run.'],
      ['theo', 'And the savings could be real. If they come, the new owner will have done the work, so the new owner should not pay for them now.'],
    ),
    ask({
      kind: 'sort',
      prompt: 'Seven more lines, from other companies for sale. You are working out EBITDA. What do you do with each one?',
      bins: [{ id: 'add', label: 'Add it back' }, { id: 'leave', label: 'Leave it' }, { id: 'off', label: 'Take it off' }],
      cards: [
        { text: 'Lawyers’ fees for selling the company', bin: 'add', why: 'The new owner will not have to pay them again.' },
        { text: 'The owner’s son is paid $0.2m and never comes in', bin: 'add', why: 'That cost leaves with the family, and nobody has to be hired in his place.' },
        { text: 'A price rise planned for next spring', bin: 'leave', why: 'It has not happened, and customers may not accept it.' },
        { text: 'Bonuses that are paid every year', bin: 'leave', why: 'A cost that comes every year is a cost of running the company.' },
        { text: 'A $2m gain from winning a lawsuit', bin: 'off', why: 'It is in EBITDA this year, and it will not come again.' },
        { text: 'Rent on the owner’s own building, at half the usual price', bin: 'off', why: 'The buyer will pay the full rent, so a normal year costs more.' },
        { text: 'Advertising was stopped a year before the sale', bin: 'off', why: 'The company cannot go on without it. A normal year has that cost.' },
      ],
      solution: solution('Ask what a normal year costs under a new owner. Some answers make EBITDA smaller.', [
        step('Add back a cost that was real, is over, and will not be needed again.'),
        step('Leave out plans, and leave in anything that comes back every year.'),
        step('Take off income that was a one-time event, and costs the seller pushed out of the year. Sellers seldom put those on the list, so look for them.'),
      ]),
    }),
    ask((rng) => {
      const c = another(rng), own = c.pay - c.manager, price = c.adjusted * c.multiple;
      return {
        kind: 'number', seconds: 100,
        prompt: `A new one is on your desk. This is the year at ${companyName(rng, 'services')}. Work out the EBITDA you would accept, and the price.`,
        show: [facts([fact('Reported EBITDA', c.reported, 'usdm', 1), fact('What the owner pays himself', c.pay, 'usdm', 1), fact('What a hired manager would cost', c.manager, 'usdm', 1), fact('Repairs after a storm, not insured', c.storm, 'usdm', 1), fact('Layoffs, about the same every year', c.layoffs, 'usdm', 1), fact('Won in a lawsuit, counted in EBITDA', c.won, 'usdm', 1), fact('Multiple', c.multiple, 'x', 1)])],
        fields: [
          field('ebitda', 'EBITDA you would accept', c.adjusted, 'usdm', { decimals: 1, within: { abs: 0.051 }, traps: [
            trap(c.adjusted + c.layoffs, 'You added back the layoffs. They come every year, so they are a cost of running the company.'),
            trap(c.adjusted + c.manager, `You added back all of the owner’s pay. Somebody has to run the company, and that costs ${$(c.manager)}.`),
            trap(c.adjusted + c.won, 'You left the lawsuit money in. It will not come again, so it comes off.'),
            trap(c.adjusted + 2 * c.won, 'You added the lawsuit money. It is already in EBITDA, and it will not come again, so it comes off.'),
          ] }),
          field('price', 'Price', price, 'usdm', { decimals: 1, traps: [trap(c.reported * c.multiple, 'That is the price on reported EBITDA.')] }),
        ],
        hints: ['Go line by line. Would a new owner have this in a normal year?', `The owner costs ${$(c.pay)} and a manager would cost ${$(c.manager)}. Only the difference goes back.`],
        solution: solution(`EBITDA of ${$(c.adjusted)} and a price of ${$(price)}.`, [
          step('Add back the part of the owner’s pay that a hired manager would not cost.', `${c.pay} - ${c.manager} = ${Math.round(own * 10) / 10}`),
          step('Add back the storm, take off the lawsuit money, and leave the layoffs where they are.', `${c.reported} + ${Math.round(own * 10) / 10} + ${c.storm} - ${c.won} = ${c.adjusted}`),
          step('Then the multiple.', `${c.adjusted} * ${c.multiple} = ${Math.round(price * 10) / 10}`),
        ]),
      };
    }),
    ask({
      kind: 'recall', talk: 25, seconds: 50,
      prompt: 'The seller’s banker calls. “You took out the layoffs. Those were one-time costs.” What do you say?',
      points: [
        { id: 'fact', must: true, text: 'There were layoffs in each of the last three years.' },
        { id: 'so', must: true, text: 'So a normal year has that cost, and the buyer will most likely have it too.' },
        { id: 'price', text: `At ${x(MULTIPLE)}, adding back ${$(CLAIMS.layoffs.asks)} would put ${$(CLAIMS.layoffs.asks * MULTIPLE)} on the price.` },
        { id: 'open', text: 'If they can show what is different now, you will look at it again.' },
      ],
      solution: solution(`They have come up three years in a row, so I have to treat them as part of a normal year. If I add them back, my client pays ${$(CLAIMS.layoffs.asks * MULTIPLE)} for a cost it will probably have again next year. If you can show me why this year was the last one, I will look at it again.`, [step('Say what you found, what it means for the price, and what would change your mind.')]),
      follow: [{ ask: 'Does anyone check this for public companies?', answer: 'Yes. Under SEC rules, a public company may not call a cost non-recurring in its filings if something like it happened in the last two years or is likely to within the next two.' }],
    }),
    keep('Add back a cost only if it was real, it is over, and a new owner would not have it. Every dollar you let through is paid for at the full multiple.'),
  ],
};
