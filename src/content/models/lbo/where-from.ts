/** Two buyouts that made the same multiple of money in different ways: one grew, the other paid back debt and was sold for a better multiple. */
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, entry, section, sheet, table, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export interface Side { revenue: readonly [number, number]; ebitda: readonly [number, number]; multiple: readonly [number, number]; debt: readonly [number, number]; fees: number }
export interface Pair { one: Side; two: Side }
const round = (x: number, to: number): number => Math.round(x / to) * to;
/** What the owners put in and got back. */
const money = (s: Side): [put: number, got: number] => [s.ebitda[0] * s.multiple[0] - s.debt[0] + s.fees, s.ebitda[1] * s.multiple[1] - s.debt[1]];
/** The second company’s debt at the end is set so that both make the same multiple. If that takes a miracle, it draws again. */
export function draw(rng: Rng): Pair {
  for (;;) {
    const r = rng.step(130, 200, 10), up = rng.float(1.6, 1.9, 2), m = rng.step(0.18, 0.21, 0.01), better = rng.step(0.01, 0.02, 0.005), x = rng.step(11, 13, 0.5), e0 = round(r * m, 0.5), r1 = round(r * up, 1), e1 = round(r1 * (m + better), 0.5);
    const one: Side = { revenue: [r, r1], ebitda: [e0, e1], multiple: [x, x - rng.pick([0, 0.5])], debt: [round(e0 * 4.5, 5), round(e0 * rng.float(3.4, 4.1, 1), 5)], fees: round(e0 * x * 0.025, 1) };
    const s = rng.step(350, 500, 10), n = rng.step(0.14, 0.17, 0.01), y = rng.step(6.5, 7.5, 0.5), f0 = round(s * n, 0.5), s1 = round(s * rng.float(1.02, 1.08, 2), 1), f1 = round(s1 * (n + rng.pick([0.005, 0.01])), 0.5);
    const two: Side = { revenue: [s, s1], ebitda: [f0, f1], multiple: [y, y + rng.step(0.5, 1, 0.5)], debt: [round(f0 * 4.25, 5), 0], fees: round(f0 * y * 0.025, 1) };
    const [put, got] = money(one), left = round(f1 * two.multiple[1] - (got / put) * money(two)[0], 1);
    const pair: Pair = { one, two: { ...two, debt: [two.debt[0], left] } }, [a, b] = [pair.one, pair.two].map((side) => { const [p, g] = money(side); return (g / p).toFixed(1); });
    if (left > f0 * 1.2 && left < f0 * 2.6 && a === b) return pair;
  }
}

