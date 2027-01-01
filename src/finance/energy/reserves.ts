/**
 * What is in the ground: the classes of reserves, what each is worth at 10%, how a price moves them, and the SEC’s rules in plain words.
 * Reserves are in millions of barrels of oil equivalent, after royalty, the way US companies report them. Money is in millions. Cash counts at the end of each year.
 */
import type { Block, Rich } from '~/core/exercise';
import { bisect, sum } from '~/core/num';
import { list } from '~/core/fmt';
import { $, pct } from '../events/words';
import { about, allFinite, discountTable, need, npv, num, plus, ps, times, work, type Working } from '../tvm';
import { mm, notBelow, positive, share, wells, whole, years as span } from './units';

// ------------------------------------------------------------------------------------------------ the classes

export type CategoryId = 'pdp' | 'pdnp' | 'pud' | 'probable' | 'possible';
export interface Category {
  id: CategoryId;
  /** "PDP". */
  short: string;
  name: string;
  proved: boolean;
  what: Rich;
  /** The part of its value at 10% that a buyer might count. Judgment, and it moves with the market. */
  keep: number;
}
export const CATEGORIES: readonly Category[] = [
  { id: 'pdp', short: 'PDP', name: 'Proved developed producing', proved: true, keep: 1, what: 'The well is drilled and flowing. Nothing is left to spend and the cash comes in today.' },
  { id: 'pdnp', short: 'PDNP', name: 'Proved developed nonproducing', proved: true, keep: 0.8, what: 'The well is there and does not flow yet. It needs a small job first, such as opening another layer of rock.' },
  { id: 'pud', short: 'PUD', name: 'Proved undeveloped', proved: true, keep: 0.6, what: 'The oil is reasonably certain and the well is not drilled. Somebody still has to pay for it.' },
  { id: 'probable', short: 'Probable', name: 'Probable', proved: false, keep: 0.2, what: 'More likely than not. Together with proved, there is about an even chance of getting at least this much.' },
  { id: 'possible', short: 'Possible', name: 'Possible', proved: false, keep: 0.05, what: 'Less likely than not. All three together have about a one in ten chance of being reached.' },
];
export const categoryOf = (id: CategoryId): Category => CATEGORIES.find((c) => c.id === id)!;

/** The rules behind a reserve report, in words. From SEC Regulation S-X, Rule 4-10. */
export const RULES: readonly { id: string; name: string; rule: Rich; why: Rich }[] = [
  { id: 'price', name: 'The price', rule: 'Use the average of the prices on the first day of each month over the past twelve months, and hold it flat forever. A price fixed by a contract counts as it is.', why: 'Every company uses the same price, so nobody can pick a good day. The cost is that it looks backward.' },
  { id: 'five-years', name: 'Five years for undrilled wells', rule: 'An undrilled location counts as proved only if the company has adopted a plan to drill it within five years, unless there is a special reason it takes longer.', why: 'It keeps wells off the list that nobody has the money to drill.' },
  { id: 'pays', name: 'It has to pay', rule: 'Barrels count only if getting them earns back what it costs at that price.', why: 'This is why a lower price takes barrels away while the rock stays the same.' },
  { id: 'ten', name: 'Ten percent', rule: 'Discount the future cash at 10% a year. Before income tax people call it PV-10. After income tax it is the standardized measure in the notes to the accounts.', why: 'One rate for everybody makes companies easy to compare. It says nothing about what a buyer would pay.' },
];

