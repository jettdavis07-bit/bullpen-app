/** A producer's net asset value: the wells that flow, the wells still to drill, head office, the debt, and what the share price says about it. */
import { say } from '~/core/fmt';
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, entry, row, section, sheet, table, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export const YEARS = [2027, 2028, 2029, 2030, 2031] as const;
const LATER = [2028, 2029, 2030, 2031] as const;
export interface Land { wells: number; pace: number; each: number; counts: number }
export interface Producer {
  /** Shares of the barrels, and what a barrel or an mcf sells for. */
  mix: { oil: number; gas: number; ngl: number }; prices: { oil: number; gas: number; ngl: number };
  tax: number; costs: number; daily: number; falls: readonly number[]; later: number; rate: number;
  north: Land; south: Land; office: number; officeYears: number; plug: number; debt: number; cash: number; shares: number; price: number;
}

const annuity = (rate: number, years: number): number => (1 - (1 + rate) ** -years) / rate;
/** The same value without a spreadsheet: every year by itself, for as long as anything flows. */
export function byHand(p: Producer): { flowing: number; undrilled: number; office: number; equity: number; perShare: number } {
  const margin = (p.mix.oil * p.prices.oil + p.mix.gas * 6 * p.prices.gas + p.mix.ngl * p.prices.ngl) * (1 - p.tax) - p.costs;
  let daily = p.daily, flowing = 0;
  for (let t = 1; t <= 500; t++) { if (t > 1) daily *= 1 - (p.falls[t - 2] ?? p.later); flowing += ((daily * 365) / 1e6) * margin / (1 + p.rate) ** t; }
  const land = (l: Land): number => l.pace * l.each * annuity(p.rate, l.wells / l.pace) * l.counts, undrilled = land(p.north) + land(p.south), office = p.office * annuity(p.rate, p.officeYears);
  const equity = flowing + undrilled - office - p.plug - p.debt + p.cash;
  return { flowing, undrilled, office, equity, perShare: equity / p.shares };
}
/** A company that owes something, with a share price that pays for a part of the land. */
export function draw(rng: Rng): Producer {
  const near = (x: number): number => x + rng.pick([-0.02, -0.01, 0, 0.01, 0.02]), oil = rng.step(0.5, 0.64, 0.02), gas = rng.step(0.16, 0.24, 0.02), pace = rng.pick([20, 24, 30]), slow = rng.pick([8, 10, 12]);
  const p: Producer = {
    mix: { oil, gas, ngl: Math.round((1 - oil - gas) * 100) / 100 }, prices: { oil: rng.step(62, 74, 2), gas: rng.step(2.2, 3.4, 0.2), ngl: rng.step(19, 25, 1) },
    tax: rng.pick([0.065, 0.07, 0.075]), costs: rng.step(10.5, 13.5, 0.5), daily: rng.step(26_000, 42_000, 1000), falls: [near(0.25), near(0.19), near(0.16), near(0.13)], later: rng.step(0.09, 0.12, 0.01), rate: 0.1,
    north: { wells: pace * rng.int(8, 11), pace, each: rng.step(4, 6, 0.5), counts: rng.pick([0.8, 0.85, 0.9]) }, south: { wells: slow * rng.int(12, 16), pace: slow, each: rng.step(1.5, 3, 0.5), counts: rng.pick([0.5, 0.6, 0.65]) },
    office: rng.step(22, 34, 2), officeYears: 10, plug: rng.step(20, 45, 5), debt: 0, cash: rng.step(10, 40, 5), shares: 1, price: 1,
  };
  const before = byHand(p), debt = Math.round((before.equity * rng.float(0.25, 0.38, 2)) / 10) * 10, after = byHand({ ...p, debt }), shares = Math.round(after.equity / rng.float(28, 60, 0));
  return { ...p, debt, shares, price: Math.round((after.equity - after.undrilled * rng.float(0.15, 0.55, 2)) / shares) };
}

