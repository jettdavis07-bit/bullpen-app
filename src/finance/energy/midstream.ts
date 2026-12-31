/**
 * Pipelines and gas plants: what each kind of contract earns and what a price move does to it, promised volumes, the walk from EBITDA to cash for owners, and what the company or a new project is worth.
 */
import type { Block } from '~/core/exercise';
import { fmt } from '~/core/fmt';
import { $, a, pct } from '../events/words';
import { about, allFinite, need, num, plus, ps, times, work, type Working } from '../tvm';
import { DAYS, notBelow, positive, share, usd, whole } from './units';

// ------------------------------------------------------------------------------------------------ fees

/** What goes through the pipe. Barrels unless you say. */
export type Moved = 'barrels' | 'mcf';
/** A pipe that charges the same for every barrel or mcf, and what losing volume does. */
export function feeLine({ daily, fee, change = 0, unit = 'barrels' }: { /** Barrels or mcf a day. */ daily: number; /** Dollars for each. */ fee: number; /** In volume, as a fraction. */ change?: number; unit?: Moved }): { revenue: number; after: number; moved: number; steps: Working[] } {
  positive('This needs a volume and a fee above zero.', daily, fee);
  need(Number.isFinite(change) && change >= -1, 'Volume cannot fall by more than all of it.');
  const revenue = (daily * fee * DAYS) / 1e6, after = revenue * (1 + change), moved = after - revenue;
  return { revenue, after, moved, steps: [
    work('Fees in a year', revenue, 'usdm', `It moves ${whole(daily)} ${unit} a day and charges ${ps(fee)} for each. The price of what is inside the pipe does not come into it.`, `${num(daily / 1e6, 6)} * ${DAYS} * ${num(fee)} = ${$(revenue)}`),
    ...(change ? [work('Change in fees', moved, 'usdm', `Volume ${change < 0 ? 'falls' : 'rises'} ${pct(Math.abs(change))}, and the fees go with it. Most costs stay, so nearly all of this reaches EBITDA.`, `${$(revenue)} * ${change < 0 ? `(-${pct(-change)})` : pct(change)} = ${$(moved)}`)] : []),
  ] };
}

export interface Commitment { promised: number; shipped: number; /** Dollars for each barrel or mcf. */ fee: number; unit?: Moved }
/** A minimum volume commitment: the customer pays for what it promised, whether or not it shows up. Take-or-pay on a pipe works the same way. */
export function promisedVolume({ promised, shipped, fee, unit = 'barrels' }: Commitment): { fees: number; shortfall: number; total: number; steps: Working[] } {
  notBelow('Volumes and the fee are zero or more.', promised, shipped, fee);
  const fees = shipped * fee, missing = Math.max(0, promised - shipped), shortfall = missing * fee, total = fees + shortfall;
  return { fees, shortfall, total, steps: [
    work('Fees on what it shipped', fees, 'usd', shipped ? `The customer sent ${whole(shipped)} ${unit} a day.` : 'The customer sent nothing.', `${whole(shipped)} * ${ps(fee)} = ${usd(fees)}`),
    work('Paid for what it did not ship', shortfall, 'usd', missing > 0 ? `It promised ${whole(promised)} ${unit} a day, so it owes the fee on ${shipped ? `the other ${whole(missing)} as well` : 'all of them'}. Some contracts settle this every month and others once a year.` : 'It sent at least what it promised, so there is nothing to make up.', missing > 0 ? `(${whole(promised)} - ${whole(shipped)}) * ${ps(fee)} = ${usd(shortfall)}` : undefined),
    work('Paid in all, each day', total, 'usd', missing > 0 && shipped ? 'Add the two. This is what the pipe can count on as long as the customer can pay.' : missing > 0 ? 'This is what the pipe can count on as long as the customer can pay.' : shipped === promised ? 'This is what the pipe can count on as long as the customer can pay.' : promised > 0 ? `The pipe can count on ${usd(promised * fee)} of this, for the volume that was promised. The rest comes only on days when the customer sends more.` : 'Nothing was promised, so the pipe can count on none of it.', missing > 0 && shipped ? `${usd(fees)} + ${usd(shortfall)} = ${usd(total)}` : undefined),
  ] };
}

// ------------------------------------------------------------------------------------------------ gas plants

