/** The paper LBO on a sheet: the interview question done with formulas, so that every step of it can be seen. */
import { say as usd } from '~/core/fmt';
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, row, section, sensitivity, sheet, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export const YEARS = [1, 2, 3, 4, 5].map((n) => 2026 + n);
export interface Paper { revenue: number; margin: number; growth: number; multiple: number; debt: number; rate: number; da: number; capex: number; nwc: number; tax: number }
/** Round numbers, as they are given in an interview. */
export function draw(rng: Rng): Paper {
  const p = { revenue: rng.step(300, 800, 50), margin: rng.step(0.2, 0.25, 0.05), growth: rng.step(0.05, 0.1, 0.01), multiple: rng.step(8, 11, 1), debt: rng.step(0.5, 0.6, 0.05), rate: rng.step(0.07, 0.09, 0.01), da: rng.step(0.02, 0.03, 0.01), capex: rng.step(0.03, 0.04, 0.01), nwc: rng.step(0.05, 0.1, 0.05), tax: 0.25 };
  return { ...p, debt: Math.min(p.debt, Math.floor((6 / p.multiple) * 20 + 1e-9) / 20) };
}

export function build(p: Paper): Written {
  return buildBook({
    years: { past: [2026], ahead: YEARS },
    sheets: [sheet('Model', [
      section('What the interviewer tells you'),
      cell('margin', 'EBITDA margin, every year', p.margin, 'percent'),
      cell('growth', 'Growth, every year', p.growth, 'percent'),
      cell('multiple', 'Multiple paid, and the same at the exit', p.multiple, 'multiple'),
      cell('borrowed', 'Debt, share of the price', p.debt, 'percent'),
      cell('rate', 'Interest rate', p.rate, 'percent'),
      cell('da_pct', 'Depreciation, share of revenue', p.da, 'percent'),
      cell('capex_pct', 'Capital spending, share of revenue', p.capex, 'percent'),
      cell('nwc_pct', 'Working capital, share of extra revenue', p.nwc, 'percent'),
      cell('tax', 'Tax rate', p.tax, 'percent'),
      section('The day of the deal'),
      row('revenue', 'Revenue', '=prev(revenue)*(1+growth)', { past: [p.revenue] }),
      row('ebitda', 'EBITDA', '=revenue*margin'),
      cell('price', 'Price', '=at(ebitda,2026)*multiple'),
      cell('debt', 'Debt', '=price*borrowed'),
      cell('equity', 'Equity', '=price-debt', 'total'),
      section('Five years of cash'),
      row('da', 'Depreciation', '=revenue*da_pct', { only: 'ahead' }),
      row('interest', 'Interest, the same every year', '=debt*rate', { only: 'ahead' }),
      row('taxes', 'Taxes', '=(ebitda-da-interest)*tax', { only: 'ahead' }),
      row('capex', 'Capital spending', '=revenue*capex_pct', { only: 'ahead' }),
      row('nwc', 'Working capital', '=(revenue-prev(revenue))*nwc_pct', { only: 'ahead' }),
      row('spare', 'Cash left over', '=ebitda-interest-taxes-capex-nwc', { only: 'ahead', style: 'total' }),
      section('The exit after five years'),
      cell('sale', 'Sale price', '=last(ebitda)*multiple'),
      cell('owed', 'Debt that is left', '=debt-SUM(ahead(spare))'),
      cell('back', 'What the sponsor gets', '=sale-owed', 'total'),
      cell('moic', 'Money back for each dollar', '=back/equity', { style: 'multiple', num: '0.00"x"_)' }),
      cell('irr', 'IRR', '=moic^(1/COUNT(ahead(revenue)))-1', 'total percent'),
      sensitivity('grid', 'IRR: debt down, growth across', { of: 'irr', across: ['growth', [-0.04, -0.02, 0, 0.02, 0.04].map((d) => Math.round((p.growth + d) * 100) / 100)], down: ['borrowed', [0.4, 0.5, 0.6, 0.7]] }),
    ], { title: 'A paper LBO' })],
  });
}
/** The rule of thumb nearest to a multiple of money over five years. */
const rule = (moic: number): string => (moic < 1.75 ? '1.5 times your money in five years is about 8%, and twice is about 15%' : moic < 2.25 ? 'twice your money in five years is about 15%' : moic < 2.75 ? '2.5 times your money in five years is about 20%' : moic < 3.5 ? 'three times your money in five years is about 25%' : 'three times your money in five years is about 25%, and four times is about 32%');