/** The SEC price: a plain average of twelve prices, one for the first day of each month. */
export function secPrice(firsts: readonly number[]): { price: number; steps: Working[] } {
  need(firsts.length === 12 && allFinite(...firsts), 'The average needs twelve prices, one for the first day of each month.');
  const price = sum(firsts) / 12, now = firsts[11], gap = price - now;
  return { price, steps: [work('SEC price', price, 'bbl', `Add up the prices on the first day of each of the past twelve months and divide by twelve.${Math.abs(gap) < 0.005 ? '' : ` The latest one is ${ps(now)}, so the report uses a price that is ${ps(Math.abs(gap))} too ${gap > 0 ? 'high' : 'low'} for today.`}`, `${ps(sum(firsts))} / 12 = ${ps(price)}`)] };
}
/** How many undrilled wells can count as proved: only the ones there is a plan and money for. */
export function fiveYearRule({ locations, perYear, years = 5 }: { locations: number; perYear: number; years?: number }): { counted: number; left: number; steps: Working[] } {
  notBelow('Locations, wells a year and years are zero or more.', locations, perYear, years);
  need([locations, perYear, years].every(Number.isInteger), 'Locations, wells a year and years are whole numbers.');
  const room = perYear * years, counted = Math.min(locations, room), left = locations - counted;
  return { counted, left, steps: [
    work('Can be drilled in time', room, 'int', `The plan drills ${wells(perYear)} a year, and the rule looks ${span(years)} ahead.`, `${whole(perYear)} * ${num(years)} = ${whole(room)}`),
    work('Counted as proved', counted, 'int', left > 0 ? `The other ${left === 1 ? 'one stays' : `${whole(left)} stay`} out. The rock may be just as good, but no money stands behind ${left === 1 ? 'it' : 'them'}.` : 'All of them fit inside the plan, so all of them can count.', left > 0 ? `${whole(locations)} - ${whole(left)} = ${whole(counted)}` : undefined),
  ] };
}

// ------------------------------------------------------------------------------------------------ cash into value

/** PV-10 from yearly cash, the first of it a year from now. */
export function pvTen(cash: readonly number[], rate = 0.1): { value: number; total: number; steps: Working[] } {
  need(cash.length > 0 && allFinite(...cash), 'Give the cash for at least one year.');
  const { rows, total: value } = discountTable(rate, [0, ...cash]), total = sum(cash), y = rows.slice(1);
  return { value, total, steps: [{ ...work(rate === 0.1 ? 'PV-10' : 'Present value', value, 'usdm', `The wells bring in ${$(total)} in all, after their own costs and before income tax. Discount each year at ${pct(rate)} and add up the results.`, cash.length <= 6 ? `${plus(y.map((r) => r.value))} = ${$(value)}` : undefined), show: { type: 'table', head: ['Year', 'Cash', 'Worth today'], rows: y.map((r) => [String(r.t), $(r.flow), $(r.value)]) } }] };
}
/** The standardized measure: the same sum after the income tax on each year’s cash. */
export function standardizedMeasure({ cash, tax }: { cash: readonly number[]; /** Income tax in each of those years. */ tax: readonly number[] }): { value: number; pv10: number; steps: Working[] } {
  need(tax.length === cash.length, 'Give the income tax for each year of cash.');
  const pv10 = pvTen(cash).value, off = npv(0.1, [0, ...tax]), value = pv10 - off;
  return { value, pv10, steps: [work('PV-10', pv10, 'usdm', 'Start with the value at 10% before income tax.'), work('Standardized measure', value, 'usdm', 'Take off the income tax, discounted at the same 10%. This is the number in the notes to the accounts.', `${plus([pv10, -off])} = ${$(value)}`)] };
}
/** Cash that shrinks by the same share every year until nothing is left: divide the first year by the discount rate plus the decline. */
export function fading({ first, decline, rate = 0.1 }: { /** Cash over the next year. */ first: number; /** Effective, per year. */ decline: number; rate?: number }): { value: number; steps: Working[] } {
  need(allFinite(first, decline, rate) && decline >= 0 && decline < 1, 'The decline is a share from 0% to below 100%.');
  need(rate + decline > 0, 'The rate and the decline together have to be above zero.');
  const value = first / (rate + decline);
  return { value, steps: [work('Worth today', value, 'usdm', decline ? `The cash shrinks ${pct(decline)} a year for good. Divide the first year by the discount rate plus the decline.` : 'The cash stays the same for good. Divide a year of it by the discount rate.', `${$(first)} / (${pct(rate)} + ${pct(decline)}) = ${$(value)}`)] };
}

