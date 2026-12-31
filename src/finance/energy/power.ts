/**
 * Power: what a regulated utility may charge and what waiting costs it, when a gas plant runs and what it earns, and a wind or solar project from its output to the return on the owner’s money.
 * Power is in megawatt-hours (MWh). Prices are dollars for each MWh, gas is dollars for each MMBtu, and totals are in millions.
 */
import type { Block, Rich } from '~/core/exercise';
import { fmt } from '~/core/fmt';
import { sum } from '~/core/num';
import { $, pct } from '../events/words';
import { about, allFinite, annuity, growthFactor, irr, loanPayment, need, num, plus, ps, times, work, type Working } from '../tvm';
import { DAYS, HOURS, months as wait, notBelow, positive, share, whole, years as span } from './units';

// ------------------------------------------------------------------------------------------------ a regulated utility

export interface RateCase {
  /** What it has built, less depreciation, in millions. */
  rateBase: number;
  equityShare: number;
  /** On equity, set by the commission. */
  allowedReturn: number;
  debtCost: number;
  /** Fuel, wages, repairs. */
  operating: number; depreciation: number;
  tax?: number;
  /** Millions of MWh it expects to sell. */
  sales?: number;
}
export interface Requirement { profit: number; interest: number; incomeTax: number; /** What customers pay in a year. */ total: number; /** What lenders and shareholders get together, over the rate base. The income tax that customers pay on the profit is not in it. */ blended: number; /** Cents for each kWh. */ cents: number | null; table: Block; steps: Working[] }
/** The revenue requirement: what a commission lets a utility collect in a year. `utilityYear` in sectors.ts gives the same total and follows the rate base into next year. */
export function revenueRequirement({ rateBase, equityShare, allowedReturn, debtCost, operating, depreciation, tax = 0.25, sales }: RateCase): Requirement {
  positive('A utility needs a rate base and an allowed return above zero.', rateBase, allowedReturn, sales ?? 1);
  share('The part paid for by shareholders is a share between 0% and 100%.', equityShare);
  notBelow('Costs are zero or more.', debtCost, operating, depreciation);
  need(tax >= 0 && tax < 1, 'Tax is a share below 100%.');
  const equity = rateBase * equityShare, debt = rateBase - equity, profit = equity * allowedReturn, interest = debt * debtCost, incomeTax = (profit * tax) / (1 - tax), total = operating + depreciation + interest + profit + incomeTax, blended = (interest + profit) / rateBase, cents = sales === undefined ? null : (total / sales / 1000) * 100;
  return { profit, interest, incomeTax, total, blended, cents, table: { type: 'table', unit: 'usdm', rows: [['Fuel and running costs', operating], ['Depreciation', depreciation], ['Interest', interest], ['Profit', profit], ['Income tax on that profit', incomeTax], ['What customers pay', total]], totals: [5] }, steps: [
    work('Allowed profit', profit, 'usdm', `Shareholders paid for ${pct(equityShare)} of the rate base, and the commission allows them ${pct(allowedReturn)} on it.`, `${$(rateBase)} * ${pct(equityShare)} * ${pct(allowedReturn)} = ${$(profit)}`),
    work('Interest', interest, 'usdm', `Lenders paid for the other ${$(debt)}. Their interest is passed on at cost.`, `${$(debt)} * ${pct(debtCost)} = ${$(interest)}`),
    work('Income tax', incomeTax, 'usdm', 'The profit is what is left after tax, so customers pay the tax on top. Divide by one minus the tax rate to get the profit before tax, and take off the profit.', `${$(profit)} / (1 - ${pct(tax)}) - ${$(profit)} = ${$(incomeTax)}`),
    work('What customers pay', total, 'usdm', 'Add running costs and depreciation. The industry calls the total the revenue requirement.', `${plus([operating, depreciation, interest, profit, incomeTax])} = ${$(total)}`),
    ...(cents !== null ? [work('For each kilowatt-hour, in cents', cents, 'num', `Spread it over the ${num(sales!)} million MWh it expects to sell. If people use less, it collects less until rates are set again.`, `${num(total)} / ${num(sales! * 1000)} * 100 = ${num(cents)}`)] : []),
  ] };
}
/** Regulatory lag: a new line is running, and rates do not include it yet. Every year of waiting is taken to be like the first. */
export function regulatoryLag({ rateBase, equityShare, allowedReturn, debtCost, spent, life, months, tax = 0.25 }: Pick<RateCase, 'rateBase' | 'equityShare' | 'allowedReturn' | 'debtCost' | 'tax'> & { /** On the new line. */ spent: number; /** Years it is depreciated over. */ life: number; /** From the day it runs until rates go up. */ months: number }): { allowed: number; earned: number; return: number; missed: number; steps: Working[] } {
  positive('This needs a rate base, a new line, its life and an allowed return above zero.', rateBase, spent, life, allowedReturn, equityShare);
  share('The part paid for by shareholders is a share between 0% and 100%.', equityShare);
  notBelow('Interest and months of waiting are zero or more.', debtCost, months);
  need(tax >= 0 && tax < 1, 'Tax is a share below 100%.');
  const old = rateBase * equityShare * allowedReturn, equity = (rateBase + spent) * equityShare, allowed = equity * allowedReturn, interest = spent * (1 - equityShare) * debtCost, worn = spent / life, costs = (interest + worn) * (1 - tax);
  if (months === 0) return { allowed, earned: allowed, return: allowedReturn, missed: 0, steps: [work('Missed while it waits', 0, 'usdm', `Rates go up on the day the line starts to run, so the company earns the ${pct(allowedReturn)} it is allowed and misses nothing.`)] };
  const earned = old - costs, made = earned / equity, missed = ((allowed - earned) * months) / 12;
  return { allowed, earned, return: made, missed, steps: [
    work('Profit from the old rates', old, 'usdm', 'Customers still pay for the old rate base only.', `${$(rateBase)} * ${pct(equityShare)} * ${pct(allowedReturn)} = ${$(old)}`),
    work('Cost of the new line, after tax', costs, 'usdm', `The line runs, so it costs ${$(interest)} of interest and ${$(worn)} of depreciation a year, and nobody pays for either yet.`, `(${$(interest)} + ${$(worn)}) * (1 - ${pct(tax)}) = ${$(costs)}`),
    work('Return it really earns', made, 'pct', `Shareholders now have ${$(equity)} in it. The commission allows ${pct(allowedReturn)} and the company earns less, and that gap is why utilities like rates that adjust every year.`, `(${plus([old, -costs])}) / ${$(equity)} = ${about(made)}`),
    work('Missed while it waits', missed, 'usdm', `It falls ${$(allowed - earned)} a year short of the ${$(allowed)} it is allowed, for ${months % 12 ? wait(months) : span(months / 12)}. Rates are set for the future, so that money is usually gone for good.`, `(${plus([allowed, -earned])}) * ${num(months)} / 12 = ${$(missed)}`),
  ] };
}

