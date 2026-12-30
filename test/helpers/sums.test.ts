import { describe, expect, it } from 'vitest';
import { read, untrue } from './sums';

describe('working out a printed sum again', () => {
  it('reads amounts in any unit', () => { expect([read('$1,250m'), read('-$3.5bn'), read('12.5%'), read('25bps'), read('8x')]).toEqual([1.25e9, -3.5e9, 0.125, 0.0025, 8]); });
  it('lets a true sum pass', () => {
    for (const s of ['$900m + $2,170m = $3,070m', '$400m / $30 = 13.3m', '(1 - 0.25) * 8% = 6%', '6 / 36 = 0.167', '$575m / $83m = 6.9x, $565m / $60m = 9.4x', 'sqrt(9) * $100m = $300m', 'EBITDA - D&A = EBIT', '$1.2bn - $200m = $1bn', '$100m * 1.1^2 = $121m']) expect(untrue(s), s).toBeNull();
  });
  it('is strict to the last digit where a reader adds up by eye', () => { expect(untrue('$900m + $2,170m = $3,069m')).not.toBeNull(); expect(untrue('$9.3m + $8.6m + $7.9m + $7.4m = $33.1m')).not.toBeNull(); });
  it('catches a wrong product, a wrong quotient and the second sum of two', () => { for (const s of ['$900m * 12% = $110m', '6 / 36 = 0.177', '$575m / $83m = 6.9x, $565m / $60m = 9.9x']) expect(untrue(s), s).not.toBeNull(); });
});
