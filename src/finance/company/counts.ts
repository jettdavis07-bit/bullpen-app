/** What a company counts besides money: clinics, restaurants, patients on an average day. The numbers follow its sales, a little behind them, because each one also sells more every year. When sales fall, half of it is each one selling less. */
import { clamp, range, roundStep } from '~/core/num';
import type { Year } from '../types';
import type { Plan } from './shape';

/** How much more each clinic or restaurant sells every year, mostly from prices. */
const DEARER = 0.025;

/** Nobody says "1,337 patients on an average day", and nobody has half a clinic. */
const tidy = (x: number): number => Math.max(1, Math.round(x < 200 ? x : roundStep(x, x < 2000 ? 10 : 10 ** (Math.floor(Math.log10(x)) - 1))));
/** Sales, in $m, above which one of a thing is a place that can open or close, and not a patient or a test. */
export const PLACE = 0.2;

/** One list for each thing it counts, with a number for the opening year and then one for every year of the history. */
export function countsFor(p: Plan, opening: Year, history: readonly Year[]): number[][] {
  const years = [opening, ...history], end = years.length - 1;
  return (p.business.counts ?? []).map((_, i) => {
    const out: number[] = Array(years.length).fill(0);
    out[end] = tidy(p.sales / p.each[i]);
    for (const t of range(end).reverse()) {
      const real = years[t + 1].is.revenue / years[t].is.revenue / (1 + DEARER) - 1, grew = clamp(real < 0 ? real / 2 : real, -0.12, 0.35), turn = p.turns.find((x) => x.at === t), was = tidy(out[t + 1] / (1 + grew));
      // A year in which it opened or closed some has to show it.
      out[t] = p.each[i] < PLACE ? was : turn?.kind.say.some((x) => x.includes('{opened}')) ? Math.max(1, Math.min(was, out[t + 1] - 1)) : turn?.kind.id === 'closed-site' ? Math.max(was, out[t + 1] + 1) : was;
    }
    return out;
  });
}
