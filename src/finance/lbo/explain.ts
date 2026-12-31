/** What a finished buyout says: where the gain came from, and what should worry somebody about it. */
import type { ChartSpec, Rich } from '~/core/exercise';
import { cap, list, say, uncap } from '~/core/fmt';
import { sum } from '~/core/num';
import { $, pct } from '../events/words';
import { times } from '../tvm';
import { apart, some } from './apart';
import { wordFor } from './debt';
import { addOnWord } from './entry';
import { sell } from './exit';
import { project } from './run';
import type { CovenantKind, Exit, Holder, LboInput, LboResult, Opening, YearRow } from './types';

// ------------------------------------------------------------------------------------------------ where the gain came from

export type BridgeId = 'revenue' | 'margin' | 'addOns' | 'multiple' | 'cash' | 'fees' | 'lenders' | 'bills' | 'others';
export interface BridgePart { id: BridgeId; label: string; value: number; /** Of the whole gain. Null when there is none. */ share: number | null; say: Rich }
export interface ValueBridge {
  year: number;
  /** What the sponsor put in, got back, and made. The parts add up to the gain. */
  put: number;
  back: number;
  gain: number;
  /** None when the sponsor puts in nothing, because then it has no gain to split. `warnings` says who pays instead. */
  parts: BridgePart[];
  chart: Extract<ChartSpec, { kind: 'waterfall' }> | null;
}
const worth = (x: number): string => (x >= 0 ? `is worth ${$(x)}` : `costs ${$(-x)}`);
/** Small enough to read as no change at all. */
const none = (x: number): boolean => Math.abs(x) < 0.0005;
type Sum = [amount: number, what: string];
const there = (sums: readonly Sum[]): Sum[] => sums.filter(([x]) => x >= 0.0005);

