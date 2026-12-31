/**
 * Refining: the gap between crude and fuel, what one refinery really earns on a barrel next to that benchmark, and what helps or hurts it.
 * Crude is priced by the barrel and fuel by the gallon, so everything goes through 42 gallons to a barrel.
 */
import type { Block } from '~/core/exercise';
import { fmt } from '~/core/fmt';
import { sum } from '~/core/num';
import { $, pct } from '../events/words';
import { about, allFinite, need, num, plus, ps, work, type Working } from '../tvm';
import { DAYS, GALLONS, notBelow, positive, share, whole } from './units';

/** Barrels of crude in, then barrels of gasoline and diesel out. */
export type Mix = readonly [crude: number, gasoline: number, diesel: number];
export const SPREADS: readonly { id: string; name: string; mix: Mix; use: string }[] = [
  { id: '3-2-1', name: '3-2-1', mix: [3, 2, 1], use: 'The usual shortcut for a US refinery that makes about twice as much gasoline as diesel.' },
  { id: '5-3-2', name: '5-3-2', mix: [5, 3, 2], use: 'The same idea with a little more diesel in it.' },
  { id: '2-1-1', name: '2-1-1', mix: [2, 1, 1], use: 'For a refinery that makes as much diesel as gasoline.' },
  { id: 'gasoline', name: 'Gasoline crack', mix: [1, 1, 0], use: 'One barrel of gasoline against one barrel of crude.' },
  { id: 'diesel', name: 'Diesel crack', mix: [1, 0, 1], use: 'One barrel of diesel against one barrel of crude.' },
];

export interface FuelPrices { /** Dollars a barrel. */ crude: number; /** Dollars a gallon. */ gasoline: number; diesel: number }
/** The gap between fuel and crude on one barrel, for any mix. */
export function crackSpread({ crude, gasoline, diesel }: FuelPrices, [c, g, d]: Mix = [3, 2, 1]): { spread: number; gasolineBarrel: number; dieselBarrel: number; total: number; steps: Working[] } {
  notBelow('Prices are zero or more.', crude, gasoline, diesel);
  need(allFinite(c, g, d) && c > 0 && g >= 0 && d >= 0 && Math.abs(g + d - c) < 1e-9, 'The barrels of fuel have to add up to the barrels of crude.');
  const gasolineBarrel = gasoline * GALLONS, dieselBarrel = diesel * GALLONS, fuel = g * gasolineBarrel + d * dieselBarrel, total = fuel - c * crude, spread = total / c;
  return { spread, gasolineBarrel, dieselBarrel, total, steps: [
    ...(g ? [work('A barrel of gasoline', gasolineBarrel, 'ps', 'Fuel is priced by the gallon, and there are 42 gallons in a barrel.', `${GALLONS} * ${ps(gasoline)} = ${ps(gasolineBarrel)}`)] : []),
    ...(d ? [work('A barrel of diesel', dieselBarrel, 'ps', g ? 'Do the same for diesel.' : 'Fuel is priced by the gallon, and there are 42 gallons in a barrel.', `${GALLONS} * ${ps(diesel)} = ${ps(dieselBarrel)}`)] : []),
    ...(c === 1 ? [] : [work('What the fuel sells for', fuel, 'ps', `Out of ${num(c)} barrels of crude come ${num(g)} of gasoline and ${num(d)} of diesel.`, `${num(g)} * ${ps(gasolineBarrel)} + ${num(d)} * ${ps(dieselBarrel)} = ${ps(fuel)}`)]),
    work('Crack spread for each barrel', spread, 'ps', `${c === 1 ? 'Take off the crude.' : `Take off ${num(c)} barrels of crude and divide by ${num(c)}, because this is quoted for one barrel.`}${spread < 0 ? ' The fuel sells for less than the crude cost.' : ''}`, c === 1 ? `${plus([fuel, -crude], ps)} = ${ps(spread)}` : `(${ps(fuel)} - ${num(c)} * ${ps(crude)}) / ${num(c)} = ${ps(spread)}`),
  ] };
}

export interface Product { name: string; /** Barrels made from one barrel of crude. */ yield: number; /** Dollars a barrel. */ price: number }
/** What a real refinery makes on a barrel, from everything it sells and the crude it really buys, against the benchmark. */
export function grossMargin({ crude, discount = 0, products, benchmark }: { /** The benchmark crude. */ crude: number; /** How much less it pays for the crude it runs. */ discount?: number; products: readonly Product[]; /** The crack spread to compare with. */ benchmark?: number }): { margin: number; capture: number | null; table: Block; steps: Working[] } {
  positive('Crude after the discount has to cost something.', crude - discount);
  need(products.length > 0, 'A refinery has to make something.');
  notBelow('Yields and prices are zero or more.', ...products.flatMap((p) => [p.yield, p.price]));
  const out = sum(products.map((p) => p.yield)), sales = sum(products.map((p) => p.yield * p.price)), paid = crude - discount, margin = sales - paid, capture = benchmark && benchmark > 0 ? margin / benchmark : null;
  return { margin, capture, table: { type: 'table', head: ['From one barrel', 'Barrels', 'Price', 'Sells for'], rows: [...products.map((p) => [p.name, fmt(p.yield, 'num', { decimals: 2 }), fmt(p.price, 'ps'), fmt(p.yield * p.price, 'ps')]), ['Everything it makes', fmt(out, 'num', { decimals: 2 }), '', fmt(sales, 'ps')], ['Crude', '', fmt(paid, 'ps'), fmt(-paid, 'ps')], ['Gross margin', '', '', fmt(margin, 'ps')]], totals: [products.length, products.length + 2] }, steps: [
    work('Everything it makes', sales, 'ps', `Multiply each product by its price and add them up.${out > 1.001 ? ' More than one barrel comes out, because the lighter fuels take up more room than the crude did.' : ''}`, products.length <= 6 ? `${products.map((p) => `${num(p.yield, 3)} * ${ps(p.price)}`).join(' + ')} = ${ps(sales)}` : undefined),
    work('Gross margin for each barrel', margin, 'ps', discount > 0 ? `This refinery can run rougher crude, and pays ${ps(discount)} less than the benchmark for it.` : discount < 0 ? `It pays ${ps(-discount)} more than the benchmark for its crude.` : 'Take off the crude at the benchmark price.', `${ps(sales)} - ${discount ? `(${plus([crude, -discount], ps)})` : ps(crude)} = ${ps(margin)}`),
    ...(capture !== null ? [work('Share of the benchmark it captures', capture, 'pct', `The benchmark crack spread is ${ps(benchmark!)}. ${Math.abs(capture - 1) < 1e-9 ? 'It makes exactly the benchmark.' : capture < 1 ? 'A real refinery also makes cheap, heavy products, so it usually keeps less than the benchmark.' : 'It beats the benchmark, which takes cheap crude or better products.'}`, `${ps(margin)} / ${ps(benchmark!)} = ${about(capture)}`)] : []),
  ] };
}