/** What a buyer would count of each class. Use a haircut or a higher discount rate, and never both on the same barrels. A class worth less than nothing counts for nothing, because nobody has to go on with it. */
export function haircut(parts: readonly { category: CategoryId; value: number; keep?: number }[]): { rows: { category: Category; value: number; keep: number; counted: number }[]; value: number; counted: number; steps: Working[] } {
  need(parts.length > 0 && allFinite(...parts.map((p) => p.value)), 'Give the value of at least one class.');
  share('What a buyer counts is a share between 0% and 100%.', ...parts.map((p) => p.keep ?? 1));
  const rows = parts.map((p) => { const category = categoryOf(p.category), keep = p.keep ?? category.keep; return { category, value: p.value, keep, counted: Math.max(0, p.value) * keep }; }), value = sum(rows.map((r) => r.value)), counted = sum(rows.map((r) => r.counted));
  return { rows, value, counted, steps: [
    ...rows.map((r) => r.value < 0 ? work(r.category.short, r.counted, 'usdm', `These would lose ${$(-r.value)}. Nobody has to go on with them, so they count for nothing.`)
      : work(r.category.short, r.counted, 'usdm', r.keep < 1 ? `Count ${pct(r.keep)}. ${r.category.what}` : r.category.id === 'pdp' ? 'These are flowing, so they count in full.' : `Count all of it. ${r.category.what}`, `${$(r.value)} * ${pct(r.keep)} = ${$(r.counted)}`)),
    work('What to pay for', counted, 'usdm', `Add them up. The report itself says ${Math.abs(value - counted) < 1e-9 ? 'the same' : `${$(value)}, ${value > counted ? 'as if every well were certain to be paid for, drilled on time and good' : 'because it also counts the wells that would lose money'}`}.`, rows.length > 1 ? `${plus(rows.map((r) => r.counted))} = ${$(counted)}` : undefined),
  ] };
}
/** The discount rate that takes as much off a stream of cash as a haircut does. */
export function rateLikeHaircut(flows: readonly number[], keep: number, rate = 0.1): number | null {
  share('What a buyer counts is a share between 0% and 100%.', keep);
  const want = keep * npv(rate, flows);
  return bisect((r) => npv(r, flows) - want, rate, 3);
}

// ------------------------------------------------------------------------------------------------ a reserve report at any price

/** Wells of one class, taken together. */
export interface Group {
  category: CategoryId;
  /** Barrels over the first year they flow, in millions of boe. */
  first: number;
  /** Effective, per year. */
  decline: number;
  /** Years from now until they start. Zero for wells flowing today. */
  starts?: number;
  /** Drilling, paid at the point they start. */
  cost?: number;
  /** The part of the oil price the company gets for a boe, after location, quality, a mix with gas in it, and production tax. */
  keeps: number;
  /** Dollars on each boe, for costs that move with volume. */
  perBoe: number;
  /** Millions a year, for costs that do not. */
  yearly: number;
}
export interface GroupValue { category: Category; /** Whether the barrels earn back what they cost at this price. */ counts: boolean; volume: number; /** From start to end of production. */ years: number; /** Cash before discounting, after drilling. */ cash: number; value: number; /** Year by year, today first. */ flows: number[] }

