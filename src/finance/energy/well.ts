/**
 * One well, month by month: what comes out, what it sells for, who is paid first, what it costs to run, and whether drilling it was worth it.
 * Prices and costs are dollars for a barrel or an mcf. Money is in millions. The first cash flow is the day the well is paid for, and each month counts at its end.
 * Royalty owners pay none of the costs here. In real leases they often bear part of moving and treating the gas.
 */
import type { Block, ChartSpec } from '~/core/exercise';
import { list } from '~/core/fmt';
import { bisect, sum } from '~/core/num';
import { $, pct } from '../events/words';
import { effectiveRate, irrReport, need, nominalRate, npv, num, plus, ps, work, type Working } from '../tvm';
import { curveFrom, monthly, type Curve } from './decline';
import { at, boe, months as spell, notBelow, positive, share, usd, whole, years as span } from './units';

// ------------------------------------------------------------------------------------------------ inputs

/** A price for every month: one number, a list by month whose last value carries on, or a function of the month. Month 1 is the first one from today. */
export type Deck = number | readonly number[] | ((month: number) => number);
export const priceIn = (deck: Deck, month: number): number => (typeof deck === 'number' ? deck : typeof deck === 'function' ? deck(month) : at(deck, month - 1));
/** A deck from yearly averages, the way people quote the futures strip. The last year carries on. */
export const strip = (byYear: readonly number[]): Deck => { need(byYear.length > 0, 'A strip needs at least one year.'); return (month) => at(byYear, Math.floor((month - 1) / 12)); };

/** With no price of their own, NGLs sell for this share of the oil price. A rough shortcut, and it moves around. */
export const NGL_OF_OIL = 0.3;
export interface Prices { /** The benchmark, for a barrel. */ oil: Deck; /** The benchmark, for an mcf. */ gas: Deck; /** Left out: 30% of oil. */ ngl?: Deck }

export interface Streams<T = number> { oil: T; gas: T; ngl: T }
export interface Well {
  name: string;
  /** Barrels a day. */
  oil?: Curve;
  /** Mcf a day, as it leaves the well. */
  gas?: Curve;
  /** What a plant does to the gas. */
  processing?: { /** Barrels of NGLs out of every million cubic feet. */ yield: number; /** The part of the gas that is gone afterwards, as liquids, fuel and losses. */ shrink: number };
  /** The part of the costs the company pays. Everything else here is for the whole well. */
  working: number;
  /** The part of sales that goes to the owners of the minerals. */
  royalty: number;
  /** Added to the benchmark. Below zero when the oil sells for less, as it mostly does. */
  differential?: Partial<Streams>;
  /** Production tax, as a share of sales after royalty. NGLs are taxed like gas. */
  severance: { oil: number; gas: number };
  /** Property tax on the well, as a share of the same sales. */
  adValorem?: number;
  /** Running the well: dollars a month whatever it makes, and dollars for each barrel of oil and each mcf. */
  running: { monthly: number; oil?: number; gas?: number };
  /** Moving and treating: dollars for each barrel of oil and each mcf that leaves the well. */
  moving?: { oil?: number; gas?: number };
  /** Drilling it and finishing it. */
  cost: number;
  /** Months between paying for the well and the first sales. */
  wait?: number;
  /** Sealing it at the end. */
  plugging?: number;
  /** The longest it can run. Fifty years unless you say. It stops earlier if it stops paying. */
  years?: number;
}

/** What the company gets of the sales, against what it pays of the bills. */
export function interests({ working, royalty }: { working: number; royalty: number }): { net: number; steps: Working[] } {
  share('A working interest and a royalty are shares between 0% and 100%.', working, royalty);
  const net = working * (1 - royalty);
  return { net, steps: [work('Net revenue interest', net, 'pct', `The owners of the minerals take ${pct(royalty)} of sales off the top. The company gets ${working === 1 ? 'the rest' : `its ${pct(working)} of the rest`}, and still pays ${pct(working)} of the bills.`, `${pct(working)} * (1 - ${pct(royalty)}) = ${pct(net)}`)] };
}

// ------------------------------------------------------------------------------------------------ the months

/** One month of the company’s share. Volumes are the whole well’s. Everything taken off is a positive number. */
export interface WellMonth {
  month: number;
  oil: number; /** As it leaves the well. */ gas: number; /** After the plant. */ dryGas: number; ngl: number;
  /** What is sold, in barrels of oil equivalent. */ boe: number;
  /** Before the royalty. */ sales: number; royalty: number; /** Severance and property tax. */ taxes: number; running: number; moving: number;
  /** What is left. */ cash: number;
}
type Volume = Pick<WellMonth, 'oil' | 'gas' | 'dryGas' | 'ngl' | 'boe'>;

