/** The same field counted twice in one day: 100 million barrels in the morning and 65 million after lunch, because a barrel that does not pay is not a reserve. Then why a proved barrel that nobody has drilled is worth less. */
import { categoryOf, haircut, valueGroup, type CategoryId, type Group } from '~/finance/energy/reserves';
import { presentValue } from '~/finance/tvm';
import { $, ask, dial, fact, facts, keep, MADE_UP, options, out, pct, play, ps, scene, solution, step, text, type Lesson } from './_kit';

const near = (x: number): string => $(x, 0);
/** What the company gets for a barrel: so much of the oil price after royalty, production tax and location. Then the cost of bringing it up. */
const KEEPS = 0.72, UNDRILLED = 25, WELLS = 430, MORNING = 70, LUNCH = 35;
/** The wells flowing today have costs that do not fade with them, so a low price ends them sooner. The others are here for one question: do they pay for their wells? */
const FIELD: Record<'pdp' | 'pud' | 'probable' | 'possible', Group> = {
  pdp: { category: 'pdp', first: 15.7, decline: 0.2, keeps: KEEPS, perBoe: 14, yearly: 30 },
  pud: { category: 'pud', first: 8.75, decline: 0.35, starts: 2, cost: WELLS, keeps: KEEPS, perBoe: 12, yearly: 0 },
  probable: { category: 'probable', first: 7.6, decline: 0.38, starts: 4, cost: 500, keeps: KEEPS, perBoe: 12, yearly: 0 },
  possible: { category: 'possible', first: 6, decline: 0.4, starts: 6, cost: 440, keeps: KEEPS, perBoe: 12, yearly: 0 },
};
function report(oil: number) {
  const pdp = valueGroup(FIELD.pdp, oil), pud = valueGroup(FIELD.pud, oil).volume;
  return { pdp: pdp.volume, years: pdp.years, pud, probable: valueGroup(FIELD.probable, oil).volume, possible: valueGroup(FIELD.possible, oil).volume, proved: pdp.volume + pud, /** What the undrilled wells would bring in, before what they cost. */ brings: UNDRILLED * (oil * KEEPS - FIELD.pud.perBoe) };
}
const before = report(MORNING), lunch = report(LUNCH), GONE = 40, then = report(GONE);

/** Two wells with the same oil. One flows today, and the other has to be paid for first. */
const FLOWS = 12, COST = 9, WAIT = 3;
const undrilled = (years: number, cost: number) => { const first = Math.max(0, FLOWS - cost); return { first, today: presentValue(first, 0.1, years) }; };
const START = undrilled(WAIT, COST), OVER = 10.5;
const counts = (id: CategoryId): string => pct(categoryOf(id).keep);

