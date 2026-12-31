/** Two sets of books: the tax in the accounts, the tax that is paid, and where the difference is stored. */
import { say } from '~/core/fmt';
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, row, section, sheet, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export const YEARS = [2027, 2028, 2029, 2030] as const;
export interface Company { ebitda: readonly number[]; bookDep: number; taxDep: readonly number[]; loss: number; liability: number }
/** Tax depreciation runs ahead of the books and then falls behind. The old loss lasts two or three years under the 80% limit. */
export function draw(rng: Rng): Company {
  const e = rng.step(60, 100, 4), ebitda = YEARS.map((_, i) => Math.round(e * (1 + rng.step(0.04, 0.08, 0.01)) ** i)), bookDep = Math.round(e * 0.2), ahead = Math.round(bookDep * rng.step(0.5, 0.8, 0.1)), taxDep = [bookDep + ahead, bookDep + Math.round(ahead / 2), bookDep - Math.round(ahead / 4), bookDep - Math.round(ahead / 2)];
  const income = ebitda.map((x, i) => x - taxDep[i]), loss = Math.round((income[0] * 0.8 + income[1] * rng.step(0.8, 1.3, 0.1)) / 2) * 2;
  return { ebitda, bookDep, taxDep, loss, liability: rng.int(4, 9) };
}

export function build(c: Company): Written {
  return buildBook({
    years: { past: [2026], ahead: [...YEARS] },
    sheets: [sheet('Model', [
      section('What we know'),
      row('ebitda', 'EBITDA', c.ebitda),
      row('book_dep', 'Depreciation in the accounts', YEARS.map(() => c.bookDep)),
      row('tax_dep', 'Depreciation on the tax return', c.taxDep),
      cell('tax', 'Tax rate', 0.25, 'percent'),
      cell('limit', 'Share of income an old loss can cover', 0.8, 'percent'),
      section('In the accounts'),
      row('pretax', 'Income before tax', '=ebitda-book_dep', { only: 'ahead' }),
      row('book_tax', 'Tax expense', '=pretax*tax', { only: 'ahead' }),
      row('net_income', 'Net income', '=pretax-book_tax', { only: 'ahead', style: 'total' }),
      section('On the tax return'),
      row('income', 'Income before the old loss', '=ebitda-tax_dep', { only: 'ahead' }),
      row('used', 'Old loss used', '=MIN(prev(loss),limit*MAX(0,income))', { only: 'ahead' }),
      row('taxable', 'Taxable income', '=income-used', { only: 'ahead', style: 'total' }),
      row('paid', 'Tax paid in cash', '=MAX(0,taxable)*tax', { only: 'ahead' }),
      row('loss', 'Old loss left at the end of the year', '=prev(loss)-used', { past: [c.loss] }),
      section('Where the difference is stored'),
      row('deferred', 'Deferred tax: expense less what was paid', '=book_tax-paid', { only: 'ahead' }),
      row('asset', 'Deferred tax asset, from the loss', '=loss*tax'),
      row('liability', 'Deferred tax liability, from depreciation', '=prev(liability)+(tax_dep-book_dep)*tax', { past: [c.liability] }),
      row('check', 'Check: deferred tax against the two balances', '=ROUND(deferred-(prev(asset)-asset)-(liability-prev(liability)),3)', { only: 'ahead', style: 'check' }),
    ], { title: 'Osprey Instruments: taxes' })],
  });
}

