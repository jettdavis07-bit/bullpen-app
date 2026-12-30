import { describe, expect, it, vi } from 'vitest';
import { ahead, kit, memoryDisk, merge, Store, type Cells, type Disk } from '~/core/store';
import { Rng } from '~/core/rng';
import { Account, settle } from '../helpers/account';

const quick = { disk: 0, server: 0 };
async function device(account: Account, disk: Disk = memoryDisk(), o = {}) {
  const db = account.device(o), store = new Store(disk, quick);
  await store.open();
  await store.join(db, 'u1');
  await settle(5);
  return { db, store, disk, ...kit(store) };
}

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
    a.db.refuse = 'invalid_argument';
    a.record('me', { name: '' }).set({ name: 'Sam' });
    await settle(10);
    expect(a.store.state).toBe('local');
    expect(a.record('me', { name: '' }).get().name).toBe('Sam');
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
  it('can be undone from a backup', async () => {
    const acc = new Account(), a = await device(acc);
    a.shelf<{ n: number }>('firms').put('x', { n: 1 });
    const file = JSON.parse(JSON.stringify(a.store.dump()));
    await a.store.startOver();
    expect(a.shelf('firms').all()).toEqual([]);
    expect(a.store.restore(file)).toBe(1);
    expect(a.shelf('firms').all()).toEqual([{ id: 'x', n: 1 }]);
    expect(() => a.store.restore({ hello: 1 })).toThrow(/not a Bullpen backup/);
  });
});
