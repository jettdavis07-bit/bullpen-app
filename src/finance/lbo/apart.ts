/** Writing amounts inside a sentence: two that are compared never look the same when they are not, and nothing is never "$0m". */
import { say, type Unit } from '~/core/fmt';
import { range, roundTo, same } from '~/core/num';
import { $, pct } from '../events/words';

/**
 * How to write both of them: short as usual, with more decimals when the difference a reader sees would be wrong. "10x" and "10.1x" are no way to write 10.03x and
 * 10.05x. `off` is how far that difference may be out, as a part of the real one, if three decimals can do it. Whatever it takes, the two never look the same.
 */
export function apart(a: number, b: number, short: (x: number) => string, unit: Unit, off = 1): (x: number) => string {
  const read = (s: string): number => Number(s.replace(/[^\d.-]/g, '')) / (unit === 'pct' ? 100 : 1), real = a - b, ways = [short, ...range(7, 2).map((digits) => (x: number): string => say(x, unit, digits))];
  const within = (part: number) => (write: (x: number) => string): boolean => Math.abs(read(write(a)) - read(write(b)) - real) < part * Math.abs(real);
  return same(a, b, 1e-12) ? short : (ways.slice(0, 3).find(within(off)) ?? ways.slice(2).find(within(1)) ?? short);
}
/** An amount, where "$0m" would read badly. */
export const some = (x: number): string => (Math.abs(x) < 0.0005 ? 'nothing' : $(x));
/** An offer next to the market price: "a premium of 25%", "4% below the market price". With a difference too small for a percentage it says on which side it is. */
export const toMarket = (premium: number): string => { const p = roundTo(premium, 3); return p === 0 ? (Math.abs(premium) < 1e-6 ? 'the market price' : `just ${premium > 0 ? 'above' : 'under'} the market price`) : p > 0 ? `a premium of ${pct(p)}` : `${pct(-p)} below the market price`; };
