/**
 * A blind check of five energy engines: accounting, asset deals, midstream, downstream and power.
 *
 * My own versions come first. They were written from the rules before anything of the engines was opened, and they take another road than the
 * obvious formula: a pool of cost that empties as the barrels come out, two bank accounts, cash paid out in small coins, a pipe day by day,
 * a gas plant hour by hour, and searches for the loan, the price or the revenue that makes a yearly model come out.
 *
 * The cases at the end were mistakes when this was written. The engines have been corrected since, and the cases stay to keep it that way.
 * The comments say what the engine said before. docs/reviews/r13-claude-energy.md has the reasons and what came of each one.
 */
import { describe, expect, it } from 'vitest';
import { build } from '~/core/exercise';
import { Rng } from '~/core/rng';
import { drills as powerDrills } from '~/drills/energy/power';
import { ceilingTest, depletion, dryHoleEffects, impairmentTest, priceEffects, sideBySide, writeDownEffects, type Ceiling, type Effects, type Method, type Program } from '~/finance/energy/accounting';
import { closing, crossCheck, drillCo, type ClosingInput, type DrillCo } from '~/finance/energy/assetdeal';
import { crackSpread, grossMargin, refineryYear, SPREADS, type FuelPrices, type Mix, type RefineryYear } from '~/finance/energy/downstream';
import { buildMultiple, cashToOwners, feeLine, plantMargins, plantMove, plantValues, promisedVolume, valuePipeline, type OwnersInput, type Plant, type Terms } from '~/finance/energy/midstream';
import { contractValue, debtFor, EXAMPLE_PLANT, EXAMPLE_PROJECT, EXAMPLE_YEAR, levelizedCost, marginalPrice, outputOf, plantYear, regulatoryLag, renewable, revenueRequirement, sparkSpread, type Credit, type HourBlock, type RateCase, type Renewable } from '~/finance/energy/power';

// =============================================================================================== my own versions, from the rules

const total = (xs: readonly number[]): number => { let s = 0; for (const x of xs) s += x; return s; };

/** Worth today, walking back one period at a time. The first flow is today. */
function walkBack(rate: number, flows: readonly number[]): number {
  let v = 0;
  for (let i = flows.length - 1; i >= 0; i--) v = v / (1 + rate) + flows[i];
  return v;
}

/** The smallest x between lo and hi for which a test holds, when it starts to hold once and stays. */
function search(lo: number, hi: number, holds: (x: number) => boolean): number {
  for (let k = 0; k < 200; k++) { const mid = (lo + hi) / 2; if (holds(mid)) hi = mid; else lo = mid; }
  return hi;
}

/** The first rate that brings the flows to nothing: look along a grid for a change of sign, then halve. */
function rateOf(flows: readonly number[]): number | null {
  const grid = [-0.9999, -0.995, -0.99, -0.98, -0.97];
  for (let r = -0.95; r < 1; r += 0.005) grid.push(r);
  for (let r = 1; r < 200; r *= 1.05) grid.push(r);
  for (let i = 1; i < grid.length; i++) {
    let lo = grid[i - 1], hi = grid[i], a = walkBack(lo, flows);
    const b = walkBack(hi, flows);
    if (!Number.isFinite(a) || a * b > 0) continue;
    for (let k = 0; k < 200; k++) { const mid = (lo + hi) / 2, m = walkBack(mid, flows); if (a * m <= 0) hi = mid; else { lo = mid; a = m; } }
    return (lo + hi) / 2;
  }
  return null;
}

// ----------------------------------------------------------------------------------------------- accounting

/** Lay the cost on the barrels, slice by slice, and charge the slices that came out. */
function myDepletion({ book, future = 0, reserves, produced }: { book: number; future?: number; reserves: number; produced: number }) {
  const N = 4000, slice = reserves / N, cost = (book + future) / N;
  let expense = 0;
  for (let i = 0; i < N; i++) expense += cost * Math.min(1, Math.max(0, (produced - i * slice) / slice));
  return { perBoe: (book + future) / reserves, expense, left: book - expense };
}

/** Every well in turn, then a pool that empties: what is left on the books over the barrels that are left, times the barrels that come out. */
function myProgram(p: Program, method: Method) {
  const tax = p.tax ?? 0.25;
  let pool = 0, atOnce = 0, barrels = 1;
  for (let w = 0; w < p.wells; w++) if (method === 'successful' && w < p.dry) atOnce += p.each; else pool += p.each;
  if (method === 'successful') atOnce += p.seismic ?? 0; else pool += p.seismic ?? 0;
  return p.produced.map((out, y) => {
    const cash = p.cash[Math.min(y, p.cash.length - 1)], charge = barrels > 1e-12 ? (pool * out) / barrels : 0, exploration = y === 0 ? atOnce : 0;
    pool -= charge; barrels -= out;
    const preTax = cash - exploration - charge;
    return { exploration, depletion: charge, preTax, netIncome: preTax - preTax * tax, ebitda: cash - exploration, ebitdax: cash, left: pool };
  });
}

/**
 * The ceiling test by trying: take cost off the pool, and the deferred tax that goes with it as far as there is any, until what is left fits.
 * No tax asset is counted on either side: not in the ceiling and not on the books.
 */
function myCeiling(c: Ceiling) {
  const tax = c.tax ?? 0.25, basis = c.basis ?? 0, before = c.value + (c.unproved ?? 0);
  const owed = Math.max(0, c.bookTax ?? (c.book - basis) * tax), later = Math.max(0, c.ceilingTax ?? (before - basis) * tax);
  const top = before - later, left = (w: number) => c.book - w - Math.max(0, owed - w * tax);
  const writeDown = left(0) <= top ? 0 : search(0, c.book, (w) => left(w) <= top), relief = Math.min(owed, writeDown * tax);
  return { usedUp: writeDown * tax > owed + 1e-9, says: { netBook: left(0), ceiling: top, excess: Math.max(0, left(0) - top), writeDown, deferredTax: relief, netIncome: relief - writeDown } };
}

/** A field under successful efforts: first the cash before discounting, and only then what a buyer would pay. */
function myImpairment({ book, undiscounted, fair, tax = 0.25 }: { book: number; undiscounted: number; fair: number; tax?: number }) {
  let writeDown = 0;
  if (undiscounted < book) while (book - writeDown > fair) writeDown = book - fair;
  return { passes: undiscounted >= book, writeDown, deferredTax: writeDown * tax, netIncome: writeDown * tax - writeDown };
}

