/** What the buyout lessons share: one plain loan, and how a multiple of money is said in a sentence. */
import { say } from '~/core/fmt';
import type { Tranche } from '~/finance/lbo';

export * from '~/learn/kit';

/** A loan that takes every spare dollar the company has, with no fee and nothing else to explain. */
export const oneLoan = (amount: number, rate: number): Tranche => ({ id: 'loan', name: 'Loan', kind: 'termB', amount, rate, sweep: true });

/** "2.05 times", for a sentence. */
export const times = (multiple: number, decimals = 2): string => `${say(multiple, 'num', decimals)} times`;

/** A company on the day it is bought and on the day it is sold, in that order. */
export interface Sides { ebitda: readonly [number, number]; multiple: readonly [number, number]; debt: readonly [number, number] }
/**
 * The owners' gain in its three pieces. Growth is taken at the multiple they paid and the change in the multiple on the EBITDA they sold, so nothing is counted twice.
 * `valueBridge` in the engine does the same for a whole buyout; the test holds the two against each other.
 */
export function parts({ ebitda: [e0, e1], multiple: [m0, m1], debt: [d0, d1] }: Sides) {
  const put = e0 * m0 - d0, back = e1 * m1 - d1;
  return { put, back, gain: back - put, moic: back / put, growth: (e1 - e0) * m0, multiple: (m1 - m0) * e1, debt: d0 - d1 };
}
