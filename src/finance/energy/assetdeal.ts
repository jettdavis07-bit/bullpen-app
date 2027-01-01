/**
 * Buying wells and land instead of a company: what is handed over at closing, how a price splits between flowing wells and land, and a DrillCo, where an investor pays for wells until it has earned an agreed return.
 */
import type { Block } from '~/core/exercise';
import { cap, fmt, list } from '~/core/fmt';
import { sum } from '~/core/num';
import { $, pct } from '../events/words';
import { about, allFinite, effectiveRate, irr, need, nominalRate, npv, num, plus, ps, times, work, type Working } from '../tvm';
import { landPrice, type LandDeal } from './metrics';
import { months, notBelow, positive, share, usd, wells as count, whole } from './units';

// ------------------------------------------------------------------------------------------------ closing day

export interface ClosingInput {
  /** As of the effective date, in millions. */
  price: number;
  /** What the wells brought in after costs in each month from the effective date to closing. The seller collected it. */
  collected: readonly number[];
  /** What the seller spent since the effective date on wells the buyer will own, or had already paid ahead for them. */
  spent?: number;
  /** For wells or land the seller turned out not to own in full. */
  title?: number;
  /** Paid when the contract was signed. */
  deposit?: number;
}
/** The price is set at the effective date, and the buyer owns what happens from then on. So the cash the seller collected since comes off, and what it spent goes on. */
export function closing({ price, collected, spent = 0, title = 0, deposit = 0 }: ClosingInput): { collected: number; adjusted: number; due: number; table: Block; steps: Working[] } {
  positive('A deal needs a price above zero.', price);
  need(allFinite(...collected), 'What the wells brought in each month has to be a number.');
  notBelow('What was spent, title problems and the deposit are zero or more.', spent, title, deposit);
  const got = sum(collected), adjusted = price - got + spent - title, due = adjusted - deposit, n = collected.length;
  const moves = [...(got > 0 ? ['take off what the seller collected'] : got < 0 ? ['add what the seller paid to run the wells'] : []), ...(spent ? [n ? 'add what the seller spent on wells the buyer now owns' : 'add what the seller had already paid ahead for wells the buyer now owns'] : []), ...(title ? ['take off what the seller turned out not to own'] : [])];
  return { collected: got, adjusted, due, table: { type: 'table', rows: [['Price at the effective date', fmt(price, 'usdm')], ['Cash the seller collected since', fmt(-got, 'usdm')], ...(spent ? [[n ? 'Spent by the seller since' : 'Paid ahead by the seller', fmt(spent, 'usdm')]] : []), ...(title ? [['Title problems', fmt(-title, 'usdm')]] : []), ['Price at closing', fmt(adjusted, 'usdm')], ...(deposit ? [['Deposit already paid', fmt(-deposit, 'usdm')], ['Paid on the day', fmt(due, 'usdm')]] : [])], totals: [2 + (spent ? 1 : 0) + (title ? 1 : 0), ...(deposit ? [4 + (spent ? 1 : 0) + (title ? 1 : 0)] : [])] }, steps: [
    work('Collected by the seller', got, 'usdm', n ? `Closing is ${months(n)} after the effective date. The wells have been the buyer’s since then, ${got < 0 ? 'and the seller paid for them while they cost more to run than they brought in' : got > 0 ? 'and the seller kept collecting' : 'and after costs they brought in nothing'}.` : 'Closing is on the effective date, so the seller collected nothing in between.', n > 1 && n <= 6 ? `${plus(collected)} = ${$(got)}` : undefined),
    work('Price at closing', adjusted, 'usdm', moves.length ? `Start from the price. ${cap(list(moves))}.` : 'There is nothing to settle, so the price stays as it was.', moves.length ? `${plus([price, ...(got ? [-got] : []), ...(spent ? [spent] : []), ...(title ? [-title] : [])])} = ${$(adjusted)}` : undefined),
    ...(deposit ? [work('Paid on the day', due, 'usdm', 'The deposit counts toward the price.', `${plus([adjusted, -deposit])} = ${$(due)}`)] : []),
  ] };
}

// ------------------------------------------------------------------------------------------------ is the price right

