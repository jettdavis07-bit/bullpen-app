import { afterEach, describe, expect, it, vi } from 'vitest';
import { ahead, kit, memoryDisk, merge, Store, type Cells, type Disk, type Json } from '~/core/store';
import { Rng } from '~/core/rng';
import { DAY, HOUR } from '~/core/time';
import { Account, settle } from '../helpers/account';

const quick = { disk: 0, server: 0, again: 10, limit: 40, late: 40 };
async function device(account: Account, disk: Disk = memoryDisk(), o = {}) {
  const db = account.device(o), store = new Store(disk, quick);
  await store.open();
  await store.join(db, 'u1');
  await settle(5);
  return { db, store, disk, ...kit(store) };
}
/** A page that nobody is signed in to: another tab is another store on the same disk. */
async function tab(disk: Disk) {
  const store = new Store(disk, quick);
  await store.open();
  await store.join(null, null);
  return { store, ...kit(store) };
}
/** The clock of this computer, wrong by so much. */
const clockOff = (ms: number) => { const real = Date.now.bind(Date); vi.restoreAllMocks(); if (ms) { const at = real(); vi.spyOn(Date, 'now').mockImplementation(() => at + ms + Math.round(performance.now() % 1000)); } };
afterEach(() => { vi.restoreAllMocks(); });
const inAccount = (acc: Account, name: string): Cells => (acc.docs.get(`data/users/u1/${name}`) as { c: Cells } | undefined)?.c ?? {};

describe('merging', () => {
  const random = (r: Rng): Cells => Object.fromEntries(Array.from({ length: r.int(0, 6) }, () => [r.pick(['a', 'b', 'c', 'd']), [r.int(1, 5), r.pick([null, 1, 2, 'x'])] as const]));
  it('gives the same answer in any order, any number of times', () => {
    const r = new Rng(7);
    for (let i = 0; i < 400; i++) {
      const a = random(r), b = random(r), c = random(r);
      expect(merge(a, b)).toEqual(merge(b, a));
      expect(merge(merge(a, b), c)).toEqual(merge(a, merge(b, c)));
      expect(merge(merge(a, b), b)).toEqual(merge(a, b));
      expect(ahead(a, merge(a, b))).toBe(false);
    }
  });
  it('ignores damaged cells', () => { expect(merge({}, { a: 'no', b: [1], c: [1, 2] } as unknown as Cells)).toEqual({ c: [1, 2] }); });
});

