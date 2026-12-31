/** The forecast: years worked out by hand, the circular interest against algebra, thousands of random years that have to tie, and mistakes put in on purpose. */
import { describe, expect, it } from 'vitest';
import { range, roundTo, sum } from '~/core/num';
import { Rng } from '~/core/rng';
import { bridgeEbitda, checks, driversIn, forecast, nextYear, ratiosOf, warningsOf, type Extra, type ForecastOptions, type WarningId } from '~/finance/forecast';
import { audit, totalBs, totalCf, totalIs } from '~/finance/statements';
import { belowZero, roll, ROLLS } from '~/finance/tieout';
import type { Drivers, Year } from '~/finance/types';
import { problems } from '../../helpers/text';
import { BEFORE, YEAR } from '../statements/helpers';

/** A year with round numbers: 36.5 days of receivables and payables, 73 of inventory, 2% prepaid, 5% accrued, 1% deferred revenue. */
const BASE: Year = {
  label: '2026',
  is: totalIs({ revenue: 1000, cogs: 600, sga: 200, depreciation: 50, amortization: 10, interestExpense: 20, taxCurrent: 30 }),
  bs: totalBs({ cash: 50, receivables: 100, inventory: 120, prepaid: 20, ppe: 400, rouAsset: 40, intangibles: 60, goodwill: 150, payables: 60, accrued: 50, deferredRevenue: 10, taxesPayable: 5, debt: 250, leases: 40, dtl: 25, commonStock: 200, retained: 300 }),
  cf: totalCf({ netIncome: 90, da: 60, capex: -60, debtRepaid: -20, dividends: -30 }),
};
const FLAT: Drivers = {
  growth: [0], grossMargin: [0.4], sgaPct: [0.2], rdPct: [0], stockCompPct: [0], capexPct: [0.05], depPct: [0.05], amortization: [0],
  dso: 36.5, dio: 73, dpo: 36.5, prepaidPct: 0.02, accruedPct: 0.05, deferredRevenuePct: 0.01, taxRate: 0.25, interestRate: 0.08, cashRate: 0.02, minCash: 40, dividendPct: 0,
};
const GROWS: Drivers = { ...FLAT, growth: [0.1, 0], capexPct: [0.06, 0.05], amortization: [10], dividendPct: 0.25 };
const near = (x: number) => expect.closeTo(x, 9);
const tie = (first: Year, years: Year[]): string[] => years.flatMap((y, i) => [...audit(years[i - 1] ?? first, y, 1e-9), ...ROLLS.filter((id) => !(Math.abs(roll(id, years[i - 1] ?? first, y).gap) < 1e-9)).map((id) => `${y.label}: ${id} does not roll`)]);

