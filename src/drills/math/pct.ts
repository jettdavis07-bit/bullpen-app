/** Percentages without a calculator: of, change, undoing one, points, chains and blends. */
import { $, companyName, drill, fact, facts, fmt, n, pct, roundTo, solution, step, trap, type Drill, type Level, type Rng } from '~/drills/kit';
import { blank, draw, whole } from '../acct/_kit';
import { about, asked, num, per, ps, round, tricks, usd, type Maker, type Quick } from './_kit';

/** 0.015 is "1.5 points". */
const points = (x: number): string => `${n(x * 100)} ${n(x * 100) === '1' ? 'point' : 'points'}`;

const p0 = (x: number): string => pct(x, 2);
const way = (x: number): string => (x < 0 ? 'down' : 'up');

/** How to take a percentage of a number in pieces: 17.5% is 10%, half of that, and half again. */
const PIECES: Record<number, (x: number) => string> = {
  0.05: (x) => `10% is ${n(x / 10)}. Half of that is ${n(x / 20, 2)}.`, 0.15: (x) => `10% is ${n(x / 10)} and 5% is ${n(x / 20, 2)}. Add them.`, 0.2: (x) => `10% is ${n(x / 10)}. Double it.`, 0.25: (x) => `Halve it twice: ${n(x / 2)}, then ${n(x / 4, 2)}.`,
  0.3: (x) => `10% is ${n(x / 10)}. Three of those.`, 0.4: (x) => `10% is ${n(x / 10)}. Four of those.`, 0.6: (x) => `Half is ${n(x / 2)}, and 10% more is ${n(x / 10)}.`, 0.75: (x) => `A quarter is ${n(x / 4, 2)}. Take that off.`,
  0.025: (x) => `10% is ${n(x / 10)}. Halve it twice.`, 0.075: (x) => `5% is ${n(x / 20, 2)} and 2.5% is ${n(x / 40, 2)}. Add them.`, 0.125: (x) => `It is one eighth. Halve it three times: ${n(x / 2, 2)}, ${n(x / 4, 2)}, ${n(x / 8, 2)}.`, 0.175: (x) => `10%, half of that, and half again: ${n(x / 10, 2)} + ${n(x / 20, 2)} + ${n(x / 40, 2)}.`,
  0.35: (x) => `A quarter is ${n(x / 4, 2)} and 10% is ${n(x / 10, 2)}. Add them.`, 0.45: (x) => `Half is ${n(x / 2, 2)}. Take off 5%, which is ${n(x / 20, 2)}.`, 0.9: (x) => `10% is ${n(x / 10, 2)}. Take that off.`, 0.375: (x) => `One eighth is ${n(x / 8, 2)}. Three of those.`,
};
const of = (shares: number[], from: number, to: number, by: number) => (r: Rng): Quick => { const v = draw(r, (q) => ({ p: q.pick(shares), x: q.step(from, to, by) }), (v) => whole(v.p * v.x * 2)); return num(`${p0(v.p)} of ${n(v.x)}`, v.p * v.x, PIECES[v.p](v.x)); };
const FRACTIONS: [number, number, string][] = [[1, 4, 'a quarter'], [1, 5, 'one fifth'], [2, 5, 'two fifths'], [3, 5, 'three fifths'], [3, 4, 'three quarters'], [1, 8, 'one eighth'], [3, 8, 'three eighths'], [5, 8, 'five eighths'], [3, 20, 'three twentieths'], [7, 20, 'seven twentieths'], [1, 20, 'one twentieth'], [9, 20, 'nine twentieths']];

