/**
 * A whole DCF on two sheets: inputs on one, and on the other nine answers with the model they rest on underneath. The test takes everything out below the
 * answers, and the broken one has mistakes put in.
 */
import type { Rng } from '~/core/rng';
import { buildBook, cell, row, section, sheet, table, type Written } from '~/sheet/engine';

export const YEARS = [2027, 2028, 2029, 2030, 2031] as const;
export interface Firm {
  revenue: number; growth: readonly number[]; margin: readonly number[]; capex: readonly number[]; da: number; nwc: number; tax: number;
  riskFree: number; beta: number; premium: number; debtCost: number; weight: number; forever: number; multiple: number;
  debt: number; cash: number; shares: number; price: number;
}
/** What it is worth when it grows forever, worked out here so that the debt, the shares and the multiple can be drawn to fit. */
export function rough(c: Omit<Firm, 'multiple' | 'debt' | 'cash' | 'shares' | 'price'>): { ev: number; ebitda: number; terminal: number } {
  const rate = (1 - c.weight) * (c.riskFree + c.beta * c.premium) + c.weight * c.debtCost * (1 - c.tax);
  let sales = c.revenue, worth = 0, cash = 0;
  c.growth.forEach((g, i) => { const next = sales * (1 + g), ebitda = next * c.margin[i]; cash = ebitda - (ebitda - next * c.da) * c.tax - next * c.capex[i] - (next - sales) * c.nwc; worth += cash / (1 + rate) ** (i + 1); sales = next; });
  const terminal = (cash * (1 + c.forever)) / (rate - c.forever);
  return { ev: worth + terminal / (1 + rate) ** 5, ebitda: sales * c.margin[4], terminal };
}
export function draw(rng: Rng): Firm {
  const g = rng.step(0.08, 0.11, 0.01), m = rng.step(0.18, 0.24, 0.01), da = rng.step(0.03, 0.045, 0.005);
  const base = {
    revenue: rng.step(500, 1100, 50), growth: [g, g - 0.01, g - 0.02, g - 0.03, g - 0.04], margin: [m, m + 0.005, m + 0.01, m + 0.01, m + 0.015], da, capex: [da + 0.025, da + 0.02, da + 0.015, da + 0.01, da + 0.01],
    nwc: rng.step(0.1, 0.16, 0.01), tax: 0.25, riskFree: rng.step(0.047, 0.053, 0.001), beta: rng.step(1.05, 1.35, 0.05), premium: rng.step(0.045, 0.055, 0.005), debtCost: rng.step(0.064, 0.076, 0.002), weight: rng.step(0.2, 0.35, 0.05), forever: rng.step(0.02, 0.03, 0.005),
  };
  const { ev, ebitda, terminal } = rough(base), cash = Math.round((ev * rng.float(0.04, 0.08, 2)) / 5) * 5, each = rng.int(24, 62), low = rng.float(0.75, 0.92, 2), k = (base.weight / (1 - base.weight)) * low, debt = Math.round((k * (ev + cash)) / (1 + k) / 10) * 10, shares = Math.round((ev - debt + cash) / each);
  return { ...base, debt, cash, shares, multiple: Math.round((terminal / ebitda + rng.pick([-1, 1]) * rng.float(0.7, 1.4, 1)) * 2) / 2, price: Math.round(each * low) };
}