export interface AssetDeal extends LandDeal { /** Cash from the flowing wells over the next year, in millions. */ cash?: number; /** The flowing wells at a 10% rate. */ flowingValue?: number; /** Proved reserves in millions of boe. */ proved?: number }
/** One price looked at in every way a banker would try. They never agree, and the reasons why are the discussion. */
export function crossCheck(d: AssetDeal): { land: ReturnType<typeof landPrice>; rows: { label: string; value: number; unit: 'usd' | 'ps' | 'x' | 'pct' | 'usdm'; say: string }[]; steps: Working[] } {
  notBelow('Proved reserves and the value of the flowing wells are zero or more.', d.proved ?? 0, d.flowingValue ?? 0);
  const land = landPrice(d), extra: Working[] = [];
  const add = (label: string, value: number, unit: 'usd' | 'ps' | 'x' | 'pct', say: string, math: string): void => { extra.push(work(label, value, unit, say, math)); };
  if (d.production > 0) add('Price for each flowing boe a day', (d.price * 1e6) / d.production, 'usd', 'Quick, and it puts the value of the land into the wells.', `${usd(d.price * 1e6)} / ${whole(d.production)} = ${usd((d.price * 1e6) / d.production)}`);
  if (d.cash && d.cash > 0) add('Price over next year’s cash', d.price / d.cash, 'x', 'Fast-falling wells need a low number here, because the second year brings in much less.', `${$(d.price)} / ${$(d.cash)} = ${times(d.price / d.cash)}`);
  if (d.proved) add('Price for each proved boe', d.price / d.proved, 'ps', 'Ask how much of it still has to be drilled.', `${num(d.price)} / ${num(d.proved)} = ${ps(d.price / d.proved)}`);
  if (d.flowingValue) add('Covered by flowing wells', d.flowingValue / d.price, 'pct', d.flowingValue >= d.price ? 'The flowing wells alone are worth the price at 10%, so the land is a bonus.' : `The flowing wells are worth ${$(d.flowingValue)} at 10%. The rest of the price only comes back if new wells get drilled and work.`, `${$(d.flowingValue)} / ${$(d.price)} = ${about(d.flowingValue / d.price)}`);
  const steps = [...land.steps, ...extra];
  return { land, rows: steps.map((s) => ({ label: s.label, value: s.value, unit: s.unit as 'usd', say: String(s.say) })), steps };
}

// ------------------------------------------------------------------------------------------------ a DrillCo

export interface DrillCo {
  wells: number;
  /** What one well costs, in millions. */
  each: number;
  /** The part of the cost the investor pays. */
  pays: number;
  /** The investor’s share of the cash until it has earned its return, and after that. */
  before: number; after: number;
  /** The return it has to earn first, a year. */
  hurdle: number;
  /** What all of the wells bring in after running costs, in millions, period by period. The wells are paid for one period before the first. */
  cash: readonly number[];
  /** Periods in a year: 12 for months. */
  perYear?: number;
}
export interface DrillCoRow { period: number; cash: number; investor: number; company: number; /** What the investor still has to get back at the end of the period. */ owed: number }
export interface DrillCoResult { /** Paid at the start. */ investorPays: number; companyPays: number; rows: DrillCoRow[]; /** The period in which the investor’s share drops. Null when it never earns its return. */ turns: number | null; investor: { got: number; multiple: number; irr: number | null }; company: { got: number; multiple: number; irr: number | null }; /** Value at 10% of the company’s side, and of drilling all of it alone. */ value: number; alone: number; table: Block; steps: Working[] }
/**
 * An investor pays most of the cost of a group of wells and takes most of the cash until it has earned its return. Then most of the wells go back to the company.
 * What the investor is owed grows at the hurdle rate every period. In the period where it is paid off, only the cash needed for that is split the old way.
 */