describe('a year worked out by hand', () => {
  it('starts from a year that ties', () => { expect(audit(null, BASE)).toEqual([]); expect(BASE.bs.assets).toBe(940); });

  it('grows 10%, with every line of the three statements as on paper', () => {
    const [y] = forecast(BASE, GROWS, 1, { repay: 20 });
    expect(y.label).toBe('2027E');
    // Interest is 8% of the 250 owed at the start, less 2% earned on 50 of cash. Tax is 25% of 136. A quarter of the 102 is paid out.
    expect(y.is).toEqual({ revenue: near(1100), cogs: near(660), grossProfit: near(440), sga: near(220), rd: 0, stockComp: 0, ebitda: near(220), depreciation: near(55), amortization: 10, writeDowns: 0, ebit: near(155), interestExpense: near(20), interestIncome: near(1), otherIncome: 0, preTax: near(136), taxCurrent: near(34), taxDeferred: 0, netIncome: near(102), toNci: 0, toCommon: near(102) });
    expect(y.cf).toMatchObject({ netIncome: near(102), da: near(65), receivables: near(-10), inventory: near(-12), prepaid: near(-2), payables: near(6), accrued: near(5), deferredRevenue: near(1), cfo: near(155), capex: near(-66), cfi: near(-66), debtRepaid: near(-20), dividends: near(-25.5), cff: near(-45.5), change: near(43.5) });
    expect(y.bs).toMatchObject({ cash: near(93.5), receivables: near(110), inventory: near(132), prepaid: near(22), ppe: near(411), rouAsset: 40, intangibles: near(50), goodwill: 150, assets: near(1008.5), payables: near(66), accrued: near(55), deferredRevenue: near(11), taxesPayable: 5, revolver: 0, debt: near(230), leases: 40, dtl: 25, liabilities: near(432), commonStock: 200, retained: near(376.5), equity: near(576.5), claims: near(1008.5) });
  });

  it('draws the revolver by exactly what is missing, then pays it back from what is spare', () => {
    // Capital spending of 220 leaves cash at -60.5, so it takes 100.5 to get back to 40. A year later 62.765 is spare.
    const [a, b] = forecast(BASE, { ...GROWS, capexPct: [0.2, 0.05] }, 2, { repay: 20 });
    expect(a.bs).toMatchObject({ cash: near(40), revolver: near(100.5) });
    expect(a.cf).toMatchObject({ debtIssued: near(100.5), debtRepaid: near(-20) });
    expect(b.is).toMatchObject({ interestExpense: near(26.44), interestIncome: near(0.8), taxCurrent: near(32.34), netIncome: near(97.02) });
    expect(b.cf).toMatchObject({ cfo: near(162.02), debtIssued: 0, debtRepaid: near(-82.765), dividends: near(-24.255) });
    expect(b.bs).toMatchObject({ cash: near(40), revolver: near(37.735), debt: near(210) });
  });

  it('lets cash fall below the minimum once the revolver is full, and says so when it runs out', () => {
    const [y] = forecast(BASE, { ...GROWS, capexPct: [0.2] }, 1, { repay: 20, revolverLimit: 60 });
    expect(y.bs).toMatchObject({ revolver: near(60), cash: near(-0.5) });
    expect(warningsOf([BASE, y])[0]).toEqual({ id: 'cash', year: '2027E', say: 'Cash runs out in 2027E. The year ends $0.5m short, so that much more has to be raised or saved.' });
  });

  it('buys a company: goodwill is what the price does not find elsewhere, and its working capital stays out of operations', () => {
    // 100 buys receivables 10, inventory 12, equipment 30 and a customer list 20, and takes on payables 6 and accruals 5. That is 61, so goodwill is 39.
    const [y] = forecast(BASE, FLAT, 1, { extras: [{ borrowed: 100, bought: { price: 100, revenue: 100, receivables: 10, inventory: 12, ppe: 30, intangibles: 20, payables: 6, accrued: 5 } }] });
    expect(y.bs).toMatchObject({ goodwill: near(189), intangibles: near(80), ppe: near(430), debt: near(350) });
    expect(y.is.revenue).toBeCloseTo(1100, 9);
    expect(y.cf).toMatchObject({ receivables: near(0), inventory: near(0), prepaid: near(-2), payables: near(0), accrued: near(0), deferredRevenue: near(1), acquisitions: near(-100), debtIssued: near(100) });
    expect(roll('ppe', BASE, y)).toMatchObject({ open: 400, close: near(430), gap: near(0), moves: [{ label: 'Capital spending', amount: near(55) }, { label: 'Depreciation', amount: near(-55) }, { label: 'Came with companies it bought', amount: near(30) }] });
  });

  it('sells a business: the gain comes out of operations and the whole price shows in investing', () => {
    // On the books at 20 of equipment, 5 of goodwill, 8 of receivables less 3 of payables, so 30. Sold for 42, a gain of 12.
    const [y] = forecast(BASE, FLAT, 1, { extras: [{ sold: { price: 42, revenue: 50, ppe: 20, goodwill: 5, receivables: 8, payables: 3 } }] });
    expect(y.is).toMatchObject({ revenue: near(950), otherIncome: near(12) });
    expect(y.cf).toMatchObject({ gains: near(-12), saleProceeds: near(42), receivables: near(-3), payables: near(0) });
    expect(y.bs).toMatchObject({ goodwill: near(145), ppe: near(380) });
  });

  it('taxes write-downs the way the tax office does: goodwill never, equipment later, goods now', () => {
    const year = (wroteDown: Extra['wroteDown']): Year => forecast(BASE, FLAT, 1, { extras: [{ wroteDown }] })[0], plain = year({});
    // EBIT 150, less 20 of interest, plus 1 earned: 131 before tax and 32.75 of tax.
    expect(plain.is).toMatchObject({ preTax: near(131), taxCurrent: near(32.75), netIncome: near(98.25) });
    expect(year({ goodwill: 50 }).is).toMatchObject({ preTax: near(81), taxCurrent: near(32.75), taxDeferred: 0, netIncome: near(48.25) });
    expect(year({ inventory: 40 }).is).toMatchObject({ preTax: near(91), taxCurrent: near(22.75), taxDeferred: 0, netIncome: near(68.25) });
    const ppe = year({ ppe: 40 }), more = year({ ppe: 140 });
    expect(ppe.is).toMatchObject({ preTax: near(91), taxCurrent: near(32.75), taxDeferred: near(-10), netIncome: near(68.25) });
    expect(ppe.bs).toMatchObject({ ppe: near(360), dtl: near(15), dta: 0 });
    // 140 at 25% is 35: the first 25 uses up the deferred tax liability and the other 10 is an asset.
    expect(more.bs).toMatchObject({ dtl: near(0), dta: near(10) });
    // The goods are a cost of goods sold, so EBITDA is 40 lower. Goods on hand still follow the days, so 40 of new ones were bought: cash is 40 lower, less the 10 of tax saved. Nothing shows on the line for write-downs.
    const goods = year({ inventory: 40 });
    expect(goods.is).toMatchObject({ cogs: near(plain.is.cogs + 40), grossProfit: near(plain.is.grossProfit - 40), ebitda: near(plain.is.ebitda - 40), writeDowns: 0 });
    expect(goods.cf).toMatchObject({ writeDowns: 0, inventory: near(plain.cf.inventory), payables: near(plain.cf.payables), cfo: near(plain.cf.cfo - 40 + 10) }); expect(goods.bs.inventory).toBeCloseTo(plain.bs.inventory, 9);
    expect(year({ ppe: 40 }).is.ebitda).toBeCloseTo(plain.is.ebitda, 9); expect(tie(BASE, [goods])).toEqual([]);
  });

  it('writes nothing down past zero', () => {
    const [y] = forecast(BASE, FLAT, 1, { extras: [{ wroteDown: { goodwill: 1e6, ppe: 1e6, intangibles: 1e6 } }] });
    expect(y.bs.goodwill).toBe(0); expect(y.bs.ppe).toBeCloseTo(0, 9); expect(y.bs.intangibles).toBeCloseTo(0, 9); expect(y.is.writeDowns).toBeCloseTo(BASE.bs.goodwill + BASE.bs.ppe + BASE.bs.intangibles, 9);
    expect(belowZero(y).filter((n) => n !== 'Cash')).toEqual([]); expect(tie(BASE, [y])).toEqual([]);
  });

  it('keeps the tax value of a loss, and uses it against no more than 80% of a later profit', () => {
    // SG&A at 45% makes a loss of 119 before tax, worth 29.75. With SG&A at 30% the profit is 31 less more interest.
    const [a, b] = forecast({ ...BASE, bs: totalBs({ ...BASE.bs, cash: 500, commonStock: 650 }) }, { ...FLAT, sgaPct: [0.45, 0.2], cashRate: 0 }, 2);
    expect(a.is).toMatchObject({ preTax: near(-120), taxCurrent: 0, taxDeferred: near(-30), netIncome: near(-90) });
    expect(a.bs).toMatchObject({ dta: near(30), dtl: 25 });
    // 130 of profit is a bill of 32.5. Losses cover 80% of it at most, 26, so 6.5 is paid and 4 is left for later.
    expect(b.is).toMatchObject({ preTax: near(130), taxCurrent: near(6.5), taxDeferred: near(26), netIncome: near(97.5) });
    expect(b.bs.dta).toBeCloseTo(4, 9);
  });

  it('puts tax off when told to, and carries on preferred dividends, outside owners and income from a stake', () => {
    const y = nextYear(YEAR, driversIn({ ...FLAT, growth: [0.1], dividendPct: 0.5 }, 0), { extra: { taxPutOff: 0.2 } }), owed = y.is.preTax * 0.25;
    expect(y.is.taxCurrent).toBeCloseTo((owed - Math.min(10, 0.8 * owed)) * 0.8, 9); // the 10 of deferred tax asset is used first
    expect(y.is.toNci).toBeCloseTo(2.75, 9);
    expect(y.is.netIncome - y.is.toNci - y.is.toCommon).toBeCloseTo(4, 9);
    expect(y.cf.dividends).toBeCloseTo(-(y.is.toCommon * 0.5 + 4), 9);
    expect(y.is.otherIncome).toBe(0); // last year's 6 was a gain, which does not come back
    const steady = nextYear({ ...YEAR, cf: { ...YEAR.cf, gains: -2 } }, driversIn(FLAT, 0));
    expect(steady.is.otherIncome).toBeCloseTo(4, 9);
    expect(tie(YEAR, [y])).toEqual([]);
  });

  it('never wears an asset down past zero', () => {
    const ys = forecast(BASE, { ...FLAT, capexPct: [0], depPct: [0.3], amortization: [25] }, 3);
    expect(ys.map((y) => [y.bs.ppe, y.bs.intangibles].map((v) => roundTo(v, 6)))).toEqual([[100, 35], [0, 10], [0, 0]]);
    expect(ys.map((y) => [y.is.depreciation, y.is.amortization])).toEqual([[300, 25], [100, 25], [0, 10]]);
  });
});