function check(w: Well): void {
  need(!!w.oil || !!w.gas, 'A well has to make oil, gas or both.');
  share('Working interest, royalty, taxes and shrink are shares between 0% and 100%.', w.working, w.royalty, w.severance.oil, w.severance.gas, w.adValorem ?? 0, w.processing?.shrink ?? 0);
  need(w.working > 0, 'The company needs some working interest.');
  notBelow('Costs and yields are amounts of zero or more.', w.cost, w.running.monthly, w.running.oil ?? 0, w.running.gas ?? 0, w.moving?.oil ?? 0, w.moving?.gas ?? 0, w.plugging ?? 0, w.processing?.yield ?? 0);
  need(Number.isInteger(w.wait ?? 0) && (w.wait ?? 0) >= 0 && (w.wait ?? 0) <= 120, 'Give the wait in whole months, up to 120.');
  need((w.years ?? 50) >= 1 && (w.years ?? 50) <= 100, 'A well runs for 1 to 100 years.');
}
/** Everything the well could make in its longest life. The price decides how much of it is worth making. */
function volumes(w: Well): Volume[] {
  const count = Math.round((w.years ?? 50) * 12), oil = w.oil && monthly(w.oil, count), gas = w.gas && monthly(w.gas, count);
  return Array.from({ length: count }, (_, i) => {
    const o = oil?.[i].volume ?? 0, g = gas?.[i].volume ?? 0, dryGas = g * (1 - (w.processing?.shrink ?? 0)), ngl = (g / 1000) * (w.processing?.yield ?? 0);
    return { oil: o, gas: g, dryGas, ngl, boe: boe({ oil: o, gas: dryGas, ngl }) };
  });
}
/** What one barrel or mcf really sells for in a month. */
const realized = (w: Well, p: Prices, month: number): Streams => {
  const oil = priceIn(p.oil, month);
  return { oil: oil + (w.differential?.oil ?? 0), gas: priceIn(p.gas, month) + (w.differential?.gas ?? 0), ngl: (p.ngl === undefined ? oil * NGL_OF_OIL : priceIn(p.ngl, month)) + (w.differential?.ngl ?? 0) };
};
/** The well sells for as long as that adds money, and is shut after the month where the running total peaks. */
function months(w: Well, p: Prices, after: number, made: readonly Volume[]): WellMonth[] {
  const property = w.adValorem ?? 0, rows: WellMonth[] = [];
  // Counted from the last stop, because a few dollars after decades of falling output are too small to show up in a running total.
  let since = 0, stop = 0;
  for (let i = 0; i < made.length; i++) {
    const v = made[i], each = realized(w, p, after + (w.wait ?? 0) + i + 1), scale = w.working / 1e6;
    const oily = v.oil * each.oil * scale, gassy = (v.dryGas * each.gas + v.ngl * each.ngl) * scale, kept = 1 - w.royalty;
    const sales = oily + gassy, royalty = sales * w.royalty, taxes = Math.max(0, oily * kept) * (w.severance.oil + property) + Math.max(0, gassy * kept) * (w.severance.gas + property);
    const running = (w.running.monthly + v.oil * (w.running.oil ?? 0) + v.gas * (w.running.gas ?? 0)) * scale, moving = (v.oil * (w.moving?.oil ?? 0) + v.gas * (w.moving?.gas ?? 0)) * scale;
    const cash = sales - royalty - taxes - running - moving;
    rows.push({ month: i + 1, ...v, sales, royalty, taxes, running, moving, cash });
    since += cash;
    if (since > 0) { since = 0; stop = i + 1; }
  }
  return rows.slice(0, stop);
}

export interface WellFlows { months: WellMonth[]; /** Cash month by month. The first is the day the well is paid for. */ flows: number[] }
function flowsOf(w: Well, rows: WellMonth[]): WellFlows {
  const flows = [-w.cost * w.working, ...Array.from({ length: w.wait ?? 0 }, () => 0), ...rows.map((m) => m.cash)];
  flows[flows.length - 1] -= (w.plugging ?? 0) * w.working;
  return { months: rows, flows };
}
/** A year’s rate as the rate for one month, so that twelve months of it come to exactly that year. */
export const perMonth = (rate: number): number => nominalRate(rate, 12) / 12;

