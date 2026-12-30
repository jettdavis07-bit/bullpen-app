/** The accounting models: what holds for all of them, and their numbers against our own statements or a sum worked out here in another way. */
import { describe, expect, it } from 'vitest';
import * as five from '~/content/models/acct/_statements';
import * as addBacks from '~/content/models/acct/add-backs';
import * as days from '~/content/models/acct/days';
import { models as fiveYears } from '~/content/models/acct/five-years';
import * as oldLoss from '~/content/models/acct/old-loss';
import * as oneYear from '~/content/models/acct/one-year';
import * as sweep from '~/content/models/acct/sweep';
import * as waterfall from '~/content/models/acct/waterfall';
import { reading } from '~/content/models/kit';
import { Rng } from '~/core/rng';
import { forecast } from '~/finance/forecast';
import { totalBs, totalCf, totalIs } from '~/finance/statements';
import type { Drivers, Year } from '~/finance/types';
import { holds } from './_all';

holds([...oneYear.models, ...days.models, ...waterfall.models, ...sweep.models, ...oldLoss.models, ...addBacks.models, ...fiveYears]);

const seeds = (n: number): Rng[] => Array.from({ length: n }, (_, i) => new Rng(`numbers ${i}`));
/** What our engine needs and these small companies do not have. */
const NONE = { rdPct: [0], stockCompPct: [0], amortization: [0], prepaidPct: 0, deferredRevenuePct: 0, cashRate: 0 };
/** Every line of a finished model against the engine's year, to a thousandth of a million. */
function same(got: (key: string) => number, y: Year, lines: Record<string, number>): void {
  for (const [key, want] of Object.entries(lines)) expect(got(key), `${key} in ${y.label}`).toBeCloseTo(want, 6);
}

describe('one year for the bakery', () => {
  it('is what our own statements give', () => {
    for (const rng of seeds(5)) {
      const b = oneYear.draw(rng), was = oneYear.lastYear(b), { n } = reading(oneYear.build(b));
      const last: Year = { label: '2026', is: totalIs({ revenue: b.revenue, cogs: was.cogs, sga: was.sga, depreciation: was.dep }), bs: totalBs({ cash: b.cash, receivables: was.receivables, inventory: was.inventory, ppe: b.ppe, payables: was.payables, debt: b.loan, commonStock: b.common, retained: was.retained }), cf: totalCf({}) };
      const revenue = b.revenue * (1 + b.growth), d: Drivers = { ...NONE, growth: [b.growth], grossMargin: [b.grossMargin], sgaPct: [b.sgaPct], capexPct: [b.capex / revenue], depPct: [b.depreciation / revenue], dso: b.dso, dio: b.dio, dpo: b.dpo, accruedPct: 0, taxRate: 0.25, interestRate: b.rate, minCash: -1e6, dividendPct: 0 };
      const [y] = forecast(last, d, 1, { repay: b.repaid }), g = (key: string) => n(key, 2027);
      // The engine pays dividends as a share of profit, and the bakery pays an amount. So cash and equity differ by exactly that.
      same(g, y, { revenue: y.is.revenue, gross_profit: y.is.grossProfit, ebitda: y.is.ebitda, ebit: y.is.ebit, interest: y.is.interestExpense, taxes: y.is.taxCurrent, net_income: y.is.netIncome, cfo: y.cf.cfo, cf_receivables: y.cf.receivables, cf_payables: y.cf.payables, ppe: y.bs.ppe, loan: y.bs.debt, cash: y.bs.cash - b.dividends, retained: y.bs.retained - b.dividends });
      expect(n('assets', 2027)).toBeCloseTo(n('claims', 2027), 6);
    }
  });
  it('keeps to numbers a bakery could have', () => {
    for (const rng of seeds(40)) {
      const { n } = reading(oneYear.build(oneYear.draw(rng))), margin = n('ebitda', 2027) / n('revenue', 2027);
      expect(margin).toBeGreaterThan(0.12); expect(margin).toBeLessThan(0.27);
      expect(n('cash', 2027)).toBeGreaterThan(0); expect(n('net_income', 2027)).toBeGreaterThan(5); expect(n('retained', 2026)).toBeGreaterThan(5);
    }
  });
});