describe('interest that goes round in a circle', () => {
  it('matches the answer from algebra', () => {
    // With no interest on cash and nothing paid out: I = r (average debt + R0 + short/2), and short = K + (1 - t) I, so I = r (average debt + R0 + K/2) / (1 - r (1 - t) / 2).
    const rng = new Rng('circle');
    for (let k = 0; k < 300; k++) {
      const rate = rng.float(0.02, 0.2), tax = rng.float(0, 0.4), repay = rng.float(0, 60), capexPct = rng.float(0.2, 0.5), R0 = rng.float(0, 80);
      const base = { ...BASE, bs: totalBs({ ...BASE.bs, revolver: R0, commonStock: 200 - R0 }) };
      const [y] = forecast(base, { ...FLAT, capexPct: [capexPct], cashRate: 0, interestRate: rate, taxRate: tax }, 1, { interest: 'average', repay });
      const before = 50 + 50 - capexPct * 1000 - repay, K = 40 - before - 150 * (1 - tax), interest = (rate * (250 - repay / 2 + R0 + K / 2)) / (1 - (rate * (1 - tax)) / 2);
      expect(y.bs.revolver).toBeGreaterThan(R0);
      expect(y.is.interestExpense).toBeCloseTo(interest, 9);
    }
  });
  it('comes to rest on the average of the two year ends, whatever else is going on', () => {
    const rng = new Rng('average');
    for (let k = 0; k < 400; k++) {
      const { first, drivers, o } = random(rng), lineRate = rng.float(0.02, 0.15), ys = forecast(first, drivers, 4, { ...o, interest: 'average', revolverRate: lineRate });
      ys.forEach((y, i) => {
        const p = ys[i - 1] ?? first, d = driversIn(drivers, i);
        expect(y.is.interestExpense).toBeCloseTo(((p.bs.debt + y.bs.debt) / 2) * d.interestRate + ((p.bs.revolver + y.bs.revolver) / 2) * lineRate, 8);
        expect(y.is.interestIncome).toBeCloseTo(Math.max(0, (p.bs.cash + y.bs.cash) / 2) * d.cashRate, 8);
      });
      expect(tie(first, ys)).toEqual([]);
    }
  });
  it('uses the opening balances unless told otherwise', () => {
    const base = { ...BASE, bs: totalBs({ ...BASE.bs, revolver: 30, commonStock: 170 }) };
    expect(forecast(base, FLAT, 1, { revolverRate: 0.1 })[0].is.interestExpense).toBeCloseTo(250 * 0.08 + 30 * 0.1, 9);
  });
});

