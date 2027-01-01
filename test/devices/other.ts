/** The app on this device and a second one, both joined to the same account. */
import { kit as makeKit, memoryDisk, Store } from '~/core/store';
import { store } from '~/core/app';
import { Account, type Device } from '../helpers/account';

export const pause = (ms = 0): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
const quick = { disk: 0, server: 0, again: 10, limit: 200, late: 200 };

export interface Other { account: Account; here: Device; there: Device; store: Store; kit: ReturnType<typeof makeKit> }
/** Everybody has everything when this comes back. */
export async function twoDevices(): Promise<Other> {
  const account = new Account(), here = account.device(), there = account.device(), other = new Store(memoryDisk(), quick);
  await store.join(here, 'u1');
  await other.open(); await other.join(there, 'u1');
  await pause(5); await store.flush(); await pause(5);
  return { account, here, there, store: other, kit: makeKit(other) };
}
/** What was done here reaches the other one. */
export async function sent(): Promise<void> { await store.flush(); await pause(10); }
/** What was done there reaches this one, and the page has drawn it. */
export async function arrives(o: Other): Promise<void> { await o.store.flush(); await pause(40); }
/** This page is out of sight, or back. */
export function sight(state: 'visible' | 'hidden'): void { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state }); document.dispatchEvent(new Event('visibilitychange')); }
