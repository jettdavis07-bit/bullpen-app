/** What a sponsor can pay: start from the sale, go back to the most it can put in, add the debt, and arrive at a price. */
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, row, section, sensitivity, sheet, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export const YEARS = [2027, 2028, 2029, 2030, 2031] as const;
export interface Bid { ebitda: readonly number[]; spare: readonly number[]; exit: number; target: number; turns: number; fee: number; cash: number; rival: number }
/** The most a sponsor can pay, worked out here so that the rival can be put a little above it. */
export const most = (b: Omit<Bid, 'rival'>): number => {
  const debt = b.ebitda[0] * b.turns, back = b.ebitda[5] * b.exit - debt + b.spare.reduce((s, x) => s + x, 0) + b.cash;
  return (back / (1 + b.target) ** 5 + debt - b.cash) / (1 + b.fee) / b.ebitda[0];
};
export function draw(rng: Rng): Bid {
  const first = rng.step(70, 130, 5), g = rng.step(0.07, 0.1, 0.01), ebitda = [0, 1, 2, 3, 4, 5].map((i) => Math.round(first * (1 + g) ** i)), share = rng.float(0.24, 0.3, 2);
  const b = { ebitda, spare: ebitda.slice(1).map((x, i) => Math.round(x * (share + i * 0.02))), exit: rng.step(9, 11, 0.5), target: rng.pick([0.2, 0.2, 0.225]), turns: rng.step(4.5, 5, 0.25), fee: 0.025, cash: rng.step(10, 20, 5) };
  return { ...b, rival: Math.round((most(b) + rng.pick([0.7, 1, 1.3])) * 2) / 2 };
}

export function build(b: Bid): Written {
  return buildBook({
    years: { past: [2026], ahead: [...YEARS] },
    sheets: [sheet('Model', [
      section('What we believe'),
      row('ebitda', 'EBITDA', b.ebitda.slice(1), { past: [b.ebitda[0]] }),
      row('spare', 'Cash that pays back debt, after interest and tax', b.spare),
      cell('turns', 'What lenders give us, times EBITDA of 2026', b.turns, { style: 'multiple', num: '0.00"x"_)' }),
      cell('min_cash', 'Cash the company needs, on the first day and the last', b.cash),
      cell('fee', 'Fees, share of the price', b.fee, 'percent'),
      cell('exit', 'Multiple when we sell in 2031', b.exit, 'multiple'),
      cell('target', 'Return a year our investors want', b.target, 'percent'),
      section('From the sale back to today'),
      cell('sale', 'Price in 2031', '=last(ebitda)*exit'),
      cell('loan', 'Debt on the first day', '=at(ebitda,2026)*turns'),
      cell('owed', 'Debt that is left in 2031', '=loan-SUM(ahead(spare))'),
      cell('back', 'What we get in 2031', '=sale-owed+min_cash', 'total'),
      cell('most', 'The most we can put in today', '=back/(1+target)^COUNT(ahead(ebitda))', 'total'),
      section('From there to a price'),
      cell('price', 'The most we can pay', '=(most+loan-min_cash)/(1+fee)', 'total'),
      cell('most_x', 'Times EBITDA of 2026', '=price/at(ebitda,2026)', { style: 'multiple', num: '0.00"x"_)' }),
      section('Somebody else bids more'),
      cell('rival', 'Their multiple', b.rival, 'multiple'),
      cell('need', 'What we would have to put in to match it', '=at(ebitda,2026)*rival*(1+fee)+min_cash-loan'),
      cell('irr', 'What we would make a year at that price', '=(back/need)^(1/COUNT(ahead(ebitda)))-1', 'total percent'),
      sensitivity('grid', 'The highest multiple: return a year down, multiple at the sale across', { of: 'most_x', across: ['exit', [-1, -0.5, 0, 0.5, 1].map((d) => b.exit + d)], down: ['target', [0.15, 0.2, 0.225, 0.25]] }),
    ], { title: 'Wicker & Vane Lighting: what can we pay?' })],
  });
}

