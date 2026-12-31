/**
 * What bankers measure a producer by: EBITDAX, the multiples and what each one leaves out, the price of land, what one barrel leaves behind, and what it costs to stand still.
 * A comps table for made-up producers is at the bottom.
 */
import type { Block } from '~/core/exercise';
import { fmt, list, type Unit } from '~/core/fmt';
import { sum } from '~/core/num';
import { $, a, pct } from '../events/words';
import { statsOf } from '../multiples';
import { about, allFinite, need, num, perpetuity, plus, ps, times, work, type Working } from '../tvm';
import { boe, DAYS, MCF_PER_BOE, mm, notBelow, perUnit, positive, share, usd, wells, whole, type Volumes } from './units';
import { NGL_OF_OIL } from './well';

export { recycleRatio, reserveLife } from './reserves';

// ------------------------------------------------------------------------------------------------ EBITDAX

export interface EbitdaxInput {
  netIncome: number; interest: number; tax: number;
  /** Depreciation, depletion and amortization. */
  dda: number;
  /** Dry holes, seismic work and leases given up, as a company on successful efforts charges them. Zero under full cost, where they are inside DD&A. */
  exploration?: number;
  /** Write-downs of wells and land. */
  impairment?: number;
  /** What unsettled hedges lost on paper. Below zero for a gain. */
  paperHedgeLoss?: number;
  /** Pay in stock. It stays in as a cost, and the working says what adding it back would do. */
  stockPay?: number;
}
export interface Ebitdax { ebitda: number; ebitdax: number; /** What a company that adds back stock pay would print. */ withStockPay: number; table: Block; steps: Working[] }
export function ebitdax({ netIncome, interest, tax, dda, exploration = 0, impairment = 0, paperHedgeLoss = 0, stockPay = 0 }: EbitdaxInput): Ebitdax {
  need(allFinite(netIncome, tax, paperHedgeLoss), 'Every line has to be a number.');
  notBelow('Interest, DD&A, exploration, write-downs and stock pay are costs of zero or more.', interest, dda, exploration, impairment, stockPay);
  const ebitda = netIncome + interest + tax + dda, value = ebitda + exploration + impairment + paperHedgeLoss, withStockPay = value + stockPay;
  const more = [...(exploration ? ['exploration'] : []), ...(impairment ? ['the write-down'] : []), ...(paperHedgeLoss > 0 ? ['the paper loss on hedges'] : [])];
  const rows: [string, number][] = [['Net income', netIncome], ['Interest', interest], ['Tax', tax], ['DD&A', dda], ['EBITDA', ebitda], ['Exploration', exploration], ...(impairment ? [['Write-downs', impairment] as [string, number]] : []), ...(paperHedgeLoss ? [[paperHedgeLoss > 0 ? 'Paper loss on hedges' : 'Paper gain on hedges', paperHedgeLoss] as [string, number]] : []), ['EBITDAX', value]];
  return { ebitda, ebitdax: value, withStockPay, table: { type: 'table', rows: rows.map(([label, x]) => [label, fmt(x, 'usdm')]), totals: [4, rows.length - 1] }, steps: [
    work('EBITDA', ebitda, 'usdm', 'Start from net income and put back interest, tax and DD&A. The second D is depletion, the cost of the reserves that were pumped out.', `${plus([netIncome, interest, tax, dda])} = ${$(ebitda)}`),
    work('EBITDAX', value, 'usdm', [more.length ? `Put back ${list(more)} as well.` : '', paperHedgeLoss < 0 ? 'Take out the paper gain on hedges, because no cash came in.' : '', exploration ? 'Exploration goes back because one company charges a dry hole right away and another spreads it over years, and this puts the two side by side.' : `There is no exploration cost to put back. A company on full cost ${more.length || paperHedgeLoss ? 'never shows one' : 'has none on its income statement, so its EBITDA and EBITDAX are the same on this line'}.`].filter(Boolean).join(' '), more.length || paperHedgeLoss ? `${plus([ebitda, ...[exploration, impairment, paperHedgeLoss].filter((x) => x)])} = ${$(value)}` : undefined),
    ...(stockPay ? [work('With stock pay added back', withStockPay, 'usdm', `Many companies also add back the ${$(stockPay)} they pay in stock. It uses no cash, but shareholders pay for it with new shares, so leave it in as a cost and say that others do not.`, `${plus([value, stockPay])} = ${$(withStockPay)}`)] : []),
  ] };
}

