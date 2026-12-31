/**
 * Net asset value for a producer: the wells flowing today, the wells still to drill, anything else it owns, less head office, cleanup and debt, for each share.
 * It also works backward from the share price, to what oil price or how many wells the market is paying for.
 * There is no terminal value: the cash runs until the wells stop paying for good. Everything is before income tax. A year’s cash and a year’s new wells count at the end of the year unless you ask for the middle.
 */
import type { Block, ChartSpec, Rich } from '~/core/exercise';
import { bisect, sum } from '~/core/num';
import { $, pct } from '../events/words';
import { about, allFinite, annuity, growthFactor, need, num, plus, ps, times, work, type Working } from '../tvm';
import { area, NGL_OF_OIL, strip, valueWell, type Deck, type Prices, type Streams, type Well } from './well';
import { at, DAYS, howMany, MCF_PER_BOE, notBelow, nth, positive, share, wells, whole, years as span } from './units';

// ------------------------------------------------------------------------------------------------ inputs

/** One flat price, or one for each year. The last one carries on. */
export type ByYear = number | readonly number[];
export interface YearPrices { oil: ByYear; gas: ByYear; /** Left out: 30% of oil. */ ngl?: ByYear }

/** The wells flowing today, all together. Volumes are after royalty, the way US companies report them. */
export interface Base {
  /** Boe a day. */
  rate: number;
  /** Shares of those boe. They add up to 100%. */
  mix: Streams;
  /** Effective, for each year ahead. The last one carries on. */
  decline: readonly number[];
  /** Added to the benchmark, for a barrel or an mcf. */
  differential?: Partial<Streams>;
  /** Production and property tax, as a share of sales. */
  taxes: number;
  /** Dollars on each boe to run the wells and move what they make. */
  perBoe: number;
  /** Millions a year that do not move with volume. */
  yearly?: number;
}
/** Land with wells still to drill, all alike. */
export interface DrillArea {
  name: string;
  well: Well;
  locations: number;
  perYear: number;
  /** Years to wait before the first one. */
  begins?: number;
  /** The part of the value that counts, because some wells disappoint and some never get drilled. */
  keep: number;
  /** A discount rate of its own. Use it or the haircut, not both. */
  rate?: number;
}
export interface Producer {
  name: string;
  base: Base;
  areas: readonly DrillArea[];
  /** Pipelines, land beyond the plan, minerals. If the company owns the pipes its wells use, the wells have to pay for them above. */
  other?: readonly { name: string; value: number }[];
  /** What the hedges are worth today. Below zero when they lock in low prices. */
  hedges?: number;
  /** Head office, in millions a year, for so many years. */
  overhead: { yearly: number; years: number };
  /** Sealing the old wells one day, in today’s money. */
  plugging?: number;
  debt: number;
  cash: number;
  /** Diluted, in millions. */
  shares: number;
  /** What a share trades at. */
  price?: number;
}
export interface NavOptions { /** 10% unless you say. */ rate?: number; /** Count cash from the middle of each year. */ mid?: boolean }

const deck = (p: ByYear): Deck => (typeof p === 'number' ? p : strip(p));
const decks = (p: YearPrices): Prices => ({ oil: deck(p.oil), gas: deck(p.gas), ...(p.ngl === undefined ? {} : { ngl: deck(p.ngl) }) });
const listed = (p: ByYear | undefined): number => (typeof p === 'object' ? p.length : 0);
const inYear = (p: ByYear, year: number): number => (typeof p === 'number' ? p : at(p, year - 1));

function check(p: Producer): void {
  const b = p.base;
  need(allFinite(b.rate, b.perBoe) && b.rate >= 0 && b.perBoe >= 0, 'The wells flowing today need a rate and a cost of zero or more.');
  share('Mix, taxes and decline are shares between 0% and 100%.', b.mix.oil, b.mix.gas, b.mix.ngl, b.taxes, ...b.decline);
  need(Math.abs(b.mix.oil + b.mix.gas + b.mix.ngl - 1) < 1e-6, 'Oil, gas and NGLs have to add up to 100% of production.');
  need(b.decline.length > 0 && b.decline.every((d) => d > 0 && d < 1), 'Give the decline for at least one year, between 0% and 100%.');
  for (const a of p.areas) { positive('Every area needs wells to drill and a pace above zero.', a.locations, a.perYear); share('What counts of an area is a share between 0% and 100%.', a.keep); need(Number.isInteger(a.begins ?? 0) && (a.begins ?? 0) >= 0, 'An area begins after a whole number of years.'); }
  notBelow('Debt, cash, overhead and cleanup are zero or more.', p.debt, p.cash, p.overhead.yearly, p.overhead.years, p.plugging ?? 0);
  positive('This needs a share count above zero.', p.shares);
}