export interface When { /** For the present value. 10% unless you say. */ rate?: number; /** Months from today until the well is paid for. Only the prices move with it. */ after?: number }
/** The cash and what it is worth on the day the well is paid for, with no words. Quick enough for a slider or a field of a thousand wells. */
export function valueWell(w: Well, p: Prices, { rate = 0.1, after = 0 }: When = {}): WellFlows & { npv: number } {
  check(w);
  const f = flowsOf(w, months(w, p, after, volumes(w)));
  return { ...f, npv: npv(perMonth(rate), f.flows) };
}

// ------------------------------------------------------------------------------------------------ the whole picture

export interface WellYear { year: number; oil: number; dryGas: number; ngl: number; boe: number; sales: number; royalty: number; taxes: number; running: number; moving: number; cash: number }
/** Dollars on each barrel of oil equivalent, over the whole life. */
export interface Margin { sales: number; royalty: number; taxes: number; running: number; moving: number; netback: number }
export interface WellRun extends WellFlows {
  well: Well;
  years: WellYear[];
  /** How long it runs, in years. */
  life: number;
  /** Over its life, for the whole well, in barrels of oil equivalent as sold. */
  eur: number;
  /** The company’s barrels, after royalty. */
  netEur: number;
  oilShare: number;
  /** All the operating cash, and what it is worth on the day the well is paid for. */
  cash: number;
  worth: number;
  npv: number;
  /** A yearly rate. Null when the well never pays, or costs nothing. */
  irr: number | null;
  /** Months of sales until the money is back. Null when it never is. */
  payback: number | null;
  /** Operating cash over the cost, with no discounting. */
  multiple: number | null;
  /** Present value added for each dollar spent. */
  perDollar: number | null;
  /** Dollars of well cost for each barrel of oil equivalent. */
  finding: { /** Over every barrel the well makes. */ gross: number; /** Over the ones the company keeps, which is how US companies report it. */ net: number };
  margin: Margin;
  steps: Working[];
}

const LINES = ['oil', 'dryGas', 'ngl', 'boe', 'sales', 'royalty', 'taxes', 'running', 'moving', 'cash'] as const;
const addUp = (rows: readonly WellMonth[]): Omit<WellYear, 'year'> => Object.fromEntries(LINES.map((k) => [k, sum(rows.map((r) => r[k]))])) as Omit<WellYear, 'year'>;

