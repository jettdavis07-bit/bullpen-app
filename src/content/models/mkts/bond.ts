/** A bond priced payment by payment, how long the money is away on average, and what a change in yield really does to the price. */
import { say } from '~/core/fmt';
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, entry, section, sheet, table, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export const PAYMENTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export interface Terms { coupon: number; yield: number; move: number }
/** Five years, two payments a year. The yield has moved away from the coupon since the bond was sold, one way or the other, and it stays above what the US government pays (about 4.9% for five years at the end of 2026). */
export function draw(rng: Rng): Terms {
  const coupon = rng.step(0.045, 0.08, 0.005), gap = rng.pick([-0.015, -0.01, -0.005, 0.005, 0.01, 0.015, 0.02].filter((g) => coupon + g > 0.0549));
  return { coupon, yield: Math.round((coupon + gap) * 1000) / 1000, move: rng.pick([0.01, 0.01, 0.015]) };
}

export function build(b: Terms): Written {
  const at = (y: string): string => `=cash/(1+${y}/a_year)^nr`;
  return buildBook({
    sheets: [sheet('Model', [
      section('The bond'),
      cell('face', 'Paid back at the end', 100, 'price'),
      cell('coupon', 'Coupon, a year', b.coupon, 'percent'),
      cell('a_year', 'Payments a year', 2, 'whole'),
      cell('count', 'Payments still to come', PAYMENTS.length, 'whole'),
      cell('yield', 'Yield buyers ask for today', b.yield, 'percent'),
      cell('move', 'And if yields move by', b.move, 'percent'),
      cell('yield_up', 'Yield after a rise', '=yield+move', 'percent'),
      cell('yield_down', 'Yield after a fall', '=yield-move', 'percent'),
      section('Every payment'),
      table('pays', 'Payment', [
        { key: 'nr', label: 'Number', style: 'whole' }, { key: 'years', label: 'Years away', formula: '=nr/a_year', style: 'number' }, { key: 'cash', label: 'Paid', formula: '=face*coupon/a_year+IF(nr=count,face,0)', style: 'price' }, { key: 'pv', label: 'Worth today', formula: at('yield'), style: 'price' },
        { key: 'wait', label: 'Years times worth', formula: '=years*pv', style: 'price' }, { key: 'pv_up', label: 'Worth, yield up', formula: at('yield_up'), style: 'price' }, { key: 'pv_down', label: 'Worth, yield down', formula: at('yield_down'), style: 'price' },
      ], PAYMENTS.map((i) => entry(`p${i}`, i === PAYMENTS.length ? 'Coupon and face' : 'Coupon', { nr: i })), [{ key: 'sum', label: 'All together', formula: '=SUM(column)', columns: ['cash', 'pv', 'wait', 'pv_up', 'pv_down'], style: 'total price' }]),
      section('What it says'),
      cell('price', 'Price for each $100', '=at(sum,pv)', 'total price'),
      cell('macaulay', 'Average wait for the money, in years', '=at(sum,wait)/price', { style: 'factor', num: '0.00_)' }),
      cell('duration', 'Duration', '=macaulay/(1+yield/a_year)', { style: 'factor', num: '0.00_)' }),
      section('If yields move'),
      cell('guess', 'Duration says the price moves this much, up or down', '=duration*move', 'percent'),
      cell('real_up', 'What a rise in yields really does', '=at(sum,pv_up)/price-1', 'percent'),
      cell('real_down', 'What a fall in yields really does', '=at(sum,pv_down)/price-1', 'percent'),
      cell('better', 'What the bend is worth, for each $100', '=(at(sum,pv_up)+at(sum,pv_down))/2-price', { style: 'price', num: '$0.000_)' }),
    ], { title: 'Tall Pine Ferries: a five-year bond', subtitle: 'For each $100 of the bond' })],
  });
}

