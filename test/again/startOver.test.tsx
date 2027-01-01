// @vitest-environment happy-dom
/** rough-10: after Start over nothing of the sheets and the conversations is left, here or in the account. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryDisk } from '~/core/store';
import { Account, type Device } from '../helpers/account';
import { pause, together, words } from './apps';
import { begin, build, device, end, interview, model, put, report, wait, type Dev } from './work';

beforeEach(begin);
afterEach(end);
const DAY = 86_400_000;
const big = (acc: Account): string[] => [...acc.docs.keys()].filter((p) => p.includes('/lists/')), holds = (acc: Account, s: string): boolean => JSON.stringify([...acc.docs.values()]).includes(s);
const clockOff = (ms: number) => { vi.spyOn(Date, 'now').mockRestore(); if (ms) { const real = Date.now.bind(Date); vi.spyOn(Date, 'now').mockImplementation(() => real() + ms); } };
async function erase(a: Dev): Promise<string> {
  await a.open('preferences'); a.press(a.button(/^Start over$/)); await wait(() => a.button(/^Erase everything$/)); const asked = words(a.all('dialog')[0]);
  a.press(a.button(/^Erase everything$/)); await wait(() => /Everything is gone/.test(a.said())); await a.sync(); return asked;
}
/** Writes of big things take this long to arrive. */
function slow(d: Device, ms: number): Device { const doc = d.doc; d.doc = (path) => { const r = doc(path); return path.includes('/lists/') ? { ...r, set: async (x) => { await pause(ms); await r.set(x); } } : r; }; return d; }

describe('Start over', () => {
  it('on the device where the work was done', async () => {
    const acc = new Account(), disk = memoryDisk(), a = await device(acc.device(), 'u1', disk), cells = await build(a), id = await interview(a);
    expect(big(acc)).toHaveLength(2); expect(holds(acc, 'bait shop')).toBe(true);
    await erase(a);
    expect(big(acc)).toEqual([]); expect(holds(acc, 'bait shop')).toBe(false); expect(await disk.bigAll('u1')).toEqual([]); expect(JSON.stringify(await disk.load('u1'))).not.toContain('bait shop');
    expect((await model(a, cells)).one).toBe(0); expect(await report(a, id)).toContain('not on this device');

  });
  it('on a phone that never opened them', async () => {
    const acc = new Account(), a = await device(acc.device(), 'u1'); await build(a); await interview(a);
    const phone = await device(acc.device(), 'u1'); await erase(phone); await together(a, phone);
    expect(big(acc)).toEqual([]); expect(holds(acc, 'bait shop')).toBe(false); expect(await a.disk.bigAll('u1')).toEqual([]);
  });
  it('on a phone, when the laptop that did the work had its clock days ahead', async () => {
    const acc = new Account(), a = await device(acc.device(), 'u1'); clockOff(3 * DAY); const cells = await build(a), id = await interview(a); clockOff(0); a.leave(); await a.sync();
    const phone = await device(acc.device(), 'u1'); await erase(phone); await together(a, phone);

    expect.soft(big(acc)).toEqual([]); expect.soft(holds(acc, 'bait shop')).toBe(false);
    const third = await device(acc.device(), 'u1'); expect.soft((await report(third, id)).includes('bait shop'), 'the report opens again').toBe(false); expect.soft((await model(third, cells)).one).toBe(0);
  });
  it('while the last change to a sheet is still on its way over a slow connection', async () => {
    const acc = new Account(), d = acc.device(), a = await device(d, 'u1'), cells = await build(a); slow(d, 250);
    await a.open('model', 'acct-days'); await wait(() => a.all('.sh-name')[0]); await pause(20); await put(a, a.a1(cells.two[1]), '=1234567+1'); a.leave(); await pause(5);
    await erase(a); await pause(400); await a.sync(); await pause(50);

    expect.soft(big(acc)).toEqual([]);
    const third = await device(acc.device(), 'u1'); expect.soft((await third.disk.bigAll('u1'))).toEqual([]);
  });
  it('while the model and an interview are open in another window', async () => {
    const acc = new Account(), a = await device(acc.device(), 'u1'), cells = await build(a), b = await device(acc.device(), 'u1');
    await b.open('model', 'acct-days'); await wait(() => b.all('.sh-name')[0]); await pause(20);
    await erase(a); await b.sync(); await pause(30);
    document.dispatchEvent(new Event('visibilitychange')); await pause(300); b.leave(); await together(a, b);
    expect.soft(big(acc)).toEqual([]);
    const c = await device(acc.device(), 'u1'); await c.open('interviews'); c.press(c.button(/^Start the interview$/)); await wait(() => c.tape.live.get().tape); await c.open('interview'); await wait(() => c.all('textarea')[0]); await c.sync(); await together(a, c);
    await erase(a); await c.sync(); await pause(30);  c.leave(); await together(a, c);
    expect.soft(big(acc)).toEqual([]); expect.soft(JSON.stringify([...acc.docs.values()])).not.toContain('"turns"'); expect((await model(c, cells)).one).toBe(0);
  });
});
