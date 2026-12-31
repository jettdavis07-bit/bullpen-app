import { describe, expect, it } from 'vitest';
import type { Rng } from '~/core/rng';
import { sum } from '~/core/num';
import { runDcf, sensitivity, type DcfInput } from '~/finance/dcf';
import { footballField, fromGrid, fromRange, type Method } from '~/finance/field';
import { applyMultiple, applyPremium } from '~/finance/multiples';
import { badWorking, broken, complaint, many, near, sentences } from './helpers';

const comps: Method = { label: 'Comps, 7x to 9x', low: 28, high: 36 }, deals: Method = { label: 'Past deals, 8.5x to 10.5x', low: 34, high: 42 }, dcf: Method = { label: 'DCF', low: 32, high: 44 };

describe('the football field', () => {
  it('three methods by hand: they overlap from $34 to $36', () => {
    const f = footballField([comps, deals, dcf], { against: { value: 30 } });
    expect(f.overlap).toEqual({ low: 34, high: 36, by: ['Comps', 'Past deals', 'DCF'], apart: [] });
    expect(f.rows.map((r) => r.mid)).toEqual([32, 38, 38]);
    expect(f.point).toBeCloseTo(36, 12); // 108 / 3
    expect(f.premium).toBeCloseTo(0.2, 12); // 36 against 30
    expect(f.rows.map((r) => r.sits)).toEqual(['inside', 'below', 'below']);
    expect(f.say).toBe('All 3 methods overlap from $34.00 to $36.00, so start there. Today’s price of $30.00 is inside the range for Comps, and below the ranges for Past deals and DCF.');
  });
  it('half on comps and a quarter on each of the others comes to $35, and the range to $30.50 to $39.50', () => {
    const f = footballField([{ ...comps, weight: 2 }, deals, dcf]);
    expect(f.point).toBeCloseTo(35, 12); // 16 + 9.5 + 9.5
    expect([f.low, f.high]).toEqual([expect.closeTo(30.5, 12), expect.closeTo(39.5, 12)]); // 14 + 8.5 + 8, and 18 + 10.5 + 11
    expect(f.steps[3].math).toBe('50% * $32.00 + 25% * $38.00 + 25% * $38.00 = $35.00');
    expect(footballField([{ ...comps, weight: 50 }, { ...deals, weight: 25 }, { ...dcf, weight: 25 }]).point).toBeCloseTo(35, 12);
  });
  it('a method with no weight is on the chart and nowhere in the answer', () => {
    const plain = footballField([comps, deals, dcf]), more = footballField([comps, deals, dcf, { label: '52-week range', low: 10, high: 20, weight: 0 }], { against: { value: 15 } });
    expect(more.chart.rows).toHaveLength(4);
    expect([more.point, more.low, more.high, more.overlap]).toEqual([plain.point, plain.low, plain.high, plain.overlap]);
    expect(more.steps.filter((s) => s.label === '52-week range')).toEqual([]);
    expect(more.rows[3].sits).toBe('inside');
    // The one that does not count is on the chart next to them, so not every method has the same weight
    expect([plain, more].map((f) => f.steps[3].say.split(', so')[0])).toEqual(['All of the methods have the same weight here', 'The methods that count have the same weight here']);
  });
  it('takes the terms from the rows when all of them say the same, and refuses a mix', () => {
    const ev = [comps, deals].map((m) => ({ ...m, of: 'ev' as const }));
    expect(footballField(ev).say).toBe('Both methods overlap from $34m to $36m, so start there.');
    expect(footballField(ev).chart.unit).toBe('usdm');
    expect(footballField(ev).steps[2].unit).toBe('usdm');
    for (const [rows, of] of [[[comps, ev[1]], undefined], [ev, 'price'], [[ev[0], { ...deals, of: 'equity' }], undefined]] as [Method[], 'price' | undefined][]) expect(() => footballField(rows, { of })).toThrow('Every method has to be in the same terms, such as dollars per share.');
  });
  it('names the method that stands apart, and says when the answer lands outside the agreement', () => {
    const f = footballField([comps, deals, { ...dcf, low: 50, high: 60, mid: 53 }]);
    expect(f.overlap).toEqual({ low: 34, high: 36, by: ['Comps', 'Past deals'], apart: ['DCF'] });
    expect(f.point).toBeCloseTo((32 + 38 + 53) / 3, 12);
    expect(f.say).toBe('Comps and Past deals overlap from $34.00 to $36.00, so start there. Find out why the range for DCF is somewhere else.');
    expect(f.steps[3].say).toContain('above the range where the methods overlap');
  });
  it('says so when nothing agrees, and when two only touch', () => {
    const none = footballField([{ label: 'Comps', low: 10, high: 12 }, { label: 'DCF', low: 14, high: 16 }]);
    expect(none.overlap).toBeNull();
    expect(none.say).toContain('No two methods agree');
    const touch = footballField([{ label: 'Comps', low: 10, high: 20 }, { label: 'DCF', low: 20, high: 30 }]);
    expect(touch.overlap).toMatchObject({ low: 20, high: 20 });
    expect(touch.say).toBe('Both methods meet at $20.00, so start there.');
    expect(footballField([comps]).overlap).toBeNull();
    expect(footballField([comps], { against: { value: 20 } }).say).toBe('Only one method counts here, so no other method backs it up. Today’s price of $20.00 is below the range for Comps.');
  });
  it('speaks of the methods that count when one on the chart does not', () => {
    // B lies across A and does not count, so the sentence cannot be about all of the methods.
    const range = (label: string, low: number, high: number, weight = 1): Method => ({ label, low, high, weight });
    expect(footballField([range('A', 40, 50), range('B', 30, 60, 0), range('C', 0, 5)]).say).toBe('No two of the methods that count agree on any number. Find out why before you show this to anyone.');
    expect(footballField([range('A', 90, 100), range('B', 50, 80, 0), range('C', 70, 90), range('D', 90, 100)]).say).toBe('All 3 methods that count meet at $90.00, so start there.');
    expect(footballField([range('A', 30, 40), range('B', 35, 50), range('52-week range', 10, 20, 0)], { against: { value: 15 } }).say).toBe('Both methods that count overlap from $35.00 to $40.00, so start there. Today’s price of $15.00 is inside the range for the last 52 weeks, and below the ranges for A and B.');
    expect(footballField([range('A', 30, 40), range('B', 35, 50), range('C', 60, 70), range('D', 80, 90)]).say).toBe('A and B overlap from $35.00 to $40.00, so start there. Find out why the ranges for C and D are somewhere else.');
  });
  it('when two ranges tie, weight decides, and then width', () => {
    const pairs: Method[] = [{ label: 'A', low: 10, high: 20 }, { label: 'B', low: 15, high: 25 }, { label: 'C', low: 40, high: 60 }, { label: 'D', low: 45, high: 65 }];
    expect(footballField(pairs).overlap).toMatchObject({ low: 45, high: 60 }); // 15 wide against 5
    expect(footballField([{ ...pairs[0], weight: 3 }, ...pairs.slice(1)]).overlap).toMatchObject({ low: 15, high: 20 });
  });

  const random = (rng: Rng): Method[] => Array.from({ length: rng.int(1, 6) }, (_, i) => { const low = rng.step(5, 60, 0.25), high = low + rng.step(0, 25, 0.25); return { label: `Method ${i + 1}, a note`, low, high, weight: rng.pick([1, 1, 1, 2, 0.5, i ? 0 : 1]), ...(rng.chance(0.3) ? { mid: low + (high - low) * rng.float(0, 1) } : {}) }; });
  it('no price is inside more methods than the overlap is, checked cent by cent', () => {
    expect(many('field', 80, (rng) => {
      const ms = random(rng), f = footballField(ms), counted = ms.filter((m) => m.weight! > 0), out: string[] = [];
      const cover = (p: number) => counted.filter((m) => m.low <= p && p <= m.high).length;
      let most = 0;
      for (let p = 0; p <= 9000; p += 25) most = Math.max(most, cover(p / 100));
      if (most !== (f.overlap?.by.length ?? 1)) out.push(`${most} cover one price and the overlap has ${f.overlap?.by.length}`);
      if (f.overlap && (cover(f.overlap.low) !== most || cover(f.overlap.high) !== most || cover(f.overlap.high + 0.01) === most && !ms.some((m) => m.low > f.overlap!.high && m.low <= f.overlap!.high + 0.01))) out.push('the ends are wrong');
      const total = sum(counted.map((m) => m.weight!)), point = sum(counted.map((m) => (m.weight! / total) * (m.mid ?? (m.low + m.high) / 2)));
      if (!near(point, f.point) || f.point < f.low - 1e-9 || f.point > f.high + 1e-9) out.push(`the answer is ${f.point} against ${point}`);
      if (!near(sum(f.rows.map((r) => r.share)), 1)) out.push('the weights do not add up');
      return out;
    })).toEqual([]);
  });
  it('writes clean sentences', () => {
    expect(many('words', 150, (rng) => {
      const of = rng.pick(['price', 'equity', 'ev'] as const), f = footballField(random(rng), { of, against: rng.chance(0.7) ? { value: rng.step(5, 80, 0.5), ...(rng.chance(0.5) ? { label: 'The offer' } : {}) } : undefined });
      return [...badWorking(f.steps), ...sentences([f.say]), ...broken(f)];
    })).toEqual([]);
  });
  it('says in plain words what it cannot do', () => {
    const bad: (() => unknown)[] = [() => footballField([]), () => footballField([{ label: 'DCF', low: 20, high: 10 }]), () => footballField([{ label: 'DCF', low: 10, high: 20, mid: 25 }]), () => footballField([{ label: 'DCF', low: 10, high: NaN }]), () => footballField([{ ...comps, weight: -1 }]), () => footballField([{ ...comps, weight: 0 }]), () => footballField([comps, { ...dcf, of: 'ev' }]), () => footballField([comps], { against: { value: 0 } })];
    for (const f of bad) complaint(f);
  });
});