// ------------------------------------------------------------------------------------------------ multiples

export interface Trading {
  /** What the shares are worth together. */
  equity: number;
  netDebt: number;
  /** For a year. */
  ebitdax: number;
  /** Boe a day. */
  production: number;
  /** Proved reserves in millions of boe. */
  proved: number;
  /** The share price and the NAV for a share. */
  price?: number; nav?: number;
  /** Cash left for shareholders in a year, after interest, tax and drilling. */
  freeCash?: number;
}
export type MeasureId = 'evEbitdax' | 'evFlowing' | 'evProved' | 'priceNav' | 'freeCashYield' | 'debtEbitdax';
/** What each number leaves out. This is the part an interviewer asks about. */
export const MISSES: Record<MeasureId, string> = {
  evEbitdax: 'It treats a barrel from a well that falls 60% next year like one from a well that falls 6%, and it says nothing about how much has to be spent to replace them.',
  evFlowing: 'It gives an oil barrel and six mcf of gas the same price, and it says nothing about what a barrel earns, how fast it falls, or the land that has not been drilled.',
  evProved: 'It counts wells that are flowing and wells that still have to be paid for as the same thing, and it leaves out everything that is not proved yet.',
  priceNav: 'It is only as good as the price list, the drilling pace and the haircuts inside the NAV, and those are opinions.',
  freeCashYield: 'It looks good in any year a company stops drilling, even though production falls the year after.',
  debtEbitdax: 'It moves with prices even when debt stays where it is, so ask what it would be at a low price.',
};
export interface Measure { id: MeasureId; label: string; value: number; unit: Unit; misses: string }
/** Every multiple a producer is quoted on, from one set of numbers. The ones that would mean nothing are left out: a multiple of a value below zero, and debt that is not there. */
export function multiples({ equity, netDebt, ebitdax: x, production, proved, price, nav, freeCash }: Trading): { ev: number; measures: Measure[]; steps: Working[] } {
  need(allFinite(equity, netDebt) && equity >= 0, 'The shares are worth zero or more.');
  positive('Multiples need EBITDAX, production and proved reserves above zero.', x, production, proved);
  const ev = equity + netDebt, steps: Working[] = [work('Enterprise value', ev, 'usdm', netDebt < 0 ? `Add what the shares are worth and take off the cash beyond debt.${equity + netDebt > 0 ? '' : ' It holds at least as much cash as all of its shares cost, so no multiple of this means anything.'}` : 'Add what the shares are worth and net debt.', `${plus([equity, netDebt])} = ${$(ev)}`)], measures: Measure[] = [];
  const add = (id: MeasureId, label: string, value: number, unit: Unit, says: string, math: string): void => { measures.push({ id, label, value, unit, misses: MISSES[id] }); steps.push(work(label, value, unit, `${says} ${MISSES[id]}`, math)); };
  if (ev > 0) {
  add('evEbitdax', 'EV to EBITDAX', ev / x, 'x', 'This is the price of a year of cash earnings before drilling.', `${$(ev)} / ${$(x)} = ${times(ev / x)}`);
  add('evFlowing', 'EV for each flowing boe a day', (ev * 1e6) / production, 'usd', 'This is the price of one barrel a day of production.', `${usd(ev * 1e6)} / ${whole(production)} = ${usd((ev * 1e6) / production)}`);
  add('evProved', 'EV for each proved boe', ev / proved, 'ps', 'This is the price of one barrel of proved reserves in the ground.', `${num(ev)} / ${num(proved)} = ${ps(ev / proved)}`);
  }
  if (price !== undefined && nav !== undefined) { positive('Price to NAV needs a share price and a NAV above zero.', price, nav); add('priceNav', 'Price to NAV', price / nav, 'x', price < nav ? 'The shares trade for less than the NAV says they are worth.' : 'The shares trade for at least what the NAV says they are worth.', `${ps(price)} / ${ps(nav)} = ${times(price / nav)}`); }
  if (freeCash !== undefined && equity > 0) add('freeCashYield', 'Free cash flow yield', freeCash / equity, 'pct', 'This is the cash left for shareholders in a year, for each dollar their shares are worth.', `${$(freeCash)} / ${$(equity)} = ${about(freeCash / equity)}`);
  if (netDebt > 0) add('debtEbitdax', 'Net debt to EBITDAX', netDebt / x, 'x', 'This is how many years of cash earnings the debt comes to.', `${$(netDebt)} / ${$(x)} = ${times(netDebt / x)}`);
  return { ev, measures, steps };
}