/** A whole year of a producer at one price, with some of its barrels swapped at $70. */
function producer(price: number, { barrels, productionTax, hedged = 0, tax = 0.25 }: { barrels: number; productionTax: number; hedged?: number; tax?: number }) {
  const sales = barrels * price, swaps = barrels * hedged * (70 - price), severance = sales * productionTax, wells = barrels * 14;
  const preTax = sales + swaps - severance - barrels * 9 - wells, incomeTax = preTax * tax;
  return { sales, swaps, severance, preTax, incomeTax, netIncome: preTax - incomeTax, cash: preTax - incomeTax + wells };
}

/** Four accounts. Every event is posted to them, and the statements are read off the changes. */
function books(post: (a: { cash: number; wells: number; deferred: number; earned: number }) => void) {
  const a = { cash: 0, wells: 0, deferred: 0, earned: 0 };
  post(a);
  return a;
}

// ----------------------------------------------------------------------------------------------- asset deals

/** Two bank accounts. The buyer has to end up where it would be if the deal had closed on the effective date. */
function myClosing({ price, collected, spent = 0, title = 0, deposit = 0 }: ClosingInput) {
  let seller = deposit, buyer = -deposit, buyerShould = -(price - title);
  for (const month of collected) { seller += month; buyerShould += month; }
  seller -= spent; buyerShould -= spent;
  const due = price - title - seller; // the seller has to end up with the price and nothing else
  buyer -= due;
  return { says: { collected: total(collected), adjusted: due + deposit, due }, gap: buyer - buyerShould };
}

/** Pay the cash of every period out in small coins. Each coin is split by the rule in force when it lands. */
function myDrillCo(d: DrillCo, coins = 4000) {
  const per = d.perYear ?? 12, rate = Math.pow(1 + d.hurdle, 1 / per) - 1, ten = Math.pow(1.1, 1 / per) - 1;
  let cost = 0;
  for (let w = 0; w < d.wells; w++) cost += d.each;
  const investorPays = cost * d.pays, companyPays = cost - investorPays;
  let owed = investorPays, turns: number | null = null;
  const rows = d.cash.map((cash, i) => {
    const coin = cash / coins;
    let investor = 0, company = 0;
    owed += owed * rate;
    for (let k = 0; k < coins; k++) {
      const mine = coin * d.before;
      if (owed <= 1e-9) { investor += coin * d.after; company += coin - coin * d.after; }
      else if (mine <= owed) { investor += mine; company += coin - mine; owed -= mine; }
      else { const part = owed / d.before, rest = coin - part; investor += owed + rest * d.after; company += part - owed + rest * (1 - d.after); owed = 0; } // the coin that finishes the job is cut in two
    }
    if (owed <= 1e-9) { owed = 0; turns ??= i + 1; }
    return { period: i + 1, cash, investor, company, owed };
  });
  const year = (m: number | null) => (m === null ? null : Math.pow(1 + m, per) - 1);
  const theirs = rows.map((r) => r.investor), ours = rows.map((r) => r.company);
  return {
    rows,
    says: { investorPays, companyPays, turns, value: walkBack(ten, [-companyPays, ...ours]), alone: walkBack(ten, [-cost, ...d.cash]) },
    investor: { got: total(theirs), multiple: total(theirs) / investorPays, irr: year(rateOf([-investorPays, ...theirs])) },
    company: { got: total(ours), multiple: total(ours) / companyPays, irr: year(rateOf([-companyPays, ...ours])) },
  };
}

// ----------------------------------------------------------------------------------------------- midstream

function myFees({ daily, fee, change = 0 }: { daily: number; fee: number; change?: number }) {
  let revenue = 0, after = 0;
  for (let d = 0; d < 365; d++) { revenue += (daily * fee) / 1e6; after += (daily * (1 + change) * fee) / 1e6; }
  return { revenue, after, moved: after - revenue };
}

/** One slot at a time. A slot that was promised is paid for used or not, and one that was not is paid for when it is used. */
function myPromise({ promised, shipped, fee }: { promised: number; shipped: number; fee: number }) {
  const N = 20_000, slot = Math.max(promised, shipped, 1e-12) / N;
  let fees = 0, shortfall = 0;
  for (let i = 0; i < N; i++) {
    const used = Math.max(0, Math.min(slot, shipped - i * slot)), owed = Math.max(0, Math.min(slot, promised - i * slot));
    fees += used * fee;
    shortfall += Math.max(0, owed - used) * fee;
  }
  return { fees, shortfall, total: fees + shortfall };
}

/** One load of gas at a time through the plant, under each contract. */
function myPlant(p: Plant, terms: Terms, move: { gas?: number; liquids?: number } = {}) {
  const gasPrice = p.gas * (1 + (move.gas ?? 0)), liquidsPrice = p.liquids * (1 + (move.liquids ?? 0)), N = 500, load = p.inlet / N;
  let gas = 0, liquids = 0, replaced = 0, fee = 0, proceeds = 0, keepWhole = 0;
  for (let i = 0; i < N; i++) {
    const clean = load * (1 - p.shrink), sold = load * p.gallons * liquidsPrice, buyBack = (load - clean) * gasPrice;
    gas += clean * gasPrice; liquids += sold; replaced += buyBack;
    fee += load * terms.fee;
    proceeds += (clean * gasPrice + sold) * terms.keeps;
    keepWhole += sold - buyBack; // the producer gets back all the gas it sent, so the plant buys what the liquids took out
  }
  return { values: { gas, liquids, replaced }, margins: { fee, proceeds, keepWhole } };
}

/** One pot of money, with everything taken out in the order it is owed. `outside` is everything that has to come from somewhere else. */
function myOwners(o: OwnersInput) {
  let pot = o.ebitda;
  for (const out of [o.interest, o.upkeep, o.ahead ?? 0]) pot -= out;
  const distributable = pot, retained = pot - o.paidOut;
  return { says: { distributable, coverage: distributable / o.paidOut, retained, leverage: o.debt === undefined ? null : o.debt / o.ebitda }, outside: Math.max(0, (o.projects ?? 0) - retained) };
}

// ----------------------------------------------------------------------------------------------- downstream

/** Fill the barrels one gallon at a time. */
function myCrack({ crude, gasoline, diesel }: FuelPrices, [c, g, d]: Mix) {
  let money = 0, one = 0, two = 0;
  for (let i = 0; i < 42; i++) { money += g * gasoline + d * diesel; one += gasoline; two += diesel; }
  for (let i = 0; i < c; i++) money -= crude;
  return { spread: money / c, gasolineBarrel: one, dieselBarrel: two, total: money };
}

