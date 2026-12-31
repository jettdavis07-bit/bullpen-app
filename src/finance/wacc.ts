/**
 * What it costs a company to be paid for by its lenders and its owners: CAPM, betas with and without debt, and the weighted average.
 * Rates and shares are fractions. Amounts are market values in millions; only their size next to each other matters.
 */
import type { Rich } from '~/core/exercise';
import { mean, median, sum } from '~/core/num';
import { pct } from './events/words';
import { allFinite, need, num, plus, work, type Working } from './tvm';

// ------------------------------------------------------------------------------------------------ cost of equity

export interface Capm {
  riskFree: number;
  beta: number;
  /** What investors want above the risk-free rate for holding the whole market. */
  premium: number;
  /** Extra for a small company. */
  size?: number;
}
export const costOfEquity = ({ riskFree, beta, premium, size = 0 }: Capm): number => riskFree + beta * premium + size;

/** The cost of equity with its working. */
export function capm(i: Capm): { value: number; steps: Working[] } {
  need(allFinite(i.riskFree, i.beta, i.premium, i.size ?? 0), 'CAPM needs a risk-free rate, a beta and an equity risk premium.');
  const value = costOfEquity(i), risk = i.beta * i.premium;
  return { value, steps: [
    work('Pay for market risk', risk, 'pct', `The whole market has to pay ${pct(i.premium)} above the risk-free rate. ${i.beta < 0 ? `A beta of ${num(i.beta)} means this stock tends to move against the market. That makes a portfolio safer, so investors accept less for it.` : `A beta of ${num(i.beta)} means this stock carries ${num(i.beta)} times that risk.`}`, `${num(i.beta)} * ${pct(i.premium)} = ${pct(risk)}`),
    work('Cost of equity', value, 'pct', !i.size ? 'Add it to the risk-free rate.' : i.size > 0 ? `Add it to the risk-free rate, and add ${pct(i.size)} because small companies are riskier than their betas show.` : `Add it to the risk-free rate, and take off ${pct(-i.size)} because the very largest companies have earned a little less than their betas suggest.`, `${plus([i.riskFree, risk, ...(i.size ? [i.size] : [])], pct)} = ${pct(value)}`),
  ] };
}

// ------------------------------------------------------------------------------------------------ betas

/** How a company is paid for. Amounts, or anything in the same proportion. */
export interface Leverage {
  debt: number;
  equity: number;
  preferred?: number;
  tax: number;
  /** The market risk lenders carry. Zero unless you say, which is Hamada’s formula. Riskier debt has a beta of 0.1 to 0.3. */
  debtBeta?: number;
}
function weights({ debt, equity, preferred = 0, tax }: Leverage): { d: number; p: number } {
  need(allFinite(debt, equity, preferred) && equity > 0, 'A beta can only be adjusted for debt when there is some equity.');
  need(debt >= 0 && preferred >= 0, 'Debt and preferred stock have to be zero or more. Leave cash out of it.');
  need(tax >= 0 && tax < 1, 'A tax rate runs from 0% to under 100%.');
  return { d: ((1 - tax) * debt) / equity, p: preferred / equity };
}
/** Takes the effect of debt out of a beta, leaving the risk of the business. */
export function unlever(beta: number, l: Leverage): number {
  const { d, p } = weights(l);
  return (beta + d * (l.debtBeta ?? 0)) / (1 + d + p);
}
/** Puts the effect of debt back in. */
export function relever(beta: number, l: Leverage): number {
  const { d, p } = weights(l);
  return beta * (1 + d + p) - d * (l.debtBeta ?? 0);
}