/**
 * Two producers at the same price for a flowing barrel can be cheap and expensive. What a barrel a day is worth depends on what it earns and how fast it falls.
 * The cash falls by the same share every year for good, which gives one line of math.
 */
export function flowingBarrel({ paid, production, margin, decline, rate = 0.1 }: { /** Dollars for each boe a day. */ paid: number; production: number; /** Dollars of cash on each boe. */ margin: number; decline: number; rate?: number }): { price: number; cash: number; multiple: number; worth: number; steps: Working[] } {
  positive('This needs a price, production and a margin above zero.', paid, production, margin);
  share('Decline is a share between 0% and 100%.', decline);
  const price = (paid * production) / 1e6, cash = (margin * production * DAYS) / 1e6, multiple = price / cash, worth = perpetuity(cash, rate, { growth: -decline });
  return { price, cash, multiple, worth, steps: [
    work('What it costs', price, 'usdm', `${whole(production)} boe a day at ${usd(paid)} each.`, `${num(production / 1e6, 6)} * ${num(paid)} = ${$(price)}`),
    work('Cash in the next year', cash, 'usdm', `Each boe leaves ${ps(margin)}.`, `${num(production / 1e6, 6)} * ${DAYS} * ${num(margin)} = ${$(cash)}`),
    work('Multiple of cash', multiple, 'x', 'Price over cash for the year.', `${$(price)} / ${$(cash)} = ${times(multiple)}`),
    work('What the wells are worth', worth, 'usdm', `The cash falls ${pct(decline)} a year from there, so divide it by the return you want plus the decline. ${Math.abs(worth - price) < 0.05 ? 'The wells alone are worth what they cost, so any well still to be drilled comes for free.' : worth > price ? `The wells alone are worth ${$(worth - price)} more than the price.` : `The wells alone fall ${$(price - worth)} short of the price, so the rest has to come from wells that are still to be drilled.`}`, `${$(cash)} / (${pct(rate)} + ${pct(decline)}) = ${$(worth)}`),
  ] };
}

// ------------------------------------------------------------------------------------------------ land

