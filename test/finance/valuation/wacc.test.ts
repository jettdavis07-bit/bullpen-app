import { describe, expect, it } from 'vitest';
import { afterTax, capm, costOfEquity, peerBeta, relever, unlever, wacc, waccCurve, type Peer } from '~/finance/wacc';
import { badWorking, broken, complaint, many, near, sentences } from './helpers';

describe('cost of equity', () => {
  it('follows CAPM', () => {
    expect(costOfEquity({ riskFree: 0.04, beta: 1.2, premium: 0.05 })).toBeCloseTo(0.1, 12); // 4% + 6%
    expect(capm({ riskFree: 0.04, beta: 1.2, premium: 0.05, size: 0.01 }).value).toBeCloseTo(0.11, 12);
    expect(capm({ riskFree: 0.045, beta: 0, premium: 0.05 }).value).toBe(0.045); // no market risk earns the risk-free rate
    expect(capm({ riskFree: 0.045, beta: 1, premium: 0.055 }).value).toBeCloseTo(0.1, 12); // the market itself
    expect(capm({ riskFree: 0.04, beta: 1.2, premium: 0.05, size: 0.01 }).steps[1].math).toBe('4% + 6% + 1% = 11%');
  });
});

describe('betas', () => {
  it('unlevers and relevers by hand', () => {
    const l = { debt: 50, equity: 100, tax: 0.25 };
    expect(unlever(1.2, l)).toBeCloseTo(0.872727, 6); // 1.2 / 1.375
    expect(relever(1.2 / 1.375, { debt: 100, equity: 100, tax: 0.25 })).toBeCloseTo(1.527273, 6); // times 1.75
    expect(unlever(1.2, { ...l, debtBeta: 0.2 })).toBeCloseTo(0.927273, 6); // (1.2 + 0.375 * 0.2) / 1.375
    expect(unlever(1.2, { ...l, preferred: 10 })).toBeCloseTo(0.813559, 6); // 1.2 / 1.475: a preferred dividend saves no tax
    expect(unlever(0.9, { debt: 0, equity: 100, tax: 0.25 })).toBe(0.9);
  });
  it('comes back to where it started', () => {
    expect(many('betas', 300, (rng) => {
      const l = { debt: rng.float(0, 500), equity: rng.float(50, 500), preferred: rng.float(0, 50), tax: rng.float(0, 0.4), debtBeta: rng.float(0, 0.3) }, b = rng.float(0.2, 3);
      return near(relever(unlever(b, l), l), b, 1e-10) && unlever(b, l) <= Math.max(b, 0.3) + 1e-12 ? [] : [`${b}`];
    })).toEqual([]);
  });
  it('takes the middle peer and gives it the target’s debt', () => {
    const peers: Peer[] = [{ name: 'Alder Tool', beta: 1.1, debt: 25, equity: 100, tax: 0.25 }, { name: 'Dover Controls', beta: 1.4, debt: 50, equity: 100, tax: 0.25 }, { name: 'Linden Fasteners', beta: 0.9, debt: 0, equity: 100, tax: 0.25 }];
    const r = peerBeta(peers, { debt: 40, equity: 100, tax: 0.25 });
    expect(r.peers.map((p) => p.unlevered)).toEqual([expect.closeTo(0.926316, 6), expect.closeTo(1.018182, 6), expect.closeTo(0.9, 9)]);
    expect(r.median).toBeCloseTo(0.926316, 6);
    expect(r.mean).toBeCloseTo(0.948166, 6);
    expect(r.beta).toBeCloseTo(1.204211, 6); // 0.926316 * 1.3
    expect(r.steps.map((s) => s.label)).toEqual(['Alder Tool', 'Dover Controls', 'Linden Fasteners', 'Median', 'Beta for the target']);
    expect(r.steps[0].math).toBe('1.1 / (1 + (1 - 25%) * 25%) = 0.93');
    expect(r.steps[4].math).toBe('0.93 * (1 + (1 - 25%) * 40%) = 1.2');
  });
});

