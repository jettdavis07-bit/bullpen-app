/** One oil well, year by year: what it makes, what of that is yours, what it is worth today, and the oil price at which it only just pays. */
import { say } from '~/core/fmt';
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, row, section, sheet, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export const YEARS = [2027, 2028, 2029, 2030, 2031] as const;
const LATER = [2028, 2029, 2030, 2031] as const;
export interface Well { first: number; falls: readonly number[]; later: number; oil: number; discount: number; working: number; royalty: number; tax: number; running: number; cost: number; rate: number }

/** Worth today for the owner of the working interest, summed a year at a time for as long as anything is left. */
export function worth(w: Well, oil = w.oil): number {
  let rate = w.first, total = -w.cost * w.working;
  for (let t = 1; t <= 500; t++) {
    if (t > 1) rate *= 1 - (w.falls[t - 2] ?? w.later);
    const volume = (rate * 365) / 1000;
    total += ((volume * w.working * (1 - w.royalty) * (oil - w.discount) * (1 - w.tax) - volume * w.working * w.running) / 1000) / (1 + w.rate) ** t;
  }
  return total;
}
/** A well that earns its money back, though not by a mile, and that would not at half the price. */
export function draw(rng: Rng): Well {
  for (;;) {
    const near = (x: number): number => x + rng.pick([-0.02, -0.01, 0, 0.01, 0.02]);
    const w: Well = { first: rng.step(420, 640, 20), falls: [near(0.55), near(0.35), near(0.25), near(0.19)], later: rng.step(0.1, 0.14, 0.01), oil: rng.step(62, 78, 2), discount: rng.step(1.5, 3, 0.5), working: rng.pick([0.75, 0.8, 0.9]), royalty: rng.pick([0.2, 0.225, 0.25]), tax: rng.pick([0.065, 0.07, 0.075]), running: rng.step(8, 12, 0.5), cost: rng.step(7.5, 11, 0.5), rate: 0.1 };
    const now = worth(w), slope = worth(w, w.oil + 1) - now, even = w.oil - now / slope;
    if (now > 0.6 && even > 40 && even < w.oil - 6) return w;
  }
}

export function build(w: Well): Written {
  return buildBook({
    years: { past: [2026], ahead: [...YEARS] },
    sheets: [sheet('Model', [
      section('What we assume'),
      cell('start', 'Barrels a day in 2027, on average', w.first, 'whole'),
      row('fall', 'Fall from the year before', [null, ...w.falls], 'percent'),
      cell('later', 'Fall in every year after 2031', w.later, 'percent'),
      cell('oil', 'Oil price, a barrel', w.oil, 'price'),
      cell('less', 'What the local buyer takes off', w.discount, 'price'),
      cell('working', 'Your part of the costs', w.working, 'percent'),
      cell('royalty', 'Royalty to the owners of the minerals', w.royalty, 'percent'),
      cell('ptax', 'Production and property tax, part of sales', w.tax, 'percent'),
      cell('lift', 'Running the well, for each barrel', w.running, 'price'),
      cell('cost', 'Drilling and finishing the well', w.cost),
      cell('rate', 'Discount rate', w.rate, 'percent'),
      cell('today', 'Drilled at the end of', 2026, { style: 'switch', unit: '' }),
      section('What the well makes'),
      row('daily', 'Barrels a day', ['=start', ...LATER.map(() => '=prev(daily)*(1-fall)')], { only: 'ahead', style: 'whole' }),
      row('volume', 'Barrels in the year, thousands', '=daily*365/1000', { only: 'ahead', style: 'number', unit: '' }),
      section('What of it is yours'),
      cell('net', 'Your part of the sales', '=working*(1-royalty)', 'percent'),
      cell('got', 'What you are paid for a barrel', '=oil-less', 'price'),
      row('yours', 'Barrels you are paid for, thousands', '=volume*net', { only: 'ahead', style: 'number', unit: '' }),
      row('sales', 'Sales', '=yours*got/1000', { only: 'ahead' }),
      row('taxes', 'Production and property tax', '=sales*ptax', { only: 'ahead' }),
      row('running', 'Running the well', '=volume*working*lift/1000', { only: 'ahead' }),
      row('cash', 'Cash to you', '=sales-taxes-running', { past: ['=-cost*working'], style: 'total' }),
      row('back', 'Cash so far', '=prev(back)+cash', { past: ['=cash'] }),
      section('What it is worth today'),
      row('factor', 'Discount factor', '=1/(1+rate)^(year-today)', { past: '=1/(1+rate)^(year-today)', style: 'factor' }),
      row('pv', 'Present value', '=cash*factor', { past: '=cash*factor' }),
      cell('tail', 'Years after 2031, counted in years like 2031', '=(1-later)/(rate+later)', { style: 'number', unit: '' }),
      cell('after', 'Present value of the years after 2031', '=last(pv)*tail'),
      cell('npv', 'What the well is worth to you today, less what it cost', '=SUM(all(pv))+after', 'total'),
      section('How low can oil go?'),
      cell('dollar', 'What $1 more on every barrel is worth', '=(SUMPRODUCT(ahead(yours),ahead(factor))+last(yours)*last(factor)*tail)*(1-ptax)/1000', { style: 'number', num: '#,##0.000_)' }),
      cell('even', 'Oil price at which the well only just pays', '=oil-npv/dollar', 'total price'),
    ], { title: 'Pale Heron 4H: one well, year by year' })],
  });
}

