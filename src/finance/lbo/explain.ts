/** What a finished buyout says: where the gain came from, and what should worry somebody about it. */
import type { ChartSpec, Rich } from '~/core/exercise';
import { cap, list, say, uncap } from '~/core/fmt';
import { sum } from '~/core/num';
import { $, pct } from '../events/words';
import { times } from '../tvm';
import { apart, some } from './apart';
import { wordFor } from './debt';
import { sell } from './exit';
import type { CovenantKind, Exit, Holder, LboResult, Opening, YearRow } from './types';

// ------------------------------------------------------------------------------------------------ where the gain came from

export type BridgeId = 'revenue' | 'margin' | 'addOns' | 'multiple' | 'cash' | 'fees' | 'lenders' | 'bills' | 'others';
export interface BridgePart { id: BridgeId; label: string; value: number; /** Of the whole gain. Null when there is none. */ share: number | null; say: Rich }
export interface ValueBridge {
  year: number;
  /** What the sponsor put in, got back, and made. The parts add up to the gain. */
  put: number;
  back: number;
  gain: number;
  parts: BridgePart[];
  chart: Extract<ChartSpec, { kind: 'waterfall' }>;
}
const worth = (x: number): string => (x >= 0 ? `is worth ${$(x)}` : `costs ${$(-x)}`);
/** Small enough to read as no change at all. */
const none = (x: number): boolean => Math.abs(x) < 0.0005;
type Sum = [amount: number, what: string];
const there = (sums: readonly Sum[]): Sum[] => sums.filter(([x]) => x >= 0.0005);