function myRefinery(y: RefineryYear) {
  const daily = y.capacity * y.runs, day = (margin: number) => (daily * margin - daily * y.running) / 1e6;
  let year = -(y.fixed ?? 0), better = year;
  for (let d = 0; d < (y.days ?? 365); d++) { year += day(y.margin); better += day(y.margin + 1); }
  return { daily, left: y.margin - y.running, perDay: day(y.margin), year, perDollar: better - year };
}

// ----------------------------------------------------------------------------------------------- power

/** Look for the revenue that leaves the owners exactly what they are allowed, after running costs, depreciation, interest and tax. */
function myRevenue(u: RateCase) {
  const tax = u.tax ?? 0.25, equity = u.rateBase * u.equityShare, interest = (u.rateBase - equity) * u.debtCost;
  const before = (revenue: number) => revenue - u.operating - u.depreciation - interest, after = (revenue: number) => before(revenue) - before(revenue) * tax;
  const revenue = search(0, 1e6, (r) => after(r) >= equity * u.allowedReturn);
  return { profit: after(revenue), interest, incomeTax: before(revenue) * tax, total: revenue, cents: u.sales === undefined ? null : (revenue * 1e6 * 100) / (u.sales * 1e6 * 1000) };
}

/** Month by month: the old rate base is paid for, and the new line costs interest and depreciation while nobody pays for it. */
function myLag(l: Parameters<typeof regulatoryLag>[0]) {
  const tax = l.tax ?? 0.25, equity = (l.rateBase + l.spent) * l.equityShare;
  let earned = 0, allowed = 0;
  for (let m = 0; m < l.months; m++) {
    const interest = (l.spent * (1 - l.equityShare) * l.debtCost) / 12, wear = l.spent / l.life / 12;
    earned += (l.rateBase * l.equityShare * l.allowedReturn) / 12 - (interest + wear) * (1 - tax);
    allowed += (equity * l.allowedReturn) / 12;
  }
  const year = 12 / l.months;
  return { allowed: allowed * year, earned: earned * year, return: (earned * year) / equity, missed: allowed - earned };
}

/** Hour by hour. It is on in every hour that more than pays for the gas and the other costs of running. */
function myPlantYear({ plant, gas, blocks, ready = 0, fixed = 0 }: Parameters<typeof plantYear>[0]) {
  let made = 0, margin = 0, paid = 0;
  const rows = blocks.map((b) => {
    const hour = plant.capacity * b.power - plant.capacity * plant.heatRate * gas - plant.capacity * (plant.variable ?? 0);
    let block = 0, on = 0;
    for (let h = 0; h < b.hours; h++) if (hour > 0) { block += hour / 1e6; on++; made += plant.capacity; }
    margin += block;
    return { hours: b.hours, power: b.power, runs: on > 0, made: block };
  });
  for (let d = 0; d < 365; d++) paid += (plant.capacity * ready) / 1e6;
  return { rows, says: { output: made / 1e6, factor: made / (plant.capacity * 8760), margin, capacityPaid: paid, ebitda: margin + paid - fixed } };
}

/** The loan that level payments have just cleared at the end of its last year, found by trying. */
function myLoan({ cash, coverage, rate, years }: { cash: number; coverage: number; rate: number; years: number }) {
  const payment = cash / coverage, leftAfter = (loan: number) => { let owed = loan; for (let y = 0; y < years; y++) owed = owed * (1 + rate) - payment; return owed; };
  return { payment, debt: search(0, payment * years + 1, (loan) => leftAfter(loan) >= 0) };
}

/** Look for the price at which a model by the year is worth nothing at the rate. */
function myLevelized({ cost, running, output, rate, years, fuel = 0 }: { cost: number; running: number; output: number; rate: number; years: number; fuel?: number }): number {
  const worth = (price: number) => { const flows = [-cost]; for (let y = 1; y <= years; y++) flows.push(output * price - output * fuel - running); return walkBack(rate, flows); };
  return search(-1e4, 1e6, (price) => worth(price) >= 0);
}

/** Year by year, twice: once to find the year of the loan that brings in the least, and once with the loan that this year can carry. */
function myProject(p: Renewable) {
  let price = p.price, output = 0, least = Infinity;
  for (let h = 0; h < 8760; h++) output += (p.capacity * p.factor) / 1e6;
  for (let i = 0, made = output, paid = price; i < (p.loan?.years ?? 0); i++) { least = Math.min(least, made * paid - p.running); made -= made * (p.fades ?? 0); paid += paid * (p.rises ?? 0); }
  if (least <= 0) return null; // no loan fits, and the engine says so
  const loan = p.loan ? myLoan({ cash: least, coverage: p.loan.coverage, rate: p.loan.rate, years: p.loan.years }) : { payment: 0, debt: 0 }, first = output;
  const rows = Array.from({ length: p.years }, (_, i) => {
    const sales = output * price, cash = sales - p.running, credit = p.credit?.kind === 'production' && i < p.credit.years ? output * p.credit.perMwh : 0, payment = p.loan && i < p.loan.years ? loan.payment : 0;
    const row = { year: i + 1, output, sales, running: p.running, cash, credit, payment, owner: cash + credit - payment };
    output -= output * (p.fades ?? 0); price += price * (p.rises ?? 0);
    return row;
  });
  const back = p.credit?.kind === 'investment' ? p.cost * p.credit.share : 0, equity = p.cost - back - loan.debt;
  return { rows, says: { output: first, debt: loan.debt, equity, irr: rateOf([back - p.cost, ...rows.map((r) => r.cash + r.credit)]), levered: rateOf([-equity, ...rows.map((r) => r.owner)]) } };
}

// =============================================================================================== comparing

