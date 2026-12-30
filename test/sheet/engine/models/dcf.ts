/** A discounted cash flow on one page, with a table of share prices by discount rate and growth. The test compares it with `runDcf` in src/finance. */
import type { DcfInput } from '~/finance/dcf';
import { buildBook, cell, gap, row, section, sheet, sensitivity, type Written } from '~/sheet/engine/write';

export const DCF = {
  revenue: 800, growth: [0.09, 0.08, 0.07, 0.06, 0.05], margin: [0.16, 0.165, 0.17, 0.175, 0.175], da: 0.035, capex: 0.04, workingCapital: 0.12, tax: 0.25,
  rate: 0.095, forever: 0.025, mid: false, debt: 350, cash: 90, shares: 48,
};
export const RATES = [0.085, 0.09, 0.095, 0.1, 0.105], FOREVER = [0.015, 0.02, 0.025, 0.03, 0.035];

export const dcfInput = (x = DCF): DcfInput => ({
  forecast: { revenue: x.revenue, years: x.growth.length, growth: x.growth, ebitMargin: x.margin, da: [x.da], capex: [x.capex], workingCapital: [x.workingCapital], tax: x.tax },
  rate: x.rate, mid: x.mid, terminal: { growth: x.forever }, claims: { debt: x.debt, cash: x.cash }, stack: { basicShares: x.shares },
});

export const dcfModel = (x = DCF): Written => buildBook({
  years: { past: [2026], ahead: [2027, 2028, 2029, 2030, 2031] },
  sheets: [
    sheet('DCF', [
      section('Assumptions'),
      cell('wacc', 'Discount rate (WACC)', x.rate, { style: 'percent', name: 'wacc' }),
      cell('forever', 'Growth after the forecast', x.forever, 'percent'),
      cell('tax', 'Tax rate', x.tax, 'percent'),
      cell('mid', 'Cash comes in mid-year (1 is yes, 0 is no)', x.mid ? 1 : 0, 'switch'),
      cell('debt', 'Debt', x.debt),
      cell('cash', 'Cash', x.cash),
      cell('shares', 'Diluted shares', x.shares, 'shares'),
      gap(),
      row('growth', 'Revenue growth', x.growth, 'percent'),
      row('margin', 'EBIT margin', x.margin, 'percent'),
      row('da_pct', 'D&A, share of revenue', x.growth.map(() => x.da), 'percent'),
      row('capex_pct', 'Capital spending, share of revenue', x.growth.map(() => x.capex), 'percent'),
      row('nwc_pct', 'Working capital, share of the change in revenue', x.growth.map(() => x.workingCapital), 'percent'),
      section('Free cash flow'),
      row('revenue', 'Revenue', '=prev(revenue)*(1+growth)', { past: [x.revenue] }),
      row('ebit', 'EBIT', '=revenue*margin'),
      row('taxes', 'Taxes on EBIT', '=MAX(0,ebit)*tax'),
      row('da', 'Depreciation and amortization', '=revenue*da_pct'),
      row('capex', 'Capital spending', '=revenue*capex_pct'),
      row('nwc', 'Increase in working capital', '=(revenue-prev(revenue))*nwc_pct'),
      row('fcf', 'Unlevered free cash flow', '=ebit-taxes+da-capex-nwc', 'total'),
      section('Value today'),
      row('period', 'Years from today', '=year-first(year)+IF(mid=1,0.5,1)', { style: 'factor', unit: 'years', only: 'ahead' }),
      row('discount', 'Discount factor', '=1/(1+wacc)^period', 'factor'),
      row('pv', 'Present value of cash flow', '=fcf*discount'),
      gap(),
      cell('pv_sum', 'Present value of the forecast', '=SUM(ahead(pv))'),
      cell('tv', 'Terminal value', '=last(fcf)*(1+forever)/(wacc-forever)'),
      cell('pv_tv', 'Present value of the terminal value', '=tv*last(discount)'),
      cell('ev', 'Enterprise value', '=pv_sum+pv_tv', 'total'),
      cell('less_debt', 'Less debt', '=-debt'),
      cell('plus_cash', 'Plus cash', '=cash'),
      cell('equity', 'Equity value', '=SUM(ev:plus_cash)', 'total'),
      cell('price', 'Value per share', '=equity/shares', 'total price'),
      cell('tv_share', 'Terminal value, share of enterprise value', '=pv_tv/ev', 'percent'),
      sensitivity('prices', 'Value per share by discount rate and growth', { of: 'price', across: ['forever', FOREVER], down: ['wacc', RATES] }),
    ], { title: 'Cedar Packaging: discounted cash flow' }),
  ],
});