export interface RefineryYear { /** Barrels a day it could run. */ capacity: number; /** The part of that it does run. */ runs: number; /** Dollars for each barrel. */ margin: number; /** Dollars for each barrel it runs. */ running: number; /** Millions a year that do not move with volume. */ fixed?: number; days?: number }
/** From a barrel to a year. */
export function refineryYear({ capacity, runs, margin, running, fixed = 0, days = DAYS }: RefineryYear): { daily: number; left: number; perDay: number; year: number; /** What one more dollar of margin is worth in a year. */ perDollar: number; steps: Working[] } {
  positive('A refinery needs capacity.', capacity, days);
  share('What it runs is a share of capacity between 0% and 100%.', runs);
  notBelow('Costs are zero or more.', running, fixed);
  need(Number.isFinite(margin), 'The margin has to be a number.');
  const daily = capacity * runs, left = margin - running, perDay = (daily * left) / 1e6, year = perDay * days - fixed, perDollar = (daily * days) / 1e6;
  return { daily, left, perDay, year, perDollar, steps: [
    ...(runs < 1 ? [work('Barrels run in a day', daily, 'int', runs ? `It runs ${pct(runs)} full. Repairs and slow markets keep it below its limit.` : 'It does not run at all.', `${whole(capacity)} * ${pct(runs)} = ${whole(daily)}`)] : []),
    work('Left on each barrel', left, 'ps', 'Take the cost of running the refinery off the margin.', `${plus([margin, -running], ps)} = ${ps(left)}`),
    work('Each day', perDay, 'usdm', `Multiply by the ${whole(daily)} barrels it runs.`, `${num(daily / 1e6, 6)} * ${left < 0 ? `(${ps(left)})` : ps(left)} = ${$(perDay)}`),
    work('In a year', year, 'usdm', `Multiply by ${num(days)} days${fixed ? ' and take off the costs that are there whether or not it runs' : ''}. ${runs ? `One more dollar on the crack spread would add ${$(perDollar)}, which is why these earnings swing so much.` : 'A better crack spread adds nothing until it starts again.'}`, `${num(daily / 1e6, 6)} * ${left < 0 ? `(${ps(left)})` : ps(left)} * ${num(days)}${fixed ? ` - ${$(fixed)}` : ''} = ${$(year)}`),
  ] };
}

/** What moves a refiner’s margin, and which way. */
export const MOVERS: readonly { id: string; what: string; helps: boolean; why: string }[] = [
  { id: 'heavy', what: 'Heavy, sour crude gets cheaper against the benchmark.', helps: true, why: 'A refinery built to run it pays less for its raw material and sells the same fuel.' },
  { id: 'outage', what: 'Another refinery in the region shuts down.', helps: true, why: 'Less fuel is made, so its price goes up while crude stays where it was.' },
  { id: 'summer', what: 'Summer driving begins.', helps: true, why: 'People buy more gasoline, and its price tends to rise by more than crude.' },
  { id: 'export', what: 'Fuel prices abroad go above prices at home.', helps: true, why: 'A refinery on the coast can sell there instead.' },
  { id: 'crude', what: 'Crude jumps in a week.', helps: false, why: 'The refinery pays more at once, and fuel prices take time to follow.' },
  { id: 'repairs', what: 'Its own units go down for repairs.', helps: false, why: 'Barrels it does not run earn nothing, and most of its costs stay.' },
  { id: 'gas', what: 'Natural gas gets expensive.', helps: false, why: 'Refineries burn it for heat and make hydrogen from it.' },
  { id: 'recession', what: 'The economy slows.', helps: false, why: 'Trucks and planes use less diesel and jet fuel, so those prices fall faster than crude.' },
  { id: 'credits', what: 'Renewable fuel credits get expensive.', helps: false, why: 'A US refiner that does not blend enough renewable fuel has to buy credits from someone who did.' },
];

/** A made-up refinery with plausible yields, for the prices in `EXAMPLE_FUEL`. */
export const EXAMPLE_FUEL: FuelPrices = { crude: 70, gasoline: 2, diesel: 2.5 };
export const EXAMPLE_PRODUCTS: readonly Product[] = [
  { name: 'Gasoline', yield: 0.46, price: 84 },
  { name: 'Diesel and jet fuel', yield: 0.38, price: 103 },
  { name: 'Everything else', yield: 0.21, price: 48 },
];
