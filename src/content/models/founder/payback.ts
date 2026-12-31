/** Whether a customer pays back: what it costs to win one, what each month leaves, how fast they leave, and how much cash growing takes. */
import { say } from '~/core/fmt';
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, row, section, sheet, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export const MONTHS = ['Month 1', 'Month 2', 'Month 3', 'Month 4', 'Month 5', 'Month 6', 'Month 7', 'Month 8'] as const;
export interface Shop { ads: number; samples: number; won: number; pays: number; goods: number; shipping: number; fee: number; leaves: number }
/** The plain sum says the money is back within eight months, and the true answer takes longer because people leave on the way. */
export function draw(rng: Rng): Shop {
  for (;;) {
    const pays = rng.step(24, 48, 2), s: Shop = { ads: 0, samples: 0, won: rng.step(400, 900, 50), pays, goods: Math.round(pays * rng.float(0.24, 0.32, 2)), shipping: rng.step(4, 6, 0.5), fee: 0.03, leaves: rng.step(0.06, 0.1, 0.01) };
    const each = pays * (1 - s.fee) - s.goods - s.shipping, months = rng.float(4.2, 5.6, 1);
    const spent = each * months * s.won;
    s.samples = Math.round((spent * rng.float(0.15, 0.25, 2)) / 500) * 500;
    s.ads = Math.round((spent - s.samples) / 500) * 500;
    const cost = (s.ads + s.samples) / s.won, slow = Math.log(1 - (cost * s.leaves) / each) / Math.log(1 - s.leaves);
    if (s.ads > 5000 && slow > 5.1 && slow < 7.8 && each / s.leaves / cost > 1.7) return s;
  }
}

export function build(s: Shop): Written {
  const usd = { style: 'price' } as const;
  return buildBook({
    years: { ahead: [...MONTHS] },
    sheets: [sheet('Model', [
      section('What it costs to win one'),
      cell('ads', 'Spent on ads in a month', s.ads, { style: 'whole', unit: '$' }),
      cell('samples', 'Free samples and codes', s.samples, { style: 'whole', unit: '$' }),
      cell('won', 'New customers that month', s.won, 'whole'),
      cell('cost', 'Cost of a new customer', '=(ads+samples)/won', 'total price'),
      section('What one customer leaves in a month'),
      cell('pays', 'Pays', s.pays, usd),
      cell('goods', 'The product', s.goods, usd),
      cell('shipping', 'Shipping and the box', s.shipping, usd),
      cell('card', 'Card fee, part of what they pay', s.fee, 'percent'),
      cell('each', 'Left each month', '=pays-goods-shipping-pays*card', 'total price'),
      section('The usual numbers'),
      cell('leaves', 'Part of the customers who leave every month', s.leaves, 'percent'),
      cell('stay', 'Months a customer stays, on average', '=1/leaves', { style: 'number', unit: '' }),
      cell('worth', 'Worth of a customer', '=each/leaves', 'price'),
      cell('ratio', 'Worth over cost', '=worth/cost', 'multiple'),
      cell('simple', 'Months to earn the cost back, if nobody left', '=cost/each', { style: 'number', unit: '' }),
      section('What really happens to one new customer'),
      row('here', 'Part still here', [1, ...MONTHS.slice(1).map(() => '=prev(here)*(1-leaves)')], 'percent'),
      row('brings', 'Brings in', '=here*each', usd),
      row('so_far', 'So far, after what it cost', ['=brings-cost', ...MONTHS.slice(1).map(() => '=prev(so_far)+brings')], usd),
      section('What growing costs'),
      cell('slow', 'Months to earn the cost back, counting those who leave', '=LN(1-cost*leaves/each)/LN(1-leaves)', { style: 'number', unit: '' }),
      cell('deepest', 'Cash one month’s new customers cost before they bring any', '=won*cost', { style: 'whole', unit: '$' }),
      cell('after_eight', 'What they have brought after eight months, less that', '=won*last(so_far)', { style: 'whole', unit: '$' }),
    ], { title: 'Coil & Cove: does a customer pay back?', subtitle: 'In dollars, for a hair care box that people get every month' })],
  });
}