/** Drivers, starting years and surprises drawn at random, inside what a real company could do. */
function random(rng: Rng): { first: Year; drivers: Drivers; o: ForecastOptions } {
  const list = (a: number, b: number): number[] => range(rng.int(1, 4)).map(() => rng.float(a, b));
  const drivers: Drivers = {
    growth: list(-0.25, 0.4), grossMargin: list(0.1, 0.8), sgaPct: list(0.05, 0.35), rdPct: list(0, 0.2), stockCompPct: list(0, 0.1), capexPct: list(0, 0.3), depPct: list(0, 0.15), amortization: list(0, 30),
    dso: rng.float(0, 90), dio: rng.float(0, 150), dpo: rng.float(0, 90), prepaidPct: rng.float(0, 0.05), accruedPct: rng.float(0, 0.15), deferredRevenuePct: rng.float(0, 0.4),
    taxRate: rng.float(0, 0.35), interestRate: rng.float(0, 0.14), cashRate: rng.float(0, 0.05), minCash: rng.float(0, 100), dividendPct: rng.chance(0.5) ? rng.float(0, 1) : 0,
  };
  const extra = (): Extra | undefined => (rng.chance(0.5) ? undefined : {
    oneOffCost: rng.float(0, 20), wroteDown: rng.chance(0.4) ? { goodwill: rng.float(0, 40), ppe: rng.float(0, 40), inventory: rng.float(0, 10), intangibles: rng.float(0, 5) } : undefined,
    bought: rng.chance(0.4) ? { price: rng.float(80, 200), revenue: rng.float(20, 150), receivables: 9, inventory: 8, prepaid: 2, ppe: 20, intangibles: 25, payables: 5, accrued: 4, deferredRevenue: 3 } : undefined,
    sold: rng.chance(0.4) ? { price: rng.float(5, 60), revenue: rng.float(0, 50), ppe: 15, goodwill: 10, receivables: 4, inventory: 3, payables: 2 } : undefined,
    borrowed: rng.chance(0.5) ? rng.float(0, 200) : 0, repaid: rng.float(0, 30), sharesSold: rng.chance(0.2) ? 40 : 0, sharesBought: rng.chance(0.2) ? 25 : 0, specialDividend: rng.chance(0.2) ? 30 : 0, newLeases: rng.float(-10, 20), taxPutOff: rng.float(0, 0.6),
  });
  return { first: rng.pick([BASE, YEAR]), drivers, o: { interest: rng.pick(['opening', 'average'] as const), repay: rng.chance(0.5) ? rng.float(0, 40) : list(0, 90), revolverLimit: rng.chance(0.3) ? 80 : undefined, extras: range(4).map(extra) } };
}