const land = (key: string, name: string, l: Land) => entry(key, name, { wells: l.wells, pace: l.pace, each_well: l.each, counts: l.counts });
export function build(p: Producer): Written {
  return buildBook({
    years: { ahead: [...YEARS] },
    sheets: [sheet('Model', [
      section('What a barrel brings'),
      table('mix', 'A barrel of oil equivalent', [{ key: 'part', label: 'Part of the barrels', style: 'percent' }, { key: 'sells', label: 'Sells for', style: 'price' }, { key: 'units', label: 'Units in a barrel', style: 'whole' }, { key: 'brings', label: 'Brings', formula: '=part*sells*units', style: 'price' }], [
        entry('oil', 'Oil, a barrel', { part: p.mix.oil, sells: p.prices.oil, units: 1 }),
        entry('gas', 'Gas, an mcf', { part: p.mix.gas, sells: p.prices.gas, units: 6 }),
        entry('ngl', 'Natural gas liquids, a barrel', { part: p.mix.ngl, sells: p.prices.ngl, units: 1 }),
      ], [{ key: 'per_boe', label: 'All together', formula: '=SUM(column)', columns: ['brings'], style: 'total price' }]),
      cell('ptax', 'Production and property tax, part of sales', p.tax, 'percent'),
      cell('costs', 'Running the wells and moving the oil, a barrel', p.costs, 'price'),
      cell('margin', 'Cash from each barrel', '=at(per_boe,brings)*(1-ptax)-costs', 'total price'),
      section('The wells that flow today'),
      cell('start', 'Barrels of oil equivalent a day in 2027', p.daily, 'whole'),
      row('fall', 'Fall from the year before', [null, ...p.falls], 'percent'),
      cell('later', 'Fall in every year after 2031', p.later, 'percent'),
      cell('rate', 'Discount rate', p.rate, 'percent'),
      cell('today', 'Valued at the end of', 2026, { style: 'switch', unit: '' }),
      row('daily', 'Barrels a day', ['=start', ...LATER.map(() => '=prev(daily)*(1-fall)')], 'whole'),
      row('volume', 'Barrels in the year, millions', '=daily*365/1000000', { style: 'number', unit: '', num: '#,##0.00_)' }),
      row('cash', 'Cash from the wells', '=volume*margin'),
      row('factor', 'Discount factor', '=1/(1+rate)^(year-today)', 'factor'),
      row('pv', 'Present value', '=cash*factor'),
      cell('tail', 'Years after 2031, counted in years like 2031', '=(1-later)/(rate+later)', { style: 'number', unit: '' }),
      cell('flowing', 'Worth of the wells that flow', '=SUM(ahead(pv))+last(pv)*tail', 'total'),
      section('The wells still to drill'),
      table('land', 'Land', [{ key: 'wells', label: 'Wells left', style: 'whole' }, { key: 'pace', label: 'Drilled a year', style: 'whole' }, { key: 'each_well', label: 'Worth of one, when drilled' }, { key: 'counts', label: 'Part that counts', style: 'percent' }, { key: 'yrs', label: 'Years to drill', formula: '=wells/pace', style: 'number' }, { key: 'one', label: 'One a year, today', formula: '=(1-(1+rate)^-yrs)/rate', style: 'number' }, { key: 'value', label: 'Worth today', formula: '=pace*each_well*one*counts' }], [
        land('north', 'North', p.north),
        land('south', 'South', p.south),
      ], [{ key: 'undrilled', label: 'Wells still to drill', formula: '=SUM(column)', columns: ['value'], style: 'total' }]),
      section('From the wells to a share'),
      cell('office', 'Head office, a year', p.office),
      cell('office_years', 'Years it is counted for', p.officeYears, { style: 'whole', unit: '' }),
      cell('plug', 'Sealing the old wells one day, in today’s money', p.plug),
      cell('debt', 'Debt', p.debt),
      cell('till', 'Cash', p.cash),
      cell('shares', 'Diluted shares', p.shares, 'shares'),
      cell('traded', 'Share price', p.price, 'price'),
      cell('office_pv', 'Head office, all years together today', '=office*(1-(1+rate)^-office_years)/rate'),
      cell('nav', 'Net asset value', '=flowing+at(undrilled,value)-office_pv-plug-debt+till', 'total'),
      cell('per_share', 'Net asset value per share', '=nav/shares', 'total price'),
      section('What the share price says'),
      cell('p_nav', 'Share price to net asset value', '=traded/per_share', { style: 'multiple', num: '0.00"x"_)' }),
      cell('no_drilling', 'Per share if nothing more is ever drilled', '=(nav-at(undrilled,value))/shares', 'price'),
      cell('paid_for', 'What the market pays for the wells still to drill', '=traded*shares-(nav-at(undrilled,value))'),
      cell('paid_part', 'As a part of what they are worth here', '=paid_for/at(undrilled,value)', 'percent'),
    ], { title: 'Crooked Fence Petroleum: net asset value', subtitle: '$ in millions, except per barrel and per share' })],
  });
}