const all = (...keys: string[]) => keys.flatMap((k) => MONTHS.map((m) => [k, m] as const));
export const models: ModelTask[] = [{
  id: 'founder.payback', kind: 'lab', title: 'Does a customer pay back?', blurb: 'What it costs to win a customer, what each month leaves, and the month in which the money is really back.',
  skills: ['founder.unit', 'founder.runway'], level: 1, minutes: 10, from: 'theo',
  note: 'Coil & Cove sends out a box with hair care products every month. Sales are growing, the founder is proud, and the bank account keeps shrinking. That happens when each new customer costs money today and pays it back slowly.\n\nFind out what it costs to win one, what a month with them really leaves, and how long they stay. Then follow a customer month by month, because some leave before they have paid back what they cost. This is one of the first pages an investor asks for, and it works for any business with customers who come back.',
  make(rng) {
    const s = draw(rng), w = build(s), { n, x } = reading(w), usd = (v: number): string => say(v, 'usd', 2), round = (v: number): string => say(v, 'usd', 0), num = (v: number): string => say(v, 'num', 1), back = MONTHS.find((m) => n('so_far', m) >= 0);
    return lab(w, [
      {
        say: 'What does it cost to win one customer? Count everything that was spent to get them, and the free samples too.',
        fill: ['cost'],
        hints: ['All the money spent in the month, over the customers it brought.'],
        after: `Each new customer costs ${usd(n('cost'))} before paying anything. Leave out the samples and it looks like ${usd(n('ads') / n('won'))}, and that is how people fool themselves.`,
      },
      {
        say: 'What does a customer leave in a month? Take off everything that comes with one more box.',
        fill: ['each'],
        hints: ['The product, shipping, and the card fee. The fee is a part of what they pay.', 'Rent and salaries stay out of it. They do not change with one more customer.'],
        after: `Of the ${usd(n('pays'))} a customer pays, ${usd(n('each'))} is left. That is ${say(n('each') / n('pays'), 'pct', 0)}, and all the other bills are paid from it.`,
      },
      {
        say: 'Now the numbers investors ask for: how long a customer stays, what one is worth, and how many months it takes to earn back the cost.',
        fill: ['stay', 'worth', 'ratio', 'simple'],
        hints: ['If one in ten leaves every month, a customer stays ten months on average.', 'Worth is what a month leaves, over the part that leaves every month.'],
        after: `A customer is worth ${x('ratio')} what one costs. Many investors want to see three times or more${n('ratio') >= 3 ? '' : ', so this company has work to do on its ads or on keeping people'}. The money seems to be back after ${num(n('simple'))} months.`,
      },
      {
        say: 'Follow one customer month by month. In the first month everybody is there. After that, a part of those who were left goes away every month.',
        fill: [...MONTHS.slice(1).map((m) => ['here', m] as const), ...all('brings', 'so_far')],
        hints: ['Each month is the one before, times one less the part that leaves.', 'Start with what the first month brings, less the cost. Then keep adding.'],
        after: back ? `The line turns positive in ${back.toLowerCase()}. By then only ${say(n('here', back), 'pct', 0)} of the customers are still there to pay.` : 'After eight months the money is still not back.',
      },
      {
        say: 'Last, the exact answer with the customers who leave, and the cash that one month of growth takes.',
        fill: ['slow', 'deepest', 'after_eight'],
        hints: ['You need the number of months after which the payments of a shrinking group add up to the cost. Solve for it with logarithms: LN(1 - cost * leaves / each) / LN(1 - leaves).', 'Every month the company wins new customers and pays for all of them at once.'],
        after: `It takes ${num(n('slow'))} months, and the simple sum said ${num(n('simple'))}. Each month of new customers takes ${round(n('deepest'))} out of the bank first. Grow faster and more of it is gone before the first of it comes back. That is why the account shrinks while sales go up.`,
      },
    ], `A customer costs ${usd(n('cost'))}, leaves ${usd(n('each'))} a month and is worth ${usd(n('worth'))}, or ${x('ratio')} the cost. The money is back after ${num(n('slow'))} months.`);
  },
  say: 'I start with what it costs to win a customer, with all marketing in it, and divide by the new customers. Then the contribution margin: what a customer pays each month less the product, shipping and payment fees. Divide that by monthly churn and I have the lifetime value, and I want at least three times the acquisition cost. Payback is the cost over the monthly margin, and longer once I count the customers who leave first. If payback is long, faster growth burns more cash, even with good unit economics.',
}];
