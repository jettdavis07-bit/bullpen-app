/**
 * The paper LBO: the version done with a pencil in five minutes, in rounded numbers, one step at a time. It keeps interest the same every
 * year, lets the cash pile up until the end, and leaves out everything small. Then it says how far that is from the full model, and why.
 */
import type { Rich } from '~/core/exercise';
import { cap, list, say } from '~/core/fmt';
import { roundTo, sum } from '~/core/num';
import { $, pct } from '../events/words';
import { estimateIrr, irrFrom } from '../returns';
import { need, ps, times, work, type Working } from '../tvm';
import { some } from './apart';
import { runLbo } from './deal';
import { amountOf, rateOf, warrantsOf } from './debt';
import { addOnWord, entryMultiple, marginIn } from './entry';
import { LOSS_SHARE } from './run';
import { inYear, type LboInput, type LboResult, type Listed, type Tranche } from './types';

export interface PaperYear { year: number; revenue: number; ebitda: number; depreciation: number; interest: number; tax: number; capex: number; workingCapital: number; /** Left to repay debt. */ cash: number }
export interface PaperLbo {
  steps: Working[];
  years: PaperYear[];
  price: number;
  debt: number;
  equity: number;
  /** What the business sells for, what it still owes then, and what is left for the owners. */
  sale: number;
  owed: number;
  back: number;
  moic: number;
  irr: number;
  full: LboResult;
  /** The pencil’s IRR less the model’s: 0.01 is a point too high. Null when the model has none. The four parts add up to it. */
  off: number | null;
  gap: { /** Whole numbers, and an IRR from memory. */ rounding: number; /** Losses that save tax in later years, which the pencil forgets. */ losses: number; /** Interest that stays the same while debt is really being repaid, or the base rate moves. */ interest: number; /** Fees and everything else in `leftOut`. */ leftOut: number } | null;
  /** Only what makes a difference to the sponsor before the sale. */
  leftOut: string[];
  say: Rich;
}

/** A multiple with the decimals it is printed with. */
const printed = (x: number): number => roundTo(x, x < 10 ? 2 : 1);
/** Every number on the page, each made from the ones already written down, with amounts to so many decimals. Null rounds nothing. With `carry`, losses save tax in later years as they do in the model. */
function pencil(d: LboInput, digits: number | null, carry = false): Omit<PaperLbo, 'steps' | 'full' | 'off' | 'gap' | 'leftOut' | 'say' | 'irr'> & { interest: number } {
  const as = (rule: (x: number) => number) => (x: number): number => (digits === null ? x : rule(x)), round = as((x) => roundTo(x, digits!)), at = as(printed), rate = as((x) => roundTo(x, 4));
  const plan = d.plan ?? {}, until = d.exit?.year ?? 5, multiple = entryMultiple(d), base = inYear(plan.baseRate, 1, 0.04), t = plan.taxRate ?? 0.25;
  const price = round((typeof d.price === 'number' ? at(multiple) : multiple) * d.ebitda), loans = d.debt ?? [], debt = round(sum(loans.map((l) => amountOf(l, d.ebitda)))), equity = round(price - debt);
  need(equity > 0, 'On paper the debt has to be smaller than the price, or there is nothing for the sponsor to put in.');
  const interest = round(sum(loans.map((l) => round(amountOf(l, d.ebitda)) * rate(rateOf(l.rate, base) + (l.pik ?? 0))))), years: PaperYear[] = [];
  for (let year = 1, before = d.revenue, losses = 0; year <= until; year++) {
    const revenue = round(before * (1 + inYear(plan.growth, year))), ebitda = round(revenue * rate(marginIn(d, year))), depreciation = round(revenue * inYear(plan.depreciation, year));
    const capex = round(revenue * inYear(plan.capex, year)), workingCapital = round((revenue - before) * inYear(plan.workingCapital, year));
    const profit = ebitda - depreciation - interest, used = carry && profit > 0 ? Math.min(losses, LOSS_SHARE * profit) : 0, tax = round(Math.max(0, profit - used) * t);
    if (carry) losses += Math.max(0, -profit) - used;
    years.push({ year, revenue, ebitda, depreciation, interest, tax, capex, workingCapital, cash: round(ebitda - interest - tax - capex - workingCapital) });
    before = revenue;
  }
  const sale = Math.max(0, round(at(d.exit?.multiple ?? multiple) * years[until - 1].ebitda)), owed = round(debt - sum(years.map((y) => y.cash))), back = Math.max(0, round(sale - owed));
  return { years, price, debt, equity, sale, owed, back, moic: back / equity, interest };
}