// ------------------------------------------------------------------------------------------------ a plant with no regulator

export interface GasPlant { /** Megawatts. */ capacity: number; /** MMBtu of gas for each MWh. */ heatRate: number; /** Dollars for each MWh besides fuel. */ variable?: number }
/** What one MWh leaves after the gas it takes. Both prices can be below zero: power on a windy night, and gas where the pipes are full. */
export function sparkSpread({ power, gas, heatRate, variable = 0 }: { power: number; gas: number; heatRate: number; variable?: number }): { fuel: number; spread: number; runs: boolean; /** Power over gas: the heat rate that the two prices imply. A plant that needs less gas than this for each MWh has something left after fuel. Null when gas is not above zero. */ market: number | null; steps: Working[] } {
  need(allFinite(power, gas), 'The prices of power and gas have to be numbers.');
  positive('A gas plant needs a heat rate above zero.', heatRate);
  notBelow('Other costs are zero or more.', variable);
  const fuel = heatRate * gas, spread = power - fuel, room = spread - variable, runs = room > 1e-9, even = Math.abs(room) <= 1e-9, others = variable ? ` and the other ${ps(variable)} it takes to run` : '';
  const why = gas < 0 ? (runs ? `Together, the power and the gas bring in ${ps(spread)} for each MWh${variable ? ` and running takes another ${ps(variable)}` : ''}, so the plant runs.` : even ? `Together, the power and the gas bring in ${variable ? 'exactly what running takes' : 'nothing'}, so there is nothing to gain from running.` : spread < 0 ? 'It would pay more to get rid of the power than it is paid for the gas, so the plant stays off.' : `Together, the power and the gas bring in ${ps(spread)} for each MWh and running takes another ${ps(variable)}, so the plant stays off.`)
    : runs ? `Power sells for more than the fuel costs${variable ? ` and more than the other ${ps(variable)} it takes to run` : ''}, so the plant runs.` : even ? `Power pays for the fuel${others} and leaves nothing, so there is nothing to gain from running.` : spread > -1e-9 ? `Power covers the fuel, but not the other ${ps(variable)} it takes to run, so the plant stays off.` : 'Power does not cover the fuel, so the plant stays off.';
  return { fuel, spread, runs, market: gas > 0 ? power / gas : null, steps: [
    work('Fuel for one MWh', fuel, 'ps', `The plant burns ${num(heatRate)} MMBtu for each MWh. That is its heat rate${gas < 0 ? '. Gas is below zero, so the plant is paid to take it.' : ', and lower is better.'}`, `${num(heatRate)} * ${gas < 0 ? `(${ps(gas)})` : ps(gas)} = ${ps(fuel)}`),
    work('Spark spread', spread, 'ps', why, `${plus([power, -fuel], ps)} = ${ps(spread)}`),
  ] };
}
/** What happens to an efficient plant when the last plant needed sets the price of power. */
export function marginalPrice({ gas, setter, own }: { gas: number; /** Heat rate of the plant that sets the price. */ setter: number; own: number }): { power: number; spread: number; steps: Working[] } {
  need(allFinite(gas), 'The gas price has to be a number.');
  positive('Both plants need a heat rate above zero.', setter, own);
  const power = setter * gas, spread = power - own * gas;
  return { power, spread, steps: [
    work('Price of power', power, 'ps', `The last plant needed burns ${num(setter)} MMBtu for each MWh, and its fuel cost sets the price for everyone.`, `${num(setter)} * ${gas < 0 ? `(${ps(gas)})` : ps(gas)} = ${ps(power)}`),
    work('Left for this plant', spread, 'ps', own === setter ? 'It needs exactly as much gas as the plant that sets the price, so nothing is left.' : gas === 0 ? 'Gas costs nothing here, so power sells for nothing and no plant has anything left.' : gas < 0 ? `A plant is paid to burn gas at this price. This one burns ${own < setter ? 'less than the plant that sets the price, so it comes out behind' : 'more than the plant that sets the price, so it comes out ahead'}.` : own < setter ? 'It needs less gas for the same power, so it keeps the difference. Dearer gas makes that difference bigger.' : 'It needs more gas than the plant that sets the price, so it would lose money and stays off.', `${ps(power)} ${gas < 0 ? '+' : '-'} ${num(own)} * ${ps(Math.abs(gas))} = ${ps(spread)}`),
  ] };
}

