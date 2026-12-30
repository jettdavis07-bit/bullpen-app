/**
 * The paper LBO: the version done with a pencil in five minutes, in rounded numbers, one step at a time. It keeps interest the same every
 * year, lets the cash pile up until the end, and leaves out everything small. Then it says how far that is from the full model, and why.
 */
import type { Rich } from '~/core/exercise';
import { list, say } from '~/core/fmt';
import { roundTo, sum } from '~/core/num';
import { $, pct } from '../events/words';
import { estimateIrr, irrFrom } from '../returns';
import { need, ps, times, work, type Working } from '../tvm';
import { runLbo } from './deal';
import { amountOf, rateOf } from './debt';
import { entryMultiple, marginIn } from './entry';
import { inYear, type ByYear, type LboInput, type LboResult, type Listed } from './types';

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
  /** The pencil’s IRR less the model’s: 0.01 is a point too high. Null when the model has none. The three parts add up to it. */
  off: number | null;
  gap: { /** Whole numbers, and an IRR from memory. */ rounding: number; /** Interest that stays the same while debt is really being repaid. */ interest: number; /** Fees and everything else in `leftOut`. */ leftOut: number } | null;
  leftOut: string[];
  say: Rich;
}

/** Every number on the page, each made from the ones already written down. `round` is how a person would round it, or nothing at all. */
function pencil(d: LboInput, round: (x: number) => number): Omit<PaperLbo, 'steps' | 'full' | 'off' | 'gap' | 'leftOut' | 'say' | 'irr'> & { interest: number } {
  const plan = d.plan ?? {}, until = d.exit?.year ?? 5, multiple = entryMultiple(d), base = inYear(plan.baseRate, 1, 0.04), t = plan.taxRate ?? 0.25;
  const price = round(multiple * d.ebitda), loans = d.debt ?? [], debt = round(sum(loans.map((l) => amountOf(l, d.ebitda)))), equity = round(price - debt);
  need(equity > 0, 'On paper the debt has to be smaller than the price, or there is nothing for the sponsor to put in.');
  const interest = round(sum(loans.map((l) => amountOf(l, d.ebitda) * (rateOf(l.rate, base) + (l.pik ?? 0))))), years: PaperYear[] = [];
  for (let year = 1, before = d.revenue; year <= until; year++) {
    const revenue = round(before * (1 + inYear(plan.growth, year))), ebitda = round(revenue * marginIn(d, year)), depreciation = round(revenue * inYear(plan.depreciation, year));
    const capex = round(revenue * inYear(plan.capex, year)), workingCapital = round((revenue - before) * inYear(plan.workingCapital, year)), tax = round(Math.max(0, ebitda - depreciation - interest) * t);
    years.push({ year, revenue, ebitda, depreciation, interest, tax, capex, workingCapital, cash: round(ebitda - interest - tax - capex - workingCapital) });
    before = revenue;
  }
  const sale = round((d.exit?.multiple ?? multiple) * years[until - 1].ebitda), owed = round(debt - sum(years.map((y) => y.cash))), back = Math.max(0, round(sale - owed));
  return { years, price, debt, equity, sale, owed, back, moic: back / equity, interest };
}

/** The deal with only what the pencil looks at, so that the model can show what the rest is worth. */
const bare = (d: LboInput): LboInput => ({
  revenue: d.revenue, ebitda: d.ebitda, price: entryMultiple(d), debt: d.debt?.map((t) => ({ ...t, fee: 0, discount: 0, unusedFee: 0, warrants: 0, call: [] })), exit: { year: d.exit?.year, multiple: d.exit?.multiple },
  plan: { growth: d.plan?.growth, margin: d.plan?.margin, capex: d.plan?.capex, depreciation: d.plan?.depreciation, workingCapital: d.plan?.workingCapital, taxRate: d.plan?.taxRate, baseRate: d.plan?.baseRate, interestOn: d.plan?.interestOn, sweep: d.plan?.sweep },
});
function skipped({ dealFees, debt = [], minCash, plan = {}, exit, management, recap, addOns }: LboInput): string[] {
  const used = (x: ByYear | undefined): boolean => (typeof x === 'number' ? x !== 0 : !!x?.some((y) => y !== 0));
  return ([
    [used(dealFees) || used(exit?.fees) || debt.some((t) => t.fee || t.discount || t.unusedFee || t.call?.some((x) => x)), 'fees'], [used(minCash), 'the cash left in the business'], [used(plan.managementFee), 'the sponsor’s yearly fee'],
    [used(plan.cashRate), 'interest earned on cash'], [!!plan.interestLimit && plan.interestLimit !== 'none', 'the tax limit on interest'], [!!plan.intangibles?.deductible, 'the tax saved on intangibles'],
    [!!management || debt.some((t) => t.warrants), 'what managers and warrant holders get'], [!!recap, 'the recap'], [!!addOns?.length, 'the add-ons'],
  ] as [boolean, string][]).filter(([is]) => is).map(([, what]) => what);
}