describe('any years at all', () => {
  const rng = new Rng('any'), cases = range(1500).map(() => random(rng));
  it('tie to a tenth of a cent on every total, every balance and every roll', () => {
    for (const { first, drivers, o } of cases) expect(tie(first, forecast(first, drivers, 5, o))).toEqual([]);
  });
  it('tie just as well when every line is rounded, and then print without a stray digit', () => {
    for (const { first, drivers, o } of cases.slice(0, 500)) for (const decimals of [0, 1, 2]) {
      const ys = forecast(first, drivers, 4, { ...o, decimals });
      expect(tie(first, ys)).toEqual([]);
      for (const y of ys) for (const part of [y.is, y.cf, y.bs]) for (const [k, v] of Object.entries(part)) if (first === BASE) expect(Math.abs(v - roundTo(v, decimals)), `${k} is ${v}`).toBeLessThan(1e-9);
    }
  });
  it('rounding moves nothing far: a rounded forecast stays within a few tenths of an exact one', () => {
    for (const { first, drivers, o } of cases.slice(0, 300)) {
      const a = forecast(first, drivers, 4, o), b = forecast(first, drivers, 4, { ...o, decimals: 1 });
      a.forEach((y, i) => { expect(Math.abs(y.is.ebitda - b[i].is.ebitda)).toBeLessThan(2); expect(Math.abs(y.bs.claims - b[i].bs.claims)).toBeLessThan(4); });
    }
  });
  it('keep cash at the minimum or above unless the revolver is full, and never hold spare cash while the revolver is drawn', () => {
    for (const { first, drivers, o } of cases) for (const y of forecast(first, drivers, 5, o)) {
      const { cash, revolver } = y.bs, full = o.revolverLimit != null && revolver > o.revolverLimit - 1e-6;
      if (!full) expect(cash).toBeGreaterThan(drivers.minCash - 1e-7);
      if (revolver > 1e-6) expect(cash).toBeLessThan(drivers.minCash + 1e-7);
      expect(belowZero(y).filter((x) => x !== 'Cash' && !(o.extras ?? []).some((e) => e?.wroteDown || e?.sold))).toEqual([]);
    }
  });
  it('leave the year they started from alone', () => {
    const copy = structuredClone(BASE);
    for (const { drivers, o } of cases.slice(0, 50)) forecast(BASE, drivers, 3, o);
    expect(BASE).toEqual(copy);
  });
});

describe('a business that stands still', () => {
  it('does not drift: no growth, and equipment replaced as it wears out', () => {
    // Paying out everything it earns, nothing on any statement moves again.
    const ys = forecast({ ...BASE, bs: totalBs({ ...BASE.bs, cash: 40, commonStock: 190 }) }, { ...FLAT, dividendPct: 1 }, 12, { interest: 'average' });
    for (const y of ys) { for (const part of ['is', 'cf', 'bs'] as const) for (const [k, v] of Object.entries(y[part])) expect(v, k).toBeCloseTo((ys[0][part] as unknown as Record<string, number>)[k], 8); expect(y.cf.change).toBeCloseTo(0, 9); }
    expect(warningsOf(ys)).toEqual([]);
  });
  it('only piles up cash when it pays nothing out', () => {
    const ys = forecast(BASE, FLAT, 8), last = ys[7];
    for (const k of ['receivables', 'inventory', 'prepaid', 'ppe', 'goodwill', 'payables', 'accrued', 'deferredRevenue', 'debt', 'revolver'] as const) expect(last.bs[k], k).toBeCloseTo(BASE.bs[k], 9);
    expect(last.is.ebitda).toBeCloseTo(BASE.is.ebitda, 9);
    expect(last.bs.cash - BASE.bs.cash).toBeCloseTo(sum(ys.map((y) => y.is.netIncome)), 8);
  });
});

