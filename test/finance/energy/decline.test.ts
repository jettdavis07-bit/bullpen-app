/** Decline curves: answers from paper, laws that always hold, and agreement with the shale well in the interview questions. */
import { describe, expect, it } from 'vitest';
import { sum } from '~/core/num';
import * as D from '~/finance/energy/decline';
import { complaint, many, near } from '../valuation/helpers';
import { hand, wellWritten } from './hand';

const steady: D.Curve = { initial: 1000, decline: 0.3, b: 0 }, half: D.Curve = { initial: 1000, decline: 1, b: 0.5 }, harmonic: D.Curve = { initial: 1000, decline: 1, b: 1 };

describe('by hand', () => {
  it('a well that falls by the same share every year', () => {
    hand('rate after two years', D.rateAt(steady, 2), 548.81, 0.005); // 1,000 * e^-0.6 = 1,000 * 0.548812
    hand('barrels in two years', D.cumulative(steady, 2), 548_945, 10); // (1,000 - 548.812) / 0.3 = 1,503.96 barrel-years a day, * 365 = 548,945
    expect(D.declineAt(steady, 7)).toBe(0.3);
  });
  it('a well whose fall gets gentler', () => {
    hand('rate after two years, b of 0.5', D.rateAt(half, 2), 250, 1e-9); // 1,000 / (1 + 0.5 * 1 * 2)^2 = 1,000 / 4
    hand('barrels in two years, b of 0.5', D.cumulative(half, 2), 365_000, 1e-6); // 1,000 * 365 / (0.5 * 1) * (1 - 0.25^0.5) = 730,000 * 0.5
    hand('its decline by then', D.declineAt(half, 2), 0.5); // 1 / (1 + 0.5 * 1 * 2)
    hand('rate after four years, b of 1', D.rateAt(harmonic, 4), 200, 1e-9); // 1,000 / (1 + 4)
    hand('barrels in four years, b of 1', D.cumulative(harmonic, 4), 587_445, 1); // 365,000 * ln 5 = 365,000 * 1.609438
  });
  it('a well whose decline settles', () => {
    const c = { ...harmonic, terminal: 0.1 };
    hand('when it settles', D.switchTime(c), 9); // the decline is 1 / (1 + t), which is a tenth after 9 years
    hand('rate at that point', D.rateAt(c, 9), 100, 1e-9); // 1,000 / 10
    hand('rate five years later', D.rateAt(c, 14), 60.653, 0.001); // 100 * e^-0.5 = 100 * 0.606531
    hand('barrels in those five years', D.cumulative(c, 14) - D.cumulative(c, 9), 143_616, 5); // (100 - 60.653) / 0.1 * 365 = 393.47 * 365
    hand('years to 50 barrels a day', D.timeToRate(c, 50), 9 + 6.931, 0.001); // 100 halves in ln 2 / 0.1 = 6.931 years
  });
  it('one decline said three ways', () => {
    hand('30% gone in a year, as a nominal rate', D.nominal(0.3), 0.35667, 0.00001); // -ln 0.7
    hand('10% nominal, as what is gone', D.effective(0.1), 0.09516, 0.00001); // 1 - e^-0.1
    hand('65% gone in a year with b of 1', D.nominal(0.65, 1), 1.857143, 1e-6); // 1 / 0.35 - 1 = 13 / 7
    hand('and if it never eased', D.tangent(13 / 7), 0.84388, 0.00001); // 1 - e^-1.857143 = 1 - 0.156118
    hand('75% gone with b of 0.5', D.nominal(0.75, 0.5), 2, 1e-9); // (0.25^-0.5 - 1) / 0.5 = (2 - 1) / 0.5
  });
  it('when a well stops paying, and what it made by then', () => {
    const e = D.economicLimit({ fixed: 15_000, margin: 50 });
    hand('barrels a month', e.aMonth, 300); // $15,000 / $50, as in energy.reserves-06
    hand('barrels a day', e.aDay, 9.863, 0.001); // 300 * 12 / 365
    hand('at $30 a barrel', D.economicLimit({ fixed: 15_000, margin: 30 }).aMonth, 500, 1e-9);
    const r = D.eur({ initial: 1000, decline: 0.5, b: 0 }, { limit: 10 });
    hand('EUR', r.volume, 722_700, 1e-6); // (1,000 - 10) / 0.5 * 365
    hand('years', r.years, 9.2103, 0.0001); // ln 100 / 0.5
    expect(r.by).toBe('limit');
    expect(D.eur(steady, { limit: 10, years: 5 })).toMatchObject({ by: 'years', years: 5 });
    // It loses 90% a year, so 1,000 barrels a day are 10 after exactly two years, which is also the last day of the forecast. The limit is what stops it.
    expect(D.eur({ initial: 1000, decline: Math.LN10, b: 0 }, { limit: 10, years: 2 })).toMatchObject({ by: 'limit', years: 2 });
    expect(D.eur({ initial: 10, decline: 0.5, b: 0 }, { limit: 10 })).toMatchObject({ volume: 0, years: 0 });
  });
  it('two wells a month', () => {
    const one = D.monthly(steady, 3).map((m) => m.volume);
    const all = D.program(steady, [2, 0, 1], 3);
    expect(all).toEqual([2 * one[0], 2 * one[1], 2 * one[2] + one[0]].map((x) => expect.closeTo(x, 6)));
  });
});

