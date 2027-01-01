// @vitest-environment happy-dom
/** A laptop that is cut off for a while, and a phone that goes on without it. Only what somebody did may win over what somebody did. */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { me, setCatalog, store } from '~/core/app';
import { go, router } from '~/core/router';
import { Interviews } from '~/interview/Interviews';
import { Room } from '~/interview/RoomScreen';
import { live, newTape, planFor } from '~/interview/tape';
import type { Tape } from '~/interview/types';
import { DealPage } from '~/deals/DealPage';
import { keep as keepDeal, keptOf, type Kept as Deal } from '~/deals/shelf';
import type { Move } from '~/deals/types';
import { toast, Toasts } from '~/ui/dialogs';
import { SOLD, engine } from '../deals/standin';
import { bank } from '../interview/bank';
import { CATALOG } from '../progress/made';
import { arrives, pause, sent, sight, twoDevices, type Other } from './other';

vi.mock('~/deals/open', async () => await import('../deals/standin'));
vi.mock('~/interview/start', async (real) => ({ ...(await real<object>()), loadBank: async () => bank }));

let o: Other;
const all = (q: string) => [...document.querySelectorAll<HTMLElement>(q)], said = () => document.querySelector('.toast span')?.textContent ?? '';
const cut = () => { o.here.online = false; }, back = async () => { o.here.online = true; o.here.wake(); await pause(30); await sent(); await arrives(o); await sent(); };
beforeEach(async () => {
  await store.startOver(); setCatalog(CATALOG); me.set({ name: 'Sam', since: 1 });
  window.scrollTo = () => {}; window.scrollBy = () => {}; Element.prototype.scrollIntoView = () => {};
  o = await twoDevices();
});
afterEach(async () => { cleanup(); sight('visible'); toast('', undefined, 0); await pause(5); });