/** One class at one price. Wells stop in the year they stop paying, and undrilled ones that never earn back their cost drop out. */
export function valueGroup(g: Group, price: number, rate = 0.1): GroupValue {
  positive('A class of reserves needs production and a share of the price above zero.', g.first, g.keeps);
  notBelow('Costs, prices and waiting are zero or more.', g.perBoe, g.yearly, g.cost ?? 0, g.starts ?? 0, price);
  need(g.decline > 0 && g.decline < 1 && Number.isInteger(g.starts ?? 0), 'A class needs a yearly decline between 0% and 100%, and a start in whole years.');
  const starts = g.starts ?? 0, margin = price * g.keeps - g.perBoe, flows = Array.from({ length: starts + 1 }, (_, i) => (i === starts ? -(g.cost ?? 0) : 0));
  let volume = 0, year = 0;
  for (let made = g.first; year < 100; year++, made *= 1 - g.decline) { const cash = made * margin - g.yearly; if (cash <= 0) break; flows.push(cash); volume += made; }
  const cash = sum(flows), counts = year > 0 && cash > 0;
  return { category: categoryOf(g.category), counts, volume: counts ? volume : 0, years: counts ? year : 0, cash: counts ? cash : 0, value: counts ? npv(rate, flows) : 0, flows: counts ? flows : [0] };
}
export interface ReserveReport { price: number; rows: GroupValue[]; /** Millions of boe, and value at 10%, of the three proved classes. */ proved: number; pv10: number; /** The part of proved that is flowing or needs little to flow. */ developed: number; steps: Working[]; table: Block }
export function reserveReport(groups: readonly Group[], price: number, rate = 0.1): ReserveReport {
  need(groups.length > 0, 'A report needs at least one class of reserves.');
  const rows = groups.map((g) => valueGroup(g, price, rate)), sure = rows.filter((r) => r.category.proved), proved = sum(sure.map((r) => r.volume)), pv10 = sum(sure.map((r) => r.value)), ready = sum(sure.filter((r) => r.category.id !== 'pud').map((r) => r.volume)), developed = proved ? ready / proved : 0;
  return { price, rows, proved, pv10, developed, table: { type: 'table', head: ['', 'Reserves', 'Runs for', 'Cash', `Worth at ${pct(rate)}`], rows: rows.map((r) => [r.category.short, mm(r.volume), span(r.years), $(r.cash), $(r.value)]) }, steps: [
    ...rows.map((r) => work(r.category.short, r.value, 'usdm', r.counts ? `${mm(r.volume)} that bring in ${$(r.cash)} over ${span(r.years)}, after every cost.` : `At ${ps(price)} these barrels do not earn back what they cost, so they do not count.`)),
    work('Proved reserves', proved, 'mmboe', !sure.length ? 'There is no proved class in this report.' : `Add up the proved classes. ${!proved ? 'None of them pays at this price.' : ready <= 0 ? 'All of these barrels still need new wells.' : proved - ready < 1e-9 ? 'None of these barrels needs a new well.' : `${about(developed)} of these barrels need no new wells.`}`, sure.length > 1 ? `${plus(sure.map((r) => r.volume), (x) => num(x))} = ${num(proved)}` : undefined),
    work(rate === 0.1 ? 'PV-10' : 'Value of proved', pv10, 'usdm', sure.length ? 'Add up what they are worth. Probable and possible barrels stay out of this number.' : 'Probable and possible barrels stay out of this number, so nothing is left to count.', sure.length > 1 ? `${plus(sure.map((r) => r.value))} = ${$(pv10)}` : undefined),
  ] };
}
export interface Move { category: Category; before: GroupValue; after: GroupValue; /** As fractions. Null when there was nothing before. */ volume: number | null; /** Null as well when it was worth less than nothing before, because a change cannot be a share of that. */ value: number | null; why: Rich }
/** What a new price does to every class. The closer a class is to not paying, the harder it is hit. */
export function priceMove(groups: readonly Group[], from: number, to: number, rate = 0.1): { rows: Move[]; before: ReserveReport; after: ReserveReport; say: Rich } {
  const before = reserveReport(groups, from, rate), after = reserveReport(groups, to, rate), change = (a: number, b: number) => (a > 0 ? b / a - 1 : null), down = to < from;
  const rows = before.rows.map((b, i): Move => {
    const a = after.rows[i], id = b.category.id, gone = b.counts && !a.counts, back = !b.counts && a.counts, moved = Math.abs(b.years - a.years);
    const why = !b.counts && !a.counts ? 'It does not pay at either price.' : gone ? 'It no longer earns back what it costs, so all of it drops out.' : back ? 'It earns back its cost at the new price, so it comes onto the list.'
      : from === to ? 'The price did not move.' : a.value < 0 ? `It still earns back its cost, but not ${pct(rate)} a year on top, so a buyer would give nothing for it.` : id === 'pdp' || id === 'pdnp' ? `Each barrel leaves ${down ? 'less' : 'more'}${moved ? `, and the wells stop paying ${span(moved)} ${down ? 'sooner' : 'later'}` : ''}.` : `Each barrel leaves ${down ? 'less' : 'more'} and the cost of drilling stays the same, so ${down ? 'the loss' : 'the gain'} lands on what was left after it.`;
    return { category: b.category, before: b, after: a, volume: change(b.volume, a.volume), value: change(b.value, a.value), why };
  });
  const price = to / from - 1, value = change(before.pv10, after.pv10), worth = rate === 0.1 ? 'PV-10' : 'value of proved';
  const barrels = Math.abs(after.proved - before.proved) < 0.005 ? `Proved reserves stay at ${mm(before.proved)}` : `Proved reserves go from ${mm(before.proved)} to ${mm(after.proved)}`;
  // Wells that earn back their cost and still lose at 10% count as barrels and take value off, so a class that joins or leaves the list can turn the total the other way.
  const why = value !== null && Math.abs(value - price) < 1e-9 ? 'The wells that count have no costs here, so the value moves exactly with the price.' : value !== null && price * value > 0 && Math.abs(value) > Math.abs(price) ? 'Costs do not move with the price, so value moves more.' : `Wells that earn back their cost, but not ${pct(rate)} a year on top, count as barrels and take value away. That is why the total can go its own way when they join the list or leave it.`;
  return { rows, before, after, say: from === to ? 'The price did not move, so there is no change to compare.'
    : !before.proved && !after.proved ? 'No proved class pays at either price, so there are no proved reserves to compare.'
    : !before.proved ? `At ${ps(from)} no proved class pays, so there are no proved reserves. At ${ps(to)} there are ${mm(after.proved)}, with a ${worth} of ${$(after.pv10)}.`
    : !after.proved ? `At ${ps(to)} no proved class pays any more, so all ${mm(before.proved)} of proved reserves are gone. The oil is still in the ground.`
    : value === null ? `The price ${price < 0 ? 'falls' : 'rises'} ${about(Math.abs(price))}. ${barrels}, and the ${worth} goes from ${$(before.pv10)} to ${$(after.pv10)}.`
    : `The price ${price < 0 ? 'falls' : 'rises'} ${about(Math.abs(price))}. ${barrels}, and the ${worth} ${value < 0 ? 'falls' : 'rises'} ${about(Math.abs(value))}. ${why}` };
}

