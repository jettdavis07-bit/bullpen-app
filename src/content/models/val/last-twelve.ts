/** Last twelve months from an annual and a quarterly report, and three companies with different year ends brought to the same twelve months. */
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, entry, section, sheet, table, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export interface Rival { key: string; name: string; month: number; ev: number; first: number; second: number }
export interface Reports { year: readonly [revenue: number, ebitda: number]; before: readonly [number, number]; now: readonly [number, number]; charge: number; ev: number; rivals: readonly Rival[] }
export function draw(rng: Rng): Reports {
  const revenue = rng.step(620, 980, 20), margin = rng.step(0.15, 0.2, 0.01), g = rng.step(0.08, 0.14, 0.01), part = rng.float(0.72, 0.76, 3), round = (x: number): number => Math.round(x * 10) / 10;
  const before = revenue * part, now = before * (1 + g), charge = rng.float(6, 14, 1), ebitda = revenue * margin;
  const rivals = ([['tern', 'Tern Harbor Foods', rng.pick([6, 9])], ['oxbow', 'Oxbow Kitchens', rng.pick([3, 4])], ['larch', 'Larch & Daughters', 12]] as const).map(([key, name, month]): Rival => {
    const first = rng.step(80, 220, 5), growth = rng.step(0.09, 0.2, 0.01), second = Math.round(first * (1 + growth));
    return { key, name, month, first, second, ev: Math.round((((first * month + second * (12 - month)) / 12) * rng.float(9, 12, 1)) / 10) * 10 };
  });
  return { year: [revenue, round(ebitda)], before: [round(before), round(before * margin)], now: [round(now), round(now * (margin + 0.005) - charge)], charge, ev: Math.round((ebitda * (1 + g) * rng.float(9, 11, 1)) / 10) * 10, rivals };
}

export function build(r: Reports): Written {
  return buildBook({
    sheets: [sheet('Model', [
      section('Bramble Pantry, year ends in December'),
      table('reports', 'From its filings', [
        { key: 'fiscal', label: 'Year 2025' }, { key: 'before', label: 'Nine months 2025' }, { key: 'now', label: 'Nine months 2026' },
        { key: 'ltm', label: 'Last twelve months', formula: '=fiscal+now-before' },
      ], [
        entry('revenue', 'Revenue', [r.year[0], r.before[0], r.now[0]]),
        entry('ebitda', 'EBITDA as reported', [r.year[1], r.before[1], r.now[1]]),
        entry('charge', 'Cost of closing a plant, once', [0, 0, r.charge]),
      ], [{ key: 'adjusted', label: 'Adjusted EBITDA', formula: '=ebitda+charge', style: 'total' }]),
      section('What twelve months say'),
      cell('margin_year', 'Adjusted EBITDA margin in 2025', '=at(adjusted,fiscal)/at(revenue,fiscal)', 'percent'),
      cell('margin', 'Adjusted EBITDA margin, last twelve months', '=at(adjusted,ltm)/at(revenue,ltm)', 'percent'),
      cell('ev', 'Enterprise value', r.ev),
      cell('stale', 'Value to adjusted EBITDA of 2025', '=ev/at(adjusted,fiscal)', 'multiple'),
      cell('fresh', 'Value to adjusted EBITDA, last twelve months', '=ev/at(adjusted,ltm)', 'multiple'),
      section('Three rivals, all brought to calendar 2026'),
      table('rivals', 'Rival', [
        { key: 'month', label: 'Year ends in month', style: 'switch' }, { key: 'value', label: 'Enterprise value' }, { key: 'fy26', label: 'EBITDA, fiscal 2026' }, { key: 'fy27', label: 'EBITDA, fiscal 2027E' },
        { key: 'share', label: 'Part of 2026 in fiscal 2026', formula: '=month/12', style: 'percent' },
        { key: 'calendar', label: 'EBITDA, calendar 2026', formula: '=share*fy26+(1-share)*fy27' },
        { key: 'raw', label: 'Multiple, fiscal 2026', formula: '=value/fy26', style: 'multiple' },
        { key: 'fair', label: 'Multiple, calendar 2026', formula: '=value/calendar', style: 'multiple' },
      ], r.rivals.map((x) => entry(x.key, x.name, [x.month, x.ev, x.first, x.second]))),
    ], { title: 'Bramble Pantry: the same twelve months for everybody', subtitle: '$ in millions. Fiscal 2026 is the year that ends in 2026.' })],
  });
}

