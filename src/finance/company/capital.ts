/**
 * What a company owes and who owns it: loans that add up to the balance sheet, shares with options, and for a listed company the price.
 * The price comes from a multiple, and the multiple from growth, margin, returns, size and health, so that among peers the better business really is dearer.
 */
import { clamp, lerp, mean, roundStep, roundTo, sum } from '~/core/num';
import { Rng } from '~/core/rng';
import { countShares, priceFor } from '../dilution';
import type { Capital, Drivers } from '../types';
import { relever } from '../wacc';
import type { Past } from './history';
import { ratiosOf } from './reading';
import type { Health, Plan, Size } from './shape';

const BIGGER: Record<Size, number> = { small: 0.84, mid: 1, large: 1.17 };
const SOUNDER: Record<Health, number> = { strong: 1.04, steady: 1, stretched: 0.94, troubled: 0.86 };

/** EV/EBITDA for a listed company: what is ordinary in its industry, more for growth and margin above the usual, and a little for returns, size and luck. */
export function multipleOf(p: Plan, growth: number, margin: number, returns: number): number {
  const { trade } = p, better = trade.pays.growth * (growth - trade.norm.growth) + trade.pays.margin * (margin - trade.norm.margin) + 0.4 * clamp(returns - 0.12, -0.12, 0.25);
  return trade.multiple * BIGGER[p.size] * SOUNDER[p.health] * (p.business.worth ?? 1) * Math.exp(clamp(better, -0.75, 0.95) + new Rng(p.seed).fork('mood').normal(0, 0.05));
}

type Loan = readonly [name: string, share: number, above: number];
/** Which loans a company like this has: a name, its share of the total, and how much dearer it is than the average. */
function loansFor(p: Plan, rng: Rng, owed: number): readonly Loan[] {
  const due = (more: number): string => `due ${p.lastYear + more}`, near = rng.int(3, 5), far = near + rng.int(2, 3), weak = p.health === 'stretched' || p.health === 'troubled', kind = p.owner.kind, id = p.trade.id;
  if (owed < 12) return [['Bank term loan', 1, 0]];
  if (id === 'upstream') return kind === 'public' ? [[`Senior notes ${due(near)}`, weak ? 0.6 : 0.55, -0.0025], [`Senior notes ${due(far)}`, weak ? 0.4 : 0.45, 0.005]] : [['Reserve-based loan', weak ? 0.75 : 1, -0.0025], ...(weak ? [['Second-lien loan', 0.25, 0.02] as Loan] : [])];
  if (id === 'midstream' && (kind === 'public' || p.size === 'large')) return [['Term loan', 0.3, -0.005], [`Senior notes ${due(near)}`, 0.4, 0], [`Senior notes ${due(far)}`, 0.3, 0.005]];
  if (kind === 'public') return weak ? [['Term loan B', 0.55, -0.005], [`Senior notes ${due(near)}`, 0.45, 0.0075]] : owed < 80 ? [['Term loan A', 1, 0]] : [['Term loan A', 0.45, -0.005], [`Senior notes ${due(far)}`, 0.55, 0.005]];
  if (kind === 'sponsor') return p.size === 'small' ? [['Unitranche loan', 0.86, 0.0025], ['Seller note', 0.14, -0.015]] : weak ? [['First-lien term loan', 0.72, -0.0075], ['Second-lien term loan', 0.28, 0.0225]] : [['Term loan B', 0.75, -0.0025], [`Senior notes ${due(far)}`, 0.25, 0.01]];
  return rng.chance(0.5) && p.money.ppe >= 0.12 ? [['Bank term loan', 0.62, 0.0025], [`Mortgage on the ${p.place.city} ${p.trade.premises}`, 0.38, -0.005]] : [['Bank term loan', 0.75, 0.0025], ['Equipment loans', 0.25, -0.0075]];
}