// ------------------------------------------------------------------------------------------------ the parts

export interface BaseYear { year: number; /** Boe a day, on average over the year. */ rate: number; /** Millions of boe. */ volume: number; /** Millions. */ sales: number; costs: number; cash: number; present: number }
/** Where the forecast of the flowing wells ends, if they still pay by then. */
const LONGEST = 80;
/** The flowing wells year by year. They run through a bad year when later ones make up for it, and stop after the year where the running total peaks, as one well does in well.ts. Wells that are worth less than nothing are shut today. */
export function runBase(b: Base, p: YearPrices, { rate = 0.1, mid = false }: NavOptions = {}): { rows: BaseYear[]; value: number; volume: number } {
  const all: BaseYear[] = [], d = b.differential ?? {};
  // Counted from the last stop, because a few dollars after decades of falling output are too small to show up in a running total.
  let start = b.rate, since = 0, stop = 0;
  for (let year = 1; year <= LONGEST; year++) {
    const falls = at(b.decline, year - 1), oil = inYear(p.oil, year), each = b.mix.oil * (oil + (d.oil ?? 0)) + b.mix.gas * MCF_PER_BOE * (inYear(p.gas, year) + (d.gas ?? 0)) + b.mix.ngl * ((p.ngl === undefined ? oil * NGL_OF_OIL : inYear(p.ngl, year)) + (d.ngl ?? 0));
    // Falling by the same share every day, a year’s average sits a little below halfway between its start and its end.
    const daily = (start * falls) / -Math.log1p(-falls), volume = (daily * DAYS) / 1e6, sales = volume * each, costs = Math.max(0, sales) * b.taxes + volume * b.perBoe + (b.yearly ?? 0), cash = sales - costs;
    all.push({ year, rate: daily, volume, sales, costs, cash, present: cash / growthFactor(rate, mid ? year - 0.5 : year) });
    since += cash; start *= 1 - falls;
    if (since > 0) { since = 0; stop = year; }
  }
  const rows = all.slice(0, stop), value = sum(rows.map((r) => r.present));
  return value > 0 ? { rows, value, volume: sum(rows.map((r) => r.volume)) } : { rows: [], value: 0, volume: 0 };
}

export interface AreaYear { year: number; wells: number; /** What one well is worth on the day it is drilled. */ each: number; /** All of them, today, after the haircut. */ present: number }
export interface AreaValue { name: string; /** The years in which wells are drilled. */ rows: AreaYear[]; locations: number; /** Fewer than all of them when a new well no longer earns the discount rate. */ drilled: number; keep: number; /** Years until the last one is drilled. */ years: number; /** Before and after the haircut. */ full: number; value: number }
/** The wells still to drill in one area, at the pace the rigs allow. In a year when a new well would not earn the discount rate none is drilled, and the places wait for a better one. */
export function runArea(a: DrillArea, p: YearPrices, { rate = 0.1, mid = false }: NavOptions = {}): AreaValue {
  const r = a.rate ?? rate, prices = decks(p), flat = 12 * Math.max(listed(p.oil), listed(p.gas), listed(p.ngl)), seen = new Map<number, number>(), rows: AreaYear[] = [];
  // Once the price list has run out, every later well is worth the same.
  const worth = (after: number): number => { const key = Math.min(after, flat); if (!seen.has(key)) seen.set(key, Math.max(0, valueWell(a.well, prices, { rate: r, after: key }).npv)); return seen.get(key)!; };
  let left = a.locations;
  for (let year = (a.begins ?? 0) + 1; left > 1e-9 && year <= 400; year++) {
    const count = Math.min(a.perYear, left), when = mid ? year - 0.5 : year, month = Math.round(when * 12), each = worth(month);
    if (each > 0) { rows.push({ year, wells: count, each, present: (count * each * a.keep) / growthFactor(r, when) }); left -= count; } else if (month >= flat) break;
  }
  const value = sum(rows.map((x) => x.present));
  return { name: a.name, rows, locations: a.locations, drilled: a.locations - left, keep: a.keep, years: rows.length ? rows[rows.length - 1].year : 0, full: a.keep ? value / a.keep : 0, value };
}

// ------------------------------------------------------------------------------------------------ adding it up

