/** Whole statements: the totals, putting a change through a year, and an audit that catches each way a set can be wrong. */
import { describe, expect, it } from 'vitest';
import { lineInfo, type Part } from '~/finance/accounts';
import { applyTo, audit, eventById, totalBs, totalCf, totalIs } from '~/finance/events';
import type { Year } from '~/finance/types';
import { problems } from '../../helpers/text';
import { BEFORE, YEAR } from './helpers';

/** A copy of 2025 with a few lines changed and nothing added up again. */
const with25 = (o: { [P in Part]?: Partial<Year[P]> }): Year => ({ label: YEAR.label, is: { ...YEAR.is, ...o.is }, cf: { ...YEAR.cf, ...o.cf }, bs: { ...YEAR.bs, ...o.bs } });

/** One statement without its totals. */
const given = (y: Year, part: Part): Record<string, number> => Object.fromEntries(Object.entries(y[part]).filter(([field]) => !lineInfo(`${part}.${field}`).total));

describe('totals', () => {
  it('come out as they do by hand, for two real-looking years', () => {
    for (const y of [BEFORE, YEAR]) {
      const preferred = y.is.netIncome - y.is.toNci - y.is.toCommon;
      expect(preferred).toBe(4);
      expect(totalIs(given(y, 'is'), preferred)).toEqual(y.is);
      expect(totalCf(given(y, 'cf'))).toEqual(y.cf);
      expect(totalBs(given(y, 'bs'))).toEqual(y.bs);
    }
  });
  it('fill in every field, and count a line that is left out as zero', () => {
    expect(Object.keys(totalIs({}))).toEqual(Object.keys(YEAR.is));
    expect(Object.keys(totalCf({}))).toEqual(Object.keys(YEAR.cf));
    expect(Object.keys(totalBs({}))).toEqual(Object.keys(YEAR.bs));
    expect(new Set([...Object.values(totalIs({})), ...Object.values(totalCf({})), ...Object.values(totalBs({}))])).toEqual(new Set([0]));
    expect(totalIs({ revenue: 100, cogs: 60, sga: 15, depreciation: 5, interestExpense: 4, taxCurrent: 4 })).toMatchObject({ grossProfit: 40, ebitda: 25, ebit: 20, preTax: 16, netIncome: 12, toCommon: 12 });
  });
  it('are worked out again even when a stale one is passed in', () => {
    expect(totalIs({ revenue: 100, cogs: 60, grossProfit: 999 }).grossProfit).toBe(40);
    expect(totalBs({ cash: 10, debt: 4, commonStock: 6, assets: 999, claims: 1 })).toMatchObject({ assets: 10, liabilities: 4, equity: 6, claims: 10 });
  });
});

describe('putting a change through a year', () => {
  const walk = eventById('depreciation-up').walk({ amount: 10, tax: 0.25 }, 0);
  it('changes the lines that move and everything they add up to', () => {
    const after = applyTo(YEAR, walk);
    expect(after.label).toBe('2025');
    expect(after.is).toMatchObject({ depreciation: 60, ebitda: 200, ebit: 120, preTax: 100, taxCurrent: 21.5, netIncome: 75, toNci: 2.5, toCommon: 68.5 });
    expect(after.cf).toMatchObject({ netIncome: 75, da: 75, cfo: 156.5, cfi: -94, change: 13.5 });
    expect(after.bs).toMatchObject({ cash: 113.5, ppe: 415, assets: 1154.5, liabilities: 608.5, retained: 273.5, claims: 1154.5 });
    expect(audit(BEFORE, after)).toEqual([]);
  });
  it('leaves the year it was given alone', () => {
    const copy = structuredClone(YEAR);
    applyTo(YEAR, walk);
    expect(YEAR).toEqual(copy);
  });
  it('carries a preferred dividend through to common shareholders', () => {
    const after = applyTo(YEAR, eventById('preferred-stock').walk({ amount: 100, rate: 0.08 }, 1));
    expect(after.is).toMatchObject({ netIncome: 82.5, toCommon: 68 });
    expect(audit(BEFORE, after)).toEqual([]);
  });
});

