/** Accretion and dilution on one page: what is paid, what it is paid with, what that costs after tax, and what is left for each share. */
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, entry, section, sensitivity, sheet, table, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export interface Offer { buyer: { income: number; shares: number; price: number }; target: { income: number; shares: number; price: number }; premium: number; cash: number; stock: number; cashRate: number; debtRate: number; tax: number; synergies: number }
export function draw(rng: Rng): Offer {
  const shares = rng.step(150, 300, 10), eps = rng.float(1.6, 2.6, 2), small = rng.step(30, 60, 5), theirs = rng.float(1.1, 1.8, 2);
  return {
    buyer: { income: Math.round(shares * eps), shares, price: Math.round(eps * rng.float(13, 20, 1)) }, target: { income: Math.round(small * theirs), shares: small, price: Math.round(theirs * rng.float(13, 20, 1)) },
    premium: rng.step(0.25, 0.35, 0.05), cash: rng.step(0.1, 0.2, 0.05), stock: rng.step(0.3, 0.6, 0.1), cashRate: 0.04, debtRate: rng.step(0.06, 0.075, 0.005), tax: 0.25, synergies: rng.step(5, 25, 5),
  };
}

export function build(o: Offer): Written {
  const eps = { style: 'price', num: '0.00_)' } as const;
  return buildBook({
    sheets: [sheet('Model', [
      table('facts', 'Next year, each on its own', [{ key: 'buyer', label: 'Kestrelwood Paper' }, { key: 'target', label: 'Pinch & Fold Cartons' }], [
        entry('income', 'Net income', { buyer: o.buyer.income, target: o.target.income }),
        entry('count', 'Diluted shares', { buyer: o.buyer.shares, target: o.target.shares }, 'shares'),
        entry('quote', 'Share price', { buyer: o.buyer.price, target: o.target.price }, 'price'),
      ], [
        { key: 'alone', label: 'Earnings per share', formula: '=income/count', style: 'price' },
        { key: 'pe', label: 'Price over earnings', formula: '=quote/alone', style: 'multiple' },
      ]),
      section('The offer'),
      cell('premium', 'Premium on the share price', o.premium, 'percent'),
      cell('in_cash', 'Paid from cash in the bank', o.cash, 'percent'),
      cell('in_stock', 'Paid in new shares of the buyer', o.stock, 'percent'),
      cell('cash_rate', 'What the cash was earning', o.cashRate, 'percent'),
      cell('debt_rate', 'Rate on new debt', o.debtRate, 'percent'),
      cell('tax', 'Tax rate', o.tax, 'percent'),
      cell('synergies', 'Synergies a year, before tax', o.synergies),
      section('What we pay, and with what'),
      cell('offer', 'Offer for each share', '=at(quote,target)*(1+premium)', 'price'),
      cell('price', 'Price for all of them', '=offer*at(count,target)', 'total'),
      cell('cash', 'From cash', '=price*in_cash'),
      cell('stock', 'In shares', '=price*in_stock'),
      cell('debt', 'Borrowed', '=price-cash-stock'),
      cell('issued', 'New shares', '=stock/at(quote,buyer)', 'shares'),
      section('Net income together'),
      cell('ours', 'The buyer', '=at(income,buyer)'),
      cell('theirs', 'The target', '=at(income,target)'),
      cell('lost', 'Interest the cash no longer earns, after tax', '=-cash*cash_rate*(1-tax)'),
      cell('interest', 'Interest on the new debt, after tax', '=-debt*debt_rate*(1-tax)'),
      cell('saved', 'Synergies, after tax', '=synergies*(1-tax)'),
      cell('together', 'Together', '=SUM(ours:saved)', 'total'),
      section('For each share'),
      cell('shares', 'Shares after the deal', '=at(count,buyer)+issued', 'shares'),
      cell('eps', 'Earnings per share after the deal', '=together/shares', eps),
      cell('change', 'Higher or lower than without it', '=eps/at(alone,buyer)-1', { style: 'total percent', num: '0.0%_);(0.0%)' }),
      section('What it takes, and who owns it'),
      cell('needed', 'Synergies before tax that keep earnings per share where they were', '=(at(alone,buyer)*shares-together)/(1-tax)+synergies'),
      cell('owned', 'Share of the company the target’s owners get', '=issued/shares', 'percent'),
      sensitivity('grid', 'Change in earnings per share: premium down, paid in shares across', { of: 'change', across: ['in_stock', [0, 0.2, 0.4, 0.6, 0.8]], down: ['premium', [0.2, 0.3, 0.4]] }),
    ], { title: 'Kestrelwood buys Pinch & Fold', subtitle: '$ and shares in millions, except per share' })],
  });
}