/** How much cash the business made, what became of it, and where more came from when that was not enough. */
function cashWords(opening: Opening, exit: Exit, seen: readonly YearRow[]): Rich {
  const add = (of: (y: YearRow) => number): number => sum(seen.map(of)), before = (y: YearRow): YearRow['recap'] => (y.year < exit.year ? y.recap : null);
  const made = add((y) => y.freeCash), added = add((y) => y.pik), lent = exit.debt - opening.debt - added, left = Math.max(0, exit.cash), value = made - added;
  const went = there([[-lent, 'repaid lenders'], [add((y) => y.acquisitions), 'paid for the add-ons'], [add((y) => before(y)?.dividend ?? 0), 'went to the owners'], [add((y) => y.premium + (before(y)?.fees ?? 0)), 'covered fees'], [left - opening.cash, 'is still in the bank']]);
  const more = there([[lent, 'more came from lenders'], [opening.cash - left, 'came out of the bank'], [-exit.cash, 'of bills went unpaid']]), told = (sums: readonly Sum[]): string => list(sums.map(([x, what]) => `${$(x)} ${what}`));
  const first = `After interest, tax and investment the business ${none(made) ? 'made no cash' : made > 0 ? `made ${$(made)} of cash` : `used up ${$(-made)} of cash`}`;
  if (none(made) && !went.length && !more.length && none(added)) return `${first}, so this adds nothing.`;
  const own = made > 0 && !none(made) && !more.length;
  return [
    `${first}.`, ...(went.length ? [own && went.length === 1 ? `All of it ${went[0][1]}.` : `${own ? 'Of that, ' : ''}${told(went)}.`] : []), ...(more.length ? [`${told(more)}.`] : []),
    ...(none(added) ? [] : [`Interest of ${$(added)} was added to its loans, which ${none(value) ? 'leaves nothing' : value > 0 ? `leaves ${$(value)}` : `makes it ${$(-value)} worse off`}.`]),
  ].join(' ');
}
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
export function valueBridge({ input, opening, years, exits, exit: asked }: LboResult, year = asked.year): ValueBridge {
  const seen = years.slice(0, year), now = seen[year - 1], exit = exits[year - 1], sponsor = exit.holders[0], others = exit.holders.slice(1), { multiple } = opening;
  const oldMargin = input.ebitda / input.revenue, own = { revenue: now.revenue - now.bought.revenue, ebitda: now.ebitda - now.bought.ebitda }, margin = own.ebitda / own.revenue;
  const spent = sum(seen.map((y) => y.acquisitions)), cash = sum(seen.map((y) => y.freeCash - y.pik)), recapFees = sum(seen.map((y) => (y.year < year && y.recap ? y.recap.fees : 0)));
  const fees = opening.fees + recapFees + exit.fees + exit.premium + sum(seen.map((y) => y.premium)), taken = sum(others.map((h) => h.dividends + h.proceeds - h.invested));
  const revenue = (own.revenue - input.revenue) * oldMargin * multiple, better = (margin - oldMargin) * own.revenue * multiple, bought = now.bought.ebitda * multiple - spent, rerated = exit.ev - multiple * now.ebitda;
  // A reader may want to multiply, so the difference between the two numbers in print is at most 2% out
  const money = apart(input.revenue, own.revenue, $, 'usdm', 0.02), part = apart(oldMargin, margin, pct, 'pct', 0.02), at = apart(multiple, exit.multiple, times, 'x', 0.02);
  const old = (s: string): string => (now.bought.revenue > 0 || now.bought.ebitda > 0 ? `Without the add-ons, ${uncap(s)}` : s), put = sponsor.invested, back = sponsor.dividends + sponsor.proceeds, gain = back - put;
  const all: [BridgeId, string, number, Rich][] = [
    ['revenue', 'Revenue growth', revenue, none(revenue) ? old(`Revenue is ${$(own.revenue)} at the end, as it was at the start, so it adds nothing.`) : `${old('Revenue')} goes from ${money(input.revenue)} to ${money(own.revenue)}. At the old margin of ${pct(oldMargin)} and the entry multiple of ${times(multiple)}, that ${worth(revenue)}.`],
    ['margin', 'Margin', better, none(better) ? old(`The EBITDA margin is still ${pct(margin)}, so it adds nothing.`) : `${old('The EBITDA margin')} goes from ${part(oldMargin)} to ${part(margin)}. On revenue of ${$(own.revenue)}, at the entry multiple, that ${worth(better)}.`],
    ['addOns', 'Add-ons', bought, `The add-ons cost ${$(spent)} and bring in ${$(now.bought.ebitda)} of EBITDA. At the entry multiple of ${times(multiple)} it is worth ${$(now.bought.ebitda * multiple)}.`],
    ['multiple', 'Multiple', rerated, now.ebitda <= 0 ? `The business has no EBITDA to sell at the end${none(rerated) ? ', so the multiple makes no difference.' : `. A price cannot go below nothing, and that puts ${$(rerated)} back.`}` : none(rerated) ? `The business is bought and sold at ${times(multiple)}, so the multiple adds nothing.` : `The business is bought at ${at(multiple)} and sold at ${at(exit.multiple)}. On EBITDA of ${$(now.ebitda)}, the difference ${worth(rerated)}.`],
    ['cash', cash < 0 && !none(cash) ? 'Cash used' : 'Cash made', cash, cashWords(opening, exit, seen)],
    ['fees', 'Fees', -fees, `Fees, discounts and early repayment premiums took ${$(fees)} between the day of the deal and the sale.`],
    ['lenders', 'Lost by lenders', exit.lost, `The business owes ${$(exit.lost)} more than it brings in. Owners cannot lose more than they put in, so lenders bear that.`],
    ['bills', 'Bills nobody paid', exit.unpaid, `The company ran out of cash, and the sale does not cover ${$(exit.unpaid)} of the bills it left behind. Owners cannot lose more than they put in, so somebody else bears that.`],
    ['others', 'Other owners', -taken, othersWords(others, gain)],
  ];
  // The first five are always worth showing. The rest only when they happened
  const parts = all.filter(([id, , value]) => id === 'revenue' || id === 'margin' || id === 'multiple' || id === 'cash' || Math.abs(value) > 1e-9 || (id === 'addOns' && spent > 0)).map(([id, label, value, words]) => ({ id, label, value, share: Math.abs(gain) > 1e-9 ? value / gain : null, say: words }));
  return { year, put, back, gain, parts, chart: { kind: 'waterfall', title: 'Where the gain came from', unit: 'usdm', steps: [{ label: 'Put in', value: put, total: true }, ...parts.map(({ label, value }) => ({ label, value })), { label: 'Got back', value: back, total: true }] } };
}

