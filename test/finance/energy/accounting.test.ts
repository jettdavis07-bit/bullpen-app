/** Accounting for wells: the interview questions and the SEC staff's own example on paper, and what has to hold. */
import { describe, expect, it } from 'vitest';
import { sum } from '~/core/num';
import * as A from '~/finance/energy/accounting';
import { broken, complaint, many, near } from '../valuation/helpers';
import { hand, wellWritten } from './hand';

const even = (n: number): number[] => Array.from({ length: n }, () => 1 / n);

describe('by hand', () => {
  it('energy.metrics-02: ten wells, two of them dry', () => {
    const s = A.sideBySide({ wells: 10, each: 10, dry: 2, produced: even(10), cash: [40] });
    hand('successful efforts, year 1', s.successful[0].exploration + s.successful[0].depletion, 28); // 20 + 80 / 10
    hand('successful efforts, year 2', s.successful[1].exploration + s.successful[1].depletion, 8);
    hand('full cost, every year', s.full[4].depletion, 10); // 100 / 10
    hand('net income, successful efforts', s.successful[0].netIncome, 9); // (40 - 28) * 0.75
    hand('net income, full cost', s.full[0].netIncome, 22.5); // (40 - 10) * 0.75
    hand('EBITDAX is the same', s.successful[0].ebitdax, s.full[0].ebitdax);
    hand('all of it, successful efforts', sum(s.successful.map((y) => y.exploration + y.depletion)), 100, 1e-9);
    hand('all of it, full cost', sum(s.full.map((y) => y.depletion)), 100, 1e-9);
    wellWritten([...s.steps, ...A.sideBySide({ wells: 5, each: 12, dry: 1, seismic: 7, produced: [0.4, 0.3, 0.2, 0.1], cash: [60, 40, 25] }).steps, ...A.sideBySide({ wells: 5, each: 12, dry: 0, produced: [1], cash: [60] }).steps]);
  });
  it('energy.metrics-02: depletion, before and after the estimate falls', () => {
    const a = A.depletion({ book: 1000, reserves: 100, produced: 10 }), b = A.depletion({ book: 1000, reserves: 80, produced: 10 }), fc = A.depletion({ book: 1000, future: 400, reserves: 100, produced: 10 });
    hand('a barrel', a.perBoe, 10);
    hand('the year', a.expense, 100);
    hand('a barrel after', b.perBoe, 12.5); // 1,000 / 80
    hand('the year after', b.expense, 125);
    hand('full cost adds what is left to spend', fc.expense, 140); // 1,400 / 100 * 10
    hand('what stays on the books', fc.left, 860); // 1,000 - 140
    wellWritten([...a.steps, ...b.steps, ...fc.steps]);
  });
  it('energy.metrics-07: a pool of $3,000m under a ceiling of $2,400m', () => {
    const c = A.ceilingTest({ book: 3000, value: 2400 });
    hand('write-down', c.writeDown, 600, 1e-9);
    hand('deferred tax', c.deferredTax, 150, 1e-9);
    hand('net income', c.netIncome, -450, 1e-9);
    // The tax basis changes both sides alike, so it does not change the answer while the barrels still pay tax.
    hand('with a tax basis of $1,000m', A.ceilingTest({ book: 3000, value: 2400, basis: 1000 }).writeDown, 600, 1e-9);
    wellWritten(c.steps);
    wellWritten(A.ceilingTest({ book: 2000, value: 2400, unproved: 100 }).steps);
  });
  it('a pool whose reserves are worth less than the tax basis', () => {
    // On paper: 3,000 - 25% * 500 = 2,875 against a ceiling of 500, a gap of 2,375. Only $125m of deferred tax can come off, so 2,500 is written off and 500 is left, which is what the barrels are worth.
    const low = A.ceilingTest({ book: 3000, value: 500, basis: 2500 });
    expect(low).toMatchObject({ netBook: 2875, ceiling: 500, excess: 2375, writeDown: 2500, deferredTax: 125, netIncome: -2375 });
    // 2,850 against 2,000 is 850, and 850 / 0.75 = 1,133 would need $283m of deferred tax. There is 150.
    hand('with some deferred tax', A.ceilingTest({ book: 3000, value: 2000, basis: 2400 }).writeDown, 1000);
    // The return can deduct more than the books show, so there is no deferred tax on either side.
    expect(A.ceilingTest({ book: 3000, value: 2400, basis: 3500 })).toMatchObject({ writeDown: 600, deferredTax: 0 });
    // Whatever goes in, what is left on the books is the value of the barrels.
    expect(many('left', 100, (rng) => { const book = rng.float(500, 4000), value = rng.float(0, 4000), basis = rng.float(0, 5000), c = A.ceilingTest({ book, value, basis, tax: rng.float(0, 0.4) }); return near(c.writeDown, Math.max(0, book - value), 1e-9) ? [] : [`${book} ${value} ${basis}: ${c.writeDown}`]; })).toEqual([]);
    for (const x of [low, A.ceilingTest({ book: 3000, value: 2400, basis: 3500 }), A.ceilingTest({ book: 3000, value: 2400, tax: 0 }), A.ceilingTest({ book: 3000, value: 3000, unproved: 10, basis: 3200 })]) wellWritten(x.steps);
  });
  it('the SEC staff’s own example (Staff Accounting Bulletin topic 12)', () => {
    const c = A.ceilingTest({ book: 400_000, bookTax: 47_600, value: 272_000, unproved: 55_000 + 49_000, ceilingTax: 30_960, tax: 0.46 });
    hand('book after deferred tax', c.netBook, 352_400);
    hand('ceiling', c.ceiling, 345_040);
    hand('over it', c.excess, 7360);
    hand('write-down', c.writeDown, 13_630, 0.5); // 7,360 / 0.54 = 13,629.6
    hand('deferred tax', c.deferredTax, 6270, 0.5);
  });
  it('successful efforts looks at the cash before discounting first', () => {
    const passes = A.impairmentTest({ book: 1000, undiscounted: 1100, fair: 700 }), fails = A.impairmentTest({ book: 1000, undiscounted: 950, fair: 600 });
    hand('passes by a little', passes.writeDown, 0);
    hand('fails by a little', fails.writeDown, 400); // 1,000 - 600
    hand('net income', fails.netIncome, -300); // 400 * 0.75
    expect(passes.steps[0].say).toContain('even though a buyer would pay only $700m');
    wellWritten([...passes.steps, ...fails.steps]);
  });
  it('energy.metrics-06: oil falls $10 on ten million barrels, open and half swapped', () => {
    const open = A.priceEffects({ barrels: 10, change: -10, productionTax: 0.05 }), half = A.priceEffects({ barrels: 10, change: -10, productionTax: 0.05, hedged: 0.5 }), of = (e: A.Effects, name: string) => e.income.find((r) => r[0] === name)![1];
    hand('revenue', of(open, 'Revenue'), -100);
    hand('production tax', of(open, 'Production tax'), 5, 1e-12);
    hand('pre-tax income', open.preTax, -95, 1e-12);
    hand('income tax', of(open, 'Income tax'), 23.75, 1e-12);
    hand('net income', open.netIncome, -71.25, 1e-12);
    hand('swaps', of(half, 'Swaps'), 50, 1e-12);
    hand('pre-tax income, half swapped', half.preTax, -45, 1e-12);
    hand('net income, half swapped', half.netIncome, -33.75, 1e-12);
    const down = A.writeDownEffects(200);
    expect([down.income.at(-1)![1], ...down.balance.map((r) => r[1])]).toEqual([-150, -200, -50, -150]);
    wellWritten([...open.steps, ...half.steps, ...A.priceEffects({ barrels: 4, change: 5, productionTax: 0.07, hedged: 0.3 }).steps, ...A.priceEffects({ barrels: 4, change: 5, productionTax: 0.07 }).steps]);
  });
  it('a write-down and a dry hole through the statements', () => {
    const w = A.writeDownEffects(600), d = A.dryHoleEffects(10);
    expect(w.income.at(-1)).toEqual(['Net income', -450]);
    hand('cash adds up to nothing', sum(w.cash.slice(0, 3).map((x) => x[1])), 0);
    hand('the sheet balances', w.balance[0][1] - w.balance[1][1] - w.balance[2][1], 0); // -600 + 150 + 450
    hand('net income, successful efforts', d.successful.income.at(-1)![1], -7.5); // 10 * 0.75
    hand('cash is the same', d.successful.cash.at(-1)![1], d.full.cash.at(-1)![1]);
    hand('cash', d.full.cash.at(-1)![1], -7.5); // 2.5 - 10
    hand('the sheet balances under full cost', d.full.balance[0][1] + d.full.balance[1][1] - d.full.balance[2][1], 0); // -7.5 + 10 - 2.5
    wellWritten([...w.steps, ...d.successful.steps, ...d.full.steps]);
  });
});