export type ContractKind = 'fee' | 'proceeds' | 'keepWhole';
export const CONTRACTS: Record<ContractKind, { name: string; what: string; risk: string }> = {
  fee: { name: 'Fixed fee', what: 'The plant gets so much for each mcf that comes in.', risk: 'It needs the volumes and does not mind the price.' },
  proceeds: { name: 'Percent of proceeds', what: 'The plant sells the clean gas and the liquids for the producer and keeps a share of the money.', risk: 'It moves with both prices. While both are above zero, it cannot lose money before its running costs.' },
  keepWhole: { name: 'Keep-whole', what: 'The plant keeps the liquids and hands the producer as much gas as came in, so it has to buy gas for what the liquids took out.', risk: 'It earns the gap between liquids and gas, and it loses money when gas costs more than the liquids bring in.' },
};
export interface Plant {
  /** Raw gas in, in millions of mcf. */
  inlet: number;
  /** Gallons of liquids in each mcf. */
  gallons: number;
  /** The part of the gas, by energy, that is gone once the liquids are out. A gallon of liquids takes about 0.09 MMBtu with it. */
  shrink: number;
  /** Dollars for each mcf of gas and for each gallon of liquids. Gas can sell below zero where there is no room left in the pipes. */
  gas: number; liquids: number;
}
export interface PlantValues { /** Millions. */ inlet: number; /** Clean gas that is left, liquids, and the gas to buy back under keep-whole, all in millions of dollars. */ gas: number; liquids: number; replaced: number }
export function plantValues(p: Plant): PlantValues {
  positive('A plant needs gas coming in.', p.inlet);
  notBelow('Liquids and their price are zero or more.', p.gallons, p.liquids);
  need(allFinite(p.gas), 'The gas price has to be a number.');
  share('What the liquids take out of the gas is a share between 0% and 100%.', p.shrink);
  return { inlet: p.inlet, gas: p.inlet * (1 - p.shrink) * p.gas, liquids: p.inlet * p.gallons * p.liquids, replaced: p.inlet * p.shrink * p.gas };
}
export interface Terms { /** Dollars for each mcf. */ fee: number; /** The plant’s share of proceeds. */ keeps: number }
/** What the plant earns under each kind of contract, before its running costs. */
export function plantMargins(v: PlantValues, { fee, keeps }: Terms): { margins: Record<ContractKind, number>; steps: Working[] } {
  notBelow('Liquids, volume and the fee are zero or more.', v.inlet, v.liquids, fee);
  need(allFinite(v.gas, v.replaced), 'What the gas is worth has to be a number.');
  share('What the plant keeps is a share between 0% and 100%.', keeps);
  const margins = { fee: v.inlet * fee, proceeds: keeps * (v.gas + v.liquids), keepWhole: v.liquids - v.replaced };
  return { margins, steps: [
    work('Fixed fee', margins.fee, 'usdm', CONTRACTS.fee.what, `${num(v.inlet)} * ${ps(fee)} = ${$(margins.fee)}`),
    work('Percent of proceeds', margins.proceeds, 'usdm', CONTRACTS.proceeds.what, `${pct(keeps)} * (${plus([v.gas, v.liquids])}) = ${$(margins.proceeds)}`),
    work('Keep-whole', margins.keepWhole, 'usdm', CONTRACTS.keepWhole.what, `${plus([v.liquids, -v.replaced])} = ${$(margins.keepWhole)}`),
  ] };
}
/** The same plant before and after prices move. */
export function plantMove(v: PlantValues, terms: Terms, move: { /** As fractions. */ gas?: number; liquids?: number }): { before: Record<ContractKind, number>; after: Record<ContractKind, number>; table: Block; steps: Working[] } {
  const { gas = 0, liquids = 0 } = move;
  need(allFinite(gas, liquids) && gas >= -1 && liquids >= -1, 'A price cannot fall by more than all of it.');
  const then: PlantValues = { inlet: v.inlet, gas: v.gas * (1 + gas), liquids: v.liquids * (1 + liquids), replaced: v.replaced * (1 + gas) }, before = plantMargins(v, terms).margins, now = plantMargins(then, terms), after = now.margins, kinds: ContractKind[] = ['fee', 'proceeds', 'keepWhole'];
  return { before, after, table: { type: 'table', head: ['', 'Before', 'After'], rows: kinds.map((k) => [CONTRACTS[k].name, fmt(before[k], 'usdm'), fmt(after[k], 'usdm')]) }, steps: now.steps.map((s, i) => { const k = kinds[i], d = after[k] - before[k]; return { ...s, say: `${CONTRACTS[k].risk} It earned ${$(before[k])} before the move, so ${Math.abs(d) < 1e-9 ? 'nothing changes' : d < 0 ? `it is down ${$(-d)}` : `it is up ${$(d)}`}.` }; }) };
}

