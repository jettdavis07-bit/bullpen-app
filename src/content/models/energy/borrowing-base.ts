/** What a bank lends against oil wells, in spring and again in fall after the price has dropped, and what the company can do about the gap. */
import { say } from '~/core/fmt';
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, entry, row, section, sheet, table, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export const DATES = ['Spring', 'Fall'] as const;
export interface Barrels { boe: number; spend: number; time: number; keep: number }
export interface Loan { market: readonly [number, number]; cut: number; tax: number; flowing: Barrels; waiting: Barrels; undrilled: Barrels; cap: number; advance: number; drawn: number; cash: number; months: number; lost: number }

/** The base without a spreadsheet. */
export function byHand(l: Loan, market: number): { values: [number, number, number]; base: number; capped: boolean } {
  const got = market * (1 - l.cut) * (1 - l.tax), worth = (b: Barrels): number => Math.max(0, b.boe * (got - b.spend) * b.time);
  const values: [number, number, number] = [worth(l.flowing), worth(l.waiting), worth(l.undrilled)], sure = values[0] * l.flowing.keep, rest = values[1] * l.waiting.keep + values[2] * l.undrilled.keep, most = (sure * l.cap) / (1 - l.cap);
  return { values, base: (sure + Math.min(rest, most)) * l.advance, capped: rest > most };
}
/** The loan fits in spring and is over the line in fall. */
export function draw(rng: Rng): Loan {
  for (;;) {
    const spring = rng.step(68, 80, 2), spend = rng.step(12, 16, 1);
    const l: Loan = {
      market: [spring, spring - rng.step(14, 20, 2)], cut: 0.1, tax: rng.pick([0.065, 0.07, 0.075]),
      flowing: { boe: rng.step(24, 40, 2), spend, time: rng.step(0.6, 0.66, 0.02), keep: 1 }, waiting: { boe: rng.step(4, 7, 1), spend: spend + rng.int(3, 5), time: 0.5, keep: 0.7 }, undrilled: { boe: rng.step(36, 60, 4), spend: spend + rng.int(15, 18), time: rng.step(0.34, 0.4, 0.02), keep: 0.35 },
      cap: rng.pick([0.2, 0.25]), advance: rng.pick([0.55, 0.6]), drawn: 0, cash: rng.step(10, 30, 5), months: 6, lost: 0.5,
    };
    const spring_ = byHand(l, l.market[0]).base, fall = byHand(l, l.market[1]).base, drawn = Math.round((spring_ * rng.float(0.82, 0.92, 2)) / 5) * 5;
    if (drawn > fall * 1.06 && drawn < fall * 1.3) return { ...l, drawn };
  }
}

const barrels = (key: string, name: string, b: Barrels) => entry(key, name, { boe: b.boe, spend: b.spend, time: b.time, keep: b.keep });
export function build(l: Loan): Written {
  const worth = (key: string): string => `=MAX(0,at(${key},boe)*(got-at(${key},spend))*at(${key},time))`;
  return buildBook({
    years: { ahead: [...DATES] },
    sheets: [sheet('Model', [
      section('The wells'),
      table('reserves', 'Barrels the bank looks at', [{ key: 'boe', label: 'Barrels, millions', style: 'number' }, { key: 'spend', label: 'Cost a barrel', style: 'price' }, { key: 'time', label: '$1 of cash, today', style: 'factor', num: '0.00_)' }, { key: 'keep', label: 'Part that counts', style: 'percent' }], [
        barrels('pdp', 'Flowing', l.flowing),
        barrels('pdnp', 'Drilled, waiting to be turned on', l.waiting),
        barrels('pud', 'Proved, still to drill', l.undrilled),
      ]),
      section('The bank’s rules'),
      row('market', 'Oil price the market expects', l.market, 'price'),
      cell('less', 'What the bank takes off that price', l.cut, 'percent'),
      cell('ptax', 'Production and property tax, part of sales', l.tax, 'percent'),
      cell('cap', 'Most that may come from wells that do not flow', l.cap, 'percent'),
      cell('advance', 'Part of the value the bank lends', l.advance, 'percent'),
      section('What the wells are worth to the bank'),
      row('bank', 'The bank’s oil price', '=market*(1-less)', 'price'),
      row('got', 'Left of a barrel after tax', '=bank*(1-ptax)', 'price'),
      row('v_pdp', 'Flowing', worth('pdp')),
      row('v_pdnp', 'Drilled, waiting to be turned on', worth('pdnp')),
      row('v_pud', 'Proved, still to drill', worth('pud')),
      section('What the bank counts'),
      row('sure', 'Flowing wells', '=v_pdp*at(pdp,keep)'),
      row('rest', 'All others, after the haircut', '=v_pdnp*at(pdnp,keep)+v_pud*at(pud,keep)'),
      row('most', 'The most it allows for them', '=sure*cap/(1-cap)'),
      row('counts', 'Counted', '=sure+MIN(rest,most)', 'total'),
      row('base', 'Borrowing base', '=counts*advance', 'total'),
      section('The loan'),
      cell('drawn', 'Already borrowed', l.drawn),
      cell('till', 'Cash', l.cash),
      row('room', 'Room left, or over the line', '=base-drawn'),
      row('ready', 'Cash the company could lay its hands on', '=till+MAX(0,room)', 'total'),
      row('price_move', 'Change in the oil price', '=market/prev(market)-1', { only: ['Fall'], style: 'percent' }),
      row('base_move', 'Change in the base', '=base/prev(base)-1', { only: ['Fall'], style: 'percent' }),
      section('Closing the gap'),
      cell('months', 'Months the bank gives', l.months, { style: 'whole', unit: '' }),
      cell('lost', 'Base lost for each $1 of wells sold', l.lost, 'price'),
      cell('over', 'Over the line in the fall', '=MAX(0,-last(room))', 'total'),
      cell('monthly', 'Pay it back in equal parts, a month', '=over/months'),
      cell('sell', 'Or sell wells for', '=over/(1-lost)'),
    ], { title: 'Blue Quail Hollow Oil: the loan against the wells', subtitle: '$ in millions, except per barrel' })],
  });
}