type Known = number | boolean | null;
const near = (a: unknown, b: Known, tol: number): boolean => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b)) : a === b);
/** Every number of mine against the engine's number of the same name. What differs comes back with the input, so that a failure can be read. */
function differs(engine: object, mine: Record<string, Known>, input: unknown, tol = 1e-6): string[] {
  const theirs = engine as Record<string, unknown>;
  return Object.keys(mine).flatMap((k) => (near(theirs[k], mine[k], tol) ? [] : [`${k}: engine ${String(theirs[k])}, mine ${String(mine[k])}, for ${JSON.stringify(input)}`]));
}
/** Draws `count` inputs and collects every difference. A check that gives back null did not like the input and draws again. */
const compare = (name: string, count: number, one: (r: Rng) => string[] | null) =>
  it(`${name}: ${count} random inputs`, () => {
    const r = new Rng(`r13-claude-energy/${name}`), off: string[] = [];
    for (let done = 0, drawn = 0; done < count; drawn++) {
      if (drawn > 50 * count) throw new Error(`${name}: only ${done} inputs fit`);
      const found = one(r);
      if (found) { off.push(...found); done++; }
    }
    expect(off.slice(0, 5)).toEqual([]);
  });
const maybe = <T>(r: Rng, p: number, make: () => T): T | undefined => (r.chance(p) ? make() : undefined);
const lines = (xs: [string, number][]): Record<string, number> => Object.fromEntries(xs);

describe('accounting', () => {
  compare('depletion', 400, (r) => {
    const book = r.float(1, 5000), future = maybe(r, 0.5, () => r.float(0, 2000)), reserves = r.float(1, 500), most = (reserves * book) / (book + (future ?? 0)), x = { book, future, reserves, produced: r.chance(0.1) ? most : most * r.next() };
    return differs(depletion(x), myDepletion(x), x);
  });

  compare('sideBySide, both methods in every year', 300, (r) => {
    const parts = Array.from({ length: r.int(1, 12) }, () => r.float(0.1, 1)), all = total(parts), wells = r.int(1, 30);
    const x: Program = { wells, each: r.float(1, 20), dry: r.int(0, wells), seismic: maybe(r, 0.5, () => r.float(0, 50)), produced: parts.map((p) => p / all), cash: Array.from({ length: r.int(1, parts.length) }, () => r.float(-20, 200)), tax: maybe(r, 0.5, () => r.float(0, 0.4)) };
    const e = sideBySide(x), sum = (m: Method) => total(e[m].map((y) => y.exploration + y.depletion));
    return [
      ...(['successful', 'full'] as const).flatMap((m) => myProgram(x, m).flatMap((mine, y) => differs(e[m][y], mine, { m, y, x }))),
      ...differs({ se: sum('successful'), fc: sum('full') }, { se: x.wells * x.each + (x.seismic ?? 0), fc: x.wells * x.each + (x.seismic ?? 0) }, x), // both charge the same total in the end
    ];
  });

  compare('ceilingTest, as long as there is deferred tax left to come off', 400, (r) => {
    const book = r.float(100, 5000), given = r.chance(0.2);
    const x: Ceiling = { book, value: r.float(50, 5000), unproved: maybe(r, 0.4, () => r.float(0, 800)), basis: maybe(r, 0.6, () => r.float(0, book)), tax: maybe(r, 0.5, () => r.float(0, 0.46)), bookTax: given ? r.float(0, book * 0.4) : undefined, ceilingTax: given ? r.float(0, 50) : undefined };
    const mine = myCeiling(x), before = x.value + (x.unproved ?? 0);
    return mine.usedUp || (!given && before < (x.basis ?? 0)) ? null : differs(ceilingTest(x), mine.says, x);
  });

  it('ceilingTest gives the numbers of the example in SAB topic 12.D.1', () => {
    const r = ceilingTest({ book: 400_000, value: 272_000, unproved: 104_000, tax: 0.46, bookTax: 47_600, ceilingTax: 30_960 });
    expect([r.netBook, r.ceiling, r.excess].map(Math.round)).toEqual([352_400, 345_040, 7_360]);
    expect(Math.round(r.writeDown / 10) * 10).toBe(13_630);
  });

  compare('impairmentTest', 400, (r) => {
    const book = r.float(100, 2000, 0), undiscounted = r.chance(0.15) ? book : r.float(50, 3000, 0), x = { book, undiscounted, fair: r.chance(0.2) ? undiscounted : undiscounted * r.next(), tax: maybe(r, 0.5, () => r.float(0, 0.4)) };
    return differs(impairmentTest(x), myImpairment(x), x);
  });

  compare('priceEffects, every line of the three statements', 400, (r) => {
    const x = { barrels: r.float(0.1, 100), change: r.float(-40, 40), productionTax: r.float(0, 0.12), hedged: maybe(r, 0.6, () => r.next()), tax: maybe(r, 0.5, () => r.float(0, 0.4)) };
    const a = producer(70, x), b = producer(70 + x.change, x), e = priceEffects(x), net = b.netIncome - a.netIncome;
    return [
      ...differs(e, { preTax: b.preTax - a.preTax, netIncome: net }, x),
      ...differs({ Swaps: 0, ...lines(e.income) }, { Revenue: b.sales - a.sales, Swaps: b.swaps - a.swaps, 'Production tax': a.severance - b.severance, 'Pre-tax income': b.preTax - a.preTax, 'Income tax': a.incomeTax - b.incomeTax, 'Net income': net }, x),
      ...differs(lines(e.cash), { 'Net income': net, 'Change in cash': b.cash - a.cash }, x),
      ...differs(lines(e.balance), { Cash: b.cash - a.cash, 'Retained earnings': net }, x),
    ];
  });

  compare('writeDownEffects and dryHoleEffects against four accounts', 200, (r) => {
    const cost = r.float(1, 900), tax = r.float(0, 0.4), off: string[] = [];
    const read = (e: Effects, a: ReturnType<typeof books>, x: unknown) => {
      expect(a.cash + a.wells).toBeCloseTo(a.deferred + a.earned, 6);
      off.push(...differs({ Cash: 0, 'Oil and gas properties': 0, 'Deferred tax liability': 0, 'Retained earnings': 0, ...lines(e.balance) }, { Cash: a.cash, 'Oil and gas properties': a.wells, 'Deferred tax liability': a.deferred, 'Retained earnings': a.earned }, x));
      off.push(...differs(lines(e.income), { 'Net income': a.earned }, x), ...differs(lines(e.cash), { 'Change in cash': a.cash }, x));
      const flows = lines(e.cash); // the cash flow statement adds up to its own last line
      off.push(...differs({ sum: total(Object.entries(flows).filter(([k]) => k !== 'Change in cash').map(([, v]) => v)) }, { sum: a.cash }, x));
    };
    // nothing changes on the tax return, so the tax that goes away is deferred tax
    read(writeDownEffects(cost, tax), books((a) => { a.wells -= cost; a.earned -= cost; a.deferred -= cost * tax; a.earned += cost * tax; }), { cost, tax, what: 'write-down' });
    // the tax return deducts a dry hole this year under both methods
    const e = dryHoleEffects(cost, tax);
    read(e.successful, books((a) => { a.cash -= cost; a.earned -= cost; a.cash += cost * tax; a.earned += cost * tax; }), { cost, tax, what: 'dry hole, successful efforts' });
    read(e.full, books((a) => { a.cash -= cost; a.wells += cost; a.cash += cost * tax; a.deferred += cost * tax; }), { cost, tax, what: 'dry hole, full cost' });
    return off;
  });
});