/** An amount inside a sentence, where "$0m" reads badly. */
const some = (x: number): string => (x === 0 ? 'nothing' : $(x));

export function paperLbo(input: LboInput): PaperLbo {
  const full = runLbo(input), digits = input.ebitda >= 50 ? 0 : 1, page = pencil(input, (x) => roundTo(x, digits)), { years, price, debt, equity, sale, owed, back } = page, first = years[0], end = years[years.length - 1], plan = input.plan ?? {};
  const moic = roundTo(page.moic, 1), until = end.year, multiple = entryMultiple(input), exitAt = input.exit?.multiple ?? multiple, guess = moic >= 0.5 && moic <= 10 ? estimateIrr(moic, until) : null, irr = guess ? guess.irr : roundTo(irrFrom(moic, until), 2);
  const loans = (input.debt ?? []).filter((t) => amountOf(t, input.ebitda) > 0), base = inYear(plan.baseRate, 1, 0.04), rated = loans.map((t) => ({ amount: roundTo(amountOf(t, input.ebitda), digits), rate: rateOf(t.rate, base) + (t.pik ?? 0) }));
  const steady = typeof plan.growth === 'number' && plan.growth !== 0, preTax = roundTo(first.ebitda - first.depreciation - first.interest, digits), listed = typeof input.price === 'number' ? null : input.price;
  const spends = ([[first.capex, 'capital spending'], [first.workingCapital, 'working capital']] as [number, string][]).filter(([x]) => x > 0).map(([x, what]) => `${$(x)} of ${what}`);
  const after = [...(first.depreciation ? [`put back the ${$(first.depreciation)} of depreciation`] : []), ...(first.workingCapital < 0 ? [`add ${$(-first.workingCapital)} that working capital sets free`] : []), ...(spends.length ? [`take off ${list(spends)}`] : [])];
  const terms = [[preTax, 1], [first.tax, -1], [first.depreciation, 1], [first.capex, -1], [first.workingCapital, -1]].filter(([x], i) => i === 0 || x !== 0).map(([x, sign], i) => { const v = x * sign; return i === 0 ? $(v) : `${v < 0 ? '-' : '+'} ${$(Math.abs(v))}`; }).join(' ');

  const steps: Working[] = [
    listed ? work('Price', price, 'usdm', `The shares cost ${ps(listed.share * (1 + listed.premium))} each, ${$(roundTo(full.opening.equityPrice!, digits))} in all. ${bridge(listed)} ${$(price)}, or ${times(roundTo(multiple, 1))} EBITDA.`)
      : work('Price', price, 'usdm', `The business costs ${times(multiple)} its EBITDA of ${$(input.ebitda)}, which is ${$(price)}.`, `${times(multiple)} * ${$(input.ebitda)} = ${$(price)}`),
    work('Sponsor equity', equity, 'usdm', debt ? `Lenders put in ${$(debt)}, or ${times(roundTo(debt / input.ebitda, 1))} EBITDA. The sponsor puts in the rest, ${$(equity)}.` : `Nobody lends, so the sponsor puts in all ${$(equity)}.`, debt ? `${$(price)} - ${$(debt)} = ${$(equity)}` : undefined),
    work(`EBITDA in year ${until}`, end.ebitda, 'usdm', `${end.revenue === input.revenue ? `Revenue stays at ${$(roundTo(input.revenue, digits))}` : `Revenue goes from ${$(roundTo(input.revenue, digits))} to ${$(end.revenue)}${steady ? `, at ${pct(plan.growth as number)} a year` : ''}`}. At a margin of ${pct(roundTo(marginIn(input, until), 3))}, EBITDA in year ${until} is ${$(end.ebitda)}.`),
    ...(debt ? [work('Interest', page.interest, 'usdm', rated.length === 1 ? `Interest is ${pct(roundTo(rated[0].rate, 4))} of ${$(rated[0].amount)}, or ${$(page.interest)}. Keep it the same every year.` : `Interest is ${list(rated.map((r) => `${pct(roundTo(r.rate, 4))} of ${$(r.amount)}`))}, ${$(page.interest)} in all. Keep it the same every year.`)] : []),
    work('Cash in year 1', first.cash, 'usdm', `EBITDA of ${$(first.ebitda)}${first.depreciation || first.interest ? ` less ${list([...(first.depreciation ? [`${$(first.depreciation)} of depreciation`] : []), ...(first.interest ? [`${$(first.interest)} of interest`] : [])])}` : ''} is ${some(preTax)} before tax. ${first.tax ? `Tax takes ${$(first.tax)}.` : 'There is no tax to pay.'} ${after.length ? `Then ${list(after)}, and` : 'So'} ${first.cash >= 0 ? `${some(first.cash)} is left` : `the company is ${$(-first.cash)} short`}.`, `${terms} = ${$(first.cash)}`),
    ...(until > 1 ? [work(`Cash over ${until} years`, roundTo(debt - owed, digits), 'usdm', `Do the same for each year: ${list(years.map((y) => some(y.cash)))}. Together that is ${$(roundTo(debt - owed, digits))}.`)] : []),
    work('Sale', sale, 'usdm', `At ${times(exitAt)}, EBITDA of ${$(end.ebitda)} sells for ${$(sale)}.`, `${times(exitAt)} * ${$(end.ebitda)} = ${$(sale)}`),
    work('Equity at the end', back, 'usdm', `${owed > debt ? `The company uses more cash than it makes, so it ends up owing ${$(owed)}` : owed > 0 ? `All that cash goes to the debt, which ends at ${$(owed)}` : debt ? `The cash pays off all the debt and leaves ${$(-owed)}` : `The cash is still there, ${$(-owed)} of it`}. ${sale > owed ? `That leaves ${$(back)} for the owners.` : 'That is more than the business sells for, so the owners get nothing.'}`),
    work('Multiple of money', moic, 'x', back > 0 ? `${$(back)} back on ${$(equity)} is about ${times(moic)}.` : 'Nothing comes back, so the multiple is 0x.'),
    // The two pairs to know on either side, and how far between them. The last step there is the exact answer, which nobody has at a table
    ...(guess ? [work('IRR', irr, 'pct', guess.steps.slice(0, -1).map((s) => s.say).join(' '))] : [work('IRR', irr, 'pct', moic === 0 ? 'Everything is lost, so the return is -100%.' : `${times(moic)} is beyond the shortcuts. A calculator says about ${say(irr, 'pct', 0)}.`)]),
  ];

  const leftOut = skipped(input), exact = irrFrom(pencil(input, (x) => x).moic, until), simple = runLbo(bare(input)).irr, model = full.irr;
  const gap = model === null || simple === null ? null : { rounding: irr - exact, interest: exact - simple, leftOut: simple - model }, off = model === null ? null : irr - model;
  return { ...page, steps, moic, irr, full, off, gap, leftOut, say: verdict(irr, model, gap, leftOut, full.years[until - 1].interest < full.years[0].interest) };
}
/** From the price of the shares to the price of the business. */
const bridge = ({ debt, cash }: Listed): string => (debt && cash ? `Add ${$(debt)} of debt and take off ${$(cash)} of cash to get` : debt ? `Add ${$(debt)} of debt to get` : cash ? `Take off ${$(cash)} of cash to get` : 'That is');

