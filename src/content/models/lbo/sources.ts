/** Sources and uses: what a buyout costs, who pays for it, and what is left for the sponsor to put in. */
import { say } from '~/core/fmt';
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, entry, section, sheet, table, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export interface Deal { ebitda: number; multiple: number; oldDebt: number; oldCash: number; minCash: number; term: number; notes: number; dealFee: number; loanFee: number; roll: number }
/** Lenders stop at about 60% of the price, so a cheap business carries fewer turns. */
export function draw(rng: Rng): Deal {
  const ebitda = rng.step(60, 140, 5), multiple = rng.step(8, 11, 0.5), ev = ebitda * multiple, term = rng.step(3, 4, 0.5), oldDebt = Math.round((ev * rng.float(0.15, 0.3, 2)) / 5) * 5;
  return { ebitda, multiple, oldDebt, oldCash: rng.step(20, 45, 5), minCash: rng.step(10, 20, 5), term, notes: Math.min(rng.step(1, 2, 0.5), Math.floor((multiple * 0.6 - term) * 2) / 2), dealFee: 0.02, loanFee: rng.step(0.02, 0.03, 0.005), roll: Math.round((ev * rng.float(0.04, 0.07, 2)) / 5) * 5 };
}

export function build(d: Deal): Written {
  const cols = (key: string) => [{ key, label: 'Amount' }, { key: `${key}_x`, label: 'Times EBITDA', formula: `=${key}/ebitda`, style: 'multiple' }] as const;
  return buildBook({
    sheets: [sheet('Model', [
      section('The deal'),
      cell('ebitda', 'EBITDA, last twelve months', d.ebitda),
      cell('multiple', 'Multiple paid', d.multiple, 'multiple'),
      cell('old_debt', 'Debt the company has, repaid at closing', d.oldDebt),
      cell('old_cash', 'Cash the company has', d.oldCash),
      cell('min_cash', 'Cash it needs to keep running', d.minCash),
      cell('term_x', 'Term loan, times EBITDA', d.term, 'multiple'),
      cell('notes_x', 'Senior notes, times EBITDA', d.notes, 'multiple'),
      cell('deal_fee', 'Bankers and lawyers, share of enterprise value', d.dealFee, 'percent'),
      cell('loan_fee', 'Fee on the new debt', d.loanFee, 'percent'),
      cell('stays', 'What the managers leave in', d.roll),
      section('The price'),
      cell('ev', 'Enterprise value', '=ebitda*multiple'),
      cell('equity_price', 'What the sellers get for their shares', '=ev-old_debt+old_cash', 'total'),
      section('Uses'),
      table('uses', 'Where the money goes', cols('cost'), [
        entry('shares', 'Buy the shares', { cost: '=equity_price' }),
        entry('repay', 'Repay the old debt', { cost: '=old_debt' }),
        entry('fees', 'Bankers and lawyers', { cost: '=ev*deal_fee' }),
        entry('loan_fees', 'Fees on the new debt', { cost: '=(at(term,money)+at(notes,money))*loan_fee' }),
        entry('till', 'Cash left in the company', { cost: '=min_cash' }),
      ], [{ key: 'uses_total', label: 'Total uses', formula: '=SUM(column)', style: 'total', columns: ['cost', 'cost_x'] }]),
      section('Sources'),
      table('sources', 'Where it comes from', cols('money'), [
        entry('found', 'Cash found in the company', { money: '=old_cash' }),
        entry('term', 'Term loan', { money: '=ebitda*term_x' }),
        entry('notes', 'Senior notes', { money: '=ebitda*notes_x' }),
        entry('rolled', 'Managers', { money: '=stays' }),
        entry('sponsor', 'Sponsor', { money: '=at(uses_total,cost)-SUM(at(found,money):at(rolled,money))' }),
      ], [{ key: 'sources_total', label: 'Total sources', formula: '=SUM(column)', style: 'total', columns: ['money', 'money_x'] }]),
      section('What a lender asks first'),
      cell('leverage', 'New debt to EBITDA', '=(at(term,money)+at(notes,money))/ebitda', 'multiple'),
      cell('cushion', 'Sponsor and managers, share of debt and equity', '=(at(sponsor,money)+at(rolled,money))/(at(sources_total,money)-old_cash)', 'percent'),
      cell('owned', 'Part of the equity the sponsor owns', '=at(sponsor,money)/(at(sponsor,money)+at(rolled,money))', 'percent'),
    ], { title: 'Dunmere Ovens: sources and uses' })],
  });
}