describe('asset deals', () => {
  compare('closing', 400, (r) => {
    const x: ClosingInput = { price: r.float(50, 2000), collected: Array.from({ length: r.int(0, 12) }, () => r.float(-5, 30)), spent: maybe(r, 0.5, () => r.float(0, 60)), title: maybe(r, 0.5, () => r.float(0, 40)), deposit: maybe(r, 0.5, () => r.float(0, 100)) };
    const mine = myClosing(x);
    expect(mine.gap).toBeCloseTo(0, 6);
    return differs(closing(x), mine.says, x);
  });

  compare('drillCo, every period', 80, (r) => {
    const per = r.pick([1, 4, 12]), n = per === 1 ? r.int(1, 15) : r.int(6, 60), first = r.float(5, 80), falls = r.float(0.85, 1);
    const x: DrillCo = { wells: r.int(1, 30), each: r.float(3, 12), pays: r.float(0.3, 0.98), before: r.float(0.4, 1), after: r.float(0, 0.3), hurdle: r.float(0.05, 0.25), cash: Array.from({ length: n }, (_, k) => first * Math.pow(falls, k)), perYear: per === 12 ? maybe(r, 0.5, () => 12) : per };
    const e = drillCo(x), mine = myDrillCo(x);
    return [
      ...differs(e, mine.says, x, 1e-5), ...differs(e.investor, mine.investor, x, 1e-5), ...differs(e.company, mine.company, x, 1e-5),
      ...mine.rows.flatMap((row, k) => differs(e.rows[k], row, { k, x }, 1e-5)),
      ...e.rows.flatMap((row) => differs({ paidOut: row.investor + row.company }, { paidOut: row.cash }, x)),
    ];
  });

  it('drillCo by hand: $8m in, $9.2m a year later is exactly 15%', () => {
    const r = drillCo({ wells: 1, each: 10, pays: 0.8, before: 0.8, after: 0.2, hurdle: 0.15, cash: [11.5, 10], perYear: 1 });
    expect(r.turns).toBe(1);
    expect(r.rows.map((x) => [x.investor, x.company].map((v) => Math.round(v * 1000) / 1000))).toEqual([[9.2, 2.3], [2, 8]]);
  });

  compare('crossCheck, every way of looking at a price', 300, (r) => {
    const production = r.int(1, 60_000), perFlowing = r.float(15_000, 60_000), x = { price: r.float(1.01, 4) * ((production * perFlowing) / 1e6), production, perFlowing, acres: r.int(500, 200_000), locations: maybe(r, 0.6, () => r.int(1, 900)), cash: maybe(r, 0.6, () => r.float(1, 900)), flowingValue: maybe(r, 0.6, () => r.float(1, 2000)), proved: maybe(r, 0.6, () => r.float(1, 400)) };
    let dollars = x.price * 1e6; // pay for the wells one flowing barrel at a time, and what is left is for the land
    for (let b = 0; b < production; b++) dollars -= perFlowing;
    const land = dollars / 1e6, e = crossCheck(x), rows: Record<string, number> = Object.fromEntries(e.rows.map((w) => [w.label, w.value]));
    return [
      ...differs(e.land, { flowing: x.price - land, land, perAcre: dollars / x.acres, headline: (x.price * 1e6) / x.acres, perLocation: x.locations === undefined ? null : land / x.locations }, x, 1e-5),
      ...differs(rows, { 'Price for each flowing boe a day': (x.price * 1e6) / production, ...(x.cash === undefined ? {} : { 'Price over next year’s cash': x.price / x.cash }), ...(x.proved === undefined ? {} : { 'Price for each proved boe': x.price / x.proved }), ...(x.flowingValue === undefined ? {} : { 'Covered by flowing wells': x.flowingValue / x.price }) }, x, 1e-5),
    ];
  });
});

describe('midstream', () => {
  compare('feeLine', 300, (r) => {
    const x = { daily: r.float(1000, 900_000, 0), fee: r.float(0.05, 5), change: maybe(r, 0.8, () => (r.chance(0.1) ? -1 : r.float(-1, 0.6))) };
    return differs(feeLine(x), myFees(x), x);
  });

  compare('promisedVolume', 300, (r) => {
    const promised = r.float(1000, 200_000, 0), x = { promised, shipped: r.chance(0.15) ? promised : r.chance(0.1) ? 0 : r.float(0, 300_000, 0), fee: r.float(0.1, 4) };
    return differs(promisedVolume(x), myPromise(x), x, 1e-6);
  });

  compare('plantValues, plantMargins and plantMove', 300, (r) => {
    const x: Plant = { inlet: r.float(1, 300), gallons: r.float(0, 9), shrink: r.float(0, 0.6), gas: r.float(0.5, 9), liquids: r.float(0.1, 1.6) }, terms: Terms = { fee: r.float(0.05, 1.5), keeps: r.next() };
    const move = { gas: maybe(r, 0.7, () => r.float(-0.9, 1.5)), liquids: maybe(r, 0.7, () => r.float(-0.9, 1.5)) }, v = plantValues(x), mine = myPlant(x, terms), moved = plantMove(v, terms, move);
    return [...differs(v, mine.values, x), ...differs(plantMargins(v, terms).margins, mine.margins, { x, terms }), ...differs(moved.before, mine.margins, { x, terms }), ...differs(moved.after, myPlant(x, terms, move).margins, { x, terms, move })];
  });

  compare('cashToOwners, when the payout is covered', 300, (r) => {
    const ebitda = r.float(50, 2000), x: OwnersInput = { ebitda, interest: r.float(0, ebitda * 0.5), upkeep: r.float(0, ebitda * 0.4), ahead: maybe(r, 0.5, () => r.float(0, ebitda * 0.2)), paidOut: r.float(1, ebitda), projects: maybe(r, 0.6, () => r.float(0, 800)), debt: maybe(r, 0.6, () => r.float(0, 9000)) };
    const mine = myOwners(x), e = cashToOwners(x);
    return [...differs(e, mine.says, x), ...(mine.says.retained >= 0 ? differs(e, { toRaise: mine.outside }, x) : [])];
  });

  compare('valuePipeline and buildMultiple', 300, (r) => {
    const x = { ebitda: r.float(50, 2000), multiple: r.float(5, 14), netDebt: r.float(-100, 8000), paidOut: r.float(1, 900), wanted: r.float(0.03, 0.14) }, ev = x.ebitda * x.multiple, equity = ev - x.netDebt;
    if (equity <= 1) return null;
    const p = { cost: r.float(20, 3000), ebitda: r.float(5, 500), multiple: r.float(5, 14) };
    return [
      ...differs(valuePipeline(x), { ev, equity, yield: x.paidOut / equity, byYield: search(0, 1e6, (value) => value * x.wanted >= x.paidOut) }, x),
      ...differs(buildMultiple(p), { built: search(0, 1e4, (n) => n * p.ebitda >= p.cost), worth: p.ebitda * p.multiple, created: p.ebitda * p.multiple - p.cost }, p),
    ];
  });
});