/** How much cash the business made, what became of it, and where more came from when that was not enough. */
function cashWords({ opening, input }: LboResult, exit: Exit, seen: readonly YearRow[]): Rich {
  const add = (of: (y: YearRow) => number): number => sum(seen.map(of)), before = (y: YearRow): YearRow['recap'] => (y.year < exit.year ? y.recap : null);
  // A repayment nobody made is off the loan all the same, and it is on the list of what is overdue. No money moved, so it does not count as repaid here
  const made = add((y) => y.freeCash), added = add((y) => y.pik), lent = exit.debt + exit.skipped - opening.debt - added, left = Math.max(0, exit.cash), value = made - added, fee = add((y) => y.managementFee);
  const interest = exit.overdue - exit.skipped, bills = Math.max(0, -exit.cash) - exit.overdue, more = there([[lent, 'more came from lenders'], [opening.cash - left, 'came out of the bank']]);
  const open = there([[interest, 'of interest'], [exit.skipped, 'of repayments'], [bills, `of ${exit.overdue > 0 ? 'other ' : ''}bills`]]), lacks = there([[interest + bills, '']]).length > 0, own = made > 0 && !none(made) && !more.length && !lacks;
  const kept = own || none(opening.cash) ? 'is still in the bank' : `was added to the ${$(opening.cash)} in the bank`;
  const went = there([[-lent, 'repaid lenders'], [add((y) => y.acquisitions), `paid for the ${addOnWord(input, exit.year)}`], [add((y) => before(y)?.dividend ?? 0), 'went to the owners'], [add((y) => y.premium + (before(y)?.fees ?? 0)), 'covered fees'], [left - opening.cash, kept]]);
  const told = (sums: readonly Sum[]): string => list(sums.map(([x, what]) => `${$(x)} ${what}`)), known = there([[-lent, '']]).length > 0;
  const first = `After interest, tax${fee > 0 ? ', investment and the sponsor’s yearly fee' : ' and investment'} the business ${none(made) ? 'made no cash' : made > 0 ? `made ${$(made)} of cash` : lacks ? `was ${$(-made)} short` : `used up ${$(-made)} of cash`}`;
  if (none(made) && !went.length && !more.length && !open.length && none(added)) return `${first}, so this adds nothing.`;
  // Cash the business never had is not used up. All it lacked is then what it did not pay
  const same = made < 0 && lacks && !went.length && !more.length && open.length === 1;
  return [
    `${first}.`, ...(went.length ? [own && went.length === 1 ? `All of it ${went[0][1]}.` : `${own ? 'Of that, ' : ''}${told(went)}.`] : []), ...(more.length ? [`${told(more)}.`] : []),
    ...(same ? [`${interest > bills ? 'That is interest' : 'Those are bills'} it had not paid by the day of the sale.`] : open.length ? [`On the day of the sale, ${known && none(interest) ? told(open).replace(/^(?=\$[^ ]+ of repayments)/, 'another ') : told(open)} had not been paid.`] : []),
    ...(fee > 0 && !none(exit.overdue) && exit.overdue > 0 ? ['The sponsor took its yearly fee all the same. Loan agreements usually stop that fee while a payment is late.'] : []),
    ...(none(added) ? [] : [`Interest of ${$(added)} was added to its loans, which ${none(value) ? 'leaves nothing' : value > 0 ? `leaves ${$(value)}` : `makes it ${$(-value)} worse off`}.`]),
  ].join(' ');
}
/** What a recap had paid the owners before the sale. */
const paidEarly = (seen: readonly YearRow[], year: number): number => sum(seen.map((y) => (y.year < year ? y.recap?.dividend ?? 0 : 0)));
/** What the other owners took out of the gain. `gain` is the sponsor’s. */
function othersWords(others: readonly Holder[], gain: number): Rich {
  const each = others.map((h) => ({ word: uncap(h.name), many: h.id === 'warrants', net: h.dividends + h.proceeds - h.invested })).filter((h) => !none(h.net)), taken = sum(each.map((h) => h.net)), whole = gain + taken;
  const who = cap(list(each.map((h) => h.word))), one = each.length === 1 && !each[0].many, s = one ? 's' : '';
  if (each.some((h) => h.net > 0) && each.some((h) => h.net < 0)) return `${cap(list(each.map((h) => `${h.word} ${h.net > 0 ? 'get' : 'lose'}${h.many ? '' : 's'} ${$(Math.abs(h.net))}`)))}. The sponsor ${taken > 0 ? 'pays for' : 'is spared'} the difference.`;
  if (taken < 0) return `${who} bear${s} ${$(-taken)} of the loss.`;
  if (gain > -0.0005) return `${who} take${s} ${$(taken)} of the gain.`;
  return `${who} get${s} ${$(taken)}, although the deal as a whole ${none(whole) ? 'gains nothing' : whole > 0 ? `only gains ${$(whole)}` : `loses ${$(-whole)}`}. The sponsor pays for that.`;
}

/**
 * Splits the sponsor’s gain into its sources. More EBITDA is valued at the entry multiple and a new multiple on the exit EBITDA, so nothing
 * is counted twice. Cash the business made counts whether it repaid lenders, bought something, was paid out, or is still there, so that part
 * is more than the debt that was paid down.
 */
