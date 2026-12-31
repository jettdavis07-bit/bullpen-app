/** From a share price to enterprise value: options by the treasury stock method, the bridge, two multiples, and what an offer does to all of it. */
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, entry, section, sheet, table, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export interface Listed { price: number; basic: number; rsus: number; grants: readonly { year: string; count: number; strike: number }[]; debt: number; preferred: number; nci: number; cash: number; ebitda: number; income: number; premium: number }
/** Two grants are worth exercising today. The third only is at the offer. */
export function draw(rng: Rng): Listed {
  const price = rng.int(32, 76), basic = rng.int(44, 90), strike = (share: number): number => Math.round(price * share), premium = rng.step(0.25, 0.4, 0.05);
  const equity = price * basic, debt = Math.round((equity * rng.float(0.2, 0.45, 2)) / 10) * 10, cash = Math.round((debt * rng.float(0.15, 0.4, 2)) / 5) * 5, preferred = rng.step(40, 90, 10), nci = rng.step(20, 60, 5);
  const ev = equity + debt + preferred + nci - cash;
  return {
    price, basic, rsus: rng.float(0.4, 1.2, 1), premium, debt, preferred, nci, cash,
    grants: [{ year: '2021', count: rng.float(1.6, 3.2, 1), strike: strike(rng.float(0.42, 0.55, 2)) }, { year: '2023', count: rng.float(1.2, 2.6, 1), strike: strike(rng.float(0.72, 0.86, 2)) }, { year: '2026', count: rng.float(0.8, 2, 1), strike: strike(rng.float(1.08, 1.18, 2)) }],
    ebitda: Math.round(ev / rng.float(8, 11.5, 1) / 5) * 5, income: Math.round(equity / rng.float(15, 22, 1) / 5) * 5,
  };
}

export function build(c: Listed): Written {
  return buildBook({
    sheets: [sheet('Model', [
      section('From the market and the last filing'),
      cell('price', 'Share price today', c.price, 'price'),
      cell('basic', 'Basic shares', c.basic, 'shares'),
      cell('rsus', 'Restricted stock units', c.rsus, 'shares'),
      cell('debt', 'Debt', c.debt),
      cell('preferred', 'Preferred stock', c.preferred),
      cell('nci', 'Minority interest', c.nci),
      cell('cash', 'Cash', c.cash),
      cell('ebitda', 'EBITDA, last twelve months', c.ebitda),
      cell('income', 'Net income to common shareholders, last twelve months', c.income),
      cell('premium', 'Premium in the offer', c.premium, 'percent'),
      section('Options'),
      table('grants', 'Granted in', [
        { key: 'count', label: 'Options, m', style: 'shares' }, { key: 'strike', label: 'Exercise price', style: 'price' },
        { key: 'proceeds', label: 'Money paid in', formula: '=IF(price>strike,count*strike,0)' },
        { key: 'bought', label: 'Bought back, m', formula: '=proceeds/price', style: 'shares' },
        { key: 'added', label: 'New shares, m', formula: '=IF(price>strike,count,0)-bought', style: 'shares' },
        { key: 'at_offer', label: 'New at the offer, m', formula: '=MAX(0,count*(1-strike/offer))', style: 'shares' },
      ], c.grants.map((g) => entry(`g${g.year}`, g.year, [g.count, g.strike])), [{ key: 'sum', label: 'Total', formula: '=SUM(column)', columns: ['added', 'at_offer'], style: 'total' }]),
      section('What the market says'),
      cell('diluted', 'Diluted shares', '=basic+rsus+at(sum,added)', 'shares'),
      cell('equity', 'Equity value', '=price*diluted', 'total'),
      cell('ev', 'Enterprise value', '=equity+debt+preferred+nci-cash', 'total'),
      cell('ev_ebitda', 'Enterprise value to EBITDA', '=ev/ebitda', 'multiple'),
      cell('pe', 'Equity value to net income', '=equity/income', 'multiple'),
      section('What the offer says'),
      cell('offer', 'Offer price', '=price*(1+premium)', 'price'),
      cell('offer_shares', 'Diluted shares at the offer', '=basic+rsus+at(sum,at_offer)', 'shares'),
      cell('offer_equity', 'Price for all the shares', '=offer*offer_shares', 'total'),
      cell('offer_ev', 'Enterprise value at the offer', '=offer_equity+debt+preferred+nci-cash', 'total'),
      cell('offer_multiple', 'Enterprise value to EBITDA', '=offer_ev/ebitda', 'multiple'),
    ], { title: 'Pellworth Instruments: from price to value' })],
  });
}