describe('downstream', () => {
  compare('crackSpread', 300, (r) => {
    const x = { crude: r.float(20, 140), gasoline: r.float(0.5, 5), diesel: r.float(0.5, 6) }, mix = r.pick(SPREADS).mix;
    return differs(crackSpread(x, mix), myCrack(x, mix), { x, mix });
  });

  it('crackSpread by hand, and 3-2-1 when no mix is given', () => {
    // 2 barrels of gasoline at 42 * $2 and 1 of diesel at 42 * $2.50 make $273 out of 3 barrels of crude at $70
    expect(crackSpread({ crude: 70, gasoline: 2, diesel: 2.5 }).spread).toBeCloseTo((273 - 210) / 3, 9);
  });

  compare('grossMargin', 300, (r) => {
    const x = { crude: r.float(20, 140), discount: maybe(r, 0.6, () => r.float(-5, 20)), products: Array.from({ length: r.int(1, 6) }, (_, k) => ({ name: `Product ${k}`, yield: r.float(0, 0.6), price: r.float(5, 160) })), benchmark: maybe(r, 0.6, () => r.float(1, 60)) };
    let money = 0; // run 1,000 barrels and count the till
    for (let b = 0; b < 1000; b++) { money -= x.crude - (x.discount ?? 0); for (const p of x.products) money += p.yield * p.price; }
    return differs(grossMargin(x), { margin: money / 1000, capture: x.benchmark === undefined ? null : money / 1000 / x.benchmark }, x);
  });

  compare('refineryYear', 300, (r) => {
    const x: RefineryYear = { capacity: r.float(20_000, 600_000, 0), runs: r.pick([0, 1, r.next(), r.next(), r.next()]), margin: r.float(-5, 45), running: r.float(0, 15), fixed: maybe(r, 0.5, () => r.float(0, 300)), days: maybe(r, 0.5, () => r.int(300, 366)) };
    return differs(refineryYear(x), myRefinery(x), x);
  });
});

describe('power', () => {
  compare('revenueRequirement', 300, (r) => {
    const x: RateCase = { rateBase: r.float(100, 20_000), equityShare: r.chance(0.1) ? 1 : r.float(0.05, 1), allowedReturn: r.float(0.05, 0.13), debtCost: r.float(0, 0.09), operating: r.float(0, 3000), depreciation: r.float(0, 900), tax: maybe(r, 0.5, () => r.float(0, 0.4)), sales: maybe(r, 0.6, () => r.float(1, 90)) };
    return differs(revenueRequirement(x), myRevenue(x), x);
  });

  compare('regulatoryLag', 300, (r) => {
    const x = { rateBase: r.float(100, 20_000), equityShare: r.float(0.05, 1), allowedReturn: r.float(0.05, 0.13), debtCost: r.float(0, 0.09), tax: maybe(r, 0.5, () => r.float(0, 0.4)), spent: r.float(1, 4000), life: r.float(5, 60, 0), months: r.int(1, 48) };
    return differs(regulatoryLag(x), myLag(x), x);
  });

  compare('sparkSpread and marginalPrice', 300, (r) => {
    const x = { power: r.float(-20, 150), gas: r.float(0.5, 12), heatRate: r.float(5.5, 13), variable: maybe(r, 0.6, () => r.float(0, 8)) }, fuel = x.gas * x.heatRate, p = { gas: x.gas, setter: r.float(6, 14), own: r.float(5.5, 13) };
    const stack = [p.own * p.gas, p.setter * p.gas]; // the last plant needed is paid its own cost, and so is everybody else
    return [...differs(sparkSpread(x), { fuel, spread: x.power - fuel, runs: x.power - fuel - (x.variable ?? 0) > 0, market: x.power / x.gas }, x), ...differs(marginalPrice(p), { power: stack[1], spread: stack[1] - stack[0] }, p)];
  });

  compare('plantYear, hour by hour', 80, (r) => {
    const blocks: HourBlock[] = [], n = r.int(1, 5);
    for (let k = 0, left = 8760; k < n; k++) { const hours = k === n - 1 && r.chance(0.6) ? left : r.int(0, left); left -= hours; blocks.push({ name: `Block ${k}`, hours, power: r.float(-10, 120, 1) }); }
    const x = { plant: { capacity: r.float(50, 1500, 0), heatRate: r.float(6, 12), variable: maybe(r, 0.5, () => r.float(0, 6)) }, gas: r.float(1, 9), blocks, ready: maybe(r, 0.6, () => r.float(0, 400)), fixed: maybe(r, 0.6, () => r.float(0, 60)) };
    const e = plantYear(x), mine = myPlantYear(x);
    return [...differs(e, mine.says, x), ...mine.rows.flatMap((row, k) => (row.hours ? differs(e.rows[k], row, { k, x }) : []))];
  });

  compare('debtFor, contractValue and levelizedCost', 300, (r) => {
    const d = { cash: r.float(0.1, 200), coverage: r.float(1, 2.2), rate: r.chance(0.1) ? 0 : r.float(0.001, 0.14), years: r.int(1, 35) };
    const c = { cash: r.float(0.1, 200), years: r.int(1, 35), rate: r.float(0.01, 0.14), to: r.float(0.01, 0.14) }, paid = [0, ...Array.from({ length: c.years }, () => c.cash)], before = walkBack(c.rate, paid), after = walkBack(c.to, paid);
    const l = { cost: r.float(1, 900), running: r.float(0, 30), output: r.float(0.05, 6), rate: r.chance(0.1) ? 0 : r.float(0.01, 0.14), years: r.int(1, 40), fuel: maybe(r, 0.5, () => r.float(0, 60)) };
    return [...differs(debtFor(d), myLoan(d), d), ...differs(contractValue(c), { before, after, change: (after - before) / before }, c), ...differs(levelizedCost(l), { cost: myLevelized(l) }, l)];
  });

  compare('renewable, every year, when the loan is smaller than the project', 200, (r) => {
    const years = r.int(1, 35), capacity = r.float(20, 500), cost = capacity * r.float(0.7, 2.2), credit = r.pick<Credit | undefined>([undefined, { kind: 'none' }, { kind: 'production', perMwh: r.float(5, 32), years: r.int(1, 12) }, { kind: 'investment', share: r.float(0, 0.5) }]);
    const x: Renewable = { capacity, factor: r.float(0.15, 0.55), price: r.float(18, 90), rises: maybe(r, 0.5, () => r.float(0, 0.03)), fades: maybe(r, 0.5, () => r.float(0, 0.01)), running: cost * r.float(0.003, 0.02), cost, years, credit, loan: maybe(r, 0.6, () => ({ rate: r.float(0.03, 0.09), years: r.int(1, years), coverage: r.float(1.1, 1.8) })) };
    const mine = myProject(x);
    if (!mine || mine.says.equity <= 0) return null;
    const { levered, ...rest } = mine.says;
    const e = renewable(x);
    return [...differs(e, rest, x, 1e-5), ...(x.loan ? differs(e, { levered }, x, 1e-5) : []), ...mine.rows.flatMap((row, k) => differs(e.rows[k], row, { k, x }))];
  });

  it('outputOf is every hour of a year', () => {
    for (const capacity of [1, 100, 640]) for (const factor of [0, 0.25, 0.4, 1]) { let mwh = 0; for (let h = 0; h < 8760; h++) mwh += capacity * factor; expect(outputOf(capacity, factor)).toBeCloseTo(mwh / 1e6, 9); }
  });
});