describe('what always holds', () => {
  it('both methods charge the same total, and full cost never shows less early on', () => {
    expect(many('methods', 80, (rng) => {
      const n = rng.int(1, 12), raw = Array.from({ length: n }, () => rng.float(0.1, 1)), produced = raw.map((x) => x / sum(raw)), wells = rng.int(1, 20), s = A.sideBySide({ wells, each: rng.float(3, 15), dry: rng.int(0, wells), seismic: rng.float(0, 10), produced, cash: [rng.float(0, 100)] }), out = broken({ a: s.successful, b: s.full }), all = (ys: A.BookYear[]) => sum(ys.map((y) => y.exploration + y.depletion));
      if (!near(all(s.successful), all(s.full), 1e-9)) out.push('total');
      if (s.full[0].netIncome < s.successful[0].netIncome - 1e-9) out.push('first year');
      if (!near(s.successful.at(-1)!.left, 0) || !near(s.full.at(-1)!.left, 0)) out.push('left over');
      return out;
    })).toEqual([]);
  });
  it('depleting to the last barrel leaves nothing, and a ceiling above the books changes nothing', () => {
    let book = 500, left = 50;
    for (const q of [20, 15, 10, 5]) { const d = A.depletion({ book, reserves: left, produced: q }); book = d.left; left -= q; }
    expect(book).toBeCloseTo(0, 9);
    expect(many('ceiling', 60, (rng) => { const b = rng.float(100, 2000), v = rng.float(100, 2000), t = rng.float(0, 0.4), c = A.ceilingTest({ book: b, value: v, tax: t }); return [...(near(c.writeDown, Math.max(0, b - v), 1e-9) ? [] : ['write-down']), ...(near(c.netIncome, c.deferredTax - c.writeDown) ? [] : ['net income'])]; })).toEqual([]);
  });
  it('the words about each method are whole sentences', () => wellWritten(Object.values(A.METHODS).flatMap((m) => [m.dry, m.spread, m.test].map((say) => ({ label: m.name, value: 1, unit: 'num' as const, say })))));
  it('money that is still to be spent is not charged before it is on the books', () => {
    // $500m over 100m boe is $5 each, so 30m boe would carry $150m. The books hold $100m.
    const d = A.depletion({ book: 100, future: 400, reserves: 100, produced: 30 });
    expect(d).toMatchObject({ perBoe: 5, expense: 100, left: 0 });
    wellWritten(d.steps);
    expect(A.depletion({ book: 100, reserves: 100, produced: 100 })).toMatchObject({ expense: 100, left: 0 });
  });
  it('inputs that make no sense get a sentence', () => { for (const f of [() => A.depletion({ book: 1, reserves: 0, produced: 0 }), () => A.depletion({ book: 1, reserves: 1, produced: 2 }), () => A.sideBySide({ wells: 1, each: 1, dry: 2, produced: [1], cash: [1] }), () => A.sideBySide({ wells: 1, each: 1, dry: 0, produced: [0.5], cash: [1] }), () => A.writeDownEffects(0), () => A.dryHoleEffects(-1), () => A.ceilingTest({ book: -1, value: 1 })]) expect(complaint(f)).not.toBe(''); });
});
