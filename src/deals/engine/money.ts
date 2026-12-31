/** The money at the end: working capital against its peg, what is held back, what everybody charges, and what reaches the owner. Every line adds up to the wire. */
import type { Rich } from '~/core/exercise';
import { many } from '~/core/fmt';
import { lerp, mean, roundTo, sum } from '~/core/num';
import { closingPrice, type ClosingResult } from '~/finance/structure';
import { $, pct } from '~/drills/kit';
import type { Base, Bid, State } from './model';

/** Success fees fall as deals get larger. The first three points come from a fee guide for the United States: the one at $150m is an average, the two before it are what most advisers answered. The guide ends there. For $100m to $500m advisers quote 1% to 2%, and the last point is the middle of that. Between the points the line is drawn on a logarithmic scale, and it stays flat after the last. */
const FEES: readonly [size: number, rate: number][] = [[20, 0.039], [100, 0.02], [150, 0.018], [300, 0.015]];
export function feeRate(size: number): number {
  const top = FEES[FEES.length - 1], i = Math.max(1, FEES.findIndex(([x], j) => j > 0 && size <= x)), [a, b] = size >= top[0] ? [top, top] : [FEES[i - 1], FEES[i]];
  return roundTo(a === b ? a[1] : lerp(a[1], b[1], Math.max(0, Math.log(size / a[0]) / Math.log(b[0] / a[0]))), 3);
}
/** The seller’s own lawyers and accountants. */
export const advisers = (size: number): number => roundTo(0.5 + size * 0.004, 1);
/** Without insurance the usual escrow is about a tenth of the price for a year to a year and a half. With it, about half a percent. */
export const HELD = 0.1;
export const HELD_INSURED = 0.005;
/** What waits in escrow. A part of the price that may never be paid does not count, which is also how surveys of contracts measure it. */
export const heldOf = (b: Pick<Bid, 'headline' | 'later'>, insured: boolean): number => roundTo((b.headline - b.later) * (insured ? HELD_INSURED : HELD), 1);
/** What a policy costs the seller when it pays for all of it: about 3% of a cover worth a tenth of the price, plus the insurer’s own checks. */
export const INSURANCE = 0.003;
export const UNDERWRITING = 0.1;
/** A company that was for sale and did not sell is worth less to the next buyer who hears of it. */
export const FAILED = 0.1;

/** The three pegs people argue about: the average of the twelve months, of the last three, and the lowest month. */
export function pegs(b: Base): { year: number; quarter: number; lowest: number } {
  return { year: roundTo(mean(b.months), 1), quarter: roundTo(mean(b.months.slice(-3)), 1), lowest: Math.min(...b.months) };
}
export function closing(s: State): ClosingResult { return closingPrice({ headline: s.bid!.headline, cash: s.base.cash, debt: s.base.debt, peg: s.peg, workingCapital: s.base.onTheDay }); }

/** Our fee in this deal, and what everybody else costs. */
export const rateOf = (s: State): number => roundTo(feeRate(s.base.worth.ev) * (s.spec.fee ?? 1), 3);
export const costsOf = (s: State): number => roundTo(advisers(s.base.worth.ev) + (s.notes.extra ?? 0), 1);
/** What is lost of a sum that arrives after this many years, for an owner that counts its money by the year. */
const wait = (s: State, sum: number, years: number): number => (s.spec.hurdle ? roundTo(sum * (1 - (1 + s.spec.hurdle) ** -years), 1) : 0);

export interface WireLine { label: string; amount: number; say?: Rich }