/** The deal with only what the pencil looks at, so that the model can show what the rest is worth. */
const bare = (d: LboInput): LboInput => ({
  revenue: d.revenue, ebitda: d.ebitda, price: entryMultiple(d), debt: d.debt?.map((t) => ({ ...t, fee: 0, discount: 0, unusedFee: 0, warrants: 0, call: [] })), exit: { year: d.exit?.year, multiple: d.exit?.multiple },
  plan: { growth: d.plan?.growth, margin: d.plan?.margin, capex: d.plan?.capex, depreciation: d.plan?.depreciation, workingCapital: d.plan?.workingCapital, taxRate: d.plan?.taxRate, baseRate: d.plan?.baseRate, interestOn: d.plan?.interestOn, sweep: d.plan?.sweep },
});
/** The same deal with something changed on every loan, the one of a recap too. */
const onLoans = (d: LboInput, change: Partial<Tranche>): LboInput => ({ ...d, debt: d.debt?.map((t) => ({ ...t, ...change })), recap: d.recap && { ...d.recap, loan: { ...d.recap.loan, ...change } } });
/** Everything the pencil has no room for, and the same deal without it. What it is called can depend on who and what is in the deal. */
const LEFT_OUT: readonly [what: string | ((d: LboInput) => string), without: (d: LboInput) => LboInput][] = [
  ['fees', (d) => ({ ...onLoans(d, { fee: 0, unusedFee: 0 }), dealFees: 0, exit: { ...d.exit, fees: 0 }, addOns: d.addOns?.map((a) => ({ ...a, fees: 0 })) })],
  ['the discount that lenders keep', (d) => onLoans(d, { discount: 0 })], ['the premium for repaying early', (d) => onLoans(d, { call: [] })],
  ['the cash left in the business', (d) => ({ ...d, minCash: 0 })], ['the sponsor’s yearly fee', (d) => ({ ...d, plan: { ...d.plan, managementFee: 0 } })], ['interest earned on cash', (d) => ({ ...d, plan: { ...d.plan, cashRate: 0 } })],
  ['the tax limit on interest', (d) => ({ ...d, plan: { ...d.plan, interestLimit: 'none' } })], ['the tax saved on intangibles', (d) => ({ ...d, plan: { ...d.plan, intangibles: undefined } })],
  [(d) => `what ${list([...(d.management ? ['managers'] : []), ...(d.debt?.some((t) => warrantsOf(t, d.ebitda) > 0) ? ['warrant holders'] : [])])} get`, (d) => ({ ...d, management: undefined, debt: d.debt?.map((t) => ({ ...t, warrants: 0 })) })],
  ['the recap', (d) => ({ ...d, recap: undefined })], [(d) => `the ${addOnWord(d, d.exit?.year ?? 5)}`, (d) => ({ ...d, addOns: undefined })],
];
/** Something the pencil leaves out, and what that does to its IRR: 0.01 is a point too high. Null when there is no return to compare. */
interface Skipped { what: string; by: number | null }
/** A recap after the sale, options that end up worthless or a tax limit that never bites change nothing, so they are no reason for anything. */
function skipped(input: LboInput, full: LboResult): Skipped[] {
  const felt = ({ exit: { holders: [sponsor], irr } }: LboResult): number[] => [sponsor.invested, sponsor.dividends, sponsor.proceeds, irr ?? 0], is = felt(full);
  return LEFT_OUT.map(([what, without]) => ({ what: typeof what === 'string' ? what : what(input), r: runLbo(without(input)) })).filter(({ r }) => felt(r).some((x, i) => Math.abs(x - is[i]) > 1e-9 * Math.max(1, Math.abs(is[i])))).map(({ what, r }) => ({ what, by: r.irr === null || full.irr === null ? null : r.irr - full.irr }));
}
/** What moves the interest in the model from one year to the next. The pencil keeps it the same. */
function moving(plain: LboResult, until: number): { debt: boolean; base: boolean; falls: boolean } {
  const { input: { plan = {}, debt = [] }, opening, years } = plain, owed = [opening.debt, ...years.slice(0, until).map((y) => y.debt)], counts = plan.interestOn === 'average' ? owed : owed.slice(0, until);
  const rates = (year: number): number[] => debt.map((t) => rateOf(t.rate, inYear(plan.baseRate, year, 0.04)));
  return { debt: counts.some((x) => Math.abs(x - counts[0]) > 1e-6), base: years.slice(0, until).some((y) => rates(y.year).some((x, i) => Math.abs(x - rates(1)[i]) > 1e-12)), falls: years[until - 1].interest < years[0].interest };
}