export const models: ModelTask[] = [{
  id: 'ma.accretion', kind: 'lab', title: 'Accretion and dilution', blurb: 'One company buys another with cash, debt and new shares. Find out whether its earnings per share go up or down, and what would tip it.',
  skills: ['ma.accretion', 'ma.synergy', 'ma.structure'], level: 1, minutes: 14, from: 'dana',
  note: 'Kestrelwood makes paper and wants to buy Pinch & Fold, which makes the boxes. Its board has one question before all others: what does this do to our earnings per share?\n\nTo answer it you add the two profits, take off what the money costs, and divide by the new number of shares. Every way of paying has a price. Cash stops earning interest, debt costs interest, and new shares want a part of the profit. All three are compared after tax. The deal closes on the first day of the year, and we leave purchase accounting for another day.',
  make(rng) {
    const w = build(draw(rng)), { n, $, pct } = reading(w), each = (key: string, column?: string): string => `$${n(key, column).toFixed(2)}`, size = Math.abs(n('change') * 100).toFixed(1), verdict = size === '0.0' || each('alone', 'buyer') === each('eps') ? 'neutral, which means it changes next to nothing' : `${n('change') > 0 ? 'accretive' : 'dilutive'} by ${size}%`, paid = n('price') / n('income', 'target');
    return lab(w, [
      {
        say: 'What does Kestrelwood have to pay? The premium goes on top of the share price, and the offer goes to every share.',
        fill: ['offer', 'price'],
        hints: ['The share price of the target, times one plus the premium.', 'Use the target’s diluted shares, because everybody gets paid.'],
        after: `The price is ${$('price')}, which is ${paid.toFixed(1)} times what the target earns. Kestrelwood itself trades at ${n('pe', 'buyer').toFixed(1)} times. Keep those two numbers in mind.`,
      },
      {
        say: 'Split the price into cash, shares and debt. Debt is whatever the other two leave open. How many new shares does the stock part take?',
        fill: ['cash', 'stock', 'debt', 'issued'],
        hints: ['Cash and shares are a percentage of the price, and debt is the rest.', 'The buyer hands out its own shares. So divide by the buyer’s share price.'],
        after: `Kestrelwood prints ${n('issued').toFixed(1)}m new shares and borrows ${$('debt')}.`,
      },
      {
        say: 'Now put the profits together. Take both net incomes, then what the cash used to earn, what the debt costs, and the synergies. The last three are after tax, and the first two of them are minuses.',
        fill: ['ours', 'theirs', 'lost', 'interest', 'saved', 'together'],
        hints: ['After tax means times one minus the tax rate. Net income is after tax already, so leave it alone.', 'Cash that is spent no longer earns its rate. That is a cost, although nobody sends a bill for it.'],
        after: `Together they earn ${$('together')}. After tax, the money for the deal costs ${$('interest').replace(/[-()]/g, '')} in interest and ${$('lost').replace(/[-()]/g, '')} in interest that is no longer earned.`,
      },
      {
        say: 'Divide by the new number of shares and compare with what the buyer would have earned per share on its own.',
        fill: ['shares', 'eps', 'change'],
        hints: ['The target’s old shares are gone. Only the buyer’s shares and the new ones count.', 'Earnings per share after the deal over earnings per share without it, less one.'],
        after: `Earnings per share go from ${each('alone', 'buyer')} to ${each('eps')}, so the deal is ${verdict}. The table below shows what a higher premium or more stock would do.`,
      },
      {
        say: 'Two more things the board will ask. How much in synergies does it take to break even, before tax? And how much of the company will the target’s owners hold?',
        fill: ['needed', 'owned'],
        hints: ['Work backward. How much net income would it take to keep the old earnings per share on the new number of shares? Compare that with what you have.', 'The gap is after tax. Divide by one minus the tax rate, and add the synergies that are in there already.'],
        after: `${n('needed') <= 0 ? `The deal needs no synergies at all. It could lose ${$('needed').replace(/[-()]/g, '')} before tax and still break even.` : `It takes ${$('needed')} a year to break even, and the plan has ${$('synergies')}.`} The target’s owners end up with ${pct('owned')} of the shares.`,
      },
    ], `Kestrelwood pays ${$('price')} and its earnings per share go from ${each('alone', 'buyer')} to ${each('eps')}. The deal is ${verdict}.`);
  },
  say: 'I start with the offer price and how it is paid. New shares are the stock part over the buyer’s share price. Then I add both net incomes and take off the after-tax cost of the money, which is interest on new debt and the interest that the cash used to earn. I add synergies after tax. I divide by the buyer’s shares plus the new ones and compare with the buyer’s own earnings per share. If it comes out below, I say how much in synergies it takes to break even.',
}];