const ROUNDS: Record<Level, Maker[]> = {
  1: [
    ['small percentages', of([0.05, 0.15, 0.2, 0.25], 40, 480, 20)], ['big percentages', of([0.3, 0.4, 0.6, 0.75], 40, 480, 20)],
    ['one number out of another', (r) => { const [a, b, name] = r.pick(FRACTIONS), k = r.pick([3, 4, 6, 7, 8, 9, 12]); return per(`${a * k} out of ${b * k}`, a / b, `Divide both by ${k}. It is ${name}.`); }],
    ['changes', (r) => { const c = r.pick([0.1, 0.2, 0.25, 0.5, -0.1, -0.2, -0.25, -0.5]), a = r.step(40, 240, 20), b = a * (1 + c); return per(`From ${a} to ${n(b)}, the change`, c, `It moved by ${n(Math.abs(b - a))}, and ${n(Math.abs(b - a))} is ${p0(Math.abs(c))} of ${a}.`); }],
    ['basis points', (r) => { const b = r.pick([25, 50, 75, 125, 150, 225, 250, 375, 450]); return b % 50 || r.chance(0.5) ? { ask: `${p0(b / 1e4)} in basis points`, answer: b, unit: 'bps', trick: '1% is a hundred basis points.' } : per(`${b} basis points in percent`, b / 1e4, 'A hundred basis points make 1%.'); }],
    ['adding a percentage', (r) => { const c = r.pick([60, 80, 120, 150, 240, 300]), up = r.pick([0.1, 0.2, 0.25, 0.5]); return num(`${c} plus ${p0(up)}`, c * (1 + up), `${p0(up)} of ${c} is ${n(c * up)}.`); }],
  ],
  2: [
    ['odd percentages', of([0.025, 0.075, 0.125, 0.175], 80, 640, 40)], ['big percentages', of([0.35, 0.45, 0.375, 0.9], 40, 640, 20)],
    ['swapping the two numbers', (r) => { const q = r.pick([25, 50, 75, 20]), s = r.pick([6, 8, 12, 16, 24, 28, 32, 36, 44, 48, 64]); return num(`${s}% of ${q}`, (s * q) / 100, `Swap them: ${q}% of ${s} is the same and much easier.`); }],
    ['two changes in a row', (r) => { const a = r.pick([0.1, 0.2, 0.25, 0.3, 0.4, 0.5]), b = r.pick([0.1, 0.2, 0.5, -0.1, -0.2, -a]); return per(`Up ${p0(a)}, then ${way(b)} ${p0(Math.abs(b))}, in all`, (1 + a) * (1 + b) - 1, `${n(1 + a, 2)} times ${n(1 + b, 2)} is ${n((1 + a) * (1 + b), 3)}.`); }],
    ['undoing a change', (r) => { const c = r.pick([0.2, 0.25, 0.5, -0.2, -0.25, -0.1, -0.4]), old = r.step(40, 300, 20), now = old * (1 + c); return num(`${n(now)} after ${c > 0 ? 'a rise' : 'a fall'} of ${p0(Math.abs(c))}. Before it`, old, `Divide by ${n(1 + c, 2)}. ${n(now)} is ${p0(1 + c)} of the old number.`); }],
    ['margins', (r) => { const m = r.pick([0.1, 0.2, 0.25, 0.3, 0.4, 0.6]), price = r.step(40, 200, 20); return per(`Costs ${n(price * (1 - m))}, sells for ${price}. The margin`, m, `It makes ${n(price * m)} on a price of ${price}.`); }],
    ['markups', (r) => { const k = r.pick([1, 3, 4, 9] as const); return per(`Markup of ${{ 1: '100%', 3: 'one third', 4: '25%', 9: 'one ninth' }[k]}. The margin`, 1 / (k + 1), `A cost of ${k * 10} sells for ${(k + 1) * 10}, so it makes 10 on ${(k + 1) * 10}.`); }],
  ],
  3: [
    ['awkward percentages', (r) => { const [p, near, gap] = r.pick([[0.18, 0.2, 0.02], [0.19, 0.2, 0.01], [0.11, 0.1, -0.01], [0.09, 0.1, 0.01], [0.24, 0.25, 0.01], [0.26, 0.25, -0.01], [0.48, 0.5, 0.02], [0.51, 0.5, -0.01], [0.32, 0.33333333, 0.01333333]] as const), x = r.int(120, 980); return about(num(`About ${p0(p)} of ${x}`, p * x, p === 0.32 ? `A third is ${n(x / 3, 0)}. Take a little off.` : `${p0(near)} is ${n(near * x)}. Then ${gap > 0 ? 'take off' : 'add'} ${p0(Math.abs(gap))}, which is ${n(Math.abs(gap) * x)}.`), 0.025); }],
    ['winning back a loss', (r) => { const c = r.pick([0.1, 0.2, 0.25, 0.4, 0.5, 0.6]); return per(`Down ${p0(c)}. The rise that brings it back`, c / (1 - c), `100 falls to ${n(100 * (1 - c))}. It has to gain ${n(100 * c)} on ${n(100 * (1 - c))}.`); }],
    ['sales and margin together', (r) => { const g = r.pick([0.1, 0.2, 0.25]), [a, b] = r.pick([[0.2, 0.22], [0.2, 0.24], [0.1, 0.12], [0.25, 0.3], [0.2, 0.25]]); return per(`Sales up ${p0(g)}, margin from ${p0(a)} to ${p0(b)}. Profit is up`, ((1 + g) * b) / a - 1, `Multiply the two: ${n(1 + g, 2)} times ${n(b / a, 2)}.`); }],
    ['interest on debt', (r) => { const b = r.pick([25, 50, 75, 125, 150]), d = r.step(200, 1600, 200); return usd(`${b} basis points more on $${n(d)}m of debt, a year`, (b / 1e4) * d, `1% is $${n(d / 100)}m. ${b} basis points is ${p0(b / 1e4)}.`); }],
    ['earnings per share', (r) => { const a = r.pick([0.1, 0.2, 0.25, 0.5]), s = r.pick([0.1, 0.2, 0.25]); return per(`Profit up ${p0(a)}, shares down ${p0(s)}. Earnings per share are up`, (1 + a) / (1 - s) - 1, `Divide ${n(1 + a, 2)} by ${n(1 - s, 2)}.`); }],
    ['mixing two margins', (r) => { const w = r.pick([0.2, 0.25, 0.4, 0.6]), a = r.pick([0.3, 0.4, 0.5]), b = r.pick([0.1, 0.2]); return per(`${p0(w)} of sales at a ${p0(a)} margin, the rest at ${p0(b)}. In all`, w * a + (1 - w) * b, `Start at ${p0(b)} and go ${p0(w)} of the way up to ${p0(a)}.`); }],
  ],
};
const THINGS: { what: string; unit: (x: number) => string; step: [number, number, number] }[] = [
  { what: 'Revenue', unit: (x) => $(x), step: [60, 600, 20] }, { what: 'EBITDA', unit: (x) => $(x), step: [20, 200, 10] }, { what: 'The number of stores', unit: (x) => n(x), step: [40, 400, 20] }, { what: 'Net debt', unit: (x) => $(x), step: [80, 800, 40] }, { what: 'The share price', unit: (x) => ps(x), step: [20, 120, 4] }, { what: 'Headcount', unit: (x) => n(x), step: [200, 2000, 100] },
];

