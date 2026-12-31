/** Four ways to value one company, brought to a price per share and put side by side, with an offer held against them. */
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, entry, section, sheet, table, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export interface Ways { last: number; next: number; netDebt: number; shares: number; price: number; year: readonly [low: number, high: number]; peers: readonly [number, number]; deals: readonly [number, number]; dcf: readonly [number, number]; offer: number }
export function draw(rng: Rng): Ways {
  const last = rng.step(150, 250, 10), next = Math.round(last * (1 + rng.step(0.07, 0.1, 0.01))), m = rng.step(8, 10, 0.5), shares = rng.step(30, 50, 2), netDebt = Math.round((last * rng.float(1.4, 2.4, 1)) / 10) * 10;
  // Buyers pay more than the market does, so the deals start where the peers are nearly done.
  const peers = [m - 1, m + 1] as const, deals = [m + 1, m + 3.5] as const, dcf = [Math.round((last * (m + rng.float(0.4, 1.2, 1))) / 10) * 10, Math.round((last * (m + rng.float(2.4, 3.2, 1))) / 10) * 10] as const;
  const each = (ev: number): number => (ev - netDebt) / shares, low = Math.max(peers[0] * next, deals[0] * last, dcf[0]), high = Math.min(peers[1] * next, deals[1] * last, dcf[1]), offer = Math.round(((each(low) + each(high)) / 2) * 4) / 4;
  const price = Math.round(offer / (1 + rng.float(0.22, 0.36, 2)));
  return { last, next, netDebt, shares, price, peers, deals, dcf, offer, year: [Math.round(price * rng.float(0.74, 0.86, 2)), Math.round(price * rng.float(1.06, 1.14, 2))] };
}

export function build(c: Ways): Written {
  return buildBook({
    sheets: [sheet('Model', [
      section('The company'),
      cell('ltm', 'EBITDA, last twelve months', c.last),
      cell('ntm', 'EBITDA, next twelve months', c.next),
      cell('net_debt', 'Net debt', c.netDebt),
      cell('shares', 'Diluted shares', c.shares, 'shares'),
      cell('price', 'Share price today', c.price, 'price'),
      cell('offer', 'What our client wants to offer', c.offer, 'price'),
      section('Value of the whole business'),
      table('multiples', 'Priced on EBITDA', [
        { key: 'x_low', label: 'Low multiple', style: 'multiple' }, { key: 'x_high', label: 'High multiple', style: 'multiple' }, { key: 'ebitda', label: 'EBITDA to use' },
        { key: 'ev_low', label: 'Low', formula: '=x_low*ebitda' }, { key: 'ev_high', label: 'High', formula: '=x_high*ebitda' },
      ], [
        entry('peers', 'Peers, on the next twelve months', { x_low: c.peers[0], x_high: c.peers[1], ebitda: '=ntm' }),
        entry('deals', 'Past deals, on the last twelve months', { x_low: c.deals[0], x_high: c.deals[1], ebitda: '=ltm' }),
      ]),
      cell('dcf_low', 'DCF, high WACC and slow growth', c.dcf[0]),
      cell('dcf_high', 'DCF, low WACC and faster growth', c.dcf[1]),
      section('The football field'),
      table('field', 'Per share', [
        { key: 'low', label: 'Low', style: 'price' }, { key: 'high', label: 'High', style: 'price' }, { key: 'length', label: 'Length of the bar', formula: '=high-low', style: 'price' },
      ], [
        entry('f_year', 'What it traded at, last 52 weeks', { low: c.year[0], high: c.year[1] }),
        entry('f_peers', 'Peers', { low: '=(at(peers,ev_low)-net_debt)/shares', high: '=(at(peers,ev_high)-net_debt)/shares' }),
        entry('f_deals', 'Past deals', { low: '=(at(deals,ev_low)-net_debt)/shares', high: '=(at(deals,ev_high)-net_debt)/shares' }),
        entry('f_dcf', 'DCF', { low: '=(dcf_low-net_debt)/shares', high: '=(dcf_high-net_debt)/shares' }),
      ]),
      cell('from', 'All three methods agree from', '=MAX(at(f_peers,low):at(f_dcf,low))', 'price'),
      cell('to', 'All three methods agree up to', '=MIN(at(f_peers,high):at(f_dcf,high))', 'price'),
      section('The offer against it'),
      cell('premium', 'Above today’s share price', '=offer/price-1', 'percent'),
      cell('offer_ev', 'Enterprise value at the offer', '=offer*shares+net_debt', 'total'),
      cell('offer_ltm', 'To EBITDA of the last twelve months', '=offer_ev/ltm', 'multiple'),
      cell('offer_ntm', 'To EBITDA of the next twelve months', '=offer_ev/ntm', 'multiple'),
    ], { title: 'Larkmoor Trailers: four views of one price' })],
  });
}