const both = (...keys: string[]) => keys.flatMap((k) => DATES.map((d) => [k, d] as const));
export const models: ModelTask[] = [{
  id: 'energy.borrowing-base', kind: 'lab', title: 'When the bank looks again', blurb: 'What a bank lends against wells in spring, what is left of it after the oil price falls, and how to close the gap.',
  skills: ['energy.finance', 'energy.reserves'], level: 2, minutes: 15, from: 'hollis',
  note: 'Banks that lend to oil companies look at the wells twice a year and set again how much they will lend. That is the borrowing base. They use an oil price of their own, below the market’s, and they count wells that flow in full and the others for less.\n\nIn spring Blue Quail had room to spare. Then oil fell. Their finance chief is on the phone and wants to know what the bank will say before the bank says it. Work out both dates side by side, and what they can do about the difference. I have seen good companies lost in a fall like this one.',
  make(rng) {
    const l = draw(rng), w = build(l), { n, $ } = reading(w), pc = (v: number): string => say(Math.abs(v), 'pct', 0), usd = (v: number): string => say(v, 'usd', 2), capped = n('rest', 'Spring') > n('most', 'Spring');
    return lab(w, [
      {
        say: 'Find the oil price the bank uses at each date, and what is left of a barrel after tax.',
        fill: both('bank', 'got'),
        hints: ['The bank takes a share off the market’s price, to be careful.', 'The tax is a share of sales, so it comes off the bank’s price in the same way.'],
        after: `The market expects ${usd(n('market', 'Fall'))} in the fall, and the bank works with ${usd(n('got', 'Fall'))} after tax.`,
      },
      {
        say: 'Value the three kinds of wells at both dates. A barrel leaves its price less its cost. Cash that comes later is worth less, and the table says how much. No class can be worth less than nothing.',
        fill: both('v_pdp', 'v_pdnp', 'v_pud'),
        hints: ['Barrels, times what is left after the cost, times what $1 of that cash is worth today.', 'Put MAX(0, ...) around it. The table does not move, so hold its cells with $ signs and fill right.'],
        after: `Oil fell ${pc(n('price_move', 'Fall'))}. The flowing wells lost ${pc(n('v_pdp', 'Fall') / n('v_pdp', 'Spring') - 1)}, and the ones still to drill lost ${pc(n('v_pud', 'Fall') / n('v_pud', 'Spring') - 1)}. Those carry the cost of drilling, so a lower price takes a bigger part of what they leave.`,
      },
      {
        say: 'Now count like the bank. Flowing wells count in full. The others get a haircut, and there is a limit on how much of the total may come from them.',
        fill: both('sure', 'rest', 'most', 'counts'),
        hints: ['Each class counts for the share in the table.', `If the others may be ${pc(n('cap'))} of the total, the flowing wells are the remaining ${pc(1 - n('cap'))}. So the most is what flows, times ${pc(n('cap'))} over ${pc(1 - n('cap'))}.`, 'Count the smaller of the two: what the others come to, or the limit.'],
        after: capped ? `In spring the limit bites: the other wells come to ${$('rest', 'Spring')}, and only ${$('most', 'Spring')} of it counts. Banks want to be paid by wells that already flow.` : `The other wells come to ${$('rest', 'Spring')} in spring, under the limit of ${$('most', 'Spring')}. Banks want to be paid by wells that already flow.`,
      },
      {
        say: 'The bank lends a part of what it counts. Compare that with what the company has already borrowed, and see what cash it could lay its hands on.',
        fill: [...both('base', 'room', 'ready'), ['price_move', 'Fall'], ['base_move', 'Fall']],
        hints: ['Room is the base less the loan. Below zero, the company has borrowed more than it may.', 'Cash plus any room is what it can really use. Room below zero is no use to anyone, so take MAX(0, ...).'],
        after: `The base falls from ${$('base', 'Spring')} to ${$('base', 'Fall')}. That is ${pc(n('base_move', 'Fall'))}, while oil fell ${pc(n('price_move', 'Fall'))}. The costs stay the same when the price drops, so what is left drops faster.`,
      },
      {
        say: 'The company is over the line. It can pay the gap back in equal monthly parts, or sell wells. But sold wells are gone from the bank’s list, so the base falls again with every sale.',
        fill: ['over', 'monthly', 'sell'],
        hints: ['The gap is the room in the fall, without its minus sign.', 'If each dollar of wells sold takes 50 cents off the base, it closes only the other 50 cents of the gap.'],
        after: `It takes ${$('monthly')} a month for ${n('months')} months, or a sale of ${$('sell')} to close a gap of ${$('over')}. The company has ${$('till')} in cash, so it will drill less this winter, and that makes the next base lower too.`,
      },
    ], `The base falls from ${$('base', 'Spring')} to ${$('base', 'Fall')}, and the company is ${$('over')} over the line. That is ${$('monthly')} a month for ${n('months')} months, or ${$('sell')} of wells sold.`);
  },
  say: 'A borrowing base is what banks will lend against proved reserves, and they set it again twice a year. They run the reserves at their own price deck, below the futures price, count producing wells in full and the undeveloped ones at a deep discount, and lend maybe 60 percent of that. When oil falls, the base falls by more, because costs do not move. If the loan is then above the base, the company has a deficiency: it repays over about six months, pledges more wells, or sells assets, usually at the worst time.',
}];