const down = (...keys: string[]) => keys.flatMap((k) => [...PAYMENTS.map((i) => [`p${i}`, k] as const), ['sum', k] as const]);
export const models: ModelTask[] = [{
  id: 'mkts.bond', kind: 'lab', title: 'Price a bond', blurb: 'Ten payments, one yield, and the price. Then move the yield and see how good a guess duration is.',
  skills: ['mkts.bonds'], level: 1, minutes: 12, from: 'theo',
  note: 'Tall Pine runs ferries, and it sold this bond a while ago. It pays its coupon twice a year for five more years, and at the end it pays back the $100. The coupon never changes. What buyers ask for has changed, so the price has to move until the bond gives them that.\n\nPrice it payment by payment. Then find out how long the money is away on average. That one number tells you roughly what the price does when yields move, and people on a bond desk have it in their heads for everything they own.',
  make(rng) {
    const b = draw(rng), w = build(b), { n, pct } = reading(w), usd = (v: number): string => say(v, 'usd', 2), below = b.yield > b.coupon, num = (v: number): string => say(v, 'num', 2), points = b.move === 0.01 ? 'one point' : 'one and a half points';
    return lab(w, [
      {
        say: 'When does each payment come, and how much is it? Half the yearly coupon comes twice a year, and the last payment brings the $100 with it.',
        fill: down('years', 'cash').filter(([p, k]) => !(p === 'sum' && k === 'years')),
        hints: ['Divide the number of the payment by the payments in a year.', 'IF helps with the last one: when the number is the last number, add the face. Then one formula works for every line.'],
        after: `Tall Pine pays ${usd(n('p1', 'cash'))} every half year and ${usd(n('p10', 'cash'))} at the end. In all, ${usd(n('sum', 'cash'))} comes back for each $100.`,
      },
      {
        say: 'Discount every payment at the yield. The yield is for a year and the payments come every half year, so use half of it and count half years.',
        fill: [...down('pv'), 'price'],
        hints: ['Payment / (1 + yield / 2) ^ number. Hold the yield still with $ signs.', 'The price is the sum of all ten.'],
        after: `The price is ${usd(n('price'))}. Buyers ask for ${pct('yield')} and the bond pays ${pct('coupon')}, so it has to cost ${below ? 'less' : 'more'} than $100. That is the whole rule: when yields go up, prices go down.`,
      },
      {
        say: 'How long is the money away on average? Weigh the years of each payment with what that payment is worth. Then divide by one plus half the yield to get the number a bond desk uses.',
        fill: [...down('wait'), 'macaulay', 'duration'],
        hints: ['Years times worth, for each payment, then add them up and divide by the price.', 'The second step is a small correction, because the yield is counted twice a year.'],
        after: `The bond runs for five years, and the average dollar is back after ${num(n('macaulay'))}, because the coupons come earlier. Duration is ${num(n('duration'))}: one point more yield costs about ${num(n('duration'))}% of the price.`,
      },
      {
        say: 'Test that. What does duration say about a move in yields? Then price the bond again at the higher and at the lower yield.',
        fill: ['guess', ...down('pv_up', 'pv_down'), 'real_up', 'real_down'],
        hints: ['Duration times the move is the guess, for both directions.', 'The two last columns are the same formula as before, with another yield. Compare the new sums with the price.'],
        after: `Duration says ${pct('guess', undefined, 2)} either way. A rise really costs ${say(-n('real_up'), 'pct', 2)}, and a fall brings ${say(n('real_down'), 'pct', 2)}. You lose a little less than the guess and win a little more.`,
      },
      {
        say: 'That difference is no accident. Take the average of the two new prices and compare it with the price today.',
        fill: ['better'],
        hints: ['Add the two new prices, halve the sum, and take today’s price off.'],
        after: `If yields jumped by ${points} in either direction, you would be ${say(Math.round(n('better') * 1000) / 10, 'num', 1)} cents ahead on average. The line between price and yield bends, and people call that convexity. Investors pay for it.`,
      },
    ], `The bond is worth ${usd(n('price'))} for each $100. Its duration is ${num(n('duration'))}, so a rise in yields of ${points} costs about ${pct('guess', undefined, 1)} of the price.`);
  },
  say: 'A bond is worth its coupons and its face value, discounted at the yield the market asks for today. If that yield is above the coupon, the price has to be below par. Duration is the average time until I get my money, weighted by present value, and it tells me about how many percent the price falls when yields rise by one point. A five-year bond has a duration of a little over four. The guess is slightly too pessimistic both ways, and that is convexity.',
}];