describe('WACC', () => {
  it('weights each cost by hand', () => {
    expect(afterTax(0.06, 0.25)).toBeCloseTo(0.045, 12);
    const two = wacc({ equity: 600, debt: 400, costOfEquity: 0.1, costOfDebt: 0.06, tax: 0.25 });
    expect(two.value).toBeCloseTo(0.078, 12); // 6% + 1.8%
    expect(two.steps.map((s) => s.math)).toEqual(['60% * 10% = 6%', '40% * 6% * (1 - 25%) = 1.8%', '6% + 1.8% = 7.8%']);
    const three = wacc({ equity: 600, debt: 300, preferred: 100, costOfEquity: 0.12, costOfDebt: 0.08, costOfPreferred: 0.09, tax: 0.25 });
    expect(three.value).toBeCloseTo(0.099, 12); // 7.2% + 1.8% + 0.9%
    expect(three.parts.map((p) => p.weight)).toEqual([0.6, 0.3, 0.1]);
    expect(wacc({ equity: 100, debt: 0, costOfEquity: 0.09, costOfDebt: 0.05, tax: 0.25 }).value).toBeCloseTo(0.09, 12);
  });
  it('sits between the cheapest and the dearest money', () => {
    expect(many('between', 300, (rng) => {
      const i = { equity: rng.float(1, 900), debt: rng.float(0, 900), preferred: rng.float(0, 200), costOfEquity: rng.float(0.06, 0.2), costOfDebt: rng.float(0.02, 0.12), costOfPreferred: rng.float(0.04, 0.12), tax: rng.float(0, 0.4) }, w = wacc(i), costs = w.parts.map((p) => p.cost);
      return w.value >= Math.min(...costs) - 1e-12 && w.value <= Math.max(...costs) + 1e-12 && near(w.parts.reduce((a, p) => a + p.weight, 0), 1) ? [] : [`${w.value}`];
    })).toEqual([]);
  });
});

describe('WACC against debt', () => {
  const usual = { unleveredBeta: 1, riskFree: 0.045, premium: 0.05, tax: 0.25 };
  it('is U-shaped, with the bottom somewhere sensible', () => {
    const { points, lowest, say } = waccCurve(usual), at = points.indexOf(lowest);
    expect(points[0]).toMatchObject({ debtShare: 0, beta: 1, costOfEquity: expect.closeTo(0.095, 9), wacc: expect.closeTo(0.095, 9) });
    expect(lowest.debtShare).toBeGreaterThan(0.2);
    expect(lowest.debtShare).toBeLessThan(0.45);
    points.forEach((p, i) => { if (i && i <= at) expect(p.wacc).toBeLessThan(points[i - 1].wacc); if (i > at) expect(p.wacc).toBeGreaterThan(points[i - 1].wacc); });
    points.forEach((p, i) => { if (i) { expect(p.costOfEquity).toBeGreaterThan(points[i - 1].costOfEquity); expect(p.costOfDebt).toBeGreaterThan(points[i - 1].costOfDebt); } });
    expect(say).toMatch(/bottoms out at 9\.\d+% with 30% debt|bottoms out at 9\.\d+% with 35% debt/);
  });
  it('agrees with the formula multiplied out', () => {
    // With Hamada’s betas, WACC is the unlevered cost times (1 - tax * debt), plus the after-tax spread on the debt.
    expect(many('curve', 100, (rng) => {
      const i = { unleveredBeta: rng.float(0.3, 2), riskFree: rng.float(0.01, 0.06), premium: rng.float(0.03, 0.08), size: rng.float(0, 0.03), tax: rng.float(0, 0.4) }, a = rng.float(0, 0.03), b = rng.float(0, 0.1), spread = (d: number) => a + b * d ** 3;
      return waccCurve({ ...i, spread }).points.flatMap((p) => { const d = p.debtShare, want = (i.riskFree + i.unleveredBeta * i.premium) * (1 - i.tax * d) + i.size * (1 - d) + d * (1 - i.tax) * spread(d); return near(p.wacc, want, 1e-10) ? [] : [`${p.wacc} and ${want}`]; });
    })).toEqual([]);
  });
  it('is flat when there is no tax and lenders ask for nothing extra', () => {
    for (const p of waccCurve({ ...usual, tax: 0, spread: () => 0 }).points) expect(p.wacc).toBeCloseTo(0.095, 12);
  });
  it('says what it sees at either end', () => {
    expect(waccCurve({ ...usual, spread: () => 0.2 }).say).toMatch(/never helps/);
    expect(waccCurve({ ...usual, spread: () => 0 }).say).toMatch(/still lowers/);
  });
  it('says no more than the list it was given can show', () => {
    const list = (debtShares: number[], more = {}) => waccCurve({ ...usual, ...more, debtShares }), order = list([0.6, 0, 0.3]);
    expect(order.points.map((p) => p.debtShare)).toEqual([0, 0.3, 0.6]);
    expect(order.say).toBe(list([0, 0.3, 0.6]).say);
    expect(list([0.4, 0.5, 0.6]).say).toMatch(/^WACC is lowest with the least debt on this list, 9\.\d+% at 40%\. More than that raises it\.$/);
    expect(list([0.4]).say).toMatch(/^WACC is 9\.\d+% with 40% debt\.$/);
    expect(list([0, 0.5, 0.9], { tax: 0, spread: () => 0 }).say).toBe('WACC is 9.5% at every mix here. What cheap debt saves, shareholders take back by asking for more.');
  });
});

