/** From EBITDA to the cash a business makes for everybody who paid for it. */
import { say } from '~/core/fmt';
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, every, row, section, sheet, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export const YEARS = [2027, 2028, 2029, 2030, 2031] as const;
export interface Linen { revenue: number; growth: readonly number[]; margin: readonly number[]; da: number; capex: readonly number[]; nwc: number; tax: number; interest: readonly number[] }
/** Spending on trucks and washers is heavy while it grows and calms down later. */
export function draw(rng: Rng): Linen {
  const g = rng.step(0.09, 0.12, 0.01), m = rng.step(0.19, 0.23, 0.01), da = rng.step(0.05, 0.065, 0.005), owed = rng.step(14, 24, 2), revenue = rng.step(280, 560, 20), start = Math.min(owed, Math.floor(0.3 * revenue * (1 + g) * m));
  return {
    revenue, growth: [g, g - 0.01, g - 0.02, g - 0.04, g - 0.05], margin: [m, m, m + 0.005, m + 0.01, m + 0.01], da,
    capex: [da + 0.035, da + 0.03, da + 0.02, da + 0.01, da + 0.01], nwc: rng.step(0.08, 0.12, 0.01), tax: 0.25, interest: [start, start - 1, start - 2, start - 4, start - 6],
  };
}

export function build(c: Linen): Written {
  return buildBook({
    years: { past: [2026], ahead: [...YEARS] },
    sheets: [sheet('Model', [
      section('What we assume'),
      row('growth', 'Revenue growth', c.growth, 'percent'),
      row('margin', 'EBITDA margin', c.margin, { style: 'percent', past: [c.margin[0] - 0.005] }),
      row('da_pct', 'Depreciation and amortization, share of revenue', every(5, c.da), 'percent'),
      row('capex_pct', 'Capital spending, share of revenue', c.capex, 'percent'),
      row('nwc_pct', 'Net working capital, share of revenue', every(5, c.nwc), { style: 'percent', past: [c.nwc] }),
      cell('tax', 'Tax rate', c.tax, 'percent'),
      row('interest', 'Interest on its debt', c.interest),
      section('Profit from running the business'),
      row('revenue', 'Revenue', '=prev(revenue)*(1+growth)', { past: [c.revenue] }),
      row('ebitda', 'EBITDA', '=revenue*margin'),
      row('da', 'Depreciation and amortization', '=revenue*da_pct', { only: 'ahead' }),
      row('ebit', 'EBIT', '=ebitda-da', { only: 'ahead', style: 'total' }),
      section('From profit to cash'),
      row('taxes', 'Taxes on EBIT', '=-ebit*tax', { only: 'ahead' }),
      row('back', 'Depreciation and amortization, put back', '=da', { only: 'ahead' }),
      row('capex', 'Capital spending', '=-revenue*capex_pct', { only: 'ahead' }),
      row('nwc', 'Net working capital', '=revenue*nwc_pct'),
      row('tied', 'Cash from working capital, a minus when it is used', '=prev(nwc)-nwc', { only: 'ahead' }),
      row('fcf', 'Unlevered free cash flow', '=ebit+taxes+back+capex+tied', { only: 'ahead', style: 'total' }),
      section('Worth knowing'),
      row('kept', 'Free cash flow, share of EBITDA', '=fcf/ebitda', { only: 'ahead', style: 'percent' }),
      row('to_owners', 'If interest had to come out of it first', '=fcf-interest*(1-tax)', { only: 'ahead' }),
    ], { title: 'Fennimore Linen Service: free cash flow' })],
  });
}

