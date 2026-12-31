/** Equipment by the year it was bought, each lot wearing out over its own life: the staircase behind every depreciation line. */
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, row, section, sheet, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export const YEARS = [2027, 2028, 2029, 2030, 2031] as const;
export interface Equipment { old: number; oldYears: number; life: number; capex: readonly number[] }
/** The old equipment runs out before the forecast does, because that is the thing to see. */
export function draw(rng: Rng): Equipment {
  const life = rng.pick([4, 5, 8]), a = rng.step(16, 32, 2) * (life / 4), oldYears = rng.pick([2, 3, 4]);
  // Amounts that divide evenly by the life, so that each step of the staircase is a round number.
  const lot = (x: number): number => Math.max(life, Math.round(x / life) * life);
  return { old: Math.round((a * rng.step(0.8, 1.2, 0.1)) / oldYears) * oldYears, oldYears, life, capex: [lot(a), lot(a * 1.25), lot(a), lot(a * 0.75), lot(a)] };
}

export function build(e: Equipment): Written {
  return buildBook({
    years: { past: [2026], ahead: [...YEARS] },
    sheets: [sheet('Model', [
      section('What we know'),
      row('capex', 'Capital spending', e.capex),
      cell('life', 'New equipment lasts', e.life, { style: 'switch', unit: 'years' }),
      cell('old_left', 'Old equipment has left', e.oldYears, { style: 'switch', unit: 'years' }),
      section('Depreciation, by when it was bought'),
      row('old', 'Before 2027', '=IF(year<first(year)+old_left,at(net,2026)/old_left,0)', { only: 'ahead' }),
      ...YEARS.map((y) => row(`lot_${y}`, `In ${y}`, `=IF(AND(year>=at(year,${y}),year<at(year,${y})+life),at(capex,${y})/life,0)`, { only: 'ahead' })),
      row('dep', 'Depreciation', '=SUM(old:lot_2031)', { only: 'ahead', style: 'total' }),
      section('Equipment on the balance sheet'),
      row('open', 'As the year begins', '=prev(net)', { only: 'ahead' }),
      row('bought', 'Bought', '=capex', { only: 'ahead' }),
      row('worn', 'Depreciation', '=-dep', { only: 'ahead' }),
      row('net', 'As the year ends', '=SUM(open:worn)', { past: [e.old], style: 'total' }),
      section('Worth knowing'),
      row('ratio', 'Capital spending over depreciation', '=capex/dep', { only: 'ahead', style: 'multiple' }),
    ], { title: 'Gannet Cold Storage: depreciation' })],
  });
}

export const models: ModelTask[] = [{
  id: 'acct.waterfall', kind: 'lab', title: 'A depreciation schedule', blurb: 'Spread each year’s spending over its own life, and watch five steps add up to one line.',
  skills: ['acct.da', 'acct.link'], level: 2, minutes: 12, from: 'theo',
  note: 'Gannet runs cold warehouses, so it buys a lot of equipment. In a quick model, depreciation is a percentage of sales and nobody asks. In a real one it comes from a schedule like this: every year’s purchases get a row, and each row wears out by itself.\n\nEverything here is straight line. A full year of depreciation is taken in the year something is bought. The dollar signs are the hard part, so think before you fill right. I left you the first two rows of new equipment, and the rest copy the second.',
  make(rng) {
    const e = draw(rng), w = build(e), { n, $, x } = reading(w), last = 2027 + e.oldYears - 1;
    return lab(w, [
      {
        say: `The old equipment is worth ${$('net', 2026)} on the books and has ${e.oldYears} years left. Spread it evenly over those years, and show nothing after that. One formula should do for the whole row.`,
        fill: ['old'],
        hints: ['Ask whether the old equipment is still wearing out this year. If it is, take one year’s share. If not, zero.', `The heading of each column is a number, so it can be compared: is this year before 2027 plus the years left? Hold 2027, the years left and the balance still with $ signs, and let only this column’s year move.`],
        after: `${$('old', 2027)} a year until ${last}, then nothing. The warehouses are still standing after that. Only the books have finished with them.`,
      },
      {
        say: 'Now the equipment bought in 2027. It starts to wear out in the year it is bought and stops when its life is over. Again, one formula for the row.',
        fill: [`lot_${YEARS[0]}`],
        hints: ['Two things have to be true: the year is not before the purchase, and it is before the purchase year plus the life. AND takes both.', 'When both hold, take the cost over the life. The cost and the purchase year stay on the 2027 column in every cell, so they need a $ in front of the letter.'],
        after: `${$('capex', 2027)} spread over ${e.life} years is ${$('lot_2027', 2027)} a year.${e.life < 5 ? ` It has run out by ${2027 + e.life}.` : ''}`,
      },
      {
        say: 'Do the 2028 purchases the same way. There should be nothing in 2027, because nobody depreciates what they do not own yet.',
        fill: [`lot_${YEARS[1]}`],
        hints: ['It is the row above with one column to the right: the cost and the purchase year both come from 2028.'],
        after: 'Look at the shape. Each row starts one column later than the one above, and that is why people call this a waterfall.',
      },
      {
        say: 'Add up every row, and carry the equipment forward: what was there, plus what was bought, less what wore out. Write what wore out as a minus.',
        fill: ['dep', 'open', 'worn', ['net', 2027], ['net', 2028], ['net', 2029], ['net', 2030], ['net', 2031]],
        hints: ['Total depreciation is the sum of six rows, the old equipment included.', 'Each year opens with what the last one closed with. Bought is filled in. Write depreciation as a minus here, so that the end of the year is a plain sum.'],
        after: `In ${last + 1} the old equipment drops out and takes ${$('old', last)} with it${2027 + e.life === last + 1 ? `, the equipment of 2027 takes ${$('lot_2027', last)}` : ''}, and the purchases of that year add ${$(`lot_${last + 1}`, last + 1)}. So depreciation is ${$('dep', last + 1)} after ${$('dep', last)} the year before. A percentage of sales would have missed all of that.`,
      },
    ], `Depreciation is ${$('dep', 2031)} in 2031, against ${$('capex', 2031)} of capital spending, so the company spends ${x('ratio', 2031)} what wears out.`);
  },
  say: 'I build depreciation from a schedule when equipment matters. The assets the company already owns run off over the years they have left. Every new year of spending gets its own row and is spread over its life. The rows add up to the depreciation on the income statement, and spending less depreciation moves the balance sheet. If a company spends more than it depreciates for years, it is growing, or replacing old equipment at higher prices. If it spends less, I ask what it is putting off.',
}];