export interface NavParts { flowing: number; undrilled: number; other?: readonly { name: string; value: number }[]; hedges?: number; /** In today’s money, both as positive numbers. */ overhead: number; plugging?: number; /** Debt less cash. */ netDebt: number; shares: number; price?: number }
export interface NavSum {
  /** Everything it owns. */ assets: number;
  /** After head office and cleanup: what belongs to lenders and shareholders together. */ firm: number;
  equity: number; perShare: number;
  /** A share if no new well were ever drilled. */ flowingOnly: number;
  /** The share price over the value of a share. Null without a price, or when nothing is left for the shares. */ priceToNav: number | null;
  parts: { label: string; value: number }[]; chart: ChartSpec; steps: Working[];
}
/** The last page of every NAV: add what it owns, take off what it owes, divide by the shares. */
export function navFromParts({ flowing, undrilled, other = [], hedges = 0, overhead, plugging = 0, netDebt, shares, price }: NavParts): NavSum {
  need(allFinite(flowing, undrilled, hedges, netDebt, ...other.map((o) => o.value)), 'Every part has to be a number.');
  notBelow('Head office and cleanup are amounts of zero or more.', overhead, plugging);
  positive('This needs a share count above zero.', shares);
  const extra = sum(other.map((o) => o.value)) + hedges, assets = flowing + undrilled + extra, firm = assets - overhead - plugging, equity = firm - netDebt, perShare = equity / shares, flowingOnly = (equity - undrilled) / shares, more = other.length > 0 || hedges !== 0, owned = [flowing, ...(undrilled ? [undrilled] : []), ...other.map((o) => o.value), ...(hedges ? [hedges] : [])], priceToNav = price !== undefined && perShare > 0 ? price / perShare : null;
  const onDrilling = (): string => {
    if (Math.abs(perShare - flowingOnly) < 0.005) return ' None of this rests on new wells.';
    if (flowingOnly < 0.005) return ' Without new wells nothing would be left, so all of this rests on drilling that has not happened.';
    const part = 1 - flowingOnly / perShare;
    return ` Without a single new well it would be ${ps(flowingOnly)}, so ${Math.abs(part - 0.5) < 0.005 ? 'about half of this rests on drilling that has not happened' : part > 0.5 ? 'most of this rests on drilling that has not happened' : 'most of this does not need a new well'}.`;
  };
  const parts = [{ label: 'Flowing wells', value: flowing }, { label: 'Undrilled wells', value: undrilled }, ...other.map((o) => ({ label: o.name, value: o.value })), ...(hedges ? [{ label: 'Hedges', value: hedges }] : []), ...(overhead ? [{ label: 'Head office', value: -overhead }] : []), ...(plugging ? [{ label: 'Plugging the wells', value: -plugging }] : []), { label: 'Net debt', value: -netDebt }];
  return { assets, firm, equity, perShare, flowingOnly, priceToNav, parts, chart: { kind: 'waterfall', unit: 'usdm', steps: [...parts, { label: 'Worth to shareholders', value: equity, total: true }] }, steps: [
    work('Everything it owns', assets, 'usdm', undrilled ? `Add the flowing wells and the undrilled ones${more ? ', and the rest' : ''}.` : more ? 'Add the flowing wells and the rest. No new wells are counted.' : 'The flowing wells are all that is counted.', owned.length > 1 ? `${plus(owned)} = ${$(assets)}` : undefined),
    ...(overhead || plugging ? [work('Worth to lenders and shareholders', firm, 'usdm', `Take off ${overhead ? 'what head office will cost over the years' : ''}${overhead && plugging ? ', and ' : ''}${plugging ? 'the cost of sealing the wells at the end' : ''}. The wells’ own cash has not paid for ${overhead && plugging ? 'either' : 'that'}.`, `${plus([assets, ...(overhead ? [-overhead] : []), ...(plugging ? [-plugging] : [])])} = ${$(firm)}`)] : []),
    work('Worth to shareholders', equity, 'usdm', netDebt > 0 ? 'Lenders are paid first, so take off net debt.' : netDebt < 0 ? 'It has more cash than debt, so add the difference.' : 'It has no net debt, so all of it belongs to shareholders.', netDebt ? `${plus([firm, -netDebt])} = ${$(equity)}` : undefined),
    work('For each share', perShare, 'ps', `Divide by the diluted shares.${equity <= 0 ? ' Nothing is left for them on these numbers.' : onDrilling()}`, `${$(equity)} / ${num(shares)}m = ${ps(perShare)}`),
    ...(priceToNav !== null ? [work('Price to NAV', priceToNav, 'x', `The shares trade at ${ps(price!)}, so the market pays ${Math.abs(priceToNav - 1) < 0.005 ? 'about what this says they are worth' : `${priceToNav < 1 ? 'less' : 'more'} than this says they are worth. Find out what it assumes before calling the shares ${priceToNav < 1 ? 'cheap' : 'expensive'}`}.`, `${ps(price!)} / ${ps(perShare)} = ${times(priceToNav)}`)] : []),
  ] };
}

