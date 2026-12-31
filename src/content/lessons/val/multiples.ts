/** Two chains of day care centers with the same EBITDA: what gets a multiple from 8x to 15x, and why growth alone does not. */
import { driveMultiple } from '~/finance/multiples';
import { $, ask, dial, fact, facts, field, keep, out, pct, play, range, roundTo, same, scale, scene, solution, step, text, trap, x, type Lesson, type Rng } from './_kit';

/** Both chains: EBITDA, the part of it that pays for wear, and tax. */
const EBITDA = 100, WEAR = 0.2, TAX = 0.25, PROFIT = EBITDA * (1 - WEAR) * (1 - TAX);
/** What investors want a year. */
const WANT = 0.075, SLOW = { growth: 0.02, returns: 0.075 }, FAST = { growth: 0.045, returns: 0.18 };
type Chain = { growth: number; returns: number };
const at = (c: Chain, rate = WANT) => driveMultiple({ ...c, rate, tax: TAX, da: WEAR });
const slow = at(SLOW).evEbitda, fast = at(FAST).evEbitda;
const PACES = range(11).map((i) => i * 0.005);

/** Cash left from each dollar of EBITDA, and the gap between what investors want and growth. Every pair gives a clean multiple, and another one when growth is a point lower. */
const CLEAN = [[0.6, 0.04], [0.6, 0.05], [0.5, 0.04], [0.4, 0.04], [0.45, 0.05], [0.42, 0.06], [0.56, 0.07], [0.48, 0.05], [0.3, 0.05]] as const;
const another = (rng: Rng) => {
  const [kept, gap] = rng.pick(CLEAN), ebitda = rng.pick([100, 200, 300]), growth = rng.pick([0.02, 0.03, 0.04].filter((g) => g + gap >= 0.07));
  return { ebitda, cash: roundTo(kept * ebitda, 6), growth, want: roundTo(growth + gap, 6), now: roundTo(kept / gap, 6), later: roundTo(kept / (gap + 0.01), 6) };
};