export const models: ModelTask[] = [{
  id: 'val.last-twelve', kind: 'lab', title: 'Last twelve months and odd year ends', blurb: 'Put a year together from two reports, then line up companies whose years end in different months.',
  skills: ['val.ltm', 'val.comps'], level: 2, minutes: 12, from: 'dana',
  note: 'We are valuing Bramble Pantry in January, and its last full year on file is 2025. That is a year old, and it was a worse year. Its report for the first nine months of 2026 is out, so there is a better number to be had.\n\nThe second table is the same problem from the other side. The three rivals close their books in different months, and a multiple is only fair when everybody is measured over the same twelve months. One cost needs care: Bramble closed a plant in 2026, and it is sitting in the EBITDA they report.',
  make(rng) {
    const r = draw(rng), w = build(r), { n, $, x, pct } = reading(w), odd = r.rivals[1], stretch = n(odd.key, 'raw') - n(odd.key, 'fair');
    return lab(w, [
      {
        say: 'Build the last twelve months, which end in September 2026. Take the full year 2025, add the nine months that have happened since, and take off the same nine months of 2025, because the full year already has them in it.',
        fill: [['revenue', 'ltm'], ['ebitda', 'ltm'], ['charge', 'ltm']],
        hints: ['Draw it as a line of months. The year 2025 is twelve of them. You want to drop January to September 2025 and add January to September 2026.', 'Full year, plus this year’s nine months, less last year’s nine months. The same formula goes down all three rows.'],
        after: `${$('revenue', 'ltm')} of revenue, against ${$('revenue', 'fiscal')} in the last full year. That number is in neither report. You just made it.`,
      },
      {
        say: 'Take the plant out of it. Closing one was a cost, it lowered EBITDA, and it will not happen again next year. Do it for all four columns, and then the margins.',
        fill: [['adjusted', 'fiscal'], ['adjusted', 'before'], ['adjusted', 'now'], ['adjusted', 'ltm'], 'margin_year', 'margin'],
        hints: ['It was taken off when they reported EBITDA, so it goes back on.', 'A margin is adjusted EBITDA over revenue. Take both from the same column.'],
        after: `The margin is ${pct('margin', undefined, 1)}, up from ${pct('margin_year', undefined, 1)}. Without adding the plant back it would look as if the company were getting worse.`,
      },
      {
        say: 'See what the fresh number does to the multiple. The value is what the market says today, so it should be compared with the newest twelve months there are.',
        fill: ['stale', 'fresh'],
        hints: ['Enterprise value over adjusted EBITDA, once with 2025 and once with the last twelve months.'],
        after: `${x('stale')} on the old year and ${x('fresh')} on the new one. The company is the same, and so is the price. When EBITDA grows, an old year makes every company look expensive.`,
      },
      {
        say: `Now the rivals. ${odd.name} closes its books in ${MONTHS[odd.month - 1]}, so only ${odd.month} months of its fiscal 2026 fall into calendar 2026. The other ${12 - odd.month} are in fiscal 2027. How much of each year does each rival need?`,
        fill: ['share', 'calendar'],
        hints: ['The number of the month is the number of months of that calendar year that are in the fiscal year: June is 6 of 12.', 'Weigh the two years: the share you found times fiscal 2026, and what is left of 1 times fiscal 2027.'],
        after: `Larch closes in December, so nothing changes for it. ${odd.name} goes from ${$(odd.key, 'fy26')} to ${$(odd.key, 'calendar')}, because most of its calendar 2026 is in a year that has not been reported yet.`,
      },
      {
        say: 'Last, the multiple both ways. The first is what you get from copying numbers out of filings. The second compares the same twelve months.',
        fill: ['raw', 'fair'],
        hints: ['Enterprise value over fiscal 2026, and then over calendar 2026.'],
        after: `${odd.name} falls from ${x(odd.key, 'raw')} to ${x(odd.key, 'fair')}. ${stretch > 1 ? 'More than a full turn' : 'A good part of a turn'} came from its calendar and not from its business. Bramble’s own twelve months end in September, three months before these. Before its multiple goes next to them, everybody has to end in the same month.`,
      },
    ], `Bramble’s last twelve months show ${$('adjusted', 'ltm')} of adjusted EBITDA, so it is valued at ${x('fresh')} and not ${x('stale')}.`);
  },
  say: 'Last twelve months is the last full year, plus the year to date, less the same months of the year before. I use it because the market price is from today and the last annual report can be a year old. I take one-time costs out of it first. When peers have different year ends, I weigh two fiscal years so that everybody covers the same calendar year. A company that closes in June gets half of each.',
}];