export interface Nav extends NavSum { base: ReturnType<typeof runBase>; areas: AreaValue[]; /** All of the undrilled wells, before and after haircuts. */ undrilledFull: number; undrilled: number; overhead: number; table: Block }
/** The whole net asset value at one set of prices. */
export function runNav(p: Producer, prices: YearPrices, o: NavOptions = {}): Nav {
  check(p);
  const { rate = 0.1, mid = false } = o, base = runBase(p.base, prices, o), areas = p.areas.map((a) => runArea(a, prices, o)), undrilled = sum(areas.map((a) => a.value)), undrilledFull = sum(areas.map((a) => a.full));
  const overhead = annuity(p.overhead.yearly, rate, p.overhead.years) * (mid ? growthFactor(rate, 0.5) : 1), n = navFromParts({ flowing: base.value, undrilled, other: p.other, hedges: p.hedges, overhead, plugging: p.plugging, netDebt: p.debt - p.cash, shares: p.shares, price: p.price });
  const each = (x: number): string => ps(x / p.shares);
  const steps: Working[] = [
    { ...work('Flowing wells', base.value, 'usdm', p.base.rate > 0 ? flowingWords(base.rows, rate) : 'No wells are flowing yet.'), show: baseTable(base.rows) },
    ...areas.map((a, i) => work(a.name, a.value, 'usdm', areaWords(a, p.areas[i], prices, rate), a.value > 0 && a.keep < 1 ? `${$(a.full)} * ${pct(a.keep)} = ${$(a.value)}` : undefined)),
    ...n.steps,
  ];
  return { ...n, base, areas, undrilledFull, undrilled, overhead, steps, table: { type: 'table', head: ['', 'Value', 'A share'], rows: [...n.parts.map((x) => [x.label, $(x.value), each(x.value)]), ['Worth to shareholders', $(n.equity), each(n.equity)]], totals: [n.parts.length] } };
}
/** The flowing wells in words: what they bring in, the bad years they run through, and when they stop. */
function flowingWords(rows: readonly BaseYear[], rate: number): string {
  if (!rows.length) return 'At this price the flowing wells do not pay for themselves.';
  const bad = (r: BaseYear): boolean => r.cash < -5e-4, lead = rows.findIndex((r) => !bad(r)), later = rows.slice(lead).filter(bad);
  const opens = lead ? `${lead === 1 ? 'In year 1' : `In the first ${span(lead)}`} the wells cost ${$(-sum(rows.slice(0, lead).map((r) => r.cash)))} more than they bring in. From year ${lead + 1} they pay again.` : `They bring in ${$(rows[0].cash)} next year after running costs, and their output fades from there.`;
  const dips = !later.length ? '' : later.length === 1 ? ` In year ${later[0].year} they cost ${$(-later[0].cash)} more than they bring in, and later years make up for it.` : ` In ${later.length} of the years after that they cost more than they bring in, and the better ones make up for it.`;
  return `${opens}${dips} Discount each year at ${pct(rate)}${rows.length < LONGEST ? `, until they stop paying after ${span(rows.length)}` : `. The forecast ends after ${span(LONGEST)}`}.`;
}
/** One area in words: how many wells, how far away the last one is, and what is taken off. */
function areaWords(a: AreaValue, { perYear, begins = 0, well, rate: own }: DrillArea, prices: YearPrices, rate: number): string {
  const wanted = own ?? rate, earn = wanted > 0 ? `earn ${pct(wanted)} a year` : 'earn back its cost';
  if (!a.drilled) {
    // Whether the well at least gives the money back, on its best start.
    const last = 12 * Math.max(listed(prices.oil), listed(prices.gas), listed(prices.ngl), begins + 1), back = Array.from({ length: last / 12 }, (_, i) => valueWell(well, decks(prices), { rate: 0, after: 12 * (i + 1) }).npv).some((x) => x > 0);
    return back ? `At this price a new well here earns back its cost, but not ${pct(wanted)} a year on top. So none is drilled.` : 'At this price a new well here does not earn back its cost, so none is drilled.';
  }
  const some = a.drilled < a.locations - 1e-9, idle = a.years - begins - a.rows.length, sole = howMany(a.drilled) === '1', wait = howMany(a.locations) === '1' ? 'it waits' : 'the places wait';
  const lead = some ? `${howMany(a.drilled)} of the ${wells(a.locations)} ${sole ? 'gets' : 'get'} drilled` : wells(a.locations);
  const early = idle <= 0 ? '' : begins ? ` The area opens in the ${nth(begins + 1)}, but a new well would not ${earn} until the ${nth(a.years)}, so ${wait}.` : ` Before that a new well would not ${earn}, so ${wait}.`;
  const pace = a.rows.length === 1 ? `${lead}${some ? sole ? ',' : ', all' : ', drilled'} in the ${nth(a.years)} year.${early}`
    : `${lead}, ${howMany(perYear)} a year${begins ? `, and the first ones in the ${nth(a.rows[0].year)} year` : ''}, so the last is ${span(a.years)} away.${idle > 0 ? ` In ${idle === 1 ? 'one of those years' : `${whole(idle)} of those years`} a new well would not ${earn}, so ${wait}.` : ''}`;
  return `${pace}${some ? ` After that a new well would not ${earn} any more.` : ''} ${sole ? 'It' : 'The first one'} is worth ${$(a.rows[0].each)} on the day it is drilled. ${a.keep < 1 ? `Count ${pct(a.keep)} of ${sole ? 'that' : 'the total'}, for wells that disappoint.` : 'Nothing is taken off for risk.'}`;
}
function baseTable(rows: readonly BaseYear[]): Extract<Block, { type: 'table' }> {
  const some = rows.slice(0, 6), rest = rows.slice(6), line = (label: string, of: (r: BaseYear) => number) => [label, ...some.map(of), ...(rest.length ? [sum(rest.map(of))] : []), sum(rows.map(of))];
  return { type: 'table', unit: 'usdm', head: ['', ...some.map((r) => `Year ${r.year}`), ...(rest.length ? ['Later'] : []), 'Total'], totals: [2], rows: [line('Sales', (r) => r.sales), line('Costs and taxes', (r) => -r.costs), line('Cash', (r) => r.cash), line('Worth today', (r) => r.present)] };
}