export const models: ModelTask[] = [{
  id: 'lbo.paper', kind: 'lab', title: 'The paper LBO on a sheet', blurb: 'The question private equity funds and sponsor groups like to ask, done in formulas: from the price to the IRR in twenty lines.',
  skills: ['lbo.paper', 'lbo.returns'], level: 1, minutes: 12, from: 'dana',
  note: 'In the interview you get a pencil and five minutes. Here you get a sheet, so that you can see what each line does to the answer. When you know the order by heart, do it on paper.\n\nThree things are simpler than in life. Interest stays the same every year, although the debt could be repaid. And the cash piles up until the exit, where it pays off part of the debt in one go. Both save you time with a pencil, and they hardly change the answer. And there are no fees, which in life take another point or two off the return.',
  make(rng) {
    const p = draw(rng), w = build(p), { n, $, pct } = reading(w), m = n('moic');
    return lab(w, [
      {
        say: 'What does the sponsor pay, and who brings the money? Take the EBITDA of 2026 times the multiple, split the price into debt and equity, and grow revenue and EBITDA for five years.',
        fill: [...YEARS.map((y) => ['revenue', y] as const), 'ebitda', 'price', 'debt', 'equity'],
        hints: ['EBITDA is revenue times the margin, in every column. The margin stays still with $ signs.', 'The price is EBITDA of 2026 times the multiple. Debt is a share of it, and equity is the rest.'],
        after: `A price of ${$('price')}, with ${$('equity')} of it from the sponsor.${p.debt > 0.5 ? ' At the end of 2026 many private lenders ask for at least half, so expect a question.' : ''} EBITDA grows from ${$('ebitda', 2026)} to ${$('ebitda', 2031)} by itself.`,
      },
      {
        say: 'Now the two lines that make profit before tax smaller than EBITDA, and the tax that follows from it.',
        fill: ['da', 'interest', 'taxes'],
        hints: ['Interest is the debt of the first day times the rate, and it is the same in every column.', 'Tax is on EBITDA less depreciation less interest. Put all of that in one pair of brackets.'],
        after: `Interest takes ${$('interest', 2027)} a year. It is deducted before tax, so a quarter of it comes back.${n('interest', 2027) > 0.301 * n('ebitda', 2027) ? ' Interest is more than 30% of EBITDA here, and US law lets a large company deduct only about that much in a year. So the real tax bill would be higher.' : ''}`,
      },
      {
        say: 'Then the cash that is left. Depreciation is not in this line, because no money leaves for it. It has done its work in the tax.',
        fill: ['capex', 'nwc', 'spare'],
        hints: ['Working capital is a share of the increase in revenue, not of revenue.', 'EBITDA less interest, taxes, capital spending and working capital. All four are written as plus numbers here, so all four come off.'],
        after: `${$('spare', 2027)} in the first year and ${$('spare', 2031)} in the last. Added up, that is the debt the company pays off by itself.`,
      },
      {
        say: 'Sell it at the end of 2031, for the multiple you paid. The lenders get what they are still owed, and the rest is yours.',
        fill: ['sale', 'owed', 'back'],
        hints: ['EBITDA of 2031 times the same multiple.', 'Debt of the first day less five years of cash.'],
        after: `The sale brings ${$('sale')}, which is ${usd(n('sale') - n('price'), 'usdm')} more than the price. Another ${usd(n('debt') - n('owed'), 'usdm')} comes from debt that is gone.`,
      },
      {
        say: 'Finish with the two numbers everybody waits for: how many times the money came back, and what that is per year.',
        fill: ['moic', 'irr'],
        hints: ['What the sponsor gets over what it put in.', 'Money went in once and came back once, so there is a short way: the multiple to the power of one over the number of years, less one. COUNT can count the years for you.'],
        after: `${m.toFixed(2)} times the money is ${pct('irr', undefined, 1)} a year. In your head: ${rule(m)}. In the table, growth always helps. More debt helps as long as the business earns more a year than the loan costs after tax, so it helps least where growth is low.`,
      },
    ], `The sponsor puts in ${$('equity')} and gets back ${$('back')}. That is ${m.toFixed(2)} times the money and an IRR of ${pct('irr', undefined, 1)}.`);
  },
  say: 'I take EBITDA times the multiple for the price, and split it into debt and equity. Then I grow EBITDA for five years. Each year I take off interest, taxes, capital spending and working capital, and what is left pays down debt. At the exit I apply the multiple to the last EBITDA, take off the debt that remains, and divide by the equity I put in. Twice the money in five years is about 15%, two and a half times about 20%, and three times about 25%.',
}];
