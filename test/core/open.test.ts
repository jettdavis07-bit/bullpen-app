// @vitest-environment happy-dom
/** What opening and leaving the page does to the saving. On its own, because it swaps the disk that everything else uses. */
import { afterEach, expect, it, vi } from 'vitest';
import { openStore, store } from '~/core/app';
import { Store } from '~/core/store';

const G = globalThis as { claude?: unknown };
afterEach(() => { delete G.claude; vi.restoreAllMocks(); });

it('expects no account on a page of its own, wakes up when the page comes back, and writes at once when it goes', async () => {
  const expects = vi.spyOn(Store.prototype, 'expect'), wake = vi.spyOn(Store.prototype, 'wake').mockImplementation(() => {}), flush = vi.spyOn(Store.prototype, 'flush').mockResolvedValue(undefined);
  await openStore();
  expect(expects).not.toHaveBeenCalled(); expect(store.isLooking).toBe(false);
  const see = (state: string) => { Object.defineProperty(document, 'visibilityState', { configurable: true, value: state }); document.dispatchEvent(new Event('visibilitychange')); };
  wake.mockClear(); flush.mockClear();
  see('hidden'); expect(flush).toHaveBeenCalledTimes(1); expect(wake).not.toHaveBeenCalled();
  see('visible'); expect(wake).toHaveBeenCalledTimes(1);
  window.dispatchEvent(new Event('online')); expect(wake).toHaveBeenCalledTimes(2);
  window.dispatchEvent(new Event('pagehide')); expect(flush).toHaveBeenLastCalledWith(true);
});

it('expects one inside Claude, so that nobody is taken for a stranger too early', async () => {
  const expects = vi.spyOn(Store.prototype, 'expect');
  G.claude = { use: async () => { throw new Error('not here'); } };
  await openStore();
  expect(expects).toHaveBeenCalledTimes(1);
  await vi.waitFor(() => expect(store.isLooking).toBe(false));
});