describe('the audit', () => {
  it('finds nothing wrong with statements that tie', () => {
    expect(audit(BEFORE, YEAR)).toEqual([]);
    expect(audit(null, BEFORE)).toEqual([]);
    expect(audit(null, { label: 'empty', is: totalIs({}), cf: totalCf({}), bs: totalBs({}) })).toEqual([]);
  });
  const breaks: [what: string, year: Year, says: string[]][] = [
    ['a subtotal that does not add up', with25({ is: { ebitda: 210 } }), ['EBITDA is shown as $210m, but the lines that make it up come to $200m.', 'EBIT is shown as $130m, but the lines that make it up come to $140m.']],
    ['a balance sheet that does not balance', with25({ bs: { ppe: 430, assets: 1167 } }), ['The balance sheet does not balance. Total assets are $1,167m and liabilities and equity are $1,162m, a gap of $5m.']],
    ['net income that differs between statements', with25({ cf: { netIncome: 80, receivables: -9.5 } }), ['The cash flow statement has $80m of net income, and the income statement has $82.5m.']],
    ['depreciation that differs between statements', with25({ cf: { da: 60, inventory: -3 } }), ['The cash flow statement has $60m of depreciation and amortization, and the income statement has $65m.']],
    ['stock pay that is not added back', with25({ cf: { stockComp: 0, inventory: 2 } }), ['The cash flow statement has $0m of stock-based compensation, and the income statement has $10m.']],
    ['a write-down that is not added back', with25({ cf: { writeDowns: 0, inventory: -3 } }), ['The cash flow statement has $0m of write-downs, and the income statement has $5m.']],
    ['deferred tax that is not added back', with25({ cf: { deferredTax: 0, inventory: -4.5 } }), ['The cash flow statement has $0m of deferred tax, and the income statement has $3.5m.']],
    ['cash that does not follow the cash flow statement', with25({ bs: { cash: 115, receivables: 128 } }), ['Cash on the balance sheet moved by $15m, but the cash flow statement ends at $11m.']],
    ['retained earnings that do not follow net income', with25({ bs: { retained: 287, commonStock: 194 } }), ['Retained earnings moved by $62m, but net income less dividends is $56m.']],
    ['a line that is not a number', with25({ bs: { goodwill: NaN } }), ['Goodwill is missing or is not a number.']],
  ];
  it.each(breaks)('catches %s', (_, year, says) => {
    expect(audit(BEFORE, year)).toEqual(says);
    for (const s of says) expect(problems(s)).toEqual([]);
  });
  it('checks one year alone when there is no year before', () => {
    expect(audit(null, with25({ bs: { cash: 115, receivables: 128 } }))).toEqual([]);
    expect(audit(null, with25({ bs: { cash: 115, assets: 1166 } }))).toHaveLength(1);
  });
  it('lets rounding pass, and as much more as it is told to', () => {
    const rounded = with25({ bs: { ppe: 425.4, assets: 1162.4 } });
    expect(audit(BEFORE, with25({ bs: { ppe: 425.0004, assets: 1162.0004 } }))).toEqual([]);
    expect(audit(BEFORE, rounded)).toHaveLength(1);
    expect(audit(BEFORE, rounded, 0.5)).toEqual([]);
  });
  it('accepts a dividend that is declared and not paid, and one paid by a subsidiary to its outside owners', () => {
    const declared = with25({ cf: { dividends: -14, cff: -39, change: 21 }, bs: { cash: 121, accrued: 53, assets: 1172, liabilities: 618.5, claims: 1172 } });
    expect(audit(BEFORE, declared)).toEqual([]);
    const outside = with25({ cf: { dividends: -25, cff: -50, change: 10 }, bs: { cash: 110, nci: 21.5, assets: 1161, equity: 552.5, claims: 1161 } });
    expect(audit(BEFORE, outside)).toEqual([]);
  });
});