// ------------------------------------------------------------------------------------------------ what should worry somebody

export type WarningId = 'no-equity' | 'cash-short' | 'covenant' | 'wiped-out' | 'loss' | 'coverage' | 'fixed-charge' | 'covenant-tight' | 'thin-equity' | 'high-debt' | 'debt-grows' | 'refinance' | 'higher-exit' | 'low-return' | 'interest-limit' | 'recap' | 'late-add-on';
export interface Warning { id: WarningId; /** The year it first happens, or null when it is about the whole deal. */ year: number | null; /** The deal does not work as planned. The others are only worth knowing. */ grave: boolean; say: Rich }

const COVENANTS: Readonly<Record<CovenantKind, string>> = { leverage: 'total leverage', senior: 'senior leverage', coverage: 'interest coverage', fixedCharge: 'fixed charge coverage' };
/** Where each line is drawn. Judgment, and open to argument: a steady business can carry more than a cyclical one. */
const LINES = { coverage: 2, fixedCharge: 1, headroom: 0.1, equity: 0.25, leverage: 7, irr: 0.15 };
/** Clearly below a line. Something that meets it exactly is fine, also when binary rounding leaves it a hair under. */
const under = (x: number, line: number): boolean => x < line - 1e-9;

/** Everything about the deal that a careful person would bring up, gravest first. */
export function warnings(result: LboResult): Warning[] {
  const { input, opening, years, exit, irr, moic } = result, held = years.slice(0, exit.year), out: Warning[] = [], line = input.debt?.find((t) => t.kind === 'revolver');
  const add = (id: WarningId, year: number | null, grave: boolean, words: Rich): void => { out.push({ id, year, grave, say: words }); };

  if (opening.sponsor <= 0) {
    const payers = ([[opening.debt, 'debt'], [opening.rollover, 'the rollover'], [opening.sources.find((s) => s.id === 'oldCash')?.amount ?? 0, 'the target’s own cash']] as Sum[]).filter(([x]) => x > 0).map(([, who]) => who);
    add('no-equity', null, true, `${cap(list(payers))} ${payers.length === 1 ? 'pays' : 'pay'} for the whole deal, so the sponsor puts in nothing and there is no return to measure.`);
  }
  const short = held.find((y) => y.short > 1e-6);
  if (short) add('cash-short', short.year, true, `${short.cash < 0 ? `The company runs out of cash in year ${short.year}` : `Cash falls ${$(short.short)} below the minimum in year ${short.year}`}${line ? ', even with the revolver fully drawn' : ', and there is no revolver to draw on'}.`);
  (input.covenants ?? []).forEach((c, i) => {
    const broken = held.find((y) => !y.tests[i].ok), tight = held.reduce((a, b) => ((b.tests[i].headroom ?? 1) < (a.tests[i].headroom ?? 1) ? b : a)), test = broken?.tests[i], most = c.kind === 'leverage' || c.kind === 'senior';
    if (broken && test) add('covenant', broken.year, true, test.actual === null ? `The covenant on ${COVENANTS[c.kind]} is broken in year ${broken.year}, because there is no EBITDA to test.` : `The covenant on ${COVENANTS[c.kind]} is broken in year ${broken.year}: ${apart(test.actual, test.limit, times, 'x')(test.actual)}, when the ${most ? 'most' : 'least'} allowed is ${apart(test.actual, test.limit, times, 'x')(test.limit)}.`);
    else if (under(tight.tests[i].headroom ?? 1, LINES.headroom)) add('covenant-tight', tight.year, false, tight.tests[i].headroom! < 0.0005 ? `The covenant on ${COVENANTS[c.kind]} is only just met in year ${tight.year}. Almost any drop in EBITDA would break it.` : `EBITDA only has to come in ${pct(Math.round(tight.tests[i].headroom! * 1000) / 1000)} lower in year ${tight.year} to break the covenant on ${COVENANTS[c.kind]}.`);
  });
  if (exit.equity <= 0) {
    const sale = `A sale in year ${exit.year}`, open = `${$(exit.unpaid)} of the bills the company could not pay`;
    add('wiped-out', exit.year, true, exit.lost > 0 ? `${sale} does not bring in enough to repay the lenders. They end up ${$(exit.lost)} short, and the owners get nothing.`
      : exit.unpaid > 0 ? `${sale} ${exit.debt > 0 ? 'repays the lenders and still leaves' : 'leaves'} ${open}, so the owners get nothing.`
      : `${sale} brings in ${exit.debt > 0 ? 'just enough to repay the lenders' : 'nothing'}, so the owners get nothing.`);
  }
  else if (moic !== null && under(moic, 1)) add('loss', exit.year, true, `The sponsor loses money. It gets back ${times(moic) === times(1) ? 'a little less than' : `${times(moic)} what`} it put in.`);

  const thin = held.find((y) => under(y.stats.coverage ?? Infinity, LINES.coverage)), cover = thin?.stats.coverage ?? Infinity;
  if (thin) add('coverage', thin.year, under(cover, 1), cover < 0.005 ? `The business makes no EBITDA in year ${thin.year}, so nothing pays the interest.` : cover < 0.995 ? `EBITDA pays for only ${pct(Math.round(cover * 100) / 100)} of the interest in year ${thin.year}.` : under(cover, 1) ? `EBITDA falls just short of the interest in year ${thin.year}.` : cover < 1.05 ? `EBITDA only just covers the interest in year ${thin.year}.` : `Interest is covered ${cover < 1.95 ? `only ${say(cover, 'num', 1)}` : 'a little less than 2'} times in year ${thin.year}.`);
  const fixed = held.find((y) => under(y.stats.fixedCharge ?? Infinity, LINES.fixedCharge));
  if (fixed && !under(cover, 1)) add('fixed-charge', fixed.year, false, `In year ${fixed.year}, EBITDA after capital spending and tax falls short of interest and required repayments.`);
  if (opening.sponsor > 0 && under(opening.equity / opening.total, LINES.equity)) add('thin-equity', null, false, `Equity pays for only ${say(opening.equity / opening.total, 'pct', 0)} of the deal. Lenders usually want 20% to 30% at the very least.`);
  if (under(LINES.leverage, opening.debt / input.ebitda)) add('high-debt', null, false, `Debt starts at ${times(opening.debt / input.ebitda)} EBITDA, which is a lot for most businesses.`);
  if (exit.debt > opening.debt && $(exit.debt) !== $(opening.debt) && !held.some((y) => y.recap && y.year < exit.year)) add('debt-grows', exit.year, false, `The company owes more at exit than on the day of the deal: ${$(exit.debt)} against ${some(opening.debt)}.`);
  // The loan of a recap runs from the end of its year. A revolver can be empty when it ends, and be drawn on after that
  [...(input.debt ?? []).map((t) => ({ t, since: 0 })), ...(input.recap && input.recap.year < exit.year ? [{ t: input.recap.loan, since: input.recap.year }] : [])].forEach(({ t, since }, i) => {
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
  if (input.recap) {
    const { year, leverage } = input.recap, done = years[year - 1]?.recap;
    if (year >= exit.year) add('recap', year, false, `The recap is planned for year ${year}, and the business is ${year === exit.year ? 'sold then' : `sold in year ${exit.year}`}, so it does not happen.`);
    else if (done && done.borrowed < 1e-6) add('recap', year, false, `The recap in year ${year} borrows nothing, because debt is already at ${times(leverage)} EBITDA or more.`);
  }
  for (const a of input.addOns ?? []) if (a.year > exit.year) add('late-add-on', a.year, false, `The add-on in year ${a.year} comes after the sale in year ${exit.year}, so it changes nothing.`);
  return [...out.filter((w) => w.grave), ...out.filter((w) => !w.grave)];
}