describe('an interview on a laptop without a connection', () => {
  const phone = () => o.kit.record<{ tape: Tape | null; draft: string }>('interview', { tape: null, draft: '' });
  const answers = (t: Tape, n: number): Tape => ({ ...t, clock: 60 * n, turns: Array.from({ length: n + 1 }, (_, i) => ({ item: { ...t.turns[0].item, ask: `Question ${i + 1}?` }, score: null, seconds: 60, lines: [{ by: 'them' as const, as: 'ask' as const, text: `Question ${i + 1}?` }, ...(i < n ? [{ by: 'you' as const, as: 'answer' as const, text: 'An answer given on the phone.', ms: 20_000 }] : [])] })) });
  const counts = () => [live.get().tape?.turns.length, phone().get().tape?.turns.length];
  const sit = async (): Promise<Tape> => {
    live.set({ tape: newTape(planFor({ who: 'theo', kind: 'first', minutes: 10, seed: 3 }), 'talk', false), draft: '' }); go('interview', undefined, { replace: true }); render(<><Room /><Toasts /></>);
    await waitFor(() => expect(all('textarea')).toHaveLength(1)); await pause(20); await sent();
    return live.get().tape!;
  };
  /** Until the clock has gone on: without that there is nothing to save. */
  const runs = () => pause(1300);

  it('that goes out of sight does not take back what was answered on the phone', async () => {
    const t = await sit(); cut(); await runs();
    phone().set({ tape: answers(t, 2) }); await o.store.flush(); sight('hidden'); await pause(20);
    expect(live.get().tape!.clock).toBeGreaterThan(0); // it did save
    await back(); expect(counts()).toEqual([3, 3]); expect(said()).toMatch(/another device/);
  });
  it('that is left does not either', async () => {
    const t = await sit(); cut(); await runs();
    phone().set({ tape: answers(t, 2) }); await o.store.flush(); cleanup(); await pause(20);
    expect(live.get().tape!.clock).toBeGreaterThan(0);
    await back(); expect(counts()).toEqual([3, 3]);
  });
  it('keeps the time that has run when nothing happened elsewhere', async () => {
    await sit(); cut(); await runs(); cleanup(); await back();
    expect(live.get().tape!.clock).toBeGreaterThan(0); expect(phone().get().tape!.clock).toBe(live.get().tape!.clock);
  });
  it('keeps an answer that was given there, and sends it', async () => {
    await sit(); cut();
    fireEvent.input(all('textarea')[0], { target: { value: 'I grew up on the coast and kept the books for a shop.' } }); await pause(10);
    fireEvent.click(all('button').find((b) => /^That is my answer/.test(b.textContent ?? ''))!);
    await waitFor(() => expect(JSON.stringify(live.get().tape)).toMatch(/kept the books/)); await runs(); sight('hidden'); await pause(20);
    await back(); expect(JSON.stringify(phone().get().tape)).toMatch(/kept the books/); expect(said()).toBe('');
  });
  it('says so when its own answer gives way to a later one from the phone', async () => {
    const t = await sit(); cut();
    fireEvent.input(all('textarea')[0], { target: { value: 'I grew up on the coast and kept the books for a shop.' } }); await pause(10);
    fireEvent.click(all('button').find((b) => /^That is my answer/.test(b.textContent ?? ''))!);
    await waitFor(() => expect(JSON.stringify(live.get().tape)).toMatch(/kept the books/)); await pause(30);
    phone().set({ tape: answers(t, 2) }); await o.store.flush(); await back();
    expect(counts()).toEqual([3, 3]); expect(said()).toMatch(/another device/); expect(router.get().screen).toBe('interviews');
    cleanup();
    const page = render(<><Interviews /><Toasts /></>);
    const copy = page.getByText(/I grew up on the coast/);
    const details = copy.closest('details')!;
    expect(details).toBeTruthy();
    details.open = true;
    expect(o.store.cells('interview-recovery')).toEqual(store.cells('interview-recovery'));
    expect(Object.keys(store.cells('interview-recovery'))).toHaveLength(1);
    fireEvent.click(page.getByRole('button', { name: 'Remove this copy' }));
    await waitFor(() => expect(page.queryByText(/I grew up on the coast/)).toBeNull());
    fireEvent.click(page.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(page.getByText(/I grew up on the coast/)).toBeTruthy());
  });
  it('keeps the other answers even when the laptop wins after its tab closed', async () => {
    const t = await sit(); cut(); cleanup();
    phone().set({ tape: answers(t, 2) }); await o.store.flush(); await pause(15);
    const local = answers(t, 1);
    local.turns[0].lines[1].text = 'The laptop answer.';
    live.set({ tape: local }); await sent(); await back();
    expect(JSON.stringify(phone().get().tape)).toContain('The laptop answer.');
    expect(JSON.stringify(store.cells('interview-recovery'))).toContain('An answer given on the phone.');
    expect(Object.keys(store.cells('interview-recovery'))).toHaveLength(2);
    const copy = await store.copy();
    await store.startOver(); await arrives(o);
    expect(JSON.stringify(store.cells('interview-recovery'))).not.toContain('An answer given on the phone.');
    const restored = await store.restore(copy.file, 'back');
    expect(Object.keys(store.cells('interview-recovery'))).toHaveLength(2);
    expect(JSON.stringify(store.cells('interview-recovery'))).toContain('An answer given on the phone.');
    await restored.undo();
    expect(JSON.stringify(store.cells('interview-recovery'))).not.toContain('An answer given on the phone.');
  });
  it('does not make copies for the same answer, a longer interview or an idle timer', async () => {
    const t = await sit(); cut(); cleanup();
    live.set({ tape: answers(t, 1) }); await sent();
    phone().set({ tape: answers(t, 2) }); await o.store.flush(); await back();
    expect(store.cells('interview-recovery')).toEqual({});
  });
});

describe('a deal on a laptop without a connection', () => {
  const concrete = engine.mandates[0], at = (moves: readonly Move[], when: number): Deal => ({ moves: [...moves], read: moves.length, seed: concrete.seed, at: when, ms: 0, stage: 'call', day: 1 });
  it('that is only left open does not take back a move from the phone', async () => {
    keepDeal('concrete', at(SOLD.slice(0, 2), 1)); await sent(); go('deal', 'concrete'); render(<><DealPage /><Toasts /></>); await waitFor(() => expect(document.querySelector('h1')).toBeTruthy());
    cut(); o.kit.shelf<Deal>('deals').put('concrete', at(SOLD.slice(0, 5), 2)); await o.store.flush();
    sight('hidden'); await pause(20); await back();
    expect(keptOf('concrete')!.moves).toEqual(SOLD.slice(0, 5)); expect(o.kit.shelf<Deal>('deals').one('concrete')!.moves).toEqual(SOLD.slice(0, 5)); expect(said()).toMatch(/another device/);
  });
});
