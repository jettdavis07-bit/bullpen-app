/** Comparable companies: enterprise values, multiples, quartiles, and what they say about a company that has no share price. */
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, entry, section, sheet, table, type Written } from '~/sheet/engine';
import { broken, cellIn, firstToShow, lab, reading } from '../kit';

const NAMES = [['cedar', 'Cedarline Pumps'], ['ashby', 'Ashbeck Flow'], ['norr', 'Norrland Seals'], ['quill', 'Quillfeather Controls'], ['basin', 'Basinet Valves'], ['harrow', 'Harrowgate Fluid'], ['tolley', 'Tolliver Motion']] as const;
export interface Peer { key: string; name: string; price: number; shares: number; netDebt: number; last: number; next: number }
export interface Page { peers: readonly Peer[]; /** The one that is mostly a software company. */ hot: string; last: number; next: number; netDebt: number; shares: number }
export function draw(rng: Rng): Page {
  const middle = rng.float(9, 11, 1), spread = rng.shuffle([-2.1, -1.2, -0.6, 0, 0.7, 1.5]), hot = rng.pick(NAMES)[0];
  let i = 0;
  const peers = NAMES.map(([key, name]): Peer => {
    // Six of them stand around the middle. The seventh runs away from the rest.
    const multiple = key === hot ? middle + rng.float(6, 8, 1) : middle + spread[i++] + rng.float(-0.2, 0.2, 1), next = rng.step(120, 520, 10), last = Math.round(next / (1 + rng.float(0.05, 0.12, 2)));
    const ev = next * multiple, netDebt = Math.round((ev * rng.float(0.08, 0.3, 2)) / 5) * 5, price = rng.int(18, 95);
    return { key, name, price, shares: Math.round(((ev - netDebt) / price) * 10) / 10, netDebt, last, next };
  });
  const next = rng.step(140, 220, 5);
  return { peers, hot, next, last: Math.round(next / 1.08), netDebt: rng.step(240, 420, 10), shares: rng.step(30, 50, 1) };
}

export function build(p: Page): Written {
  const cols = ['ev', 'to_last', 'to_next'] as const;
  return buildBook({
    sheets: [sheet('Model', [
      section('Seven companies like it'),
      table('peers', 'Peer', [
        { key: 'price', label: 'Share price', style: 'price' }, { key: 'shares', label: 'Diluted shares, m', style: 'shares' }, { key: 'net_debt', label: 'Net debt' }, { key: 'last_year', label: 'EBITDA, last twelve months' }, { key: 'next_year', label: 'EBITDA, next twelve months' },
        { key: 'ev', label: 'Enterprise value', formula: '=price*shares+net_debt' },
        { key: 'to_last', label: 'Value to last twelve months', formula: '=ev/last_year', style: 'multiple' },
        { key: 'to_next', label: 'Value to next twelve months', formula: '=ev/next_year', style: 'multiple' },
      ], p.peers.map((x) => entry(x.key, x.name, [x.price, x.shares, x.netDebt, x.last, x.next])), [
        { key: 'mean', label: 'Average', formula: '=AVERAGE(column)', columns: [cols[1], cols[2]], style: 'total' },
        { key: 'q3', label: '75th percentile', formula: '=QUARTILE(column,3)', columns: [cols[1], cols[2]] },
        { key: 'median', label: 'Median', formula: '=MEDIAN(column)', columns: [cols[1], cols[2]] },
        { key: 'q1', label: '25th percentile', formula: '=QUARTILE(column,1)', columns: [cols[1], cols[2]] },
      ]),
      section('Our company'),
      cell('own', 'EBITDA, next twelve months', p.next),
      cell('own_debt', 'Net debt', p.netDebt),
      cell('own_shares', 'Diluted shares', p.shares, 'shares'),
      table('range', 'What it could be worth', [{ key: 'low', label: '25th percentile' }, { key: 'mid', label: 'Median' }, { key: 'high', label: '75th percentile' }], [
        entry('multiple', 'Multiple of next year’s EBITDA', { low: '=at(q1,to_next)', mid: '=at(median,to_next)', high: '=at(q3,to_next)' }, 'multiple'),
      ], [
        { key: 'value', label: 'Enterprise value', formula: '=multiple*own' },
        { key: 'equity', label: 'Equity value', formula: '=value-own_debt' },
        { key: 'per_share', label: 'Per share', formula: '=equity/own_shares', style: 'total price' },
      ]),
    ], { title: 'Hallam Pump & Seal: comparable companies' })],
  });
}