export function valueBridge(result: LboResult, year = result.exit.year): ValueBridge {
  const { input, opening, years, exits } = result;
  const seen = years.slice(0, year), now = seen[year - 1], exit = exits[year - 1], sponsor = exit.holders[0], others = exit.holders.slice(1), { multiple } = opening;
  const oldMargin = input.ebitda / input.revenue, own = { revenue: now.revenue - now.bought.revenue, ebitda: now.ebitda - now.bought.ebitda }, margin = own.ebitda / own.revenue;
  const spent = sum(seen.map((y) => y.acquisitions)), cash = sum(seen.map((y) => y.freeCash - y.pik)), recapFees = sum(seen.map((y) => (y.year < year && y.recap ? y.recap.fees : 0)));
  const fees = opening.fees + recapFees + exit.fees + exit.premium + sum(seen.map((y) => y.premium)), taken = sum(others.map((h) => h.dividends + h.proceeds - h.invested));
  const revenue = (own.revenue - input.revenue) * oldMargin * multiple, better = (margin - oldMargin) * own.revenue * multiple, bought = now.bought.ebitda * multiple - spent, rerated = exit.ev - multiple * now.ebitda;
  // A reader may want to multiply, so the difference between the two numbers in print is at most 2% out
  const money = apart(input.revenue, own.revenue, $, 'usdm', 0.02), part = apart(oldMargin, margin, pct, 'pct', 0.02), at = apart(multiple, exit.multiple, times, 'x', 0.02);
  const added = addOnWord(input, year), early = paidEarly(seen, year), addOnFees = sum((input.addOns ?? []).map((a) => (a.year <= year ? a.multiple * a.ebitda * (a.fees ?? 0) : 0)));
  /** Why a loss falls on somebody who is not an owner. A recap is the reason only when at least half of the loss would not be there without it. */
  const calm: LboInput = { ...input, recap: undefined }, without = early > 0 ? sell(calm, opening, project(calm).years.slice(0, year), exit.multiple) : exit;
  const bears = (loss: number, anyway: number, who: string): string => (early > 0 && anyway < loss / 2 ? `The recap had already paid the owners ${$(early)}, so ${who} that.` : `Owners cannot lose more than they put in, so ${who} that.${early > 0 ? ` The recap had already paid them ${$(early)}.` : ''}`);
  const old = (s: string): string => (now.bought.revenue > 0 || now.bought.ebitda > 0 ? `Without the ${added}, ${uncap(s)}` : s), put = sponsor.invested, back = sponsor.dividends + sponsor.proceeds, gain = back - put;
  if (put <= 0) return { year, put, back, gain, parts: [], chart: null };
  const all: [BridgeId, string, number, Rich][] = [
    ['revenue', 'Revenue growth', revenue, none(revenue) ? old(`Revenue is ${$(own.revenue)} at the end, as it was at the start, so it adds nothing.`) : `${old('Revenue')} goes from ${money(input.revenue)} to ${money(own.revenue)}. At the old margin of ${pct(oldMargin)} and the entry multiple of ${times(multiple)}, that ${worth(revenue)}.`],
    ['margin', 'Margin', better, none(better) ? old(`The EBITDA margin is still ${pct(margin)}, so it adds nothing.`) : `${old('The EBITDA margin')} goes from ${part(oldMargin)} to ${part(margin)}. On revenue of ${$(own.revenue)}, at the entry multiple, that ${worth(better)}.`],
    ['addOns', cap(added), bought, `The ${added} ${added === 'add-on' ? 'costs' : 'cost'} ${$(spent)} and ${added === 'add-on' ? 'brings' : 'bring'} in ${$(now.bought.ebitda)} of EBITDA. At the entry multiple of ${times(multiple)} that is worth ${$(now.bought.ebitda * multiple)}.`],
    ['multiple', 'Multiple', rerated, now.ebitda <= 0 ? `The business has no EBITDA to sell at the end${none(rerated) ? ', so the multiple makes no difference.' : `. A price cannot go below nothing, and that puts ${$(rerated)} back.`}` : none(rerated) ? `The business is bought and sold at ${times(multiple)}, so the multiple adds nothing.` : `The business is bought at ${at(multiple)} and sold at ${at(exit.multiple)}. On EBITDA of ${$(now.ebitda)}, the difference ${worth(rerated)}.`],
    ['cash', cash >= 0 || none(cash) ? 'Cash made' : sum(seen.map((y) => y.freeCash)) < 0 ? 'Cash used' : 'Cash less added interest', cash, cashWords(result, exit, seen)],
    ['fees', 'Fees', -fees, `From the day of the deal to the sale, fees, discounts and early repayment premiums took ${$(fees)}.${addOnFees < 1e-9 ? '' : ` The ${$(addOnFees)} of fees on the ${added} is part of what ${added === 'add-on' ? 'it' : 'they'} cost.`}`],
    ['lenders', 'Lost by lenders', exit.lost, `${exit.cash > 1e-6 ? 'The sale and the cash in the bank come to' : 'The sale brings in'} ${$(exit.lost)} less than lenders are owed. ${bears(exit.lost, without.lost, 'lenders bear')}`],
    ['bills', 'Bills nobody paid', exit.unpaid, `The company ran out of cash, and the sale does not cover ${$(exit.unpaid)} of the bills it left behind. ${bears(exit.unpaid, without.unpaid, 'somebody else bears')}`],
    ['others', 'Other owners', -taken, othersWords(others, gain)],
  ];
  // The first five are always worth showing. The rest only when they happened
  const parts = all.filter(([id, , value]) => id === 'revenue' || id === 'margin' || id === 'multiple' || id === 'cash' || Math.abs(value) > 1e-9 || (id === 'addOns' && spent > 0)).map(([id, label, value, words]) => ({ id, label, value, share: Math.abs(gain) > 1e-9 ? value / gain : null, say: words }));
  return { year, put, back, gain, parts, chart: { kind: 'waterfall', title: none(gain) ? 'Why there was no gain' : gain < 0 ? 'Where the loss came from' : 'Where the gain came from', unit: 'usdm', steps: [{ label: 'Put in', value: put, total: true }, ...parts.map(({ label, value }) => ({ label, value })), { label: 'Got back', value: back, total: true }] } };
}