/** The loans, shares and price of a company at the end of its history. */
export function capitalOf(p: Plan, past: Past, drivers: Omit<Drivers, 'interestRate'>): { capital: Capital; beta: number; interestRate: number } {
  const last = past.history[past.history.length - 1], { bs, is } = last, rng = new Rng(p.seed).fork('capital'), listed = p.owner.kind === 'public', software = p.trade.id === 'software';
  const earned = is.ebitda + past.happened[past.happened.length - 1].oneOff, growth = mean(drivers.growth.slice(0, 3)), r = ratiosOf(last, past.history[past.history.length - 2]);
  const ev = earned * multipleOf(p, growth, earned / is.revenue, r.returnOnCapital ?? 0) * (listed ? 1 : 0.8);

  // Lenders come first. Convertible notes are cheap, so when there are some the other loans cost more than the average.
  const owed = bs.debt, notes = listed && p.health !== 'troubled' && owed > 0.6 * earned && owed > 20 && rng.chance(software ? 0.45 : 0.16) ? roundStep(owed * rng.float(0.15, 0.28), owed > 150 ? 5 : 1) : 0, coupon = rng.step(0.015, 0.035, 0.0025);
  const loans = roundTo(owed - notes, 10), average = loans > 0 ? (past.habits.rate * owed - notes * coupon) / loans : past.habits.rate, kinds = loansFor(p, rng, loans);
  const debt = loans <= 0 ? [] : kinds.map(([name, share, above], i) => ({ name, amount: i < kinds.length - 1 ? roundTo(loans * share, 1) : roundTo(loans - sum(kinds.slice(0, -1).map((k) => roundTo(loans * k[1], 1))), 10), rate: roundStep(average + above, 0.0025) }));
  if (bs.revolver > 0) debt.unshift({ name: 'Revolver', amount: bs.revolver, rate: roundStep(past.habits.rate, 0.0025) });
  const total = sum(debt.map((d) => d.amount)) + notes, interestRate = total > 0 ? roundTo((sum(debt.map((d) => d.amount * d.rate)) + notes * coupon) / total, 4) : past.habits.rate;

  // Even when the debt is worth more than the business, the shares still trade: there is a chance things get better.
  const value = Math.max(ev - bs.debt - bs.revolver - bs.preferred - bs.nci + bs.cash + bs.investments, ev * 0.12) + notes;
  const [low, high] = { small: [7, 34], mid: [11, 62], large: [18, 138] }[p.size], aim = Math.exp(lerp(Math.log(low), Math.log(high), rng.next())) * (p.health === 'troubled' ? 0.45 : p.health === 'stretched' ? 0.75 : 1);
  const nice = (x: number): number => roundStep(x, x > 40 ? 1 : x > 12 ? 0.5 : 0.25), count = (value - notes) / aim, share = (a: number, b: number): number => roundTo(count * rng.float(a, b), count < 25 ? 2 : 1);
  const generous = software ? 1.7 : 1, options = listed ? [{ count: share(0.008 * generous, 0.02 * generous), strike: nice(aim * rng.float(0.45, 0.75)) }, { count: share(0.008, 0.018), strike: nice(aim * rng.float(0.8, 1)) }, ...(rng.chance(0.6) ? [{ count: share(0.006, 0.016), strike: nice(aim * rng.float(1.12, 1.5)) }] : [])] : [];
  const rsus = listed ? share(0.004 * generous, 0.014 * generous) : 0, convertibles = notes ? [{ principal: notes, conversionPrice: nice(aim * (rng.chance(0.3) ? rng.float(0.7, 0.9) : rng.float(1.15, 1.45))), coupon }] : [];
  // Count the shares that make the price come out near the aim, round them, and let the price follow.
  const others = countShares({ basicShares: 1, options, rsus, convertibles }, aim), basicShares = listed ? roundTo(Math.max(count * 0.3, (value - others.convertibleDebt) / aim - (others.shares - 1)), count < 25 ? 2 : 1) : 10;
  const sharePrice = listed ? roundTo(priceFor({ basicShares, options, rsus, convertibles }, value), 2) : null;

  const worth = Math.max(value - notes, ev * 0.12), beta = roundTo(relever(p.trade.beta * rng.float(0.9, 1.1), { debt: Math.min(bs.debt + bs.revolver, worth * 1.5), equity: worth, tax: 0.25 }), 2);
  return { capital: { sharePrice, basicShares, options, rsus, convertibles, debt, cash: bs.cash, preferred: bs.preferred, nci: bs.nci, investments: bs.investments }, beta, interestRate };
}