// ------------------------------------------------------------------------------------------------ working backward from the share price

export interface Implied {
  /** The market’s value for the whole company. */
  ev: number;
  /** What is left of that for the undrilled wells. */
  paid: number;
  /** As a share of what they are worth here. Null when they are worth nothing here. */
  part: number | null;
  /** How many of them that pays for, first drilled first, and how many years of drilling that is. */
  wells: number; of: number; years: number;
  /** The flat price that makes this NAV equal the share price: oil, or gas for a company that sells mostly gas. The other price stays as it is. Null when none does. */
  price: number | null; priced: 'oil' | 'gas';
  steps: Working[];
}
/** What someone has to believe to pay today’s share price. */
export function impliedByPrice(p: Producer, prices: YearPrices, o: NavOptions = {}): Implied {
  need(p.price !== undefined && p.price > 0, 'This works backward from a share price, so it needs one.');
  const n = runNav(p, prices, o), ev = p.price! * p.shares + p.debt - p.cash, paid = ev - (n.firm - n.undrilled), of = sum(n.areas.map((a) => a.drilled)), last = Math.max(0, ...n.areas.map((a) => a.years));
  let left = Math.max(0, paid), count = 0, years = 0;
  for (let year = 1; year <= last && left > 1e-9; year++) {
    const now = n.areas.flatMap((a) => a.rows.filter((r) => r.year === year)), value = sum(now.map((r) => r.present)), part = value > left ? left / value : 1;
    if (!now.length) continue;
    count += part * sum(now.map((r) => r.wells)); years += part; left -= part * value;
  }
  const priced = p.base.mix.gas > 0.5 ? 'gas' : 'oil', gap = (x: number): number => runNav(p, { ...prices, [priced]: x }, o).perShare - p.price!, price = bisect(gap, 0, priced === 'oil' ? 300 : 50, 40), part = n.undrilled > 0 ? paid / n.undrilled : null, name = priced === 'oil' ? 'Oil' : 'Gas';
  // A part of a well is written with one decimal, so that the number and the sentence say the same. From a hundred on only whole wells count.
  const paidFor = count >= 100 ? Math.floor(count + 1e-9) : count, even = Math.abs(paidFor - Math.round(paidFor)) < 0.05, shown = even ? whole(paidFor) : num(paidFor, 1), one = whole(of) === '1', all = one ? 'the only well' : `all ${wells(of)}`, rest = n.firm - n.undrilled;
  // With no price of their own, NGLs follow oil.
  const follow = priced === 'oil' && prices.ngl === undefined && (p.base.mix.ngl > 0 || p.areas.some((a) => (a.well.processing?.yield ?? 0) > 0));
  const beyond = !p.areas.length ? work('Beyond what this NAV counts', paid, 'usdm', `Take off everything in the NAV: the flowing wells and whatever else it owns, less head office and cleanup. There are no wells to drill here. ${Math.abs(paid) < 0.05 ? 'The market pays exactly that.' : paid < 0 ? 'The market pays less than that, so it expects a lower price, or less from these wells.' : 'The market pays more than that, so it expects a higher price, or something that is not in this NAV.'}`, `${$(ev)} - ${rest < 0 ? `(${$(rest)})` : $(rest)} = ${$(paid)}`)
    : work('Left for undrilled wells', paid, 'usdm', `Take off everything else in the NAV: the flowing wells and whatever else it owns, less head office and cleanup.${paid <= 0 ? ' Nothing is left, so on these prices the undrilled wells come for free.' : part === null ? ' This NAV puts nothing on new wells, so the market expects a higher price or better wells.' : ''}`, `${$(ev)} - ${rest < 0 ? `(${$(rest)})` : $(rest)} = ${$(paid)}`);
  return { ev, paid, part, wells: count, of, years, price, priced, steps: [
    work('What the market says the company is worth', ev, 'usdm', 'Multiply the share price by the shares and add net debt.', `${ps(p.price!)} * ${num(p.shares)}m + ${$(p.debt)} - ${$(p.cash)} = ${$(ev)}`),
    beyond,
    ...(paid > 0 && part !== null ? [work('Wells the market pays for', paidFor, even ? 'int' : 'num', Math.abs(part - 1) < 0.0005 ? `This NAV puts ${$(n.undrilled)} on ${all}, and the market pays the same. It expects about what this NAV does.` : part > 1 ? `This NAV puts ${$(n.undrilled)} on ${all}. The market pays more than that, so it expects ${one ? 'a better well, more of them,' : 'better wells, more of them,'} or a higher price.` : `This NAV puts ${$(n.undrilled)} on ${one ? all : wells(of)}. The market pays ${about(part)} of that, ${count < 1 - 1e-9 ? `which does not cover ${one ? 'it' : 'the first well'}` : `which covers the first ${shown === '1' ? 'one' : shown}${years >= 0.05 ? `, or ${span(years)} of drilling` : ''}`}.`)] : []),
    ...(price !== null ? [work(`${name} price in the shares`, price, priced === 'oil' ? 'bbl' : 'mcf', `${part === null || Math.abs(part - 1) < 0.0005 ? '' : 'The other way to close the gap is the price. '}With ${priced} at ${ps(price)} for good${follow ? ', NGLs moving with it' : ''} and everything else the same, this NAV comes out at the share price.`)] : []),
  ] };
}