/** How the two compare, and the biggest reason they differ. */
function verdict(irr: number, model: number | null, gap: PaperLbo['gap'], leftOut: readonly string[], falling: boolean): Rich {
  const paper = `On paper the deal makes about ${say(irr, 'pct', 0)} a year.`;
  if (model === null || !gap) return `${paper} In the full model the sponsor puts nothing in, so there is no return to compare.`;
  const off = irr - model, points = roundTo(Math.abs(off) * 100, 1), both = `${paper} The full model says ${say(model, 'pct', 1)}`;
  if (points < 0.5) return `${both}, so the pencil is good enough.`;
  // The biggest reason that pushes the same way as the whole gap
  const [why] = (Object.entries(gap) as [keyof typeof gap, number][]).sort((a, b) => b[1] * Math.sign(off) - a[1] * Math.sign(off))[0];
  const because = why === 'rounding' ? 'rounding' : why === 'leftOut' ? `what the pencil leaves out: ${list(leftOut)}` : `interest, which the pencil keeps the same while ${falling ? 'the model lets it fall as debt is repaid' : 'in the model it moves with the debt'}`;
  return `${both}, so the pencil is ${say(points, 'num')} ${points === 1 ? 'point' : 'points'} too ${off > 0 ? 'high' : 'low'}. The biggest reason is ${because}.`;
}