/** Hours of the year that share a power price. */
export interface HourBlock { name: string; hours: number; power: number }
export interface PlantYear { rows: { name: string; hours: number; power: number; spread: number; /** The spread less the other costs of running: what one MWh really leaves. */ left: number; runs: boolean; /** Millions. */ made: number }[]; output: number; factor: number; margin: number; capacityPaid: number; ebitda: number; table: Block; steps: Working[] }
/** A year of a gas plant: it runs in the hours when power pays for the fuel, may be paid for being ready, and has its fixed costs either way. */
export function plantYear({ plant, gas, blocks, ready = 0, fixed = 0 }: { plant: GasPlant; gas: number; blocks: readonly HourBlock[]; /** Capacity payment, in dollars for each MW a day. */ ready?: number; /** Millions a year. */ fixed?: number }): PlantYear {
  positive('A plant needs capacity.', plant.capacity);
  notBelow('Hours, the capacity payment and fixed costs are zero or more.', ready, fixed, ...blocks.map((b) => b.hours));
  need(blocks.length > 0 && sum(blocks.map((b) => b.hours)) <= HOURS + 1e-6, 'A year has 8,760 hours.');
  const { capacity, heatRate, variable = 0 } = plant, rows = blocks.map((b) => { const s = sparkSpread({ power: b.power, gas, heatRate, variable }), each = s.spread - variable; return { ...b, spread: s.spread, left: each, runs: s.runs, made: s.runs ? (capacity * b.hours * each) / 1e6 : 0 }; });
  const on = sum(rows.filter((r) => r.runs).map((r) => r.hours)), output = (capacity * on) / 1e6, factor = on / HOURS, margin = sum(rows.map((r) => r.made)), capacityPaid = (ready * capacity * DAYS) / 1e6, ebitda = margin + capacityPaid - fixed;
  return { rows, output, factor, margin, capacityPaid, ebitda, table: { type: 'table', head: ['', 'Hours', 'Power', 'Spark spread', ...(variable ? ['After other costs'] : []), 'Runs', 'Makes'], rows: [...rows.map((r) => [r.name, whole(r.hours), fmt(r.power, 'ps'), fmt(r.spread, 'ps'), ...(variable ? [fmt(r.left, 'ps')] : []), r.runs ? 'yes' : 'no', fmt(r.made, 'usdm')]), ['The year', whole(sum(rows.map((r) => r.hours))), '', '', ...(variable ? [''] : []), '', fmt(margin, 'usdm')]], totals: [rows.length] }, steps: [
    work('Hours it runs', on, 'int', `It runs when power pays for the gas${variable ? ' and the other costs of running' : ''}, and stays off the rest of the time. That is ${about(factor)} of the year.`, rows.filter((r) => r.runs).length > 1 ? `${rows.filter((r) => r.runs).map((r) => whole(r.hours)).join(' + ')} = ${whole(on)}` : undefined),
    work('Made from running', margin, 'usdm', `${variable ? `Take the other ${ps(variable)} off each spark spread. Multiply what is left` : 'Multiply the spark spread'} by the hours and the ${whole(capacity)} MW, for each block in which it runs, and add them up.${rows.length > 1 ? ' A few expensive hours can matter more than all the others.' : ''}`, rows.filter((r) => r.runs).length > 1 && rows.length <= 5 ? `${plus(rows.filter((r) => r.runs).map((r) => r.made))} = ${$(margin)}` : undefined),
    ...(ready ? [work('Paid for being ready', capacityPaid, 'usdm', `Some markets pay for each MW that can be counted on, whether or not it runs. Here that is ${ps(ready)} a day. Most of Texas has no such payment.`, `${num(capacity / 1e6, 6)} * ${ps(ready)} * ${DAYS} = ${$(capacityPaid)}`)] : []),
    ...(fixed || ready ? [work('EBITDA', ebitda, 'usdm', !fixed ? 'Add the two.' : ready ? 'Add the two, and take off the wages and repairs that are there either way.' : 'Take off the wages and repairs that are there either way.', `${plus([margin, ...(ready ? [capacityPaid] : []), ...(fixed ? [-fixed] : [])])} = ${$(ebitda)}`)] : []),
  ] };
}