/** The same question on the back of an envelope: what oil price, or how much less for undrilled wells, would close the gap on its own. All of it is for one share. */
export function closeTheGap({ nav, price, oil, perDollar, undrilled }: { nav: number; price: number; /** The oil price in the NAV. */ oil: number; /** What a dollar on oil does to the NAV. */ perDollar: number; /** How much of the NAV is undrilled wells. */ undrilled?: number }): { gap: number; ratio: number; /** Below zero when no oil price explains the gap. */ oil: number; undrilled: number | null; steps: Working[] } {
  positive('This needs a NAV, a share price, an oil price and what a dollar on oil is worth, all above zero.', nav, price, oil, perDollar);
  notBelow('What undrilled wells are worth is zero or more.', undrilled ?? 0);
  const gap = nav - price, implied = oil - gap / perDollar, left = undrilled === undefined ? null : undrilled - gap, even = Math.abs(gap) < 0.005;
  return { gap, ratio: price / nav, oil: implied, undrilled: left, steps: [
    work('The gap', gap, 'ps', `The shares trade at ${times(price / nav)} NAV. ${even ? 'The price and the model agree, so there is nothing to explain.' : gap > 0 ? 'Someone who pays this price believes something worse than the model does.' : 'Someone who pays this price believes something better than the model does.'}`, `${ps(nav)} - ${ps(price)} = ${ps(gap)}`),
    ...(even ? [] : [work('Oil price that closes it', implied, 'bbl', `Each dollar on oil moves the NAV by ${ps(perDollar)}. ${implied >= 0 ? 'So this is the price that explains the whole gap, if it lasts for good.' : 'Oil does not stay below zero for long, so oil alone cannot explain the gap.'}`, `${ps(oil)} - ${gap < 0 ? `(${ps(gap)})` : ps(gap)} / ${num(perDollar)} = ${ps(implied)}`)]),
    ...(left !== null && gap > 0 && !even ? [work('Undrilled wells that close it', left, 'ps', left > 0 ? `Or leave oil alone and believe less in the drilling. The model counts ${ps(undrilled!)} a share for undrilled wells, and this is what the market would be counting.` : left > -0.005 ? 'Giving the undrilled wells no value at all closes the gap exactly.' : 'Giving the undrilled wells no value at all would not close the gap, so something else is wrong as well.', `${ps(undrilled!)} - ${ps(gap)} = ${ps(left)}`)] : []),
  ] };
}