describe('labels and lists', () => {
  it('counts the years on, and marks them as estimates', () => {
    expect(forecast(BASE, FLAT, 3).map((y) => y.label)).toEqual(['2027E', '2028E', '2029E']);
    expect(forecast({ ...BASE, label: 'Year 0' }, FLAT, 2).map((y) => y.label)).toEqual(['Year 1', 'Year 2']);
    expect(forecast(BASE, FLAT, 2, { labels: ['Budget'] }).map((y) => y.label)).toEqual(['Budget', 'Budget + 1']);
  });
  it('carries on with the last driver when a list runs short, and stops repaying when a schedule does', () => {
    const ys = forecast(BASE, { ...FLAT, growth: [0.1, 0.05] }, 4, { repay: [30, 20] });
    expect(ys.map((y) => roundTo(y.is.revenue, 4))).toEqual([1100, 1155, 1212.75, 1273.3875]);
    expect(ys.map((y) => y.bs.debt)).toEqual([220, 200, 200, 200]);
    expect(forecast(BASE, FLAT, 3, { repay: 100 }).map((y) => y.bs.debt)).toEqual([150, 50, 0]);
    expect(driversIn({ ...FLAT, rdPct: [] }, 2).rdPct).toBe(0);
  });
});

describe('the page of checks', () => {
  const good = forecast(BASE, GROWS, 3, { repay: 20 });
  it('is all clear when the model ties', () => {
    expect(checks([BASE, ...good]).map((c) => [c.id, c.ok, c.say])).toEqual([
      ['balance', true, 'Assets equal liabilities and equity in every year.'], ['cash', true, 'Cash moves by the total of the cash flow statement in every year.'], ['retained', true, 'Retained earnings move by net income less dividends in every year.'],
      ['debt', true, 'Debt moves by what was borrowed and repaid in every year.'], ['ppe', true, 'PP&E moves by capital spending less depreciation in every year.'],
    ]);
    expect(checks([BASE, ...good]).find((c) => c.id === 'ppe')!.gaps[0]).toBeNull();
  });
  const broken: [what: string, change: (y: Year) => void, says: [id: string, gap: number, say: string][]][] = [
    ['equipment that was never depreciated', (y) => { y.bs.ppe += 5; y.bs.assets += 5; }, [['balance', 5, 'In 2028E, assets are $5m higher than liabilities and equity.'], ['ppe', 5, 'PP&E in 2028E is $5m higher than capital spending less depreciation makes it.']]],
    ['cash typed in by hand', (y) => { y.bs.cash -= 7; y.bs.assets -= 7; }, [['balance', -7, 'In 2028E, assets are $7m lower than liabilities and equity.'], ['cash', -7, 'Cash in 2028E is $7m lower than the cash flow statement makes it.']]],
    ['a dividend that missed retained earnings', (y) => { y.bs.retained += 25; y.bs.equity += 25; y.bs.claims += 25; }, [['balance', -25, 'In 2028E, assets are $25m lower than liabilities and equity.'], ['retained', 25, 'Retained earnings in 2028E are $25m higher than net income less dividends makes them.']]],
    ['two mistakes that cancel on the balance sheet', (y) => { y.bs.debt += 9; y.bs.retained -= 9; y.bs.liabilities += 9; y.bs.equity -= 9; }, [['retained', -9, 'Retained earnings in 2028E are $9m lower than net income less dividends makes them.'], ['debt', 9, 'Debt in 2028E is $9m higher than the borrowing and repayments make it.']]],
    ['a number that is missing', (y) => { y.bs.ppe = NaN; }, [['ppe', NaN, 'PP&E in 2028E cannot be checked, because a number is missing.']]],
  ];
  it.each(broken)('finds %s', (_, change, says) => {
    const ys = structuredClone(good);
    change(ys[1]);
    const found = checks(ys.slice(0, 2)).filter((c) => !c.ok);
    expect(found.map((c) => [c.id, c.worst, c.say])).toEqual(says.map(([id, gap, words]) => [id, Number.isNaN(gap) ? NaN : near(gap), words]));
    for (const c of found) expect(problems(c.say)).toEqual([]);
  });
  it('ties the accounting engine’s own two years, where a stake was bought and a building sold', () => {
    expect(checks([BEFORE, YEAR]).filter((c) => !c.ok)).toEqual([]);
    expect(roll('ppe', BEFORE, YEAR).moves.map((m) => m.amount)).toEqual([90, -50, -15]); // 10 sold and 5 written off
  });
});