export const models: ModelTask[] = [{
  id: 'acct.old-loss', kind: 'lab', title: 'Deferred taxes and an old loss', blurb: 'Work out the tax in the accounts and the tax that is paid, and find where the gap between them sits.',
  skills: ['acct.tax', 'acct.link'], level: 3, minutes: 15, from: 'renata',
  note: 'Osprey makes lab instruments. It had bad years, so it carries an old tax loss, and it depreciates its machines faster on the tax return than in its accounts. Both make the tax it pays smaller than the tax it reports.\n\nInterviewers like this one because most people stop at “timing difference”. Build both sides and you will be able to say where the money is. The loss is from after 2017, so by US rules it lasts forever and can cover at most 80% of a year’s taxable income. The check at the bottom is zero when the two balances explain the whole gap.',
  make(rng) {
    const c = draw(rng), w = build(c), { n, $ } = reading(w), gone = YEARS.find((y) => n('loss', y) < 0.05), saved = YEARS.reduce((t, y) => t + n('used', y), 0) * 0.25;
    return lab(w, [
      {
        say: 'Begin with the accounts, the side shareholders see. Tax expense is the rate times income before tax. The old loss changes nothing here, and neither does the faster depreciation.',
        fill: ['book_tax'],
        hints: ['One multiplication. The rate is a single cell, so hold it still with $ signs and fill right.'],
        after: `The accounts show ${$('book_tax', 2027)} of tax in 2027. Hold on to that number.`,
      },
      {
        say: 'Now the tax return, for 2027 first. Income before the old loss uses the faster depreciation. Then use the loss: as much as is left, but never more than 80% of this year’s income.',
        fill: [['income', 2027], ['used', 2027]],
        hints: ['Same EBITDA, other depreciation.', 'The smaller of two numbers: the loss left at the end of last year, and the limit times this year’s income. If income were negative there would be nothing to cover, so keep it from going below zero.'],
        after: `The company has ${$('loss', 2026)} of losses in the drawer, and the law lets it use ${$('used', 2027)} of them this year.`,
      },
      {
        say: 'Finish 2027: what is left to be taxed, the tax that is really paid, and what remains of the loss.',
        fill: [['taxable', 2027], ['paid', 2027], ['loss', 2027]],
        hints: ['Taxable income is income less the loss used. Tax is the rate times that, and never below zero.', 'The loss goes down by whatever was used.'],
        after: `Osprey reports ${$('book_tax', 2027)} of tax and pays ${$('paid', 2027)}. It pays something even with losses left over, because of the 80% limit.`,
      },
      {
        say: 'Copy the five lines of the tax return across to 2030. Select them together with the three columns to their right and press Ctrl+R (on a phone, open the menu and tap Copy right from the first column). The loss takes care of itself: MIN stops when there is nothing left.',
        fill: [2028, 2029, 2030].flatMap((y) => ['income', 'used', 'taxable', 'paid', 'loss'].map((key) => [key, y] as const)),
        hints: ['If the copies look wrong, check the $ signs on the limit and on the tax rate. Both are single cells.'],
        after: gone ? `The loss is gone by the end of ${gone}, and by 2030 the company pays ${$('paid', 2030)}. A buyer who looks only at the first two years would think this company hardly pays tax.` : `Some of the loss is still left in 2030. By then the company pays ${$('paid', 2030)} a year.`,
      },
      {
        say: 'Now the difference. Deferred tax is what was reported less what was paid. It goes on the cash flow statement as a plus, because it is an expense nobody has paid yet.',
        fill: ['deferred'],
        hints: ['Tax expense from the accounts, less tax paid in cash.'],
        after: `It is ${$('deferred', 2027)} in 2027 and turns into ${say(Math.abs(n('deferred', 2030)), 'usdm')} the other way by 2030, when the company pays more than it reports.`,
      },
      {
        say: 'Last, the balance sheet, where the difference is stored. The old loss is an asset: it will save tax later. The faster depreciation is a liability: that tax was only put off. The check should go to zero in every year.',
        fill: ['asset', ['liability', 2027], ['liability', 2028], ['liability', 2029], ['liability', 2030]],
        hints: ['The asset is the loss that is left times the tax rate. A loss of 100 saves 25 one day.', 'The liability moves by the gap between the two kinds of depreciation, times the rate. When tax depreciation is higher it grows, and when it is lower it shrinks.'],
        after: `The asset runs down from ${$('asset', 2026)} to ${n('asset', 2030) < 0.05 ? 'nothing' : $('asset', 2030)} as the loss is used. The liability rises to ${$('liability', 2028)} and then unwinds.`,
      },
    ], `The old loss saves ${say(saved, 'usdm')} of tax in cash. Net income shows none of it. The cash flow statement does, as deferred tax, and the deferred tax asset shrinks as the loss is used.`);
  },
  say: 'Companies keep one set of numbers for shareholders and one for the tax authorities. Book tax is the rate times book income. Cash tax uses tax depreciation and any old losses, which in the US can cover up to 80% of taxable income. The gap is deferred tax. Faster tax depreciation creates a liability, because that tax comes later. An unused loss is an asset, as long as the company is likely to earn enough to use it. When I model it, the two balances have to explain the whole gap.',
}];