describe('preferred stock', () => {
  it('adds to the risk of the shares like debt does, and the words say so', () => {
    const plain = { beta: 0.9, equity: 900, debt: 0, tax: 0.25 }, say = (target: { debt: number; preferred?: number }, ...more: Partial<Peer>[]) => peerBeta(more.map((m, k) => ({ ...plain, name: `Peer ${k + 1}`, ...m })), { equity: 900, tax: 0.25, ...target }).steps.map((s) => s.say);
    expect(say({ debt: 0, preferred: 90 }, { preferred: 100 }, { preferred: 100, debt: 300 }, {})).toEqual([
      'Peer 1 has no debt, but preferred stock worth 11.11% of its equity. Taking that out leaves the risk of the business: 0.81.',
      'Peer 2 has debt worth 33.33% and preferred stock worth 11.11% of its equity. Taking both out leaves the risk of the business: 0.66.',
      'Peer 3 has no debt, so its beta of 0.9 is already the risk of the business.',
      'Take the middle of the 3 unlevered betas, so that one odd peer cannot pull the answer.',
      'The target has no debt, but preferred stock worth 10% of its equity, so that goes back in.',
    ]);
    expect(say({ debt: 300, preferred: 90 }, {}, {}).slice(-2)).toEqual(['With only two peers the middle is their average, and one odd peer still pulls it. Look for more.', 'The target has debt worth 33.33% and preferred stock worth 10% of its equity, so both go back in.']);
  });
  it('has to have a cost', () => {
    expect(complaint(() => wacc({ equity: 500, debt: 300, preferred: 200, costOfEquity: 0.12, costOfDebt: 0.06, tax: 0.25 }))).toBe('Preferred stock is not free. Say what it costs.');
  });
});

describe('the edges and the words', () => {
  it('stays finite and writes cleanly', () => {
    expect(many('any', 150, (rng) => {
      const peers: Peer[] = Array.from({ length: rng.int(1, 6) }, (_, k) => ({ name: `Peer ${k + 1}`, beta: rng.float(0.2, 2.5), debt: rng.chance(0.2) ? 0 : rng.float(0, 500), equity: rng.float(20, 900), preferred: rng.chance(0.2) ? 40 : undefined, tax: rng.pick([0.2, 0.25]), debtBeta: rng.chance(0.3) ? 0.2 : undefined }));
      const p = peerBeta(peers, { debt: rng.chance(0.2) ? 0 : rng.float(0, 500), equity: rng.float(50, 900), tax: 0.25, debtBeta: rng.chance(0.3) ? 0.2 : undefined }), w = wacc({ equity: rng.float(1, 900), debt: rng.float(0, 900), preferred: rng.chance(0.3) ? 50 : 0, costOfEquity: 0.1, costOfDebt: 0.06, costOfPreferred: 0.07, tax: 0.25 });
      const c = capm({ riskFree: rng.float(0, 0.08), beta: rng.float(-0.5, 3), premium: rng.float(0.03, 0.08), size: rng.chance(0.5) ? 0.02 : undefined }), curve = waccCurve({ unleveredBeta: rng.float(0.2, 2), riskFree: 0.04, premium: 0.05, tax: rng.float(0, 0.4) });
      return [...broken([p, w, c, curve]), ...badWorking([...p.steps, ...w.steps, ...c.steps]), ...sentences([curve.say, ...w.parts.map((x) => x.why)])];
    })).toEqual([]);
  });
  it('complains in plain words', () => {
    complaint(() => unlever(1, { debt: 10, equity: 0, tax: 0.25 }));
    complaint(() => unlever(1, { debt: 10, equity: 5, tax: 1 }));
    complaint(() => peerBeta([], { debt: 0, equity: 1, tax: 0.25 }));
    complaint(() => wacc({ equity: 0, debt: 0, costOfEquity: 0.1, costOfDebt: 0.05, tax: 0.25 }));
    complaint(() => wacc({ equity: 100, debt: -1, costOfEquity: 0.1, costOfDebt: 0.05, tax: 0.25 }));
    complaint(() => capm({ riskFree: NaN, beta: 1, premium: 0.05 }));
    complaint(() => waccCurve({ unleveredBeta: 1, riskFree: 0.04, premium: 0.05, tax: 0.25, debtShares: [1] }));
  });
});