describe('the edges, by hand', () => {
  it('nothing moves when nothing happened', () => {
    expect(closing({ price: 500, collected: [] }).due).toBe(500);
    expect(promisedVolume({ promised: 100_000, shipped: 100_000, fee: 1 }).shortfall).toBe(0);
    expect(priceEffects({ barrels: 10, change: -10, productionTax: 0, hedged: 1 }).netIncome).toBeCloseTo(0, 9);
    expect(contractValue({ cash: 10, years: 15, rate: 0.06, to: 0.06 }).change).toBeCloseTo(0, 12);
  });
  it('a month in which the wells lost money goes on the price', () => expect(closing({ price: 500, collected: [-5, 2] }).due).toBe(503));
  it('a refinery that stands still still pays its fixed costs', () => expect(refineryYear({ capacity: 200_000, runs: 0, margin: 14, running: 8, fixed: 90 }).year).toBeCloseTo(-90, 9));
  it('a plant earns the same on or off when power just pays for the gas', () => expect(plantYear({ plant: { capacity: 100, heatRate: 7 }, gas: 3, blocks: [{ name: 'A tie', hours: 100, power: 21 }] }).margin).toBe(0));
  it('a loan of one year is one payment a year away, and a loan at 0% is all of the payments', () => {
    expect(debtFor({ cash: 13, coverage: 1.3, rate: 0.05, years: 1 }).debt).toBeCloseTo(10 / 1.05, 9);
    expect(debtFor({ cash: 13, coverage: 1.3, rate: 0, years: 15 }).debt).toBeCloseTo(150, 9);
  });
  it('two years without new rates cost twice what one year costs', () => {
    const wait = (months: number) => regulatoryLag({ rateBase: 4000, equityShare: 0.5, allowedReturn: 0.1, debtCost: 0.05, spent: 1000, life: 40, months }).missed;
    expect([wait(12), wait(24)].map((x) => Math.round(x * 10) / 10)).toEqual([87.5, 175]);
  });
  it('a field passes when the cash before discounting is exactly what is on the books', () => expect(impairmentTest({ book: 1000, undiscounted: 1000, fair: 600 })).toMatchObject({ passes: true, writeDown: 0 }));
  it('a program with only dry wells keeps nothing on the books under successful efforts', () => expect(sideBySide({ wells: 3, each: 10, dry: 3, produced: [0.6, 0.4], cash: [5, 5] }).successful.map((y) => y.left)).toEqual([0, 0]));
});

// =============================================================================================== what is wrong

const said = (steps: readonly { label: string; say?: string }[], label: string): string => {
  const s = steps.find((x) => x.label === label);
  if (!s?.say) throw new Error(`there is no step called ${label}`);
  return s.say;
};

describe('wrong numbers', () => {
  // The tax in the ceiling stops at zero and the tax that comes off the books does not. Only $125m of deferred tax is there.
  // Treat both sides alike, either way, and the write-down is book less value: 3,000 - 500 = 2,500. The engine writes 3,166.7 off a pool of 3,000.
  it('ceilingTest writes off more than there is when reserves are worth less than the tax basis', () => expect(ceilingTest({ book: 3000, value: 500, basis: 2500 }).writeDown).toBeCloseTo(2500, 6));
  it('ceilingTest: 1,000 and not 1,133.3', () => expect(ceilingTest({ book: 3000, value: 2000, basis: 2400 }).writeDown).toBeCloseTo(1000, 6));
  it('ceilingTest: 600 and not 966.7 when the tax basis is above the books', () => expect(ceilingTest({ book: 3000, value: 2400, basis: 3500 }).writeDown).toBeCloseTo(600, 6));

  // The example project at $55 borrows $78.8m when $73.5m is left to pay after the credit. A lender does not put in more than there is to pay for.
  it('renewable lends more than the project costs', () => expect(renewable({ ...EXAMPLE_PROJECT, price: 55 }).equity).toBeGreaterThanOrEqual(0));
  // `coverage` promises "at least" 1.3x, and the loan is sized on the first year only. Output fades, and the cover ends at 1.19x.
  it('renewable does not keep the cover it promises when output fades', () => {
    const r = renewable(EXAMPLE_PROJECT), loan = EXAMPLE_PROJECT.loan;
    if (!loan) throw new Error('the example project has a loan');
    expect(Math.min(...r.rows.slice(0, loan.years).map((y) => y.cash / y.payment))).toBeGreaterThanOrEqual(loan.coverage - 1e-9);
  });

  // It pays out $40m more than came in and spends $100m on projects, so $140m has to come from somewhere else. The engine says 100.
  it('cashToOwners leaves the hole in the payout out of what has to be raised', () => {
    const x = { ebitda: 500, interest: 100, upkeep: 90, paidOut: 350, projects: 100 };
    expect(myOwners(x).outside).toBeCloseTo(140, 9);
    expect(cashToOwners(x).toRaise).toBeCloseTo(140, 9);
  });

  // The table shows a spread of $37.00 for 1,200 hours of 500 MW, and that is $22.2m. It says $21.0m, because $2 of other costs is taken off and shown nowhere.
  it('plantYear: gap times hours times megawatts is not what the table says it makes', () => {
    // Fixed with one more column, `left`, for what is there once the $2 is off as well.
    const evening = plantYear({ plant: EXAMPLE_PLANT, gas: 3, blocks: EXAMPLE_YEAR }).rows[2];
    expect(evening.left).toBeCloseTo(35, 9);
    expect(evening.made).toBeCloseTo((evening.left * evening.hours * EXAMPLE_PLANT.capacity) / 1e6, 6);
  });
});