export const models: ModelTask[] = [{
  id: 'ev.share-price', kind: 'lab', title: 'From share price to enterprise value', blurb: 'Count the options, cross the bridge, and see what a buyer really pays when the price goes up.',
  skills: ['ev.diluted', 'ev.bridge', 'ev.pairs'], level: 1, minutes: 12, from: 'theo',
  note: 'Pellworth makes measuring instruments, and a bigger rival is about to make an offer. Dana wants the value today and the value at the offer on one page.\n\nThe share count is where people slip. Employees hold options, and an option is only worth using when the stock is above its exercise price. We use the treasury stock method: they pay the exercise price, the company buys back stock with that money at the market price, and only the difference is new.',
  make(rng) {
    const c = draw(rng), w = build(c), { n, $, x } = reading(w), added = n('sum', 'added'), more = n('sum', 'at_offer') - added, m1 = (v: number): string => v.toFixed(1), last = c.grants[2];
    return lab(w, [
      {
        say: 'Start with the money. For each grant, ask whether the stock is above the exercise price. If it is, everyone exercises and pays that price for every option. If not, nobody does, and the company gets nothing.',
        fill: ['proceeds'],
        hints: ['It is an IF: compare the share price with the exercise price of this grant. The share price has to stay still when you copy down, so give it $ signs.', 'When it is in the money, the company gets the number of options times the exercise price. Otherwise it gets zero.'],
        after: `The ${last.year} options cost $${last.strike} to use and the stock is at $${c.price}. Their owners would rather buy in the market, so they count for nothing today.`,
      },
      {
        say: 'Now spend that money. The company buys its own stock back at today’s price, not at the exercise price. What is left are the options that were used, less the shares that were bought.',
        fill: ['bought', 'added', ['sum', 'added']],
        hints: ['Bought back is the money paid in over the share price.', 'New shares need the same question as before: count the options only if they are in the money. Then take off what was bought back, and add the column up.'],
        after: `The two older grants cover ${m1(c.grants[0].count + c.grants[1].count)}m options, and only ${m1(added)}m new shares come out of them. The rest was bought back with the holders’ own money.`,
      },
      {
        say: 'Count everybody and value the company twice. Equity value is what the shares are worth. Enterprise value is what the business is worth, whoever has a claim on it.',
        fill: ['diluted', 'equity', 'ev'],
        hints: ['Diluted shares are basic shares, the restricted stock units, and the new shares from options. The units have no exercise price, so all of them count.', 'From equity value, add everyone else with a claim: debt, preferred stock and the minority interest. Cash comes off, because a buyer gets it with the company.'],
        after: `Shareholders own ${$('equity')} and the business is worth ${$('ev')}. The difference belongs to lenders and to the other owners.`,
      },
      {
        say: 'Two multiples, each with the value that belongs to it. EBITDA is there for everybody, before interest is paid. Net income is what is left for shareholders.',
        fill: ['ev_ebitda', 'pe'],
        hints: ['Enterprise value goes with EBITDA. Equity value goes with net income.'],
        after: `Pellworth trades at ${x('ev_ebitda')} EBITDA and ${x('pe')} earnings. Swap the two values and both numbers mean nothing.`,
      },
      {
        say: 'Now the offer. At a higher price more options are worth using, and the money from the others buys back fewer shares, so the count has to be done again. This time do it in one formula: a grant adds its options times the share of the price that is not covered by the exercise price.',
        fill: ['offer', 'at_offer', ['sum', 'at_offer'], 'offer_shares', 'offer_equity', 'offer_ev', 'offer_multiple'],
        hints: ['The offer is today’s price plus the premium.', 'An option at $30 on a $40 stock is three quarters paid for, so it adds a quarter of a share: one less the exercise price over the offer. MAX with 0 keeps grants out that nobody would use.', 'The rest is the same walk as before with the offer in place of the price. Debt, cash and the others do not move.'],
        after: `At $${n('offer').toFixed(2)} the ${last.year} options wake up, and there are ${m1(more)}m more shares to buy than at the market price. Leave that out and the bid is ${$('offer_equity')} in the press release and something else on your page.`,
      },
    ], `Pellworth is worth ${$('ev')} today, ${x('ev_ebitda')} EBITDA. At a ${Math.round(c.premium * 100)}% premium a buyer pays ${$('offer_ev')}, or ${x('offer_multiple')}.`);
  },
  say: 'I start from the share price and count diluted shares with the treasury stock method. Options in the money are exercised, the company uses that cash to buy back stock at the market price, and only the difference is new. Price times diluted shares is equity value. Then I add debt, preferred stock and minority interest and take off cash to get to enterprise value. In a deal I count again at the offer price, because more options come into the money.',
}];
