/** A five-year DCF: discount factors, two ways to value everything after the forecast, a price per share, and a sensitivity table. */
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, row, section, sensitivity, sheet, table, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export const YEARS = [2027, 2028, 2029, 2030, 2031] as const;
export interface Case { ebitda: readonly number[]; fcf: readonly number[]; wacc: number; growth: number; multiple: number; netDebt: number; shares: number; price: number }
export function draw(rng: Rng): Case {
  const tenth = (x: number): number => Math.round(x * 10) / 10, start = rng.step(150, 260, 10), g = [0.09, 0.08, 0.07, 0.06, 0.05].map((x) => x + rng.pick([-0.01, 0, 0.01])), kept = [0.4, 0.43, 0.46, 0.5, 0.52].map((x) => x + rng.pick([-0.01, 0, 0.01]));
  let e = start;
  const ebitda = g.map((x) => tenth((e *= 1 + x))), fcf = ebitda.map((x, i) => tenth(x * kept[i])), wacc = rng.step(0.085, 0.1, 0.005), growth = rng.step(0.02, 0.03, 0.005);
  // The multiple sits within a turn and a half of what the growth method comes to, on either side.
  const implied = (fcf[4] * (1 + growth)) / (wacc - growth) / ebitda[4], multiple = Math.round((implied + rng.pick([-1, 1]) * rng.float(0.8, 1.5, 1)) * 2) / 2;
  const ev = 0.7 * ebitda[4] * multiple + 3 * fcf[2], netDebt = Math.round((ev * rng.float(0.18, 0.32, 2)) / 10) * 10, shares = rng.step(28, 60, 2);
  return { ebitda, fcf, wacc, growth, multiple, netDebt, shares, price: Math.round(((ev - netDebt) / shares) * rng.float(0.78, 0.95, 2)) };
}

export function build(c: Case): Written {
  const around = (x: number, step: number): number[] => [-2, -1, 0, 1, 2].map((i) => Math.round((x + i * step) * 1e6) / 1e6);
  return buildBook({
    years: { ahead: [...YEARS] },
    sheets: [sheet('Model', [
      section('What we assume'),
      cell('today', 'Valued at the end of', 2026, { style: 'switch', unit: '' }),
      cell('wacc', 'WACC', c.wacc, 'percent'),
      cell('g', 'Growth after 2031, forever', c.growth, 'percent'),
      cell('multiple', 'Or: sold in 2031 at this multiple of EBITDA', c.multiple, 'multiple'),
      cell('net_debt', 'Net debt today', c.netDebt),
      cell('shares', 'Diluted shares', c.shares, 'shares'),
      cell('traded', 'Share price today', c.price, 'price'),
      section('The forecast'),
      row('ebitda', 'EBITDA', c.ebitda),
      row('fcf', 'Unlevered free cash flow', c.fcf),
      section('What it is worth today'),
      row('t', 'Years from today', '=year-today', 'switch'),
      row('factor', 'Discount factor', '=1/(1+wacc)^t', 'factor'),
      row('pv', 'Present value of the cash', '=fcf*factor'),
      cell('sum_pv', 'Five years together', '=SUM(ahead(pv))', 'total'),
      section('Everything after 2031, two ways'),
      table('ways', 'The value of the years after the forecast', [{ key: 'forever', label: 'Grows forever' }, { key: 'sold', label: 'Sold at a multiple' }], [
        { key: 'tv', label: 'Terminal value, in 2031', cells: { forever: '=last(fcf)*(1+g)/(wacc-g)', sold: '=last(ebitda)*multiple' } },
      ], [
        { key: 'tv_pv', label: 'The same, today', formula: '=tv*last(factor)' },
        { key: 'ev', label: 'Enterprise value', formula: '=sum_pv+tv_pv', style: 'total' },
        { key: 'tv_share', label: 'Part of it that comes after 2031', formula: '=tv_pv/ev', style: 'percent' },
        { key: 'equity', label: 'Equity value', formula: '=ev-net_debt' },
        { key: 'per_share', label: 'Per share', formula: '=equity/shares', style: 'total price' },
      ]),
      section('Does one method believe the other?'),
      cell('implied_multiple', 'Growing forever is like selling at', '=at(tv,forever)/last(ebitda)', 'multiple'),
      cell('implied_growth', 'Selling at the multiple is like growing at', '=(at(tv,sold)*wacc-last(fcf))/(at(tv,sold)+last(fcf))', 'percent'),
      cell('by_growth', 'Per share when it grows forever', '=at(per_share,forever)', 'price'),
      cell('upside', 'Above or below today’s price', '=by_growth/traded-1', 'percent'),
      sensitivity('grid', 'Per share: WACC down, growth across', { of: 'by_growth', across: ['g', around(c.growth, 0.005)], down: ['wacc', around(c.wacc, 0.005)] }),
    ], { title: 'Marlow Bridge Coffee: discounted cash flow', subtitle: '$ in millions, except per share' })],
  });
}