// ------------------------------------------------------------------------------------------------ what should worry somebody

export type WarningId = 'no-equity' | 'cash-short' | 'covenant' | 'wiped-out' | 'loss' | 'coverage' | 'fixed-charge' | 'covenant-tight' | 'thin-equity' | 'high-debt' | 'debt-grows' | 'refinance' | 'higher-exit' | 'low-return' | 'interest-limit' | 'recap' | 'late-add-on';
export interface Warning { id: WarningId; /** The year it first happens, or null when it is about the whole deal. */ year: number | null; /** The deal does not work as planned. The others are only worth knowing. */ grave: boolean; say: Rich }

const COVENANTS: Readonly<Record<CovenantKind, string>> = { leverage: 'total leverage', senior: 'senior leverage', coverage: 'interest coverage', fixedCharge: 'fixed charge coverage' };
/** Where each line is drawn. Judgment, and open to argument: a steady business can carry more than a cyclical one. */
const LINES = { coverage: 2, fixedCharge: 1, headroom: 0.1, equity: 0.25, leverage: 7, irr: 0.15 };
/**
 * How much lower EBITDA can come in, in one year, before a covenant breaks in that year. It runs the year again each time, because a lower
 * EBITDA also repays less debt, pays less tax and borrows less in a recap. 0.2 is 20%, and 1 means that it does not break at all.
 */
export function roomIn(input: LboInput, year: number, covenant: number): number {
  const short: LboInput = { ...input, plan: { ...input.plan, years: year }, exit: { ...input.exit, year } }, breaks = (part: number): boolean => !project(short, { year, part }).years[year - 1].tests[covenant].ok;
  let lo = 0, hi = 1 - 1e-9;
  if (breaks(0)) return 0;
  if (!breaks(hi)) return 1;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (breaks(mid)) hi = mid; else lo = mid; }
  return lo;
}
/** Clearly below a line. Something that meets it exactly is fine, also when binary rounding leaves it a hair under. */
const under = (x: number, line: number): boolean => x < line - 1e-9;

/** Who pays for the deal when the sponsor puts in nothing, and null when it does put something in. */
export function noEquity({ sponsor, debt, rollover, sources }: Opening): string | null {
  if (sponsor > 0) return null;
  const over = -sponsor, payers = ([[debt, 'debt'], [rollover, 'the rollover'], [sources.find((s) => s.id === 'oldCash')?.amount ?? 0, 'the target’s own cash']] as Sum[]).filter(([x]) => x > 0).map(([, who]) => who), one = payers.length === 1;
  return none(over) ? `${cap(list(payers))} ${one ? 'pays' : 'pay'} for the whole deal, so the sponsor puts in nothing and there is no return to measure.`
    : `${cap(list(payers))} ${one ? 'brings' : 'bring'} in ${$(over)} more than the deal costs. That leaves no room for the sponsor’s money, and no return to measure.`;
}