const NAMES = { f_peers: 'the peers say', f_deals: 'the past deals say', f_dcf: 'the DCF says' } as const;
export const models: ModelTask[] = [{
  id: 'val.football', kind: 'lab', title: 'A football field', blurb: 'Bring four methods to a price per share, find where they agree, and hold an offer against it.',
  skills: ['val.methods', 'val.precedents', 'val.multiples'], level: 1, minutes: 10, from: 'renata',
  note: 'Our client wants to buy Larkmoor, which builds truck trailers. The board meets on Thursday, and this page is the one they will remember: every method as a bar, all in dollars per share, with the offer drawn across them.\n\nThe multiples and the DCF range are done. Turn them into prices. I keep the share count still from left to right, although a few options would join at the higher prices. Then tell me where the methods agree, and whether the offer sits there.',
  make(rng) {
    const c = draw(rng), w = build(c), { n, $, x, pct } = reading(w), d = (key: string, col?: string): string => `$${n(key, col).toFixed(2)}`, keys = ['f_peers', 'f_deals', 'f_dcf'] as const;
    const floor = keys.reduce((a, k) => (n(k, 'low') > n(a, 'low') ? k : a)), roof = keys.reduce((a, k) => (n(k, 'high') < n(a, 'high') ? k : a));
    return lab(w, [
      {
        say: 'A multiple only works on the EBITDA it was made from. Pick the right one for each row, and then work out the low and the high value of the business.',
        fill: ['ebitda', 'ev_low', 'ev_high'],
        hints: ['Read the names of the two rows. One set of multiples was worked out on the next twelve months, and the other on the last twelve.', 'Link the EBITDA from the top. The values are multiple times EBITDA, once with the low multiple and once with the high one.'],
        after: `Past deals go up to ${$('deals', 'ev_high')}, and the peers only to ${$('peers', 'ev_high')}. A buyer of the whole company pays for control and for the savings it hopes to find, so deals sit higher.`,
      },
      {
        say: 'Now go from the business to one share, for both ends of all three methods.',
        fill: keys.flatMap((k) => [[k, 'low'], [k, 'high']] as const),
        hints: ['It is the same bridge every time: take off net debt, then divide by diluted shares.', 'The DCF numbers above are for the whole business too, so they cross the same bridge.'],
        after: `The DCF runs from ${d('f_dcf', 'low')} to ${d('f_dcf', 'high')}. The debt is the same at both ends, so in percent the prices are further apart than the values were.`,
      },
      {
        say: 'Give each bar its length. In Excel the chart is a stacked bar: the first piece goes from zero to the low and gets no color, and the second piece is the length.',
        fill: ['length'],
        hints: ['High less low, for all four rows.'],
        after: 'That is the whole trick behind the chart in every pitch book: an invisible bar with a visible one on top.',
      },
      {
        say: 'Where do the three methods agree? The range starts at the highest of the lows and ends at the lowest of the highs. Leave the 52 weeks out of it.',
        fill: ['from', 'to'],
        hints: ['MAX for the start and MIN for the end. It sounds backwards until you draw it.', 'The trading range is what people paid, and not a method. It is on the page so that the board can see where the stock has been.'],
        after: `${d('from')} to ${d('to')}. Below that, ${NAMES[floor]} it is too little, and above it, ${NAMES[roof]} it is too much. If the end came out below the start, there would be no price that all three accept.`,
      },
      {
        say: 'Hold the offer against it: how much more than today’s price, and which multiples does it stand for?',
        fill: ['premium', 'offer_ev', 'offer_ltm', 'offer_ntm'],
        hints: ['The premium is the offer over the share price, less one.', 'Go back up the bridge: the offer times the shares, plus net debt. Then divide by each EBITDA.'],
        after: `${pct('premium', undefined, 0)} above the market, and ${x('offer_ltm')} the last twelve months. Past deals were done at ${c.deals[0]}x to ${c.deals[1]}x, so the offer is inside that range and near the bottom of it. Larkmoor’s board will point that out.`,
      },
    ], `The three methods agree from ${d('from')} to ${d('to')} a share. The offer of ${d('offer')} sits inside, ${pct('premium', undefined, 0)} above today’s price and at ${x('offer_ltm')} the EBITDA of the last twelve months.`);
  },
  say: 'A football field puts every valuation method on one page as a range, usually in dollars per share. I show the 52-week trading range, comparable companies, precedent transactions and the DCF, and draw the current price or the offer across. Precedents tend to sit highest, because buyers pay a premium for control. I look for the range where the methods overlap, and when one of them is far from the rest I want to know why before I show it to anybody.',
}];