const all = (...keys: string[]) => keys.flatMap((k) => YEARS.map((y) => [k, y] as const));
export const models: ModelTask[] = [{
  id: 'energy.one-well', kind: 'lab', title: 'One oil well', blurb: 'From barrels a day to what a well is worth, and the oil price at which it only just pays.',
  skills: ['energy.decline', 'energy.basics'], level: 1, minutes: 18, from: 'dana',
  note: 'Every oil company is a pile of wells like this one, so start here. Pale Heron 4H was drilled at the end of 2026. It gives a lot in its first year and then fades, fast at first and slower later.\n\nYou own part of it. You pay your part of every bill, and you get a smaller part of the sales, because the family that owns the minerals takes its royalty before anyone else is paid. Find out what each year leaves you, what all of them are worth today, and how far oil could fall before drilling this well was a mistake.',
  make(rng) {
    const w = build(draw(rng)), { n, $, pct } = reading(w), firstTwo = say((n('volume', 2027) + n('volume', 2028)) / YEARS.reduce((s, y) => s + n('volume', y), 0), 'pct', 0), when = YEARS.find((y) => n('back', y) >= 0);
    return lab(w, [
      {
        say: 'Barrels first. Take each year’s average from the year before and its fall, and turn barrels a day into thousands of barrels for the year.',
        fill: all('daily', 'volume'),
        hints: ['2027 is given above. Every later year is the year before, times one less the fall in that year’s column.', 'A year has 365 days. Divide by 1,000 so that the line reads in thousands.'],
        after: `The well makes ${say(n('daily', 2027), 'num', 0)} barrels a day in its first year and ${say(n('daily', 2031), 'num', 0)} in its fifth. The first two years bring ${firstTwo} of what comes out in five.`,
      },
      {
        say: 'Now your part of the sales. The royalty comes off the top, and what is left is split in the same way as the costs. Then work out what a barrel brings, and your sales.',
        fill: ['net', 'got', ...all('yours', 'sales')],
        hints: ['Your part of the sales is your part of the costs times one less the royalty.', 'Thousands of barrels times dollars gives thousands of dollars. The page is in millions, so divide by 1,000.'],
        after: `You pay ${pct('working', undefined, 0)} of the bills and get ${pct('net')} of the sales. People in Houston call the first your working interest and the second your net revenue interest.`,
      },
      {
        say: 'Take off what each barrel costs you, and put in what the well cost to drill. Write the tax and the running costs as plus numbers, because the line for cash takes them off. Mind who pays what: the tax is on your own sales, and the running costs are on every barrel that comes up, at your part of the bills.',
        fill: [...all('taxes', 'running', 'cash'), ['cash', 2026]],
        hints: ['The running cost goes with the barrels the well makes. The royalty owners pay none of it.', 'In 2026 there is only the well itself: your part of its cost, as a minus.'],
        after: `2027 leaves ${$('cash', 2027)}, and 2031 leaves ${$('cash', 2031)}. The well cost you ${say(-n('cash', 2026), 'usdm')}.`,
      },
      {
        say: 'Add the cash up from the first day, so you can see when the money is back.',
        fill: [['back', 2026], ...all('back')],
        hints: ['It starts at what the well cost. After that, take the sum so far and add this year’s cash.'],
        after: when ? `The line turns positive in ${when}, so the money is back after about ${Math.round((when - 2027 - n('back', when - 1) / n('cash', when)) * 12)} months. Most of the oil comes early, which is why people ask about this first.` : `After five years ${say(-n('back', 2031), 'usdm')} is still missing. A well that takes this long only pays if it keeps going for a long time.`,
      },
      {
        say: 'What is it all worth today? Discount every year. The years after 2031 fall by the same share each year, so together they are worth a fixed number of years like 2031.',
        fill: [['factor', 2026], ...all('factor'), ['pv', 2026], ...all('pv'), 'tail', 'after', 'npv'],
        hints: ['The factor is one over one plus the rate, to the power of the years since 2026. In 2026 that power is zero.', 'Cash that shrinks forever works like cash that grows forever, with a minus: (1 - fall) / (rate + fall).', 'Multiply that by the present value of 2031, because 2031 is already in today’s money. Then add everything up, with the cost of the well.'],
        after: `What the well gives after 2031 is worth as much as ${say(n('tail'), 'num')} years like 2031, which is ${$('after')} today. All together it is worth ${$('npv')} more than it cost. In real life it stops one day, when a year no longer pays for the power and the person who looks after it, so this number is a little high.`,
      },
      {
        say: 'One dollar on the oil price changes your cash by the same amount for each of your barrels. Value those barrels as you valued the cash, and you know how far oil can fall.',
        fill: ['dollar', 'even'],
        hints: ['SUMPRODUCT of your barrels and the factors gives the first five years. Add the years after 2031 with the same multiple as before, take off the production tax, and divide by 1,000.', 'If $1 is worth this much, find how many dollars it takes to use up the whole value of the well.'],
        after: `Every dollar on the oil price is worth about ${say(Math.round(n('dollar') * 1000) * 1000, 'usd', 0)} to you. The well pays down to ${say(n('even'), 'usd', 2)} a barrel, and oil is at ${say(n('oil'), 'usd', 2)}. That number is called the breakeven, and it is how companies rank their land.`,
      },
    ], `Your part of the well is worth ${$('npv')} today on top of what it cost, at ${say(n('oil'), 'usd', 0)} oil and a 10% rate. It breaks even at ${say(n('even'), 'usd', 2)} a barrel.`);
  },
  say: 'I start with production: a first-year rate and a decline that is steep early and flattens out. I multiply by my net revenue interest, which is my working interest after the royalty, and by the price I really get after the local discount. From that I take production taxes and operating costs, and I pay those costs on my full working interest. Discounting the cash at 10 percent and taking off the drilling cost gives the value of the well, and the oil price that brings it to zero is the breakeven.',
}];