// ------------------------------------------------------------------------------------------------ wind and solar

/** Say this wherever a credit appears. */
export const CREDIT_NOTE: Rich = 'What a tax credit is worth, and who can still claim it, depends on current law and on when the project is started and finished. Look it up before using a number.';
export type Credit = { kind: 'none' } | /** Dollars for each MWh in the first years. It stays flat here, and the real one is raised with inflation. */ { kind: 'production'; perMwh: number; years: number } | /** A share of the cost, at the start. */ { kind: 'investment'; share: number };
export interface Renewable {
  /** Megawatts. */ capacity: number;
  /** Output over what it would make running flat out all year. */ factor: number;
  /** What the buyer pays under a long contract, for each MWh, and how much that rises a year. */ price: number; rises?: number;
  /** Lost output each year, as a share. */ fades?: number;
  /** Millions a year to run. */ running: number;
  /** Millions to build. */ cost: number;
  years: number; credit?: Credit;
  /** Left out: no loan. The loan is as big as the cash can carry. */ loan?: { rate: number; years: number; /** Cash over debt payments, at least, in every year of the loan. */ coverage: number };
}
export interface RenewableYear { year: number; output: number; sales: number; running: number; cash: number; credit: number; payment: number; owner: number }
export interface RenewableResult { output: number; rows: RenewableYear[]; debt: number; /** What owners put in after the loan and any credit at the start. */ equity: number; /** Return with no loan, and with it. */ irr: number | null; levered: number | null; steps: Working[]; table: Block }

