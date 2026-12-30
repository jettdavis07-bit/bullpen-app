/** Interview questions whose sums use an engine in a way the other tests do not. Each number is one the question prints. */
import { describe, expect, it } from 'vitest';
import { dailySales, netback } from '~/finance/energy/metrics';
import { cashToOwners } from '~/finance/energy/midstream';
import { fading, pvTen } from '~/finance/energy/reserves';
import { hand } from './hand';

describe('the numbers the questions print', () => {
  it('energy.basics-04: two companies with 100,000 boe a day', () => {
    const at = (oil: number) => dailySales({ oil: oil * 100_000, gas: (1 - oil) * 100_000 * 6 }, { oil: 70, gas: 3 }).total;
    hand('a boe that is mostly oil', at(0.8) / 100_000, 59.6, 1e-9); // 56 + 0.2 * 18
    hand('a boe that is mostly gas', at(0.2) / 100_000, 28.4, 1e-9); // 14 + 0.8 * 18
    hand('a boe of gas alone', at(0) / 100_000, 18, 1e-9); // 6 * $3
  });
  it('energy.decline-05: a $9m well that brings in 6, 3, 2, 1, 1 and 1', () => {
    const worth = pvTen([6, 3, 2, 1, 1, 1]).value;
    hand('worth', worth, 11.3049, 0.0001); // 5.4545 + 2.4793 + 1.5026 + 0.6830 + 0.6209 + 0.5645 = 11.3048, and 11.3049 with more decimals
    hand('after paying for the well', worth - 9, 2.3049, 0.0001);
    // Every barrel leaves $70 * 0.75 * 0.95 - $9 = $40.875. It has to leave only 9 / 11.3049 of that, which is $32.54, and that takes ($32.54 + $9) / 0.7125 = $58.30.
    hand('what a barrel leaves', netback({ benchmark: 70, royalty: 0.25, tax: 0.05, running: 9 }).netback, 40.875, 1e-9);
    hand('at the breakeven', netback({ benchmark: 58.3034, royalty: 0.25, tax: 0.05, running: 9 }).netback, 32.5411, 0.0002);
  });
  it('energy.nav-02 and energy.nav-04: cash of $100m that fades 15% a year, at four rates', () => {
    const at = (rate: number) => fading({ first: 100, decline: 0.15, rate }).value;
    hand('8%', at(0.08), 434.7826, 0.0001); // 100 / 0.23
    hand('10%', at(0.1), 400, 1e-9); // 100 / 0.25
    hand('15%', at(0.15), 333.3333, 0.0001);
    hand('20%', at(0.2), 285.7143, 0.0001);
  });
  it('energy.finance-05: the same debt on a pipeline and on a producer', () => {
    const left = (turns: number, upkeep: number) => cashToOwners({ ebitda: 100, interest: turns * 100 * 0.09, upkeep, paidOut: 1 }).distributable;
    hand('pipeline at 5x', left(5, 15), 40, 1e-9); // 100 - 45 - 15
    hand('producer at 5x', left(5, 60), -5, 1e-9); // 100 - 45 - 60
    hand('producer at 1.5x', left(1.5, 60), 26.5, 1e-9); // 100 - 13.5 - 60
    expect(left(5, 60)).toBeLessThan(0);
  });
});