export interface Peer extends Leverage { name: string; beta: number }
export interface PeerBeta {
  peers: (Peer & { /** Debt over equity. */ leverage: number; unlevered: number })[];
  /** The middle one of the unlevered betas, which is the one used. */
  median: number;
  mean: number;
  /** What the peers say the target’s beta should be with its own debt. */
  beta: number;
  steps: Working[];
}
/** From peers’ betas to one for the target: take each peer’s debt out, take the middle one, put the target’s debt in. */
export function peerBeta(peers: readonly Peer[], target: Leverage): PeerBeta {
  need(peers.length > 0, 'Finding a beta from peers takes at least one peer.');
  const rows = peers.map((p) => ({ ...p, leverage: p.debt / p.equity, unlevered: unlever(p.beta, p) })), all = rows.map((r) => r.unlevered), middle = median(all), beta = relever(middle, target);
  /** What is paid before the common shares. Preferred stock adds to their risk the way debt does. */
  const ahead = (l: Leverage): string => [...(l.debt ? [`debt worth ${pct(l.debt / l.equity)}`] : []), ...(l.preferred ? [`${l.debt ? '' : 'no debt, but '}preferred stock worth ${pct(l.preferred / l.equity)}`] : [])].join(' and ');
  const sums = (from: string, l: Leverage, to: number, back: boolean): string => {
    const factor = `(1 + (1 - ${pct(l.tax)}) * ${pct(l.debt / l.equity)}${l.preferred ? ` + ${pct(l.preferred / l.equity)}` : ''})`, part = l.debtBeta ? `(1 - ${pct(l.tax)}) * ${pct(l.debt / l.equity)} * ${num(l.debtBeta)}` : '';
    return back ? `${from} * ${factor}${part ? ` - ${part}` : ''} = ${num(to)}` : `${part ? `(${from} + ${part})` : from} / ${factor} = ${num(to)}`;
  };
  return { peers: rows, median: middle, mean: mean(all), beta, steps: [
    ...rows.map((r) => work(r.name, r.unlevered, 'num', r.debt || r.preferred ? `${r.name} has ${ahead(r)} of its equity. Taking ${r.debt && r.preferred ? 'both' : 'that'} out leaves the risk of the business: ${num(r.unlevered)}.` : `${r.name} has no debt, so its beta of ${num(r.beta)} is already the risk of the business.`, sums(num(r.beta), r, r.unlevered, false))),
    work('Median', middle, 'num', rows.length > 2 ? `Take the middle of the ${rows.length} unlevered betas, so that one odd peer cannot pull the answer.` : rows.length === 2 ? 'With only two peers the middle is their average, and one odd peer still pulls it. Look for more.' : 'With one peer, its unlevered beta is all there is to go on.'),
    work('Beta for the target', beta, 'num', target.debt && !target.preferred ? `Put debt back in at the target’s own level, ${pct(target.debt / target.equity)} of equity.` : target.preferred ? `The target has ${ahead(target)} of its equity, so ${target.debt ? 'both go' : 'that goes'} back in.` : 'The target has no debt, so nothing has to be put back in.', sums(num(middle), target, beta, true)),
  ] };
}

// ------------------------------------------------------------------------------------------------ the weighted average

/** Interest lowers the tax bill, so debt costs a company less than its interest rate. */
export const afterTax = (rate: number, tax: number): number => rate * (1 - tax);

export interface WaccInput {
  equity: number;
  debt: number;
  preferred?: number;
  costOfEquity: number;
  /** What new debt would cost today, before tax. */
  costOfDebt: number;
  costOfPreferred?: number;
  tax: number;
}
export interface WaccPart {
  id: 'equity' | 'debt' | 'preferred';
  name: string;
  amount: number;
  /** Its share of the value. */
  weight: number;
  /** After tax, for debt. */
  cost: number;
  /** Weight times cost. */
  adds: number;
  why: Rich;
}
export interface Wacc { value: number; parts: WaccPart[]; steps: Working[] }