describe('the shale well in the interview questions', () => {
  const well = D.curveFrom({ initial: 1000, firstYear: 0.65, b: 1 });
  it('energy.decline-01: 350, 212, 152 and 119 barrels a day, 206,000 in a year and 458,000 in five', () => {
    expect([1, 2, 3, 4].map((t) => Math.round(D.rateAt(well, t)))).toEqual([350, 212, 152, 119]);
    expect([1, 5].map((t) => Math.round(D.cumulative(well, t) / 1000))).toEqual([206, 458]);
  });
  it('energy.decline-04: a company that stops drilling is at 62, 47 and 38', () => {
    const p = D.afterDrillingStops({ curve: well, years: 5 });
    expect(p.left.map((x) => Math.round(x * 100))).toEqual([62, 47, 38]);
    expect(p.lost.map((x) => Math.round(x * 100))).toEqual([38, 25, 19]);
    wellWritten(p.steps);
  });
});

describe('what always holds', () => {
  const some = (rng: { float(a: number, b: number): number; chance(p: number): boolean }): D.Curve => { const decline = rng.float(0.2, 4); return { initial: rng.float(50, 3000), decline, b: rng.float(0, 1.6), ...(rng.chance(0.5) ? { terminal: rng.float(0.03, 0.15) } : {}) }; };
  it('b close to zero is exponential, and b close to one is harmonic', () => {
    for (const t of [0.5, 3, 20]) {
      for (const [b, end] of [[1e-7, 0], [1 - 1e-7, 1], [1 + 1e-7, 1]] as const) {
        expect(D.rateAt({ ...harmonic, b }, t) / D.rateAt({ ...harmonic, b: end }, t)).toBeCloseTo(1, 4);
        expect(D.cumulative({ ...harmonic, b }, t) / D.cumulative({ ...harmonic, b: end }, t)).toBeCloseTo(1, 5);
      }
    }
  });
  it('the months add up to the area, and the area is the rate added up in small steps', () => {
    expect(many('area', 40, (rng) => {
      const c = some(rng), months = rng.int(1, 120), rows = D.monthly(c, months), n = 40_000;
      let slow = 0;
      for (let i = 0; i < n; i++) slow += D.rateAt(c, ((i + 0.5) / n) * (months / 12));
      slow *= (months / 12 / n) * 365;
      return [...(near(sum(rows.map((r) => r.volume)), D.cumulative(c, months / 12), 1e-9) ? [] : ['months']), ...(near(slow, rows[months - 1].cumulative, 2e-4) ? [] : [`${slow} against ${rows[months - 1].cumulative}`])];
    })).toEqual([]);
  });
  it('the decline is the slope of the curve, and it never eases below the final one', () => {
    expect(many('slope', 60, (rng) => {
      const c = some(rng), t = rng.float(0.01, 40), h = 1e-5, slope = -(Math.log(D.rateAt(c, t + h)) - Math.log(D.rateAt(c, t - h))) / (2 * h);
      return [...(near(slope, D.declineAt(c, t), 1e-4) ? [] : [`${slope} against ${D.declineAt(c, t)}`]), ...(D.declineAt(c, t) >= (c.terminal ?? 0) - 1e-12 ? [] : ['below the final decline'])];
    })).toEqual([]);
  });
  it('EUR rises with b, and falls when the well stops earlier or settles at a steeper decline', () => {
    const at = (b: number, limit = 5, terminal = 0.08) => D.eur({ initial: 1000, decline: 1.5, b, terminal }, { limit }).volume, bs = [0, 0.3, 0.6, 0.9, 1, 1.2, 1.5].map((b) => at(b));
    expect(bs).toEqual([...bs].sort((x, y) => x - y));
    expect(new Set(bs).size).toBe(bs.length);
    expect(at(1, 20)).toBeLessThan(at(1, 5));
    expect(at(1, 5, 0.15)).toBeLessThan(at(1, 5, 0.05));
  });
  it('effective and nominal undo each other, the secant is what is really gone, and the tangent is never less', () => {
    expect(many('rates', 80, (rng) => {
      const gone = rng.float(0.01, 0.95), b = rng.pick([0, rng.float(0, 2)]), n = D.nominal(gone, b), c = { initial: 100, decline: n, b };
      return [...(near(D.effective(n, b), gone) ? [] : ['round trip']), ...(near(1 - D.rateAt(c, 1) / 100, gone) ? [] : ['one year later']), ...(D.tangent(n) >= gone - 1e-12 ? [] : ['tangent below secant'])];
    })).toEqual([]);
  });
  it('the time to a rate is when the curve has that rate', () => {
    expect(many('time', 60, (rng) => { const c = some(rng), rate = c.initial * rng.float(0.01, 0.99), t = D.timeToRate(c, rate)!; return near(D.rateAt(c, t), rate, 1e-7) ? [] : [`${D.rateAt(c, t)} and not ${rate}`]; })).toEqual([]);
    expect(D.timeToRate(harmonic, 2000)).toBe(0);
    expect(D.timeToRate(harmonic, 0)).toBeNull();
  });
  it('a fitted curve gives back its first month and its EUR', () => {
    expect(many('fit', 40, (rng) => {
      const firstMonth = rng.float(300, 1500), want = firstMonth * rng.float(250, 900), end = { limit: 5 }, c = D.fitCurve({ firstMonth, eur: want, b: rng.float(0, 1.3), terminal: 0.07 }, end);
      return c === null ? ['no curve'] : [...(near(D.monthly(c, 1)[0].rate, firstMonth, 1e-7) ? [] : ['first month']), ...(near(D.eur(c, end).volume, want, 1e-6) ? [] : ['EUR'])];
    })).toEqual([]);
    expect(D.fitCurve({ firstMonth: 1000, eur: 10_000, b: 1 })).toBeNull(); // the first month alone is 30,000
  });
});