export function build(c: Firm, name: string): Written {
  return buildBook({
    years: { past: [2026], ahead: [...YEARS] },
    sheets: [
      sheet('Inputs', [
        section('Year by year'),
        row('growth', 'Revenue growth', c.growth, 'percent'),
        row('margin', 'EBITDA margin', c.margin, 'percent'),
        row('capex_pct', 'Capital spending, share of revenue', c.capex, 'percent'),
        section('The same in every year'),
        cell('da_pct', 'Depreciation, share of revenue', c.da, 'percent'),
        cell('nwc_pct', 'Net working capital, share of revenue', c.nwc, 'percent'),
        cell('tax', 'Tax rate', c.tax, 'percent'),
        section('What money costs'),
        cell('risk_free', 'Yield on ten-year Treasuries', c.riskFree, 'percent'),
        cell('beta', 'Beta, with this company’s debt in it', c.beta, { num: '0.00_)', unit: '' }),
        cell('premium', 'What stocks pay above Treasuries', c.premium, 'percent'),
        cell('debt_cost', 'Interest rate on its debt', c.debtCost, 'percent'),
        cell('weight', 'Debt, share of all its capital', c.weight, 'percent'),
        cell('bump', 'For the last answer: WACC higher by', 0.01, 'percent'),
        section('After 2031'),
        cell('g', 'Growth of the cash, forever', c.forever, 'percent'),
        cell('multiple', 'Or a sale at this multiple of 2031 EBITDA', c.multiple, 'multiple'),
        section('Today, at the end of 2026'),
        cell('sales', 'Revenue in 2026', c.revenue),
        cell('today', 'Valued at the end of', 2026, { style: 'switch', unit: '' }),
        cell('debt', 'Debt', c.debt),
        cell('cash', 'Cash', c.cash),
        cell('shares', 'Diluted shares', c.shares, 'shares'),
        cell('price', 'Share price', c.price, 'price'),
      ], { title: `${name}: inputs` }),
      sheet('Model', [
        section('Answers'),
        cell('a_wacc', 'WACC', '=wacc', 'percent'),
        cell('a_near', 'Unlevered free cash flow in 2027', '=at(fcf,2027)'),
        cell('a_far', 'Unlevered free cash flow in 2031', '=at(fcf,2031)'),
        cell('a_ev', 'Enterprise value, growing forever', '=at(ev,forever)'),
        cell('a_after', 'Part of it that comes after 2031', '=at(tv_pv,forever)/at(ev,forever)', 'percent'),
        cell('a_price', 'Per share, growing forever', '=at(per_share,forever)', 'price'),
        cell('a_upside', 'Above or below the share price', '=a_price/price-1', 'percent'),
        cell('a_sold', 'Per share, sold at the multiple', '=at(per_share,sold)', 'price'),
        cell('a_bump', 'Per share, growing forever, at the higher WACC', '=(NPV(wacc+bump,ahead(fcf))+last(fcf)*(1+g)/(wacc+bump-g)/(1+wacc+bump)^last(t)-debt+cash)/shares', 'price'),
        section('Discount rate'),
        cell('equity_cost', 'Cost of equity', '=risk_free+beta*premium', 'percent'),
        cell('after_tax', 'Cost of debt after tax', '=debt_cost*(1-tax)', 'percent'),
        cell('wacc', 'WACC', '=(1-weight)*equity_cost+weight*after_tax', 'total percent'),
        section('Free cash flow'),
        row('revenue', 'Revenue', '=prev(revenue)*(1+growth)', { past: ['=sales'] }),
        row('ebitda', 'EBITDA', '=revenue*margin', { only: 'ahead' }),
        row('da', 'Depreciation', '=revenue*da_pct', { only: 'ahead' }),
        row('ebit', 'EBIT', '=ebitda-da', { only: 'ahead', style: 'total' }),
        row('taxes', 'Taxes on EBIT', '=-ebit*tax', { only: 'ahead' }),
        row('back', 'Depreciation, put back', '=da', { only: 'ahead' }),
        row('capex', 'Capital spending', '=-revenue*capex_pct', { only: 'ahead' }),
        row('nwc', 'Net working capital', '=revenue*nwc_pct'),
        row('tied', 'Cash from working capital', '=prev(nwc)-nwc', { only: 'ahead' }),
        row('fcf', 'Unlevered free cash flow', '=ebit+taxes+back+capex+tied', { only: 'ahead', style: 'total' }),
        section('Brought back to today'),
        row('t', 'Years from today', '=year-today', { only: 'ahead', style: 'switch' }),
        row('factor', 'Discount factor', '=1/(1+wacc)^t', { only: 'ahead', style: 'factor' }),
        row('pv', 'Present value', '=fcf*factor', { only: 'ahead' }),
        cell('sum_pv', 'Five years together', '=SUM(ahead(pv))', 'total'),
        cell('check', 'Check: NPV of the same cash, less the line above', '=ROUND(NPV(wacc,ahead(fcf))-sum_pv,3)', 'check'),
        section('After 2031, and down to a share'),
        table('ways', 'Terminal value', [{ key: 'forever', label: 'Grows forever' }, { key: 'sold', label: 'Sold at a multiple' }], [
          { key: 'tv', label: 'In 2031', cells: { forever: '=last(fcf)*(1+g)/(wacc-g)', sold: '=last(ebitda)*multiple' } },
        ], [
          { key: 'tv_pv', label: 'Today', formula: '=tv*last(factor)' },
          { key: 'ev', label: 'Enterprise value', formula: '=sum_pv+tv_pv', style: 'total' },
          { key: 'equity', label: 'Equity value', formula: '=ev-debt+cash' },
          { key: 'per_share', label: 'Per share', formula: '=equity/shares', style: 'total price' },
        ]),
      ], { title: `${name}: discounted cash flow`, subtitle: '$ in millions, except per share' }),
    ],
  });
}