export const lesson: Lesson = {
  id: 'energy.reserves',
  title: `Same wells, same day. Why are ${Math.round(before.proved - lunch.proved)} million barrels gone?`,
  blurb: 'What makes a barrel count, five kinds of them, and what a buyer pays for each.',
  minutes: 7,
  steps: [
    text(`At nine in the morning, an engineer adds up the [[proved reserves]] of a producer in the Bakken. She gets ${Math.round(before.proved)} million barrels. After lunch she does it again and gets ${Math.round(lunch.proved)} million.\n\nNobody drilled, sold or broke anything in between. She changed one number.\n\n> note: ${MADE_UP}`),
    ask({
      kind: 'choice', seconds: 35,
      prompt: 'Which number did she change?',
      options: options('The oil price', 'A barrel counts as a reserve only if it earns back what it costs to get. At a lower price, fewer of them do.', [
        ['How much oil is in the rock', 'The rock is the same as this morning. Most of the oil in it never comes up. Reserves are the part that is worth getting.'],
        ['The discount rate', 'A higher rate makes the barrels worth less. There are just as many of them.'],
        ['What the company owes', 'Debt decides who gets paid first. It does not change which barrels count.'],
      ]),
      solution: solution(`The oil price. She went from ${ps(MORNING)} to ${ps(LUNCH)}.`, [
        step(`${UNDRILLED} million of the missing barrels are in places where nobody has drilled yet. At ${ps(LUNCH)}, drilling there costs more than it brings in.`),
        step(`The other ${Math.round(before.pdp - lunch.pdp)} million are the last years of the wells that flow today. They stop paying after ${lunch.years} years, where it was ${before.years}.`),
      ]),
    }),
    play({
      title: 'Turn the oil price down',
      text: 'These are all the barrels in the field, in millions. Costs stay as they are. Watch which barrels leave the report, and in which order.',
      dials: [dial('oil', 'Oil price', 'ps', MORNING, [30, 90, 5], 0)],
      work: ({ oil }) => {
        const r = report(oil), n = { unit: 'num', decimals: 0 } as const;
        return {
          out: [out('PDP, flowing today', r.pdp, n), out('PUD, not drilled yet', r.pud, n), out('Proved, both together', r.proved, { ...n, strong: true }), out('Probable', r.probable, n), out('Possible', r.possible, n)],
          say: r.possible ? `At ${ps(oil)}, all of these barrels bring in more than they cost.`
            : r.probable ? 'The possible barrels would cost more than they bring in, so nobody counts them.'
              : r.pud ? 'The probable and the possible barrels would cost more than they bring in, so nobody counts them.'
                : `The undrilled wells would bring in ${$(r.brings)} and cost ${$(WELLS)}. All ${UNDRILLED} million of their barrels leave the report.`,
        };
      },
      goal: {
        text: 'Find the highest price at which the undrilled wells leave the report.',
        done: ({ oil }) => oil === GONE,
        hint: 'The flowing wells lose a few barrels at a time. The undrilled ones go all at once.',
        after: `At ${ps(GONE)} they would bring in ${$(then.brings)} after royalties, taxes and running costs. The wells cost ${$(WELLS)}, so nobody would drill them. The flowing wells lost only their last ${before.years - then.years} years. The rock is the same as this morning, and if oil comes back, so do the barrels.`,
      },
    }),
    scene(
      ['theo', 'So a reserve has to pay. Then there is how sure you are. Proved means about a 90% chance of getting at least that much. Add the probable barrels and it is about 50%. Add the possible ones and it is about 10%.'],
      ['dana', 'And proved comes in three kinds, by how much work is left. [[PDP]] flows today. [[PDNP]] is drilled and needs a small job first. [[PUD]] still has to be drilled.'],
      ['renata', 'The seller says that a PUD is proved, so it is as good as a flowing well. Is it?'],
    ),
    play({
      title: 'Two wells with the same oil',
      text: `Each of these wells brings in cash worth ${$(FLOWS)} on the day it starts to flow. For the PDP, that day is today. The PUD has to be drilled first. That costs ${$(COST)}, and its turn comes in ${WAIT} years.`,
      dials: [dial('years', 'Years until it is drilled', 'int', WAIT, [0, 10, 1]), dial('cost', 'What the well costs', 'usdm', COST, [7, 13, 0.5], 1)],
      work: ({ years, cost }) => {
        const p = undrilled(years, cost);
        return {
          out: [out('The PDP, today', FLOWS), out('The PUD, on its first day', p.first), out('The PUD, today', p.today, { strong: true })],
          say: p.first > 0 ? `The PUD is worth ${pct(p.today / FLOWS, 0)} of the PDP, and both have the same oil.` : cost > FLOWS ? `Drilling it would cost ${$(cost - FLOWS)} more than it brings in, so nobody does, and the PUD is worth nothing.` : 'Drilling it would cost exactly what it brings in, so the PUD is worth nothing.',
        };
      },
      goal: {
        text: `Leave the wait at ${WAIT} years. Take half of the PUD’s value away by changing only what the well costs.`,
        done: ({ years, cost }) => years === WAIT && undrilled(years, cost).today <= START.today / 2 + 1e-9,
        hint: `On its first day it is worth ${$(START.first)}. What would the well have to cost to leave half of that?`,
        after: `${$(OVER)} is enough. The well costs ${pct(OVER / COST - 1, 0)} more, and half of the value is gone. A longer wait or a lower oil price takes value away too. Proved is a promise about the oil. The money, the time and the price are still open, and that is why a buyer pays less.`,
      },
    }),
    ask({
      kind: 'order', seconds: 55,
      prompt: 'Five kinds of barrel in one field. For which would a buyer pay the most, and for which the least?',
      first: 'Pays the most', last: 'Pays the least',
      items: ['A well that has flowed for two years', 'A finished well that waits for a small repair', 'A spot beside good wells, in next year’s plan', 'A spot further out, where the tests look good', 'The far edge, where nobody has tested'],
      hints: ['Ask how much still has to go right before the oil is sold.'],
      solution: solution('What flows today comes first. Every step that still has to go right makes a barrel cheaper.', [
        step('**PDP.** The money is spent and the cash comes in, so it counts for close to its full value.'),
        step(`**PDNP.** The well is there, and somebody still has to do the work. A buyer might count ${counts('pdnp')} of the value in the report.`),
        step(`**PUD.** The oil is reasonably certain. The well still has to be drilled, and its cost and its date can change. A buyer might count ${counts('pud')}.`),
        step(`**Probable.** Perhaps ${counts('probable')}.`),
        step('**Possible.** Next to nothing. These percentages are judgment. They go up when good land is scarce, and down when money is.'),
      ]),
    }),
    ask((rng) => {
      const pdp = rng.step(400, 900, 100), pud = rng.step(200, 600, 100), probable = rng.step(100, 300, 100), h = haircut([{ category: 'pdp', value: pdp }, { category: 'pud', value: pud }, { category: 'probable', value: probable }]), [, b, c] = h.rows.map((r) => r.counted);
      return {
        kind: 'recall', talk: 60, seconds: 90,
        prompt: 'Your turn, out loud. “This is from a reserve report. What is the difference between the three, and what would you pay?”',
        show: [facts([fact('PDP', pdp, 'usdm', 0), fact('PUD', pud, 'usdm', 0), fact('Probable', probable, 'usdm', 0)], 'Worth today at 10%, after the cost of new wells')],
        points: [
          { id: 'pdp', must: true, text: `PDP flows today, so count all of it: ${$(pdp)}.` },
          { id: 'pud', must: true, text: `PUD is proved too, and those wells still have to be drilled. At about ${counts('pud')} that is ${$(b)}.` },
          { id: 'probable', must: true, text: `Probable is less certain: with it the chance is about 50%, and for proved it is about 90%. At about ${counts('probable')} that is ${$(c)}.` },
          { id: 'sum', must: true, text: `About ${$(h.counted)}, where the report adds up to ${$(h.value)}.` },
          { id: 'price', text: 'Ask which oil price is in the report.' },
        ],
        solution: solution(`The first two are proved, so there’s about a 90% chance of getting at least that much oil. PDP is flowing today, and PUD still has to be drilled. Add the probable barrels, and the chance of getting that much is about 50%. The more that can still go wrong, the less I pay. I’d count PDP in full, ${$(pdp)}. PUD at about ${counts('pud')}, because those wells still have to be drilled, so ${$(b)}. Probable at about ${counts('probable')}, so ${$(c)}. That’s ${$(h.counted)}, where the report adds up to ${$(h.value)}. The percentages are judgment, so I’d show a range. And first I’d ask which oil price is behind it.`, [step('How sure, how much work is left, what I count of each, and the price behind it.')]),
        follow: [
          { ask: 'What is PV-10? Is it what the company is worth?', answer: 'It is the cash that the proved reserves should bring in, before income tax, discounted at 10% a year. In SEC filings the price is the average of the past twelve months. It is good for comparing companies. A company is worth something else, because PV-10 leaves out debt, head office and everything beyond proved.' },
          { ask: 'Why does an undrilled well need a plan to count as proved?', answer: 'So that companies do not count wells they will never pay for. The SEC asks for a plan to drill it within five years, with few exceptions. Without one, the spot stays out, however good the rock is. It can count again once there is a plan and the money for it.' },
          { ask: 'It has 400 million boe of proved reserves and makes 40 million a year. How long will that last?', answer: 'Ten years on paper, and that is called reserve life. It will not really stop then, because old wells fade slowly and new ones get drilled. I would ask how much of the 400 flows today. If it is half, the flowing wells hold five years.' },
        ],
      };
    }),
    keep('Reserves are only the barrels that pay, so they shrink when oil falls, although nobody has touched a well. Pay the most for what flows today, and less for each thing that still has to go right.'),
  ],
};
