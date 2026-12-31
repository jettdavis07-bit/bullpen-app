/**
 * The net asset value of an oil company the way a bank builds it: an input sheet with prices by year, wells that flow and land with new wells, and a model
 * sheet that values each part. One test leaves nothing but the answers, and the broken one has mistakes put in.
 */
import type { Rng } from '~/core/rng';
import { buildBook, cell, entry, row, section, sheet, table, type Written } from '~/sheet/engine';

export const YEARS = [2027, 2028, 2029, 2030, 2031] as const;
const LATER = [2028, 2029, 2030, 2031] as const;
export const AREAS = ['north', 'south'] as const;
export type AreaId = (typeof AREAS)[number];
/** `sells` is what one well sells for the company in its first five years, in thousands of barrels of oil equivalent. */
export interface Area { sells: readonly number[]; fade: number; cost: number; left: number; pace: number; counts: number }
export interface Company {
  oil: readonly number[]; gas: readonly number[]; oilLess: number; gasLess: number; nglPrice: number; mix: { oil: number; gas: number; ngl: number }; tax: number; costs: number;
  daily: number; falls: readonly number[]; later: number; rate: number; north: Area; south: Area; office: number; officeYears: number; plug: number; hedges: number; debt: number; cash: number; shares: number; price: number;
}
export interface Value { margins: number[]; flowing: number; one: Record<AreaId, number>; all: Record<AreaId, number>; undrilled: number; office: number; nav: number; perShare: number }

/** The same value without a spreadsheet. Everything that goes on is added up year by year for five hundred years. */
export function byHand(c: Company): Value {
  const back = (t: number): number => (1 + c.rate) ** -t;
  const margins = c.oil.map((oil, i) => (c.mix.oil * (oil - c.oilLess) + c.mix.gas * 6 * (c.gas[i] - c.gasLess) + c.mix.ngl * oil * c.nglPrice) * (1 - c.tax) - c.costs);
  let daily = c.daily, flowing = 0;
  for (let t = 1; t <= 500; t++) { if (t > 1) daily *= 1 - (c.falls[t - 2] ?? c.later); flowing += ((daily * 365) / 1e6) * margins[Math.min(t, 5) - 1] * back(t); }
  const well = (a: Area): number => { let sells = 0, sum = 0; for (let t = 1; t <= 500; t++) { sells = a.sells[t - 1] ?? sells * (1 - a.fade); sum += (sells / 1000) * margins[4] * back(t); } return sum - a.cost; };
  const land = (a: Area): number => { let sum = 0, left = a.left; for (let t = 1; left > 0; t++, left -= a.pace) sum += Math.min(a.pace, left) * well(a) * a.counts * back(t); return sum; };
  let office = 0;
  for (let t = 1; t <= c.officeYears; t++) office += c.office * back(t);
  const all = { north: land(c.north), south: land(c.south) }, undrilled = all.north + all.south, nav = flowing + undrilled + c.hedges - office - c.plug - c.debt + c.cash;
  return { margins, flowing, one: { north: well(c.north), south: well(c.south) }, all, undrilled, office, nav, perShare: nav / c.shares };
}

/** The North is better land than the South, both are worth drilling, and the shares trade below what the page comes to. */
export function draw(rng: Rng): Company {
  for (;;) {
    const near = (x: number): number => Math.round((x + rng.pick([-0.02, -0.01, 0, 0.01, 0.02])) * 100) / 100, way = rng.pick([-1, -1, 1]), oil0 = rng.step(64, 74, 1), gas0 = rng.step(2.6, 3.4, 0.1);
    const oil = [0, 1, 2, 3, 3].map((i) => oil0 + way * i), gas = [0, 1, 2, 3, 3].map((i) => Math.round((gas0 + 0.1 * i) * 10) / 10), oilPart = rng.step(0.5, 0.62, 0.02), gasPart = rng.step(0.18, 0.24, 0.02);
    const area = (first: number, cost: number, pace: number, years: number, counts: number): Area => ({ sells: [1, near(0.48), near(0.33), near(0.25), near(0.2)].map((x) => Math.round(first * x)), fade: rng.step(0.1, 0.13, 0.01), cost, left: pace * years, pace, counts });
    const c: Company = {
      oil, gas, oilLess: rng.step(1, 2.5, 0.5), gasLess: rng.step(0.3, 0.7, 0.1), nglPrice: rng.step(0.3, 0.34, 0.01), mix: { oil: oilPart, gas: gasPart, ngl: Math.round((1 - oilPart - gasPart) * 100) / 100 }, tax: rng.pick([0.065, 0.07, 0.075]), costs: rng.step(10.5, 13.5, 0.5),
      daily: rng.step(24_000, 44_000, 1000), falls: [near(0.25), near(0.19), near(0.16), near(0.13)], later: rng.step(0.09, 0.12, 0.01), rate: 0.1,
      north: area(rng.step(200, 260, 10), rng.step(9.5, 11.5, 0.5), rng.pick([20, 24, 30]), rng.int(7, 10), rng.pick([0.8, 0.85, 0.9])), south: area(rng.step(150, 190, 10), rng.step(7.5, 9, 0.5), rng.pick([8, 10, 12]), rng.int(11, 15), rng.pick([0.5, 0.6, 0.65])),
      office: rng.step(22, 34, 2), officeYears: 10, plug: rng.step(20, 45, 5), hedges: rng.pick([-30, -20, 15, 25]), debt: 0, cash: rng.step(10, 40, 5), shares: 1, price: 1,
    };
    const before = byHand(c), debt = Math.round((before.nav * rng.float(0.22, 0.35, 2)) / 10) * 10, after = byHand({ ...c, debt }), shares = Math.round(after.nav / rng.float(28, 60, 0));
    if (after.one.north > 3 && after.one.north < 10 && after.one.south > 0.8 && after.one.south < after.one.north - 1) return { ...c, debt, shares, price: Math.round((after.nav - after.undrilled * rng.float(0.15, 0.55, 2)) / shares) };
  }
}

