/**
 * Can a company carry its debt? Ratios, a bad year, how much it could borrow, promises to lenders, and a rating-style scorecard of our own.
 * Money is in millions of dollars and covers one year. Debt and costs are positive numbers. The ratios are defined the way the buyout model defines them.
 */
import type { Rich } from '~/core/exercise';
import { cap, list, say } from '~/core/fmt';
import { clamp, lerp } from '~/core/num';
import { $, pct } from '../events/words';
import type { CovenantKind } from '../lbo/types';
import { allFinite, annuity, need, num, plus, times, work, type Working } from '../tvm';

export interface Borrower {
  ebitda: number;
  /** Interest paid in cash. Left out: debt times `rate`. */
  interest?: number;
  rate?: number;
  debt: number;
  /** The part of the debt that is first in line. All of it unless you say. */
  senior?: number;
  cash?: number;
  /** Spending on buildings and equipment. */
  capex?: number;
  /** The increase in money tied up in receivables and inventory. */
  workingCapital?: number;
  /** Tax paid in cash. Left out: `taxRate` on EBITDA less depreciation and interest, and never below zero. */
  tax?: number;
  /** The same as `capex` unless you say, as if things wore out as fast as they are bought. */
  depreciation?: number;
  /** 25% unless you say. */
  taxRate?: number;
  /** What has to be repaid this year. */
  repayments?: number;
  /** What the business could be sold for. */
  value?: number;
}
interface Filled extends Required<Omit<Borrower, 'value' | 'rate'>> { value: number | null }
function fill(b: Borrower): Filled {
  const { ebitda, debt, senior = debt, cash = 0, capex = 0, workingCapital = 0, depreciation = capex, taxRate = 0.25, repayments = 0, value = null } = b, interest = b.interest ?? (debt === 0 ? 0 : debt * (b.rate ?? NaN));
  need(Number.isFinite(interest), 'Say how much interest the company pays, or at what rate it borrows.');
  need(allFinite(ebitda, debt, senior, cash, capex, workingCapital, depreciation, taxRate, repayments, b.tax ?? 0, value ?? 0), 'Every amount has to be a number.');
  need(debt >= 0 && senior >= 0 && interest >= 0 && capex >= 0 && repayments >= 0, 'Debt, interest, spending and repayments cannot be below zero.');
  need(senior <= debt + 1e-9, 'Senior debt is part of total debt, so it cannot be more.');
  need(taxRate >= 0 && taxRate < 1, 'A tax rate lies between 0% and 100%.');
  return { ebitda, debt, senior, cash, capex, workingCapital, depreciation, taxRate, repayments, value, interest, tax: b.tax ?? taxRate * Math.max(0, ebitda - depreciation - interest) };
}
const over = (top: number, bottom: number): number | null => (bottom > 1e-9 ? top / bottom : null);

