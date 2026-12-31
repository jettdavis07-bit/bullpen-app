/** A merger over three years on two sheets: the offer, goodwill, the lines that change net income, and earnings per share with and without the deal. */
import type { Rng } from '~/core/rng';
import { buildBook, cell, row, section, sheet, type Written } from '~/sheet/engine';

export const YEARS = [2027, 2028, 2029] as const;
export interface Merger {
  buyer: { income: readonly number[]; shares: number; price: number; ebitda: number; debt: number };
  target: { income: readonly number[]; shares: number; price: number; ebitda: number; debt: number; book: number };
  premium: number; cash: number; stock: number; cashRate: number; debtRate: number; dealFee: number; loanFee: number; feeYears: number; tax: number;
  names: number; life: number; synergies: number; reached: readonly number[];
}
const grow = (first: number, rate: number): number[] => [0, 1, 2].map((i) => Math.round(first * (1 + rate) ** i));
export function draw(rng: Rng): Merger {
  const shares = rng.step(120, 260, 10), eps = rng.float(1.8, 3, 2), few = rng.step(25, 50, 5), theirs = rng.float(1.2, 2, 2), price = Math.round(eps * rng.float(13, 19, 1)), quote = Math.round(theirs * rng.float(13, 19, 1)), first = Math.round(shares * eps), second = Math.round(few * theirs);
  return {
    buyer: { income: grow(first, rng.step(0.05, 0.08, 0.01)), shares, price, ebitda: Math.round(first * 2.1), debt: Math.round((first * rng.float(2, 3.2, 1)) / 10) * 10 },
    target: { income: grow(second, rng.step(0.07, 0.11, 0.01)), shares: few, price: quote, ebitda: Math.round(second * 2), debt: Math.round((second * rng.float(1, 2, 1)) / 10) * 10, book: Math.round((few * quote * rng.float(0.3, 0.42, 2)) / 10) * 10 },
    premium: rng.step(0.25, 0.35, 0.05), cash: rng.step(0.1, 0.2, 0.05), stock: rng.step(0.3, 0.5, 0.1), cashRate: 0.04, debtRate: rng.step(0.06, 0.07, 0.005), dealFee: rng.step(15, 30, 5), loanFee: 0.02, feeYears: 7, tax: 0.25,
    names: Math.round((few * quote * rng.float(0.2, 0.3, 2)) / 10) * 10, life: 10, synergies: rng.step(30, 60, 5), reached: [rng.pick([0.25, 0.4, 0.5]), 0.8, 1],
  };
}