/** Everything about the deal that a careful person would bring up, gravest first. */
export function warnings(result: LboResult): Warning[] {
  // A recap planned for the year of the sale or later never happens. It may not break a covenant then, or hide that the company is short of cash
  const { input: planned, opening, exit, irr, moic } = result, never = planned.recap !== undefined && planned.recap.year >= exit.year, input = never ? { ...planned, recap: undefined } : planned, years = never ? project(input).years : result.years;
  const held = years.slice(0, exit.year), out: Warning[] = [], line = input.debt?.find((t) => t.kind === 'revolver' && (t.limit ?? 0) > 0), early = paidEarly(held, exit.year);
  const add = (id: WarningId, year: number | null, grave: boolean, words: Rich): void => { out.push({ id, year, grave, say: words }); };

  const alone = noEquity(opening);
  if (alone) add('no-equity', null, true, alone);
  const short = held.find((y) => y.short > 1e-6), empty = held.find((y) => y.cash < -1e-6);
  if (short) add('cash-short', short.year, true, `${short === empty ? `The company runs out of cash in year ${short.year}` : `Cash falls ${$(short.short)} below the minimum in year ${short.year}${empty ? ` and runs out in year ${empty.year}` : ''}`}${line ? ', even with the revolver fully drawn' : ', and there is no revolver to draw on'}.`);
  (input.covenants ?? []).forEach((c, i) => {
    // Years that look tight with everything else held still are run again. The real room can be a little smaller than it looks, or far larger
    const broken = held.find((y) => !y.tests[i].ok), test = broken?.tests[i], most = c.kind === 'leverage' || c.kind === 'senior';
    if (broken && test) add('covenant', broken.year, true, test.actual === null ? `The covenant on ${COVENANTS[c.kind]} is broken in year ${broken.year}, because there is no EBITDA to test.` : `The covenant on ${COVENANTS[c.kind]} is broken in year ${broken.year}: ${apart(test.actual, test.limit, times, 'x')(test.actual)}, when the ${most ? 'most' : 'least'} allowed is ${apart(test.actual, test.limit, times, 'x')(test.limit)}.`);
    if (broken) return;
    const tight = held.filter((y) => under(y.tests[i].headroom ?? 1, 3 * LINES.headroom)).map((y) => ({ year: y.year, room: roomIn(input, y.year, i) })).reduce((a, b) => (b.room < a.room - 1e-9 ? b : a), { year: 0, room: 1 });
    if (under(tight.room, LINES.headroom)) add('covenant-tight', tight.year, false, tight.room < 0.0005 ? `The covenant on ${COVENANTS[c.kind]} is only just met in year ${tight.year}. Almost any drop in EBITDA would break it.` : `The covenant on ${COVENANTS[c.kind]} breaks when EBITDA in year ${tight.year} comes in more than ${pct(Math.round(tight.room * 1000) / 1000)} below the plan.`);
  });
  if (exit.equity <= 0) {
    const sale = `A sale in year ${exit.year}`, bank = exit.cash >= 0.0005 ? `the ${$(exit.cash)} in the bank` : '', brought = !none(exit.ev - exit.fees), open = `${$(exit.unpaid)} of the bills the company could not pay`;
    // The sale and what is in the bank, and the verb for the two of them or for the sale alone
    const pot = (one: string, two: string): string => (!bank ? `${sale} ${one}` : brought ? `${sale} and ${bank} ${two}` : `${sale} brings in nothing, and ${bank} ${two.replace(/^are\b/, 'is').replace(/^repay\b/, 'repays').replace(/ pay /, ' pays ')}`);
    const owners = early > 0 ? `The owners get nothing from the sale, but the recap had already paid them ${$(early)}.` : '', nothing = (before: string): string => (owners ? `${before}. ${owners}` : `${before}, so the owners get nothing.`);
    const late = list([...(none(exit.overdue - exit.skipped) ? [] : ['interest']), ...(none(exit.skipped) ? [] : ['repayments'])]), counting = late && `, counting the ${late} that ${exit.skipped >= 0.0005 ? 'were' : 'was'} never paid`;
    add('wiped-out', exit.year, true, exit.lost > 0 ? `${!bank && !brought ? `${sale} brings in nothing. The lenders` : `${pot('does not bring in enough', 'are not enough')} to repay the lenders. They`} end up ${$(exit.lost)} short${counting}${owners ? `. ${owners}` : ', and the owners get nothing.'}`
      : exit.unpaid > 0 ? nothing(`${sale} ${exit.debt > 0 ? 'repays the lenders and still leaves' : 'leaves'} ${open}`)
      : exit.missed > 0 ? nothing(pot(...(['pays', 'pay'].map((pay, i) => `${i ? 'repay' : 'repays'} the loans, but ${pay} ${exit.premium > 0 ? 'only part' : 'none'} of what it costs to repay them early`) as [string, string])))
      : nothing(exit.debt > 0 ? `${pot('brings in just enough', 'are just enough')} to repay the lenders` : `${sale} brings in nothing`));
  }
  else if (moic !== null && under(moic, 1)) add('loss', exit.year, true, `The sponsor loses money. It gets back ${times(moic) === times(1) ? 'a little less than' : `${times(moic)} what`} it put in.`);

  // The first year that does not cover the interest at all matters more than an earlier one that covers it poorly
  const lean = (line: number): YearRow | undefined => held.find((y) => under(y.stats.coverage ?? Infinity, line)), thin = lean(1) ?? lean(LINES.coverage), cover = thin?.stats.coverage ?? Infinity;
  if (thin) add('coverage', thin.year, under(cover, 1), cover < 0.005 ? `EBITDA pays for none of the interest in year ${thin.year}.` : cover < 0.995 ? `EBITDA pays for only ${pct(Math.round(cover * 100) / 100)} of the interest in year ${thin.year}.` : under(cover, 1) ? `EBITDA falls just short of the interest in year ${thin.year}.` : cover < 1.05 ? `EBITDA only just covers the interest in year ${thin.year}.` : `Interest is covered ${cover < 1.95 ? `only ${say(cover, 'num', 1)}` : 'a little less than 2'} times in year ${thin.year}.`);
  const fixed = held.find((y) => under(y.stats.fixedCharge ?? Infinity, LINES.fixedCharge));
  if (fixed && !under(cover, 1)) add('fixed-charge', fixed.year, false, `In year ${fixed.year}, EBITDA after capital spending and tax falls short of interest and required repayments.`);
  if (opening.sponsor > 0 && under(opening.equity / opening.total, LINES.equity)) add('thin-equity', null, false, `Equity pays for only ${say(opening.equity / opening.total, 'pct', 0)} of the deal. Lenders usually want 20% to 30% at the very least.`);
  if (under(LINES.leverage, opening.debt / input.ebitda)) add('high-debt', null, false, `Debt starts at ${times(opening.debt / input.ebitda)} EBITDA, which is a lot for most businesses.`);
  const owes = exit.debt + exit.overdue, interest = exit.overdue - exit.skipped;
  if (owes > opening.debt && $(owes) !== $(opening.debt) && !held.some((y) => y.recap && y.recap.borrowed > 1e-6)) add('debt-grows', exit.year, false, `The company owes more at exit than on the day of the deal: ${$(owes)} against ${some(opening.debt)}${none(interest) ? '' : `, counting ${$(interest)} of interest that was never paid`}.`);
  // The loan of a recap runs from the end of its year. A revolver can be empty when it ends, and be drawn on after that
  [...(input.debt ?? []).map((t) => ({ t, since: 0 })), ...(input.recap ? [{ t: input.recap.loan, since: input.recap.year }] : [])].forEach(({ t, since }, i) => {
    const due = since + Math.ceil(t.term ?? 7), owed = due < exit.year ? years[due - 1].loans[i].closing : 0, late = held.find((y) => y.year > due && y.loans[i].added > 1e-6);
    if (owed > 1e-6) add('refinance', due, false, `The ${$(owed)} still owed on ${wordFor(t)} falls due in year ${due}, before the sale. The plan counts on borrowing it again on the same terms.`);
    else if (late) add('refinance', late.year, false, `In year ${late.year} the plan borrows ${$(late.loans[i].added)} on ${wordFor(t)}, which ran out in year ${due}. It counts on a new one on the same terms.`);
  });
  if (exit.multiple > opening.multiple + 1e-9 && irr !== null && exit.equity > 0) {
    const same = sell(input, opening, held, opening.multiple).irr, at = apart(exit.multiple, opening.multiple, times, 'x');
    if (same !== null) add('higher-exit', exit.year, false, `The plan counts on selling at ${at(exit.multiple)} after buying at ${at(opening.multiple)}. At the same multiple the IRR would be ${pct(Math.round(same * 1000) / 1000)}.`);
  }
  if (irr !== null && under(irr, LINES.irr) && moic !== null && !under(moic, 1)) add('low-return', exit.year, false, `An IRR of ${pct(Math.round(irr * 1000) / 1000)} is well short of the 20% that most buyout funds aim for.`);
  const capped = (input.plan?.taxRate ?? 0.25) > 0 ? held.find((y) => y.putOff > 1e-6) : undefined;
  if (capped) add('interest-limit', capped.year, false, `In year ${capped.year}, ${$(capped.putOff)} of interest is over the tax limit. ${capped.tax > 1e-9 ? 'It cannot be deducted yet, so tax is higher.' : 'It has to wait for a later year. No tax is due in this one, so it costs nothing yet.'}`);
  if (planned.recap) {
    const { year, leverage, loan } = planned.recap, done = years[year - 1]?.recap;
    if (never) add('recap', year, false, `The recap is planned for year ${year}, and the business is ${year === exit.year ? 'sold then' : `sold in year ${exit.year}`}, so it does not happen.`);
    else if (done && done.borrowed < 1e-6) add('recap', year, false, `The recap in year ${year} borrows nothing, because ${years[year - 1].ebitda > 0 ? `debt is already at ${times(leverage)} EBITDA or more` : 'the business makes no EBITDA to lend against'}.`);
    else if (done && done.filled > 1e-6) {
      const takes = [...(loan.fee ? ['the fee'] : []), ...(loan.discount ? ['the discount'] : [])], hole = done.filled - years[year - 1].cash, paid = done.dividend > 1e-6;
      const what = [...(hole > 1e-6 ? ['for bills it could not pay'] : []), ...(done.filled - Math.max(0, hole) > 1e-6 ? ['to bring its cash back to the minimum'] : [])].join(' and ');
      const needs = takes.length ? `${cap(list(takes))} ${takes.length > 1 ? 'take' : 'takes'} ${$(done.fees)}, and the company needs ${paid ? '' : 'the other '}${$(done.filled)}` : `The company needs ${paid ? `${$(done.filled)} of that` : 'all of it'}`;
      add('recap', year, false, `The recap in year ${year} borrows ${$(done.borrowed)}. ${needs} ${what}, so ${paid ? `only ${$(done.dividend)}` : 'nothing'} goes to the owners.`);
    }
  }
  for (const a of input.addOns ?? []) if (a.year > exit.year) add('late-add-on', a.year, false, `The add-on in year ${a.year} comes after the sale in year ${exit.year}, so it changes nothing.`);
  return [...out.filter((w) => w.grave), ...out.filter((w) => !w.grave)];
}
