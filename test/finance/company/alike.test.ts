/** Two businesses of the same kind have something in common, and the sentence about it exists. */
import { describe, expect, it } from 'vitest';
import { placeOf, SHARED, sharedBy } from '~/finance/company/alike';
import { TRADES } from '~/finance/company/trades';

const places = Object.values(TRADES).flatMap((t) => t.businesses.map((b) => placeOf(t.id, b)));

describe('what two businesses share', () => {
  it('is said for every kind that holds more than one, and for nothing that is not there', () => {
    const more = [...new Set(places)].filter((p) => places.filter((x) => x === p).length > 1);
    expect(more.filter((p) => !SHARED[p])).toEqual([]);
    expect(Object.keys(SHARED).filter((p) => !more.includes(p))).toEqual([]);
  });
  it('is nothing for two that only share an industry', () => {
    const of = (trade: keyof typeof TRADES, id: string) => TRADES[trade].businesses.find((b) => b.id === id)!;
    expect(sharedBy('media', of('media', 'sound-stages'), of('media', 'workbooks'))).toBeNull();
    expect(sharedBy('consumer', of('consumer', 'candles'), of('consumer', 'strollers'))).toBeNull();
    expect(sharedBy('media', of('media', 'sound-stages'), of('media', 'movie-theaters'))).toMatch(/^Both own buildings/);
    expect(sharedBy('distribution', of('distribution', 'bolts'), of('distribution', 'bearings'))).toMatch(/^Both keep parts in stock/);
    expect(sharedBy('distribution', of('distribution', 'bolts'), of('distribution', 'fuel'))).toBeNull();
  });
});