describe('EBITDA from one year to the next', () => {
  const [a, b]: Year[] = [BASE, { ...BASE, is: totalIs({ revenue: 1200, cogs: 744, sga: 228 }) }];
  it('splits by hand: growth at the old margin, then each margin that moved on this year’s sales', () => {
    // 200 to 228. 200 more sales at 20% is 40. Gross margin 40% to 38% on 1,200 is -24. SG&A 20% to 19% is +12.
    const br = bridgeEbitda(a, b);
    expect(br).toMatchObject({ from: 200, to: 228 });
    expect(br.steps.map((s) => [s.id, roundTo(s.amount, 6)])).toEqual([['growth', 40], ['gross', -24], ['sga', 12]]);
    expect(br.steps.map((s) => s.say)).toEqual(['Revenue grew by $200m. At the old margin of 20% that is worth $40m.', 'Gross margin went from 40% to 38%, which costs $24m.', 'SG&A went from 20% of revenue to 19%, which saves $12m.']);
  });
  it('gives a price rise its own step, since all of it reaches EBITDA', () => {
    // A 20% price rise alone would take 1,000 to 1,200 and add 200. Goods cost 144 more and SG&A 28 more for the same volume.
    expect(bridgeEbitda(a, b, 0.2).steps.map((s) => [s.id, roundTo(s.amount, 6)])).toEqual([['growth', 0], ['price', 200], ['gross', -144], ['sga', -28]]);
  });
  it('adds up exactly and reads well for any two years', () => {
    const rng = new Rng('bridge');
    for (let k = 0; k < 400; k++) {
      const { first, drivers, o } = random(rng), ys = forecast(first, drivers, 3, o), price = rng.chance(0.5) ? rng.float(-0.05, 0.12, 3) : 0, br = bridgeEbitda(ys[0], ys[2], price);
      expect(sum(br.steps.map((s) => s.amount))).toBeCloseTo(ys[2].is.ebitda - ys[0].is.ebitda, 8);
      for (const s of br.steps) expect([...problems(s.say), ...problems(s.label)]).toEqual([]);
    }
  });
});

describe('ratios', () => {
  it('come out as they do by hand', () => {
    const y: Year = { ...BASE, bs: totalBs({ ...BASE.bs, revolver: 50, commonStock: 150 }) }, r = ratiosOf(y);
    expect(r).toMatchObject({
      growth: null, grossMargin: 0.4, sgaPct: 0.2, ebitdaMargin: 0.2, ebitMargin: 0.14, netMargin: 0.09, capexPct: 0.06, depPct: 0.05, taxRate: 0.25, dso: near(36.5), dio: near(73), dpo: near(36.5), cashCycle: near(73),
      workingCapital: 120, workingCapitalPct: 0.12, debt: 300, netDebt: 250, debtToEbitda: 1.5, netDebtToEbitda: 1.25, debtToCapital: 0.4, ebitdaCover: 10, ebitCover: 7, cashCover: 7, freeCashFlow: 90,
    });
    // 140 less a quarter is 105, on 300 of debt and 450 of equity less 50 of cash.
    expect(r.returnOnCapital).toBeCloseTo(105 / 700, 9);
    expect(r.returnOnEquity).toBeCloseTo(90 / 450, 9);
  });
  it('use the average of two year ends when there are two', () => {
    const [y] = forecast(BASE, GROWS, 1, { repay: 20 }), r = ratiosOf(y, BASE);
    expect(r.growth).toBeCloseTo(0.1, 9);
    expect(r.returnOnEquity).toBeCloseTo(102 / ((500 + 576.5) / 2), 9);
    expect(r.returnOnCapital).toBeCloseTo((155 * 0.75) / ((700 + 713) / 2), 9);
  });
  it('say nothing where they would mislead', () => {
    const r = ratiosOf({ ...BASE, is: totalIs({ revenue: 1000, cogs: 900, sga: 200 }) });
    expect(r).toMatchObject({ debtToEbitda: null, netDebtToEbitda: null, ebitdaCover: null, ebitCover: null, taxRate: null });
    expect(ratiosOf({ label: 'empty', is: totalIs({}), bs: totalBs({}), cf: totalCf({}) })).toMatchObject({ grossMargin: 0, dso: 0, dio: null, debtToCapital: null, returnOnCapital: null });
  });
});