export function drillCo({ wells, each, pays, before, after, hurdle, cash, perYear = 12 }: DrillCo): DrillCoResult {
  positive('A DrillCo needs wells, a cost, an investor who pays and a return to reach.', wells, each, pays, hurdle, perYear);
  share('Each share is between 0% and 100%.', pays, before, after);
  need(before > 0 && after <= before, 'The investor’s share has to be above zero and cannot go up after it has earned its return.');
  need(cash.length > 0 && allFinite(...cash) && cash.every((c) => c >= 0), 'Give what the wells bring in, zero or more, for at least one period.');
  const cost = wells * each, investorPays = cost * pays, companyPays = cost - investorPays, grows = nominalRate(hurdle, perYear) / perYear;
  let owed = investorPays, turns: number | null = null;
  const rows = cash.map((c, i): DrillCoRow => {
    if (turns !== null) return { period: i + 1, cash: c, investor: c * after, company: c * (1 - after), owed: 0 };
    const due = owed * (1 + grows), old = Math.min(c, due / before), investor = old * before + (c - old) * after;
    owed = Math.max(0, due - old * before);
    if (owed < 1e-9) { owed = 0; turns = i + 1; }
    return { period: i + 1, cash: c, investor, company: c - investor, owed };
  });
  const side = (paid: number, of: (r: DrillCoRow) => number) => { const flows = [-paid, ...rows.map(of)], r = paid > 0 ? irr(flows) : null, got = sum(rows.map(of)); return { flows, got, multiple: paid > 0 ? got / paid : 0, irr: r === null ? null : effectiveRate(r * perYear, perYear) }; };
  const investor = side(investorPays, (r) => r.investor), company = side(companyPays, (r) => r.company), tenth = nominalRate(0.1, perYear) / perYear, value = npv(tenth, company.flows), alone = npv(tenth, [-cost, ...cash]), one = perYear === 12 ? 'month' : 'period', total = sum(cash), part = total ? investor.got / total : 0, worth = npv(tenth, [0, ...cash]), early = total > 0 && npv(tenth, [0, ...rows.map((r) => r.investor)]) / worth > part + 1e-6, exact = investor.irr !== null && Math.abs(investor.irr - hurdle) < 5e-6, yearly = (xs: DrillCoRow[], of: (r: DrillCoRow) => number) => sum(xs.map(of)), years = Math.min(5, Math.ceil(rows.length / perYear));
  // The two sides together are the wells drilled alone, so what the company loses by sharing is what the investor makes beyond 10% a year.
  const against = `Drilling alone would be worth ${$(alone) === $(value) ? 'the same' : Math.abs(alone) < 5e-4 ? 'nothing' : $(alone)}`, needs = `it would have to find ${$(cost)} first`;
  const compare = $(alone) === $(value) ? `${against}, but ${needs}.${Math.abs(alone - value) < 1e-6 ? ' The investor earns exactly the 10% used here, so none of the value goes to it.' : ''}` : alone > value ? `${against}, and ${needs}. The difference is the price of someone else’s money.` : value < 0 ? `${against}, so the company loses less with the investor in.` : `${against}, so the company is better off with the investor in, who earns less than 10% a year.`;
  return { investorPays, companyPays, rows, turns, investor: { got: investor.got, multiple: investor.multiple, irr: investor.irr }, company: { got: company.got, multiple: company.multiple, irr: company.irr }, value, alone, table: { type: 'table', unit: 'usdm', head: ['', 'Paid in', ...Array.from({ length: years }, (_, i) => `Year ${i + 1}`), ...(rows.length > years * perYear ? ['Later'] : [])], rows: ([['Cash from the wells', cost, (r) => r.cash], ['To the investor', investorPays, (r) => r.investor], ['To the company', companyPays, (r) => r.company]] as [string, number, (r: DrillCoRow) => number][]).map(([label, paid, of]) => [label, -paid, ...Array.from({ length: years }, (_, i) => yearly(rows.slice(i * perYear, (i + 1) * perYear), of)), ...(rows.length > years * perYear ? [yearly(rows.slice(years * perYear), of)] : [])]) }, steps: [
    work('Cost of the wells', cost, 'usdm', `${count(wells)} at ${$(each)}${wells === 1 ? '' : ' each'}.`, `${num(wells)} * ${$(each)} = ${$(cost)}`),
    work('Paid by the investor', investorPays, 'usdm', companyPays > 0 ? `It pays ${pct(pays)}. The company pays the other ${$(companyPays)} and gets ${wells === 1 ? 'the whole well' : `all ${whole(wells)} wells`} drilled.` : `It pays for all of it, and the company puts in nothing.`, `${$(cost)} * ${pct(pays)} = ${$(investorPays)}`),
    work(turns === null ? 'Still owed at the end' : `The ${one} the wells turn back`, turns ?? rows[rows.length - 1].owed, turns === null ? 'usdm' : 'int', turns === null ? `The investor takes ${pct(before)} of the cash and still never earns ${pct(hurdle)} a year, so its share never drops.` : `The investor takes ${pct(before)} of the cash until it has earned ${pct(hurdle)} a year on what it paid. ${after === before ? 'After that its share stays the same.' : after ? `After that it keeps ${pct(after)}.` : 'After that all of the cash goes to the company.'}`),
    ...(investor.irr !== null ? [work('What the investor earns a year', investor.irr, 'pct', turns === null ? `It gets back ${times(investor.multiple)} its money. That is less than it asked for, and the wells are the only thing it can look to.${rows.length < perYear && investor.multiple < 1 ? ` The wells ran for only ${rows.length} ${one}${rows.length === 1 ? '' : 's'}, so the loss over a whole year looks larger than it is.` : ''}` : `${exact ? `It earns what it asked for and nothing more, because ${after ? 'the wells bring in nothing after that' : 'its share ends there'}.` : `This is above ${pct(hurdle)}, because it keeps its ${after === before ? '' : 'smaller '}share for as long as the wells run.`} It gets back ${times(investor.multiple)} its money.`)] : []),
    work('Value to the company', value, 'usdm', `Discounted at 10%, its side is worth ${$(value)}${companyPays > 0 ? ` after the ${$(companyPays)} it puts in` : ', and it puts in nothing'}. ${compare}`),
    work('Share of the cash that goes to the investor', part, 'pct', !total ? 'The wells bring in nothing, so there is nothing to share.' : `This is over the whole life of the wells. ${early ? 'Early cash is worth more, so its share of the value is higher than this.' : cash.filter((c) => c > 0).length === 1 ? 'All of the cash comes at the same time, so it gets the same part of the value.' : 'Its share never changes, so it gets the same part of the value.'}`, total ? `${$(investor.got)} / ${$(total)} = ${about(part)}` : undefined),
  ] };
}
