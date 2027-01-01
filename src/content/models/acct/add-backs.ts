/** A seller's list of add-backs: which ones count, what was left off, and what the difference is worth. */
import type { Rich } from '~/core/exercise';
import { say } from '~/core/fmt';
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, entry, section, sheet, table, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

/** The items a seller may come with. `fair` ones happened, will not happen again, and are not part of running the business. */
interface Item { key: string; label: string; fair: boolean; size: readonly [number, number]; why: Rich }
const ITEMS: readonly Item[] = [
  { key: 'lawsuit', label: 'A lawsuit from 2019, settled and paid in 2026', fair: true, size: [1.5, 4], why: 'The lawsuit is over and paid. It is a real one-off.' },
  { key: 'flood', label: 'Flood repairs the insurer did not cover', fair: true, size: [0.8, 2.4], why: 'A flood is bad luck, as long as the shop does not stand in a river.' },
  { key: 'sale', label: 'Lawyers and bankers for this sale', fair: true, size: [1, 2.5], why: 'The costs of selling the company end when it is sold.' },
  { key: 'pay', label: 'Founder’s pay above what a manager would cost', fair: true, size: [0.6, 1.8], why: 'A hired manager will cost less than the founder paid themselves, so the difference counts. Only the difference.' },
  { key: 'consultants', label: 'Consultants, for the fourth year running', fair: false, size: [1.2, 3], why: 'Four years of consultants is a cost of doing business, whatever the invoice says.' },
  { key: 'openings', label: 'Opening costs of new shops, as in every year', fair: false, size: [1.5, 3.5], why: 'A chain that grows opens shops every year. If the buyer pays for the growth, the cost of it stays in.' },
  { key: 'savings', label: 'Savings from joining two warehouses in 2028', fair: false, size: [1.5, 4], why: 'Those savings have not happened. A buyer may hope for them and should not pay for them as if they had.' },
  { key: 'marketing', label: 'A “brand refresh” every other year', fair: false, size: [0.8, 2], why: 'A brand refresh that comes back every other year is a cost of running the business. The most anybody could argue for is half, because a normal year carries half.' },
];

export interface Seller { income: number; taxes: number; interest: number; da: number; items: readonly { item: Item; amount: number }[]; rent: number; gain: number; multiple: number }
const tenth = (x: number): number => Math.round(x * 10) / 10;
export function draw(rng: Rng): Seller {
  const pretax = rng.int(28, 48), fair = rng.some(ITEMS.filter((i) => i.fair), 3), not = rng.some(ITEMS.filter((i) => !i.fair), 3);
  return {
    income: tenth(pretax * 0.75), taxes: tenth(pretax * 0.25), interest: rng.float(4, 9, 1), da: rng.float(9, 15, 1),
    items: rng.shuffle([...fair, ...not]).map((item) => ({ item, amount: rng.float(item.size[0], item.size[1], 1) })),
    rent: rng.float(0.8, 1.8, 1), gain: rng.float(1, 2.6, 1), multiple: rng.step(7, 10, 0.5),
  };
}

export function build(s: Seller): Written {
  return buildBook({
    sheets: [sheet('Model', [
      section('From the 2026 accounts'),
      cell('income', 'Net income', s.income),
      cell('taxes', 'Taxes', s.taxes),
      cell('interest', 'Interest', s.interest),
      cell('da', 'Depreciation and amortization', s.da),
      cell('reported', 'EBITDA as reported', '=SUM(income:da)', 'total'),
      section('What the seller adds back'),
      table('list', 'Item', [{ key: 'amount', label: 'Seller' }, { key: 'counts', label: 'Counts? 1 or 0', style: 'switch' }, { key: 'ours', label: 'Ours', formula: '=amount*counts' }],
        s.items.map(({ item, amount }) => entry(item.key, item.label, [amount, item.fair ? 1 : 0])),
        [{ key: 'sum', label: 'Total', formula: '=SUM(column)', columns: ['amount', 'ours'], style: 'total' }]),
      section('What the seller did not mention'),
      cell('rent', 'Rent below the market on the owner’s building', -s.rent),
      cell('gain', 'Gain on selling a warehouse, counted as income', -s.gain),
      section('Two answers for the same year'),
      cell('theirs', 'Adjusted EBITDA, the seller’s', '=reported+at(sum,amount)'),
      cell('mine', 'Adjusted EBITDA, ours', '=reported+at(sum,ours)+rent+gain', 'total'),
      cell('gap', 'The seller’s is higher by', '=theirs-mine'),
      section('What that is worth'),
      cell('multiple', 'Multiple a buyer pays', s.multiple, 'multiple'),
      cell('price', 'Difference in the price', '=gap*multiple', 'total'),
    ], { title: 'Marigold Garden Centers: adjusted EBITDA', widths: { D: 12 } })],
  });
}

