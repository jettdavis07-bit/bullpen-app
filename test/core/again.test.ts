// @vitest-environment happy-dom
/** A page that opened without a connection joins the account once it can. On its own, because what Claude lends the page is asked for once and kept. */
import { expect, it, vi } from 'vitest';
import { openStore } from '~/core/app';
import { Store } from '~/core/store';

const G = globalThis as { claude?: unknown };

it('asks again who somebody is when the first try failed, and joins the account then', async () => {
  let asked = 0, here = false;
  const db = { collection: () => ({ onSnapshot: () => () => {} }), doc: () => ({}) };
  G.claude = { use: async (name: string) => (name === 'db' ? db : name === 'user' ? { id: async () => { asked++; if (!here) throw new Error('offline'); return 'u1'; } } : null) };
  const join = vi.spyOn(Store.prototype, 'join').mockResolvedValue(undefined);
  await openStore();
  await vi.waitFor(() => expect(join).toHaveBeenCalledWith(db, null));
  window.dispatchEvent(new Event('online')); await vi.waitFor(() => expect(asked).toBe(2)); await new Promise((ok) => setTimeout(ok, 5));
  expect(join).toHaveBeenCalledTimes(1);
  here = true;
  window.dispatchEvent(new Event('online')); await vi.waitFor(() => expect(join).toHaveBeenLastCalledWith(db, 'u1'));
  window.dispatchEvent(new Event('online')); await new Promise((ok) => setTimeout(ok, 10));
  expect(asked, 'nobody is asked once it is known').toBe(3);
});
