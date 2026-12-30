/** Climbing gyms that lost $90m overnight because one number in the file moved by one point, and an offer to hold against the table. */
import { sensitivity, valueDcf, withVar, type DcfInput } from '~/finance/dcf';
import { $, ask, dial, field, keep, n, near, options, out, pct, play, scene, solution, step, text, trap, until, whole, type Lesson } from './_kit';

const WACC = 0.09, GROWTH = 0.025, SALES = 0.05, MARGIN = 0.3;
const gyms = (o: Partial<{ wacc: number; growth: number; sales: number; margin: number }> = {}): DcfInput => ({
  forecast: { revenue: 220, years: 5, growth: [o.sales ?? SALES], ebitdaMargin: [o.margin ?? MARGIN], da: [0.05], capex: [0.06], workingCapital: [0.1], tax: 0.25 },
  rate: o.wacc ?? WACC, terminal: { growth: o.growth ?? GROWTH },
});
const worth = (o: Parameters<typeof gyms>[0] = {}): number => valueDcf(gyms(o)).ev;
const NIGHT = worth(), MORNING = worth({ wacc: WACC + 0.01 }), LOST = NIGHT - MORNING, LATER = valueDcf(gyms()).terminalShare!;
/** The value at the end of year five, and the cash of year six that it is made from. */
const END = valueDcf(gyms()).byGrowth!, SIX = END.value * (WACC - GROWTH);
const cash = (o: Parameters<typeof gyms>[0] = {}): number => valueDcf(gyms(o)).years[0].flow;
/** What one point the wrong way takes off. */
const lost = (o: Parameters<typeof gyms>[0]): string => near(NIGHT - worth(o));
const moved = (a: number, b: number): boolean => Math.abs(a - b) > 1e-9;
const OFFER = 560, WACCS = [0.08, 0.085, 0.09, 0.095, 0.1], GROWTHS = [0.015, 0.02, 0.025, 0.03, 0.035];
const TABLE = sensitivity(gyms(), 'rate', WACCS, 'terminalGrowth', GROWTHS, 'ev').values.map((row) => row.map((v) => Math.round(v!)));
const place = (all: number[], v: number): number => all.findIndex((a) => !moved(a, v));
/** The gain from growing ten points faster for five years, from half a point, and from a point less WACC. */
const gain = (i: DcfInput): string => pct(valueDcf(i).ev / NIGHT - 1, 0);