export const lesson: Lesson = {
  id: 'val.multiples',
  title: `They earn the same. Why is one worth ${x(fast)} and the other ${x(slow)}?`,
  blurb: 'Growth, what the growth costs, and risk. One of them can do nothing by itself.',
  minutes: 7,
  steps: [
    text(`There are two chains of day care centers. Each makes ${$(EBITDA)} of [[EBITDA]] a year. Investors value the first at ${$(slow * EBITDA)}, or ${x(slow)} its EBITDA. They value the second at ${$(fast * EBITDA)}, or ${x(fast)}.\n\nThe head of the first chain has a plan. “We will double our growth, from 2% a year to 4%. That should close most of the gap.”`),
    ask({
      kind: 'choice', fixed: true, seconds: 40,
      prompt: 'A new center costs him $1m to build, and it earns $75,000 a year after tax. Investors want 7.5% a year for their money. He builds twice as many. What happens to his 8x?',
      options: scale(['It falls.', 'It stays at 8x.', 'It goes to about 10x.', 'It doubles to 16x.'], 1, [
        'Every new center earns as much as investors ask for, so none of them takes any value away.',
        'A new center earns 7.5% on what it cost, and that is exactly what investors want. It is worth what was paid for it.',
        'This is what people expect from growth. But the centers have to be paid for, and here they cost as much as they are worth.',
        'Profit will grow twice as fast. The money for the new centers comes out of that same profit.',
      ]),
      solution: solution('It stays at 8x.', [
        step('See what a new center earns on what it cost.', '$75,000 / $1,000,000 = 7.5%'),
        step('Investors could put the $1m somewhere else, at the same risk, and get 7.5% there. So the center is worth the $1m it cost, and nobody is richer.'),
        step('He will have more profit later and less cash now. Here the two cancel out.'),
      ]),
    }),
    play({
      title: `Get him from ${x(slow)} to ${x(fast)}`,
      text: `After wear and tear and tax, ${$(PROFIT)} of the ${$(EBITDA)} is left. Some of that goes into new centers, and the rest goes to investors. You decide how fast the chain grows, and what a new center earns each year on what it cost.`,
      dials: [dial('growth', 'Growth a year', 'pct', SLOW.growth, [0, 0.05, 0.005], 1), dial('returns', 'A new center earns', 'pct', SLOW.returns, [0.06, 0.24, 0.015], 1)],
      work: (v) => {
        const d = at({ growth: v.growth, returns: v.returns }), edge = v.returns - WANT;
        return {
          out: [out('Put into new centers', PROFIT * d.reinvested), out('Left for investors', PROFIT * (1 - d.reinvested)), out('Value of the chain', EBITDA * d.evEbitda, { decimals: 0 }), out('EV / EBITDA', d.evEbitda, { unit: 'x', strong: true })],
          say: v.growth === 0 ? 'It builds nothing new, so it does not matter what a new center would earn.'
            : same(edge, 0) ? `A new center earns the ${pct(WANT)} that investors want. Growing faster or slower changes nothing.`
            : edge < 0 ? `A new center earns less than the ${pct(WANT)} investors want. The faster it grows, the less it is worth.`
            : `A new center earns more than the ${pct(WANT)} investors want. Now growth adds value.`,
          chart: { kind: 'line', title: 'EV / EBITDA at each growth rate', x: PACES.map((g) => pct(g)), xLabel: 'Growth a year', unit: 'x', series: [{ name: `New centers earn ${pct(v.returns)}`, values: PACES.map((growth) => roundTo(at({ growth, returns: v.returns }).evEbitda, 6)) }] }, // rounded, because a line that is flat but for 1e-15 has no axis
        };
      },
      goal: {
        text: `Get the chain to ${x(fast)}.`,
        done: (v) => at({ growth: v.growth, returns: v.returns }).evEbitda >= fast - 1e-9,
        hint: 'Move growth by itself first. Then ask what a new center has to earn before growing is worth it.',
        after: `Growth did nothing until a new center earned more than investors want. After that, every bit of growth counted. So when a company promises to grow faster, ask what the growth costs and what it brings in.`,
      },
    }),
    scene(
      ['renata', 'So why is the second chain at 15x? Do not tell me that it grows faster.'],
      ['theo', `It does grow faster, ${pct(FAST.growth)} against ${pct(SLOW.growth)}. But look at how. It rents empty shops, and the landlord pays for most of the building work. With the money for one center here, it opens more than two.`],
      ['renata', 'That is an answer.'],
      ['dana', `What a company earns on the money it puts in is called [[return on invested capital]]. Theirs is ${pct(FAST.returns)} on new centers. His is ${pct(SLOW.returns)}, and that is no more than the [[WACC|cost of capital]], which is what investors want.`],
    ),
    play({
      title: 'Then investors want more',
      text: 'Put the two chains next to each other, with nothing changed at either one. Interest rates go up, investors can earn more elsewhere, and so they want a higher return from both.',
      dials: [dial('want', 'What investors want', 'pct', WANT, [0.065, 0.1, 0.005], 1)],
      work: (v) => {
        const f = at(FAST, v.want).evEbitda, s = at(SLOW, v.want).evEbitda;
        return {
          out: [out('Fast chain', f, { unit: 'x' }), out('Fast chain, change', f / fast - 1, { unit: 'pct', strong: true }), out('Slow chain', s, { unit: 'x' }), out('Slow chain, change', s / slow - 1, { unit: 'pct' })],
          say: same(v.want, WANT) ? 'This is where the two chains started.' : v.want > WANT ? 'Both lose value, and the fast one loses more.' : 'Both gain value, and the fast one gains more.',
        };
      },
      goal: {
        text: 'Take a third off the value of the fast one.',
        done: (v) => at(FAST, v.want).evEbitda / fast - 1 <= -1 / 3 + 1e-9,
        hint: 'Move it up half a point at a time, and watch both chains.',
        after: 'At 9% the fast one has lost a third of its value, and the slow one about a fifth. Most of what a fast company will earn is years away, and that is the part a higher rate hurts most. A company that becomes riskier than its rival loses value in the same way.',
      },
    }),
    ask({
      kind: 'sort', seconds: 50,
      prompt: 'Six things you read about other day care chains. Which part of the multiple does each one speak to?',
      bins: [{ id: 'growth', label: 'Growth' }, { id: 'cost', label: 'Cost of growth' }, { id: 'risk', label: 'Risk' }],
      cards: [
        { text: 'A waiting list in every city', bin: 'growth', why: 'If it opens more centers, it can fill them.' },
        { text: 'It has not opened in the largest states yet', bin: 'growth', why: 'There is a lot of room left.' },
        { text: 'The landlord pays for the building work', bin: 'cost', why: 'Each new center takes less of its own money, so it earns more on it.' },
        { text: 'A new center takes three years to fill', bin: 'cost', why: 'The money is spent on the first day, and it earns little until the third year.' },
        { text: 'One employer pays for 40% of the places', bin: 'risk', why: 'If that employer leaves, a large part of the sales leaves with it.' },
        { text: 'Parents sign up for a full year at a time', bin: 'risk', why: 'Sales are steadier than if a child could leave any week. With less risk, investors ask for less.' },
      ],
      solution: solution('Growth, what it costs, and risk. Most gaps inside one industry come down to these.', [
        step('In an interview, say the word and then put something real behind it. “Lower risk, because parents sign up for a full year” is better than “lower risk”.'),
      ]),
    }),
    ask((rng) => {
      const d = another(rng), slower = roundTo(d.growth - 0.01, 6);
      return {
        kind: 'number', seconds: 80,
        prompt: `Now with numbers. For a company that grows at a steady rate, the value is next year’s cash divided by the gap between what investors want and growth. What multiple of next year’s EBITDA is this one worth? And if growth is one point lower, at ${pct(slower)}, with the same cash next year?`,
        show: [facts([fact('EBITDA next year', d.ebitda, 'usdm', 0), fact('Cash left for investors next year', d.cash, 'usdm', 0), fact('What investors want', d.want, 'pct', 0), fact('Growth', d.growth, 'pct', 0)])],
        fields: [
          field('now', `Multiple at ${pct(d.growth)} growth`, d.now, 'x', { decimals: 1, within: { abs: 0.051 }, traps: [trap(d.cash / d.want / d.ebitda, 'You divided by what investors want. Take growth off it first.'), trap(d.cash / (d.want + d.growth) / d.ebitda, 'Growth makes the company worth more, so it comes off the rate.')] }),
          field('later', `Multiple at ${pct(slower)} growth`, d.later, 'x', { decimals: 1, within: { abs: 0.051 }, traps: [trap(d.now - 1, 'One point of growth is worth more than one turn here. Divide again with the new growth rate.'), trap(d.now, 'Slower growth makes the gap wider, so the value has to fall.')] }),
        ],
        hints: [`The gap between ${pct(d.want)} and ${pct(d.growth)} is ${pct(d.want - d.growth)}.`, 'Cash divided by the gap is the value. Then divide by EBITDA.'],
        solution: solution(`It is worth ${x(d.now)}, and ${x(d.later)} with slower growth.`, [
          step('Value first, then the multiple.', `${d.cash} / (${pct(d.want)} - ${pct(d.growth)}) = ${roundTo(d.now * d.ebitda, 2)}`),
          step('Divide by EBITDA.', `${roundTo(d.now * d.ebitda, 2)} / ${d.ebitda} = ${d.now}`),
          step(`With ${pct(slower)} growth the gap is ${pct(d.want - slower)}, so the value is lower.`, `${d.cash} / ${pct(d.want - slower)} = ${roundTo(d.later * d.ebitda, 2)}`),
          step('Divide by EBITDA again.', `${roundTo(d.later * d.ebitda, 2)} / ${d.ebitda} = ${d.later}`),
          step(`One point of growth took off ${x(roundTo(d.now - d.later, 6))}. In life, slower growth also needs less new money, so the fall would be smaller.`),
        ]),
      };
    }),
    ask({
      kind: 'recall', talk: 40, seconds: 70,
      prompt: 'Say it out loud. “Two companies in the same industry. One trades at 15 times EBITDA and the other at 8. Why?”',
      points: [
        { id: 'growth', must: true, text: 'Growth. The one at 15 should grow faster.' },
        { id: 'risk', must: true, text: 'Risk. If its sales are steadier, investors accept a lower return.' },
        { id: 'cost', text: 'What the growth costs. New money earns more there, so more of its EBITDA is left as cash.' },
        { id: 'number', text: 'A number that shows how little it takes, such as the two chains.' },
        { id: 'same', text: 'First check that EBITDA means the same at both: no bad year, and the same things added back.' },
      ],
      solution: solution(`Mostly growth, what that growth costs, and risk. The one at 15 should grow faster. It should also earn more on the money it puts in, because growth that earns only what investors want adds nothing. And if its sales are steadier, they accept a lower return. It does not take much. A company that makes ${$(EBITDA)}, grows ${pct(SLOW.growth)} and earns ${pct(SLOW.returns)} on new money can be worth ${x(slow)}. Let it grow ${pct(FAST.growth)} and earn ${pct(FAST.returns)}, and it is worth ${x(fast)}. Before any of that, I would check that EBITDA means the same thing at both.`, [step('Name the reasons, give one number, and say what you would check first.')]),
      follow: [
        { ask: 'So is the one at 15 too expensive?', answer: 'The multiple alone cannot tell me. I would work out how much growth that price needs, and ask whether the company can do it.' },
        { ask: 'Can a chain grow 4.5% a year forever?', answer: 'No, not forever. The whole economy grows about 4% a year, with inflation in it. The example keeps the pace going for good so that the effect is easy to see. In real life growth slows down, and then the gap between the two is smaller.' },
        { ask: 'Could it be that the one at 8 has more debt?', answer: 'That could explain a lower P/E. EV/EBITDA counts lenders and shareholders together, so ordinary debt hardly moves it.' },
      ],
    }),
    keep('Growth raises a multiple only when new money earns more than investors want for it. To explain a gap between two companies, talk about growth, what it costs, and risk.'),
  ],
};
