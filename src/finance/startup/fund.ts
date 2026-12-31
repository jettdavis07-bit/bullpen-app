/**
 * The arithmetic of a venture fund, which explains most of what a venture investor asks a founder. `fundPlan` turns a fund into checks, `winnersNeeded` and
 * `returnTheFund` say how big a company has to get, `fundResult` splits the money, and `simulateFund` shows why a few companies do nearly all the work.
 * Money is in millions of dollars. The price an investor can pay for ten times their money is `ventureMethod` in valuation.ts.
 */
import type { ChartSpec, Rich } from '~/core/exercise';
import { say as fmt } from '~/core/fmt';
import { sum } from '~/core/num';
import { Rng } from '~/core/rng';
import { $, A, a, pct } from '../events/words';
import { need, times, work, type Working } from '../tvm';

const ok = (...xs: number[]): boolean => xs.every((x) => Number.isFinite(x) && x >= 0);
const whole = (x: number): string => fmt(x, 'int');

export interface FundTerms {
  size: number;
  /** A year, as a part of the fund. It stays the same here. Many real funds charge less in the later years. */
  fee?: number;
  years?: number;
  companies: number;
  /** Part of the money kept back to put more into the companies that do well. */
  reserves?: number;
}
/** From the size of a fund to the size of a check. */
export function fundPlan({ size, fee = 0.02, years = 10, companies, reserves = 0.5 }: FundTerms): { fees: number; toInvest: number; reserved: number; check: number; steps: Working[]; say: Rich } {
  need(ok(size, fee, years, reserves) && size > 0 && reserves < 1 && companies >= 1 && fee * years < 1, 'A fund needs some money, at least one company, and fees and reserves that leave something to invest.');
  const fees = size * fee * years, toInvest = size - fees, reserved = toInvest * reserves, check = (toInvest - reserved) / companies;
  const steps = [
    work('Fees', fees, 'usdm', 'They pay for salaries and offices, and they come out of the fund.', `${$(size)} * ${pct(fee)} * ${whole(years)} = ${$(fees)}`),
    work('Left to invest', toInvest, 'usdm', 'Take the fees off the fund.', `${$(size)} - ${$(fees)} = ${$(toInvest)}`),
    ...(reserves > 0 ? [work('Kept for later rounds', reserved, 'usdm', 'This goes to the companies that are doing well, so that the fund is not diluted there.', `${$(toInvest)} * ${pct(reserves)} = ${$(reserved)}`)] : []),
    work('First check', check, 'usdm', 'Divide the rest by the number of companies.', `(${$(toInvest)} - ${$(reserved)}) / ${whole(companies)} = ${$(check)}`),
  ];
  return { fees, toInvest, reserved, check, steps, say: `Out of ${a($(size))} fund there is ${$(toInvest)} to invest after ${$(fees)} of fees. ${reserves > 0 ? `With ${pct(reserves)} kept for later rounds, ${companies === 1 ? 'the one company' : `each of the ${whole(companies)} companies`} gets a first check of ${$(check)}.` : `${companies === 1 ? 'The one company' : `Each of the ${whole(companies)} companies`} gets ${$(check)}.`}` };
}