export interface Ratios {
  /** Total debt, senior debt, and debt less cash, each over EBITDA. Null when EBITDA is not above zero. */
  leverage: number | null;
  senior: number | null;
  net: number | null;
  /** EBITDA over interest, and EBITDA less capital spending over interest. Null when there is no interest. */
  coverage: number | null;
  afterCapex: number | null;
  /** EBITDA less capital spending and tax, over interest and required repayments. */
  fixedCharge: number | null;
  /** What is left after interest, tax, capital spending and working capital. */
  freeCash: number;
  freeCashToDebt: number | null;
  /** Years to repay the debt at this pace. Null when nothing is left to do it with. */
  yearsToRepay: number | null;
  /** Debt as a share of what the business is worth. */
  toValue: number | null;
  tax: number;
  interest: number;
  steps: Working[];
}
/** Every ratio a lender looks at. A ratio that does not exist is null and has no step. */
export function ratiosOf(b: Borrower): Ratios {
  const f = fill(b), { ebitda, debt, senior, cash, capex, tax, interest, repayments, workingCapital, value } = f;
  const freeCash = ebitda - interest - tax - capex - workingCapital, leverage = over(debt, ebitda), coverage = over(ebitda, interest), afterCapex = over(ebitda - capex, interest), fixedCharge = over(ebitda - capex - tax, interest + repayments), freeCashToDebt = over(freeCash, debt), toValue = value === null ? null : over(debt, value);
  const taken = list([interest ? 'interest' : '', tax ? 'tax' : '', capex ? 'capital spending' : '', workingCapital > 0 ? 'working capital' : ''].filter(Boolean)), left = taken ? `What is left after ${taken}` : 'Nothing has to be paid', bank = cash + freeCash;
  // Without anything left over, the cash in the bank is all there is to repay debt with, and a year that costs more than it earns takes from that first
  const lean = cash <= 1e-9 ? 'Nothing is left to repay debt with, so it has to be borrowed again when it falls due.' : freeCash > -1e-9 ? `This year leaves nothing to repay debt with. The cash in the bank ${cash >= debt ? 'would cover all of it' : 'covers part of it, and the rest has to be borrowed again when it falls due'}.`
    : bank <= 1e-9 ? 'This year leaves nothing to repay debt with and uses up the cash in the bank, so the debt has to be borrowed again when it falls due.' : `This year leaves nothing to repay debt with, and takes ${$(-freeCash)} out of the bank. The ${$(bank)} left there ${bank >= debt ? 'would cover all of the debt' : 'covers part of the debt, and the rest has to be borrowed again when it falls due'}.`;
  const line = (label: string, x: number | null, words: Rich, math: string, unit: 'x' | 'pct' = 'x') => (x === null ? [] : [work(label, x, unit, words, `${math} = ${unit === 'x' ? times(x) : pct(x)}`)]);
  return {
    leverage, senior: over(senior, ebitda), net: over(debt - cash, ebitda), coverage, afterCapex, fixedCharge, freeCash, freeCashToDebt, yearsToRepay: freeCash > 1e-9 ? debt / freeCash : null, toValue, tax, interest,
    steps: [
      ...line('Total debt to EBITDA', leverage, 'How many years of EBITDA the company owes.', `${$(debt)} / ${$(ebitda)}`),
      ...(senior < debt - 1e-9 ? line('Senior debt to EBITDA', over(senior, ebitda), 'The same for the lenders who are paid first.', `${$(senior)} / ${$(ebitda)}`) : []),
      ...(cash ? line('Net debt to EBITDA', over(debt - cash, ebitda), 'Take off the cash, because it could repay debt tomorrow.', `(${$(debt)} - ${$(cash)}) / ${$(ebitda)}`) : []),
      ...line('EBITDA to interest', coverage, ebitda > 0 ? 'How many times earnings cover the interest.' : 'There are no earnings to cover the interest with.', `${$(ebitda)} / ${$(interest)}`),
      ...(capex ? line('After capital spending', afterCapex, 'Worn equipment has to be replaced, and that money cannot pay interest as well.', `(${$(ebitda)} - ${$(capex)}) / ${$(interest)}`) : []),
      ...(repayments || tax ? line('Fixed charge coverage', fixedCharge, `${cap([tax ? `take off tax${capex ? ' as well' : ''}` : '', repayments ? 'add what has to be repaid this year to the interest' : ''].filter(Boolean).join(', and '))}.`, `${capex || tax ? `(${plus([ebitda, ...(capex ? [-capex] : []), ...(tax ? [-tax] : [])])})` : $(ebitda)} / ${repayments ? `(${$(interest)} + ${$(repayments)})` : $(interest)}`) : []),
      work('Free cash flow', freeCash, 'usdm', `${left}${workingCapital < 0 ? `, ${taken ? 'with the cash that working capital brings in' : `and working capital brings in ${$(-workingCapital)}`}` : taken ? '' : ', so free cash flow is the same as EBITDA'}.`, taken || workingCapital ? `${plus([ebitda, ...[interest, tax, capex, workingCapital].filter((x) => x).map((x) => -x)])} = ${$(freeCash)}` : undefined),
      ...line('Free cash flow to debt', freeCashToDebt, freeCash > 1e-9 && debt ? `The part of the debt one year could repay. At this pace all of it takes ${say(debt / freeCash, 'years')}.` : lean, `${freeCash < 0 ? `(${$(freeCash)})` : $(freeCash)} / ${$(debt)}`, 'pct'),
      ...(value !== null ? line('Debt to value', toValue, debt > value + 1e-9 ? 'The company owes more than a sale would bring, so lenders could not all be paid from one.' : 'What share of a sale would go to lenders.', `${$(debt)} / ${$(value)}`, 'pct') : []),
    ],
  };
}