const SIDES = ['one', 'two'] as const;
/** The same formula for both companies. `c` ends the keys of a column. */
const both = (column: string, formula: (c: 'one' | 'two') => string): Record<string, string> => Object.fromEntries(SIDES.map((c) => [`${column}_${c}`, formula(c)]));
export function build(p: Pair): Written {
  const names = { one: 'Juniper Row Clinics', two: 'Stovepipe Fittings' }, facts = (f: (s: Side) => number): Record<string, number> => ({ one: f(p.one), two: f(p.two) }), heads = (column: string) => SIDES.map((c) => ({ key: `${column}_${c}`, label: names[c] }));
  const at = (key: string, c: string): string => `at(${key},${c})`;
  return buildBook({
    sheets: [sheet('Model', [
      table('facts', 'Bought in 2026, sold in 2031', SIDES.map((c) => ({ key: c, label: names[c] })), [
        entry('sales0', 'Revenue when bought', facts((s) => s.revenue[0])),
        entry('sales1', 'Revenue when sold', facts((s) => s.revenue[1])),
        entry('ebitda0', 'EBITDA when bought', facts((s) => s.ebitda[0])),
        entry('ebitda1', 'EBITDA when sold', facts((s) => s.ebitda[1])),
        entry('multiple0', 'Multiple paid', facts((s) => s.multiple[0]), 'multiple'),
        entry('multiple1', 'Multiple when sold', facts((s) => s.multiple[1]), 'multiple'),
        entry('debt0', 'Net debt after the deal', facts((s) => s.debt[0])),
        entry('debt1', 'Net debt at the sale', facts((s) => s.debt[1])),
        entry('fees', 'Fees on the first day', facts((s) => s.fees)),
      ]),
      section('The owners'),
      table('money', 'Money in, money out', heads('m'), [
        entry('put', 'Put in', both('m', (c) => `=${at('ebitda0', c)}*${at('multiple0', c)}-${at('debt0', c)}+${at('fees', c)}`)),
        entry('got', 'Got back', both('m', (c) => `=${at('ebitda1', c)}*${at('multiple1', c)}-${at('debt1', c)}`)),
      ], [
        { key: 'gain', label: 'Gain', formula: '=got-put', style: 'total' },
        { key: 'moic', label: 'Money back for each dollar', formula: '=got/put', style: 'multiple' },
      ]),
      section('Where the gain came from'),
      table('parts', 'In dollars, and as a share of the gain', [...heads('d'), ...SIDES.map((c) => ({ key: `s_${c}`, label: `${names[c].split(' ')[0]}, share`, formula: `=d_${c}/${at('gain', `m_${c}`)}`, style: 'percent' as const }))], [
        entry('growth', 'Revenue growth', both('d', (c) => `=(${at('sales1', c)}-${at('sales0', c)})*${at('ebitda0', c)}/${at('sales0', c)}*${at('multiple0', c)}`)),
        entry('margin', 'Better margin', both('d', (c) => `=(${at('ebitda1', c)}/${at('sales1', c)}-${at('ebitda0', c)}/${at('sales0', c)})*${at('sales1', c)}*${at('multiple0', c)}`)),
        entry('rerated', 'Multiple', both('d', (c) => `=(${at('multiple1', c)}-${at('multiple0', c)})*${at('ebitda1', c)}`)),
        entry('repaid', 'Debt paid back', both('d', (c) => `=${at('debt0', c)}-${at('debt1', c)}`)),
        entry('costs', 'Fees', both('d', (c) => `=-${at('fees', c)}`)),
      ], [{ key: 'total', label: 'Together', formula: '=SUM(column)', style: 'total' }]),
      cell('check', 'Check: both sums, less both gains', '=ROUND(at(total,d_one)+at(total,d_two)-at(gain,m_one)-at(gain,m_two),3)', 'check'),
    ], { title: 'Two deals, the same return' })],
  });
}