// ------------------------------------------------------------------------------------------------ tables

/** NAV per share over oil prices and discount rates. */
export function navGrid(p: Producer, prices: YearPrices, oils: readonly number[], rates: readonly number[], o: NavOptions = {}): { values: number[][]; chart: ChartSpec } {
  const values = oils.map((oil) => rates.map((rate) => runNav(p, { ...prices, oil }, { ...o, rate }).perShare)), row = oils.indexOf(typeof prices.oil === 'number' ? prices.oil : NaN), col = rates.indexOf(o.rate ?? 0.1);
  return { values, chart: { kind: 'heat', title: 'Value of a share', rows: [...oils], cols: [...rates], values, unit: 'ps', rowUnit: 'bbl', colUnit: 'pct', rowLabel: 'Oil price', colLabel: 'Discount rate', at: row >= 0 && col >= 0 ? [row, col] : undefined } };
}

/** A list of places to drill, when each one is worth the same on its day: how much the waiting takes off. */
export function inventory({ locations, perYear, each, rate = 0.1, keep = 1 }: { locations: number; perYear: number; /** Millions, on the day it is drilled. */ each: number; rate?: number; keep?: number }): { years: number; value: number; /** If all of them could be drilled today. */ today: number; rows: { year: number; wells: number; present: number }[]; steps: Working[] } {
  positive('This needs places to drill, a pace and a value above zero.', locations, perYear, each);
  share('What counts is a share between 0% and 100%.', keep);
  const count = Math.ceil(locations / perYear - 1e-9), rows = Array.from({ length: count }, (_, i) => { const wells = Math.min(perYear, locations - i * perYear); return { year: i + 1, wells, present: (wells * each) / growthFactor(rate, i + 1) }; }), full = sum(rows.map((r) => r.present)), today = locations * each, last = locations - (count - 1) * perYear, even = Math.abs(last - perYear) < 1e-9, one = count === 1, sole = howMany(locations) === '1', a = Math.min(perYear, locations) * each, now = sole ? 'if it could be drilled today' : 'if they could all be drilled today';
  const goesOn = one ? 'The wait is one year.' : even ? `That goes on for ${span(count)}.` : `That goes on for ${span(count - 1)}, and the last ${howMany(last) === '1' ? 'well follows' : `${wells(last)} follow`} in the ${nth(count)}.`;
  return { years: count, value: full * keep, today, rows, steps: [
    work('A year of drilling', a, 'usdm', `It drills ${!one ? `${wells(perYear)} a year, and each adds` : sole ? 'the only well in the first year, and it adds' : `all ${wells(locations)} in the first year, and each adds`} ${$(each)} on the day it is drilled.`, `${howMany(Math.min(perYear, locations))} * ${$(each)} = ${$(a)}`),
    work('Worth today', full, 'usdm', `${goesOn} ${rate ? `Discounted at ${pct(rate)}, it is worth ${about(full / today)} of the ${$(today)} it would be ${now}.` : `At a rate of 0% waiting costs nothing, so it is worth as much as ${now}.`}`, one ? rate ? `${$(a)} / (1 + ${pct(rate)}) = ${$(full)}` : undefined : even ? rate ? `${$(a)} * (1 - 1 / (1 + ${pct(rate)})^${count}) / ${pct(rate)} = ${$(full)}` : `${$(a)} * ${count} = ${$(full)}` : undefined),
    ...(keep < 1 ? [work('After the haircut', full * keep, 'usdm', `Count ${pct(keep)}, because some wells disappoint and some never get drilled.`, `${$(full)} * ${pct(keep)} = ${$(full * keep)}`)] : []),
  ] };
}