export interface Stress { fall: number; before: Ratios; after: Ratios; /** The fall in free cash flow. Null when there was none to begin with. */ cashFall: number | null; steps: Working[]; say: Rich }
/** The same company in a bad year. Interest and capital spending stay, so what is left over takes the whole hit. Tax falls with profit, unless you gave an amount. What a sale would bring falls as well, nobody knows how far, so the bad year has no debt to value. 0.2 is a fall of 20%. */
export function stress(b: Borrower, fall: number): Stress {
  need(fall >= 0 && fall <= 1, 'A fall lies between 0% and 100%.');
  need(b.ebitda > 0 || !fall, 'There is no EBITDA that could fall.');
  const f = fill(b), held = list([f.interest ? 'interest' : '', f.capex ? 'capital spending' : '', f.workingCapital > 0 ? 'working capital' : '', b.tax ? 'tax' : ''].filter(Boolean)), brings = f.workingCapital < 0, before = ratiosOf(b), low = f.ebitda * (1 - fall), after = ratiosOf({ ...b, value: undefined, interest: f.interest, depreciation: f.depreciation, ebitda: low }), cashFall = before.freeCash > 1e-9 ? 1 - after.freeCash / before.freeCash : null;
  return {
    fall, before, after, cashFall,
    steps: [
      work('EBITDA', low, 'usdm', fall ? `It falls by ${pct(fall)}.` : 'It stays where it is.', `${$(f.ebitda)} * (1 - ${pct(fall)}) = ${$(low)}`),
      ...(after.leverage === null || before.leverage === null ? [] : [work('Debt to EBITDA', after.leverage, 'x', !fall ? 'Nothing changes here either.' : f.debt ? `The debt is the same, so the ratio goes from ${times(before.leverage)} to ${times(after.leverage)}.` : 'There is no debt, so this stays at zero.', `${$(f.debt)} / ${$(low)} = ${times(after.leverage)}`)]),
      ...(after.coverage === null || before.coverage === null ? [] : [work('EBITDA to interest', after.coverage, 'x', fall ? `${after.leverage === null || before.leverage === null ? 'The interest stays the same' : 'The interest is the same as well'}. It was covered ${times(before.coverage)}.` : 'Nothing changes here either.', `${$(low)} / ${$(f.interest)} = ${times(after.coverage)}`)]),
      work('Free cash flow', after.freeCash, 'usdm', !fall ? 'Nothing changes here either.' : !held && !brings && after.tax && before.tax !== after.tax ? `Only tax has to be paid, and it falls to ${$(after.tax)}.` : `${held ? `${cap(held)} ${held.includes(' and ') ? 'take' : 'takes'} as much as in a good year${brings ? ', and working capital brings in as much' : ''}.` : brings ? 'Working capital brings in as much as in a good year.' : 'Nothing else has to be paid.'}${before.tax === after.tax ? '' : after.tax ? ` Only tax falls, to ${$(after.tax)}.` : ' There is no profit left to tax.'}`, [f.interest, after.tax, f.capex, f.workingCapital].some((x) => x) ? `${plus([low, ...[f.interest, after.tax, f.capex, f.workingCapital].filter((x) => x).map((x) => -x)])} = ${$(after.freeCash)}` : undefined),
    ],
    say: !fall ? 'EBITDA stays where it is, so nothing changes.' : cashFall === null ? `EBITDA falls by ${pct(fall)}, and there was no free cash flow to begin with.` : after.freeCash > 1e-9 ? `EBITDA falls by ${pct(fall)} and free cash flow by ${say(cashFall, 'pct', 0)}.` : `EBITDA falls by ${pct(fall)} and all of the free cash flow is gone.`,
  };
}
/** The EBITDA at which nothing is left after interest, tax, capital spending and working capital, and how far away that is. */
export function breakEven(b: Borrower): { ebitda: number; fall: number | null; say: Rich } {
  const f = fill(b), before = f.interest + f.capex + f.workingCapital, taxed = before - f.depreciation - f.interest, given = b.tax !== undefined, ebitda = given ? before + f.tax : taxed > 0 ? before + (f.taxRate * taxed) / (1 - f.taxRate) : before, fall = f.ebitda > 0 ? 1 - ebitda / f.ebitda : null;
  // What it needs can be zero or less, and a company that loses money may still be below that
  const lossy = f.ebitda < ebitda - 1e-9 ? ` ${ebitda < -1e-9 ? 'It loses' : 'Today it loses'} ${$(-f.ebitda)}.` : '';
  const free = f.workingCapital < 0 ? (!lossy ? 'Working capital brings in enough to pay for everything, so the company gets by without any EBITDA.' : ebitda < -1e-9 ? `Working capital brings in more than the company has to pay, so it could lose ${$(-ebitda)} a year and still get by.${lossy}` : `Working capital brings in just enough to pay for everything else, so the company gets by as long as EBITDA is not below zero.${lossy}`)
    : lossy ? `The company has nothing else to pay, so it gets by as long as EBITDA is not below zero.${lossy}` : 'The company has nothing to pay, so it needs no EBITDA to get by.';
  return { ebitda, fall, say: ebitda < 1e-9 ? free : fall === null ? `The company needs ${$(ebitda)} of EBITDA to pay for everything, and it has none.` : Math.abs(fall) < 0.0005 ? `The company needs ${$(ebitda)} of EBITDA to pay for everything, which is what it has.` : fall >= 0 ? `EBITDA can fall by ${pct(fall)}, to ${$(ebitda)}, before nothing is left over.` : `EBITDA would have to rise by ${pct(-fall)}, to ${$(ebitda)}, before anything is left over.` };
}

