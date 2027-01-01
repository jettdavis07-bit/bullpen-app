// @vitest-environment happy-dom
/** @jsxImportSource preact */
/** rough-17 again: an account that neither answers nor refuses. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { memoryDisk } from '~/core/store';
import { Account, type Device } from '../helpers/account';
import { answersIn, box, clock, goes, HOUR, inAccount, MINUTE, online, page, SECOND, sight, until } from './page';

vi.mock('~/core/store', async (real) => ({ ...(await real<object>()), deviceDisk: async () => box.disk }));
type P = Awaited<ReturnType<typeof page>>;
let p: P | null = null;
afterEach(() => { p?.cleanup(); p = null; sight('visible'); vi.useRealTimers(); delete (globalThis as { claude?: unknown }).claude; });
/** What the bar says over some time, once for each change. */
async function watch(ms: number, step = 1000): Promise<string[]> { const out: string[] = []; for (let t = 0; t <= ms; t += step) { const b = `${t / 1000}s ${p!.bar()}`; if (!out.length || out.at(-1)!.replace(/^\S+ /, '') !== p!.bar()) out.push(b); await goes(step); } return out; }

describe('one write that never comes back', () => {
  it('the way the finding says: an hour of work on that firm and on others', async () => {
    clock(); const acc = new Account(), dev = acc.device(); p = await page(dev); await p.look(); const a = p.addFirm({ name: 'Alder Foods' }), b = p.addFirm({ name: 'Birchmoor' }); await goes(5 * SECOND); expect(p.bar()).toBe('Saved');
    let times = 0; dev.hangs = (path) => path.endsWith(`firm-${a}`) && times++ === 0; p.setFirm(a, { city: 'Houston, TX' }); const said = await watch(40 * SECOND);
    const t = await until(() => inAccount(acc, `firm-${a}`).city?.[1] === 'Houston, TX', MINUTE);
    for (let i = 1; i <= 60; i++) { p.setFirm(a, { why: `Reason ${i}` }); p.setFirm(b, { why: `Other ${i}` }); await goes(MINUTE); }
    await goes(5 * SECOND);
    expect(said.some((s) => /Not saved/.test(s))).toBe(true); expect(inAccount(acc, `firm-${a}`).why[1]).toBe('Reason 60'); expect(p.bar()).toBe('Saved');
  });
  it('every write of that firm hangs for an hour, and then not', async () => {
    clock(); const acc = new Account(), dev = acc.device(); p = await page(dev); await p.look(); const a = p.addFirm({ name: 'Alder Foods' }), b = p.addFirm({ name: 'Birchmoor' }); await goes(5 * SECOND);
    dev.hangs = (path) => path.endsWith(`firm-${a}`); p.setFirm(a, { city: 'Houston, TX' }); const said: string[] = []; for (let i = 1; i <= 60; i++) { p.setFirm(a, { why: `Reason ${i}` }); p.setFirm(b, { why: `Other ${i}` }); said.push(...(await watch(59 * SECOND)).map((x) => x.replace(/^\S+ /, ''))); }
    const tries = dev.hung; expect(inAccount(acc, `firm-${b}`).why[1]).toBe('Other 60'); dev.hangs = null; const t = await until(() => inAccount(acc, `firm-${a}`).why?.[1] === 'Reason 60', 5 * MINUTE); await goes(5 * SECOND);
expect(t).not.toBeNull(); expect(p.bar()).toBe('Saved');
  });
  it('a write that did arrive, and only the answer to it was lost', async () => {
    clock(); const acc = new Account(), dev = acc.device(), real = dev.doc.bind(dev); let silent = false;
    dev.doc = (path) => { const d = real(path); return { ...d, set: async (x) => { await d.set(x); if (silent) await new Promise(() => {}); } }; };
    p = await page(dev); await p.look(); const a = p.addFirm({ name: 'Alder Foods' }); await goes(5 * SECOND); expect(p.bar()).toBe('Saved');
    silent = true; p.setFirm(a, { city: 'Houston, TX' }); await goes(3 * SECOND); silent = false; const there = inAccount(acc, `firm-${a}`).city?.[1]; const said = await watch(10 * MINUTE);
expect(there).toBe('Houston, TX'); expect(p.bar()).toBe('Saved');
  });
  it('a slow connection, where every write takes 25 seconds', async () => {
    clock(); const acc = new Account(), dev = acc.device(), real = dev.doc.bind(dev); dev.doc = (path) => { const d = real(path); return { ...d, set: async (x) => { const was = JSON.parse(JSON.stringify(x)); await new Promise((ok) => setTimeout(ok, 25 * SECOND)); await d.set(was); } }; };
    p = await page(dev); await p.look(); const a = p.addFirm({ name: 'Alder Foods' }); const said = await watch(10 * MINUTE);  expect(inAccount(acc, `firm-${a}`).name[1]).toBe('Alder Foods'); expect(p.bar()).toBe('Saved');
  });
  it('a sheet, which is one big thing', async () => {
    clock(); const acc = new Account(), dev = acc.device(); p = await page(dev); await p.look(); const books = p.app.kit.drawer<{ v: number }>('books'); dev.hangs = (path) => path.includes('/lists/books'); void books.put('m', { v: 1 }); const said = await watch(70 * SECOND); dev.hangs = null; const t = await until(() => !!acc.docs.get('data/users/u1/lists/books/m'), 5 * MINUTE); await goes(5 * SECOND);
expect(said.some((s) => /Not saved/.test(s))).toBe(true); expect(t).not.toBeNull(); expect(p.bar()).toBe('Saved');
  });
  it('a late one does not put an old version over a new one for good', async () => {
    clock(); const acc = new Account(), dev = acc.device(), real = dev.doc.bind(dev); let hold: (() => void) | null = null, first = true;
    dev.doc = (path) => { const d = real(path); return { ...d, set: async (x) => { if (path.includes('firm-') && first) { first = false; const old = JSON.parse(JSON.stringify(x)); await new Promise<void>((ok) => { hold = ok; }); await d.set(old); } else await d.set(x); } }; };
    p = await page(dev); await p.look(); const a = p.addFirm({ name: 'Alder Foods' }); await goes(3 * SECOND); p.setFirm(a, { city: 'Houston, TX' }); await goes(40 * SECOND); expect(inAccount(acc, `firm-${a}`).city?.[1]).toBe('Houston, TX'); hold!(); await goes(10); const after = inAccount(acc, `firm-${a}`).city?.[1]; await goes(10 * SECOND);  expect(inAccount(acc, `firm-${a}`).city?.[1]).toBe('Houston, TX');
  });
});