describe('sentences that are false', () => {
  // This one can be met in the app today. Plants in several US markets are paid for being available whether or not they make power.
  it('the drill on a year of a gas plant says that it earns nothing while it is off', () => {
    const drill = powerDrills.find((d) => d.id === 'energy.power/year');
    expect(drill && build(drill, 1).solution.rule).not.toMatch(/earns nothing in the hours it stays off/);
  });

  // It can count on the 100,000 that was promised. The other 30,000 comes only when the customer ships it.
  it('promisedVolume: it cannot count on volume above the promise', () => expect(said(promisedVolume({ promised: 100_000, shipped: 130_000, fee: 1 }).steps, 'Paid in all, each day')).toMatch(/^The pipe can count on \$100,000 of this/));

  // The investor earns exactly 15% here, and it keeps no share afterwards.
  it('drillCo: exactly the hurdle is not above the hurdle', () => {
    const r = drillCo({ wells: 10, each: 10, pays: 0.8, before: 0.8, after: 0, hurdle: 0.15, cash: [60, 60, 60, 60], perYear: 1 });
    expect(r.investor.irr).toBeCloseTo(0.15, 9);
    expect(said(r.steps, 'What the investor earns a year')).not.toMatch(/above 15%/);
  });
  // Its share is 80% in every period, so it is 80% of the value too.
  it('drillCo: the share of the value is not higher when the share never drops', () => expect(said(drillCo({ wells: 20, each: 9, pays: 0.9, before: 0.8, after: 0.1, hurdle: 0.15, cash: [10, 10, 10], perYear: 1 }).steps, 'Share of the cash that goes to the investor')).not.toMatch(/higher than this/));

  // Without dry wells and seismic work the two methods are the same in every year. With one year they are the same too.
  it('sideBySide: full cost does not show more profit early when nothing was expensed', () => expect(said(sideBySide({ wells: 10, each: 10, dry: 0, produced: [0.5, 0.3, 0.2], cash: [80, 50, 30] }).steps, 'Over the whole life')).not.toMatch(/more profit early/));

  // $21 of power pays for exactly $21 of gas.
  it('sparkSpread: at a tie, power does cover the fuel', () => expect(said(sparkSpread({ power: 21, gas: 3, heatRate: 7 }).steps, 'Spark spread')).not.toMatch(/does not cover the fuel/));
  it('buildMultiple: worth $900m and costing $900m is not worth more than it costs', () => expect(said(buildMultiple({ cost: 900, ebitda: 100, multiple: 9 }).steps, 'Value created')).not.toMatch(/worth more than it costs/));
  it('impairmentTest: a write-down of nothing does not cost a lot', () => expect(said(impairmentTest({ book: 1000, undiscounted: 950, fair: 1200 }).steps, 'Write-down before tax')).not.toMatch(/costs a lot/));
  it('closing: there is something to settle when the seller spent money', () => {
    const r = closing({ price: 500, collected: [], spent: 8 });
    expect(r.due).toBe(508);
    expect(said(r.steps, 'Collected by the seller')).not.toMatch(/nothing to settle/);
  });
  // $87.5m a year for 0.8 years is $70.0m. The page shows $65.6m, which is nine months.
  it('regulatoryLag: nine months are not 0.8 years', () => expect(said(regulatoryLag({ rateBase: 4000, equityShare: 0.5, allowedReturn: 0.1, debtCost: 0.05, spent: 1000, life: 40, months: 9 }).steps, 'Missed while it waits')).not.toMatch(/0\.8 years/));
  it('ceilingTest: books exactly at the ceiling are not below it', () => expect(said(ceilingTest({ book: 3000, value: 3000, tax: 0 }).steps, 'Room under the ceiling')).not.toMatch(/are below the ceiling/));
  it('crossCheck: with no wells flowing there is no mistake to avoid', () => expect(said(crossCheck({ price: 450, production: 0, perFlowing: 35_000, acres: 10_000 }).steps, 'For each acre')).not.toMatch(/the mistake to avoid/));
});

describe('refused, and accepted', () => {
  // Gas in West Texas sold below zero on 42% of trading days in 2024 (EIA). A power price below zero is accepted.
  it('a gas price below zero is refused', () => expect(() => sparkSpread({ power: 20, gas: -1, heatRate: 7 })).not.toThrow());
  // The payment is $11.1m a year and the cash is $10m.
  it('debtFor lends against cash that does not cover the payment', () => expect(() => debtFor({ cash: 10, coverage: 0.9, rate: 0.05, years: 10 })).toThrow());
  // It pays nothing and gets 15% of the cash.
  it('drillCo takes an investor who pays nothing', () => expect(() => drillCo({ wells: 10, each: 10, pays: 0, before: 0.8, after: 0.15, hurdle: 0.12, cash: [40, 30, 30], perYear: 1 })).toThrow());
  // $150m is charged against $100m on the books. The other $400m has not been spent.
  it('depletion takes the books below zero', () => expect(depletion({ book: 100, future: 400, reserves: 100, produced: 30 }).left).toBeGreaterThanOrEqual(0));
});