/** Why a producer’s value moves more than the oil price, and its shares more again. Wells that lose money on every barrel get shut, so they are worth nothing and not less, and shareholders cannot lose more than all they have. */
export function priceLever({ kept, cost, wells, debt, move }: { /** Dollars a barrel after royalty and production tax. */ kept: number; /** Dollars a barrel to drill and run the wells. */ cost: number; /** What the wells are worth today, in millions. */ wells: number; debt: number; /** The change in price, as a fraction. */ move: number }): { margin: number; wells: number; shares: number | null; after: { kept: number; margin: number; wells: number; equity: number; /** What the lenders do not get back out of the wells. */ short: number }; steps: Working[] } {
  need(allFinite(kept, cost, wells, debt, move) && kept > cost && cost >= 0 && wells > 0, 'A barrel has to leave something after its costs for this to mean anything.');
  const margin = kept - cost, then = kept * (1 + move), next = then - cost, change = next / margin - 1, shut = next <= 0, value = shut ? 0 : wells * (1 + change), equity = wells - debt, later = Math.max(0, value - debt), short = Math.max(0, debt - value), shares = equity > 0 ? later / equity - 1 : null, still = ps(next) === ps(margin);
  return { margin: change, wells: value / wells - 1, shares, after: { kept: then, margin: next, wells: value, equity: later, short }, steps: [
    work('Change in the margin', change, 'pct', still ? `The price does not move and the cost stays at ${ps(cost)} a barrel, so the margin stays at ${ps(margin)}.` : `What the company keeps goes from ${ps(kept)} to ${ps(then)} a barrel. The cost stays at ${ps(cost)}, so the margin ${change < 0 ? 'falls' : 'rises'} from ${ps(margin)} to ${ps(next)}.`, `${ps(next)} / ${ps(margin)} - 1 = ${pct(change)}`),
    shut ? work('Value of the wells', value, 'usdm', 'A barrel leaves nothing any more, so the wells get shut. That makes them worth nothing, and not less than nothing.') : work('Value of the wells', value, 'usdm', still ? 'The margin is the same, so the wells are worth what they were.' : 'If the new price lasts, the value of the wells moves with the margin.', `${$(wells)} * ${change < 0 ? `(1 - ${pct(-change)})` : `(1 + ${pct(change)})`} = ${$(value)}`),
    ...(shares === null ? [] : [work('Change for shareholders', shares, 'pct', `The debt stays at ${$(debt)}. ${short > 0 ? `That is ${$(short)} more than the wells are worth now, so the lenders are short and nothing is left for shareholders.` : still ? `${$(equity)} is left for shareholders, as before.` : `What is left for shareholders goes from ${$(equity)} to ${$(later)}.`}`, `${$(later)} / ${$(equity)} - 1 = ${pct(shares)}`)]),
  ] };
}

// ------------------------------------------------------------------------------------------------ made-up producers

/** Two made-up producers for lessons and models. The wells come from `AREAS` in well.ts. */
export const PRODUCERS: readonly Producer[] = [
  {
    name: 'Cinder Mesa Energy',
    base: { rate: 70_000, mix: { oil: 0.55, gas: 0.23, ngl: 0.22 }, decline: [0.33, 0.25, 0.2, 0.16, 0.13, 0.11, 0.1], differential: { oil: -1.5, gas: -1.25 }, taxes: 0.07, perBoe: 11.5, yearly: 25 },
    areas: [
      { name: 'Delaware land', well: area('delaware').well, locations: 320, perYear: 40, keep: 0.75 },
      { name: 'Midland land', well: area('midland').well, locations: 180, perYear: 30, begins: 1, keep: 0.7 },
    ],
    other: [{ name: 'Gathering pipes', value: 180 }], hedges: 40, overhead: { yearly: 55, years: 20 }, plugging: 60, debt: 1500, cash: 120, shares: 85, price: 22,
  },
  {
    name: 'Tallow Creek Gas',
    base: { rate: 90_000, mix: { oil: 0, gas: 1, ngl: 0 }, decline: [0.28, 0.21, 0.17, 0.14, 0.12, 0.1], differential: { gas: -0.45 }, taxes: 0.035, perBoe: 5.4, yearly: 20 },
    areas: [
      { name: 'Haynesville land', well: { ...area('haynesville').well, working: 0.9 }, locations: 150, perYear: 18, keep: 0.75 },
      { name: 'Appalachia land', well: area('appalachia').well, locations: 220, perYear: 20, begins: 2, keep: 0.6 },
    ],
    hedges: -25, overhead: { yearly: 40, years: 20 }, plugging: 45, debt: 700, cash: 60, shares: 35, price: 13,
  },
];