const columns = (letter: string, ...keys: string[]) => keys.flatMap((k) => SIDES.map((c) => [k, `${letter}_${c}`] as const));
export const models: ModelTask[] = [{
  id: 'lbo.where-from', kind: 'lab', title: 'Where the return came from', blurb: 'Two deals made the same multiple of money. Split both gains into growth, margin, multiple and debt, and decide which one you would do again.',
  skills: ['lbo.value', 'lbo.returns'], level: 2, minutes: 14, from: 'renata',
  note: 'A fund shows you two deals from the same year. Juniper Row runs vet clinics, and Stovepipe makes parts for chimneys. Both made about the same multiple of the money that went in. The partner says that this proves they are equally good at both kinds of business.\n\nTake the gains apart. The usual way is one thing at a time: growth at the old margin and the old multiple, then the margin, then the multiple on the new EBITDA, and then debt. Done in this order, the parts add up to the gain exactly, and nothing is counted twice.',
  make(rng) {
    const w = build(draw(rng)), { n } = reading(w), dollars = (key: string, c: string): string => `$${Math.abs(n(key, `d_${c}`)).toFixed(0)}m`, times = n('moic', 'm_one').toFixed(1);
    const share = (keys: readonly string[], c: string): string => `${Math.round(keys.reduce((s, k) => s + n(k, `s_${c}`), 0) * 100)}%`;
    // More than 100% when a lower multiple and the fees took some of it back.
    const built = n('growth', 's_one') + n('margin', 's_one'), whole = built > 1 ? 'more than all' : share(['growth', 'margin'], 'one');
    return lab(w, [
      {
        say: 'What did the owners put in, and what did they get back? The price is EBITDA times the multiple, and net debt pays for part of it. The fees of the first day come on top. Do both companies.',
        fill: columns('m', 'put', 'got', 'gain', 'moic'),
        hints: ['Put in: the price when bought, less net debt after the deal, plus the fees.', 'Got back: the price when sold, less the net debt that is still there.'],
        after: `Both made ${times} times the money. The gain is $${n('gain', 'm_one').toFixed(0)}m on one and $${n('gain', 'm_two').toFixed(0)}m on the other, and now you find out what it is made of.`,
      },
      {
        say: 'Growth first. Suppose only revenue had changed, and the margin and the multiple had stayed as they were on the first day. How much more would the company be worth?',
        fill: columns('d', 'growth'),
        hints: ['Take the extra revenue, times the old margin, times the multiple paid.', 'The old margin is EBITDA over revenue, both from when the company was bought.'],
        after: `Growth alone was worth ${dollars('growth', 'one')} at Juniper Row and ${dollars('growth', 'two')} at Stovepipe.`,
      },
      {
        say: 'Then the margin. The company now has its new revenue, and it keeps more of each dollar than before. Value that at the multiple paid.',
        fill: columns('d', 'margin'),
        hints: ['The new margin less the old one, times the new revenue, times the multiple paid.', 'Use the new revenue here. The first step has already paid for the growth at the old margin.'],
        after: `Better margins added ${dollars('margin', 'one')} and ${dollars('margin', 'two')}. Somebody had to run the companies better for that, so it is the part a fund likes to talk about.`,
      },
      {
        say: 'Now the multiple. All of the new EBITDA is sold at a different multiple from the one that was paid.',
        fill: columns('d', 'rerated'),
        hints: ['The change in the multiple, times EBITDA when sold.', 'It can be zero, and it can be negative. A company that grew quickly is often sold for a lower multiple than it was bought for.'],
        after: `${n('rerated', 'd_one') < 0 ? `Juniper Row lost ${dollars('rerated', 'one')} here` : 'It gave Juniper Row nothing'}, and Stovepipe gained ${dollars('rerated', 'two')}. Nobody can plan on that part, because the next buyer decides it.`,
      },
      {
        say: 'Two lines are left: the debt that was paid back along the way, and the fees, which nobody gets back. Then add up, and look at the check.',
        fill: columns('d', 'repaid', 'costs', 'total'),
        hints: ['Net debt after the deal, less net debt at the sale. Every dollar that lenders no longer have to get belongs to the owners.', 'Fees make the gain smaller, so they are a minus.'],
        after: `Both sums match the gains, $${n('gain', 'm_one').toFixed(0)}m and $${n('gain', 'm_two').toFixed(0)}m. If they did not, one of the steps would have used an old number where a new one belongs.`,
      },
      {
        say: 'Turn the parts into shares of the gain, so that a small company and a large one can be compared.',
        fill: columns('s', 'growth', 'margin', 'rerated', 'repaid', 'costs', 'total'),
        hints: ['Each part over the gain of the same company. Hold the gain still with a $ sign and fill down.', 'The shares have to add up to 100%, fees included.'],
        after: `Growth and margin made ${whole} of the gain at Juniper Row${built > 1 ? ', because the other parts took some of it back,' : ''} and ${share(['growth', 'margin'], 'two')} at Stovepipe. There, ${share(['repaid', 'rerated'], 'two')} came from paying back debt and from a better multiple.`,
      },
    ], `Both deals made ${times} times the money. At Juniper Row ${whole} of the gain is growth and margin. At Stovepipe ${share(['repaid', 'rerated'], 'two')} is debt paid back and a higher multiple. The first shows skill at building a company, and the second shows steady cash and a good day to sell.`);
  },
  say: 'I split the gain into EBITDA growth, the change in the multiple, and debt paid down. For growth I take the extra EBITDA at the entry multiple, and I can split it again into revenue and margin. The multiple effect is the change in the multiple times the exit EBITDA. The fall in net debt is the rest, less fees. I trust growth and paydown more than a higher multiple, because the fund does not control what the next buyer pays, so I assume the same multiple in and out.',
}];