export function paperLbo(input: LboInput): PaperLbo {
  const full = runLbo(input), digits = input.ebitda >= 50 ? 0 : 1, page = pencil(input, digits), { years, price, debt, equity, sale, owed, back } = page, first = years[0], end = years[years.length - 1], plan = input.plan ?? {};
  // One decimal is how people say it. Below 0.1x that would turn something into nothing, so there it takes as many as show it
  const moic = page.moic >= 0.0005 ? roundTo(page.moic, page.moic >= 0.095 ? 1 : page.moic >= 0.0095 ? 2 : 3) : page.moic, until = end.year, multiple = entryMultiple(input), exitAt = input.exit?.multiple ?? multiple, guess = moic >= 0.5 && moic <= 10 ? estimateIrr(moic, until) : null, irr = guess ? guess.irr : roundTo(irrFrom(moic, until), 2);
  const loans = (input.debt ?? []).filter((t) => amountOf(t, input.ebitda) > 0), base = inYear(plan.baseRate, 1, 0.04), rated = loans.map((t) => ({ amount: roundTo(amountOf(t, input.ebitda), digits), rate: rateOf(t.rate, base) + (t.pik ?? 0) }));
  const steady = typeof plan.growth === 'number' && plan.growth !== 0, preTax = roundTo(first.ebitda - first.depreciation - first.interest, digits), listed = typeof input.price === 'number' ? null : input.price;
  const spends = ([[first.capex, 'capital spending'], [first.workingCapital, 'working capital']] as [number, string][]).filter(([x]) => x > 0).map(([x, what]) => `${$(x)} of ${what}`);
  const after = [...(first.depreciation ? [`put back the ${$(first.depreciation)} of depreciation`] : []), ...(first.workingCapital < 0 ? [`add ${$(-first.workingCapital)} that working capital sets free`] : []), ...(spends.length ? [`take off ${list(spends)}`] : [])];
  const total = roundTo(debt - owed, digits), level = years.every((y) => y.cash === first.cash), margin = pct(roundTo(marginIn(input, until), 4));
  const costs = [...(first.depreciation ? [`${$(first.depreciation)} of depreciation`] : []), ...(first.interest ? [`${$(first.interest)} of interest`] : [])];
  const before = costs.length ? (first.ebitda ? `EBITDA of ${$(first.ebitda)} less ${list(costs)} is ${some(preTax)} before tax.` : `There is no EBITDA, and after ${list(costs)} that makes ${$(preTax)} before tax.`)
    : first.tax ? `There is no interest and no depreciation, so all ${$(first.ebitda)} of EBITDA is taxed.` : `EBITDA is ${some(first.ebitda)}, with no interest and no depreciation to take off.`;
  const owners = !input.rollover ? 'sponsor puts' : full.opening.sponsor > 1e-9 ? 'sponsor and the old owners put' : 'old owners put', money = moic >= 0.1 ? times(moic) : say(moic, 'x', 3), tiny = moic > 0 && moic < 0.0005;
  const terms = [[preTax, 1], [first.tax, -1], [first.depreciation, 1], [first.capex, -1], [first.workingCapital, -1]].filter(([x], i) => i === 0 || x !== 0).map(([x, sign], i) => { const v = x * sign; return i === 0 ? $(v) : `${v < 0 ? '-' : '+'} ${$(Math.abs(v))}`; });

  const steps: Working[] = [
    listed ? work('Price', price, 'usdm', `The shares cost ${ps(listed.share * (1 + listed.premium))} each, ${$(roundTo(full.opening.equityPrice!, digits))} in all${listed.debt || listed.cash ? `. ${bridge(listed)} ${$(price)}` : ''}, or ${times(roundTo(multiple, 1))} EBITDA.`)
      : work('Price', price, 'usdm', `The business costs ${times(multiple)} its EBITDA of ${$(input.ebitda)}, which is ${$(price)}.`, `${times(multiple)} * ${$(input.ebitda)} = ${$(price)}`),
    work(input.rollover ? 'Equity' : 'Sponsor equity', equity, 'usdm', debt ? `Lenders put in ${$(debt)}, or ${times(roundTo(debt / input.ebitda, 1))} EBITDA. The ${owners} in the rest, ${$(equity)}.` : `Nobody lends, so the ${owners} in all ${$(equity)}.`, debt ? `${$(price)} - ${$(debt)} = ${$(equity)}` : undefined),
    work(`EBITDA in year ${until}`, end.ebitda, 'usdm', `${end.revenue === input.revenue ? `Revenue stays at ${$(roundTo(input.revenue, digits))}` : `Revenue goes from ${$(roundTo(input.revenue, digits))} to ${some(end.revenue)}${steady ? `, at ${pct(plan.growth as number)} a year` : ''}`}. At a margin of ${margin}, EBITDA in year ${until} is ${some(end.ebitda)}.`, `${margin} * ${$(end.revenue)} = ${$(end.ebitda)}`),
    ...(page.interest ? [work('Interest', page.interest, 'usdm', rated.length === 1 ? `Interest is ${pct(roundTo(rated[0].rate, 4))} of ${$(rated[0].amount)}, or ${$(page.interest)}. Keep it the same every year.` : `Interest is ${list(rated.map((r) => `${pct(roundTo(r.rate, 4))} of ${$(r.amount)}`))}, ${$(page.interest)} in all. Keep it the same every year.`, `${rated.map((r) => `${pct(roundTo(r.rate, 4))} * ${$(r.amount)}`).join(' + ')} = ${$(page.interest)}`)] : []),
    work('Cash in year 1', first.cash, 'usdm', `${before} ${first.tax ? `Tax takes ${$(first.tax)}.` : preTax > 0 && (plan.taxRate ?? 0.25) > 0 ? 'Tax on that rounds to nothing, so leave it out.' : 'There is no tax to pay.'} ${after.length ? `Then ${list(after)}, and` : 'So'} ${first.cash >= 0 ? `${some(first.cash)} is left` : `the company is ${$(-first.cash)} short`}.`, terms.length > 1 ? `${terms.join(' ')} = ${$(first.cash)}` : undefined),
    ...(until > 1 ? [work(`Cash over ${until} years`, total, 'usdm', !level ? `Do the same for each year: ${list(years.map((y) => some(y.cash)))}. Together that is ${some(total)}.` : `${until === 2 ? 'Year 2 comes' : 'The other years come'} out the same, so ${total ? `over ${until} years that is ${$(total)}` : 'no cash builds up'}.`, level && total ? `${until} * ${$(first.cash)} = ${$(total)}` : undefined)] : []),
    work('Sale', sale, 'usdm', end.ebitda > 0 ? `At ${times(exitAt)}, EBITDA of ${$(end.ebitda)} sells for ${some(sale)}.` : `There is no EBITDA to sell in year ${until}, so the business brings in nothing.`, end.ebitda > 0 ? `${times(exitAt)} * ${$(end.ebitda)} = ${$(sale)}` : undefined),
    work('Equity at the end', back, 'usdm', `${still(debt, owed)} ${owed < 0 ? `Added to the sale, that makes ${$(back)} for the owners.` : sale > owed ? `That leaves ${$(back)} for the owners.` : owed === 0 ? 'The sale brings in nothing, so the owners get nothing.' : `That is ${sale < owed ? 'more than' : 'all that'} the business sells for, so the owners get nothing.`}`, back > 0 && owed ? `${$(sale)} ${owed < 0 ? '+' : '-'} ${$(Math.abs(owed))} = ${$(back)}` : undefined),
    work('Multiple of money', moic, 'x', back > 0 ? `${$(back)} back on ${$(equity)} is ${tiny ? 'less than 0.001x' : `about ${money}`}.` : 'Nothing comes back, so the multiple is 0x.', back > 0 && !tiny ? `${$(back)} // ${$(equity)} = ${money}` : undefined),
    // The two pairs to know on either side, and how far between them. The last step there is the exact answer, which nobody has at a table
    ...(guess ? [work('IRR', irr, 'pct', guess.steps.slice(0, -1).map((s) => s.say).join(' '))] : [work('IRR', irr, 'pct', back > 0 ? `${tiny ? 'That' : money} is outside the range of the shortcuts. A calculator says about ${say(irr, 'pct', 0)}.` : 'Everything is lost, so the return is -100%.')]),
  ];

  const missing = skipped(input, full), leftOut = missing.map((s) => s.what), exact = irrFrom(pencil(input, null).moic, until), carried = irrFrom(pencil(input, null, true).moic, until), plain = runLbo(bare(input)), simple = plain.irr, model = full.irr;
  const gap = model === null || simple === null ? null : { rounding: irr - exact, losses: exact - carried, interest: carried - simple, leftOut: simple - model }, off = model === null ? null : irr - model;
  return { ...page, steps, moic, irr, full, off, gap, leftOut, say: verdict({ irr, lost: back <= 0, model, gap, missing, moves: moving(plain, until), reading: guess ? irr - irrFrom(moic, until) : 0, rolled: !!input.rollover && Math.abs(full.opening.sponsor) < 1e-9 }) };
}
/** From the price of the shares to the price of the business. */
const bridge = ({ debt, cash }: Listed): string => `${debt && cash ? `Add ${$(debt)} of debt and take off ${$(cash)} of cash` : debt ? `Add ${$(debt)} of debt` : `Take off ${$(cash)} of cash`} to get`;
/** Where the debt stands after all the years. Below zero is cash in the bank. */
const still = (debt: number, owed: number): string => (owed > debt ? `The company uses more cash than it makes, so it ends up owing ${$(owed)}.` : owed === 0 && !debt ? 'The company owes nothing.' : owed === debt ? `Nothing is repaid, so the debt is still ${$(owed)}.`
  : owed > 0 ? `All that cash goes to the debt, which ends at ${$(owed)}.` : !debt ? `The cash is still there, ${$(-owed)} of it.` : owed < 0 ? `The cash pays off all the debt, with ${$(-owed)} to spare.` : 'The cash pays off all the debt.');