export function wacc(i: WaccInput): Wacc {
  const { equity, debt, preferred = 0, costOfPreferred = 0, tax } = i, total = equity + debt + preferred, after = afterTax(i.costOfDebt, tax);
  need(allFinite(equity, debt, preferred, i.costOfEquity, i.costOfDebt, costOfPreferred) && equity >= 0 && debt >= 0 && preferred >= 0 && total > 0, 'A WACC needs amounts of zero or more, and something in at least one of them.');
  need(tax >= 0 && tax < 1, 'A tax rate runs from 0% to under 100%.');
  need(!preferred || i.costOfPreferred !== undefined, 'Preferred stock is not free. Say what it costs.');
  const part = (id: WaccPart['id'], name: string, amount: number, cost: number, why: Rich): WaccPart => ({ id, name, amount, weight: amount / total, cost, adds: (amount / total) * cost, why });
  const parts = [
    part('equity', 'Equity', equity, i.costOfEquity, `Equity is ${pct(equity / total)} of the value, and shareholders want ${pct(i.costOfEquity)}.`),
    part('debt', 'Debt', debt, after, `Debt is ${pct(debt / total)} of the value, and new lenders would charge ${pct(i.costOfDebt)}. ${tax ? `Interest lowers the tax bill, so it really costs ${pct(after)}.` : 'No tax is counted here, so that is what it costs.'}`),
    part('preferred', 'Preferred stock', preferred, costOfPreferred, `Preferred stock is ${pct(preferred / total)} of the value and costs ${pct(costOfPreferred)}. Its dividend saves no tax.`),
  ].filter((p) => p.amount > 0), value = sum(parts.map((p) => p.adds));
  return { value, parts, steps: [
    ...parts.map((p) => work(p.name, p.adds, 'pct', p.why, `${pct(p.weight)} * ${p.id === 'debt' && tax ? `${pct(i.costOfDebt)} * (1 - ${pct(tax)})` : pct(p.cost)} = ${pct(p.adds)}`)),
    work('WACC', value, 'pct', parts.length > 1 ? 'Add the parts. This is what the business has to earn to keep everyone who paid for it happy.' : 'The company is paid for in one way only, so that cost is the whole answer.', parts.length > 1 ? `${parts.map((p) => pct(p.adds)).join(' + ')} = ${pct(value)}` : undefined),
  ] };
}

// ------------------------------------------------------------------------------------------------ more debt, and more again

export interface CurveInput extends Omit<Capm, 'beta'> {
  unleveredBeta: number;
  tax: number;
  /** How far above the risk-free rate lenders charge at a given share of debt. The usual one is made up to show the shape: 1.3% at a fifth debt, 5.5% at four fifths. */
  spread?: (debtShare: number) => number;
  /** Shares of debt to try, from 0 to 0.95. The points come back with the least debt first. */
  debtShares?: readonly number[];
}
export interface WaccPoint { debtShare: number; beta: number; costOfEquity: number; costOfDebt: number; afterTaxDebt: number; wacc: number }

/** WACC as debt takes over from equity. Cheap debt pulls it down first; then lenders and shareholders both ask for more, and it climbs again. */
export function waccCurve(i: CurveInput): { points: WaccPoint[]; lowest: WaccPoint; say: Rich } {
  const { spread = (d) => 0.01 + 0.07 * d * d, debtShares = Array.from({ length: 19 }, (_, k) => k / 20), tax, unleveredBeta } = i;
  need(debtShares.length > 0 && debtShares.every((d) => d >= 0 && d <= 0.95), 'Debt can be between nothing and 95% of the money here. With no equity at all there is nobody to charge a cost of equity.');
  const points = [...debtShares].sort((a, b) => a - b).map((d): WaccPoint => {
    const beta = relever(unleveredBeta, { debt: d, equity: 1 - d, tax }), equity = costOfEquity({ ...i, beta }), debt = i.riskFree + spread(d);
    return { debtShare: d, beta, costOfEquity: equity, costOfDebt: debt, afterTaxDebt: afterTax(debt, tax), wacc: (1 - d) * equity + d * afterTax(debt, tax) };
  });
  // Two results that differ in the last digit of the computer are the same.
  const lowest = points.reduce((x, y) => (y.wacc < x.wacc - 1e-12 ? y : x)), start = points[0], end = points[points.length - 1];
  const say = points.every((p) => Math.abs(p.wacc - start.wacc) < 1e-9) ? (start === end ? `WACC is ${pct(start.wacc)} with ${pct(start.debtShare)} debt.` : `WACC is ${pct(start.wacc)} at every mix here. What cheap debt saves, shareholders take back by asking for more.`)
    : lowest === start ? (start.debtShare ? `WACC is lowest with the least debt on this list, ${pct(start.wacc)} at ${pct(start.debtShare)}. More than that raises it.` : `Debt never helps here. WACC is lowest, at ${pct(start.wacc)}, with no debt at all.`)
    : lowest === end ? `Each step of debt still lowers WACC, down to ${pct(end.wacc)} at ${pct(end.debtShare)} debt.`
    : `WACC starts at ${pct(start.wacc)}, bottoms out at ${pct(lowest.wacc)} with ${pct(lowest.debtShare)} debt, and is back up to ${pct(end.wacc)} at ${pct(end.debtShare)}. Past the bottom, lenders and shareholders raise their price faster than the cheap debt helps.`;
  return { points, lowest, say };
}