export interface LandDeal { /** Millions. */ price: number; /** Boe a day that comes with it. */ production: number; /** What one flowing boe a day is worth, in dollars. */ perFlowing: number; acres: number; /** Wells still to drill. */ locations?: number }
/** What a buyer paid for land that has not been drilled, once the wells already flowing are taken out of the price. */
export function landPrice({ price, production, perFlowing, acres, locations }: LandDeal): { flowing: number; land: number; perAcre: number; headline: number; perLocation: number | null; steps: Working[] } {
  positive('A land deal needs a price and acres above zero.', price, acres, locations ?? 1);
  notBelow('Production and the price of a flowing barrel are zero or more.', production, perFlowing);
  const flowing = (production * perFlowing) / 1e6, land = price - flowing, perAcre = (land * 1e6) / acres, headline = (price * 1e6) / acres, perLocation = locations ? land / locations : null;
  return { flowing, land, perAcre, headline, perLocation, steps: [
    ...(flowing > 0 ? [work('Paid for the wells already flowing', flowing, 'usdm', `${whole(production)} boe a day at ${usd(perFlowing)} each. That price is a judgment: fast-falling wells and wells full of gas are worth less.`, `${num(production / 1e6, 6)} * ${num(perFlowing)} = ${$(flowing)}`)] : []),
    work('Left for the land', land, 'usdm', flowing === 0 ? 'No flowing wells are taken out, so all of the price is for wells nobody has drilled yet.' : land < -1e-9 ? 'The wells alone are worth more than the price at that figure, so the land came for nothing or the figure is too high.' : land < 1e-9 ? 'The wells alone are worth the whole price at that figure, so nothing is left for the land.' : 'Take that off the price. The rest pays for wells nobody has drilled yet.', flowing > 0 ? `${plus([price, -flowing])} = ${$(land)}` : undefined),
    ...(land > 1e-9 ? [work('For each acre', perAcre, 'usd', `Divide by ${whole(acres)} acres.${flowing > 0 ? ` Without taking the wells out it would look like ${usd(headline)}, and that is the mistake to avoid.` : ''}`, `${usd(land * 1e6)} / ${whole(acres)} = ${usd(perAcre)}`)] : []),
    ...(perLocation !== null && land > 1e-9 ? [work('For each well still to drill', perLocation, 'usdm', `Divide by ${wells(locations!)}. This is better than acres, because one acre can hold more wells than another.`, `${$(land)} / ${whole(locations!)} = ${$(perLocation)}`)] : []),
  ] };
}

// ------------------------------------------------------------------------------------------------ one day, and one barrel

/** A day of sales by product. It shows how little of the money gas brings in next to its share of the barrels. */
export function dailySales(made: Volumes, prices: { oil: number; gas: number; ngl?: number }): { total: number; rows: { name: string; sales: number; /** Of the boe, and of the money. */ ofVolume: number; ofSales: number | null }[]; steps: Working[] } {
  const { oil = 0, gas = 0, ngl = 0 } = made, all = boe(made);
  notBelow('Volumes are zero or more.', oil, gas, ngl);
  positive('This needs something to sell.', all);
  need(allFinite(prices.oil, prices.gas, prices.ngl ?? 0), 'Prices have to be numbers.');
  const parts = [{ name: 'Oil', much: oil, unit: 'barrels', each: prices.oil, as: oil }, { name: 'Gas', much: gas, unit: 'mcf', each: prices.gas, as: gas / MCF_PER_BOE }, { name: 'NGLs', much: ngl, unit: 'barrels', each: prices.ngl ?? prices.oil * NGL_OF_OIL, as: ngl }].filter((p) => p.much > 0), total = sum(parts.map((p) => p.much * p.each));
  // When one product costs money to be rid of, the others bring in more than the total, and a share of it means nothing.
  const split = total > 0 && parts.every((p) => p.each >= 0);
  return { total, rows: parts.map((p) => ({ name: p.name, sales: p.much * p.each, ofVolume: p.as / all, ofSales: split ? (p.much * p.each) / total : null })), steps: [
    ...parts.map((p) => work(p.name, p.much * p.each, 'usd', `${whole(p.much)} ${p.unit} a day at ${ps(p.each)} each. That is ${about(p.as / all)} of the boe${p.each < 0 ? ', and the company pays to be rid of it' : split ? ` and ${about((p.much * p.each) / total)} of the money` : ''}.`, `${whole(p.much)} * ${p.each < 0 ? `(${ps(p.each)})` : ps(p.each)} = ${usd(p.much * p.each)}`)),
    ...(parts.length > 1 ? [work('Sales in a day', total, 'usd', 'Add them up.', `${plus(parts.map((p) => p.much * p.each), usd)} = ${usd(total)}`)] : []),
  ] };
}

