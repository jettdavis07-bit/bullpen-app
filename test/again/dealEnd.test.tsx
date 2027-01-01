// @vitest-environment happy-dom
/** @jsxImportSource preact */
/** asked-2 again: the rows of "What each judgment was worth", on the real end page and by a search through the deals as they are. The tests that fail are the ones where the fix does not hold. */
import { cleanup, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { store } from '~/core/app';
import { Rng } from '~/core/rng';
import { go } from '~/core/router';
import { DealPage } from '~/deals/DealPage';
import { engine } from '~/deals/engine';
import { playOut } from '~/deals/engine/judge';
import { oil } from '~/deals/engine/mandates/wells';
import type { Spec } from '~/deals/engine/model';
import { run, sceneOf } from '~/deals/engine/run';
import { keep } from '~/deals/shelf';
import type { Move } from '~/deals/types';
import { anyMove } from '../deals/engine/play';
import { end, fate, lies, moved, wrap } from './plays';

const words = (el: Element | null | undefined): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const real = window.matchMedia;
beforeEach(async () => {
  await store.startOver();
  window.scrollTo = () => {};
  window.scrollBy = () => {};
  Element.prototype.scrollIntoView = () => {};
  window.matchMedia = ((q: string) => ({ matches: q.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} })) as never;
});
afterEach(() => {
  cleanup();
  window.matchMedia = real;

});
const spec = (id: string): Spec => engine.mandates.find((m) => m.id === id) as Spec;

/** Opens the deal at its end and reads one row of the last page. */
async function row(id: string, fixed: Record<string, string>, title: string): Promise<string> {
  const { moves } = playOut(spec(id), moved(fixed));
  keep(id, { moves, read: moves.length, seed: spec(id).seed, at: 1, ms: 0, stage: 'close', day: 1 });
  go('deal', id);
  render(<DealPage />);
  await waitFor(() => expect(document.querySelector('.deal-judgment')).toBeTruthy(), { timeout: 15000 });
  const found = [...document.querySelectorAll('.deal-judgment')].find((r) => words(r.querySelector('h3')) === title);
  const say = words(found?.querySelector('.deal-judgment-words'));
  return say;
}

describe('the play that was reported: five weeks, Blue Norther, and no', () => {
  const play = { 'buyers.pace': 'full', 'final.pick': 'b1', 'close.retrade': 'hold' };
  it('The one to take: it left after a no', async () => {
    const say = await row('wells', play, 'The one to take');
    expect(say).toContain('Blue Norther Energy Capital left when Gail said no to its price');
    expect(say).not.toMatch(/could not finish/);
  });
  it('How fast: the price of oil is the one on the day when the final offers were written', async () => {
    const say = await row('wells', play, 'How fast');
    const day = engine.play(spec('wells'), playOut(spec('wells'), moved(play)).moves).past.find((p) => p.scene.id === 'final.compare')!.scene.day;
    expect(say).not.toMatch(/The hurry cost/);
    expect(say).toContain(`instead of $${Math.round(oil(day))}`);
  });
});

describe('the wrong buyer', () => {
  it('wells, a sensible person who takes Stallings: what would have become of Turning Bit', async () => {
    const say = await row('wells', { 'final.pick': 'b3' }, 'The one to take');
    // What really happens with Turning Bit, and the same answers after that.
    const { s } = playOut(spec('wells'), moved({ 'final.pick': 'b2', 'close.retrade': 'hold' }));
    expect([fate(s, 'b2'), fate(s, 'b1'), s.over]).toEqual(['could not finish', 'left after a no', 'unsold']);
    expect(say).not.toMatch(/Turning Bit Partners would have left when Gail said no/);
    expect(say).not.toMatch(/it would have ended with Blue Norther Energy Capital/);
  });
  it.each(['bolts', 'boat', 'studio', 'name', 'wells', 'candles', 'rival', 'gifts'])('%s: no row names a buyer for what it did not do, in 300 plays', (id) => {
    const found = new Map<string, string>();
    const m = spec(id);
    let plays = 0;
    let bad = 0;
    wrap(m);
    for (let i = 0; i < 300; i++) {
      const rng = new Rng(i * 31 + 7);
      const wild = rng.float(0.1, 0.9);
      const careless = rng.pick([0, 0, 0.3, 0.8]);
      const fixed = new Map<string, Move>();
      run(m, (step, s) => {
        const usual = m.usual?.[step.id]?.(s) ?? step.usual?.(s) ?? { scene: step.id, score: 1 };
        const move = !step.usual ? { scene: step.id, score: rng.chance(careless) ? 0 : 1 } : rng.chance(wild) ? anyMove(sceneOf(step, s), rng) : usual;
        fixed.set(step.id, move);
        return move;
      });
      const x = end(m, fixed);
      const wrong = x.seen.flatMap((e) => lies(m, e).map((l) => [`${e.scene}: ${l}`, e.say] as const));
      plays++;
      if (wrong.length) bad++;
      for (const [k, v] of wrong) if (!found.has(k)) found.set(k, v);
    }
    expect([...found.keys()]).toEqual([]);
  }, 60_000);
});