/** Megawatt-hours in a year, in millions. */
export const outputOf = (capacity: number, factor: number): number => (capacity * HOURS * factor) / 1e6;
/** The biggest loan whose level payments the cash covers `coverage` times. */
export function debtFor({ cash, coverage, rate, years }: { /** Millions a year. */ cash: number; coverage: number; rate: number; years: number }): { payment: number; debt: number; steps: Working[] } {
  positive('A loan needs cash and years above zero.', cash, years);
  need(Number.isFinite(coverage) && coverage >= 1, 'A lender wants at least as much cash as the payment, so the coverage is 1.0x or more.');
  notBelow('Interest is zero or more.', rate);
  const payment = cash / coverage, debt = annuity(payment, rate, years), room = 1 - 1 / coverage;
  return { payment, debt, steps: [
    work('Payment the cash can carry', payment, 'usdm', room > 0.0005 ? `The lender wants cash of ${times(coverage)} each payment. So the cash can fall ${about(room)} in a windless or cloudy year before it no longer covers the payment.` : 'All of the cash goes to the lender, so one windless or cloudy year breaks the loan.', `${$(cash)} / ${num(coverage)} = ${$(payment)}`),
    work('Size of the loan', debt, 'usdm', `A loan is worth its payments. Discount ${span(years)} of them at ${pct(rate)}.`, rate > 0 ? `${$(payment)} * (1 - 1 / (1 + ${pct(rate)})^${num(years)}) / ${pct(rate)} = ${$(debt)}` : undefined),
  ] };
}
/** What a higher or lower rate does to a contract that pays the same every year. The longer it runs, the more it moves, like a bond. */
export function contractValue({ cash, years, rate, to }: { cash: number; years: number; rate: number; /** The new rate. */ to: number }): { before: number; after: number; change: number; steps: Working[] } {
  positive('A contract needs cash, years and rates above zero.', cash, years, rate, to);
  const before = annuity(cash, rate, years), after = annuity(cash, to, years), change = after / before - 1, line = (r: number, v: number): string => `${$(cash)} * (1 - 1 / (1 + ${pct(r)})^${num(years)}) / ${pct(r)} = ${$(v)}`;
  return { before, after, change, steps: [
    work(`Worth at ${pct(rate)}`, before, 'usdm', `It pays ${$(cash)} a year for ${span(years)}, and nothing in the contract lets that rise.`, line(rate, before)),
    work(`Worth at ${pct(to)}`, after, 'usdm', to === rate ? 'The payments are the same and so is the rate.' : 'The payments are the same and they are discounted at the new rate.', line(to, after)),
    work('Change', change, 'pct', to === rate ? 'The rate did not move, so the contract is worth the same.' : `The further away the cash is, the more ${to > rate ? 'a higher rate takes off' : 'a lower rate adds to'} it.`, `${$(after)} / ${$(before)} - 1 = ${about(change)}`),
  ] };
}
/** What each MWh has to sell for so that a plant earns `rate` on its cost and nothing more. */
export function levelizedCost({ cost, running, output, rate, years, fuel = 0 }: { cost: number; running: number; /** Millions of MWh a year. */ output: number; rate: number; years: number; /** Dollars for each MWh, for a plant that burns something. */ fuel?: number }): { perYear: number; cost: number; steps: Working[] } {
  positive('This needs a cost, output and years above zero.', cost, output, years);
  notBelow('Running costs, fuel and the rate are zero or more.', running, fuel, rate);
  const perYear = loanPayment({ amount: cost, rate, years, perYear: 1 }), lcoe = (perYear + running) / output + fuel;
  return { perYear, cost: lcoe, steps: [
    work('Cost of building it, each year', perYear, 'usdm', `Spread ${$(cost)} over ${span(years)} at ${pct(rate)}, the way a loan is paid back.`, rate > 0 ? `${$(cost)} * ${pct(rate)} / (1 - 1 / (1 + ${pct(rate)})^${num(years)}) = ${$(perYear)}` : undefined),
    work('Levelized cost of each MWh', lcoe, 'ps', `Add the cost of running it, and divide by the ${num(output, 3)} million MWh it makes${fuel ? '. Then add the fuel' : ''}. It says nothing about when the power comes, so sun at noon and a gas plant at night are hard to compare on it.`, `(${num(perYear, 3)} + ${num(running, 3)}) / ${num(output, 6)}${fuel ? ` + ${ps(fuel)}` : ''} = ${ps(lcoe)}`),
  ] };
}
/**
 * A wind or solar project from its output to the owner’s return. Everything is before income tax, and a credit counts as cash to an owner who can use it.
 * The loan is sized on the lowest cash of its years, without a production credit, and it is never larger than the cost less a credit at the start.
 */