/** A made-up producer’s reserves, for learning: older flowing wells, a little waiting behind pipe, and wells still to drill. */
export const EXAMPLE_GROUPS: readonly Group[] = [
  { category: 'pdp', first: 14, decline: 0.18, keeps: 0.72, perBoe: 14, yearly: 30 },
  { category: 'pdnp', first: 1.5, decline: 0.2, starts: 1, cost: 6, keeps: 0.72, perBoe: 14, yearly: 3 },
  { category: 'pud', first: 9, decline: 0.35, starts: 2, cost: 420, keeps: 0.72, perBoe: 12, yearly: 8 },
  { category: 'probable', first: 7, decline: 0.38, starts: 4, cost: 400, keeps: 0.72, perBoe: 12, yearly: 7 },
  { category: 'possible', first: 6, decline: 0.4, starts: 6, cost: 400, keeps: 0.72, perBoe: 12, yearly: 6 },
];

// ------------------------------------------------------------------------------------------------ how long, and how well replaced

/** Reserve life, or R/P: how many years the barrels would last at today’s pace. */
export function reserveLife({ reserves, production, producing }: { reserves: number; production: number; /** The part already flowing. */ producing?: number }): { years: number; flowing: number | null; steps: Working[] } {
  positive('This needs reserves and production above zero.', reserves, production);
  need(producing === undefined || (producing >= 0 && producing <= reserves), 'What is flowing cannot be more than all of the reserves.');
  const life = reserves / production, flowing = producing === undefined ? null : producing / production;
  return { years: life, flowing, steps: [
    work('Reserve life', life, 'years', 'Divide the reserves by a year of production. It is a way to compare companies. Output fades and new wells get drilled, so nothing really stops on that day.', `${num(reserves)} / ${num(production)} = ${num(life)}`),
    ...(flowing === null ? [] : [work('Flowing wells alone', flowing, 'years', 'Do it again with only the barrels that need no new wells. The gap between the two is how much drilling the company has ahead of it.', `${num(producing!)} / ${num(production)} = ${num(flowing)}`)]),
  ] };
}