describe('from the other engines', () => {
  const claims = { debt: 300, cash: 50 }, stack = { basicShares: 40, options: [{ count: 4, strike: 10 }] };
  const input: DcfInput = { forecast: { revenue: 1000, years: 5, growth: [0.08, 0.07, 0.06, 0.05, 0.04], ebitMargin: [0.12], da: [0.04], capex: [0.05], workingCapital: [0.1], tax: 0.25 }, rate: 0.1, terminal: { use: 'growth', growth: 0.025 }, claims, stack };
  const grid = sensitivity(input, 'rate', [0.09, 0.095, 0.1, 0.105, 0.11], 'terminalGrowth', [0.015, 0.02, 0.025, 0.03, 0.035]);
  it('takes multiples, premiums and a DCF table as they come', () => {
    const f = footballField([fromRange(applyMultiple('ebitda', 170, { low: 7, high: 9 }, { claims, stack })), fromRange(applyPremium(22, { low: 0.2, high: 0.4 }, { claims, stack })), fromGrid(grid, { reach: 1, weight: 2 })], { against: { value: 22 } });
    // 7 * 170 - 250 = 940. With 4m options at $10 that is (940 + 40) / 44 = $22.27. At 9x it is (1,280 + 40) / 44 = $30.
    expect(f.rows[0].low).toBeCloseTo(980 / 44, 9);
    expect(f.rows[0].high).toBeCloseTo(30, 9);
    expect([f.rows[1].low, f.rows[1].high]).toEqual([expect.closeTo(26.4, 9), expect.closeTo(30.8, 9)]);
    expect(f.rows[2].mid).toBeCloseTo(runDcf(input).price!, 9);
    expect(f.rows.map((r) => r.share)).toEqual([0.25, 0.25, 0.5]);
    expect(f.rows.map((r) => r.name)).toEqual(['EV/EBITDA', 'Premiums paid', 'DCF']);
  });
  it('a DCF row runs over the whole table, or only close to the middle', () => {
    const all = fromGrid(grid), close = fromGrid(grid, { reach: 1 }), cells = grid.values.flat() as number[];
    expect([all.low, all.high]).toEqual([Math.min(...cells), Math.max(...cells)]);
    expect(all.low).toBe(grid.values[4][0]); // the highest rate with the lowest growth
    expect([close.low, close.high]).toEqual([grid.values[3][1], grid.values[1][3]]);
  });
  it('skips cells with no answer, and complains when there is no price to take', () => {
    const wild = sensitivity(input, 'rate', [0.03, 0.1], 'terminalGrowth', [0.025, 0.035]);
    expect(wild.values[0][1]).toBeNull();
    expect(Number.isFinite(fromGrid(wild).high)).toBe(true);
    complaint(() => fromGrid(sensitivity(input, 'rate', [0.03], 'terminalGrowth', [0.035, 0.04])));
    complaint(() => fromRange(applyMultiple('ebitda', 170, { low: 7, high: 9 }, { claims })));
    expect(fromRange(applyMultiple('ebitda', 170, { low: 7, high: 9 }, { claims }), 'equity')).toMatchObject({ low: 940, high: 1280 });
  });
});
