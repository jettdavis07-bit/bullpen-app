/** Purchase accounting: what the price is made of, both balance sheets in one, and what the write-ups do to profit in the years after. */
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, entry, row, section, sheet, table, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export const YEARS = [2027, 2028, 2029, 2030, 2031] as const;
export interface Sheet { cash: number; current: number; equipment: number; intangibles: number; goodwill: number; debt: number; deferred: number; other: number }
export interface Purchase { price: number; borrowed: number; names: number; life: number; up: number; years: number; tax: number; buyer: Sheet; target: Sheet }
export const equityOf = (s: Sheet): number => s.cash + s.current + s.equipment + s.intangibles + s.goodwill - s.debt - s.deferred - s.other;
export function draw(rng: Rng): Purchase {
  const size = rng.step(30, 50, 5), target: Sheet = { cash: rng.step(10, 25, 5), current: size * 2 + rng.step(0, 20, 5), equipment: size * 4 + rng.step(0, 40, 10), intangibles: 0, goodwill: rng.step(20, 60, 10), debt: rng.step(40, 90, 10), deferred: rng.step(5, 15, 5), other: size + rng.step(10, 25, 5) };
  const price = Math.round((equityOf(target) * rng.float(2.1, 2.7, 1)) / 10) * 10, names = Math.round((price * rng.float(0.2, 0.3, 2)) / 10) * 10, cash = Math.round((price * rng.float(0.25, 0.4, 2)) / 10) * 10;
  return {
    price, borrowed: price - cash, names, life: 10, up: rng.step(20, 50, 10), years: rng.pick([5, 8, 10]), tax: 0.25, target,
    buyer: { cash: cash + rng.step(60, 150, 10), current: rng.step(300, 600, 50), equipment: rng.step(700, 1200, 50), intangibles: rng.step(50, 150, 10), goodwill: rng.step(100, 300, 25), debt: rng.step(200, 400, 25), deferred: rng.step(40, 80, 5), other: rng.step(150, 300, 25) },
  };
}

export function build(p: Purchase): Written {
  const assets = (key: keyof Sheet): Record<string, number> => ({ b: p.buyer[key], t: p.target[key] }), claims = (key: keyof Sheet): Record<string, number> => ({ cb: p.buyer[key], ct: p.target[key] });
  return buildBook({
    years: { ahead: [...YEARS] },
    sheets: [sheet('Model', [
      section('What the buyer pays, and what it finds'),
      cell('price', 'Price for all the shares', p.price),
      cell('borrowed', 'Part of it that is borrowed, and the rest is cash', p.borrowed),
      cell('names', 'Customer lists and technology that stood on nobody’s books', p.names),
      cell('life', 'Years they are written off over', p.life, { style: 'switch', unit: '' }),
      cell('up', 'Buildings and machines, above their book value', p.up),
      cell('up_years', 'Years that part is written off over', p.years, { style: 'switch', unit: '' }),
      cell('tax', 'Tax rate', p.tax, 'percent'),
      section('Where the price goes'),
      cell('book', 'Equity on the target’s own books', '=at(equity,ct)'),
      cell('old', 'Goodwill from its own old deals', '=-at(goodwill,t)'),
      cell('ups', 'Both write-ups', '=names+up'),
      cell('dtl', 'Deferred tax on the write-ups', '=-ups*tax'),
      cell('fair', 'Everything the buyer can put a name to', '=SUM(book:dtl)', 'total'),
      cell('rest', 'Goodwill', '=price-fair', 'total'),
      section('Both balance sheets on the day of the deal'),
      table('own', 'What they own', [{ key: 'b', label: 'Buyer' }, { key: 't', label: 'Target' }, { key: 'x', label: 'The deal' }, { key: 'both', label: 'Together', formula: '=b+t+x' }], [
        entry('cash', 'Cash in the bank', { ...assets('cash'), x: '=borrowed-price' }),
        entry('current', 'Receivables and inventory', { ...assets('current'), x: 0 }),
        entry('equipment', 'Buildings and machines', { ...assets('equipment'), x: '=up' }),
        entry('intangibles', 'Customer lists and technology', { ...assets('intangibles'), x: '=names' }),
        entry('goodwill', 'Goodwill', { ...assets('goodwill'), x: '=old+rest' }),
      ], [{ key: 'assets', label: 'All assets', formula: '=SUM(column)', style: 'total' }]),
      table('owe', 'Who has a claim on it', [{ key: 'cb', label: 'Buyer' }, { key: 'ct', label: 'Target' }, { key: 'cx', label: 'The deal' }, { key: 'cboth', label: 'Together', formula: '=cb+ct+cx' }], [
        entry('debt', 'Debt', { ...claims('debt'), cx: '=borrowed' }),
        entry('deferred', 'Deferred tax', { ...claims('deferred'), cx: '=-dtl' }),
        entry('other', 'Everything else that is owed', { ...claims('other'), cx: 0 }),
        entry('equity', 'Equity', { cb: equityOf(p.buyer), ct: equityOf(p.target), cx: '=-at(equity,ct)' }),
      ], [{ key: 'claims', label: 'All debts and equity', formula: '=SUM(column)', style: 'total' }]),
      cell('check', 'Check: assets less debts and equity', '=ROUND(at(assets,both)-at(claims,cboth),3)', 'check'),
      section('What the write-ups cost in the years after'),
      row('names_cost', 'Customer lists and technology, one year’s part', '=names/life'),
      row('up_cost', 'Buildings and machines, one year’s part', '=up/up_years'),
      row('hit', 'Net income is lower by', '=(names_cost+up_cost)*(1-tax)', 'total'),
      row('left', 'Deferred tax from the deal, as the year ends', '=-dtl-(SUM(sofar(names_cost))+SUM(sofar(up_cost)))*tax'),
    ], { title: 'Gablewright buys Tin Whistle Toys' })],
  });
}