// ------------------------------------------------------------------------------------------------ from EBITDA to the owners

export interface OwnersInput { ebitda: number; /** Paid in cash. */ interest: number; /** Spending that only keeps the pipes running. */ upkeep: number; /** Preferred payouts, cash tax and anything else ahead of the owners. */ ahead?: number; paidOut: number; /** Spending on new projects. */ projects?: number; debt?: number }
/** Distributable cash flow, how many times it covers the payout, and what has to come from somewhere else: for new projects, and for a payout that is larger than the cash. */
export function cashToOwners({ ebitda, interest, upkeep, ahead = 0, paidOut, projects = 0, debt }: OwnersInput): { distributable: number; coverage: number; retained: number; toRaise: number; leverage: number | null; table: Block; steps: Working[] } {
  positive('This needs EBITDA and a payout above zero.', ebitda, paidOut);
  notBelow('Interest, upkeep, projects and debt are zero or more.', interest, upkeep, ahead, projects, debt ?? 0);
  const distributable = ebitda - interest - upkeep - ahead, coverage = distributable / paidOut, retained = distributable - paidOut, toRaise = Math.max(0, projects - retained), leverage = debt === undefined ? null : debt / ebitda;
  return { distributable, coverage, retained, toRaise, leverage, table: { type: 'table', unit: 'usdm', rows: [['EBITDA', ebitda], ['Interest', -interest], ['Upkeep', -upkeep], ...(ahead ? [['Paid ahead of the owners', -ahead] as [string, number]] : []), ['Distributable cash flow', distributable], ['Paid out', -paidOut], ['Kept', retained]], totals: [ahead ? 4 : 3, ahead ? 6 : 5] }, steps: [
    work('Distributable cash flow', distributable, 'usdm', `Start from EBITDA and take off ${ahead ? 'interest, the spending that keeps the pipes running, and what is paid ahead of the owners' : 'interest and the spending that keeps the pipes running'}. New projects are not in here, and that is worth saying out loud.`, `${plus([ebitda, -interest, -upkeep, ...(ahead ? [-ahead] : [])])} = ${$(distributable)}`),
    work('Coverage', coverage, 'x', coverage > 1 ? `The payout is covered ${times(coverage)}. This cash can fall ${about(1 - 1 / coverage)}, or EBITDA ${about(retained / ebitda)}, before it is not.` : coverage === 1 ? 'The payout is covered exactly, so any bad news means that it is not.' : 'The company pays out more than it brings in. It has to borrow the difference or use up cash, and a cut usually comes next.', `${$(distributable)} / ${$(paidOut)} = ${times(coverage)}`),
    work(retained >= 0 ? 'Kept in the company' : 'Paid out beyond what came in', Math.abs(retained), 'usdm', retained > 0 ? `This is ${about(retained / ebitda)} of EBITDA, and it can pay for projects or debt.` : retained === 0 ? 'The payout takes all of it, so nothing is left for projects or debt.' : 'This has to come from lenders or from cash on hand.', retained >= 0 ? `${plus([distributable, -paidOut])} = ${$(retained)}` : `${plus([paidOut, -distributable])} = ${$(-retained)}`),
    ...(projects ? [work('Still to raise', toRaise, 'usdm', retained < 0 ? 'The payout already takes more than came in. That gap and the new projects both need new debt, new shares or cash on hand.' : retained === 0 ? 'It keeps nothing, so new debt or new shares pay for all of the new projects.' : toRaise > 0 ? 'What it keeps does not pay for the new projects, so the rest comes from new debt or new shares.' : 'What it keeps pays for the new projects.', toRaise > 0 && retained ? `${plus([projects, -retained])} = ${$(toRaise)}` : undefined)] : []),
    ...(leverage !== null ? [work('Debt to EBITDA', leverage, 'x', 'Lenders to pipelines watch this one first. It rises when a customer leaves, even though the debt does not move.', `${$(debt!)} / ${$(ebitda)} = ${times(leverage)}`)] : []),
  ] };
}