// ------------------------------------------------------------------------------------------------ how much it could borrow

export type CapacityId = 'coverage' | 'leverage' | 'repay';
export interface Capacity { limits: { id: CapacityId; label: string; debt: number; why: Rich }[]; /** The lowest of them. */ most: number; binding: CapacityId; steps: Working[]; say: Rich }
/** The most debt a company can carry under each rule a lender might use. Give at least one: earnings that cover interest so many times, a most in turns of EBITDA, or cash that repays it in so many years. */
export function debtCapacity(o: { ebitda: number; capex?: number; rate: number; coverage?: number; /** Count capital spending first. */ afterCapex?: boolean; leverage?: number; repay?: { cash: number; years: number } }): Capacity {
  const { ebitda, capex = 0, rate, coverage, afterCapex = false, leverage, repay } = o, earned = Math.max(0, afterCapex ? ebitda - capex : ebitda);
  need(allFinite(ebitda, capex, rate) && rate > 0, 'Debt capacity needs EBITDA and an interest rate above zero.');
  need(coverage === undefined || coverage > 0, 'Interest has to be covered more than zero times.');
  need(leverage === undefined || leverage > 0, 'The most turns of EBITDA have to be more than zero.');
  const limits: Capacity['limits'] = [], steps: Working[] = [];
  if (coverage !== undefined) {
    const interest = earned / coverage, debt = interest / rate;
    if (!earned) steps.push(work('Most interest', 0, 'usdm', `Nothing is left ${afterCapex ? 'after capital spending ' : ''}to pay interest with.`));
    else steps.push(work('Most interest', interest, 'usdm', `${afterCapex ? 'EBITDA less capital spending' : 'EBITDA'} has to cover the interest ${times(coverage)}.`, `${afterCapex ? `(${$(ebitda)} - ${$(capex)})` : $(ebitda)} / ${num(coverage)} = ${$(interest)}`), work('Debt it pays for', debt, 'usdm', 'Divide the interest by the rate.', `${$(interest)} / ${pct(rate)} = ${$(debt)}`));
    limits.push({ id: 'coverage', label: 'Covers the interest', debt, why: earned ? `At ${pct(rate)}, ${$(interest)} of interest pays for ${$(debt)} of debt.` : 'Nothing is left to pay interest with.' });
  }
  if (leverage !== undefined) {
    const debt = Math.max(0, leverage * ebitda);
    steps.push(work('Most turns of EBITDA', debt, 'usdm', debt ? `Lenders in this case stop at ${times(leverage)} EBITDA.` : 'There is no EBITDA to lend against.', debt ? `${num(leverage)} * ${$(ebitda)} = ${$(debt)}` : undefined));
    limits.push({ id: 'leverage', label: 'Turns of EBITDA', debt, why: debt ? `${times(leverage)} EBITDA is ${$(debt)}.` : 'There is no EBITDA to lend against.' });
  }
  if (repay) {
    need(repay.years > 0 && repay.cash >= 0, 'Repaying takes some cash and some time.');
    const debt = annuity(repay.cash, rate, repay.years);
    steps.push(work('Repaid from cash', debt, 'usdm', repay.cash ? `${$(repay.cash)} a year for ${say(repay.years, 'years')} pays the interest and the loan. Work out what those payments are worth today at ${pct(rate)}.` : 'There is no cash to repay a loan with.', repay.cash ? `${$(repay.cash)} * (1 - 1 / (1 + ${pct(rate)})^${num(repay.years)}) / ${pct(rate)} = ${$(debt)}` : undefined));
    limits.push({ id: 'repay', label: 'Repaid from cash', debt, why: repay.cash ? `${$(repay.cash)} a year repays ${$(debt)} in ${say(repay.years, 'years')}.` : 'There is no cash to repay a loan with.' });
  }
  need(limits.length > 0, 'Say what limits the debt: interest cover, turns of EBITDA, or years to repay it.');
  const low = limits.reduce((x, y) => (y.debt < x.debt - 1e-9 ? y : x)), most = low.debt, tied = limits.filter((x) => x.debt <= most + 1e-6 * Math.max(1, most)).length;
  return { limits, most, binding: low.id, steps, say: most < 1e-9 ? `The company cannot carry any debt. ${low.why}` : `The company can carry about ${$(most)} of debt${ebitda > 0 ? `, or ${times(most / ebitda)} EBITDA` : ''}.${limits.length > 1 ? ` ${low.why} ${tied === 1 ? 'That is the tightest of the limits.' : tied < limits.length ? 'Two of the three limits stop there.' : tied === 2 ? 'Both limits stop there.' : 'All three limits stop there.'}` : ''}` };
}