const MANY: ReadonlySet<string> = new Set(['fees', 'the add-ons']);
/** What does less than a tenth of a point to the return is no reason for anything. */
const COUNTS = 0.001;
/** "what managers get, and fees": without the comma the two would run into each other. */
const names = (xs: readonly string[]): string => (xs.length === 2 && xs[0].startsWith('what ') ? `${xs[0]}, and ${xs[1]}` : list(xs));
/** How the two compare, and the biggest reason they differ. */
function verdict({ irr, lost, model, gap, missing, moves, reading, rolled }: { irr: number; /** Nothing comes back on paper. */ lost: boolean; model: number | null; gap: PaperLbo['gap']; missing: readonly Skipped[]; moves: ReturnType<typeof moving>; /** What reading the IRR off two known pairs adds to it. */ reading: number; rolled: boolean }): Rich {
  const paper = lost ? 'On paper the owners lose everything.' : irr === -1 ? 'On paper the owners lose almost everything.' : irr === 0 ? 'On paper the owners only get their money back.' : `On paper the deal ${irr < 0 ? 'loses' : 'makes'} about ${say(Math.abs(irr), 'pct', 0)} a year.`;
  if (model === null || !gap) return `${paper} In the full model ${rolled ? 'the old owners put in all of the equity' : 'the sponsor puts nothing in'}, so there is no return ${rolled ? 'for the sponsor ' : ''}to compare.`;
  if (lost && model === -1) return `${paper} The full model says the same.`;
  // The gap between the two numbers in print
  const off = irr - model, points = roundTo(Math.abs(irr * 100 - roundTo(model * 100, 1)), 1), both = `${paper} The full model says ${say(model, 'pct', 1)}`;
  if (points < 0.5) return `${both}, so the pencil is good enough.`;
  // The biggest reason that pushes the same way as the whole gap
  const [why] = (Object.entries(gap) as [keyof typeof gap, number][]).sort((a, b) => b[1] * Math.sign(off) - a[1] * Math.sign(off))[0];
  // Of what it leaves out, only what pushes the same way is a reason, the largest first. What does less than 0.05 points is not worth a word
  const pushes = (way: number, least = 0.0005): string[] => missing.filter((s) => s.by !== null && s.by * way >= least).sort((a, b) => (b.by! - a.by!) * way).map((s) => s.what), other = pushes(-Math.sign(off));
  // Without the fees a sponsor may have nothing to put in, and then no return says what they do. Several small ones can add up too
  const same = [pushes(Math.sign(off)), missing.filter((s) => s.by === null).map((s) => s.what), pushes(Math.sign(off), 0)].find((xs) => xs.length) ?? [];
  const back = why === 'leftOut' && other.length ? ` ${cap(list(other.length === 2 && other[0].startsWith('what ') ? [...other].reverse() : other))} ${other.length > 1 || MANY.has(other[0]) ? 'pull' : 'pulls'} the other way.` : '';
  // Two things are in the rounding: whole numbers, and an IRR read off two known pairs. They can pull against each other, and over one year the reading is exact
  const way = Math.sign(off), small = [...((gap.rounding - reading) * way >= COUNTS ? ['rounding'] : []), ...(reading * way >= COUNTS ? ['reading the IRR off two known pairs'] : [])];
  const because = why === 'rounding' ? small.join(', and ') || 'rounding' : why === 'losses' ? 'the tax that early losses save later, which the pencil forgets' : why === 'leftOut' ? `what the pencil leaves out${same.length ? `: ${names(same)}` : ''}`
    : `interest, which the pencil keeps the same while ${!moves.base ? (moves.falls ? 'the model lets it fall as debt is repaid' : 'in the model it moves with the debt') : moves.debt ? 'in the model it moves with the debt and the base rate' : 'the base rate moves'}`;
  return `${both}, so the pencil is ${say(points, 'num')} ${points === 1 ? 'point' : 'points'} too ${off > 0 ? 'high' : 'low'}. The biggest reason is ${because}.${back}`;
}