const price = { style: 'price' } as const, words = { style: 'whole', unit: '' } as const;
/** `answers` puts ten of them on top of the Model sheet, for the test that starts from an empty page. */
export function build(c: Company, name: string, answers = false): Written {
  const both = (key: string, label: string, of: (a: Area) => number, style?: 'percent' | 'whole') => entry(key, label, { north: of(c.north), south: of(c.south) }, style), each = (f: (a: AreaId) => string) => ({ north: f('north'), south: f('south') });
  const columns = [{ key: 'north', label: 'North' }, { key: 'south', label: 'South' }];
  return buildBook({
    years: { ahead: [...YEARS] },
    sheets: [
      sheet('Inputs', [
        section('Prices'),
        row('oil', 'Oil, a barrel', c.oil, price),
        row('gas', 'Gas, an mcf', c.gas, price),
        cell('oil_less', 'The company gets less for its oil', c.oilLess, price),
        cell('gas_less', 'The company gets less for its gas', c.gasLess, price),
        cell('ngl_price', 'Natural gas liquids, part of the oil price in the first line', c.nglPrice, 'percent'),
        cell('mcf', 'Mcf of gas in a barrel of oil equivalent', 6, words),
        section('What the company sells'),
        cell('oil_part', 'Oil, part of the barrels', c.mix.oil, 'percent'),
        cell('gas_part', 'Gas', c.mix.gas, 'percent'),
        cell('ngl_part', 'Natural gas liquids', c.mix.ngl, 'percent'),
        cell('ptax', 'Production and property tax, part of sales', c.tax, 'percent'),
        cell('costs', 'Running the wells and moving the oil, a barrel', c.costs, price),
        section('Wells that flow today'),
        cell('start', 'Barrels of oil equivalent a day in 2027', c.daily, 'whole'),
        row('fall', 'Fall from the year before', [null, ...c.falls], 'percent'),
        cell('later', 'Fall in every year after 2031', c.later, 'percent'),
        section('New wells'),
        table('areas', 'One well sells, in thousands of barrels', columns, [
          ...c.north.sells.map((_, i) => both(`y${i + 1}`, `Year ${i + 1}`, (a) => a.sells[i], 'whole')),
          both('fade', 'Fall in every year after that', (a) => a.fade, 'percent'),
          both('well_cost', 'Cost of a well', (a) => a.cost),
          both('left', 'Wells left to drill', (a) => a.left, 'whole'),
          both('pace', 'Wells drilled a year, from 2027 on', (a) => a.pace, 'whole'),
          both('counts', 'Part of the value that counts', (a) => a.counts, 'percent'),
        ]),
        section('The rest'),
        cell('rate', 'Discount rate', c.rate, 'percent'),
        cell('today', 'Valued at the end of', 2026, { style: 'switch', unit: '' }),
        cell('office', 'Head office, a year', c.office),
        cell('office_years', 'Years it is counted for', c.officeYears, words),
        cell('plug', 'Sealing the old wells, in today’s money', c.plug),
        cell('hedges', 'What the hedges are worth today', c.hedges),
        cell('debt', 'Debt', c.debt),
        cell('till', 'Cash', c.cash),
        cell('shares', 'Diluted shares', c.shares, 'shares'),
        cell('traded', 'Share price', c.price, price),
      ], { title: `${name}: inputs`, subtitle: '$ in millions, except per barrel, per mcf and per share' }),
      sheet('Model', [
        ...(answers ? [
          section('Answers'),
          cell('a_first', 'Cash from a barrel in 2027', '=at(margin,2027)', price),
          cell('a_last', 'Cash from a barrel in 2031', '=at(margin,2031)', price),
          cell('a_flowing', 'Wells that flow, worth today', '=flowing'),
          cell('a_north', 'One new well in the North, after its cost, on the day it is drilled', '=at(one,north)'),
          cell('a_south', 'One new well in the South, after its cost, on the day it is drilled', '=at(one,south)'),
          cell('a_new', 'All new wells, worth today, counted in part', '=undrilled'),
          cell('a_office', 'Head office, all years together today', '=office_pv'),
          cell('a_nav', 'Net asset value', '=nav'),
          cell('a_share', 'Net asset value per share', '=per_share', price),
          cell('a_ratio', 'Share price to net asset value', '=p_nav', { style: 'multiple', num: '0.00"x"_)' }),
        ] : []),
        section('A barrel of oil equivalent'),
        row('r_oil', 'Oil', '=(oil-oil_less)*oil_part', price),
        row('r_gas', 'Gas', '=(gas-gas_less)*mcf*gas_part', price),
        row('r_ngl', 'Natural gas liquids', '=oil*ngl_price*ngl_part', price),
        row('r_all', 'What it brings', '=r_oil+r_gas+r_ngl', 'total price'),
        row('r_tax', 'Production and property tax', '=-r_all*ptax', price),
        row('r_costs', 'Running the wells', '=-costs', price),
        row('margin', 'Cash from a barrel', '=r_all+r_tax+r_costs', 'total price'),
        section('Wells that flow today'),
        row('daily', 'Barrels a day', ['=start', ...LATER.map(() => '=prev(daily)*(1-fall)')], 'whole'),
        row('volume', 'Barrels in the year, millions', '=daily*365/1000000', { style: 'number', unit: '', num: '#,##0.00_)' }),
        row('cash', 'Cash from the wells', '=volume*margin'),
        row('t', 'Years from today', '=year-today', 'switch'),
        row('factor', 'Discount factor', '=1/(1+rate)^t', 'factor'),
        row('pv', 'Present value', '=cash*factor'),
        cell('tail', 'Years after 2031, counted in years like 2031', '=(1-later)/(rate+later)', { style: 'number', unit: '' }),
        cell('flowing', 'Worth today', '=SUM(ahead(pv))+last(pv)*tail', 'total'),
        section('New wells'),
        table('new', 'What they are worth', columns, [
          entry('barrels', 'Barrels of one well, discounted, thousands', each((a) => `=NPV(rate,at(y1,${a}):at(y5,${a}))+at(y5,${a})*(1-at(fade,${a}))/(rate+at(fade,${a}))*last(factor)`)),
          entry('brings', 'Cash from them, at 2031 prices', each((a) => `=at(barrels,${a})*last(margin)/1000`)),
          entry('one', 'One well, after its cost', each((a) => `=at(brings,${a})-at(well_cost,${a})`), 'total'),
          entry('yrs', 'Years to drill them all', each((a) => `=at(left,${a})/at(pace,${a})`), 'number'),
          entry('line', 'One well a year for that long, today', each((a) => `=(1-(1+rate)^-at(yrs,${a}))/rate`), 'number'),
          entry('land', 'All of them, counted in part', each((a) => `=at(pace,${a})*at(line,${a})*at(one,${a})*at(counts,${a})`), 'total'),
        ]),
        cell('undrilled', 'Both areas', '=SUM(at(land,north):at(land,south))', 'total'),
        section('From the wells to a share'),
        cell('office_pv', 'Head office, all years together today', '=office*(1-(1+rate)^-office_years)/rate'),
        cell('firm', 'Worth to lenders and owners', '=flowing+undrilled+hedges-office_pv-plug', 'total'),
        cell('nav', 'Net asset value', '=firm-debt+till', 'total'),
        cell('per_share', 'Per share', '=nav/shares', 'total price'),
        cell('p_nav', 'Share price to net asset value', '=traded/per_share', { style: 'multiple', num: '0.00"x"_)' }),
        cell('stopped', 'Per share if nothing more is ever drilled', '=(nav-undrilled)/shares', price),
      ], { title: `${name}: net asset value`, subtitle: '$ in millions, except per barrel and per share' }),
    ],
  });
}