/** Everything about one well, with the working. */
export function runWell(w: Well, p: Prices, when: When = {}): WellRun {
  const { rate = 0.1, after = 0 } = when, v = valueWell(w, p, when), all = addUp(v.months), spent = w.cost * w.working;
  const years = Array.from({ length: Math.ceil(v.months.length / 12) }, (_, y) => ({ year: y + 1, ...addUp(v.months.slice(y * 12, y * 12 + 12)) }));
  const plug = (w.plugging ?? 0) * w.working, worth = v.npv + spent, perBarrel = (x: number): number => (all.boe ? (x * 1e6) / (all.boe * w.working) : 0);
  let left = -spent, payback: number | null = spent > 0 ? null : 0;
  for (const m of v.months) { left += m.cash; if (payback === null && left >= 0) payback = m.month; }
  // Sealing the well comes last, so the cash changes direction twice and two rates can fit. The highest one is the well’s return. The other is what the cost of sealing it does to a rate far below zero.
  const each = spent > 0 ? irrReport(v.flows).all.at(-1) ?? null : null, yearly = each === null ? null : effectiveRate(each * 12, 12), life = v.months.length / 12, netEur = all.boe * w.working * (1 - w.royalty);
  const multiple = spent > 0 ? all.cash / spent : null, perDollar = spent > 0 ? v.npv / spent : null;
  const part = w.working < 1 ? pct(w.working) : '', brought = sum(v.flows), ends = v.months.length === Math.round((w.years ?? 50) * 12);
  // The sales can pay for the well and still leave less than it costs to seal it.
  const sealed = brought < 0 && payback !== null, taxed = w.severance.oil > 0 || w.severance.gas > 0, tax = taxed ? (w.adValorem ? 'production and property tax' : 'production tax') : w.adValorem ? 'property tax' : '';
  const off = list([...(w.royalty ? ['royalty'] : []), ...(tax ? [tax] : []), `the cost of running the well${all.moving ? ' and moving the oil and gas' : ''}`]);
  const margin: Margin = { sales: perBarrel(all.sales), royalty: perBarrel(all.royalty), taxes: perBarrel(all.taxes), running: perBarrel(all.running), moving: perBarrel(all.moving), netback: perBarrel(all.cash) };
  return {
    ...v, well: w, years, life, eur: all.boe, netEur, oilShare: all.boe ? all.oil / all.boe : 0, cash: all.cash, worth, irr: yearly, payback, multiple, perDollar, margin,
    finding: { gross: all.boe ? (w.cost * 1e6) / all.boe : 0, net: netEur ? (spent * 1e6) / netEur : 0 },
    steps: [
      work('Barrels over its life', all.boe, 'int', v.months.length ? `The well runs for ${span(life)} and makes ${whole(all.boe)} barrels of oil equivalent${part ? ', the partners’ part included' : ''}. ${ends ? 'That is where the forecast ends.' : 'After that it no longer covers what it costs to run.'}` : 'At these prices the well does not cover what it costs to run, so it is shut from the first day.'),
      { ...work('Cash after running costs', all.cash, 'usdm', `Take ${off} off sales. ` + (part ? `This is the company’s ${part} of what the well brings in over its life.` : 'This is what the well brings in over its life.'), all.cash === all.sales ? undefined : `${plus([all.sales, ...[all.royalty, all.taxes, all.running, all.moving].filter((x) => x).map((x) => -x)])} = ${$(all.cash)}`), show: wellTable(years) },
      work(after ? 'Worth on the day it is paid for' : 'Worth today', worth, 'usdm', `Discount each month at ${pct(rate)} a year${after ? `, back to the day the well is paid for, which is ${spell(after)} from now` : ''}.${plug ? w.working < 1 ? ` The company’s ${$(plug)} of the cost of sealing the well at the end is in here too.` : ` The ${$(plug)} it costs to seal the well at the end is in here too.` : ''}`),
      ...(spent > 0 ? [
        work('Net present value', v.npv, 'usdm', `Take off the ${$(spent)} ${w.working < 1 ? `the company pays for its ${pct(w.working)} of the well` : 'the well costs'}. ${Math.abs(v.npv) < 5e-4 ? `It earns exactly ${pct(rate)} a year and adds nothing.` : v.npv > 0 ? 'What is left is what drilling it adds.' : sealed ? 'With the cost of sealing it, it costs more than it brings back.' : brought < 0 ? 'It costs more than it brings back.' : `It gives the money back, but not ${pct(rate)} a year on top.`}`, `${plus([worth, -spent])} = ${$(v.npv)}`),
        ...(yearly !== null ? [work('IRR', yearly, 'pct', `At this yearly rate, the cash is worth exactly what the well cost.${yearly > rate ? ' Shale wells give money back early, so the rate can look huge on a small gain.' : ''}`)] : []),
        ...(payback !== null ? [work('Payback', payback, 'num', sealed ? `The sales pay for the well after ${spell(payback)}. Sealing it at the end costs more than what is left over after that.` : `The money is back after ${spell(payback)} of sales.`)] : []),
        work('For each dollar spent', perDollar!, 'num', Math.abs(v.npv) < 5e-4 ? 'A dollar put into this well is worth a dollar, and no more.' : v.npv > 0 ? `Each dollar put into this well adds ${ps(perDollar!)} of value on top of itself.` : `Each dollar put into this well loses ${ps(-perDollar!)} of value.`, `${$(v.npv)} / ${$(spent)} = ${num(perDollar!)}`),
      ] : []),
    ],
  };
}