export interface Bucket { companies: number; /** Times the money that went in. */ multiple: number }
/** What the winners have to bring back when most of the others do not. */
export function winnersNeeded({ size, target, check, others, winners }: { size: number; /** What the fund wants back, as a multiple of its size. */ target: number; check: number; others: readonly Bucket[]; winners: number }): { fromOthers: number; fromWinners: number; each: number; multiple: number; steps: Working[]; say: Rich } {
  need(ok(size, target) && size > 0 && check > 0 && winners >= 1 && others.every((o) => ok(o.companies, o.multiple)), 'The fund, the check and the number of winners have to be above zero.');
  const checks = sum(others.map((o) => o.companies)) + winners; need(checks * check <= size * (1 + 1e-9), `${A($(size))} fund cannot write ${whole(checks)} checks of ${$(check)}.`);
  const fromOthers = sum(others.map((o) => o.companies * check * o.multiple)), fromWinners = Math.max(0, size * target - fromOthers), each = fromWinners / winners, multiple = each / check, paying = others.filter((o) => o.multiple > 0 && o.companies > 0), lost = sum(others.filter((o) => o.multiple === 0).map((o) => o.companies));
  const steps = [
    work('Wanted in all', size * target, 'usdm', 'The size of the fund times the multiple it wants.', `${$(size)} * ${times(target)} = ${$(size * target)}`),
    ...(paying.length ? [work('From the ones that do not fail', fromOthers, 'usdm', 'Companies, times the check, times what each dollar came back as.', `${paying.map((o) => `${whole(o.companies)} * ${$(check)} * ${times(o.multiple)}`).join(' + ')} = ${$(fromOthers)}`)] : []),
    work('From the winners', fromWinners, 'usdm', 'Whatever is still missing.', fromWinners > 0 ? `${$(size * target)} - ${$(fromOthers)} = ${$(fromWinners)}` : undefined),
    work('From each of them', each, 'usdm', `Divide by ${whole(winners)}.`, `${$(fromWinners)} / ${whole(winners)} = ${$(each)}`),
    work('Times its money', multiple, 'x', 'Divide by the check.', `${$(each)} / ${$(check)} = ${times(multiple)}`),
  ];
  return { fromOthers, fromWinners, each, multiple, steps, say: fromWinners === 0 ? 'The others already bring in what the fund wants.' : `${lost > 0 ? `${whole(lost)} ${lost === 1 ? 'company returns' : 'companies return'} nothing. ` : ''}The fund wants ${$(size * target)} back, so ${winners === 1 ? 'its one winner has' : `each of its ${whole(winners)} winners has`} to return ${$(each)}, or ${times(multiple)} the check.` };
}

/** How big a sale has to be for one company to pay back the whole fund, now and after each later round. */
export function returnTheFund({ size, owns, rounds, offer }: { size: number; owns: number; /** The part of the company each later round sells. */ rounds: readonly number[]; /** A price on the table today, or later. */ offer?: number }): { rows: { round: number; owns: number; sale: number }[]; /** What the fund gets from the offer after all the rounds. */ fromOffer: number | null; steps: Working[]; say: Rich } {
  need(size > 0 && owns > 0 && owns <= 1 && rounds.every((r) => r >= 0 && r < 1) && (offer === undefined || offer >= 0), 'The fund has to own a part of the company, and no round can sell all of it.');
  const rows = [{ round: 0, owns, sale: size / owns }];
  rounds.forEach((sold, i) => { const part = rows[i]!.owns * (1 - sold); rows.push({ round: i + 1, owns: part, sale: size / part }); });
  const last = rows[rows.length - 1]!, fromOffer = offer === undefined ? null : offer * last.owns;
  const steps = [
    ...rows.slice(1).map((r, i) => work(`Share after round ${r.round}`, r.owns, 'pct', 'New shares shrink everybody who does not buy some of them.', `${pct(rows[i]!.owns)} * (1 - ${pct(rounds[i]!)}) = ${pct(r.owns)}`)),
    work('Sale that pays back the fund', last.sale, 'usdm', 'Divide the fund by its share at the end.', `${$(size)} / ${pct(last.owns)} = ${$(last.sale)}`),
    ...(fromOffer !== null ? [work('What the fund gets from the offer', fromOffer, 'usdm', 'Its share of the price, if no preference changes that.', `${$(offer!)} * ${pct(last.owns)} = ${$(fromOffer)}`)] : []),
  ];
  return { rows, fromOffer, steps, say: `${rounds.length ? `After ${rounds.length === 1 ? 'one more round' : `${whole(rounds.length)} more rounds`} the fund owns ${pct(last.owns)}. ` : ''}The company has to sell for ${$(last.sale)} to pay back ${a($(size))} fund on its own.${fromOffer !== null ? ` At ${$(offer!)} the fund gets ${$(fromOffer)}, which is ${pct(fromOffer / size)} of what it raised.` : ''}` };
}