export interface RollInput { opening: number; produced: number; /** Added by drilling: extensions and discoveries. */ drilled: number; bought?: number; sold?: number; /** Changes from the price or from how the wells behave. Below zero when barrels are lost. */ revised?: number; /** Spent on drilling. */ spent?: number; /** Spent on buying wells. */ paid?: number }
/** A year of reserves from opening to closing, and what the company really did about replacing them. */
export function rollForward({ opening, produced, drilled, bought = 0, sold = 0, revised = 0, spent, paid }: RollInput): { closing: number; change: number; /** Everything added, over production. */ all: number; /** Only what drilling added. */ byDrilling: number; /** Dollars of drilling for each barrel it added. */ finding: number | null; /** Dollars for each barrel added by drilling and buying together. */ allIn: number | null; steps: Working[] } {
  positive('This needs reserves and production above zero.', opening, produced);
  notBelow('Barrels drilled, bought and sold are zero or more.', drilled, bought, sold, spent ?? 0, paid ?? 0);
  need(allFinite(revised), 'Revisions have to be a number.');
  const added = drilled + bought + revised, closing = opening - produced + added - sold, all = added / produced, byDrilling = drilled / produced, finding = spent !== undefined && drilled > 0 ? spent / drilled : null, allIn = spent !== undefined && paid !== undefined && drilled + bought > 0 ? (spent + paid) / (drilled + bought) : null, n = (x: number): string => num(x);
  need(closing >= 0, 'More barrels leave than there are.');
  return { closing, change: closing / opening - 1, all, byDrilling, finding, allIn, steps: [
    work('Closing reserves', closing, 'mmboe', `Start with the opening barrels. Take off what was ${list(['produced', ...(sold ? ['sold'] : []), ...(revised < 0 ? ['revised away'] : [])])}, and add what was ${list(['drilled', ...(bought ? ['bought'] : []), ...(revised > 0 ? ['revised up'] : [])])}.`, `${plus([opening, -produced, drilled, ...(bought ? [bought] : []), ...(revised ? [revised] : []), ...(sold ? [-sold] : [])], n)} = ${n(closing)}`),
    work('Replaced in all', all, 'pct', `Divide everything that was added${revised < 0 ? ', less what was revised away,' : ''} by production.${sold ? ' Barrels it sold are not in here, so ask about those as well.' : ''}`, `${revised || bought ? `(${plus([drilled, ...(bought ? [bought] : []), ...(revised ? [revised] : [])], n)})` : n(drilled)} / ${n(produced)} = ${pct(all)}`),
    work('Replaced by drilling', byDrilling, 'pct', 'Now count only the barrels the company drilled for. Buying takes money, and a higher price takes no work at all.', `${n(drilled)} / ${n(produced)} = ${pct(byDrilling)}`),
    ...(finding === null ? [] : [work('Cost of each new barrel', finding, 'ps', 'Divide what was spent on drilling by the barrels it added.', `${$(spent!)} / ${n(drilled)} = ${ps(finding)}`)]),
    ...(allIn === null ? [] : [work(drilled === 0 ? 'Cost of each barrel it added' : bought ? 'With the ones it bought' : 'With what it paid for wells', allIn, 'ps', bought === 0 ? (paid ? 'Add what it paid for wells. No barrels came with them.' : 'It bought no wells, so nothing changes.') : drilled === 0 ? (spent ? 'Drilling added no barrels, and the money is gone all the same. Divide all of it by the barrels it bought.' : 'Divide what it paid by the barrels it bought.') : 'Add what it paid for wells, and the barrels that came with them.', `${paid && spent ? `(${plus([spent, paid])})` : $(spent! + paid!)} / ${drilled && bought ? `(${plus([drilled, bought], n)})` : n(drilled + bought)} = ${ps(allIn)}`)]),
  ] };
}
/** How many times drilling earns its money back: what a barrel leaves over what it cost to add. */
export function recycleRatio({ netback, finding }: { netback: number; finding: number }): { ratio: number; steps: Working[] } {
  positive('This needs a cost for each new barrel above zero.', finding);
  need(Number.isFinite(netback), 'This needs what a barrel leaves.');
  const ratio = netback / finding;
  return { ratio, steps: [work('Recycle ratio', ratio, 'x', `A barrel leaves ${ps(netback)} after running costs and took ${ps(finding)} to add. ${ratio > 1 ? 'Drilling brings back more than it costs.' : ratio === 1 ? 'Drilling only gives the money back.' : 'Every new barrel loses money, so the company would do better to stop.'} The ratio leaves out how long it takes to get the money back.`, `${ps(netback)} / ${ps(finding)} = ${times(ratio)}`)] };
}