export interface NetbackInput { /** The benchmark price. */ benchmark: number; /** What the local buyer takes off. */ discount?: number; royalty: number; /** Production tax, on the company’s own share of sales. */ tax: number; /** Dollars for each barrel out of the ground, before royalty. */ running: number; moving?: number }
/** What one barrel out of the ground leaves for the company, and the same for each barrel it owns. */
export function netback({ benchmark, discount = 0, royalty, tax, running, moving = 0 }: NetbackInput): { netback: number; perNet: number; runningPerNet: number; breakeven: number; table: Block; steps: Working[] } {
  positive('The price after the local discount has to be above zero.', benchmark, benchmark - discount);
  notBelow('Costs are zero or more.', running, moving);
  need(royalty >= 0 && royalty < 1 && tax >= 0 && tax < 1, 'Royalty and tax are shares between 0% and 100%.');
  const wellhead = benchmark - discount, owner = wellhead * royalty, kept = wellhead - owner, taxed = kept * tax, left = kept - taxed - running - moving, perNet = left / (1 - royalty), runningPerNet = running / (1 - royalty), breakeven = (running + moving) / ((1 - royalty) * (1 - tax)) + discount;
  return { netback: left, perNet, runningPerNet, breakeven, table: perUnit(['', 'For each barrel'], [['Benchmark price', benchmark], ...(discount ? [[discount > 0 ? 'Local discount' : 'Local premium', -discount] as [string, number]] : []), ['Royalty', -owner], ['Production tax', -taxed], ['Running the well', -running], ...(moving ? [['Gathering and transport', -moving] as [string, number]] : []), ['Netback', left]], [discount || moving ? (discount && moving ? 6 : 5) : 4]), steps: [
    work('Price at the well', wellhead, 'ps', discount > 0 ? 'Start from the benchmark and take off what the local buyer takes off for quality and distance.' : discount < 0 ? 'Start from the benchmark and add what the local buyer pays on top.' : 'The well gets the benchmark price.', discount ? `${plus([benchmark, -discount], ps)} = ${ps(wellhead)}` : undefined),
    work('After royalty', kept, 'ps', `The mineral owner takes ${pct(royalty)} of the sale and pays none of the costs.`, `${ps(wellhead)} * (1 - ${pct(royalty)}) = ${ps(kept)}`),
    work('After production tax', kept - taxed, 'ps', `The state takes ${pct(tax)} of the company’s own sales, whether or not the well makes money.`, `${ps(kept)} * (1 - ${pct(tax)}) = ${ps(kept - taxed)}`),
    work('Netback', left, 'ps', `Take off the cost of running the well${moving ? ' and moving what it makes' : ''}. ${Math.abs(left) < 0.005 ? 'Each barrel covers that and leaves nothing.' : left > 0 ? 'This is the cash one barrel leaves before drilling, head office and interest.' : 'The well loses money on every barrel at this price.'}`, `${plus([kept - taxed, -running, ...(moving ? [-moving] : [])], ps)} = ${ps(left)}`),
    work('For each barrel the company owns', perNet, 'ps', `The company pays all of the costs and owns ${pct(1 - royalty)} of the barrels. Its ${ps(running)} of running cost is ${ps(runningPerNet)} for each barrel it owns, so check which kind of barrel a cost is quoted on.`, `${ps(left)} / (1 - ${pct(royalty)}) = ${ps(perNet)}`),
  ] };
}