describe('working capital', () => {
  it('turns days into balances and back', () => {
    for (const rng of seeds(5)) {
      const s = days.draw(rng), { n } = reading(days.build(s));
      let sales = s.revenue, before = n('receivables', 2026) + n('inventory', 2026) - n('payables', 2026);
      expect(Math.round(n('dso', 2025))).toBe(s.dso[0]); expect(Math.round(n('dio', 2026))).toBe(s.dio[1]);
      for (const [i, y] of [2027, 2028, 2029].entries()) {
        sales *= 1 + s.growth[i];
        const goods = sales * (1 - s.grossMargin), tied = (sales * s.dso[2] + goods * (s.dio[2] - s.dpo[2])) / 365;
        expect(n('nwc', y)).toBeCloseTo(tied, 6);
        expect(n('effect', y)).toBeCloseTo(before - tied, 6);
        expect(n('cycle', y)).toBe(s.dso[2] + s.dio[2] - s.dpo[2]);
        before = tied;
      }
    }
  });
  it('always uses cash as the company grows', () => {
    for (const rng of seeds(40)) { const { n } = reading(days.build(days.draw(rng))); for (const y of [2026, 2027, 2028, 2029]) expect(n('effect', y)).toBeLessThan(0); }
  });
});

describe('the depreciation schedule', () => {
  it('is what you get by wearing out every lot by itself', () => {
    for (const rng of seeds(12)) {
      const e = waterfall.draw(rng), { n } = reading(waterfall.build(e));
      let net = e.old;
      for (const y of waterfall.YEARS) {
        let dep = y - 2027 < e.oldYears ? e.old / e.oldYears : 0;
        for (const [i, cost] of e.capex.entries()) { const age = y - 2027 - i; if (age >= 0 && age < e.life) dep += cost / e.life; }
        net += e.capex[y - 2027] - dep;
        expect(n('dep', y)).toBeCloseTo(dep, 9);
        expect(n('net', y)).toBeCloseTo(net, 9);
        expect(net).toBeGreaterThan(0);
      }
    }
  });
});

describe('the loan with a sweep', () => {
  it('is what you get by following the money month by month', () => {
    for (const rng of seeds(12)) {
      const b = sweep.draw(rng), { n } = reading(sweep.build(b));
      let loan = b.loan, cash = b.cash;
      for (const [i, y] of sweep.YEARS.entries()) {
        const interest = loan * b.rate, tax = (b.ebitda[i] - b.dep[i] - interest) * 0.25;
        cash += b.ebitda[i] - interest - tax - b.capex[i] - b.working[i] - b.required;
        loan -= b.required;
        const swept = Math.min(loan, Math.max(0, cash - b.minimum) * b.share);
        cash -= swept; loan -= swept;
        expect(n('swept', y)).toBeCloseTo(-swept, 9); expect(n('loan', y)).toBeCloseTo(loan, 9); expect(n('cash', y)).toBeCloseTo(cash, 9);
        expect(cash).toBeGreaterThanOrEqual(b.minimum - 1e-9);
      }
    }
  });
  it('never runs out of money or out of loan', () => {
    for (const rng of seeds(40)) {
      const w = sweep.build(sweep.draw(rng)), { n } = reading(w);
      expect(n('spare', 2027)).toBeGreaterThan(0); expect(n('loan', 2030)).toBeGreaterThan(0); expect(n('cover', 2027)).toBeGreaterThan(2);
    }
  });
});

describe('deferred taxes', () => {
  it('are what you get from two sets of books', () => {
    for (const rng of seeds(12)) {
      const c = oldLoss.draw(rng), { n } = reading(oldLoss.build(c));
      let loss = c.loss, timing = 0;
      for (const [i, y] of oldLoss.YEARS.entries()) {
        const income = c.ebitda[i] - c.taxDep[i], used = Math.min(loss, 0.8 * income), paid = (income - used) * 0.25, book = (c.ebitda[i] - c.bookDep) * 0.25;
        loss -= used; timing += c.taxDep[i] - c.bookDep;
        expect(n('paid', y)).toBeCloseTo(paid, 9); expect(n('book_tax', y)).toBeCloseTo(book, 9); expect(n('loss', y)).toBeCloseTo(loss, 9);
        expect(n('liability', y)).toBeCloseTo(c.liability + timing * 0.25, 9);
        expect(n('check', y)).toBe(0);
      }
    }
  });
  it('always tell the same story: the loss runs out, and then the company pays more than it reports', () => {
    for (const rng of seeds(40)) {
      const { n } = reading(oldLoss.build(oldLoss.draw(rng)));
      expect(n('loss', 2027)).toBeGreaterThan(0); expect(n('loss', 2029)).toBeCloseTo(0, 9); expect(n('deferred', 2030)).toBeLessThan(0); expect(n('liability', 2030)).toBeGreaterThan(0); expect(n('paid', 2027)).toBeGreaterThan(0);
    }
  });
});