/** The first years, one line each, the way a model shows them. */
export function wellTable(years: readonly WellYear[], shown = 6): Extract<Block, { type: 'table' }> {
  const some = years.slice(0, shown), rest = years.slice(shown), line = (label: string, of: (y: WellYear) => number, sign = 1): (string | number)[] => [label, ...some.map((y) => sign * of(y)), ...(rest.length ? [sign * sum(rest.map(of))] : []), sign * sum(years.map(of))];
  return { type: 'table', unit: 'usdm', decimals: 2, head: ['', ...some.map((y) => `Year ${y.year}`), ...(rest.length ? ['Later'] : []), 'Total'], totals: [5], rows: [
    line('Sales', (y) => y.sales), line('Royalty', (y) => y.royalty, -1), line('Production and property tax', (y) => y.taxes, -1), line('Running the well', (y) => y.running, -1), line('Moving the oil and gas', (y) => y.moving, -1), line('Cash', (y) => y.cash),
  ] };
}
/** One month from the price down to the cash the company keeps. */
export function monthSteps(run: WellRun, month = 1): Working[] {
  const m = run.months[month - 1];
  need(!!m, 'The well does not run that long.');
  const w = run.well, off = [-m.royalty, -m.taxes, -m.running, -m.moving].filter((x) => x !== 0);
  return [
    work('Sales', m.sales, 'usdm', `In month ${month} the well makes ${[m.oil ? `${whole(m.oil)} barrels of oil` : '', m.dryGas ? `${whole(m.dryGas)} mcf of gas to sell` : '', m.ngl ? `${whole(m.ngl)} barrels of NGLs` : ''].filter(Boolean).join(', ')}.${w.working < 1 ? ` This is the company’s ${pct(w.working)} of the sales.` : ''}`),
    work('Royalty', m.royalty, 'usdm', `The owners of the minerals take ${pct(w.royalty)} of sales before any cost comes off.`, `${$(m.sales)} * ${pct(w.royalty)} = ${$(m.royalty)}`),
    work('Taxes', m.taxes, 'usdm', w.adValorem ? 'The state and the county take a share of what is left, for production tax and property tax.' : 'The state takes a share of what is left as production tax.'),
    work('Running and moving', m.running + m.moving, 'usdm', 'Then come the pumps, the crew, the water, and the pipe or truck that takes it away.', `${plus([m.running, m.moving])} = ${$(m.running + m.moving)}`),
    work('Cash', m.cash, 'usdm', 'What is left is the company’s, before head office, interest and income tax.', `${plus([m.sales, ...off])} = ${$(m.cash)}`),
  ];
}
/** The running total from the day the well is paid for. Payback is where it crosses zero. */
export function paybackChart(run: WellFlows, count = 60): ChartSpec {
  let total = 0;
  const values = run.flows.slice(0, count + 1).map((x) => (total += x));
  return { kind: 'line', unit: 'usdm', xLabel: 'Months', x: values.map((_, i) => i), series: [{ name: 'Cash so far', values }] };
}

// ------------------------------------------------------------------------------------------------ breakeven

export interface Breakeven { /** Null when no price up to the limit is enough. */ price: number | null; of: 'oil' | 'gas'; steps: Working[] }
/** The flat price at which the well is worth exactly what it costs. The other price stays as it is. */
export function breakeven(w: Well, p: Prices, { rate = 0.1, of = w.oil ? 'oil' : 'gas' }: { rate?: number; of?: 'oil' | 'gas' } = {}): Breakeven {
  check(w);
  positive('A breakeven price only makes sense for a well that costs something.', w.cost);
  need(of === 'oil' ? !!w.oil || !!w.processing?.yield : !!w.gas, `This well sells no ${of}.`);
  need(of === 'gas' || !!w.oil || p.ngl === undefined, 'This well makes no oil and its liquids have a price of their own, so the price of oil does nothing here.');
  const made = volumes(w), monthRate = perMonth(rate), high = of === 'oil' ? 400 : 60;
  const at = (price: number): number => npv(monthRate, flowsOf(w, months(w, { ...p, [of]: price }, 0, made)).flows);
  const price = at(0) >= 0 ? 0 : bisect(at, 0, high), unit = of === 'oil' ? 'bbl' : 'mcf', one = of === 'oil' ? 'a barrel' : 'an mcf';
  return { price, of, steps: price === null ? [work('Highest price tried', high, unit, `Even at ${ps(high)} ${one} this well does not earn ${pct(rate)} a year.`)] : [
    work('Breakeven price', price, unit, price === 0 ? `The well earns ${pct(rate)} a year even if its ${of === 'gas' || w.oil ? `${of} sells` : 'liquids sell'} for nothing.` : `Try one flat price after another. At ${ps(price)} ${one}, what the well brings in is worth its cost of ${usd(w.cost * 1e6)} at ${pct(rate)}, and nothing more. Above that, drilling it adds value.`),
  ] };
}

/** The same well over a row of flat prices. */
export function priceTable(w: Well, p: Prices, prices: readonly number[], { rate = 0.1, of = w.oil ? 'oil' : 'gas' }: { rate?: number; of?: 'oil' | 'gas' } = {}): { price: number; npv: number; irr: number | null; payback: number | null }[] {
  return prices.map((price) => { const r = runWell(w, { ...p, [of]: price }, { rate }); return { price, npv: r.npv, irr: r.irr, payback: r.payback }; });
}

// ------------------------------------------------------------------------------------------------ made-up wells

