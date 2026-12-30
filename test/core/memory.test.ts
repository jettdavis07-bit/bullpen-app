import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { interval, recall, review, type Card, type Grade } from '~/core/memory';
import { Rng } from '~/core/rng';

const DAY = 86_400_000;

describe('the memory schedule', () => {
  it('means what it says: at one stability, recall is 90%', () => { for (const s of [0.5, 3, 40]) { expect(recall(s, s)).toBeCloseTo(0.9, 10); expect(interval(s, 0.9)).toBeCloseTo(s, 8); } });
  it('spaces good answers further and further apart', () => {
    let c: Card = review(undefined, 3, 0), gaps: number[] = [];
    for (let i = 0; i < 6; i++) { const g = interval(c.s); gaps.push(g); c = review(c, 3, c.at + g * DAY); }
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThan(gaps[i - 1] * 1.3);
  });
  it('brings a forgotten one back soon', () => {
    let c = review(undefined, 3, 0);
    for (let i = 0; i < 4; i++) c = review(c, 3, c.at + interval(c.s) * DAY);
    const f = review(c, 1, c.at + interval(c.s) * DAY);
    expect(f.s).toBeLessThan(c.s / 3);
    expect(f.lapses).toBe(1);
  });
  // The reference implementation is not a dependency. When a copy is around, check every number against it.
  const ref = '/tmp/fsrs/package/dist/index.mjs';
  it.skipIf(!existsSync(ref))('matches ts-fsrs step for step', async () => {
    const { fsrs, createEmptyCard } = await import(/* @vite-ignore */ pathToFileURL(ref).href);
    const f = fsrs({ enable_fuzz: false, enable_short_term: false, maximum_interval: 36500 }), r = new Rng(3);
    for (let k = 0; k < 40; k++) {
      let mine: Card | undefined, theirs = createEmptyCard(new Date(0)), t = 0;
      for (let i = 0; i < 10; i++) {
        const g = r.int(1, 4) as Grade;
        theirs = f.next(theirs, new Date(t), g).card;
        mine = review(mine, g, t);
        expect(mine.s / theirs.stability).toBeCloseTo(1, 3);
        expect(mine.d).toBeCloseTo(theirs.difficulty, 3);
        t += r.int(1, 30) * DAY;
      }
    }
  });
});