const three = (key: string) => (['low', 'mid', 'high'] as const).map((c) => [key, c] as const);
const say = 'I pick companies in the same business with a similar size, growth and margin, and work out enterprise value to EBITDA for each. I look at the median and the quartiles, because one company that does not quite fit can pull an average up by a full turn. Then I apply the range to our EBITDA, take off net debt and divide by diluted shares. I use next year’s numbers when growth differs, and I match the multiple to the same year of EBITDA.';

export const models: ModelTask[] = [{
  id: 'val.comps', kind: 'lab', title: 'Comparable companies', blurb: 'Turn seven share prices into a range of multiples, and the range into a price for a company that has none.',
  skills: ['val.comps', 'ev.pairs'], level: 1, minutes: 15, from: 'theo',
  note: 'Hallam makes pumps and seals and is still owned by the family, so nobody can look up its price. We can look up what the market pays for companies like it.\n\nPrices, share counts, net debt and EBITDA are in. Build the values and the multiples, then the numbers at the bottom, then Hallam. One of the seven is there to trip you up: most of its profit comes from software, and investors pay far more for that. I left it in to show you what it does to an average.',
  make(rng) {
    const p = draw(rng), w = build(p), { n, $, x } = reading(w), hot = p.peers.find((q) => q.key === p.hot)!, rest = p.peers.filter((q) => q.key !== p.hot).map((q) => n(q.key, 'to_next')).sort((a, b) => a - b), pulled = n('mean', 'to_next') - rest.reduce((a, b) => a + b, 0) / rest.length, nudged = n('median', 'to_next') - (rest[2] + rest[3]) / 2;
    return lab(w, [
      {
        say: 'Work out the enterprise value of the first company and copy it down. The market gives you the shares, and the filings give you the net debt.',
        fill: ['ev'],
        hints: ['Price times diluted shares is what shareholders own. Lenders have a claim as well.', 'Equity value plus net debt. Net debt has the cash taken off already.'],
        after: 'Seven formulas that are all the same. If you typed more than one of them, go back and practice Ctrl+D.',
      },
      {
        say: 'Two multiples for each: value to the last twelve months of EBITDA, and to the next twelve.',
        fill: p.peers.flatMap((q) => [[q.key, 'to_last'], [q.key, 'to_next']] as const),
        hints: ['Enterprise value over EBITDA, once for each of the two columns.', 'The second one is the first one a column to the right, if the enterprise value has a $ in front of its letter.'],
        after: `${hot.name} stands at ${x(hot.key, 'to_next')} next year’s EBITDA. Nothing else on the page comes near it. It is the one that earns its money with software, so ask whether it belongs in this group at all.`,
      },
      {
        say: 'Sum the group up. Take the average, the median, and the 25th and 75th percentile, for both columns. Use QUARTILE for the percentiles, because Excel has a second way that gives other numbers.',
        fill: [['mean', 'to_last'], ['mean', 'to_next'], ['median', 'to_last'], ['median', 'to_next'], ['q3', 'to_last'], ['q3', 'to_next'], ['q1', 'to_last'], ['q1', 'to_next']],
        hints: ['AVERAGE and MEDIAN take a range. QUARTILE takes a range and a number: 1 for the 25th percentile and 3 for the 75th.', 'Stop the range at the last company. If it runs into the row with the average, the numbers count themselves.'],
        after: `The average is ${x('mean', 'to_next')} and the median ${x('median', 'to_next')}. One company moved the average by ${pulled.toFixed(1)} turns and the median by ${nudged.toFixed(1)}. That is why the median is the number people quote.`,
      },
      {
        say: 'Now value Hallam at three multiples: the 25th percentile, the median and the 75th. Use the multiples of next year’s EBITDA, because next year’s EBITDA is what you have.',
        fill: [...three('multiple'), ...three('value')],
        hints: ['Link each multiple to the table above. A typed 9.8 will be wrong as soon as a share price moves.', 'Multiple times Hallam’s EBITDA. Hold the EBITDA still with $ signs and the formula copies across.'],
        after: `${$('value', 'low')} to ${$('value', 'high')} for the whole business. The middle of a range is an answer to the question. The width of it is one too.`,
      },
      {
        say: 'Finish with the shareholders. Lenders are paid first, and what is left is shared out.',
        fill: [...three('equity'), ...three('per_share')],
        hints: ['Take the net debt off, and then divide by diluted shares.'],
        after: `$${n('per_share', 'low').toFixed(2)} to $${n('per_share', 'high').toFixed(2)} a share. The value of the business moves by ${Math.round((n('value', 'high') / n('value', 'low') - 1) * 100)}% from one end to the other and the shares by ${Math.round((n('equity', 'high') / n('equity', 'low') - 1) * 100)}%, because the debt stays the same.`,
      },
    ], `Peers trade at a median of ${x('median', 'to_next')} next year’s EBITDA, which makes Hallam worth ${$('value', 'mid')}, or $${n('per_share', 'mid').toFixed(2)} a share.`);
  },
  say,
}, {
  id: 'val.comps-mistakes', kind: 'fix', title: 'A comps page with four mistakes', blurb: 'The range came out too good to be true. Find out why before the client does.',
  skills: ['val.comps', 'ev.bridge'], level: 2, minutes: 12, from: 'dana',
  note: 'An intern built this page for Hallam last night and went home happy. I have looked at it for two minutes and I do not believe it. The peers are fine, and so are the numbers in blue, which come from the filings. The formulas are another matter.\n\nThere are four mistakes. Repair the cells, do not write a new page. Then tell me what it does to the price per share, because I have to call the client about it.',
  make(rng) {
    const p = draw(rng), w = build(p), { n, $ } = reading(w), at = cellIn(w, 'Model'), plain = (r: string, c?: string): string => at(r, c).replace(/\$/g, '');
    // A cheap peer and a dear one can hide each other in the median, so take the first two that do not.
    const cool = rng.shuffle(p.peers.filter((q) => q.key !== p.hot)), first = p.peers[0].key;
    return firstToShow(cool.map((a, i) => {
      const b = cool[(i + 1) % cool.length];
      const run = broken(w, [
        { at: [a.key, 'ev'], typed: `=${plain(a.key, 'price')}*${plain(a.key, 'shares')}-${plain(a.key, 'net_debt')}`, say: `Net debt was taken off for ${a.name}. A buyer has to pay the lenders too, so it goes on top of the equity value. Its multiple was far too low.`, hint: 'Price times shares is what the owners have. For one company the enterprise value is smaller than that, although it has net debt.' },
        { at: [b.key, 'to_next'], typed: `=${plain(b.key, 'ev')}/${plain(b.key, 'last_year')}`, say: `${b.name} had this year’s multiple in next year’s column. EBITDA grows, so the multiple came out too high.`, hint: 'In one row both multiples are the same number. How likely is that when EBITDA grows?' },
        { at: ['median', 'to_next'], typed: `=MEDIAN(${plain(first, 'to_next')}:${plain('mean', 'to_next')})`, say: 'The median reached one row too far and counted the average as an eighth company.', hint: 'Click on each number under the table and look at the range it reads.' },
        { at: ['equity', 'mid'], typed: `=${plain('value', 'mid')}+${plain('own_debt')}`, say: `Hallam’s net debt was added in the middle column. Shareholders come after the lenders, so it comes off. This one was worth $${((2 * p.netDebt) / p.shares).toFixed(2)} a share.`, hint: 'Read the three prices per share from left to right. They should go up with the multiples.' },
      ], ''), was = reading({ ...w, data: run.start }).n('per_share', 'mid');
      return { ...run, answer: `Put right, Hallam is worth $${n('per_share', 'mid').toFixed(2)} a share at the median, and the page you were given said $${was.toFixed(2)}. The equity is worth ${$('equity', 'low')} to ${$('equity', 'high')}, from the 25th to the 75th percentile.` };
    }));
  },
  say: 'When I check a comps page I start with the outliers. A multiple far from the others is either a story or a mistake, and it takes a minute to find out which. Then I click through one row and make sure enterprise value is equity plus net debt, that each multiple uses its own year, and that the ranges under the table stop at the last company. Last, I see whether the prices per share move evenly from low to high.',
}];