export interface UnitCosts { running: number; moving?: number; taxes: number; overhead: number; interest: number; /** What it costs to find and develop a new barrel. */ finding: number }
/** Everything a barrel has to pay for, against its price. All of it is for one boe the company owns. */
export function allInCost(price: number, c: UnitCosts): { cash: number; allIn: number; margin: number; table: Block; steps: Working[] } {
  notBelow('Costs are zero or more.', price, c.running, c.moving ?? 0, c.taxes, c.overhead, c.interest, c.finding);
  const parts: [string, number][] = [['Running the wells', c.running], ...(c.moving ? [['Gathering and transport', c.moving] as [string, number]] : []), ['Production tax', c.taxes], ['Head office', c.overhead], ['Interest', c.interest]], cash = sum(parts.map((x) => x[1])), allIn = cash + c.finding, margin = price - allIn;
  return { cash, allIn, margin, table: perUnit(['', 'For each boe'], [...parts, ['Cash cost', cash], ['Finding and developing', c.finding], ['All-in cost', allIn]], [parts.length, parts.length + 2]), steps: [
    work('Cash cost', cash, 'ps', 'Add what goes out the door on every boe, head office and interest included.', `${plus(parts.map((x) => x[1]), ps)} = ${ps(cash)}`),
    work('All-in cost', allIn, 'ps', 'Add what it costs to replace the boe that was sold. A company that leaves this out is selling off its own future.', `${ps(cash)} + ${ps(c.finding)} = ${ps(allIn)}`),
    work('Left over', margin, 'ps', Math.abs(margin) < 0.005 ? 'The price covers everything and leaves nothing over.' : margin > 0 ? 'What is left can grow the company or go to shareholders.' : 'At this price the company cannot replace what it sells and cover its bills.', `${plus([price, -allIn], ps)} = ${ps(margin)}`),
  ] };
}

// ------------------------------------------------------------------------------------------------ standing still

export interface Upkeep { /** Boe a day. */ production: number; /** The part of it that is gone in a year without new wells. */ decline: number; /** Dollars of drilling for each new boe a day. */ perFlowing: number; ebitdax?: number }
/** What a producer has to spend to end the year where it started. */
export function standStill({ production, decline, perFlowing, ebitdax: x }: Upkeep): { lost: number; capital: number; left: number | null; part: number | null; steps: Working[] } {
  positive('This needs production and a cost for each new barrel above zero.', production, perFlowing);
  share('Decline is a share between 0% and 100%.', decline);
  const lost = production * decline, capital = (lost * perFlowing) / 1e6, left = x === undefined ? null : x - capital, part = x ? capital / x : null;
  return { lost, capital, left, part, steps: [
    work('Production lost in a year', lost, 'int', `After a year without new wells the company makes ${whole(lost)} boe a day less.`, `${whole(production)} * ${pct(decline)} = ${whole(lost)}`),
    work('Cost of standing still', capital, 'usdm', `Buying each of them back with new wells costs ${usd(perFlowing)}.`, `${num(lost / 1e6, 6)} * ${num(perFlowing)} = ${$(capital)}`),
    ...(left !== null ? [work('Left after standing still', left, 'usdm', Math.abs(left) < 0.05 ? 'Standing still takes everything the company earns, so nothing is left for interest, tax or shareholders.' : left > 0 ? `That takes ${about(part!)} of EBITDAX. What is left pays interest, tax and shareholders, or drills for growth.` : 'Standing still costs more than the company earns, so it shrinks or borrows.', `${plus([x!, -capital])} = ${$(left)}`)] : []),
  ] };
}
/** What each new boe a day really cost, counting the ones that only replaced the decline. */
export function capitalEfficiency({ spent, start, end, decline }: { /** Millions of drilling. */ spent: number; /** Boe a day at the start and the end of the year. */ start: number; end: number; decline: number }): { replaced: number; added: number; perFlowing: number; steps: Working[] } {
  positive('This needs spending and production above zero.', spent, start, end);
  share('Decline is a share between 0% and 100%.', decline);
  const replaced = start * decline, added = end - start + replaced;
  need(added > 0, 'Production fell by at least the whole decline, so the new wells added nothing.');
  const perFlowing = (spent * 1e6) / added;
  return { replaced, added, perFlowing, steps: [
    work('Production from new wells', added, 'int', `Production went from ${whole(start)} to ${whole(end)} boe a day. The old wells lost ${whole(replaced)} on the way, and new ones ${end > start ? 'made up for that too' : end === start ? 'made up for exactly that' : `made up for only ${whole(added)} of that`}.`, `${whole(end)} - ${whole(start)} + ${whole(replaced)} = ${whole(added)}`),
    work('Cost of each new boe a day', perFlowing, 'usd', 'Divide what was spent by all of it. The lower this is, the less it takes to stand still.', `${usd(spent * 1e6)} / ${whole(added)} = ${usd(perFlowing)}`),
  ] };
}