export const models: ModelTask[] = [{
  id: 'dcf.free-cash', kind: 'lab', title: 'From EBITDA to free cash flow', blurb: 'Take out taxes, equipment and working capital, and see how much of a dollar of EBITDA is really cash.',
  skills: ['dcf.fcf', 'acct.cf'], level: 1, minutes: 12, from: 'theo',
  note: 'Fennimore washes sheets and uniforms for hospitals and restaurants. It has a good margin, and it buys trucks and washing machines like there is no tomorrow. So EBITDA flatters it.\n\nBuild the cash flow we will discount later. It is unlevered: the cash the business makes for lenders and owners together, before anybody has been paid. There is a line of interest among the assumptions, and it is there on purpose. Decide for yourself where it belongs.',
  make(rng) {
    const c = draw(rng), w = build(c), { n, $, pct } = reading(w), sum = (key: string): number => YEARS.reduce((a, y) => a + n(key, y), 0);
    return lab(w, [
      {
        say: 'Start at the top. Grow revenue from 2026, and take the EBITDA margin of each year.',
        fill: [['revenue', 2027], ['revenue', 2028], ['revenue', 2029], ['revenue', 2030], ['revenue', 2031], 'ebitda'],
        hints: ['Last year’s revenue times one plus this year’s growth. Write 2027 and fill it right.', 'EBITDA is revenue times the margin above it. The year 2026 has one too.'],
        after: `Revenue goes from ${$('revenue', 2026)} to ${$('revenue', 2031)}, and EBITDA from ${$('ebitda', 2026)} to ${$('ebitda', 2031)}.`,
      },
      {
        say: 'Now EBIT. Depreciation is not cash, and it still has to come off here, for one reason only: the tax office counts it.',
        fill: ['da', 'ebit'],
        hints: ['Depreciation is a share of revenue. EBIT is EBITDA less that.'],
        after: `Without depreciation, 2027 would be taxed on ${$('ebitda', 2027)}. With it, on ${$('ebit', 2027)}.`,
      },
      {
        say: 'Take the taxes on EBIT, and put depreciation back. Write the taxes as a minus, because the lines below will be added up.',
        fill: ['taxes', 'back'],
        hints: ['Use EBIT as it is. Interest would make the real tax bill smaller, and that saving is counted in the discount rate later. Counting it here as well would be twice.', 'Depreciation has done its job once the tax is worked out, so all of it comes back.'],
        after: `Taxes of ${say(-n('taxes', 2027), 'usdm')} on profit nobody has paid interest on. The company will pay less than that, because interest comes off first, and the discount rate takes care of the difference.`,
      },
      {
        say: 'Then what the business needs to keep going and to grow: trucks and washers, and the money tied up between washing the sheets and being paid for it.',
        fill: ['capex', ['nwc', 2027], ['nwc', 2028], ['nwc', 2029], ['nwc', 2030], ['nwc', 2031], 'tied'],
        hints: ['Capital spending is a share of revenue, with a minus.', 'Work out the balance of net working capital first, and then the change. When the balance goes up, cash goes down: last year less this year.'],
        after: `The balance grows by ${say(-n('tied', 2027), 'usdm')} in 2027. Only the growth of it costs cash, because the ${$('nwc', 2026)} from before is already in there.`,
      },
      {
        say: 'Add it up, and look at how much of the EBITDA is left. The last line shows what the owners alone would have after interest.',
        fill: ['fcf', 'kept'],
        hints: ['EBIT, taxes, depreciation, capital spending and working capital. The signs are in the lines already, so it is all plus. The balance of working capital is not part of the sum.', 'Free cash flow over EBITDA of the same year.'],
        after: `Fennimore turns ${pct('kept', 2027, 0)} of its EBITDA into cash in 2027 and ${pct('kept', 2031, 0)} in 2031, when it has stopped buying so many trucks. Two companies with the same EBITDA can be worth very different amounts.`,
      },
    ], `Over five years Fennimore makes ${say(sum('ebitda'), 'usdm')} of EBITDA and ${say(sum('fcf'), 'usdm')} of free cash flow, which is ${Math.round((sum('fcf') / sum('ebitda')) * 100)} cents on the dollar.`);
  },
  say: 'I start from EBITDA and take off depreciation to get EBIT, because that is what is taxed. I take taxes on EBIT, add the depreciation back, and then subtract capital spending and the increase in net working capital. That is unlevered free cash flow. Interest is not in it, because this cash belongs to lenders and shareholders together, and the tax saving from interest is already in the WACC. I would check it against EBITDA to see how much taxes, equipment and growth take out of it.',
}];