export function wireOf(s: State): { lines: WireLine[]; toOwner: number; onTheDay: number } {
  const b = s.bid!, { base, luck } = s, x = s.chosen!, f = x.form, paid = closing(s), rate = rateOf(s), fee = roundTo(b.headline * rate, 1), costs = costsOf(s), insured = s.guard === 'insurance';
  const policy = insured ? roundTo(b.headline * INSURANCE + UNDERWRITING, 1) : 0, off = roundTo(-base.debt, 1), adjustment = roundTo(paid.adjustment, 1);
  // Escrow is paid out of cash. Where most of the price is something else, less cash can be held.
  const free = Math.max(0, roundTo(b.cash + off + base.cash + adjustment - fee - costs - policy, 1)), held = Math.min(free, heldOf(b, insured)), claim = Math.min(held, luck.claim), back = roundTo(held - claim, 1), why = s.spec.claim ?? 'Something had turned up that nobody had known.';
  const met = f.kind === 'later' && f.odds >= luck.goal, moved = b.shares ? roundTo(b.shares * luck.shares, 1) : 0;
  const lines: WireLine[] = [
    { label: 'Price in the contract', amount: b.headline, say: 'For the business without its debt and without its cash.' },
    ...(base.debt ? [{ label: 'Debt repaid', amount: off, say: 'The lenders are paid first, out of the price, on the morning of the closing.' }] : []),
    ...(base.cash ? [{ label: 'Cash in the company', amount: base.cash, say: 'It goes to the buyer with the company, so the buyer pays for it.' }] : []),
    ...(adjustment ? [{ label: adjustment > 0 ? 'Working capital above the peg' : 'Working capital below the peg', amount: adjustment, say: `There was ${$(base.onTheDay)} on the day and the peg was ${$(s.peg)}.` }] : []),
    ...(b.later ? [{ label: 'Part that waits for the goal', amount: -b.later, say: f.kind === 'later' ? `Paid after ${many(f.years, 'year')}, if ${f.goal}.` : undefined }] : []),
    { label: 'Our fee', amount: -fee, say: `${pct(rate)} of the price, paid only because it closed.` },
    { label: 'Lawyers and accountants', amount: -costs, say: 'They are paid whether it closes or not.' },
    ...(policy ? [{ label: 'Insurance for the seller’s promises', amount: -policy, say: 'The insurer pays if a promise turns out to be false, so almost nothing is held back.' }] : []),
    { label: 'Held in escrow', amount: -held, say: insured ? 'A small part of the price waits with a third party for a year.' : `${pct(HELD)} of ${b.later ? 'what is paid at the closing' : 'the price'} waits with a third party for eighteen months, in case a promise was false.` },
    // A policy leaves the first part of a claim to the two sides, and the small escrow is there for it.
    { label: 'Escrow paid back', amount: back, say: !luck.claim ? 'Nobody claimed anything.' : !insured ? `The buyer claimed ${$(claim)}. ${why}` : `The buyer claimed ${$(luck.claim)}. ${why} ${luck.claim <= held ? 'It came out of the money held back.' : held < 0.05 ? 'The insurer paid it.' : `A policy does not pay the first part of a claim, and the money held back is there for that. So the ${$(held)} is gone, and the insurer paid the rest.`}` },
    ...(b.later ? [{ label: met ? 'The goal was met' : 'The goal was missed', amount: met ? b.later : 0, say: f.kind === 'later' ? `The odds were about ${pct(f.odds, 0)}. ${met ? `It came in after ${many(f.years, 'year')}, and this page counts all of it.` : 'Nothing came.'}` : undefined }] : []),
    ...(moved ? [{ label: moved > 0 ? 'What the shares gained' : 'What the shares lost', amount: moved, say: 'By the day they could be sold.' }] : []),
  ];
  const late = wait(s, back, insured ? 1 : 1.5), slow = wait(s, sum(lines.map((l) => l.amount)), s.day / 365);
  if (late) lines.push({ label: 'What the escrow cost by coming late', amount: -late, say: `No money moves here. The fund is meant to make ${pct(s.spec.hurdle!, 0)} a year, so money that comes later is worth less to it.` });
  if (slow) lines.push({ label: `What ${Math.round(s.day)} days cost`, amount: -slow, say: `${late ? 'No money moves here either.' : 'No money moves here.'} It is ${pct(s.spec.hurdle!, 0)} a year on what the fund gets, from the first call to the closing.` });
  const toOwner = roundTo(sum(lines.map((l) => l.amount)), 1);
  return { lines, toOwner, onTheDay: roundTo(b.headline - b.later - b.shares + off + base.cash + adjustment - fee - costs - policy - held, 1) };
}

/** What the owner has at the end: the money, or the company with a story attached to it. */
export function has(s: State): number {
  if (s.over === 'sold') return wireOf(s).toOwner;
  const { base } = s;
  const left = base.worth.ev * (1 - FAILED) - base.debt + base.cash - costsOf(s);
  return roundTo(left - wait(s, left, s.day / 365), 1);
}