const both = (key: string) => (['forever', 'sold'] as const).map((c) => [key, c] as const);
export const models: ModelTask[] = [{
  id: 'dcf.five-years', kind: 'lab', title: 'A five-year DCF', blurb: 'Discount five years of cash, value the rest two ways, and find out how much the answer rests on two numbers.',
  skills: ['dcf.discount', 'dcf.tv', 'dcf.sens'], level: 2, minutes: 15, from: 'dana',
  note: 'Marlow Bridge roasts coffee and has 300 shops. The forecast is done, and so is the discount rate. What is missing is the part that makes it a valuation.\n\nCash is counted at the end of each year. For everything after 2031 I want both methods side by side: growth forever, and a sale at a multiple. When they disagree, they assume different things about the years after 2031, and the two lines near the bottom show how far apart they are. The table under them fills itself in once the rest works.',
  make(rng) {
    const c = draw(rng), w = build(c), { n, $, x, pct } = reading(w), dollars = (key: string, col?: string): string => `$${n(key, col).toFixed(2)}`, more = c.multiple > n('implied_multiple');
    const grid = w.tables.grid, at = (r: number, col: number): string => `$${(reading(w).book.value({ sheet: 'Model', row: r, col }) as number).toFixed(2)}`;
    return lab(w, [
      {
        say: 'What is a dollar worth that comes at the end of 2027? And one that comes in 2031? Work out the factor for each year, then use it on the cash.',
        fill: ['factor', 'pv'],
        hints: ['A dollar put away today at the WACC grows by one plus the WACC every year. The factor asks how much you need today to have one dollar then.', 'One over (1 + WACC) to the power of the years. Keep the WACC still with $ signs, and let the years move.'],
        after: `At ${pct('wacc', undefined, 1)}, a dollar from 2031 is worth ${Math.round(n('factor', 2031) * 100)} cents today.`,
      },
      {
        say: 'Add up the five years. Then the first way to value the rest: the cash of 2031 grows a little every year and never stops.',
        fill: ['sum_pv', ['tv', 'forever']],
        hints: ['The formula wants the cash of the first year after the forecast, so let the 2031 cash grow once.', 'That cash over the WACC less the growth rate.'],
        after: `${$('tv', 'forever')}, from a business that makes ${$('fcf', 2031)} a year. If the growth rate were close to the WACC, this number would run off to infinity, so nobody should go above what the economy can do.`,
      },
      {
        say: 'The second way: somebody buys the company at the end of 2031 and pays a multiple of that year’s EBITDA. Then bring both back to today.',
        fill: [['tv', 'sold'], ...both('tv_pv')],
        hints: ['A multiple times the EBITDA of 2031.', 'Both terminal values stand at the end of 2031, so both use the factor of 2031 and not a sixth year.'],
        after: `${$('tv', 'sold')} in 2031 is ${$('tv_pv', 'sold')} today. Forgetting to discount the terminal value is the most expensive slip in a DCF.`,
      },
      {
        say: 'Go on to the price: enterprise value, how much of it comes after 2031, and what is left for each share.',
        fill: [...both('ev'), ...both('tv_share'), ...both('equity'), ...both('per_share')],
        hints: ['Enterprise value is the five years plus the terminal value of today.', 'Net debt comes off, and then divide by the shares. Both columns have the same formulas, so copy across.'],
        after: `${dollars('per_share', 'forever')} against ${dollars('per_share', 'sold')}. ${pct('tv_share', 'forever', 0)} of the first one comes from years nobody has forecast. Say that before somebody asks.`,
      },
      {
        say: 'Let each method check the other. What multiple does growing forever stand for? And how fast would the cash have to grow to earn that multiple?',
        fill: ['implied_multiple', 'implied_growth'],
        hints: ['The first is simple: the terminal value over the EBITDA of 2031.', 'For the second, turn the growth formula around: take the terminal value times the WACC, less the cash of 2031, and divide by the terminal value plus the cash of 2031.'],
        after: `${x('multiple')} is ${more ? 'more' : 'less'} than the ${x('implied_multiple')} that ${pct('g', undefined, 1)} growth stands for. It takes ${pct('implied_growth', undefined, 1)} forever to believe it. Now read the table: half a point more WACC takes the price from ${dollars('by_growth')} to ${at(grid.top + 4, grid.left + 3)}.`,
      },
    ], `At a WACC of ${pct('wacc', undefined, 1)}, Marlow Bridge is worth ${dollars('per_share', 'forever')} a share if it grows ${pct('g', undefined, 1)} forever and ${dollars('per_share', 'sold')} if it is sold at ${x('multiple')}. The stock is at $${c.price}.`);
  },
  say: 'I forecast unlevered free cash flow for five years and discount it at the WACC. For the years after that I use two methods: the Gordon growth formula, and an exit multiple on the last year’s EBITDA. I check one with the other by asking what multiple the growth rate implies. The terminal value is often two thirds of the answer or more, so I show a table of WACC against growth. Then I take off net debt and divide by diluted shares.',
}];