describe('words', () => {
  it('the working reads well and adds up', () => {
    for (const c of [steady, half, harmonic, { ...harmonic, terminal: 0.1 }, { initial: 1400, decline: 2.2, b: 1.2, terminal: 0.07 }, { initial: 60, decline: 0.08, b: 0 }]) {
      for (const t of [0.5, 1, 4, 30]) { wellWritten(D.working.rate(c, t), `rate ${JSON.stringify(c)} at ${t}`); wellWritten(D.working.volume(c, t), `volume ${JSON.stringify(c)} at ${t}`); }
      wellWritten(D.working.rates(c.decline, c.b));
      wellWritten(D.eur(c, { limit: 12 }).steps);
    }
    wellWritten(D.economicLimit({ fixed: 15_000, margin: 42.5 }).steps);
  });
  it('the last line of the working is the answer', () => {
    const c = { ...harmonic, terminal: 0.1 };
    expect(D.working.rate(c, 14).at(-1)!.value).toBeCloseTo(D.rateAt(c, 14), 9);
    expect(D.working.volume(c, 14).at(-1)!.value).toBeCloseTo(D.cumulative(c, 14), 6);
    expect(D.eur(c).steps.at(-1)).toMatchObject({ label: 'EUR', value: expect.closeTo(D.cumulative(c, 50), 6) });
  });
  it('inputs that make no sense get a sentence', () => {
    for (const f of [() => D.rateAt({ initial: 0, decline: 1, b: 1 }, 1), () => D.rateAt(steady, -1), () => D.rateAt({ ...steady, b: 3 }, 1), () => D.switchTime({ ...harmonic, terminal: 2 }), () => D.nominal(1), () => D.monthly(steady, 0), () => D.eur(steady, { years: 0 }), () => D.economicLimit({ fixed: 0, margin: 1 })]) expect(complaint(f)).not.toBe('');
  });
  it('the chart starts at the first rate', () => {
    const chart = D.curveChart([{ name: 'Shale well', curve: harmonic }], 24);
    expect(chart).toMatchObject({ kind: 'line', series: [{ name: 'Shale well' }] });
    if (chart.kind === 'line') { expect(chart.series[0].values[0]).toBe(1000); expect(chart.series[0].values).toHaveLength(chart.x.length); }
  });
});