// ------------------------------------------------------------------------------------------------ promises to lenders

export interface Limit { kind: CovenantKind; limit: number }
export interface Test {
  kind: CovenantKind;
  name: string;
  limit: number;
  actual: number | null;
  ok: boolean;
  /** The lowest EBITDA that keeps the promise, and how far EBITDA can fall to get there: 0.2 is 20%. Negative once it is broken. */
  lowest: number;
  headroom: number | null;
  /** For the two leverage tests: how much more the company could borrow. Negative once it is broken, and then it is what has to be repaid. */
  room: number | null;
  /** EBITDA missing. Some agreements let the owners put in this much cash and count it. */
  missing: number;
  steps: Working[];
  say: Rich;
}
export const COVENANTS: Readonly<Record<CovenantKind, { name: string; most: boolean; say: Rich }>> = {
  leverage: { name: 'Total debt to EBITDA', most: true, say: 'Total debt may not go above so many times EBITDA.' },
  senior: { name: 'Senior debt to EBITDA', most: true, say: 'The debt that is paid first may not go above so many times EBITDA.' },
  coverage: { name: 'EBITDA to interest', most: false, say: 'EBITDA has to cover the interest at least so many times.' },
  fixedCharge: { name: 'Fixed charge coverage', most: false, say: 'EBITDA less capital spending and tax has to cover interest and required repayments at least so many times.' },
};
/** Each promise turned into the lowest EBITDA that keeps it. Tax falls with EBITDA, unless you gave an amount: that one is held still. */
export function testCovenants(b: Borrower, limits: readonly Limit[]): Test[] {
  const f = fill(b), r = ratiosOf(b), { ebitda, debt, senior, interest, repayments, capex, depreciation, taxRate } = f, given = b.tax !== undefined;
  return limits.map(({ kind, limit }) => {
    need(Number.isFinite(limit) && limit > 0, 'A limit has to be above zero.');
    const { name, most } = COVENANTS[kind], owed = most ? (kind === 'senior' ? senior : debt) : kind === 'coverage' ? interest : interest + repayments, fixed = kind === 'fixedCharge' && owed > 1e-9;
    // Fixed charges are paid after tax. What the limit asks for before tax, and the tax on the EBITDA that leaves exactly that much
    const before = most ? owed / limit : limit * owed + (fixed ? capex : 0), tax = !fixed ? 0 : given ? f.tax : (taxRate * Math.max(0, before - depreciation - interest)) / (1 - taxRate), lowest = before + tax;
    const ok = lowest < 1e-9 || ebitda >= lowest - 1e-9, headroom = ebitda > 0 ? 1 - lowest / ebitda : null, room = most ? limit * Math.max(0, ebitda) - owed : null, missing = ok ? 0 : Math.max(0, lowest - ebitda), actual = r[kind];
    const charges = repayments && kind === 'fixedCharge' ? `(${$(interest)} + ${$(repayments)})` : $(interest), math = most ? `${$(owed)} / ${num(limit)}` : `${num(limit)} * ${charges}${fixed && capex ? ` + ${$(capex)}` : ''}`;
    return {
      kind, name, limit, actual, ok, lowest, headroom, room, missing,
      steps: [
        ...(tax ? [work('Before tax', before, 'usdm', `What the limit asks for${capex ? ', with room for capital spending' : ''}.`, `${math} = ${$(before)}`), work('Lowest EBITDA', lowest, 'usdm', given ? `Tax comes on top, and it is held at ${$(tax)} here.` : `Tax comes on top. It moves with EBITDA, and at this level it is ${$(tax)}.`, `${$(before)} + ${$(tax)} = ${$(lowest)}`)]
          : [work('Lowest EBITDA', lowest, 'usdm', most ? 'Divide the debt by the limit.' : `Work out how much EBITDA the limit asks for.${fixed && f.tax ? ' There is no profit left to tax at that point.' : ''}`, `${math} = ${$(lowest)}`)]),
        ...(headroom === null ? [] : [work('Room', headroom, 'pct', ok ? 'Compare that with what the company earns today.' : 'EBITDA is already below that, so the promise is broken.', `1 - ${$(lowest)} / ${$(ebitda)} = ${pct(headroom)}`)]),
        ...(room === null ? [] : [work(ok ? 'Room to borrow' : 'To repay', Math.abs(room), 'usdm', ok ? (room > 1e-9 ? 'Or EBITDA holds, and the company borrows more.' : 'Nothing more can be borrowed at today’s EBITDA.') : 'Repaying this much would fix it at today’s EBITDA.', ok ? `${num(limit)} * ${$(Math.max(0, ebitda))} - ${$(owed)} = ${$(room)}` : `${$(owed)} - ${num(limit)} * ${$(Math.max(0, ebitda))} = ${$(-room)}`)]),
      ],
      say: lowest < 1e-9 ? 'The company owes nothing that counts here, so it cannot break this promise.' : headroom === null ? 'There is no EBITDA, so the promise is broken.' : ok ? headroom < 0.0005 ? 'There is no room left. Any fall in EBITDA breaks the promise.' : `EBITDA can fall by ${pct(headroom)}, to ${$(lowest)}, before the promise is broken${given && tax ? `, as long as tax stays at ${$(tax)}` : ''}.` : `The promise is broken. It takes ${$(lowest)} of EBITDA, and the company has ${$(ebitda)}.`,
    };
  });
}