export function build(m: Merger, buyer: string, target: string): Written {
  const change = { num: '0.0%_);(0.0%)' } as const;
  return buildBook({
    years: { ahead: [...YEARS] },
    sheets: [
      sheet('Inputs', [
        section(`${buyer}, the buyer`),
        row('b_income', 'Net income on its own', m.buyer.income),
        cell('b_shares', 'Diluted shares', m.buyer.shares, 'shares'),
        cell('b_price', 'Share price', m.buyer.price, 'price'),
        cell('b_ebitda', 'EBITDA in 2027', m.buyer.ebitda),
        cell('b_debt', 'Debt', m.buyer.debt),
        section(`${target}, the target`),
        row('t_income', 'Net income on its own', m.target.income),
        cell('t_shares', 'Diluted shares', m.target.shares, 'shares'),
        cell('t_price', 'Share price', m.target.price, 'price'),
        cell('t_ebitda', 'EBITDA in 2027', m.target.ebitda),
        cell('t_debt', 'Debt, which stays in place', m.target.debt),
        cell('t_book', 'Equity on its books, with no goodwill in it', m.target.book),
        section('The offer'),
        cell('premium', 'Premium on the share price', m.premium, 'percent'),
        cell('in_cash', 'Paid from cash in the bank', m.cash, 'percent'),
        cell('in_stock', 'Paid in new shares of the buyer', m.stock, 'percent'),
        cell('deal_fee', 'Bankers and lawyers, paid from cash', m.dealFee),
        cell('loan_fee', 'Fee on the new debt, paid from cash', m.loanFee, 'percent'),
        cell('fee_years', 'Years that fee is spread over', m.feeYears, { style: 'switch', unit: '' }),
        section('What things cost'),
        cell('cash_rate', 'What the cash was earning', m.cashRate, 'percent'),
        cell('debt_rate', 'Rate on the new debt', m.debtRate, 'percent'),
        cell('tax', 'Tax rate of both companies', m.tax, 'percent'),
        section('What changes afterward'),
        cell('names', 'Customer lists and technology found in the target', m.names),
        cell('life', 'Years they are written off over', m.life, { style: 'switch', unit: '' }),
        cell('synergies', 'Synergies a year when all of them are there, before tax', m.synergies),
        row('reached', 'Part of them that is there', m.reached, 'percent'),
      ], { title: `${buyer} buys ${target}: inputs`, subtitle: '$ and shares in millions, except per share' }),
      sheet('Model', [
        section('What is paid, and with what'),
        cell('offer', 'Offer for each share', '=t_price*(1+premium)', 'price'),
        cell('price', 'Price for all of them', '=offer*t_shares', 'total'),
        cell('stock', 'In new shares', '=price*in_stock'),
        cell('debt', 'New debt', '=price*(1-in_cash-in_stock)'),
        cell('loan_cost', 'Fee on the new debt', '=debt*loan_fee'),
        cell('cash', 'From cash, with both fees', '=price*in_cash+deal_fee+loan_cost'),
        cell('issued', 'New shares', '=stock/b_price', 'shares'),
        section('Where the price goes'),
        cell('dtl', 'Deferred tax on the customer lists and technology', '=names*tax'),
        cell('goodwill', 'Goodwill', '=price-(t_book+names-dtl)', 'total'),
        section('Net income together'),
        row('ours', 'The buyer', '=b_income'),
        row('theirs', 'The target', '=t_income'),
        row('saved', 'Synergies, after tax', '=synergies*reached*(1-tax)'),
        row('lost', 'Interest the cash no longer earns, after tax', '=-cash*cash_rate*(1-tax)'),
        row('interest', 'Interest on the new debt, after tax', '=-debt*debt_rate*(1-tax)'),
        row('fee_part', 'One year’s part of the fee on the debt, after tax', '=-loan_cost/fee_years*(1-tax)'),
        row('names_cost', 'Customer lists and technology written off, after tax', '=-names/life*(1-tax)'),
        row('together', 'Together', '=SUM(ours:names_cost)', 'total'),
        section('For each share'),
        cell('shares', 'Shares after the deal', '=b_shares+issued', 'shares'),
        row('alone', 'The buyer without the deal', '=b_income/b_shares', 'price'),
        row('eps', 'After the deal', '=together/shares', 'price'),
        row('change', 'Higher or lower', '=eps/alone-1', { style: 'total percent', ...change }),
        row('before', 'After the deal, before customer lists and technology are written off', '=(together-names_cost)/shares', 'price'),
        row('change_before', 'Higher or lower', '=before/alone-1', { style: 'percent', ...change }),
        section('What the board asks'),
        row('needed', 'Synergies before tax that keep earnings per share where they were', '=(alone*shares-together+saved)/(1-tax)'),
        cell('owned', 'Part of the company that goes to the target’s owners', '=issued/shares', 'percent'),
        cell('leverage', 'Debt of both to EBITDA of 2027', '=(b_debt+t_debt+debt)/(b_ebitda+t_ebitda)', 'multiple'),
        section('Checks'),
        cell('check_price', 'Check: price for each share, less the offer', '=ROUND(price/t_shares-offer,3)', 'check'),
        cell('check_shares', 'Check: new shares at today’s price, less the stock part', '=ROUND(issued*b_price-stock,3)', 'check'),
        cell('check_named', 'Check: price, less goodwill and all that has a name', '=ROUND(price-goodwill-(t_book+names-dtl),3)', 'check'),
      ], { title: `${buyer} buys ${target}: earnings per share`, subtitle: '$ and shares in millions, except per share' }),
    ],
  });
}