export interface Area { id: string; /** One plain sentence. */ what: string; well: Well }
const texas = { oil: 0.046, gas: 0.075 };
/** Prices to go with the wells below. Round numbers, not a forecast. */
export const EXAMPLE_PRICES: Prices = { oil: 70, gas: 3.5 };
/** Made-up wells whose numbers are the size of real ones. For learning only: no company’s well is behind any of them. */
export const AREAS: readonly Area[] = [
  { id: 'delaware', what: 'A long oil well in thick, deep rock. It makes a lot of oil, a lot of gas and a lot of water.', well: {
    name: 'Delaware-style oil well', oil: curveFrom({ initial: 1400, firstYear: 0.75, b: 1.05, settles: 0.07 }), gas: curveFrom({ initial: 3200, firstYear: 0.65, b: 1.15, settles: 0.06 }), processing: { yield: 110, shrink: 0.2 },
    working: 1, royalty: 0.25, differential: { oil: -1.5, gas: -1.25 }, severance: texas, adValorem: 0.02, running: { monthly: 20_000, oil: 6, gas: 0.1 }, moving: { oil: 1, gas: 0.8 }, cost: 11, wait: 4, plugging: 0.15,
  } },
  { id: 'midland', what: 'A long oil well in rock that is cheaper to drill, with less water to haul away.', well: {
    name: 'Midland-style oil well', oil: curveFrom({ initial: 900, firstYear: 0.72, b: 1.05, settles: 0.07 }), gas: curveFrom({ initial: 1500, firstYear: 0.58, b: 1.15, settles: 0.06 }), processing: { yield: 120, shrink: 0.2 },
    working: 1, royalty: 0.25, differential: { oil: -1, gas: -1.25 }, severance: texas, adValorem: 0.02, running: { monthly: 15_000, oil: 4.5, gas: 0.1 }, moving: { oil: 0.8, gas: 0.7 }, cost: 8, wait: 4, plugging: 0.1,
  } },
  { id: 'eagle-ford', what: 'A shorter oil well close to the coast, so the oil sells for a little more.', well: {
    name: 'Eagle Ford-style oil well', oil: curveFrom({ initial: 850, firstYear: 0.76, b: 1, settles: 0.08 }), gas: curveFrom({ initial: 1200, firstYear: 0.68, b: 1.05, settles: 0.07 }), processing: { yield: 100, shrink: 0.18 },
    working: 1, royalty: 0.25, differential: { oil: 0.5, gas: -0.3 }, severance: texas, adValorem: 0.02, running: { monthly: 16_000, oil: 4, gas: 0.1 }, moving: { oil: 1.5, gas: 0.7 }, cost: 7, wait: 3, plugging: 0.1,
  } },
  { id: 'haynesville', what: 'A deep gas well under high pressure. It makes no liquids, costs a lot, and falls fast.', well: {
    name: 'Haynesville-style gas well', gas: curveFrom({ initial: 30_000, firstYear: 0.65, b: 0.95, settles: 0.08 }), processing: { yield: 0, shrink: 0.03 },
    working: 1, royalty: 0.25, differential: { gas: -0.25 }, severance: { oil: 0.125, gas: 0.03 }, adValorem: 0.01, running: { monthly: 18_000, gas: 0.08 }, moving: { gas: 0.4 }, cost: 17, wait: 5, plugging: 0.2,
  } },
  { id: 'appalachia', what: 'A gas well that is cheap to drill and far from the coast, so moving the gas costs more and it sells for less.', well: {
    name: 'Appalachia-style gas well', gas: curveFrom({ initial: 17_000, firstYear: 0.55, b: 1.1, settles: 0.06 }), processing: { yield: 0, shrink: 0.02 },
    working: 1, royalty: 0.18, differential: { gas: -0.6 }, severance: { oil: 0.05, gas: 0.05 }, running: { monthly: 12_000, gas: 0.05 }, moving: { gas: 1 }, cost: 9.5, wait: 5, plugging: 0.1,
  } },
  { id: 'old-field', what: 'A small well in an old field that somebody else paid for long ago. It loses only 8% a year.', well: {
    name: 'Old oil well', oil: curveFrom({ initial: 40, firstYear: 0.08, b: 0 }), working: 1, royalty: 0.2, differential: { oil: -2 }, severance: texas, adValorem: 0.02, running: { monthly: 9_000, oil: 6 }, cost: 0, plugging: 0.08,
  } },
];
export const area = (id: string): Area => { const a = AREAS.find((x) => x.id === id); need(!!a, 'There is no such area.'); return a!; };