// ------------------------------------------------------------------------------------------------ a scorecard of our own

/** The steps of the scale, from strong to weak. The names are the ones S&P and Fitch use; the way to get there is ours. */
export const GRADES = ['AA', 'AA-', 'A+', 'A', 'A-', 'BBB+', 'BBB', 'BBB-', 'BB+', 'BB', 'BB-', 'B+', 'B', 'B-', 'CCC+', 'CCC', 'CCC-'] as const;
export type Grade = (typeof GRADES)[number];
export const isInvestmentGrade = (g: Grade): boolean => GRADES.indexOf(g) <= GRADES.indexOf('BBB-');
/** Where a ratio puts a company on the scale. Our own numbers, chosen to teach. Real agencies publish different ones for every industry. */
const LEVERAGE: readonly (readonly [ratio: number, place: number])[] = [[0, 0], [1, 3], [2, 6], [3, 8], [4, 10], [5, 12], [6, 13], [8, 15], [10, 16]];
const COVERAGE: readonly (readonly [ratio: number, place: number])[] = [[0.5, 16], [1, 15], [1.5, 13], [2, 12], [3, 10], [4, 8], [6, 6], [10, 3], [20, 0]];
function placeOf(table: typeof LEVERAGE, x: number): number {
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) if (x <= table[i][0]) { const [x0, y0] = table[i - 1], [x1, y1] = table[i]; return lerp(y0, y1, (x - x0) / (x1 - x0)); }
  return table[table.length - 1][1];
}