describe('no answer at the start', () => {
  const start = async (around: Parameters<typeof page>[2], dev: Device) => { p = await page(dev, memoryDisk(), around); await p.look(); p.answer(4); return watch(10 * MINUTE); };
  it('the listener is not answered, and then it is', async () => {
    clock(); const acc = new Account(), dev = acc.device({ online: false }), said = await start({}, dev); dev.online = true; dev.wake(); await goes(5 * SECOND);  expect(said.some((s) => /Not saved/.test(s))).toBe(true); expect(answersIn(acc)).toBe(4); expect(p!.bar()).toBe('Saved');
  });
  it('claude.use("db") is not answered', async () => {
    clock(); const acc = new Account(), dev = acc.device(); let come: (x: unknown) => void = () => {}; const said = await start({ db: () => new Promise((ok) => { come = ok; }) }, dev); come(dev); await goes(5 * SECOND);  expect(answersIn(acc)).toBe(4); expect(said.some((s) => /Not saved/.test(s))).toBe(true);
  });
  it('the question who they are is not answered', async () => {
    clock(); const acc = new Account(), dev = acc.device(); let come: (x: string) => void = () => {}; const said = await start({ id: () => new Promise<string>((ok) => { come = ok; }) }, dev); come('u1'); await goes(5 * SECOND);  expect(answersIn(acc)).toBe(4); expect(said.some((s) => /Not saved/.test(s))).toBe(true);
  });
  it('a listener that is never answered is asked for again', async () => {
    clock(); const acc = new Account(), dev = acc.device(), real = dev.collection.bind(dev); let dead = true, n = 0; dev.collection = (col) => ({ ...real(col), onSnapshot: (next, error) => { n++; return dead ? () => {} : real(col).onSnapshot(next, error); } });
    const said = await start({}, dev); dead = false; online(); sight('hidden'); sight('visible'); const t = await until(() => answersIn(acc) === 4, HOUR, 10_000);  expect(t).not.toBeNull();
  });
});
