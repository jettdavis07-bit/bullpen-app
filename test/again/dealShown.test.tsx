// @vitest-environment happy-dom
/** @jsxImportSource preact */
/** asked-12: press "Show me" at every sum of a real deal, on the real page, without typing anything. */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { store } from '~/core/app';
import { text as plain } from '~/core/rich';
import { go } from '~/core/router';
import { DealPage } from '~/deals/DealPage';
import { engine } from '~/deals/engine';
import type { Spec } from '~/deals/engine/model';
import { copy, run } from '~/deals/engine/run';
import { keptOf } from '~/deals/shelf';
import { mandateFor } from '~/deals/state';
import type { Move } from '~/deals/types';
import { Dialogs, Toasts } from '~/ui/dialogs';
import { all, button, press, type, words } from '../firms/page';

vi.mock('node:fs', async (real) => { const fs = await real<typeof import('node:fs')>(); return { ...fs, readFileSync: (p: string | URL, how: 'utf8') => fs.readFileSync(typeof p !== 'string' && p.protocol === 'http:' ? `.${p.pathname}` : p, how) }; });

const real = window.matchMedia;
const screen = (narrow: boolean) => { window.matchMedia = ((q: string) => ({ matches: q.includes('reduced-motion') ? true : /max-width/.test(q) ? narrow : false, addEventListener() {}, removeEventListener() {} })) as never; };
beforeEach(async () => { await store.startOver(); window.scrollTo = () => {}; window.scrollBy = () => {}; Element.prototype.scrollIntoView = () => {}; screen(false); });
afterEach(() => { cleanup(); window.matchMedia = real; });

const settle = async (ms = 15) => { for (const x of [ms, 5]) await new Promise((ok) => setTimeout(ok, x)); };
const goButton = () => document.getElementById('deal-go') as HTMLButtonElement | null;
const open = async (slug: string) => { go('deal', slug); render(<><DealPage /><Dialogs /><Toasts /></>); await waitFor(() => expect(document.querySelector('#deal-go, .deal-ask, .deal-decided, .deal-task, .deal-end')).toBeTruthy(), { timeout: 20_000 }); await settle(); };

/** What a sensible person does in the scene that is open now. */
function usualNow(spec: Spec, moves: readonly Move[]): Move | null {
  let i = 0, out: Move | null = null;
  run(spec, (step, s) => { const m = moves[i++]; if (m) return m; const st = copy(s); out = spec.usual?.[step.id]?.(st) ?? step.usual?.(st) ?? null; return null; }, { quiet: false });
  return out;
}

export interface Log { scene: string; trust: number; by: number; say: string }
/** Plays the deal on the page. Every sum is answered with `sum`. Returns what each sum did, and how it ended. */
async function playPage(slug: string, sum: (kind: string) => void | Promise<void>, stopAfter = 99): Promise<{ log: Log[]; end: string; sold?: boolean; page: string }> {
  const spec = mandateFor(slug) as Spec, log: Log[] = [];
  await open(slug);
  for (let guard = 0; guard < 80; guard++) {
    const kept = keptOf(slug), moves = kept?.moves ?? [], deal = engine.play(spec, moves);
    if (document.querySelector('.deal-end')) return { log, end: String(deal.outcome?.say ?? ''), sold: deal.outcome?.sold, page: words(document.querySelector('.deal-end')) };
    if (document.querySelector('.deal-after')) { await waitFor(() => expect(goButton()).toBeTruthy()); const n = keptOf(slug)!.read; press(goButton()); await waitFor(() => expect(keptOf(slug)!.read).toBe(n + 1), { timeout: 20_000 }); await waitFor(() => expect(document.querySelector('[aria-busy=true]')).toBeNull(), { timeout: 20_000 }); await settle(); continue; }
    const sc = deal.scene!;
    if (sc.ask.kind === 'task') {
      const before = deal.trust;
      await sum(sc.ask.task.kind);
      await waitFor(() => expect(keptOf(slug)?.moves.length ?? 0).toBe(moves.length + 1), { timeout: 20_000 });
      const d = engine.play(spec, keptOf(slug)!.moves), ef = d.past.at(-1)!.effects.filter((e) => e.kind === 'trust' && /wrong number|first time|stayed late/i.test(plain(e.say)));
      await settle();
      log.push({ scene: sc.id, trust: d.trust, by: d.trust - before, say: ef.map((e) => `${e.by} ${plain(e.say)}`).join(' | ') + ` || page: ${all('.deal-changes dl > div').map(words).join(' / ')}` });
      if (log.length >= stopAfter) return { log, end: '', page: words(document.querySelector('.deal')) };
      continue;
    }
    const m = usualNow(spec, moves)!;
    if (sc.ask.kind === 'choose') { const ask = sc.ask; for (const p of m.picks ?? []) press(all('.deal-option input')[ask.options.findIndex((o) => o.id === p)]); press(goButton()); }
    else { if (sc.ask.kind === 'set') for (const [i, d] of sc.ask.dials.entries()) type(all('.deal-dials input[type=range]')[i], String(m.values![d.id])); press(goButton()); }
    await waitFor(() => expect(keptOf(slug)?.moves.length ?? 0).toBe(moves.length + 1), { timeout: 20_000 });
    await waitFor(() => expect(document.querySelector('[aria-busy=true]')).toBeNull(), { timeout: 20_000 }); await settle();
  }
  throw new Error('it never ended');
}
const showMe = () => press(button(/^Show me$/));

describe('pressing Show me at every sum, as the finding says', () => {
  for (const slug of ['wells', 'gifts', 'bolts']) it(slug, async () => { const r = await playPage(slug, showMe); expect.soft(r.log.every((l) => !/wrong number/i.test(l.say)), 'nobody typed a number').toBe(true); expect.soft(r.log.every((l) => l.by >= -1), 'costs at most one point').toBe(true); expect.soft(r.sold, 'being shown does not end the sale').toBe(true); }, 120_000);
});