// ------------------------------------------------------------------------------------------------ comps

export interface EnergyPeer extends Trading { name: string; /** Oil as a share of boe. */ oil: number; decline: number }
export const PEER_COLUMNS: readonly { id: MeasureId; head: string; unit: Unit }[] = [
  { id: 'evEbitdax', head: 'EV / EBITDAX', unit: 'x' }, { id: 'evFlowing', head: 'EV / flowing boe', unit: 'usd' }, { id: 'evProved', head: 'EV / proved boe', unit: 'ps' }, { id: 'priceNav', head: 'Price / NAV', unit: 'x' }, { id: 'freeCashYield', head: 'Free cash yield', unit: 'pct' }, { id: 'debtEbitdax', head: 'Debt / EBITDAX', unit: 'x' },
];
/** Producers side by side, with the middle of the group on the last line. */
export function energyComps(peers: readonly EnergyPeer[]): { rows: { name: string; ev: number; values: Record<MeasureId, number | null> }[]; median: Record<MeasureId, number | null>; table: Block } {
  need(peers.length > 0, 'A comparison needs at least one producer.');
  const of = (id: MeasureId, m: Measure[]): number | null => m.find((x) => x.id === id)?.value ?? null, ids = PEER_COLUMNS.map((c) => c.id);
  const collect = (f: (id: MeasureId) => number | null) => Object.fromEntries(ids.map((id) => [id, f(id)])) as Record<MeasureId, number | null>;
  const rows = peers.map((p) => { const m = multiples(p); return { name: p.name, ev: m.ev, values: collect((id) => of(id, m.measures)) }; });
  const median = collect((id) => { const xs = rows.map((r) => r.values[id]).filter((x): x is number => x !== null); return xs.length ? statsOf(xs).median : null; });
  const write = (id: MeasureId, unit: Unit, x: number | null): string => (x === null ? (id === 'debtEbitdax' ? 'net cash' : 'none') : id === 'priceNav' ? times(x) : unit === 'usd' ? usd(x) : fmt(x, unit));
  return { rows, median, table: { type: 'table', head: ['', 'EV', 'Oil', ...PEER_COLUMNS.map((c) => c.head)], rows: [...rows.map((r, i) => [r.name, fmt(r.ev, 'usdm'), fmt(peers[i].oil, 'pct'), ...PEER_COLUMNS.map((c) => write(c.id, c.unit, r.values[c.id]))]), ['Median', '', '', ...PEER_COLUMNS.map((c) => write(c.id, c.unit, median[c.id]))]], totals: [peers.length] } };
}
/** A target valued at a group’s median. Each measure gives a different answer, and explaining the gap is the job. */
export function valueAt(target: Omit<EnergyPeer, 'equity' | 'price' | 'freeCash' | 'nav' | 'name'> & { shares: number }, median: Record<MeasureId, number | null>): { rows: { label: string; ev: number; perShare: number }[]; steps: Working[] } {
  positive('This needs a share count above zero.', target.shares);
  const rows = ([['evEbitdax', 'On EBITDAX', target.ebitdax, 1], ['evFlowing', 'On flowing barrels', target.production, 1e-6], ['evProved', 'On proved reserves', target.proved, 1]] as const).flatMap(([id, label, amount, scale]) => { const m = median[id]; return m === null ? [] : [{ id, label, m, amount, ev: m * amount * scale, perShare: (m * amount * scale - target.netDebt) / target.shares }]; });
  const owes = target.netDebt, less = (write: (x: number) => string): string => (owes ? ` ${owes > 0 ? '-' : '+'} ${write(Math.abs(owes))}` : ''), then = owes > 0 ? 'Take off net debt and divide by the shares.' : owes < 0 ? 'It has more cash than debt, so add the difference and divide by the shares.' : 'It has no net debt, so divide by the shares.';
  const says: Record<'evEbitdax' | 'evFlowing' | 'evProved', (r: (typeof rows)[number]) => [string, string]> = {
    evEbitdax: (r) => [`The group trades at ${a(times(r.m))} multiple of EBITDAX.`, `(${times(r.m).replace('x', '')} * ${$(r.amount)}${less($)}) / ${num(target.shares)}m = ${ps(r.perShare)}`],
    evFlowing: (r) => [`The group trades at ${usd(r.m)} for each boe a day, and the target makes ${whole(r.amount)}.`, `(${num(r.m)} * ${num(r.amount / 1e6, 6)}${less(num)}) / ${num(target.shares)} = ${ps(r.perShare)}`],
    evProved: (r) => [`The group trades at ${ps(r.m)} for each proved boe, and the target has ${mm(r.amount)}.`, `(${ps(r.m)} * ${num(r.amount)}${less(num)}) / ${num(target.shares)} = ${ps(r.perShare)}`],
  };
  return { rows: rows.map(({ label, ev, perShare }) => ({ label, ev, perShare })), steps: rows.map((r) => { const [words, math] = says[r.id](r); return work(r.label, r.perShare, 'ps', r.perShare < 0.005 && owes > 0 ? `${words} That makes the company worth ${$(r.ev)}, and it owes ${$(owes)}, so nothing is left for the shares.` : `${words} ${then}`, math); }) };
}