// ------------------------------------------------------------------------------------------------ worth

/** A pipeline company by a multiple of EBITDA, checked against what it pays out. */
export function valuePipeline({ ebitda, multiple, netDebt, paidOut, wanted }: { ebitda: number; multiple: number; netDebt: number; /** To the owners, in a year. */ paidOut: number; /** The payout yield investors ask of companies like it. */ wanted: number }): { ev: number; equity: number; yield: number; byYield: number; steps: Working[] } {
  positive('This needs EBITDA, a multiple, a payout and a yield above zero.', ebitda, multiple, paidOut, wanted);
  need(Number.isFinite(netDebt), 'Net debt has to be a number.');
  const ev = ebitda * multiple, equity = ev - netDebt;
  need(equity > 0, 'At that multiple the debt is worth more than the company.');
  const pays = paidOut / equity, byYield = paidOut / wanted;
  return { ev, equity, yield: pays, byYield, steps: [
    work('Enterprise value', ev, 'usdm', `Companies like it trade at ${times(multiple)} EBITDA.`, `${num(multiple)} * ${$(ebitda)} = ${$(ev)}`),
    work('Worth to shareholders', equity, 'usdm', netDebt < 0 ? 'Add the cash it holds beyond its debt.' : 'Take off net debt.', `${plus([ev, -netDebt])} = ${$(equity)}`),
    work('Payout yield', pays, 'pct', `The payout is ${about(pays)} of that value. Companies like it pay ${pct(wanted)}, so ${Math.abs(pays - wanted) < 0.0005 ? 'the two agree' : pays > wanted ? 'either the multiple is low or investors expect a cut' : 'the multiple asks investors to accept less than they get elsewhere'}.`, `${$(paidOut)} / ${$(equity)} = ${about(pays)}`),
    work('Worth on its payout', byYield, 'usdm', `Turn it around: at ${a(pct(wanted))} yield, this is what the shares would be worth together.`, `${$(paidOut)} / ${pct(wanted)} = ${$(byYield)}`),
  ] };
}
/** What a new line costs for each dollar it will earn, against what the market pays for a dollar the company earns already. */
export function buildMultiple({ cost, ebitda, multiple }: { cost: number; /** In a full year, once it is running. */ ebitda: number; /** What the company trades at. */ multiple: number }): { built: number; worth: number; created: number; steps: Working[] } {
  positive('This needs a cost, EBITDA and a multiple above zero.', cost, ebitda, multiple);
  const built = cost / ebitda, worth = ebitda * multiple, gap = worth - cost, created = Math.abs(gap) < 1e-9 ? 0 : gap;
  return { built, worth, created, steps: [
    work('Build multiple', built, 'x', 'Divide the cost by a full year of the EBITDA it will earn.', `${$(cost)} / ${$(ebitda)} = ${times(built)}`),
    work('Worth once it runs', worth, 'usdm', `The market pays ${times(multiple)} for what the company earns already.`, `${num(multiple)} * ${$(ebitda)} = ${$(worth)}`),
    work(created >= 0 ? 'Value created' : 'Value lost', Math.abs(created), 'usdm', created > 0 ? 'It is worth more than it costs, if the volumes show up. Ask whether customers have signed for them.' : created === 0 ? 'It is worth exactly what it costs, so building it gains nothing even if the volumes show up.' : 'It costs more than it will be worth, so the company should not build it.', created >= 0 ? `${plus([worth, -cost])} = ${$(created)}` : `${plus([cost, -worth])} = ${$(-created)}`),
  ] };
}

/** A made-up plant with plausible numbers: 100 million cubic feet a day for a year. */
export const EXAMPLE_PLANT: Plant = { inlet: 36.5, gallons: 3, shrink: 0.25, gas: 3, liquids: 0.45 };
/** With these, all three contracts earn about the same today, so a price move shows what is different about them. */
export const EXAMPLE_TERMS: Terms = { fee: 0.55, keeps: 0.15 };
