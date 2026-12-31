/** The same company sold at five prices, under three versions of one term sheet: who gets what, and what each clause costs the founders. */
import { say } from '~/core/fmt';
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, row, section, sheet, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export interface Terms { amount: number; pre: number; prices: readonly number[]; multiple: number }
export const SALES = ['Fire sale', 'Low', 'At the round', 'Good', 'Great'] as const;
export function draw(rng: Rng): Terms {
  const amount = rng.step(5, 10, 1), pre = amount * rng.pick([2, 3, 4]) - rng.pick([0, 0, 1]), post = pre + amount;
  return { amount, pre, prices: [Math.round(amount * rng.float(0.6, 0.9, 1)), Math.round(post * rng.float(0.5, 0.65, 2)), post, Math.round((post * rng.float(1.5, 1.9, 1)) / 5) * 5, Math.round((post * rng.float(4, 6, 0)) / 10) * 10], multiple: 2 };
}

export function build(t: Terms): Written {
  return buildBook({
    years: { ahead: [...SALES] },
    sheets: [sheet('Model', [
      section('The round'),
      cell('amount', 'The investor put in', t.amount),
      cell('pre', 'The company was worth, before the money', t.pre),
      cell('double', 'In version three, times the money first', t.multiple, 'multiple'),
      cell('part', 'The investor owns', '=amount/(pre+amount)', 'percent'),
      section('The company is sold for'),
      row('sale', 'Price', t.prices),
      section('Version one: the money first, or a share, whichever is more'),
      row('money_back', 'Takes the money back', '=MIN(sale,amount)'),
      row('share', 'Or turns into common stock', '=sale*part'),
      row('gets', 'The investor gets', '=MAX(money_back,share)', 'total'),
      row('left', 'Everybody else gets', '=sale-gets', 'total'),
      section('Version two: the money first, and a share as well'),
      row('both_first', 'The money back', '=MIN(sale,amount)'),
      row('both_share', 'And a share of the rest', '=(sale-both_first)*part'),
      row('both_left', 'Everybody else gets', '=sale-both_first-both_share', 'total'),
      section('Version three: twice the money first, or a share'),
      row('twice', 'Takes twice the money', '=MIN(sale,double*amount)'),
      row('twice_gets', 'The investor gets', '=MAX(twice,share)'),
      row('twice_left', 'Everybody else gets', '=sale-twice_gets', 'total'),
      section('What the clause costs everybody else'),
      row('cost_both', 'Version two against version one', '=left-both_left'),
      row('cost_twice', 'Version three against version one', '=left-twice_left'),
      section('Where the investor changes sides'),
      cell('turn', 'Version one: a share is worth more above a price of', '=amount/part', 'total'),
      cell('turn_twice', 'Version three: only above', '=double*amount/part'),
    ], { title: 'Lantern Bay Software: one term sheet in three versions' })],
  });
}

const all = (...keys: string[]) => keys.flatMap((k) => SALES.map((s) => [k, s] as const));
export const models: ModelTask[] = [{
  id: 'founder.exit', kind: 'lab', title: 'Who gets what when it is sold', blurb: 'One term sheet in three versions and five sale prices. See what a single clause costs the founders.',
  skills: ['founder.terms'], level: 2, minutes: 12, from: 'dana',
  note: 'Two investors can offer the same money for the same part of a company and still make very different offers. The difference is in the lines about a sale. Investors in young companies hold preferred stock, so they get their money back before the founders get anything.\n\nLantern Bay has an offer on the table in three versions. In the first, the investor takes the money back or a share of the price, whichever is more. In the second, both. In the third, twice the money or a share. Run all three through five sale prices. Founders sign these on the day they feel richest, and find out what they mean much later.',
  make(rng) {
    const t = draw(rng), w = build(t), { n, $ } = reading(w), pc = (v: number): string => say(v, 'pct', 0), [fire, low, , good, great] = SALES;
    return lab(w, [
      {
        say: 'What part of the company does the investor own? Remember that the money goes into the company.',
        fill: ['part'],
        hints: ['The money over the value after it, which is the value before plus the money.'],
        after: `${$('amount')} buys ${pc(n('part'))}. That is the same in all three versions, and it is the only number most founders look at.`,
      },
      {
        say: 'Version one. At each price the investor either takes the money back, as far as there is any, or turns the preferred stock into common stock and takes a share of the price.',
        fill: all('money_back', 'share', 'gets', 'left'),
        hints: ['Nobody can take more than there is: MIN of the price and the money.', 'The investor picks the better of the two: MAX.'],
        after: `At ${$('sale', fire)} the investor takes everything. At ${$('sale', low)} the money back is better than a share, and the others get ${$('left', low)}. At ${$('sale', great)} the investor turns into common stock and the clause does nothing.`,
      },
      {
        say: 'Version two is called participating. The investor takes the money back and then shares in the rest as if nothing had happened.',
        fill: all('both_first', 'both_share', 'both_left', 'cost_both'),
        hints: ['Take the money off the price first. The share is on what is left.', 'The cost to the others is what they get in version one, less what they get here.'],
        after: `At ${$('sale', good)} it costs the others ${$('cost_both', good)}, and at ${$('sale', great)} still ${$('cost_both', great)}. It never goes away as the price rises, because the investor gets the money back and then a share as well.`,
      },
      {
        say: 'Version three gives twice the money first, or a share.',
        fill: all('twice', 'twice_gets', 'twice_left', 'cost_twice'),
        hints: ['The same as version one, with twice the money inside the MIN.'],
        after: `At ${$('sale', 'At the round')}, the price of the round itself, it costs the others ${$('cost_twice', 'At the round')}. At ${$('sale', great)} it costs ${n('cost_twice', great) === 0 ? 'nothing' : $('cost_twice', great)}. This version hurts in the middle, when a company did fine and not great.`,
      },
      {
        say: 'At which price does the investor stop taking the money and turn into common stock? Work it out for versions one and three.',
        fill: ['turn', 'turn_twice'],
        hints: ['Find the price at which the investor’s share of it is exactly the money that would come first.'],
        after: `In version one it is ${$('turn')}, and that is simply what the company was worth after the round. So a plain preference only matters when the company sells for less than that. With twice the money it takes ${$('turn_twice')}.`,
      },
    ], `Sold for ${$('sale', good)}, the others get ${$('left', good)} in version one, ${$('both_left', good)} in version two and ${$('twice_left', good)} in version three. The investor owns ${pc(n('part'))} in all of them.`);
  },
  say: 'With a one-times non-participating preference, the investor takes the greater of the money invested and the as-converted share. The switch comes at the post-money valuation, so above that price the clause does nothing. With participating preferred they get their money back and also share in the rest, so common holders lose something at any price above the investment. A two-times preference moves the switch to twice the post-money. When I compare term sheets I run each one through a low, a middle and a high exit, because the headline valuation can hide the worse offer.',
}];