export const lesson: Lesson = {
  id: 'dcf.sens',
  title: `One number moved by one point, and ${near(LOST)} is gone. Which one?`,
  blurb: 'Which guesses a DCF depends on, and how to show a client what that means.',
  minutes: 7,
  steps: [
    text(`Last night you valued a chain of climbing gyms at ${near(NIGHT)}, and went home at eleven. This morning the same file says ${near(MORNING)}.\n\nSomebody has changed one number in it, by one point. Nobody remembers which one.`),
    play({
      title: 'Find it',
      text: 'The dials stand where they stood last night. A point is the step from 9% to 10%.',
      dials: [dial('wacc', 'WACC', 'pct', WACC, [0.08, 0.1, 0.005], 1), dial('growth', 'Growth after year five', 'pct', GROWTH, [0.015, 0.035, 0.005], 1), dial('sales', 'Sales growth, years 1 to 5', 'pct', SALES, [0.04, 0.06, 0.005], 1), dial('margin', 'EBITDA margin', 'pct', MARGIN, [0.29, 0.31, 0.005], 1)],
      work: (v) => {
        const d = valueDcf(gyms(v)), gap = Math.round(d.ev - NIGHT);
        return {
          out: [out('The five forecast years', d.forecastPresent, { decimals: 0 }), out('All the years after', d.terminalPresent, { decimals: 0 }), out('The gyms', d.ev, { decimals: 0, strong: true })],
          say: gap ? `That is ${$(Math.abs(gap))} ${gap < 0 ? 'less' : 'more'} than last night.` : 'That is what the file said last night.',
        };
      },
      goal: {
        text: `Get to ${near(MORNING)} by moving one dial by one point.`,
        done: (v) => Math.abs(worth(v) - MORNING) < 0.5 && [moved(v.wacc, WACC), moved(v.growth, GROWTH), moved(v.sales, SALES), moved(v.margin, MARGIN)].filter(Boolean).length === 1,
        hint: 'Try one dial at a time, and put it back before you try the next.',
        after: `Somebody typed 10% for the [[WACC]]. One point the wrong way on growth after year five takes off ${lost({ growth: GROWTH - 0.01 })}. On the margin it is ${lost({ margin: MARGIN - 0.01 })}, and on sales growth ${lost({ sales: SALES - 0.01 })}.`,
      },
    }),
    {
      type: 'walk', title: 'Why those two matter so much',
      lines: [
        { say: `${pct(LATER, 0)} of the value comes after year five. To get it, you divide the cash of year six by WACC less growth. That gap is ${n((WACC - GROWTH) * 100, 1)} points.`, math: `${n(SIX, 1)} / (9% - 2.5%) = ${n(END.value, 0)}` },
        { say: 'With WACC at 10%, the gap is a point wider. The same cash is worth a lot less.', math: `${n(SIX, 1)} / (10% - 2.5%) = ${n(SIX / (WACC + 0.01 - GROWTH), 0)}` },
        { say: 'A point less growth makes the gap just as wide. WACC still takes off more, because it is also the rate that brings everything back to today.' },
        { say: `A point less margin leaves the gap alone. It takes about ${pct(1 - cash({ margin: MARGIN - 0.01 }) / cash(), 0)} off the cash.` },
      ],
    },
    ask({
      kind: 'choice', seconds: 40,
      prompt: 'So an interviewer asks: “Would you rather have 10% more growth, or 1% less WACC?” What do you say first?',
      options: options('“What do you mean by 10% more growth?”', 'It could be ten more points a year, or a tenth more than now. The answer turns on it.', [
        ['“The lower WACC. It always wins.”', `It wins against small changes. Five years of growth at 15% and not 5% adds ${gain(withVar(gyms(), 'growth', 0.1))} to the gyms, and a point of WACC adds ${gain(gyms({ wacc: 0.08 }))}.`],
        ['“The growth. Ten is more than one.”', `If it means going from 5% to 5.5%, the gyms gain ${gain(withVar(gyms(), 'growth', 0.005))}. A point of WACC gives them ${gain(gyms({ wacc: 0.08 }))}.`],
        ['“Neither. A DCF is only a guess.”', 'It is a guess, and the question is about which part of the guess matters more.'],
      ]),
      solution: solution('Ask what the 10% means, and then answer both versions.', [
        step(`Ten more points a year, for five years: the gyms are worth ${gain(withVar(gyms(), 'growth', 0.1))} more. Take the growth. Growing that fast also needs more equipment, so in real life it would be a bit less.`),
        step(`A tenth more, so 5.5% and not 5%: ${gain(withVar(gyms(), 'growth', 0.005))} more. Take the WACC, which adds ${gain(gyms({ wacc: 0.08 }))}.`),
      ]),
    }),
    ask({
      kind: 'sort', seconds: 50,
      prompt: 'Now six other changes. What does each one do to the value of the business, before debt and cash?',
      bins: [{ id: 'up', label: 'Up' }, { id: 'down', label: 'Down' }, { id: 'same', label: 'No change' }],
      cards: [
        { text: 'It has to spend more on equipment every year', bin: 'down', why: 'More cash goes out, every year.' },
        { text: 'It keeps more stock in its shops', bin: 'down', why: 'Cash is now sitting on the shelves.' },
        { text: 'Customers pay ten days sooner', bin: 'up', why: 'Cash comes in earlier. That happens once, so the gain is small.' },
        { text: 'The tax rate falls', bin: 'up', why: 'More is left of every year’s profit. Interest saves less tax, so WACC goes up a touch, and the value still rises.' },
        { text: 'Equipment can be written off faster for tax', bin: 'up', why: 'The company pays tax later. The depreciation itself is not cash.' },
        { text: 'It sells new shares and keeps the cash', bin: 'same', why: 'The business is what it was. The cash belongs to the shareholders, so it shows up in the value of the equity.' },
      ],
      solution: solution('Two down, three up, and one that does not move.', [
        step('Ask first whether more cash comes in or goes out. New shares do neither to the business.'),
        step('Then ask whether it happens once or every year. That decides how much it is worth.'),
      ]),
    }),
    ask((rng) => {
      const c = until(rng, (r) => ({ rate: r.pick([0.08, 0.1, 0.12]), once: r.pick([27, 28, 33, 44, 54, 56, 66]), yearly: r.pick([4, 6, 8, 9, 12]) }), (d) => whole(d.once / (1 + d.rate), d.yearly / d.rate) && d.yearly / d.rate > (1.5 * d.once) / (1 + d.rate));
      const once = c.once / (1 + c.rate), every = c.yearly / c.rate;
      return {
        kind: 'number', seconds: 70,
        prompt: `A company can do two things. It can run with ${$(c.once)} less stock, which brings in that much cash next year. Or it can cut its costs by ${$(c.yearly)} a year after tax, from next year on and forever. The discount rate is ${pct(c.rate)}. What is each one worth today?`,
        fields: [
          field('once', 'Less stock', once, 'usdm', { traps: [trap(c.once / c.rate, 'You counted it every year. The stock can only be sold off once.'), trap(c.once, 'Nearly. The cash comes in a year from now, so discount it once.')] }),
          field('every', 'Lower costs', every, 'usdm', { traps: [trap(c.yearly / (1 + c.rate), 'That is one year of it. The saving comes back every year.'), trap(c.yearly * 5, 'That is five years added up. It goes on forever, so divide by the rate.')] }),
        ],
        hints: ['One of them happens once. The other one comes back every year.', 'Once: divide by one plus the rate. Every year, forever: divide by the rate.'],
        solution: solution(`${$(once)} for the stock, and ${$(every)} for the costs.`, [
          step('The stock can only be sold off once.', `${c.once} / (1 + ${pct(c.rate)}) = ${n(once)}`),
          step('The saving comes back every year.', `${c.yearly} / ${pct(c.rate)} = ${n(every)}`),
          step('The smaller number is worth far more, because it does not stop.'),
        ]),
      };
    }),
    play({
      title: `Somebody offers ${$(OFFER)}`,
      text: 'The file is fixed. Is that a fair offer? Look at the values around your two guesses.',
      dials: [dial('wacc', 'WACC', 'pct', WACC, [0.08, 0.1, 0.005], 1), dial('growth', 'Growth after year five', 'pct', GROWTH, [0.015, 0.035, 0.005], 1)],
      work: (v) => {
        const ev = worth(v), gap = Math.round(ev - OFFER);
        return {
          out: [out('The gyms', ev, { decimals: 0, strong: true })],
          say: gap > 0 ? `If this is right, the offer is ${$(gap)} too low.` : 'If this is right, the offer is fair.',
          chart: { kind: 'heat', title: 'The gyms, in millions of dollars', rows: WACCS, cols: GROWTHS, values: TABLE, unit: 'int', rowUnit: 'pct', colUnit: 'pct', rowLabel: 'WACC', colLabel: 'Growth after year five', at: [place(WACCS, v.wacc), place(GROWTHS, v.growth)] },
        };
      },
      goal: {
        text: 'How wrong would you have to be for the offer to be fair? Find a cell where it is.',
        done: (v) => worth(v) <= OFFER,
        hint: 'One wrong guess will not do it. Move both dials.',
        after: `It takes two mistakes at once: a whole point on one guess and at least half a point on the other. Stay within half a point of both, and every cell is above the offer, from ${near(worth({ wacc: 0.095, growth: 0.02 }))} to ${near(worth({ wacc: 0.085, growth: 0.03 }))}. That is what a [[sensitivity table]] is for. It shows the client how wrong you would have to be.`,
      },
    }),
    scene(
      ['renata', 'Why stop at 10%? Show them 5% to 13%.'],
      ['dana', 'Then the numbers run from very high to very low, and they learn nothing. Half a point at a time, around our best guess.'],
      ['theo', `And check the middle cell. If it doesn’t say ${near(NIGHT)}, like the first page, then the table is reading an old number.`],
    ),
    ask({
      kind: 'recall', talk: 35, seconds: 70,
      prompt: 'Out loud. “You can show the client one sensitivity table with your DCF. What goes on it, and what does it tell them?”',
      points: [
        { id: 'two', must: true, text: 'WACC on one side and growth after the forecast on the other. With an exit multiple, the multiple takes the place of growth.' },
        { id: 'why', must: true, text: 'Because they move the value most, and nobody knows them exactly.' },
        { id: 'steps', text: 'Half a point at a time, around the best guess.' },
        { id: 'so', must: true, text: `What it means: how wrong you would have to be before the answer changes. Here, wrong on both before ${$(OFFER)} is fair.` },
      ],
      solution: solution(`WACC down the side and long-term growth across the top, half a point at a time. Those two move the value most, and nobody knows them exactly. For the gyms, one point of WACC takes ${near(LOST)} off a value of ${near(NIGHT)}. Then I say what it means. The offer is ${$(OFFER)}, and every cell within half a point of my guess is above it. I would have to be wrong on both before that price is fair.`, [step('What goes on it, why those two, and what the client should take from it.')]),
      follow: [
        { ask: `Half a point less WACC adds ${near(worth({ wacc: 0.085 }) - NIGHT)}. Half a point more takes off ${near(NIGHT - worth({ wacc: 0.095 }))}. Why isn’t it the same?`, answer: 'Because you divide by the gap between WACC and growth. That gap is 6.5 points. Going to 6 changes the answer more than going to 7.' },
        { ask: 'If you could show a second table, what goes on it?', answer: 'Sales growth against margin. The first table tests the discounting. The second one tests the business, and the client knows more about that than I do.' },
      ],
    }),
    keep(`WACC and growth after the forecast move a DCF most, because most of the value comes after the forecast. Put both on one table, and tell the client how wrong you would have to be before the answer changes.`),
  ],
};
