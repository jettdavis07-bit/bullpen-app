/** @jsxImportSource preact */
/** One whole page of the app on a device of its own, opened the way main.tsx opens it, with a pretend claude.ai around it. Time only goes on when a test says so. */
import { vi } from 'vitest';
import { memoryDisk, type Cells, type Disk } from '~/core/store';
import { Account, type Device } from '../helpers/account';

export const box: { disk: Disk } = { disk: memoryDisk() };
export const SECOND = 1000, MINUTE = 60_000, HOUR = 3_600_000;
export const clock = (at = Date.parse('2027-01-12T15:00:00Z')) => vi.useFakeTimers({ now: at, toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
export const goes = (ms: number) => vi.advanceTimersByTimeAsync(ms);
export const inAccount = (a: Account, name: string, who = 'u1'): Cells => (a.docs.get(`data/users/${who}/${name}`) as { c: Cells } | undefined)?.c ?? {};
export const answersIn = (a: Account): number => [...a.docs].filter(([p]) => p.startsWith('data/users/u1/log-')).reduce((n, [, b]) => n + Object.values((b as { c: Cells }).c).filter((c) => c[1] !== null).length, 0);

export interface Around { db: () => Promise<unknown>; id: () => Promise<string | null> }
/** Opens the page. `around` is what claude.use('db') and user.id() do. */
export async function page(dev: Device, disk: Disk = memoryDisk(), around: Partial<Around> = {}) {
  vi.resetModules();
  box.disk = disk;
  (globalThis as { claude?: unknown }).claude = { use: (name: string) => (name === 'db' ? (around.db ?? (async () => dev))() : Promise.resolve(name === 'user' ? { id: around.id ?? (async () => 'u1') } : null)) };
  const app = await import('~/core/app'), { Shell } = await import('~/ui/Shell'), { render, cleanup } = await import('@testing-library/preact'), { addFirm, setFirm, firm, firms } = await import('~/firms/data');
  await app.openStore(); await goes(5);
  const draw = () => render(<Shell sheets={[{ id: 'today', name: 'Today', icon: 'calendar' as const }]} screens={{ today: { load: async () => () => <h1>Today</h1> } }} welcome={() => <h1>Welcome</h1>} />);
  return {
    app, store: app.store, addFirm, setFirm, firm, firms, cleanup,
    /** Somebody who has been here before, looking at the first page with the bar at the bottom. */
    async look() { if (!app.me.get().since) app.me.set({ name: 'Sam', since: 1 }); draw(); await goes(5); },
    bar: () => document.querySelector('.dock-status')?.textContent ?? '(no bar)',
    answer: (n = 1) => { for (let i = 0; i < n; i++) app.remember({ ex: { item: `q:acct.link-0${i + 1}`, skills: ['acct.link'], level: 1 }, verdict: { score: 1, right: true }, ms: 30_000, where: 'session' } as Parameters<typeof app.remember>[0]); },
  };
}
/** The browser says that the network is back, or somebody comes back to the page. */
export const online = () => { dispatchEvent(new Event('online')); };
export const sight = (state: 'visible' | 'hidden') => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state }); document.dispatchEvent(new Event('visibilitychange')); };
/** Runs the clock in steps and says when something became true. */
export async function until(what: () => boolean, most: number, step = 1000): Promise<number | null> { for (let t = 0; t <= most; t += step) { if (what()) return t; await goes(step); } return null; }