/** What comes back and who gets it. The people who put money into the fund get all of it back first, fees included, and then the managers take their part of the profit. */
export function fundResult({ size, fees = 0, proceeds, carry = 0.2 }: { size: number; fees?: number; proceeds: number; carry?: number }): { invested: number; profit: number; carry: number; toInvestors: number; gross: number; net: number; steps: Working[]; say: Rich } {
  need(ok(size, fees, proceeds, carry) && size > fees && carry < 1, 'A fund has to be larger than its fees.');
  const invested = size - fees, profit = Math.max(0, proceeds - size), cut = profit * carry, toInvestors = proceeds - cut, gross = proceeds / invested, net = toInvestors / size;
  const steps = [
    work('Before fees and carry', gross, 'x', fees > 0 ? 'Divide what came back by what went into companies.' : 'Divide what came back by what went in.', `${$(proceeds)} / ${$(invested)} = ${times(gross)}`),
    work('Carry', cut, 'usdm', profit > 0 ? 'The managers take their part of the profit, and only once everybody has their money back.' : 'There is no profit, so the managers get none of it.', profit > 0 ? `(${$(proceeds)} - ${$(size)}) * ${pct(carry)} = ${$(cut)}` : undefined),
    work('To the investors in the fund', toInvestors, 'usdm', 'The rest is theirs.', `${$(proceeds)} - ${$(cut)} = ${$(toInvestors)}`),
    work('After fees and carry', net, 'x', 'Divide by everything they paid in, fees included.', `${$(toInvestors)} / ${$(size)} = ${times(net)}`),
  ];
  return { invested, profit, carry: cut, toInvestors, gross, net, steps, say: proceeds === 0 ? `Nothing came back. The people who paid in ${$(size)} lost all of it.` : `The fund turned ${$(invested)} into ${$(proceeds)}, which is ${times(gross)}. ${cut > 0 ? `The managers take ${$(cut)} of the profit. ` : ''}The people who paid in ${$(size)} get ${$(toInvestors)}, or ${times(net)}.` };
}

export interface Odds {
  /** Part of the companies that return less than went in. */
  lose: number;
  /** For the rest: how fast large results get rare. The part that returns more than x times is x to the power of minus this. */
  power: number;
  /** Nothing returns more than this many times. */
  most: number;
}
/** One study of about 21,000 venture financings found that 65% lost money, 10% returned five times or more, and 4% ten times or more. These odds give 65%, 8% and 4%. */
export const ODDS: Odds = { lose: 0.65, power: 0.9, most: 100 };
/** One company, as a multiple of the money. A losing one returns anything from nothing to all of it, and small amounts are more likely. */
export function drawMultiple(rng: Rng, o: Odds = ODDS): number {
  if (rng.chance(o.lose)) return rng.next() ** 3;
  return Math.min(o.most, (1 - rng.next()) ** (-1 / o.power));
}
export interface Simulation {
  /** Each fund’s multiple before fees and carry, lowest first. */
  funds: number[];
  middle: number; average: number; /** Part of the funds that return at least one and at least three times. */ aboveOne: number; aboveThree: number;
  /** In the fund in the middle: the part of everything that came back that its best company brought. */
  fromBest: number;
  /** One fund, company by company, best first, as multiples of the check. */
  example: number[]; chart: ChartSpec; say: Rich;
}
/** Many funds with the same odds and different luck. The same seed gives the same answer. */
export function simulateFund({ companies, seed, funds = 1000, odds = ODDS }: { companies: number; seed: number; funds?: number; odds?: Odds }): Simulation {
  need(Number.isInteger(companies) && companies >= 1 && Number.isInteger(funds) && funds >= 1 && odds.lose >= 0 && odds.lose <= 1 && odds.power > 0 && odds.most >= 1, 'A simulation needs whole numbers of companies and funds, and odds between 0% and 100%.');
  const rng = new Rng(seed), all = Array.from({ length: funds }, () => { const xs = Array.from({ length: companies }, () => drawMultiple(rng, odds)).sort((a, b) => b - a), total = sum(xs); return { xs, multiple: total / companies, best: total > 0 ? xs[0]! / total : 0 }; }).sort((a, b) => a.multiple - b.multiple);
  const typical = all[Math.floor((funds - 1) / 2)]!, multiples = all.map((f) => f.multiple), part = (x: number) => multiples.filter((m) => m >= x).length / funds, average = sum(multiples) / funds;
  return { funds: multiples, middle: typical.multiple, average, aboveOne: part(1), aboveThree: part(3), fromBest: typical.best, example: typical.xs, chart: { kind: 'bar', title: 'One typical fund, company by company', labels: typical.xs.map((_, i) => `${i + 1}`), values: typical.xs, unit: 'x', highlight: 0 }, say: `In this simulation, before fees and carry, the fund in the middle returns ${times(typical.multiple)} with ${whole(companies)} ${companies === 1 ? 'company' : 'companies'}${companies === 1 ? '' : `, and its best company brings ${pct(typical.best)} of that`}. ${pct(part(3))} of the funds return three times or more.` };
}