describe('one device', () => {
  it('keeps what was written, across a restart', async () => {
    const disk = memoryDisk(), s = new Store(disk, quick);
    await s.open();
    const me = kit(s).record('me', { name: '', goal: 5 });
    me.set({ name: 'Sam' });
    await s.flush();
    const again = new Store(disk, quick);
    await again.open();
    expect(kit(again).record('me', { name: '', goal: 5 }).get()).toEqual({ name: 'Sam', goal: 5 });
    expect(again.state).toBe('local');
  });
  it('tells listeners once per burst and not at all when nothing changed', async () => {
    const s = new Store(memoryDisk(), quick), me = kit(s).record('me', { a: 0, b: 0 }), f = vi.fn();
    me.on(f);
    me.set({ a: 1 }); me.set({ b: 2 });
    await settle();
    expect(f).toHaveBeenCalledTimes(1);
    me.set({ a: 1 });
    await settle();
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('puts a removed thing back', () => {
    const shelf = kit(new Store()).shelf<{ name: string }>('firms');
    shelf.put('a', { name: 'A' });
    const undo = shelf.remove('a');
    expect(shelf.all()).toEqual([]);
    undo();
    expect(shelf.all()).toEqual([{ id: 'a', name: 'A' }]);
  });
  it('keeps a diary in order, and starts a new page when one is full', () => {
    const s = new Store(), j = kit(s).journal<number>('log', 10);
    for (let i = 0; i < 25; i++) j.add(i, Date.now() + i);
    expect(j.get().map((e) => e.x)).toEqual(Array.from({ length: 25 }, (_, i) => i));
    expect(s.names('log-').length).toBe(3);
    expect(j.get()).toBe(j.get());
  });
  it('says that nothing is kept when the browser refuses', async () => {
    const t = await tab(memoryDisk(false));
    expect(t.store.keeps).toBe(false);
    expect(t.store.state).toBe('nowhere');
    const acc = new Account(), a = await device(acc, memoryDisk(false));
    a.record('me', { name: '' }).set({ name: 'Sam' });
    await settle(10);
    expect(a.store.state).toBe('saved');
    expect((await tab(memoryDisk())).store.state).toBe('local');
  });
  it('notices when the browser stops keeping things', async () => {
    const disk = memoryDisk(), t = await tab({ ...disk, save: async () => null });
    expect(t.store.state).toBe('local');
    t.record('me', { name: '' }).set({ name: 'Sam' });
    await t.store.flush();
    expect(t.store.state).toBe('nowhere');
  });
});

describe('a clock that is wrong', () => {
  it('an edit beats what it replaces, even when that was written days ahead', async () => {
    const acc = new Account(), disk = memoryDisk();
    clockOff(3 * DAY);
    const early = await device(acc, disk);
    early.record('me', { school: '' }).set({ school: 'Early State' });
    await early.store.flush();
    clockOff(0);
    const a = await device(acc, disk);
    a.record('me', { school: '' }).set({ school: 'Right State' });
    await a.store.flush();
    await settle(10);
    expect(inAccount(acc, 'me').school[1]).toBe('Right State');
    const again = await device(acc, disk), other = await device(acc);
    for (const d of [again, other]) expect(d.record('me', { school: '' }).get().school).toBe('Right State');
  });
  it('one day of a wrong clock does not make every later edit look like tomorrow', async () => {
    const acc = new Account(), disk = memoryDisk();
    clockOff(3 * DAY);
    const early = await device(acc, disk);
    early.record('me', { school: '' }).set({ school: 'Early State' });
    await early.store.flush();
    clockOff(0);
    const a = await device(acc, disk);
    a.record('me', { name: '' }).set({ name: 'Sam' });
    expect(Math.abs(a.store.cells('me').name[0] - Date.now())).toBeLessThan(HOUR);
  });
  it('keeps new work after starting over with the clock days ahead', async () => {
    const acc = new Account(), disk = memoryDisk();
    clockOff(3 * DAY);
    const early = await device(acc, disk);
    await early.store.startOver();
    clockOff(0);
    const a = await device(acc, disk);
    a.shelf<{ n: number }>('firms').put('new', { n: 1 });
    await a.drawer<number>('books').put('b', 7);
    await a.store.flush();
    await settle(10);
    const again = await device(acc, disk), other = await device(acc);
    for (const d of [again, other]) {
      expect(d.shelf('firms').all().map((f) => f.id)).toEqual(['new']);
      expect(await d.drawer<number>('books').get('b')).toBe(7);
    }
  });
  it('starting over also forgets what was written days ahead', async () => {
    const acc = new Account(), disk = memoryDisk();
    clockOff(3 * DAY);
    const early = await device(acc, disk);
    early.shelf<{ n: number }>('firms').put('early', { n: 1 });
    await early.store.flush();
    clockOff(0);
    const a = await device(acc, disk);
    expect(a.shelf('firms').all().length).toBe(1);
    await a.store.startOver();
    await settle(10);
    expect(a.shelf('firms').all()).toEqual([]);
    expect((await device(acc)).shelf('firms').all()).toEqual([]);
  });
});

describe('two tabs without an account', () => {
  const tape = (id: string, text: string) => ({ id, turns: [{ lines: [
    { by: 'them', as: 'ask', text: 'Why banking?' }, { by: 'you', as: 'answer', text },
  ] }] });
  it('keeps both answers to the same question after a reload, without making a second interview', async () => {
    const disk = memoryDisk(), a = await tab(disk), b = await tab(disk);
    a.store.write('interview', { tape: tape('shared', 'First tab') });
    b.store.write('interview', { tape: tape('shared', 'Second tab') });
    await Promise.all([a.store.flush(), b.store.flush()]);
    await settle(10);
    const next = await tab(disk);
    const kept = next.shelf<{ question: string; answer: string }>('interview-recovery').all();
    expect(kept).toHaveLength(1);
    expect(kept[0].question).toBe('Why banking?');
    const active = next.store.cells('interview').tape[1] as ReturnType<typeof tape>;
    expect([active.turns[0].lines[1].text, kept[0].answer].sort()).toEqual(['First tab', 'Second tab']);
  });
  it('keeps different interviews separate', async () => {
    const disk = memoryDisk(), a = await tab(disk), b = await tab(disk);
    a.store.write('interview', { tape: tape('first', 'First answer') });
    b.store.write('interview', { tape: tape('second', 'Second answer') });
    await Promise.all([a.store.flush(), b.store.flush()]);
    await settle(10);
    expect((await tab(disk)).store.cells('interview-recovery')).toEqual({});
  });
  it('keep what each of them wrote', async () => {
    const disk = memoryDisk(), a = await tab(disk), b = await tab(disk);
    a.shelf<{ n: number }>('stories').put('x', { n: 1 });
    await a.store.flush();
    b.shelf<{ n: number }>('stories').put('y', { n: 2 });
    await b.store.flush();
    expect((await tab(disk)).shelf('stories').all().map((s) => s.id).sort()).toEqual(['x', 'y']);
  });
  it('show each other’s work without a reload', async () => {
    const disk = memoryDisk(), a = await tab(disk), b = await tab(disk), heard = vi.fn();
    b.shelf('stories').on(heard);
    a.shelf<{ n: number }>('stories').put('x', { n: 1 });
    await a.store.flush();
    await settle(5);
    expect(b.shelf('stories').all().map((s) => s.id)).toEqual(['x']);
    expect(heard).toHaveBeenCalled();
  });
  it('start over together', async () => {
    const disk = memoryDisk(), a = await tab(disk), b = await tab(disk);
    a.shelf<{ n: number }>('stories').put('x', { n: 1 });
    b.record('me', { name: '' }).set({ name: 'Sam' });
    await a.store.flush(); await b.store.flush();
    await settle(5);
    await a.store.startOver();
    await settle(5);
    for (const t of [a, b, await tab(disk)]) { expect(t.shelf('stories').all()).toEqual([]); expect(t.record('me', { name: '' }).get().name).toBe(''); }
  });
});

describe('two devices', () => {
  it('share a change', async () => {
    const acc = new Account(), a = await device(acc), b = await device(acc);
    a.record('me', { name: '' }).set({ name: 'Sam' });
    await settle(10);
    expect(b.record('me', { name: '' }).get().name).toBe('Sam');
    expect(a.store.state).toBe('saved');
  });
  it('keep both sides of offline work', async () => {
    const acc = new Account(), a = await device(acc), b = await device(acc);
    b.db.online = false;
    a.shelf<{ n: number }>('firms').put('x', { n: 1 });
    b.shelf<{ n: number }>('firms').put('y', { n: 2 });
    b.journal<string>('log').add('from b');
    await settle(10);
    expect(b.store.state).toBe('stuck');
    b.db.online = true; b.db.wake();
    await b.store.flushServer();
    await settle(20);
    for (const d of [a, b]) expect(d.shelf<{ n: number }>('firms').all().map((f) => f.id).sort()).toEqual(['x', 'y']);
    expect(a.journal<string>('log').get().map((e) => e.x)).toEqual(['from b']);
  });
  it('never send before the account has answered', async () => {
    const acc = new Account(), a = await device(acc);
    a.shelf<{ n: number }>('firms').put('x', { n: 1 });
    await settle(10);
    const late = await device(acc, memoryDisk(), { online: false });
    late.shelf<{ n: number }>('firms').put('y', { n: 2 });
    await late.store.flushServer();
    late.db.online = true;
    late.db.wake();
    await settle(20);
    expect(Object.keys((acc.docs.get('data/users/u1/firms') as { c: Cells }).c).sort()).toEqual(['x', 'y']);
  });
  it('settle, and stop writing, when nothing is new', async () => {
    const acc = new Account(), a = await device(acc);
    await device(acc);
    a.record('me', { name: '' }).set({ name: 'Sam' });
    await settle(30);
    const n = acc.writes;
    await settle(30);
    expect(acc.writes).toBe(n);
    expect(n).toBe(1);
  });
  it('a removal beats an old copy', async () => {
    const acc = new Account(), a = await device(acc), b = await device(acc);
    a.shelf<{ n: number }>('firms').put('x', { n: 1 });
    await settle(10);
    b.shelf('firms').remove('x');
    await settle(10);
    expect(a.shelf('firms').all()).toEqual([]);
  });
});

describe('the account', () => {
  it('takes in work done before anyone was signed in', async () => {
    const acc = new Account(), disk = memoryDisk(), s = new Store(disk, quick);
    await s.open();
    kit(s).record('me', { name: '' }).set({ name: 'Sam' });
    await kit(s).drawer('tapes').put('t1', { words: 'hello' });
    await s.join(acc.device(), 'u1');
    await settle(20);
    expect(acc.docs.has('data/users/u1/me')).toBe(true);
    expect(acc.docs.get('data/users/u1/lists/tapes/t1')).toMatchObject({ value: { words: 'hello' } });
  });
  it('does not show one person another person’s work', async () => {
    const acc = new Account(), disk = memoryDisk(), a = await device(acc, disk);
    a.record('me', { name: '' }).set({ name: 'Sam' });
    await a.store.flush();
    const s = new Store(disk, quick);
    await s.open();
    expect(kit(s).record('me', { name: '' }).get().name).toBe('Sam');
    await s.join(new Account().device(), 'u2');
    expect(kit(s).record('me', { name: '' }).get().name).toBe('');
  });
  it('keeps working when it is refused', async () => {
    const acc = new Account(), a = await device(acc);
    a.db.refuse = 'revoked';
    a.record('me', { name: '' }).set({ name: 'Sam' });
    await settle(8);
    expect(a.store.state).toBe('local');
    expect(a.record('me', { name: '' }).get().name).toBe('Sam');
  });
  it('one document that is too large does not hold up the others', async () => {
    const acc = new Account(), a = await device(acc), me = a.record('me', { name: '', long: '' });
    a.record('notes', { long: '' }).set({ long: 'x'.repeat(300_000) });
    await settle(10);
    expect(a.store.state).toBe('stuck');
    me.set({ name: 'Sam' });
    await settle(10);
    expect(inAccount(acc, 'me').name[1]).toBe('Sam');
    expect(a.store.state).toBe('stuck');
    const tries = acc.log.length;
    await settle(30);
    expect(acc.log.length).toBe(tries);
    a.record('notes', { long: '' }).set({ long: 'short again' });
    await settle(10);
    expect(inAccount(acc, 'notes').long[1]).toBe('short again');
    expect(a.store.state).toBe('saved');
  });
  it('joins again by itself after the connection broke', async () => {
    const acc = new Account(), a = await device(acc), b = await device(acc);
    a.db.cut('unavailable');
    a.record('me', { name: '' }).set({ name: 'Sam' });
    expect(a.store.state).toBe('stuck');
    await settle(40);
    expect(a.store.state).toBe('saved');
    expect(inAccount(acc, 'me').name[1]).toBe('Sam');
    b.record('me', { name: '' }).set({ name: 'Robin' });
    await settle(10);
    expect(a.record('me', { name: '' }).get().name).toBe('Robin');
  });
  it('waits longer and longer between tries, and tries at once when somebody looks', async () => {
    const acc = new Account(), a = await device(acc);
    a.db.cut('unavailable', { stays: true });
    a.record('me', { name: '' }).set({ name: 'Sam' });
    await settle(200);
    const n = a.db.listens - 1;
    expect(n).toBeGreaterThanOrEqual(2);
    expect(n).toBeLessThanOrEqual(5);
    a.db.mend();
    a.store.wake();
    await settle(5);
    expect(inAccount(acc, 'me').name[1]).toBe('Sam');
    expect(a.store.state).toBe('saved');
  });
  it('leaves an account alone that has said no, until somebody looks again', async () => {
    const acc = new Account(), a = await device(acc);
    a.db.cut('revoked', { stays: true });
    a.record('me', { name: '' }).set({ name: 'Sam' });
    await settle(60);
    expect(a.store.state).toBe('local');
    expect(a.db.listens).toBe(1);
    a.db.mend();
    a.store.wake();
    await settle(5);
    expect(a.store.state).toBe('saved');
  });
  it('gives up on a write that never comes back, says so, and tries again', async () => {
    const acc = new Account(), a = await device(acc);
    a.db.hangs = () => true;
    a.shelf<{ n: number }>('firms').put('x', { n: 1 });
    await settle(20);
    expect(a.store.state).toBe('saving');
    await settle(40);
    expect(a.store.state).toBe('stuck');
    a.db.hangs = null;
    await vi.waitFor(() => { expect(Object.keys(inAccount(acc, 'firms'))).toEqual(['x']); expect(a.store.state).toBe('saved'); });
  });
  it('says so when the account never answers, and keeps listening', async () => {
    const acc = new Account(), a = await device(acc, memoryDisk(), { online: false });
    a.record('me', { name: '' }).set({ name: 'Sam' });
    expect(a.store.state).toBe('joining');
    await settle(60);
    expect(a.store.state).toBe('stuck');
    expect(a.db.listens).toBe(1);
    a.db.online = true; a.db.wake();
    await settle(10);
    expect(a.store.state).toBe('saved');
    expect(inAccount(acc, 'me').name[1]).toBe('Sam');
  });
  it('tries again after a bad moment', async () => {
    const acc = new Account(), a = await device(acc);
    a.db.refuse = 'unavailable';
    a.record('me', { name: '' }).set({ name: 'Sam' });
    await settle(5);
    expect(a.store.state).toBe('stuck');
    a.db.refuse = null;
    await a.store.flushServer();
    expect(a.store.state).toBe('saved');
  });
  it('fetches big things only when asked, on any device', async () => {
    const acc = new Account(), a = await device(acc), b = await device(acc);
    await a.drawer<{ words: string }>('tapes').put('t1', { words: 'hello' });
    expect(b.store.names()).toEqual([]);
    expect(await b.drawer<{ words: string }>('tapes').get('t1')).toEqual({ words: 'hello' });
    expect(await b.drawer('tapes').get('nope')).toBe(null);
  });
});

describe('big things on two devices', () => {
  it('an old copy from a computer that was away does not replace a newer one', async () => {
    const acc = new Account(), a = await device(acc), b = await device(acc), sheet = (d: typeof a) => d.drawer<string>('books');
    a.db.online = false;
    await sheet(a).put('m', 'one cell, at two');
    await settle(5);
    await sheet(b).put('m', 'nine cells, at three');
    const back = await device(acc, a.disk);
    await settle(20);
    expect(acc.docs.get('data/users/u1/lists/books/m')).toMatchObject({ value: 'nine cells, at three' });
    expect(await sheet(back).get('m')).toBe('nine cells, at three');
    expect(back.store.state).toBe('saved');
  });
  it('opens the newer copy, also before the old one was sent', async () => {
    const acc = new Account(), a = await device(acc), b = await device(acc);
    a.db.refuse = 'unavailable';
    await a.drawer<string>('books').put('m', 'old');
    await settle(5);
    await b.drawer<string>('books').put('m', 'new');
    expect(await a.drawer<string>('books').get('m')).toBe('new');
  });
  it('sends one thing at a time, and the last version is the one that stays', async () => {
    const acc = new Account(), a = await device(acc), path = 'data/users/u1/lists/books/m', d = a.drawer<number>('books');
    await Promise.all([1, 2, 3, 4, 5].map((n) => d.put('m', n)));
    await settle(20);
    expect(acc.docs.get(path)).toMatchObject({ value: 5 });
    expect(acc.log.filter((p) => p === path).length).toBeLessThanOrEqual(3);
    expect(a.store.state).toBe('saved');
  });
  it('says so when one is too large for the account, and keeps it here', async () => {
    const acc = new Account(), a = await device(acc), d = a.drawer<string>('books'), long = 'x'.repeat(300_000);
    await d.put('m', long);
    await settle(10);
    expect(a.store.state).toBe('stuck');
    expect(await d.get('m')).toBe(long);
    a.record('me', { name: '' }).set({ name: 'Sam' });
    await settle(10);
    expect(a.store.state).toBe('stuck');
    await d.put('m', 'short');
    await settle(10);
    expect(a.store.state).toBe('saved');
    expect(acc.docs.get('data/users/u1/lists/books/m')).toMatchObject({ value: 'short' });
  });
  it('tries again when it was refused for a moment', async () => {
    const acc = new Account(), a = await device(acc);
    a.db.refuse = 'unavailable';
    await a.drawer<string>('books').put('m', 'mine');
    await settle(5);
    expect(a.store.state).toBe('stuck');
    a.db.refuse = null;
    await settle(60);
    expect(acc.docs.get('data/users/u1/lists/books/m')).toMatchObject({ value: 'mine' });
    expect(a.store.state).toBe('saved');
  });
  it('sends what the browser would not keep', async () => {
    const acc = new Account(), disk = memoryDisk(), a = await device(acc, { ...disk, bigPut: async () => false, bigGet: async () => null });
    await a.drawer<string>('tapes').put('t', 'every word');
    await settle(10);
    expect(acc.docs.get('data/users/u1/lists/tapes/t')).toMatchObject({ value: 'every word' });
  });
  it('does not call something missing when it could not ask', async () => {
    const acc = new Account(), a = await device(acc), b = await device(acc);
    await a.drawer<string>('books').put('m', 'mine');
    b.db.online = false;
    await expect(b.drawer<string>('books').get('m')).rejects.toThrow(/account/);
    b.db.online = true;
    expect(await b.drawer<string>('books').get('m')).toBe('mine');
    b.db.online = false;
    expect(await b.drawer<string>('books').get('m')).toBe('mine');
  });
  it('waits a moment for an account that is on its way', async () => {
    const acc = new Account(), a = await device(acc);
    await a.drawer<string>('books').put('m', 'mine');
    const s = new Store(memoryDisk(), quick);
    s.expect();
    await s.open();
    const got = kit(s).drawer<string>('books').get('m');
    await settle(10);
    await s.join(acc.device(), 'u1');
    expect(await got).toBe('mine');
  });
});

describe('a first visit while the account is slow', () => {
  const start = { name: '', target: '', since: 0 };
  async function slow(acc: Account, disk = memoryDisk()) {
    const s = new Store(disk, quick), k = kit(s);
    s.expect();
    await s.open();
    return { store: s, me: k.record('me', start), ...k };
  }
  it('is looking until the account has answered', async () => {
    const acc = new Account(), a = await slow(acc), db = acc.device({ online: false });
    expect(a.store.isLooking).toBe(true);
    expect(a.store.state).toBe('joining');
    void a.store.join(db, 'u1');
    await settle(5);
    expect(a.store.isLooking).toBe(true);
    db.online = true; db.wake();
    await settle(5);
    expect(a.store.isLooking).toBe(false);
    const none = await slow(acc);
    await none.store.join(null, null);
    expect(none.store.isLooking).toBe(false);
    expect(new Store().isLooking).toBe(false);
  });
  it('drops what the welcome wrote when the account knows better', async () => {
    const acc = new Account(), old = await device(acc);
    old.record('me', start).set({ name: 'Sam', target: 'Summer analyst, energy', since: 5 });
    await settle(10);
    const a = await slow(acc);
    a.me.guess({ name: 'S', target: 'Summer analyst', since: 9 });
    expect(a.me.get().name).toBe('S');
    a.journal<string>('log').add('an answer');
    await a.store.join(acc.device(), 'u1');
    await settle(10);
    expect(a.me.get()).toEqual({ name: 'Sam', target: 'Summer analyst, energy', since: 5 });
    expect(old.record('me', start).get()).toEqual({ name: 'Sam', target: 'Summer analyst, energy', since: 5 });
    expect(old.journal<string>('log').get().map((e) => e.x)).toEqual(['an answer']);
  });
  it('keeps what the welcome wrote when the account is empty, or there is none', async () => {
    const acc = new Account(), a = await slow(acc);
    a.me.guess({ name: 'Sam', since: 9 });
    await a.store.join(acc.device(), 'u1');
    await settle(10);
    expect(a.me.get().name).toBe('Sam');
    expect(inAccount(acc, 'me').name[0]).toBeGreaterThan(Date.now() - HOUR);
    const b = await slow(acc);
    b.me.guess({ name: 'Robin', since: 9 });
    await b.store.join(null, null);
    expect(b.me.get().name).toBe('Robin');
    expect(b.store.cells('me').name[0]).toBeGreaterThan(Date.now() - HOUR);
  });
  it('keeps it after a page that was closed before the account answered, and after an old start over', async () => {
    const acc = new Account(), old = await device(acc), disk = memoryDisk();
    await old.store.startOver();
    const a = await slow(acc, disk);
    a.me.guess({ name: 'Sam', since: 9 });
    await a.store.flush();
    const b = await device(acc, disk);
    expect(b.record('me', start).get().name).toBe('Sam');
    await b.store.flush();
    expect((await device(acc)).record('me', start).get().name).toBe('Sam');
  });
});

describe('starting over', () => {
  it('forgets everywhere, even on a device that was away', async () => {
    const acc = new Account(), a = await device(acc), b = await device(acc);
    a.shelf<{ n: number }>('firms').put('x', { n: 1 });
    await settle(10);
    b.db.online = false;
    b.shelf<{ n: number }>('firms').put('old', { n: 2 });
    await settle(5);
    await a.store.startOver();
    a.shelf<{ n: number }>('firms').put('new', { n: 3 });
    await settle(10);
    b.db.online = true; b.db.wake();
    await settle(30);
    for (const d of [a, b]) expect(d.shelf('firms').all().map((f) => f.id)).toEqual(['new']);
    expect(Object.keys((acc.docs.get('data/users/u1/firms') as { c: Cells }).c)).toEqual(['new']);
  });
  it('takes the sheets and the conversations with it, here, in the account and elsewhere', async () => {
    const acc = new Account(), a = await device(acc), b = await device(acc), big = () => [...acc.docs.keys()].filter((p) => p.includes('/lists/'));
    await a.drawer<string>('books').put('m', 'a sheet');
    await a.drawer<string>('tapes').put('t', 'every word');
    expect(await b.drawer<string>('tapes').get('t')).toBe('every word');
    b.db.online = false;
    await b.drawer<string>('tapes').put('late', 'said without a connection');
    await settle(5);
    expect(big().length).toBe(2);
    await a.store.startOver();
    await settle(10);
    expect(big()).toEqual([]);
    b.db.online = true; b.db.wake();
    b.store.wake();
    await settle(40);
    expect(big()).toEqual([]);
    for (const d of [a, b]) { expect(await d.disk.bigAll('u1')).toEqual([]); expect(await d.drawer('tapes').get('t')).toBe(null); }
    await a.drawer<string>('tapes').put('after', 'a new one');
    await settle(10);
    expect(await b.drawer<string>('tapes').get('after')).toBe('a new one');
  });
  it('empties the account later when it could not be reached', async () => {
    const acc = new Account(), a = await device(acc), big = () => [...acc.docs.keys()].filter((p) => p.includes('/lists/'));
    await a.drawer<string>('tapes').put('t', 'every word');
    a.db.refuse = 'unavailable'; a.db.online = false;
    await a.store.startOver();
    await settle(5);
    expect(big().length).toBe(1);
    expect(await a.disk.bigAll('u1')).toEqual([]);
    const again = await device(acc, a.disk);
    await settle(20);
    expect(big()).toEqual([]);
    expect(await again.drawer('tapes').get('t')).toBe(null);
  });
});

describe('a copy', () => {
  type N = { n: number };
  const file = (x: unknown): unknown => JSON.parse(JSON.stringify(x));
  it('holds everything, with the big things that are only in the account', async () => {
    const acc = new Account(), a = await device(acc), b = await device(acc);
    a.shelf<N>('firms').put('x', { n: 1 });
    await a.drawer<string>('books').put('m', 'a sheet');
    await a.drawer<string>('tapes').put('t', 'every word');
    await settle(10);
    const c = await b.store.copy();
    expect(c.whole).toBe(true);
    expect(c.file.big).toMatchObject({ 'books/m': { value: 'a sheet' }, 'tapes/t': { value: 'every word' } });
    const fresh = await device(new Account());
    const r = await fresh.store.restore(file(c.file));
    expect(r.changed).toBe(3);
    expect(fresh.shelf('firms').all()).toEqual([{ id: 'x', n: 1 }]);
    expect(await fresh.drawer('books').get('m')).toBe('a sheet');
    expect(await fresh.drawer('tapes').get('t')).toBe('every word');
  });
  it('says when it may have missed something', async () => {
    const acc = new Account(), a = await device(acc);
    await a.drawer<string>('books').put('m', 'a sheet');
    a.db.online = false;
    const c = await a.store.copy();
    expect(c.whole).toBe(false);
    expect(c.file.big['books/m']).toMatchObject({ value: 'a sheet' });
    expect((await (await tab(memoryDisk())).store.copy()).whole).toBe(true);
  });
  it('brings back what was deleted, and leaves alone what was changed', async () => {
    const a = await device(new Account()), firms = a.shelf<N>('firms');
    firms.put('gone', { n: 1 }); firms.put('changed', { n: 2 });
    await a.drawer<string>('books').put('m', 'before'); await a.drawer<string>('books').put('n', 'other');
    const c = file((await a.store.copy()).file);
    firms.remove('gone'); firms.put('changed', { n: 3 }); firms.put('later', { n: 4 });
    await a.drawer<string>('books').put('m', 'after'); await a.drawer('books').remove('n');
    const r = await a.store.restore(c, 'add');
    expect(r.changed).toBe(2);
    expect(Object.fromEntries(firms.all().map((f) => [f.id, f.n]))).toEqual({ gone: 1, changed: 3, later: 4 });
    expect(await a.drawer('books').get('m')).toBe('after');
    expect(await a.drawer('books').get('n')).toBe('other');
    expect((await a.store.restore(c, 'add')).changed).toBe(0);
  });
  it('or puts everything in it back as it was, and can be undone', async () => {
    const a = await device(new Account()), firms = a.shelf<N>('firms'), now = () => Object.fromEntries(firms.all().map((f) => [f.id, f.n]));
    firms.put('gone', { n: 1 }); firms.put('changed', { n: 2 });
    await a.drawer<string>('books').put('m', 'before'); await a.drawer<string>('books').put('n', 'other');
    const c = file((await a.store.copy()).file);
    firms.remove('gone'); firms.put('changed', { n: 3 }); firms.put('later', { n: 4 });
    await a.drawer<string>('books').put('m', 'after'); await a.drawer('books').remove('n');
    const r = await a.store.restore(c, 'back');
    expect(r.changed).toBe(4);
    expect(now()).toEqual({ gone: 1, changed: 2, later: 4 });
    expect(await a.drawer('books').get('m')).toBe('before');
    await r.undo();
    expect(now()).toEqual({ changed: 3, later: 4 });
    expect(await a.drawer('books').get('m')).toBe('after');
    expect(await a.drawer('books').get('n')).toBe(null);
  });
  it('does not turn one person into another', async () => {
    const mine = await device(new Account()), theirs = await device(new Account());
    mine.record('me', { name: '', school: '' }).set({ name: 'Alex' });
    theirs.record('me', { name: '', school: '' }).set({ name: 'Robin', school: 'State' });
    await mine.store.restore(file((await theirs.store.copy()).file), 'add');
    expect(mine.record('me', { name: '', school: '' }).get()).toEqual({ name: 'Alex', school: 'State' });
  });
  it('leaves an answer out that was taken back', async () => {
    const a = await device(new Account()), log = a.journal<string>('log'), id = log.add('did not count');
    log.add('counted');
    const c = file((await a.store.copy()).file);
    log.undo(id, log.days()[0]);
    for (const how of ['add', 'back'] as const) { expect((await a.store.restore(c, how)).changed).toBe(0); expect(log.get().map((e) => e.x)).toEqual(['counted']); }
  });
  it('can bring everything back after starting over', async () => {
    const acc = new Account(), a = await device(acc);
    a.shelf<N>('firms').put('x', { n: 1 });
    await a.drawer<string>('tapes').put('t', 'every word');
    const c = file((await a.store.copy()).file);
    await a.store.startOver();
    expect(a.shelf('firms').all()).toEqual([]);
    expect((await a.store.restore(c)).changed).toBe(2);
    await settle(10);
    const other = await device(acc);
    expect(other.shelf('firms').all()).toEqual([{ id: 'x', n: 1 }]);
    expect(await other.drawer('tapes').get('t')).toBe('every word');
  });
  it('is refused when it is something else', async () => {
    const a = await tab(memoryDisk());
    for (const x of [{ hello: 1 }, null, 'text', { app: 'bullpen' }] as Json[]) await expect(a.store.restore(x)).rejects.toThrow(/not a Bullpen copy/);
    expect((await a.store.restore({ app: 'bullpen', docs: { me: { name: 'broken', ok: [5, 'fine'] }, bad: 7 } })).changed).toBe(1);
  });
  it('reads one from an older version, without the big things', async () => {
    const a = await tab(memoryDisk());
    expect((await a.store.restore({ app: 'bullpen', v: 1, at: '2026-12-31T00:00:00.000Z', docs: { firms: { x: [5, { n: 1 }] } } })).changed).toBe(1);
    expect(a.shelf('firms').all()).toEqual([{ id: 'x', n: 1 }]);
  });
});