describe('warnings', () => {
  const ids = (ys: Year[]): WarningId[] => warningsOf(ys).map((w) => w.id);
  it('finds nothing to say about a healthy company', () => {
    expect(warningsOf([])).toEqual([]);
    expect(warningsOf([BASE, ...forecast(BASE, GROWS, 5, { repay: 20 })])).toEqual([]);
  });
  const cases: [WarningId, () => Year[], string][] = [
    ['revolver', () => [BASE, ...forecast(BASE, { ...FLAT, capexPct: [0.25] }, 3)], 'The revolver goes up 3 years in a row, to $'],
    ['leverage', () => forecast(BASE, FLAT, 1, { extras: [{ borrowed: 900, specialDividend: 900 }] }), 'Debt is 5.8x EBITDA in 2027E.'],
    ['leverage', () => forecast(BASE, { ...FLAT, sgaPct: [0.41] }, 1), 'EBITDA is -$10m in 2027E, so nothing the business earns can go to the lenders. It owes them $319m.'],
    ['coverage', () => forecast(BASE, { ...FLAT, interestRate: 0.5 }, 1), 'EBIT covers interest only 1.2 times in 2027E.'],
    ['coverage', () => forecast(BASE, { ...FLAT, sgaPct: [0.36] }, 1), 'EBIT is -$10m in 2027E, so none of the $20m of interest is covered by profit.'],
    ['losses', () => forecast(BASE, { ...FLAT, sgaPct: [0.36] }, 2), 'It loses money in 2027E and 2028E.'],
    ['equity', () => forecast(BASE, FLAT, 1, { extras: [{ borrowed: 700, specialDividend: 700 }] }), 'At the end of 2027E it owes $101.8m more than its assets are carried at, so book equity is negative.'],
    ['shrinking', () => [BASE, ...forecast(BASE, { ...FLAT, growth: [-0.1, -0.1, 0.05] }, 3)], 'Revenue falls 2 years in a row, from $1,000m to $810m.'],
    ['margin', () => [BASE, ...forecast(BASE, { ...FLAT, grossMargin: [0.36, 0.4] }, 2)], 'EBITDA margin falls from 20% to 16% in 2027E.'],
    ['collecting', () => [BASE, ...forecast(BASE, { ...FLAT, dso: 54.75 }, 1)], 'Customers take 55 days to pay in 2027E, up from 37 days. The difference ties up $50m.'],
    ['goods', () => [BASE, ...forecast(BASE, { ...FLAT, dio: 100 }, 1)], 'Goods sit for 100 days before they sell in 2027E, up from 73 days.'],
    ['uses-cash', () => forecast(BASE, { ...FLAT, capexPct: [0.2] }, 2), 'It reports a profit and still uses cash 2 years in a row.'],
    ['payout', () => [BASE, ...forecast(BASE, FLAT, 1, { extras: [{ borrowed: 150, specialDividend: 200 }] })], 'It pays its owners $200m in 2027E, more than the business brings in, and debt goes up by $150m.'],
    ['wearing-out', () => forecast(BASE, { ...FLAT, capexPct: [0.02] }, 3), 'Capital spending has been well below depreciation for 3 years, and is 40% of it in 2029E.'],
    ['one-time', () => forecast(BASE, FLAT, 1, { extras: [{ sold: { price: 60, ppe: 20 } }] }), '2027E includes a one-time gain of $40m.'],
    ['one-time', () => forecast(BASE, FLAT, 1, { extras: [{ wroteDown: { goodwill: 60 } }] }), '2027E includes $60m of write-downs.'],
    ['hopeful', () => [{ ...BASE, label: '2025' }, BASE, ...forecast(BASE, { ...FLAT, grossMargin: [0.41, 0.45] }, 2)], 'The plan has the EBITDA margin reaching 25% in 2028E. The best year so far was 2025, at 20%.'],
    ['hopeful', () => [{ ...BASE, label: '2025', is: totalIs({ ...BASE.is, revenue: 960, cogs: 560 }) }, BASE, ...forecast(BASE, { ...FLAT, growth: [0.12] }, 1)], 'The plan has revenue growing 12% in 2027E. The best year so far was 2026, at 4.2%.'],
  ];
  it.each(cases)('%s', (id, make, words) => {
    const found = warningsOf(make()).filter((w) => w.id === id);
    expect(found).toHaveLength(1);
    expect(found[0].say).toContain(words);
  });
  it('says each thing once, in sentences', () => {
    const rng = new Rng('warn');
    for (let k = 0; k < 500; k++) {
      const { first, drivers, o } = random(rng), ys = [{ ...first, label: '2025' }, { ...first, label: '2026' }, ...forecast({ ...first, label: '2026' }, drivers, 4, o)], found = ids(ys);
      expect(new Set(found).size).toBe(found.length);
      for (const w of warningsOf(ys)) { expect(problems(w.say)).toEqual([]); expect(w.say).toMatch(/^[A-Z\d].*\.$/); expect(ys.some((y) => y.label === w.year)).toBe(true); }
    }
  });
});