export const models: ModelTask[] = [{
  id: 'lbo.highest-price', kind: 'lab', title: 'The most a sponsor can pay', blurb: 'Start from the sale in five years and work back to a price for today. Then somebody bids more, and you find out what matching it costs.',
  skills: ['lbo.returns', 'lbo.basics'], level: 2, minutes: 12, from: 'renata',
  note: 'Bids for Wicker & Vane are due on Friday. It makes lamps for hotels. The fund has asked us how high it can go, and that question runs the other way around: the return is given, and the price is what we are looking for.\n\nThe debt does not depend on the price here, because lenders look at EBITDA first. So the cash that pays it back is known too, and I have put it in. Begin with the day we sell, see what comes back to us, and ask what that is worth today to somebody who wants the return at the top of the page.',
  make(rng) {
    const b = draw(rng), w = build(b), { n, $, pct } = reading(w), x = n('most_x').toFixed(2), points = (n('target') - n('irr')) * 100;
    return lab(w, [
      {
        say: 'Go to the end of 2031. What is the company sold for, how much debt is still there, and what do we get? The cash in the company comes to us as well.',
        fill: ['sale', 'loan', 'owed', 'back'],
        hints: ['The price is EBITDA of 2031 times the multiple at the sale. The loan on the first day is EBITDA of 2026 times the turns.', 'Five years of cash pay the loan down. Add them up with SUM and take them off.'],
        after: `We get ${$('back')} in 2031. Everything up to here holds whatever we pay today.`,
      },
      {
        say: 'What can we put in today, if that amount has to be our money back plus the return for five years?',
        fill: ['most'],
        hints: ['It is a present value. The discount rate is the return our investors want.', 'Divide by one plus the return, to the power of the number of years. COUNT can count them.'],
        after: `At ${pct('target')} a year, ${$('back')} in five years is worth ${$('most')} today. That is the largest check we can write.`,
      },
      {
        say: 'Now build the price. Our check and the loan together have to pay for the company, the fees, and the cash it needs on the first day. The fees are a share of the price.',
        fill: ['price', 'most_x'],
        hints: ['Take the cash off first. What is left is the price and the fees together.', 'Price and fees together are the price times one plus the fee. So divide.'],
        after: `We can pay ${$('price')}, or ${x} times EBITDA.${b.exit > n('most_x') + 0.25 ? ` That counts on a buyer in 2031 who pays ${b.exit.toFixed(1)} times, more than we do, so say so before somebody asks.` : ''} Dividing by one plus the fee matters. Taking ${pct('fee')} off instead gives a price that is a little too low.`,
      },
      {
        say: `Another bidder is at ${b.rival.toFixed(1)} times. What would we have to put in to match that, and what would we make?`,
        fill: ['need', 'irr'],
        hints: ['Price, fees and cash, less the loan. The lenders do not give us more because we pay more.', 'We still get the same amount in 2031. Compare it with what we put in, per year.'],
        after: `Matching them takes ${$('need')} from us, and the return falls to ${pct('irr', undefined, 1)}. The extra price comes out of our pocket alone, which is why ${points.toFixed(0)} points of return are gone.`,
      },
    ], `At a return of ${pct('target')} a year the fund can pay ${$('price')}, or ${x} times EBITDA. At the other bidder’s ${b.rival.toFixed(1)} times it would make ${pct('irr', undefined, 1)}.`);
  },
  say: 'I work backward. I take the exit EBITDA and a multiple, subtract the debt that is left, and that is what the sponsor gets. I discount it at the return the fund needs, usually 20% to 25%, and that is the most equity it can put in. I add the debt the lenders will give, take off fees and the cash the business needs, and what is left is the highest price. A buyer from the industry can often pay more, because it has synergies and accepts a lower return.',
}];