const costs = (...keys: string[]) => keys.map((k) => [k, 'cost'] as const), loans = (...keys: string[]) => keys.map((k) => [k, 'money'] as const);
export const models: ModelTask[] = [{
  id: 'lbo.sources', kind: 'lab', title: 'Sources and uses', blurb: 'List what a buyout costs and who pays for it. The sponsor writes the check for whatever is missing.',
  skills: ['lbo.su', 'ev.bridge'], level: 1, minutes: 10, from: 'theo',
  note: 'Every buyout model starts with this page. On one side stands what has to be paid on the day of the deal, and on the other who pays it. Both sides come to the same total, because the sponsor puts in whatever is missing.\n\nDunmere builds ovens for restaurants. A fund wants it, two groups of lenders are ready, and the managers leave some of their money in. Work out the price first. Mind the cash: there is some in the company today, and some has to stay.',
  make(rng) {
    const w = build(draw(rng)), { n, $, x, pct } = reading(w), a = (key: string): string => $(key, 'money'), owing = n('term', 'money') + n('notes', 'money');
    return lab(w, [
      {
        say: 'Start with the price. The multiple gives you the value of the business, and from there you go to what the sellers get for their shares.',
        fill: ['ev', 'equity_price'],
        hints: ['Enterprise value is EBITDA times the multiple.', 'The lenders of the company are paid out of that, so its debt comes off. Its cash belongs to the sellers, so it goes on top.'],
        after: `The business costs ${$('ev')}, and the sellers get ${$('equity_price')} for their shares.`,
      },
      {
        say: 'Fill in the uses, apart from the fee on the new debt. Everything that needs money on the day of closing belongs here.',
        fill: costs('shares', 'repay', 'fees', 'till'),
        hints: ['Link the first two from above. The bankers and lawyers take a share of enterprise value.', 'The cash that stays in the company is a use as well. Somebody has to pay for it.'],
        after: `Buying the shares and repaying the old debt come to ${$('ev')} plus the ${$('old_cash')} of cash that is bought along with the company.`,
      },
      {
        say: 'Now the lenders. They think in turns of EBITDA. When you have both loans, go back and work out the fee they charge.',
        fill: [...loans('term', 'notes'), ...costs('loan_fees')],
        hints: ['Each loan is EBITDA times its number of turns.', 'The fee is a share of both loans added together. It is a use, although the loans are sources.'],
        after: `${$('ebitda')} of EBITDA carries ${a('term')} of term loan and ${a('notes')} of notes. That is ${x('leverage')} in total, and it is the number every lender starts from.`,
      },
      {
        say: 'Add up the uses. Then list the cash that is found in the company and what the managers leave in, and let the sponsor pay the rest.',
        fill: [...costs('uses_total'), ...loans('found', 'rolled', 'sponsor', 'sources_total')],
        hints: ['Total uses first, because the sponsor’s check depends on it.', 'The sponsor pays total uses less every other source. Do not type it, or the page stops adding up when the price moves.'],
        after: `The sponsor writes a check for ${a('sponsor')}. Both sides come to ${a('sources_total')}, and they always will, because the last line was made to fit.`,
      },
      {
        say: 'Read the page the way a lender does. Show every line in turns of EBITDA, and work out how much of the new money is equity.',
        fill: ['cost_x', 'money_x', 'leverage', 'cushion', 'owned'],
        hints: ['The turns are each amount over EBITDA. Hold EBITDA still with $ signs and fill both tables.', 'For the share of equity, leave the company’s own cash out of the total. Nobody new is putting that in.', 'The sponsor and the managers own the equity together, in proportion to what they put in.'],
        after: `Equity is ${pct('cushion', undefined, 0)} of the new money.${n('cushion') < 0.5 ? ' At the end of 2026 many private lenders ask for at least half, so expect a question.' : ''} If the business lost a third of its value, it would be worth ${say(n('ev') * 2 / 3, 'usdm', 0)} against ${say(owing, 'usdm', 0)} of new debt, so the lenders would still be covered.`,
      },
    ], `It takes ${$('uses_total', 'cost')} to close. The new debt brings ${a('term')} and ${a('notes')}, and the sponsor puts in ${a('sponsor')} for ${pct('owned', undefined, 0)} of the equity.`);
  },
  say: 'I start with uses: the price of the equity, the old debt that has to be repaid, the fees, and any cash the business needs on day one. Then the sources: each layer of new debt as turns of EBITDA, cash that is already in the company, and what management rolls over. The sponsor’s equity is the plug, so it is total uses less everything else. Then I check that leverage and the equity share are something lenders would accept today.',
}];