export function renewable(p: Renewable): RenewableResult {
  const { capacity, factor, price, rises = 0, fades = 0, running, cost, years, credit = { kind: 'none' }, loan } = p;
  positive('A project needs capacity, a price, a cost and years above zero.', capacity, price, cost, years);
  need(factor <= 0.7, 'No wind or solar project makes more than about 70% of what it could, so the capacity factor has to be lower.');
  need(factor > 0 && fades >= 0 && fades < 1 && Number.isFinite(rises) && Number.isInteger(years), 'The capacity factor and the fade are shares, and the contract runs for whole years.');
  notBelow('Running costs are zero or more.', running);
  if (credit.kind === 'investment') need(credit.share >= 0 && credit.share < 1, 'An investment credit pays for a part of the cost, so it is a share below 100%.');
  if (credit.kind === 'production') notBelow('A production credit is zero or more.', credit.perMwh, credit.years);
  const output = outputOf(capacity, factor), first = output * price - running;
  need(first > 0, 'The project does not cover its running costs, so there is nothing to finance.');
  need(!loan || loan.years <= years, 'The loan cannot run longer than the contract that pays it.');
  const made = (i: number): number => output * (1 - fades) ** i, paid = (i: number): number => price * growthFactor(rises, i), cashIn = (i: number): number => made(i) * paid(i) - running;
  // Output can fade faster than the price rises, so the year that is hardest for the loan is not always the first.
  const low = loan ? Array.from({ length: loan.years }, (_, i) => i).reduce((a, b) => (cashIn(b) < cashIn(a) - 1e-9 ? b : a), 0) : 0, worst = cashIn(low);
  need(!loan || (Number.isInteger(loan.years) && loan.years > 0), 'The loan runs for whole years.');
  need(!loan || worst > 0, 'The project stops covering its running costs before the loan is paid back, so the loan has to be shorter.');
  const sized = loan ? debtFor({ cash: worst, coverage: loan.coverage, rate: loan.rate, years: loan.years }) : null, upfront = credit.kind === 'investment' ? cost * credit.share : 0, needs = cost - upfront, capped = !!sized && sized.debt > needs, debt = capped ? needs : (sized?.debt ?? 0), owed = !loan || !sized ? 0 : capped ? loanPayment({ amount: needs, rate: loan.rate, years: loan.years, perYear: 1 }) : sized.payment, equity = Math.max(0, needs - debt);
  const rows = Array.from({ length: years }, (_, i): RenewableYear => {
    const year = i + 1, mwh = made(i), sales = mwh * paid(i), cash = sales - running, extra = credit.kind === 'production' && year <= credit.years ? mwh * credit.perMwh : 0, payment = loan && year <= loan.years ? owed : 0;
    return { year, output: mwh, sales, running, cash, credit: extra, payment, owner: cash + extra - payment };
  });
  const falls = fades > 0 && rises < 0 ? 'Output fades and the price falls' : rises < 0 ? 'The price falls' : rises > 0 ? 'The price rises, but not enough to make up for the output that fades' : 'Output fades';
  // With a loan that stops at the cost, the payment the cash could carry is never made.
  const carries = !sized ? [] : capped && loan!.coverage === 1 ? [{ ...sized.steps[0], say: 'This is the most it could pay if all of the cash went to the lender.' }, ...sized.steps.slice(1)] : sized.steps;
  const plain = irr([upfront - cost, ...rows.map((r) => r.cash + r.credit)]), levered = loan ? (equity > 1e-9 ? irr([-equity, ...rows.map((r) => r.owner)]) : null) : plain, show = rows.filter((r) => r.year <= 3 || r.year === years);
  return { output, rows, debt, equity, irr: plain, levered, table: { type: 'table', unit: 'usdm', head: ['', ...show.map((r) => `Year ${r.year}`)], rows: ([['Sales', (r) => r.sales], ['Running costs', (r) => -r.running], ['Cash', (r) => r.cash], ...(credit.kind === 'production' ? [['Tax credit', (r: RenewableYear) => r.credit]] : []), ...(loan ? [['Debt payment', (r: RenewableYear) => -r.payment]] : []), ['To the owners', (r) => r.owner]] as [string, (r: RenewableYear) => number][]).map(([label, of]) => [label, ...show.map(of)]), totals: [2, 3 + (credit.kind === 'production' ? 1 : 0) + (loan ? 1 : 0)] }, steps: [
    work('MWh in a year', output * 1e6, 'int', `The wind and the sun are not always there, so it makes ${pct(factor)} of what it could. That share is its capacity factor.`, `${num(capacity)} * ${whole(HOURS)} * ${pct(factor)} = ${whole(output * 1e6)}`),
    work('Cash in the first year', first, 'usdm', `The contract pays ${ps(price)} for each MWh, and it sells ${num(output, 6)} million of them. There is no fuel to buy.`, `${num(output, 6)} * ${ps(price)} - ${$(running)} = ${$(first)}`),
    ...(credit.kind === 'production' && credit.years >= 1 ? [work('Production credit in the first year', output * credit.perMwh, 'usdm', `It gets ${ps(credit.perMwh)} of tax credit for each MWh ${credit.years < 2 ? 'in the first year' : `over the first ${span(credit.years)}`}. ${CREDIT_NOTE}`, `${num(output, 6)} * ${ps(credit.perMwh)} = ${$(output * credit.perMwh)}`)] : []),
    ...(credit.kind === 'investment' ? [work('Investment credit', upfront, 'usdm', `It gets ${pct(credit.share)} of its cost back as a tax credit at the start. ${CREDIT_NOTE}`, `${$(cost)} * ${pct(credit.share)} = ${$(upfront)}`)] : []),
    ...(low > 0 ? [work('Cash in the lowest year of the loan', worst, 'usdm', `${falls}, so of the ${loan!.years} years the loan runs, year ${low + 1} brings in the least. The lender sizes the loan on that year.`, `${num(made(low), 6)} * ${ps(paid(low))} - ${$(running)} = ${$(worst)}`)] : []),
    ...carries,
    ...(capped ? [work('What the lender really lends', debt, 'usdm', `The cash could carry more than there is to pay for. The loan stops at the cost${upfront ? ' less the credit' : ''}, and the payment comes down to ${$(owed)}. The cash covers that ${times(worst / owed)}. Most lenders stop sooner, because they want the owners to have money in it too.`)] : []),
    ...(sized ? [work('Left for the owners to pay', equity, 'usdm', capped ? 'The owners put in nothing, so there is no return on their money to work out.' : `Take the loan${upfront ? ' and the credit' : ''} off the cost.`, `${plus([cost, -debt, ...(upfront ? [-upfront] : [])])} = ${$(equity)}`)] : []),
    ...(plain !== null ? [work(loan ? 'Return with no loan' : 'Return', plain, 'pct', `This is the yearly return on the whole cost over ${span(years)}, ${credit.kind === 'none' ? '' : 'with the credit and '}before income tax.`)] : []),
    ...(loan && levered !== null ? [work('Return to the owners', levered, 'pct', plain === null ? 'The project alone has no yearly return to compare it with.' : Math.abs(plain - loan.rate) < 0.0005 ? 'The loan costs about what the project earns, so borrowing hardly changes the return.' : levered > plain ? `The loan costs ${pct(loan.rate)} and the project earns more than that, so borrowing lifts the return.` : `The loan costs more than the project earns, so borrowing lowers the return.`)] : []),
  ] };
}

/** Made up, with plausible numbers. */
export const EXAMPLE_PLANT: GasPlant = { capacity: 500, heatRate: 7, variable: 2 };
export const EXAMPLE_YEAR: readonly HourBlock[] = [
  { name: 'Nights and sunny afternoons', hours: 3500, power: 20 },
  { name: 'Ordinary hours', hours: 4000, power: 34 },
  { name: 'Evenings', hours: 1200, power: 58 },
  { name: 'The worst days of the year', hours: 60, power: 900 },
];
export const EXAMPLE_PROJECT: Renewable = { capacity: 100, factor: 0.25, price: 40, running: 1.5, cost: 105, years: 25, fades: 0.005, credit: { kind: 'investment', share: 0.3 }, loan: { rate: 0.06, years: 15, coverage: 1.3 } };