const all = (...keys: string[]) => keys.flatMap((k) => YEARS.map((y) => [k, y] as const)), rows = (column: string, ...keys: string[]) => keys.map((k) => [k, column] as const);
export const models: ModelTask[] = [{
  id: 'energy.nav', kind: 'lab', title: 'What an oil company is worth', blurb: 'Value the wells that flow and the wells still to drill, take off head office and the debt, and compare it with the share price.',
  skills: ['energy.nav', 'energy.reserves'], level: 2, minutes: 20, from: 'renata',
  note: 'An oil company sells what it owns, a barrel at a time, and then it is gone. A multiple of one good year says little about that, so people here value the barrels: a net asset value, NAV for short.\n\nCrooked Fence has wells that flow and land with room for more. The wells that flow only fade. The land is worth something because of wells that nobody has drilled yet, so count only a part of it. Then take off everything that has to be paid first. Income tax is left out. The client is meeting them on Thursday and wants to know if the shares are cheap.',
  make(rng) {
    const w = build(draw(rng)), { n, $, x } = reading(w), usd = (v: number, d = 2): string => say(v, 'usd', d), whole = (v: number): string => say(v, 'pct', 0), part = n('paid_part');
    return lab(w, [
      {
        say: 'A company sells oil, gas and liquids, and wants one number for all three. Work out what a barrel of oil equivalent brings, and what is left of it after tax and the cost of running the wells.',
        fill: [...rows('brings', 'oil', 'gas', 'ngl', 'per_boe'), 'margin'],
        hints: ['Six mcf of gas count as one barrel, so each part is its share times its price times its units.', 'The tax is a part of what the barrel brings. The running cost is in dollars.'],
        after: `Gas is ${whole(n('gas', 'part'))} of the barrels and ${whole(n('gas', 'brings') / n('per_boe', 'brings'))} of the money. Always ask how much of a company’s barrels is oil.`,
      },
      {
        say: 'Now the wells that flow. Build the barrels a day, the barrels in each year in millions, and the cash they leave.',
        fill: all('daily', 'volume', 'cash'),
        hints: ['Each year is the year before, times one less its fall.', 'There are 365 days in a year. Divide by 1,000,000, so that the line reads in millions. The margin is the same in every year here.'],
        after: `Without a single new well, output goes from ${say(n('daily', 2027), 'num', 0)} barrels a day to ${say(n('daily', 2031), 'num', 0)} in four years. That is what a company in this business has to run against.`,
      },
      {
        say: 'Bring that cash to today. The years after 2031 shrink at a steady rate, so one number covers all of them.',
        fill: [...all('factor', 'pv'), 'tail', 'flowing'],
        hints: ['Cash that shrinks forever: (1 - fall) / (rate + fall), counted in years like 2031.', 'The present value of 2031 times that number gives the later years. Add the five years to it.'],
        after: `The wells that flow are worth ${$('flowing')} today. ${whole((n('pv', 2031) * n('tail')) / n('flowing'))} of that comes after 2031.`,
      },
      {
        say: 'The land next. The company can only drill so many wells a year, so the last one is years away. Value a steady row of wells like an annuity, and count only the part you believe in.',
        fill: [...rows('yrs', 'north', 'south'), ...rows('one', 'north', 'south'), ...rows('value', 'north', 'south', 'undrilled')],
        hints: ['Years to drill is the wells left over the wells drilled in a year.', 'One dollar a year for that many years is worth (1 - (1 + rate)^-years) / rate today.', 'Multiply: wells a year, the worth of each, the annuity, and the part that counts.'],
        after: `The South has ${say(n('south', 'wells'), 'num', 0)} wells left, and the last of them is ${say(n('south', 'yrs'), 'num', 0)} years away. That is why all of them together are worth only ${$('south', 'value')} today.`,
      },
      {
        say: 'Take off what has to be paid first: head office for ten years, sealing the old wells, and the debt. Then divide by the shares.',
        fill: ['office_pv', 'nav', 'per_share'],
        hints: ['Head office is an annuity too, with the same formula.', 'Add the two kinds of wells. Head office, sealing and debt come off, and cash goes on.'],
        after: `The company is worth ${$('nav')} to its shareholders, or ${usd(n('per_share'))} a share. Forget head office and you would be ${usd(n('office_pv') / n('shares'))} too high.`,
      },
      {
        say: 'Now read the market. What does the share price pay for the wells that are not drilled yet?',
        fill: ['p_nav', 'no_drilling', 'paid_for', 'paid_part'],
        hints: ['Take the undrilled wells out of the net asset value to see what a share is worth if drilling stops.', 'The market value of the shares, less what is there without drilling, is what buyers pay for the rest.'],
        after: `The shares trade at ${x('p_nav', undefined, 2)} NAV. With drilling stopped a share would be worth ${usd(n('no_drilling'))}, so at ${usd(n('traded'), 0)} the market pays for ${whole(part)} of the land. Either the land is cheap, or buyers believe in less of it or in a lower oil price, or they count the income tax that this page leaves out.`,
      },
    ], `Net asset value is ${$('nav')}, or ${usd(n('per_share'))} a share. The shares trade at ${x('p_nav', undefined, 2)} of that.`);
  },
  say: 'I value a producer in parts. The producing wells come first: production fades along its decline, I multiply by the cash margin per barrel, and I discount at 10 percent. Then the undrilled locations: wells per year times the value of each well, over the years it takes to drill them, with a haircut for risk. I take off the present value of overhead, plugging costs and net debt, and divide by diluted shares. Comparing that with the share price tells me how much undrilled land the market is paying for.',
}];
