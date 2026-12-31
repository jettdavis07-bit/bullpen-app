/** Selling the business: what is left for the owners, who gets which part of it, and what each of them and each lender made. */
import { sum } from '~/core/num';
import { irr } from '../tvm';
import { bear, warrantsOf } from './debt';
import { callAt, project } from './run';
import type { Exit, Holder, LboInput, LboResult, Opening, Tranche, YearRow } from './types';

/** Closed form when nothing was paid out on the way, because this runs for every year on every move of a slider. */
function earned(invested: number, dividends: readonly number[], proceeds: number): { moic: number | null; irr: number | null } {
  if (invested <= 0) return { moic: null, irr: null };
  const paid = sum(dividends), back = paid + proceeds, years = dividends.length;
  return { moic: back / invested, irr: back <= 0 ? -1 : paid === 0 ? (back / invested) ** (1 / years) - 1 : irr([-invested, ...dividends.slice(0, -1), dividends[years - 1] + proceeds]) };
}

/** The last of these years as it is when the business is sold then: a recap planned for that same year does not happen, so it does not fill a hole in the cash either. */
const asSold = (input: LboInput, years: readonly YearRow[]): YearRow => { const now = years[years.length - 1]; return now.recap?.filled ? project({ ...input, recap: undefined }).years[now.year - 1] : now; };
/** Repayments that were due on each loan and never made. Whoever pays too little pays the interest first, so what is overdue is repayments as far as there were any. */
const skippedOn = (years: readonly YearRow[], now: YearRow): number => sum(now.loans.map((l, i) => Math.min(l.late, sum(years.map((y) => y.loans[i].required)))));
/** A sale at the end of the last of these years. */
export function sell(input: LboInput, opening: Opening, years: readonly YearRow[], multiple: number): Exit {
  const now = asSold(input, years), year = now.year, { debt = [], management, recap } = input;
  const ev = Math.max(0, multiple * now.ebitda), fees = (input.exit?.fees ?? 0) * ev, loans = now.debt - (now.recap?.borrowed ?? 0), overdue = sum(now.loans.map((l) => l.late)), owed = loans + overdue;
  const early = sum(debt.map((t, i) => now.loans[i].closing * callAt(t, year))) + (recap && year > recap.year ? now.loans[debt.length].closing * callAt(recap.loan, year - recap.year) : 0);
  // Who is paid when: the loans first with what is overdue on them, then what it costs to repay them early, then the other bills of years when the company ran out of cash, and the owners last
  const pot = ev - fees + Math.max(0, now.cash), bills = Math.max(0, -now.cash - overdue), repaid = Math.min(owed, pot), premium = Math.min(early, pot - repaid), settled = Math.min(bills, pot - repaid - premium);
  const clear = (x: number): number => (x > 1e-9 ? x : 0), equity = clear(pot - repaid - premium - settled), lost = clear(owed - repaid), unpaid = clear(bills - settled);

  const dividends = years.map((y) => (y.year < year && y.recap ? y.recap.dividend : 0)), paid = sum(dividends), part = opening.sponsorShare;
  const warrants = sum(debt.map((t) => warrantsOf(t, input.ebitda))) * equity;
  const options = (management?.options?.share ?? 0) * Math.max(0, equity - warrants - Math.max(0, (management?.options?.strike ?? 1) * opening.equity - paid));
  const rest = equity - warrants - options, rollover = rest * (1 - part);
  let ratchet = 0;
  if (management?.ratchet && opening.sponsor > 0) {
    const steps = [...management.ratchet].sort((a, b) => a.above - b.above), all = part * (rest + paid);
    steps.forEach((s, i) => { ratchet += s.share * Math.max(0, Math.min(all, (steps[i + 1]?.above ?? Infinity) * opening.sponsor) - s.above * opening.sponsor); });
    ratchet = Math.min(ratchet, part * rest);
  }
  const holder = (id: Holder['id'], name: string, invested: number, of: number, proceeds: number): Holder => ({ id, name, invested, dividends: of * paid, proceeds, ...earned(invested, dividends.map((d) => d * of), proceeds) });
  const sponsor = holder('sponsor', 'Sponsor', opening.sponsor, part, part * rest - ratchet), holders = [sponsor];
  if (opening.rollover > 0 || management) holders.push(holder('management', 'Management', opening.rollover, 1 - part, rollover + options + ratchet));
  if (debt.some((t) => warrantsOf(t, input.ebitda) > 0)) holders.push(holder('warrants', 'Warrant holders', 0, 0, warrants));
  return { year, multiple, ebitda: now.ebitda, ev, fees, debt: loans, overdue, skipped: skippedOn(years, now), premium, missed: clear(early - premium), cash: now.cash, equity, lost, unpaid, holders, management: { rollover, options, ratchet }, moic: sponsor.moic, irr: sponsor.irr };
}

export interface LenderReturn {
  id: string;
  name: string;
  /** Handed over, after any discount. The fee goes to the banks that arranged the loan, so it is left out. */
  lent: number;
  /** Everything that comes back: interest, the fee on what a revolver did not lend, repayments, premiums and warrants. What the company had no cash for counts when it is paid, if it ever is. */
  back: number;
  /** The part of the loan, and of interest and repayments that were late, that was owed at exit and never paid. A premium it misses is not in it. */
  lost: number;
  moic: number | null;
  irr: number | null;
}
/** What each lender earns if the business is sold at the end of a year. When there is too little to go round, whoever is last in line loses first. */
export function lenders({ input, loans, years, exits, exit: asked }: LboResult, year = asked.year): LenderReturn[] {
  const { debt = [], recap } = input, exit = exits[year - 1], seen = [...years.slice(0, year - 1), asSold(input, years.slice(0, year))], all: Tranche[] = [...debt, ...(recap && recap.year < year ? [recap.loan] : [])];
  const shares = sum(debt.map((t) => warrantsOf(t, input.ebitda))), pool = exit.holders.find((h) => h.id === 'warrants')?.proceeds ?? 0;
  const last = seen[year - 1].loans, owed = all.map((_, i) => last[i].closing + last[i].late), early = all.map((t, i) => last[i].closing * callAt(t, year - (i < debt.length ? 0 : recap!.year)));
  const lost = bear(exit.lost, owed, all), missed = bear(sum(early) - exit.premium, early, all);
  return all.map((t, i) => {
    const recapped = i >= debt.length, handed = 1 - (t.discount ?? 0), flows: number[] = new Array(year + 1).fill(0);
    let lent = 0, back = 0;
    const out = (at: number, amount: number): void => { flows[at] -= amount; lent += amount; }, home = (at: number, amount: number): void => { flows[at] += amount; back += amount; };
    out(0, loans[i].face * handed);
    seen.forEach(({ loans: { [i]: r } }, k) => {
      // A revolver and a recap lend at the end of a year. An add-on is bought when the year starts, so its loan goes out at the end of the one before, at face value
      if (recapped) out(k + 1, r.added * handed); else out(t.kind === 'revolver' ? k + 1 : k, r.added);
      home(k + 1, r.interest + r.unused + r.required + r.swept + r.premium - (r.late - (k ? seen[k - 1].loans[i].late : 0)));
    });
    home(year, owed[i] - lost[i] + early[i] - missed[i] + (shares > 0 ? (pool * warrantsOf(t, input.ebitda)) / shares : 0));
    return { id: t.id, name: t.name, lent, back, lost: lost[i], moic: lent > 0 ? back / lent : null, irr: lent > 0 ? (back > 0 ? irr(flows) : -1) : null };
  });
}