export const models: ModelTask[] = [{
  id: 'acct.add-backs', kind: 'lab', title: 'Adjusted EBITDA from a seller’s list', blurb: 'Decide which add-backs count, find what was left off, and see what the difference does to the price.',
  skills: ['acct.qoe', 'ev.pairs'], level: 2, minutes: 10, from: 'renata',
  note: 'Marigold runs garden centers and is for sale. Its owner sent a list of costs that “will not come back”, so that we look at a bigger EBITDA. Some of them are fair. Others are wishes.\n\nMy rule has three parts. It has to have happened already, it should not happen again, and it cannot be part of running the business. Give each item a 1 or a 0. Then look for what is not on the list, because sellers forget things that would make the number smaller. Every dollar gets multiplied, so this page is worth more than it looks.',
  make(rng) {
    const s = draw(rng), w = build(s), { n, $, x } = reading(w), no = s.items.filter((i) => !i.item.fair), yes = s.items.filter((i) => i.item.fair);
    return lab(w, [
      {
        say: 'Start from the accounts. EBITDA is profit before interest, taxes, depreciation and amortization, so put all of those back on top of net income.',
        fill: ['reported'],
        hints: ['The four numbers above it all count, and all with a plus. It is one sum.'],
        after: `${$('reported')} is what the company reported. Everything from here on is an argument.`,
      },
      {
        say: 'Now the list. For each item, type 1 if a buyer should accept it and 0 if not. Ask Renata’s three questions: has it happened, is it over, and could the business run without it?',
        fill: ['counts'],
        hints: ['Look for words such as “every year” or “running”. A cost that keeps coming back is a cost.', 'Anything that is only planned has not happened. And three of the six are fair.'],
        after: `${yes.map((i) => i.item.why).join(' ')}`,
      },
      {
        say: 'Multiply each amount by its 1 or 0, and add up both columns.',
        fill: ['ours', ['sum', 'amount'], ['sum', 'ours']],
        hints: ['One formula down six rows: amount times the number you typed. Write the first and fill down with Ctrl+D (on a phone, drag the round handle down, then open the menu and tap Copy down from the top row).', 'The totals are sums of the six cells above each.'],
        after: `${no.map((i) => i.item.why).join(' ')}`,
      },
      {
        say: 'Two numbers are missing from the seller’s list, and I added them. The founder owns a building and charges the company too little rent. And a warehouse was sold at a gain that sits in income. Both are minuses already. Work out both versions of EBITDA.',
        fill: ['theirs', 'mine'],
        hints: ['The seller’s version is what was reported plus the seller’s total.', 'Ours starts at the same number, adds our total, and adds the two minuses.'],
        after: `The seller says ${$('theirs')} and we say ${$('mine')}. A new owner would pay real rent, and nobody sells the same warehouse twice.`,
      },
      {
        say: `Last, the money. A buyer pays ${x('multiple')} EBITDA. What is the difference between the two versions worth?`,
        fill: ['gap', 'price'],
        hints: ['First how much higher the seller’s number is, then that times the multiple.'],
        after: `${$('gap')} of EBITDA turns into ${$('price')} of price. That is why buyers pay accountants to go through this list line by line.`,
      },
    ], `Our adjusted EBITDA is ${$('mine')}, against ${$('theirs')} from the seller. At ${x('multiple')} that is ${say(n('price'), 'usdm')} of price.`);
  },
  say: 'I accept an add-back when the cost has happened, will not come back, and is not part of running the business. A settled lawsuit or the fees of the sale are fine. Consultants every year are not, and neither are savings that are only planned. Then I look for what the seller left out, such as rent below the market or a gain on selling a building. It matters because every dollar is multiplied: at eight times, a million of bad add-backs is eight million of price.',
}];