/** What a scorecard asks beyond the numbers of one year. */
export interface Character {
  /** How far EBITDA fell in the worst year anybody remembers: 0.5 is half. */
  worstFall?: number;
  /** The share of the debt that falls due in the next two years. */
  dueSoon?: number;
  /** The biggest customer’s share of revenue. */
  biggestCustomer?: number;
  /** Owned by a sponsor or a family that takes out what cash there is. */
  paysOut?: boolean;
}
export interface Notch { /** Plus is a stronger grade. */ steps: number; label: string; why: Rich }
export interface Scorecard {
  start: Grade;
  notches: Notch[];
  grade: Grade;
  investmentGrade: boolean;
  /** Shown wherever a grade is. */
  label: string;
  say: Rich;
}
/** A grade from two ratios, then a notch up or down for everything else, each with its reason. This is a teaching tool of ours, and no agency works exactly like it. */
export function scorecard(b: Borrower, c: Character = {}): Scorecard {
  need(b.debt > 0 || !b.interest, 'A company without debt pays no interest, so give the debt as well.');
  // Without EBITDA it starts at the bottom. Debt that costs nothing is the easiest there is to carry
  const r = ratiosOf(b), from = r.leverage === null ? 16 : placeOf(LEVERAGE, r.leverage), cover = r.leverage === null ? 16 : r.coverage === null ? 0 : placeOf(COVERAGE, r.coverage), first = clamp(Math.round((from + cover) / 2), 0, GRADES.length - 1), notches: Notch[] = [], cash = b.cash ?? 0;
  const add = (steps: number, label: string, why: Rich) => { if (steps) notches.push({ steps, label, why }); }, { ebitda } = b, { worstFall, dueSoon, biggestCustomer, paysOut } = c;
  if (ebitda >= 1000) add(1, 'Size', `EBITDA of ${$(ebitda)} is large. A big company has more things to sell and more banks that want its business.`);
  else if (ebitda < 50) add(ebitda < 15 ? -2 : -1, 'Size', `${ebitda > 0 ? `EBITDA of ${$(ebitda)} is small` : 'The company does not earn anything'}. One lost customer or one bad plant can decide the year.`);
  // Cash that working capital sets free comes once. A company that has only that does not pay its way
  const once = r.freeCash > 1e-9 && r.freeCash + (b.workingCapital ?? 0) < 1e-9;
  if (r.freeCash < -1e-9) add(-2, 'Free cash flow', cash >= -r.freeCash - 1e-9 ? `The company spends more cash than it makes, so it has to use up its cash or borrow${b.debt ? ' more' : ''} even if nothing goes wrong.`
    : cash > 0 ? 'The company spends more cash than it makes, and what it has in the bank does not cover the gap. So it needs new money even if nothing goes wrong.' : 'The company spends more cash than it makes, so it needs new money from its owners or from lenders even if nothing goes wrong.');
  else if (r.freeCashToDebt !== null) {
    if (once) add(-1, 'Free cash flow', `Free cash flow is ${pct(r.freeCashToDebt)} of the debt, but all of it comes from working capital, and that cash can be set free only once.`);
    else if (r.freeCashToDebt >= 0.15) add(1, 'Free cash flow', `Free cash flow is ${pct(r.freeCashToDebt)} of the debt, so the company can pay it down quickly by itself.`);
    else if (r.freeCashToDebt < 0.03) add(-1, 'Free cash flow', r.freeCash < 1e-9 ? 'The company spends all the cash it makes, so none of the debt gets repaid.' : `Free cash flow is ${pct(r.freeCashToDebt)} of the debt, so almost none of it gets repaid.`);
  }
  if (worstFall !== undefined) {
    need(worstFall >= 0 && worstFall <= 1, 'A fall lies between 0% and 100%.');
    if (worstFall <= 0.1) add(ebitda > 0 ? 1 : 0, 'Steadiness', worstFall < 0.0005 ? 'EBITDA has not fallen in any year, so lenders can count on it.' : `In its worst year EBITDA fell by only ${pct(worstFall)}, so ${b.debt ? 'the ratios get only a little worse in a bad year' : 'a bad year changes little'}.`);
    else if (worstFall >= 0.3) add(worstFall >= 0.5 ? -2 : -1, 'Steadiness', `In its worst year EBITDA fell by ${pct(worstFall)}. ${!b.debt ? 'A year like that is easier without debt, but it can come again.' : r.leverage === null ? 'Today there is none to pay lenders with.' : worstFall < 1 ? `The same debt would then be ${times(r.leverage / (1 - worstFall))} EBITDA.` : 'Then nothing is left to pay lenders with.'}`);
  }
  // What comes in over two years, and what is in the bank, may be enough to repay it without asking anybody
  if (b.debt && dueSoon !== undefined && dueSoon >= 0.4 && dueSoon * b.debt > cash + 2 * r.freeCash + 1e-9) add(-1, 'Debt due soon', `${pct(dueSoon)} of the debt falls due within two years. The company needs lenders to be in a good mood at the right time.`);
  if (biggestCustomer !== undefined && biggestCustomer >= 0.25) add(-1, 'One big customer', `One customer brings in ${pct(biggestCustomer)} of revenue. If it leaves, the ratios of last year mean little.`);
  if (paysOut) add(-1, 'Owners take the cash', `The owners take cash out, so ${b.debt ? 'lenders should not count on the debt falling' : 'little of it is there when a bad year comes'}.`);
  const net = notches.reduce((s, x) => s + x.steps, 0), place = clamp(first - net, 0, GRADES.length - 1), start = GRADES[first], grade = GRADES[place], good = isInvestmentGrade(grade), moved = first - place;
  const ratios = r.leverage === null ? 'there is no EBITDA to carry any debt' : !b.debt ? 'the company has no debt' : `debt is ${times(r.leverage)} EBITDA and ${r.coverage === null ? 'costs no interest' : `interest is covered ${times(r.coverage)}`}`;
  return {
    start, notches, grade, investmentGrade: good, label: 'Our own scorecard, made for teaching. It is not a real rating.',
    say: `It starts at ${start}, because ${ratios}. ${moved === 0 ? (net ? `The rest speaks for ${net > 0 ? 'more, but the scale stops' : 'less, but the scale stops'} there` : 'The rest does not move it in the end') : `The rest moves it ${Math.abs(moved)} ${Math.abs(moved) === 1 ? 'notch' : 'notches'} ${moved > 0 ? 'up' : 'down'}`}, so it ends at ${grade}, which is ${good ? 'investment grade' : 'high yield'}.`,
  };
}