export const drills: Drill[] = [
  drill('math.pct/rapid', 'Percent round', [1, 2, 3], (rng, level) => {
    const r = round(rng, ROUNDS[level], [8, 8, 7][level - 1]);
    return {
      kind: 'rapid', prompt: `In your head. This round: ${r.about}.${r.items.some((q) => q.within) ? ' Where it says “about”, within 2.5% counts.' : ''}${r.items.some((q) => q.answer < 0) ? ' Use a minus for a fall.' : ''}`, items: asked(r),
      hints: [level === 1 ? 'Find 10% first by moving the decimal point. Most of the others are built from it.' : level === 2 ? 'Turn “up 20%” into “times 1.2”. Then going on is multiplying, and going back is dividing.' : 'Start from the nearest easy percentage, and fix the difference after.'],
      solution: solution('Here is a short way for each one.', tricks(r), level === 1 ? 'Find 10%, then build the rest from it.' : level === 2 ? 'Up 20% is times 1.2. Undo it by dividing.' : 'Changes in a row multiply. They do not add.'),
      seconds: [55, 75, 95][level - 1],
    };
  }),

  drill('math.pct/undo', 'What was it before?', [1, 2, 3], (rng, level) => {
    if (level === 1) {
      const t = rng.pick(THINGS), v = draw(rng, (r) => ({ old: r.step(...t.step), c: r.pick([0.1, 0.2, 0.25, 0.4, 0.5, 0.6, -0.1, -0.2, -0.25, -0.4, -0.5]) }), (v) => whole(v.old * (1 + v.c))), now = v.old * (1 + v.c), up = v.c > 0, size = p0(Math.abs(v.c));
      return {
        kind: 'number', prompt: `${t.what} ${up ? 'rose' : 'fell'} ${size} this year, to ${t.unit(now)}. What was it last year?`,
        fields: [blank('old', 'Last year', v.old, t.what === 'The share price' ? 'ps' : t.unit(1).startsWith('$') ? 'usdm' : 'num', { decimals: t.what === 'The share price' ? 2 : 0, traps: [trap(now * (1 - v.c), `You took ${size} of the new number. The change was ${size} of the old one, which is ${up ? 'smaller' : 'bigger'}.`), trap(now * (1 + v.c), `That is one more year of the same. Go back.`)] })],
        hints: [`${t.unit(now)} is ${p0(1 + v.c)} of last year’s number.`],
        solution: solution(`${t.unit(v.old)}.`, [step(`This year is ${p0(1 + v.c)} of last year. Undo that by dividing.`, `${t.unit(now)} / ${n(1 + v.c, 2)} = ${t.unit(v.old)}`), step('Check it forward.', `${t.unit(v.old)} * ${n(1 + v.c, 2)} = ${t.unit(now)}`)], 'To undo a percentage, divide by one plus it. Taking the same percent off lands in the wrong place.'),
        seconds: 40,
      };
    }
    if (level === 2) {
      if (rng.chance(0.5)) {
        const v = draw(rng, (r) => ({ old: r.step(10, 90, 1), up: r.pick([0.2, 0.25, 0.3, 0.35, 0.4, 0.5]), shares: r.pick([20, 40, 50, 80, 100]) }), (v) => whole(v.old * v.up * 2)), bid = v.old * (1 + v.up);
        return {
          kind: 'number', prompt: `A buyer offers ${ps(bid)} a share for ${companyName(rng)}. That is ${p0(v.up)} above the price before the news. There are ${v.shares}m shares. What was the price before, and how much extra is the buyer paying in all?`,
          fields: [blank('old', 'Price before the news', v.old, 'ps', { traps: [trap(bid * (1 - v.up), `You took ${p0(v.up)} off the offer. It is ${p0(v.up)} of the old price.`)] }), blank('extra', 'Extra paid in all', v.old * v.up * v.shares, 'usdm', { decimals: 0, traps: [trap(bid * v.up * v.shares, `You took ${p0(v.up)} of the offer. The extra is ${p0(v.up)} of the old price.`), trap(bid * v.shares, 'That is the whole price.')] })],
          hints: [`The offer is ${p0(1 + v.up)} of the old price.`, `Divide by ${n(1 + v.up, 2)}.`],
          solution: solution(`${ps(v.old)} a share before, and ${$(v.old * v.up * v.shares)} extra.`, [step('Undo the premium by dividing.', `${ps(bid)} / ${n(1 + v.up, 2)} = ${ps(v.old)}`), step('The extra on each share.', `${ps(bid)} - ${ps(v.old)} = ${ps(bid - v.old)}`), step('On all of them.', `${ps(bid - v.old)} * ${v.shares}m = ${$(v.old * v.up * v.shares)}`)], 'A premium is a percentage of the old price, so divide the offer by one plus the premium.'),
          seconds: 60,
        };
      }
      const v = draw(rng, (r) => ({ old: r.step(20, 200, 4), c: r.pick([0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.75, 0.8]) }), (v) => whole(v.old * v.c)), now = v.old * (1 - v.c), back = v.c / (1 - v.c);
      return {
        kind: 'number', prompt: `A share fell ${p0(v.c)} and costs ${ps(now)} now. What did it cost before, and by how much does it have to rise to get back there?`,
        fields: [blank('old', 'Price before', v.old, 'ps', { traps: [trap(now * (1 + v.c), `${p0(v.c)} of the lower price is less money than it lost.`)] }), blank('back', 'Rise it needs', back, 'pct', { traps: [trap(v.c, 'The same percent of a smaller number is less money. It has to rise by more than it fell.')] })],
        hints: [`${ps(now)} is ${p0(1 - v.c)} of the old price.`, `It lost ${ps(v.old - now)}. What part of ${ps(now)} is that?`],
        solution: solution(`It cost ${ps(v.old)}, and it has to rise ${pct(back)}.`, [step('Undo the fall by dividing.', `${ps(now)} / ${n(1 - v.c, 2)} = ${ps(v.old)}`), step('It has to win back what it lost, on a smaller base.', `${ps(v.old - now)} / ${ps(now)} = ${pct(back)}`)], 'A fall needs a bigger rise to undo it. Down 20% needs up 25%, and down 50% needs up 100%.'),
        seconds: 60,
      };
    }
    const v = draw(rng, (r) => ({ start: r.step(40, 400, 20), a: r.pick([0.1, 0.2, 0.25, 0.3, 0.5]), b: r.pick([-0.1, -0.2, -0.25, 0.1, 0.2, -0.4]) }), (v) => whole(v.start * (1 + v.a), v.start * (1 + v.a) * (1 + v.b))), mid = v.start * (1 + v.a), end = mid * (1 + v.b), what = rng.pick(['revenue', 'EBITDA', 'net debt']);
    return {
      kind: 'number', prompt: `${companyName(rng)} has ${what} of ${$(end)}. It ${v.b < 0 ? 'fell' : 'rose'} ${p0(Math.abs(v.b))} this year, after rising ${p0(v.a)} the year before. What was it two years ago, and how much has it changed in all since then? Use a minus for a fall.`,
      fields: [
        blank('start', 'Two years ago', v.start, 'usdm', { decimals: 0, traps: [trap(end / (1 + v.a + v.b), 'You added the two percentages. They are percentages of different numbers, so undo them one at a time.'), trap(end * (1 - v.a) * (1 - v.b), 'You took each percent of the new number. Divide instead.'), trap(mid, 'That is one year ago. Go back one more.')] }),
        blank('all', 'Change in all', end / v.start - 1, 'pct', { traps: [trap(v.a + v.b, 'You added them. The second change is on a different number, so multiply.')] }),
      ],
      hints: ['Go back one year at a time, last one first.', `A year ago it was ${$(end)} over ${n(1 + v.b, 2)}.`],
      solution: solution(`${$(v.start)}, and ${end >= v.start ? 'up' : 'down'} ${pct(Math.abs(end / v.start - 1))} since.`, [step('Undo this year.', `${$(end)} / ${n(1 + v.b, 2)} = ${$(mid)}`), step('Undo the year before.', `${$(mid)} / ${n(1 + v.a, 2)} = ${$(v.start)}`), step('Both changes together.', `${n(1 + v.a, 2)} * ${n(1 + v.b, 2)} - 1 = ${pct(end / v.start - 1)}`)], 'Undo changes one at a time by dividing. Never add percentages of different numbers.'),
      seconds: 75,
    };
  }),

  drill('math.pct/chain', 'One change after another', [1, 2, 3], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => { const a = r.pick([0.1, 0.2, 0.3, 0.4, 0.5, 0.05]), b = r.pick([-a, 0.1, 0.2, 0.3, 0.5, -0.1, -0.2, -0.3, -0.5]); return { a, b, base: r.step(100, 900, 100) }; }, (v) => Math.abs((1 + v.a) * (1 + v.b) - 1) > 0.004), all = roundTo((1 + v.a) * (1 + v.b) - 1, 6), t = rng.pick(['A share', 'Revenue', 'The oil price', 'A house', 'EBITDA', 'Rent']);
      return {
        kind: 'number', prompt: `${t} goes up ${p0(v.a)} one year and ${way(v.b)} ${p0(Math.abs(v.b))} the next. How much has it changed in all? Use a minus for a fall.`,
        fields: [blank('all', 'Change in all', all, 'pct', { traps: [trap(v.a + v.b, v.b === -v.a ? 'They do not cancel. The fall is a percentage of the higher number, so it takes away more.' : 'You added them. The second change is a percentage of the new number, so multiply.')] })],
        hints: ['Start with 100 and take it one year at a time.', `After the first year, 100 is ${n(100 * (1 + v.a))}.`],
        solution: solution(`${all < 0 ? 'Down' : 'Up'} ${pct(Math.abs(all))}.`, [step('Write each change as a multiplier.', `${n(1 + v.a, 2)} * ${n(1 + v.b, 2)} = ${n(1 + all, 4)}`), step(`The short way: add them, then add the two multiplied together.`, `${p0(v.a)} ${v.b < 0 ? '-' : '+'} ${p0(Math.abs(v.b))} ${v.b < 0 ? '-' : '+'} ${p0(Math.abs(v.a * v.b))} = ${p0(all)}`)], 'Changes in a row multiply. Up and then down by the same percent always ends lower.'),
        seconds: 40,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ g: r.pick([0.05, 0.1, 0.15, 0.2, 0.25, 0.3, -0.1, -0.2]), a: r.step(0.08, 0.3, 0.01), up: r.step(-0.05, 0.06, 0.01), revenue: r.step(100, 900, 50) }), (v) => { const all = ((1 + v.g) * (v.a + v.up)) / v.a - 1; return Math.abs(v.up) > 0.005 && whole(all * 1000, v.revenue * v.a, v.revenue * (1 + v.g)) && Math.abs(all) > 0.02; }), b = v.a + v.up, all = ((1 + v.g) * b) / v.a - 1;
      return {
        kind: 'number', prompt: `${companyName(rng)} grows revenue by ${p0(v.g)}, from ${$(v.revenue)}, and its EBITDA margin goes from ${p0(v.a)} to ${p0(b)}. By how much does EBITDA change? Use a minus for a fall.`.replace('grows revenue by -', 'loses revenue of ').replace(/loses revenue of (\d+%), from/, 'sees revenue fall $1, from'),
        fields: [blank('all', 'Change in EBITDA', all, 'pct', { traps: [trap(v.g + v.up, 'You added points of margin to a growth rate. A margin that goes from one level to another changes profit by the ratio of the two.'), trap(v.g + b / v.a - 1, 'Right pieces, but they multiply. The new margin is earned on the new sales.'), trap(v.g, 'That is revenue. The margin moved too.'), trap(b / v.a - 1, 'That is the margin. Revenue moved too.')] })],
        hints: ['EBITDA is revenue times margin, so there are two multipliers.', `Revenue is times ${n(1 + v.g, 2)}. The margin is ${p0(b)} over ${p0(v.a)}.`],
        solution: solution(`EBITDA is ${way(all)} ${pct(Math.abs(all))}.`, [step('Revenue as a multiplier, and the margin as one.', `${p0(b)} / ${p0(v.a)} = ${n(b / v.a, 3)}`), step('Multiply them.', `${n(1 + v.g, 2)} * ${n(b / v.a, 3)} - 1 = ${pct(all)}`), step(`To check in dollars: EBITDA goes from ${$(v.revenue * v.a)} to ${$(v.revenue * (1 + v.g) * b)}.`)], 'Profit is sales times margin, so growth in profit is the two changes multiplied.', `Revenue is ${way(v.g)} ${p0(Math.abs(v.g))} and the margin goes from ${p0(v.a)} to ${p0(b)}. That is ${n(1 + v.g, 2)} times ${n(b / v.a, 3)}, so EBITDA is ${way(all)} ${pct(Math.abs(all))}.`),
        seconds: 60,
      };
    }
    const v = draw(rng, (r) => ({ ni: r.pick([0.05, 0.08, 0.1, 0.12, 0.14, 0.2, 0.25, 0.26]), buy: r.pick([0.04, 0.05, 0.1, 0.2, 0.25]), from: r.pick([10, 12, 14, 15, 16, 18, 20, 24]), to: r.pick([11, 12, 13, 14, 15, 16, 18, 20, 21, 22, 24]) }), (v) => { const eps = (1 + v.ni) / (1 - v.buy), all = eps * (v.to / v.from) - 1; return v.to !== v.from && whole(roundTo(eps * 1000, 6), roundTo(all * 1000, 6)) && all > 0.05 && all < 1; }), eps = (1 + v.ni) / (1 - v.buy), all = (eps * v.to) / v.from - 1;
    return {
      kind: 'number', prompt: `Over three years, net income at ${companyName(rng)} is up ${p0(v.ni)}, and it has bought back ${p0(v.buy)} of its shares. Its P/E goes from ${v.from}x to ${v.to}x. How much are earnings per share up, and how much is the share price up?`,
      fields: [
        blank('eps', 'Earnings per share', eps - 1, 'pct', { traps: [trap(v.ni + v.buy, 'Close. Fewer shares means dividing by what is left, and that gives a little more than adding.'), trap((1 + v.ni) * (1 - v.buy) - 1, 'Fewer shares make each one earn more. Divide by the shares that are left.'), trap(v.ni, 'That is net income. There are fewer shares to split it over.')] }),
        blank('price', 'Share price', all, 'pct', { traps: [trap(eps - 1 + v.to / v.from - 1, 'You added the two. The price is earnings per share times the P/E, so multiply.'), trap(v.to / v.from - 1, 'That is the P/E alone. Earnings per share moved too.'), trap(eps - 1, 'That is earnings per share alone. The P/E moved too.')] }),
      ],
      hints: ['The share price is earnings per share times the P/E.', `Earnings per share are ${n(1 + v.ni, 2)} over ${n(1 - v.buy, 2)}. The P/E is ${v.to} over ${v.from}.`],
      solution: solution(`Earnings per share are up ${pct(eps - 1)}, and the price is up ${pct(all)}.`, [step('More profit over fewer shares.', `${n(1 + v.ni, 2)} / ${n(1 - v.buy, 2)} = ${n(eps, 3)}`), step('The P/E as a multiplier.', `${v.to} / ${v.from} = ${n(v.to / v.from, 3)}`), step('Multiply.', `${n(eps, 3)} * ${n(v.to / v.from, 3)} - 1 = ${pct(all)}`)], 'A share price moves with profit, the share count and the P/E, and the three multiply.', `Net income is up ${p0(v.ni)} on ${p0(1 - v.buy)} of the shares, so earnings per share are up ${pct(eps - 1)}. The P/E moved from ${v.from}x to ${v.to}x on top of that, so the price is up ${pct(all)}.`),
      seconds: 90,
    };
  }),

  drill('math.pct/points', 'Percent or points?', [1, 2, 3], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => ({ a: r.step(0.04, 0.4, 0.01), d: r.pick([-0.05, -0.04, -0.03, -0.02, 0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.1]) }), (v) => v.a + v.d > 0.02 && whole(roundTo((v.d / v.a) * 1000, 6)) && Math.abs(v.d / v.a) > 0.03), t = rng.pick(['An EBITDA margin', 'A tax rate', 'A market share', 'An interest rate', 'The share of customers who leave each year']);
      return {
        kind: 'number', prompt: `${t} goes from ${p0(v.a)} to ${p0(v.a + v.d)}. How many basis points is that, and how much is it in percent? Use a minus for a fall.`,
        fields: [blank('bps', 'In basis points', v.d * 1e4, 'bps', { traps: [trap(v.d * 100, 'Those are percentage points. One point is 100 basis points.'), trap(v.d * 1e3, 'One point is 100 basis points.')] }), blank('pct', 'In percent', v.d / v.a, 'pct', { traps: [trap(v.d, 'That is the gap in points. In percent, compare it with where it started.'), trap(v.d / (v.a + v.d), 'You compared with the new level. Use the old one.')] })],
        hints: ['Points are the plain difference. Percent compares the difference with where it started.'],
        solution: solution(`${n(v.d * 1e4, 0)} basis points, or ${pct(v.d / v.a)}.`, [step('The difference in points, times 100.', `(${p0(v.a + v.d)} - ${p0(v.a)}) * 10,000 = ${n(v.d * 1e4, 0)}`), step('The difference over where it started.', `${n(v.d * 100, 2)} / ${n(v.a * 100, 2)} = ${pct(v.d / v.a)}`)], 'Points are a subtraction. Percent is a division. Say which one you mean.'),
        seconds: 45,
      };
    }
    if (level === 2) {
      const k = rng.pick([[0.25, 0.2], [1 / 3, 0.25], [0.5, 1 / 3], [1, 0.5], [0.6, 0.375], [2 / 3, 0.4], [0.2, 1 / 6], [1.5, 0.6], [3, 0.75]] as const), other = rng.pick([0.1, 0.2, 0.25, 0.4, 0.5, 0.6].filter((m) => Math.abs(m - k[1]) > 0.01)), item = rng.pick(['chair', 'drill bit', 'dental crown', 'pallet of salt', 'pair of boots', 'bag of coffee', 'valve', 'lamp']);
      return {
        kind: 'number', prompt: `A shop puts a markup of ${pct(k[0])} on what a ${item} costs it. What is its margin? And what markup would it need for a margin of ${p0(other)}?`,
        fields: [blank('margin', 'Margin', k[1], 'pct', { traps: [trap(k[0], 'Markup compares with the cost. Margin compares with the price, which is bigger.')] }), blank('markup', `Markup for a margin of ${p0(other)}`, other / (1 - other), 'pct', { traps: [trap(other, 'The markup is always the bigger of the two, because the cost is smaller than the price.'), trap(other / (1 + other), 'You went the other way. That turns a markup into a margin.')] })],
        hints: ['Let the cost be 100. What is the price?', `For the second one, let the price be 100. The cost is ${n(100 * (1 - other))}.`],
        solution: solution(`A margin of ${pct(k[1])}, and a markup of ${pct(other / (1 - other))}.`, [step('Say it costs 100. The profit over the price is the margin.', `${n(100 * k[0])} / ${n(100 * (1 + k[0]))} = ${pct(k[1])}`), step('Say it sells for 100. The profit over the cost is the markup.', `${n(100 * other)} / ${n(100 * (1 - other))} = ${pct(other / (1 - other))}`)], 'Same profit, two bottoms. Markup is over cost and margin is over price, so markup is the bigger one.'),
        seconds: 60,
      };
    }
    const v = draw(rng, (r) => ({ debt: r.step(80, 960, 40), a: r.step(0.03, 0.08, 0.0025), d: r.pick([0.0025, 0.005, 0.0075, 0.01, 0.0125, 0.015, 0.02]) }), (v) => { const now = v.debt * (v.a + v.d), was = v.debt * v.a; return whole(roundTo(was * 10, 6), roundTo(now * 10, 6), roundTo((v.d / v.a) * 1000, 6)); }), was = v.debt * v.a, now = v.debt * (v.a + v.d);
    return {
      kind: 'number', prompt: `${companyName(rng)} has ${$(v.debt)} of debt. The rate it pays goes from ${p0(v.a)} to ${p0(v.a + v.d)}. How many basis points is that, how much more interest a year, and how much more in percent?`,
      show: [facts([fact('Debt', v.debt, 'usdm', 0), fact('Rate before', v.a, 'pct', 2), fact('Rate now', v.a + v.d, 'pct', 2)])],
      fields: [blank('bps', 'Basis points', v.d * 1e4, 'bps', { traps: [trap(v.d * 100, 'Those are points. One point is 100 basis points.')] }), blank('more', 'More interest a year', now - was, 'usdm', { decimals: 1, traps: [trap(now, 'That is all the interest now.')] }), blank('pct', 'More interest, in percent', v.d / v.a, 'pct', { traps: [trap(v.d, 'That is the change in the rate, in points. Compare it with the old rate.')] })],
      hints: [`1% of the debt is ${$(v.debt / 100)}.`, `It paid ${$(was)} before.`],
      solution: solution(`${n(v.d * 1e4, 0)} basis points, ${$(now - was)} more, which is ${pct(v.d / v.a)} more interest.`, [step('The difference in points, times 100.', `(${p0(v.a + v.d)} - ${p0(v.a)}) * 10,000 = ${n(v.d * 1e4, 0)}`), step('That part of the debt.', `${$(v.debt)} * ${p0(v.d)} = ${$(now - was)}`), step('Compared with what it paid before.', `${$(now - was)} / ${$(was)} = ${pct(v.d / v.a)}`)], 'A small move in points can be a big one in percent. Always give the dollars as well.', `The rate is up ${n(v.d * 1e4, 0)} basis points, which sounds small. On ${$(v.debt)} it is ${$(now - was)} a year, or ${pct(v.d / v.a)} more interest than before.`),
      seconds: 75,
    };
  }),

  drill('math.pct/blend', 'Mixing two rates', [1, 2, 3], (rng, level) => {
    if (level === 3) {
      const v = draw(rng, (r) => ({ a1: r.step(0.05, 0.12, 0.01), b1: r.step(0.25, 0.45, 0.01), up: r.pick([0.01, 0.02]), w1: r.pick([0.2, 0.25, 0.3, 0.4]), w2: r.pick([0.5, 0.6, 0.7, 0.75, 0.8]), r1: r.step(100, 500, 100), r2: r.step(200, 900, 100) }), (v) => { const m1 = (1 - v.w1) * v.b1 + v.w1 * v.a1, m2 = (1 - v.w2) * (v.b1 + v.up) + v.w2 * (v.a1 + v.up); return v.r2 > v.r1 && whole(roundTo(m1 * 1000, 6), roundTo(m2 * 1000, 6)) && m2 < m1 - 0.02; }), m1 = (1 - v.w1) * v.b1 + v.w1 * v.a1, m2 = (1 - v.w2) * (v.b1 + v.up) + v.w2 * (v.a1 + v.up);
      return {
        kind: 'number', prompt: `${companyName(rng)} sells software and installs it. Both sides have a better margin than last year. What is the margin of the whole company, last year and this year?`,
        show: [{ type: 'table', head: ['', 'Last year', 'This year'], rows: [['Software, margin', p0(v.b1), p0(v.b1 + v.up)], ['Installing, margin', p0(v.a1), p0(v.a1 + v.up)], ['Software, share of sales', p0(1 - v.w1), p0(1 - v.w2)], ['Installing, share of sales', p0(v.w1), p0(v.w2)]] }],
        fields: [blank('m1', 'Last year', m1, 'pct', { traps: [trap((v.a1 + v.b1) / 2, 'That is halfway between the two. Weigh each one by its share of sales.')] }), blank('m2', 'This year', m2, 'pct', { traps: [trap((v.a1 + v.b1) / 2 + v.up, 'That is halfway between the two. Weigh each one by its share of sales.'), trap(m1 + v.up, 'Both margins are up by that much, but far more of the sales now come from the low one.')] })],
        hints: ['Each margin counts for its share of sales.', `Last year: start at ${p0(v.a1)} and go ${p0(1 - v.w1)} of the way to ${p0(v.b1)}.`],
        solution: solution(`${pct(m1)} last year and ${pct(m2)} this year.`, [step('Last year.', `${p0(1 - v.w1)} * ${p0(v.b1)} + ${p0(v.w1)} * ${p0(v.a1)} = ${pct(m1)}`), step('This year.', `${p0(1 - v.w2)} * ${p0(v.b1 + v.up)} + ${p0(v.w2)} * ${p0(v.a1 + v.up)} = ${pct(m2)}`)], 'A company’s margin can fall while every part of it gets better. The mix moved to the part that makes less.', `Both sides are up ${n(v.up * 100)} ${v.up === 0.01 ? 'point' : 'points'}, but installing went from ${p0(v.w1)} to ${p0(v.w2)} of sales, and it makes much less. So the whole company falls from ${pct(m1)} to ${pct(m2)}. That is a change in mix.`),
        seconds: 100,
      };
    }
    const kind = rng.pick([{ of: 'margin', a: 'The first division', b: 'the second one', lo: [0.05, 0.2], hi: [0.25, 0.5], say: 'a margin' }, { of: 'rate', a: 'The term loan', b: 'the bond', lo: [0.05, 0.08], hi: [0.09, 0.14], say: 'a rate' }, { of: 'growth', a: 'The older business', b: 'the newer one', lo: [0.02, 0.05], hi: [0.12, 0.4], say: 'growth' }]);
    const v = draw(rng, (r) => ({ a: r.step(kind.lo[0], kind.lo[1], 0.01), b: r.step(kind.hi[0], kind.hi[1], 0.01), w: r.pick([0.2, 0.25, 0.3, 0.4, 0.6, 0.7, 0.75, 0.8]), total: r.step(100, 800, 100) }), (v) => whole(roundTo((v.a + v.w * (v.b - v.a)) * 1000, 6), v.total * v.w)), mix = v.a + v.w * (v.b - v.a), noun = kind.of === 'margin' ? 'revenue' : kind.of === 'rate' ? 'the debt' : 'last year’s sales';
    if (level === 1) return {
      kind: 'number', prompt: `${kind.a} has ${kind.say} of ${p0(v.a)} and ${kind.b} ${p0(v.b)}. They are ${$(v.total * (1 - v.w))} and ${$(v.total * v.w)} of ${noun}. What is it for the two together?`,
      fields: [blank('mix', 'Together', mix, 'pct', { traps: [trap((v.a + v.b) / 2, 'That is halfway between the two. The bigger one has to count for more.'), trap(v.b + v.w * (v.a - v.b), 'You gave each one the other’s weight.')] })],
      hints: [`What part of the whole is ${kind.b}?`, `It is ${p0(v.w)}. So go ${p0(v.w)} of the way from ${p0(v.a)} to ${p0(v.b)}.`],
      solution: solution(`${pct(mix)}.`, [step(`${kind.b[0].toUpperCase()}${kind.b.slice(1)} as a part of the whole.`, `${$(v.total * v.w)} / ${$(v.total)} = ${p0(v.w)}`), step(`Go that far from ${p0(v.a)} to ${p0(v.b)}.`, `${p0(v.a)} + ${p0(v.w)} * ${n((v.b - v.a) * 100)}% = ${pct(mix)}`)], 'An average with weights lies between the two, closer to the bigger one. Go part of the way.'),
      seconds: 50,
    };
    return {
      kind: 'number', prompt: `${kind.a} has ${kind.say} of ${p0(v.a)} and ${kind.b} ${p0(v.b)}. Together it is ${pct(mix)}. What part of ${noun} is ${kind.b}?`,
      fields: [blank('w', `${kind.b[0].toUpperCase()}${kind.b.slice(1)}, as a part of ${noun}`, v.w, 'pct', { within: { abs: 0.005 }, traps: [trap(1 - v.w, `That is the part for ${kind.a[0].toLowerCase()}${kind.a.slice(1)}. The total is ${v.w > 0.5 ? 'closer to' : 'farther from'} ${p0(v.b)}.`), trap(mix / v.b, 'You divided the total by one of them. Look at where the total lies between the two.')] })],
      hints: ['Think of a line from the low one to the high one. How far along is the total?', `The whole line is ${points(v.b - v.a)} long. The total is ${points(mix - v.a)} along.`],
      solution: solution(`${p0(v.w)}.`, [step('How far the total is from the low one.', `${pct(mix)} - ${p0(v.a)} = ${pct(mix - v.a)}`), step('How far apart the two are.', `${p0(v.b)} - ${p0(v.a)} = ${p0(v.b - v.a)}`), step('One over the other.', `${n((mix - v.a) * 100)} / ${n((v.b - v.a) * 100)} = ${p0(v.w)}`)], 'The share of the high one is how far the total has moved from the low one toward it.', `The total is ${points(mix - v.a)} above the low one, and the two are ${points(v.b - v.a)} apart. So ${kind.b} is ${p0(v.w)} of ${noun}. The same trick gives you the split of debt from a blended interest rate.`),
      seconds: 60,
    };
  }),
];
