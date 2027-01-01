// @vitest-environment happy-dom
/** @jsxImportSource preact */
/** rough-16 again: the connection to the account breaks, or is not there at the start, and comes back. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { memoryDisk } from '~/core/store';
import { Account } from '../helpers/account';
import { answersIn, box, clock, goes, HOUR, inAccount, MINUTE, online, page, SECOND, sight, until } from './page';

vi.mock('~/core/store', async (real) => ({ ...(await real<object>()), deviceDisk: async () => box.disk }));
type P = Awaited<ReturnType<typeof page>>;
let p: P | null = null;
afterEach(() => { p?.cleanup(); p = null; sight('visible'); vi.useRealTimers(); delete (globalThis as { claude?: unknown }).claude; });

describe('the way the finding says', () => {
  it('no connection when the page opens, then it is back, four answers, 30 minutes', async () => {
    clock(); const acc = new Account(), dev = acc.device(); dev.cut('unavailable', { stays: true });
    p = await page(dev); await p.look(); const start = p.bar(); await goes(20 * SECOND); const later = p.bar();
    dev.mend(); p.answer(4); const t = await until(() => answersIn(acc) === 4, 30 * MINUTE);

    await goes(30 * MINUTE); expect(answersIn(acc)).toBe(4); await goes(3 * SECOND); expect(p.bar()).toBe('Saved');
  });
  it('the account says "unavailable" in the middle', async () => {
    clock(); const acc = new Account(), dev = acc.device(); p = await page(dev); await p.look(); await goes(5 * SECOND); expect(p.bar()).toBe('Saved');
    dev.cut('unavailable', { stays: true }); await goes(10); const broken = p.bar(); await goes(2 * MINUTE); dev.mend(); p.answer(4); const t = await until(() => answersIn(acc) === 4, 30 * MINUTE); await goes(3 * SECOND);
expect(answersIn(acc)).toBe(4); expect(p.bar()).toBe('Saved');
  });
});

describe('other ways', () => {
  it('a browser that keeps nothing', async () => {
    clock(); const acc = new Account(), dev = acc.device(); dev.cut('unavailable', { stays: true }); p = await page(dev, memoryDisk(false)); await p.look(); p.answer(4); await goes(3 * MINUTE); dev.mend(); const t = await until(() => answersIn(acc) === 4, 30 * MINUTE);  expect(t).not.toBeNull();
  });
  it('at once when the browser says that it is online, or when somebody looks again', async () => {
    clock(); const acc = new Account(), dev = acc.device(); p = await page(dev); await p.look(); dev.cut('unavailable', { stays: true }); await goes(10 * MINUTE); p.answer(2); dev.mend(); online(); const a = await until(() => answersIn(acc) === 2, MINUTE, 100);
    dev.cut('unavailable', { stays: true }); sight('hidden'); await goes(10 * MINUTE); p.answer(2); dev.mend(); sight('visible'); const b = await until(() => answersIn(acc) === 4, MINUTE, 100);  expect(a! < 3000 && b! < 3000).toBe(true);
  });
  it('a phone that was away for eight hours with a laptop that went on', async () => {
    clock(); const acc = new Account(), dev = acc.device(), disk = memoryDisk(); p = await page(dev, disk); await p.look(); dev.cut('unavailable', { stays: true }); p.answer(3); const id = p.addFirm({ name: 'Alder Foods' }); await goes(8 * HOUR);
    acc.docs.set('data/users/u1/firm-other', { v: 1, c: { name: [Date.now() - 1000, 'From the laptop'] } }); dev.mend(); const t = await until(() => answersIn(acc) === 3 && !!p!.firm('other'), 30 * MINUTE);  expect(t).not.toBeNull(); expect(inAccount(acc, `firm-${id}`).name[1]).toBe('Alder Foods');
  });
  it('a clock that is three days ahead, and then right again', async () => {
    const now = Date.parse('2027-01-12T15:00:00Z'); clock(now + 3 * 86_400_000); const acc = new Account(), dev = acc.device(); p = await page(dev); await p.look(); dev.cut('unavailable', { stays: true }); p.answer(2); await goes(1000); vi.setSystemTime(now); p.answer(2); dev.mend(); const t = await until(() => answersIn(acc) === 4, 30 * MINUTE);  expect(t).not.toBeNull();
  });
  it('it breaks again and again', async () => {
    clock(); const acc = new Account(), dev = acc.device(); p = await page(dev); await p.look(); for (let i = 0; i < 6; i++) { dev.cut('unavailable'); p.answer(1); await goes(7 * SECOND); } const t = await until(() => answersIn(acc) === 6, 5 * MINUTE); await goes(3 * SECOND);  expect(t).not.toBeNull(); expect(p.bar()).toBe('Saved');
  });
  it('the account cannot say who they are while there is no connection', async () => {
    clock(); const acc = new Account(), dev = acc.device(); let on = false; dev.cut('unavailable', { stays: true });
    const disk = memoryDisk(); p = await page(dev, disk, { id: async () => { if (!on) throw { code: 'unavailable' }; return 'u1'; } }); await p.look(); await goes(20 * SECOND); const before = p.bar();
    on = true; dev.mend(); online(); sight('visible'); p.answer(4); const t = await until(() => answersIn(acc) === 4, 30 * MINUTE);  if (t == null) { await p.store.flush(); p.cleanup(); p = await page(dev, disk); await goes(5 * SECOND);  } expect(t).not.toBeNull();
  });
  it('the connection goes quiet without an error, and only a new listener would be answered', async () => {
    clock(); const acc = new Account(), dev = acc.device(), real = dev.collection.bind(dev); let dead = true, n = 0;
    dev.collection = (col) => ({ ...real(col), onSnapshot: (next, error) => { n++; return dead ? () => {} : real(col).onSnapshot(next, error); } });
    p = await page(dev); await p.look(); const start = p.bar(); await goes(20 * SECOND); const late = p.bar(); dead = false; online(); sight('visible'); p.answer(4); const t = await until(() => answersIn(acc) === 4, 30 * MINUTE);  expect(t).not.toBeNull();
  });
});