describe('the seller’s list', () => {
  it('counts three of six, and the gap is worth the multiple', () => {
    for (const rng of seeds(20)) {
      const s = addBacks.draw(rng), { n } = reading(addBacks.build(s)), all = s.items.reduce((t, i) => t + i.amount, 0), fair = s.items.filter((i) => i.item.fair).reduce((t, i) => t + i.amount, 0), base = s.income + s.taxes + s.interest + s.da;
      expect(s.items.filter((i) => i.item.fair)).toHaveLength(3);
      expect(n('theirs')).toBeCloseTo(base + all, 9);
      expect(n('mine')).toBeCloseTo(base + fair - s.rent - s.gain, 9);
      expect(n('price')).toBeCloseTo((all - fair + s.rent + s.gain) * s.multiple, 9);
      expect(n('mine')).toBeGreaterThan(30);
    }
  });
});

describe('five years for the pet food maker', () => {
  const engine = (c: five.Company): Year[] => {
    const was = five.lastYear(c);
    const last: Year = { label: '2026', is: totalIs({ revenue: c.revenue, cogs: was.cogs, sga: was.sga, depreciation: was.dep, interestExpense: was.interest, taxCurrent: was.taxes }), bs: totalBs({ cash: was.cash, receivables: was.receivables, inventory: was.inventory, ppe: c.ppe, goodwill: c.goodwill, payables: was.payables, accrued: was.accrued, debt: c.loan, commonStock: c.common, retained: was.retained }), cf: totalCf({}) };
    const d: Drivers = { ...NONE, growth: [...c.growth], grossMargin: [...c.grossMargin], sgaPct: [...c.sgaPct], capexPct: [...c.capexPct], depPct: [c.depPct], dso: c.dso, dio: c.dio, dpo: c.dpo, accruedPct: c.accruedPct, taxRate: c.tax, interestRate: c.loanRate, minCash: c.minimum, dividendPct: c.payout };
    return forecast(last, d, 5, { repay: c.repaid, revolverRate: c.lineRate, labels: five.YEARS.map(String) });
  };
  it('is what our own statements give, line by line', () => {
    for (const rng of seeds(6)) {
      const c = five.draw(rng), { n } = reading(five.build(c));
      engine(c).forEach((y, i) => same((key) => n(key, five.YEARS[i]), y, {
        revenue: y.is.revenue, cogs: y.is.cogs, gross_profit: y.is.grossProfit, sga: y.is.sga, ebitda: y.is.ebitda, dep: y.is.depreciation, ebit: y.is.ebit, interest: y.is.interestExpense, pretax: y.is.preTax, taxes: y.is.taxCurrent, net_income: y.is.netIncome,
        cf_receivables: y.cf.receivables, cf_inventory: y.cf.inventory, cf_payables: y.cf.payables, cf_accrued: y.cf.accrued, cfo: y.cf.cfo, cf_capex: y.cf.capex, cf_dividends: y.cf.dividends, change: y.cf.change,
        cash: y.bs.cash, receivables: y.bs.receivables, inventory: y.bs.inventory, ppe: y.bs.ppe, assets: y.bs.assets, payables: y.bs.payables, accrued: y.bs.accrued, revolver: y.bs.revolver, loan: y.bs.debt, retained: y.bs.retained, claims: y.bs.claims,
      }));
    }
  });
  it('draws the revolver for the plant and pays it back, for every company', () => {
    for (const rng of seeds(40)) {
      const c = five.draw(rng), { n } = reading(five.build(c)), line = five.YEARS.map((y) => n('revolver', y));
      expect(Math.max(...line)).toBeGreaterThan(5);
      expect(line[4]).toBeLessThan(Math.max(...line) * 0.75);
      for (const y of five.YEARS) {
        expect(n('check', y)).toBe(0);
        expect(n('cash', y)).toBeGreaterThanOrEqual(c.minimum - 1e-9);
        expect(n('net_income', y)).toBeGreaterThan(0);
        expect((n('loan', y) + n('revolver', y)) / n('ebitda', y)).toBeLessThan(3.6);
      }
      expect(n('ebitda', 2031) / n('revenue', 2031)).toBeLessThan(0.27);
      expect(n('retained', 2026)).toBeGreaterThan(5);
    }
  });
});