/** Made-up producers with plausible numbers, for practice. Cinder Mesa Energy is the one with a full NAV in nav.ts. */
export const PEERS: readonly EnergyPeer[] = [
  { name: 'Saddle Notch Petroleum', equity: 9600, netDebt: 1900, ebitdax: 2450, production: 215_000, proved: 980, price: 48, nav: 56, freeCash: 860, oil: 0.56, decline: 0.34 },
  { name: 'Harrow Draw Oil', equity: 4160, netDebt: 1500, ebitdax: 1420, production: 118_000, proved: 455, price: 26, nav: 36, freeCash: 450, oil: 0.62, decline: 0.38 },
  { name: 'Cinder Mesa Energy', equity: 1870, netDebt: 1380, ebitdax: 705, production: 70_000, proved: 265, price: 22, nav: 30.46, freeCash: 160, oil: 0.55, decline: 0.33 },
  { name: 'Lantern Fork Gas', equity: 6820, netDebt: 2300, ebitdax: 1750, production: 530_000, proved: 3100, price: 31, nav: 35, freeCash: 520, oil: 0.02, decline: 0.24 },
  { name: 'Copperleaf Basin Energy', equity: 1260, netDebt: 260, ebitdax: 610, production: 61_000, proved: 240, price: 14, nav: 21, freeCash: 175, oil: 0.41, decline: 0.18 },
];

/** Why a pipeline at ten times EBITDA and a producer at four can cost the same. Compare what is left after the spending that only stands still. */
export function afterUpkeep({ multiple, ebitda, upkeep }: { multiple: number; ebitda: number; /** Spending that only keeps the business where it is, in millions a year. */ upkeep: number }): { ev: number; left: number; multiple: number; steps: Working[] } {
  positive('This needs a multiple and EBITDA above zero.', multiple, ebitda);
  need(upkeep >= 0 && upkeep < ebitda, 'Upkeep has to be zero or more and leave something of EBITDA.');
  const ev = multiple * ebitda, left = ebitda - upkeep, real = ev / left;
  return { ev, left, multiple: real, steps: [
    work('Enterprise value', ev, 'usdm', `It trades at ${times(multiple)} its EBITDA.`, `${num(multiple)} * ${$(ebitda)} = ${$(ev)}`),
    work('EBITDA after upkeep', left, 'usdm', `It has to spend ${$(upkeep)} a year to stay where it is.`, `${plus([ebitda, -upkeep])} = ${$(left)}`),
    work('Multiple of what is left', real, 'x', upkeep / ebitda > 0.4 ? 'So much goes back in that the first multiple was never as cheap as it looked.' : upkeep / ebitda > 0.2 ? 'A good part of it goes back in, so this is the multiple to compare.' : 'Little has to go back in, so most of what it earns is really there.', `${$(ev)} / ${$(left)} = ${times(real)}`),
  ] };
}