const cells = (column: string, ...keys: string[]) => keys.map((k) => [k, column] as const);
export const models: ModelTask[] = [{
  id: 'ma.purchase', kind: 'lab', title: 'Where the price goes', blurb: 'Split a purchase price into things with a name, deferred tax and goodwill. Then put two balance sheets together and make them balance.',
  skills: ['ma.ppa', 'acct.gw', 'acct.tax'], level: 3, minutes: 18, from: 'dana',
  note: 'Gablewright bought Tin Whistle Toys last night. It paid far more than the equity on Tin Whistle’s books, and the accountants want to know what the money was for.\n\nThe rule is simple. Everything the buyer gets goes on its books at what it is worth today, and whatever is left of the price is goodwill. Two things make people stumble. The target’s old goodwill disappears. And it was a purchase of shares, so the tax return keeps the old values. Every write-up therefore brings deferred tax with it. Fees are left out.',
  make(rng) {
    const p = draw(rng), w = build(p), { n, $ } = reading(w), plus = (key: string, column?: string | number): string => $(key, column).replace('-', '');
    return lab(w, [
      {
        say: 'Start with what Tin Whistle’s own books say its owners have. Put the goodwill from its old deals in as a minus, because nobody can sell that. Then add both write-ups.',
        fill: ['book', 'old', 'ups'],
        hints: ['Equity and goodwill of the target are in the balance sheets further down.', 'The old goodwill comes off, so it is a minus. The write-ups are the two amounts at the top.'],
        after: `The books say ${$('book')}, and ${plus('old')} of that is goodwill from old deals. The buyer found ${$('ups')} that the books did not show.`,
      },
      {
        say: 'The write-ups will be charged against profit in the books and never on the tax return. So the books have to put the tax on them aside today, and it is a minus here. Then add up what the buyer can put a name to.',
        fill: ['dtl', 'fair'],
        hints: ['The tax rate times both write-ups. It is something the company owes, so it is a minus here.', 'A sum of the four lines above.'],
        after: `${plus('dtl')} of deferred tax makes the net assets smaller. Nobody sends a bill for it. It stands for tax the company will pay in later years that its books do not show then.`,
      },
      {
        say: 'Whatever the price does not find a name for is goodwill.',
        fill: ['rest'],
        hints: ['The price less everything that has a name.'],
        after: `Goodwill is ${$('rest')}. Without the deferred tax it would be ${plus('dtl')} less. The write-up itself makes goodwill smaller, and the tax on it brings a quarter of that back.`,
      },
      {
        say: 'Now the column for the deal. What changes when the two companies become one? Cash and new debt pay the price. The write-ups, the new goodwill and the deferred tax come in. Two things of the target go out.',
        fill: [...cells('x', 'cash', 'equipment', 'intangibles', 'goodwill'), ...cells('cx', 'debt', 'deferred', 'equity')],
        hints: ['Cash falls by the part of the price that was not borrowed.', 'For goodwill, the old one goes out and the new one comes in. You have both lines above.', 'The target’s equity is gone, because the buyer owns it now. Take all of it out.'],
        after: `The target’s equity of ${$('equity', 'ct')} disappears. Its assets and debts stay, and the buyer’s own equity does not move, because the buyer issued no shares.`,
      },
      {
        say: 'Add across, then add down. If every change has two sides, the check is zero.',
        fill: [...cells('both', 'cash', 'current', 'equipment', 'intangibles', 'goodwill', 'assets'), ...cells('x', 'assets'), ...cells('cboth', 'debt', 'deferred', 'other', 'equity', 'claims'), ...cells('cx', 'claims')],
        hints: ['Buyer plus target plus the deal, in every line.', 'If the check is off, compare the two totals of the deal column. They have to be the same.'],
        after: `Together they own ${$('assets', 'both')}, and ${$('goodwill', 'both')} of it is goodwill. Debt went from ${$('debt', 'cb')} to ${$('debt', 'cboth')}.`,
      },
      {
        say: 'Last, the years after. Each write-up is spread evenly over its life. What does that take from net income, and how much deferred tax is left at the end of each year?',
        fill: ['names_cost', 'up_cost', 'hit', 'left'],
        hints: ['The amount over its number of years, the same every year.', 'Net income falls by the charge less the tax on it. The tax comes out of the deferred tax, so that shrinks by the tax rate times each year’s charge.', 'For the running total, SUM from a first cell with a $ sign to the cell of the same year.'],
        after: `Net income is ${$('hit', 2027)} lower every year, and no cash leaves for it. That is why bankers also show earnings per share before this charge. The deferred tax falls from ${plus('dtl')} to ${$('left', 2031)} in five years.`,
      },
    ], `Of the ${$('price')} paid, ${$('fair')} has a name and ${$('rest')} is goodwill. The write-ups take ${$('hit', 2027)} a year off net income.`);
  },
  say: 'I start with the target’s book equity and take out its old goodwill. I write its assets up to what they are worth, usually equipment and intangibles such as customer lists. In a stock deal the tax return keeps the old values, so I set up a deferred tax liability of the tax rate times the write-ups. The price less those net assets is goodwill. On the combined balance sheet the target’s equity goes away. Afterward the write-ups are charged to profit, and the deferred tax unwinds with them.',
}];
