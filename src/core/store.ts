/**
 * What the app remembers, on this device and on every other one, without ever losing an answer.
 *
 * Everything is a set of named documents. A document is a bag of cells, and each cell carries the time it was written.
 * Two copies are merged cell by cell, newest wins, so it never matters which device saved first or who was offline.
 * A removed cell stays as an empty one with a time, or an old copy would bring it back.
 *
 *   record('me', {...})   one thing with fields            me.get().name, me.set({ name })
 *   shelf('firms')        many things with ids             firms.all(), firms.put(id, x), firms.remove(id)
 *   journal('log')        a diary that only grows, by day  log.add(entry), log.all()
 *   drawer('tapes')       big things, fetched when opened  await tapes.get(id), await tapes.put(id, x)
 *
 * A big thing has one time for all of it, so there the newest version wins as a whole.
 */
import { missingAnswers } from './recovery';
import type { Db, DbError, DocSnap, QuerySnap } from './platform';
import { practiceDay as dayFrom, today, type Day } from './time';

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
export type Cell = readonly [at: number, value: Json];
export type Cells = Readonly<Record<string, Cell>>;

/** Below this a time is not a time: such a cell was written before anybody knew what the account holds, and anything real beats it. */
const GUESS = 1000;
/** Newest wins. On a tie the larger text wins, so every device picks the same one. */
const beats = (a: Cell, b: Cell): boolean => a[0] > b[0] || (a[0] === b[0] && a !== b && JSON.stringify(a[1]) > JSON.stringify(b[1]));
const isCell = (c: unknown): c is Cell => Array.isArray(c) && c.length === 2 && typeof c[0] === 'number';
const isBag = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
/** What changes by itself is newer than what it came from by this much, in milliseconds: less than anything somebody does, and still exact in a number of this size. */
const HAIR = 1 / 1024;
/** From before the last "start over"? */
const old = (at: number, since: number): boolean => at < since && at >= GUESS;
/** Merges `more` into `base`. Returns `base` itself when nothing in `more` is newer. `since` drops cells from before "start over". */
export function merge(base: Cells, more: Cells, since = 0): Cells {
  let out: Record<string, Cell> | null = null;
  for (const k in more) {
    const c = more[k];
    if (!isCell(c) || old(c[0], since)) continue;
    const have = base[k];
    if (!have || beats(c, have)) (out ??= { ...base })[k] = c;
  }
  return out ?? base;
}
/** Does `a` hold anything newer than `b`? */
export function ahead(a: Cells, b: Cells | undefined): boolean {
  if (!b) return Object.keys(a).length > 0;
  for (const k in a) { const h = b[k]; if (!h || (h !== a[k] && beats(a[k], h))) return true; }
  return false;
}

// ------------------------------------------------------------------------------------------------ this device

/** Where copies are kept on this device. One namespace per person, so two people on one computer never mix. */
export interface Disk {
  /** False when nothing put here outlives the page. */
  readonly keeps: boolean;
  who(): Promise<string | null>;
  setWho(id: string): Promise<void>;
  load(ns: string): Promise<Record<string, Cells>>;
  read(ns: string, name: string): Promise<Cells | null>;
  /**
   * Merges with what another tab has put there, without anything from before `since`, and gives back what is kept now. Null when it could not
   * be kept. Even the final write merges inside the transaction, so closing a tab preserves edits in another tab.
   */
  save(ns: string, name: string, cells: Cells, since: number, last?: boolean): Promise<Cells | null>;
  wipe(ns: string): Promise<void>;
  bigGet(ns: string, key: string): Promise<Big | null>;
  /** False when it could not be kept. */
  bigPut(ns: string, key: string, v: Big | null): Promise<boolean>;
  bigAll(ns: string): Promise<[string, Big][]>;
  /** Tells when another tab has kept something. */
  watch(f: (ns: string, name: string) => void): void;
}
/** A big thing. A value of null is one that was deleted, and the account has not heard of it yet. */
export interface Big { at: number; value: Json; sent: boolean }

/** `keeps` is false for the memory that stands in for a browser that refuses its storage. */
export function memoryDisk(keeps = true): Disk {
  let id: string | null = null;
  const docs = new Map<string, Cells>(), big = new Map<string, Big>(), ears: ((ns: string, name: string) => void)[] = [];
  const all = <T,>(m: Map<string, T>, ns: string): [string, T][] => [...m].filter(([k]) => k.startsWith(ns + '/')).map(([k, v]) => [k.slice(ns.length + 1), v]);
  return {
    keeps,
    who: async () => id,
    setWho: async (x) => { id = x; },
    load: async (ns) => Object.fromEntries(all(docs, ns)),
    read: async (ns, name) => docs.get(`${ns}/${name}`) ?? null,
    save: async (ns, name, cells, since) => { const key = `${ns}/${name}`, out = merge(merge({}, docs.get(key) ?? {}, since), cells); docs.set(key, out); queueMicrotask(() => ears.forEach((f) => f(ns, name))); return out; },
    wipe: async (ns) => { for (const m of [docs, big]) for (const k of [...m.keys()]) if (k.startsWith(ns + '/')) m.delete(k); },
    bigGet: async (ns, key) => big.get(`${ns}/${key}`) ?? null,
    bigPut: async (ns, key, v) => { if (v) big.set(`${ns}/${key}`, v); else big.delete(`${ns}/${key}`); return true; },
    bigAll: async (ns) => all(big, ns),
    watch: (f) => void ears.push(f),
  };
}

/** IndexedDB. If the browser refuses it, memory: the account copy still holds everything, and without an account the page says that nothing is kept. */
export async function deviceDisk(name = 'bullpen'): Promise<Disk> {
  let db: IDBDatabase;
  try {
    db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open(name, 1);
      r.onupgradeneeded = () => { for (const s of ['docs', 'big', 'meta']) r.result.createObjectStore(s); };
      r.onsuccess = () => ok(r.result);
      r.onerror = r.onblocked = () => no(r.error);
      setTimeout(() => no(new Error('slow')), 4000);
    });
  } catch { return memoryDisk(false); }
  const ears: ((ns: string, name: string) => void)[] = [];
  let air: BroadcastChannel | null = null;
  try { air = new BroadcastChannel(name); air.onmessage = (e) => { const [ns, n] = Array.isArray(e.data) ? e.data : []; if (typeof ns === 'string' && typeof n === 'string') ears.forEach((f) => f(ns, n)); }; } catch { /* the other tabs find it when they save or open */ }
  const run = <T>(store: string, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> =>
    new Promise((ok) => { try { const r = f(db.transaction(store, mode).objectStore(store)); r.onsuccess = () => ok(r.result); r.onerror = () => ok(undefined); } catch { ok(undefined); } });
  /** Writes, and says whether it is really there: a full disk only shows at the end. */
  const put = (store: string, f: (s: IDBObjectStore) => void): Promise<boolean> =>
    new Promise((ok) => { try { const t = db.transaction(store, 'readwrite'); t.oncomplete = () => ok(true); t.onerror = t.onabort = () => ok(false); f(t.objectStore(store)); } catch { ok(false); } });
  const range = (ns: string) => IDBKeyRange.bound(ns + '/', ns + '/\uffff');
  const pairs = async <T>(store: string, ns: string): Promise<[string, T][]> => {
    const [k, v] = await Promise.all([run(store, 'readonly', (s) => s.getAllKeys(range(ns))), run(store, 'readonly', (s) => s.getAll(range(ns)))]);
    return (k ?? []).map((x, i) => [String(x).slice(ns.length + 1), (v as T[])[i]]);
  };
  return {
    keeps: true,
    who: async () => ((await run('meta', 'readonly', (s) => s.get('who'))) as string | undefined) ?? null,
    setWho: async (id) => void (await run('meta', 'readwrite', (s) => s.put(id, 'who'))),
    load: async (ns) => Object.fromEntries(await pairs<Cells>('docs', ns)),
    read: async (ns, n) => ((await run('docs', 'readonly', (s) => s.get(`${ns}/${n}`))) as Cells | undefined) ?? null,
    async save(ns, n, cells, since) {
      const key = `${ns}/${n}`;
      let out = cells;
      const ok = await put('docs', (s) => {
        const r = s.get(key);
        r.onsuccess = () => { out = merge(merge({}, (r.result as Cells | undefined) ?? {}, since), cells); s.put(out, key); };
      });
      if (!ok) return null;
      try { air?.postMessage([ns, n]); } catch { /* as above */ }
      return out;
    },
    wipe: async (ns) => { await run('docs', 'readwrite', (s) => s.delete(range(ns))); await run('big', 'readwrite', (s) => s.delete(range(ns))); },
    bigGet: async (ns, key) => ((await run('big', 'readonly', (s) => s.get(`${ns}/${key}`))) as Big | undefined) ?? null,
    bigPut: (ns, key, v) => put('big', (s) => { if (v) s.put(v, `${ns}/${key}`); else s.delete(`${ns}/${key}`); }),
    bigAll: (ns) => pairs<Big>('big', ns),
    watch: (f) => void ears.push(f),
  };
}

// ------------------------------------------------------------------------------------------------ the store

/**
 * starting  still reading what is here
 * local     kept on this device only: there is no account storage in this view, or it refused
 * nowhere   there is no account storage, and this browser keeps nothing either
 * joining   reading the account copy; nothing is sent until it has answered
 * saving    changes are on their way to the account
 * saved     the account has everything
 * stuck     the account does not answer, or could not take the last change; it is safe here and will be tried again
 */
export type SyncState = 'starting' | 'local' | 'nowhere' | 'joining' | 'saving' | 'saved' | 'stuck';

/** Everything that is kept as one big thing each. The names are here because "start over" and "save a copy" go through all of them. */
export const DRAWERS = ['books', 'tapes'] as const;
export type DrawerName = (typeof DRAWERS)[number];
/** What "save a copy" writes. */
export interface Copy { app: 'bullpen'; v: number; at: string; docs: Record<string, Cells>; big?: Record<string, { at: number; value: Json }> }

export interface Delays {
  /** How long a change waits for the ones after it, before it goes to the disk and to the account. */
  disk: number; server: number;
  /** When a call that has not come back counts as failed. */
  limit: number;
  /** When an account that has not answered counts as not answering. */
  late: number;
  /** The first pause before joining again. Each one after it is twice as long, up to a minute. */
  again: number;
}
const DELAYS: Delays = { disk: 120, server: 1500, limit: 20_000, late: 12_000, again: 5_000 };

const CONTROL = 'control'; // holds the time of the last "start over", and whether the account has been emptied since
const NONE: Cells = Object.freeze({});
/** One page of a diary. What was taken out of a diary stays out. */
const DIARY = /-\d{4}-\d{2}-\d{2}(\.\d+)?$/;
/** The account takes 256 KiB for one thing. */
const LARGEST = 255_000;
/** The account said no, and asking again does not change that. */
const NO = new Set(['revoked', 'not_granted', 'capability_disabled']);
const FULL = new Set(['quota_exceeded', 'resource_exhausted']);
const codeOf = (e: unknown): string => (e as DbError | null)?.code ?? '';

/** A call that has not come back after so long counts as one that failed. If it arrives after all, the next snapshot says so. */
function timed<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((ok, no) => { const t = setTimeout(() => no({ code: 'unavailable', message: 'no answer' } satisfies DbError), ms); p.then((x) => { clearTimeout(t); ok(x); }, (e) => { clearTimeout(t); no(e); }); });
}
const bigOf = (d: DocSnap): { at: number; value: Json } | null => { const x = d.exists ? (d.data() as { at?: number; value?: Json } | undefined) : undefined; return x ? { at: typeof x.at === 'number' ? x.at : 0, value: x.value ?? null } : null; };

export class Store {
  private docs = new Map<string, Cells>();
  private server = new Map<string, Cells>();
  private listeners = new Map<string, Set<() => void>>();
  private changed = new Set<string>();
  private toDisk = new Set<string>();
  private toServer = new Set<string>();
  private inFlight = new Set<string>();
  /** What the account would not take, as it was then. It is offered again once it has changed. */
  private refused = new Map<string, Cells>();
  private diskTimer: ReturnType<typeof setTimeout> | null = null;
  private serverTimer: ReturnType<typeof setTimeout> | null = null;
  private lateTimer: ReturnType<typeof setTimeout> | null = null;
  private againTimer: ReturnType<typeof setTimeout> | null = null;
  private notifyQueued = false;
  private clock = 0;
  private ns = 'local';
  /** Stays when the connection breaks, so that this device can join again. */
  private account: { db: Db; uid: string } | null = null;
  private db: Db | null = null;
  private looking = false;
  private answered = false;
  private fails = 0;
  private tries = 0;
  private stop: (() => void) | null = null;
  private stateNow: SyncState = 'starting';
  private opened = false;
  private diskFailed = false;
  private delay: Delays;

  constructor(private disk: Disk = memoryDisk(), delay: Partial<Delays> = {}) { this.delay = { ...DELAYS, ...delay }; this.useDisk(disk); }
  /** Before `open()`: where to keep copies. The app starts with memory until the browser's own storage has answered. */
  useDisk(d: Disk): void { this.disk = d; d.watch((ns, name) => void this.fromTab(ns, name)); }

  // -------------------------------------------------------------- reading and writing cells

  cells(name: string): Cells { return this.docs.get(name) ?? NONE; }
  names(prefix = ''): string[] { return [...this.docs.keys()].filter((n) => n.startsWith(prefix)).sort(); }
  get draftOwner(): string { return this.ns + '/' + this.since; }

  /** A screen can write only while the record it opened is still current. Check again inside delayed callbacks. */
  watchCell(name: string, key: string) {
    const read = () => this.cells(name)[key];
    let seen = read();
    const current = () => read() === seen;
    return {
      current,
      wrote: () => { seen = read(); },
      onChange: (changed: () => void) => {
        const check = () => { if (!current()) changed(); };
        const stop = this.on(name, check);
        check();
        return stop;
      },
    };
  }

  /** A time later than anything seen, so an edit always beats what it was based on. */
  /** A time that is later than every one it has given or heard of. */
  tick(): number { return (this.clock = Math.max(Date.now(), this.clock + 1)); }

  /**
   * Writes some cells. Each is newer than the one it replaces and than the last "start over", even when one of those was written while the
   * clock of a computer was days ahead. A `guess` is written before anybody knows what the account holds, and gives way to anything that is there.
   * What changed by `itself`, like a clock that runs, stays as old as what it came from, so it gives way to whatever somebody did since.
   */
  write(name: string, patch: Record<string, Json | undefined>, how: 'edit' | 'guess' | 'itself' = 'edit'): void {
    const at = how === 'guess' ? 1 : Math.max(this.tick(), name === CONTROL ? 0 : this.since), have = this.cells(name), next: Record<string, Cell> = { ...have };
    let any = false;
    for (const k in patch) {
      const v = patch[k] ?? null, was = have[k];
      if (was ? same(was[1], v) : v === null) continue;
      next[k] = [!was ? at : how === 'itself' ? was[0] + HAIR : Math.max(at, was[0] + 1), v]; any = true;
    }
    if (!any) return;
    this.docs.set(name, next);
    this.touch(name);
    this.keep(name);
    this.toServer.add(name);
    this.queueServer();
  }
  /** The account has answered, or there is none: what is left of the guesses is what they wrote. */
  private settleGuesses(): void {
    for (const [n, c] of this.docs) {
      const mine = Object.keys(c).filter((k) => c[k][0] < GUESS);
      if (!mine.length) continue;
      const at = Math.max(this.tick(), this.since);
      this.docs.set(n, { ...c, ...Object.fromEntries(mine.map((k) => [k, [at, c[k][1]] as const])) });
      this.touch(n); this.keep(n); this.toServer.add(n);
    }
  }

  on(name: string, f: () => void): () => void {
    let s = this.listeners.get(name);
    if (!s) this.listeners.set(name, (s = new Set()));
    s.add(f);
    return () => void s.delete(f);
  }
  /** Tells whoever is watching, once per burst. A listener on "log-*" hears every document that starts with "log-". */
  private touch(name: string): void {
    this.changed.add(name);
    if (this.notifyQueued) return;
    this.notifyQueued = true;
    queueMicrotask(() => {
      this.notifyQueued = false;
      const names = [...this.changed];
      this.changed.clear();
      const due = new Set<() => void>();
      for (const [key, set] of this.listeners) if (names.some((n) => key === n || (key.endsWith('*') && n.startsWith(key.slice(0, -1))))) set.forEach((f) => due.add(f));
      due.forEach((f) => f());
    });
  }
  private setState(s: SyncState): void { if (s !== this.stateNow) { this.stateNow = s; this.touch('$state'); } }
  get state(): SyncState { return this.stateNow === 'local' && !this.keeps ? 'nowhere' : this.stateNow; }
  /** Does this browser keep anything after the page is closed? */
  get keeps(): boolean { return this.disk.keeps && !this.diskFailed; }
  /** Has the copy on this device been read? Until then, an empty shelf means nothing. */
  get isOpen(): boolean { return this.opened; }
  /** Has the account answered at least once since this device joined it? */
  get isJoined(): boolean { return this.answered; }
  /** Is there an account that may hold work we have not seen yet? Until it has answered, an empty app is not a new person. */
  get isLooking(): boolean { return this.looking; }

  // -------------------------------------------------------------- this device

  /** Before `open()`, when an account is on its way: whoever needs something from it waits a moment. */
  expect(): void { this.looking = true; }
  async open(): Promise<void> {
    this.ns = (await this.disk.who()) ?? 'local';
    this.take(await this.disk.load(this.ns), false);
    this.opened = true;
    this.touch('$open');
    if (this.stateNow === 'starting') this.setState(this.looking ? 'joining' : 'local');
    if (this.looking) this.lateTimer ??= setTimeout(() => { if (!this.answered) this.setState('stuck'); }, this.delay.late);
  }
  private take(docs: Record<string, Cells>, keep: boolean): void {
    const control = docs[CONTROL];
    if (control) this.absorb(CONTROL, control, keep);
    for (const n in docs) if (n !== CONTROL) this.absorb(n, docs[n], keep);
  }
  private get since(): number { const v = this.cells(CONTROL).from?.[1]; return typeof v === 'number' ? v : 0; }
  private absorb(name: string, cells: Cells, keep = true): void {
    if (!cells || typeof cells !== 'object') return;
    const have = this.cells(name), since = this.since, next = merge(have, cells, name === CONTROL ? 0 : since);
    // Either side can win. Check both before the early return for an older incoming snapshot.
    if (name === 'interview' && have.tape && isCell(cells.tape) && !old(cells.tape[0], since) && have.tape !== cells.tape) {
      const lost = next.tape === have.tape ? cells.tape : have.tape;
      const copies = missingAnswers(lost, next.tape), shelf = 'interview-recovery', before = this.cells(shelf);
      if (Object.keys(copies).length) {
        this.absorb(shelf, copies);
        if (this.cells(shelf) !== before) { this.toServer.add(shelf); this.queueServer(); }
      }
    }
    if (next === have) return;
    const horizon = Date.now() + 86_400_000; // a clock more than a day fast does not get to set ours
    for (const k in cells) { const at = cells[k]?.[0]; if (typeof at === 'number' && at > this.clock && at < horizon) this.clock = at; }
    this.docs.set(name, next);
    this.touch(name);
    if (keep) this.keep(name);
    if (name === CONTROL && this.since !== since) { this.forgetBefore(this.since); if (this.opened) void this.sweep(); }
  }
  private forgetBefore(t: number): void {
    for (const [n, c] of this.docs) {
      if (n === CONTROL) continue;
      const left = Object.fromEntries(Object.entries(c).filter(([, v]) => !old(v[0], t)));
      if (Object.keys(left).length !== Object.keys(c).length) { this.docs.set(n, left); this.touch(n); this.keep(n); this.toServer.add(n); }
    }
    this.queueServer();
  }
  private keep(name: string): void {
    this.toDisk.add(name);
    this.diskTimer ??= setTimeout(() => void this.flushDisk(), this.delay.disk);
  }
  async flushDisk(last = false): Promise<void> {
    if (this.diskTimer) clearTimeout(this.diskTimer);
    this.diskTimer = null;
    const names = [...this.toDisk], { ns } = this;
    this.toDisk.clear();
    await Promise.all(names.map(async (n) => {
      const kept = await this.disk.save(ns, n, this.cells(n), n === CONTROL ? 0 : this.since, last);
      if (!kept) this.noDisk(); else if (ns === this.ns) this.seen(n, kept);
    }));
  }
  private noDisk(): void { if (!this.diskFailed) { this.diskFailed = true; this.touch('$state'); } }
  /** Another tab of this browser has written something. */
  private async fromTab(ns: string, name: string): Promise<void> {
    if (!this.opened || ns !== this.ns) return;
    const c = await this.disk.read(ns, name);
    if (c && ns === this.ns) this.seen(name, c);
  }
  /** Takes in what is on the disk. The other tab sends it to the account, and this one does if that tab was closed too soon. */
  private seen(name: string, kept: Cells): void {
    const have = this.cells(name);
    this.absorb(name, kept, false);
    if (this.cells(name) !== have) { this.toServer.add(name); this.queueServer(); }
  }

  // -------------------------------------------------------------- the account

  private path(name: string): string { return `data/users/${this.ns}/${name}`; }

  /** Joins this device to the account's copy. Reads first; sends only once the account has answered. */
  async join(db: Db | null, uid: string | null): Promise<void> {
    if (!db || !uid) { if (this.lateTimer) clearTimeout(this.lateTimer); this.lateTimer = null; this.looking = false; this.settleGuesses(); this.setState('local'); this.touch('$state'); return; }
    if (this.ns !== uid) {
      await this.flushDisk();
      if (this.ns === 'local') {
        // Work done before the account was known moves in with it.
        for (const [k, b] of await this.disk.bigAll('local')) if (b.at > ((await this.disk.bigGet(uid, k))?.at ?? -1)) await this.disk.bigPut(uid, k, b);
        await this.disk.wipe('local');
      } else { for (const n of this.docs.keys()) this.touch(n); this.docs.clear(); this.unsent.clear(); this.tooBig.clear(); }
      this.ns = uid;
      await this.disk.setWho(uid);
      this.take(await this.disk.load(uid), false);
      for (const n of this.docs.keys()) this.keep(n);
    }
    this.account = { db, uid };
    this.listen();
  }
  private listen(): void {
    if (!this.account) return;
    const { db, uid } = this.account;
    if (this.againTimer) clearTimeout(this.againTimer);
    if (this.lateTimer) clearTimeout(this.lateTimer);
    this.againTimer = null;
    this.stop?.();
    this.stop = null;
    this.db = db; this.answered = false; this.server.clear();
    if (this.stateNow !== 'stuck') this.setState('joining');
    this.touch('$state');
    // The listener stays: a slow account still answers it, and then everything goes on.
    this.lateTimer = setTimeout(() => { if (!this.answered && this.db) this.setState('stuck'); }, this.delay.late);
    try { this.stop = db.collection(`data/users/${uid}`).onSnapshot((s) => this.hear(s), (e) => this.lost(e)); } catch (e) { this.lost({ code: codeOf(e) }); }
  }
  /** Somebody is looking at the page again, or the connection is back: there is no need to sit out the pause. */
  wake(): void {
    if (!this.account) return;
    if (!this.db || (!this.answered && this.stateNow === 'stuck')) { this.listen(); return; }
    if (this.toServer.size) void this.flushServer();
    if (this.unsent.size) void this.sendBig();
  }
  private hear(s: QuerySnap): void {
    const docs: Record<string, Cells> = {};
    for (const c of s.docChanges()) {
      if (c.type === 'removed') { this.server.delete(c.doc.id); continue; }
      const body = c.doc.data() as { c?: Cells } | undefined;
      if (!body?.c) continue;
      docs[c.doc.id] = body.c;
      if (!c.doc.metadata.hasPendingWrites && !c.doc.metadata.fromCache) this.server.set(c.doc.id, body.c);
    }
    this.take(docs, true);
    if (s.metadata.fromCache) return;
    const first = !this.answered;
    this.answered = true; this.looking = false; this.tries = 0;
    if (this.lateTimer) { clearTimeout(this.lateTimer); this.lateTimer = null; }
    if (first) this.settleGuesses();
    for (const d of s.docs) if (!d.metadata.hasPendingWrites) { const b = d.data() as { c?: Cells } | undefined; if (b?.c) this.server.set(d.id, b.c); }
    for (const [n, c] of this.docs) if (this.refused.get(n) !== c && (ahead(c, this.server.get(n)) || this.stale(n))) this.toServer.add(n);
    this.touch('$state');
    if (this.toServer.size) this.queueServer(); else this.settle();
    if (first) void this.firstAnswer();
  }
  private async firstAnswer(): Promise<void> {
    await this.sweep();
    for (const [k, b] of await this.disk.bigAll(this.ns)) if (!b.sent && !this.unsent.has(k) && !old(b.at, this.since)) this.unsent.set(k, b);
    await this.sendBig();
  }
  private lost(e: DbError): void {
    const no = NO.has(e?.code);
    this.stop?.();
    this.stop = null; this.db = null; this.answered = false;
    if (no) { this.looking = false; this.settleGuesses(); }
    this.setState(no ? 'local' : 'stuck');
    this.touch('$state');
    if (no || this.againTimer) return;
    this.againTimer = setTimeout(() => { this.againTimer = null; this.listen(); }, Math.min(60_000, this.delay.again * 2 ** Math.min(6, this.tries++)));
  }

  /** What the line at the bottom says, once the account has answered. */
  private settle(): void {
    if (!this.db || !this.answered) return;
    if (!this.toServer.size && !this.inFlight.size) this.fails = 0;
    this.setState(this.fails || this.bigFails || this.refused.size || this.tooBig.size ? 'stuck' : this.toServer.size || this.inFlight.size || this.unsent.size ? 'saving' : 'saved');
  }
  /** Longer after each failure in a row. */
  private pause(fails: number): number { return fails ? Math.min(60_000, Math.max(5, this.delay.server) * 2 ** Math.min(6, fails)) : this.delay.server; }
  private queueServer(wait = this.delay.server): void {
    if (!this.db || !this.answered) return;
    if (this.toServer.size) this.settle();
    this.serverTimer ??= setTimeout(() => { this.serverTimer = null; void this.flushServer(); }, wait);
  }
  /** Sends what is new. One write at a time per document. */
  async flushServer(): Promise<void> {
    if (!this.db || !this.answered) return;
    if (this.serverTimer) { clearTimeout(this.serverTimer); this.serverTimer = null; }
    const names = [...this.toServer].filter((n) => !this.inFlight.has(n)), db = this.db;
    await Promise.all(names.map(async (n) => {
      this.toServer.delete(n);
      const cells = this.cells(n);
      if (this.refused.get(n) === cells || (!ahead(cells, this.server.get(n)) && !this.stale(n))) return;
      this.inFlight.add(n);
      try {
        await timed(db.doc(this.path(n)).set({ v: 1, c: cells as unknown as Json }), this.delay.limit);
        this.server.set(n, cells); this.refused.delete(n); this.fails = 0;
      } catch (e) {
        const code = codeOf(e);
        // Too large, for example. The others still go, and this one is offered again when it has changed.
        if (code === 'invalid_argument') { this.refused.set(n, cells); return; }
        this.toServer.add(n);
        if (NO.has(code)) this.lost({ code }); else this.fails = FULL.has(code) ? Math.max(6, this.fails + 1) : this.fails + 1;
      } finally { this.inFlight.delete(n); }
    }));
    if (!this.db) return;
    if (this.toServer.size) this.queueServer(this.pause(this.fails));
    this.settle();
  }
  /** After "start over", the account may still hold cells from before it. */
  private stale(n: string): boolean { const s = this.server.get(n), t = this.since; return !!s && n !== CONTROL && Object.values(s).some((c) => old(c[0], t)); }
  /** Everything out now. `last` when the page is about to go away. */
  async flush(last = false): Promise<void> { await Promise.all([this.flushDisk(last), this.flushServer()]); }

  /** Forget everything, here and on every other device, however old its copy. */
  async startOver(): Promise<void> {
    this.settleGuesses();
    let t = this.tick();
    for (const c of this.docs.values()) for (const k in c) t = Math.max(t, c[k][0] + 1);
    for (const [, b] of await this.disk.bigAll(this.ns)) t = Math.max(t, b.at + 1);
    // And later than what only the account has, which may come from a computer whose clock is ahead.
    if (this.db && this.answered) for (const d of DRAWERS) for (const x of (await timed(this.db.collection(`data/users/${this.ns}/lists/${d}`).get(), this.delay.limit).catch(() => null))?.docs ?? []) t = Math.max(t, (bigOf(x)?.at ?? 0) + 1);
    this.docs.set(CONTROL, { from: [t, t] });
    this.touch(CONTROL); this.keep(CONTROL); this.toServer.add(CONTROL);
    this.forgetBefore(t);
    await this.flush();
    await this.sweep();
  }
  /** Takes out the big things from before "start over": here, and in the account once it can be reached. */
  private async sweep(): Promise<void> {
    const t = this.since, { ns } = this;
    if (!t) return;
    for (const [k, b] of this.unsent) if (old(b.at, t)) { this.unsent.delete(k); this.tooBig.delete(k); }
    await Promise.all((await this.disk.bigAll(ns)).filter(([, b]) => old(b.at, t)).map(([k]) => this.disk.bigPut(ns, k, null)));
    const db = this.db;
    if (!db || !this.answered || ns !== this.ns || this.cells(CONTROL).swept?.[1] === t) return;
    try {
      for (const d of DRAWERS) {
        const col = `data/users/${ns}/lists/${d}`, gone = (await timed(db.collection(col).get(), this.delay.limit)).docs.filter((x) => old(Math.max(GUESS, bigOf(x)?.at ?? 0), t));
        while (gone.length) await Promise.all(gone.splice(0, 8).map((x) => timed(db.doc(`${col}/${x.id}`).delete(), this.delay.limit)));
      }
      if (this.since === t) this.write(CONTROL, { swept: t });
    } catch { this.bigFails++; this.bigLater(); }
  }

  // -------------------------------------------------------------- a copy in a file

  /** Everything except the big things. */
  dump(): Copy { return { app: 'bullpen', v: 2, at: new Date().toISOString(), docs: Object.fromEntries(this.docs) }; }
  /** One file with everything in it. `whole` is false when the account could not be asked, and may hold more. */
  async copy(): Promise<{ file: Required<Copy>; whole: boolean }> {
    const found = new Map<string, { at: number; value: Json }>(), put = (k: string, b: { at: number; value: Json } | null) => { if (b && !old(b.at, this.since) && b.at > (found.get(k)?.at ?? -1)) found.set(k, { at: b.at, value: b.value }); };
    for (const [k, b] of await this.disk.bigAll(this.ns)) put(k, b);
    for (const [k, b] of this.unsent) put(k, b);
    let whole = !this.looking && !this.account;
    if (this.db && this.answered) try {
      const { db } = this;
      for (const d of DRAWERS) for (const x of (await timed(db.collection(`data/users/${this.ns}/lists/${d}`).get(), this.delay.limit)).docs) put(`${d}/${x.id}`, bigOf(x));
      whole = true;
    } catch { /* then it holds what is on this device */ }
    return { file: { ...this.dump(), big: Object.fromEntries([...found].filter(([, b]) => b.value !== null)) }, whole };
  }
  /**
   * Takes in a copy. `add` brings what is missing here, also what was deleted since, and changes nothing that is here. `back` also puts back
   * what was changed since. Neither takes anything away. Says how many things it brought, and gives a way to undo it.
   */
  async restore(file: unknown, how: 'add' | 'back' = 'add'): Promise<{ changed: number; undo(): Promise<void> }> {
    const f = file as Partial<Copy> | null, undo: (() => unknown)[] = [];
    if (f?.app !== 'bullpen' || !isBag(f.docs)) throw new Error('That is not a Bullpen copy.');
    let changed = 0;
    for (const name in f.docs) {
      const from: unknown = f.docs[name], have = this.cells(name), next: Record<string, Json> = {}, was: Record<string, Json> = {};
      if (name === CONTROL || !isBag(from)) continue;
      for (const k in from) {
        const c = from[k], mine = have[k];
        if (!isCell(c) || c[1] === null) continue;
        if (name === 'stories' && how === 'add' && k.startsWith('~') && have[k.slice(1, k.lastIndexOf(':'))]?.[1]) continue;
        // An answer that somebody took back stays out. One that only an Undo of ours took out, which leaves a time with a fraction, can come again.
        if (mine && ((DIARY.test(name) && Number.isInteger(mine[0])) || (mine[1] !== null && (how === 'add' || same(mine[1], c[1]))))) continue;
        next[k] = c[1]; was[k] = mine?.[1] ?? null; changed++;
      }
      // A previous version kept all the fields in one cell. Remove overrides missing from that snapshot.
      if (name === 'stories' && how === 'back') for (const key of Object.keys(have)) {
        if (!key.startsWith('~') || have[key][1] === null) continue;
        const base = from[key.slice(1, key.lastIndexOf(':'))], field = from[key];
        if (isCell(base) && isBag(base[1]) && (!isCell(field) || field[1] === null)) {
          next[key] = null; was[key] = have[key][1]; changed++;
        }
      }
      // Written now, so that they also beat a "start over" that came after the copy was made.
      if (Object.keys(next).length) { this.write(name, next); undo.push(() => this.write(name, was, 'itself')); }
    }
    for (const key in isBag(f.big) ? f.big : {}) {
      const b = f.big![key], value = b?.value;
      if (value == null || !DRAWERS.some((d) => key.startsWith(`${d}/`) && key.length > d.length + 1)) continue;
      const mine = await this.bigGet(key).catch(() => undefined), was = this.unsent.get(key) ?? (await this.disk.bigGet(this.ns, key));
      if (mine != null && (how === 'add' || same(mine, value))) continue;
      // One that is added keeps its age: the account may have a newer one that cannot be asked for now, and the sheet of a model that was started again since stays one from before.
      await this.bigPut(key, value, how === 'add' && typeof b.at === 'number' ? b.at : undefined);
      undo.push(async () => {
        // Nothing of it has reached the account, which may have a version of its own that could not be asked for. So only this device goes back.
        if (this.unsent.delete(key)) { if (was && !was.sent) this.unsent.set(key, was); await this.disk.bigPut(this.ns, key, was); this.settle(); } else if (mine !== undefined) await (mine === null ? this.bigDelete(key) : this.bigPut(key, mine));
      });
      changed++;
    }
    return { changed, undo: async () => { for (const u of undo.splice(0)) await u(); } };
  }

  // -------------------------------------------------------------- big things

  /** Not in the account yet, the newest version of each. They are kept on the disk as well, unless it refuses. */
  private unsent = new Map<string, Big>();
  /** The versions that are too large for the account. They stay on this device. */
  private tooBig = new Map<string, Big>();
  private bigNow = new Set<string>();
  private bigAt = new Map<string, number>();
  private bigFails = 0;
  private bigTimer: ReturnType<typeof setTimeout> | null = null;

  private bigPath(key: string): string { return `data/users/${this.ns}/lists/${key}`; }
  /** Until the account can be asked, or it is clear that there is none, or so much time has passed. */
  private arrival(ms: number): Promise<void> {
    return new Promise((ok) => {
      const off = this.on('$state', () => { if (this.db || !this.looking) end(); }), t = setTimeout(() => end(), ms), end = () => { clearTimeout(t); off(); ok(); };
      if (this.db) end();
    });
  }
  /** The newest version, wherever it is. Null when there is none. Fails when only the account could say, and it cannot be asked. Whatever is older than `from` does not count, and what is put in next is newer than that, even when `from` comes from a computer whose clock is days ahead. */
  async bigGet(key: string, from = 0): Promise<Json | null> {
    const { ns } = this, first = Math.max(from, this.since), kept = this.unsent.get(key) ?? (await this.disk.bigGet(ns, key)), here = kept && !old(kept.at, first) ? kept : null;
    if (here || from) this.bigAt.set(key, Math.max(here?.at ?? 0, from, this.bigAt.get(key) ?? 0));
    if (this.looking && !this.db) await this.arrival(here ? this.delay.late / 4 : this.delay.late);
    if (!this.account && !this.looking) return here?.value ?? null;
    try {
      if (!this.db) throw { code: 'unavailable' };
      const there = bigOf(await timed(this.db.doc(this.bigPath(key)).get(), here ? this.delay.limit / 4 : this.delay.limit));
      if (there && !old(there.at, first) && there.at > (here?.at ?? -1) && there.at > (this.unsent.get(key)?.at ?? -1)) {
        this.theirs(ns, key, there);
        return there.value;
      }
    } catch { if (!here) throw new Error('The account cannot be reached, and it may have this.'); }
    return here?.value ?? null;
  }
  /** The account has a newer version than this device. */
  private theirs(ns: string, key: string, b: { at: number; value: Json }): void {
    this.unsent.delete(key); this.tooBig.delete(key);
    this.bigAt.set(key, Math.max(b.at, this.bigAt.get(key) ?? 0));
    void this.disk.bigPut(ns, key, { ...b, sent: true });
  }
  /** What is put in next is newer than this. 0 when this page has not seen it yet. */
  bigTime(key: string): number { return this.bigAt.get(key) ?? 0; }
  /** Goes to the disk before anything else happens, because the page may be on its way out. */
  async bigPut(key: string, value: Json, at?: number): Promise<void> {
    const b: Big = { at: at == null ? Math.max(this.tick(), this.since, (this.bigAt.get(key) ?? 0) + 1) : Math.max(at, this.since), value, sent: false };
    this.bigAt.set(key, b.at);
    if (this.account || this.looking) this.unsent.set(key, b);
    if (!(await this.disk.bigPut(this.ns, key, b))) this.noDisk();
    this.settle();
    await this.pump(key);
  }
  /** Deletes it here at once, and in the account as soon as that can be reached. */
  async bigDelete(key: string): Promise<void> {
    if (this.account || this.looking) await this.bigPut(key, null); else await this.disk.bigPut(this.ns, key, null);
  }
  private async sendBig(): Promise<void> {
    if (this.db && this.answered && this.since && this.cells(CONTROL).swept?.[1] !== this.since) await this.sweep();
    await Promise.all([...this.unsent.keys()].map((k) => this.pump(k)));
    this.settle();
  }
  private bigLater(): void { this.bigTimer ??= setTimeout(() => { this.bigTimer = null; void this.sendBig(); }, this.pause(this.bigFails)); }
  /** Sends the newest version of one big thing, one write at a time. */
  private async pump(key: string): Promise<void> {
    if (this.bigNow.has(key)) return; // whoever is sending it looks again when that is done
    this.bigNow.add(key);
    try {
      for (let b = this.unsent.get(key); b && this.db && this.answered && this.tooBig.get(key) !== b; b = this.unsent.get(key)) { await this.sendOne(this.db, key, b); this.bigFails = 0; }
    } catch (e) {
      const code = codeOf(e);
      if (NO.has(code)) this.lost({ code }); else { this.bigFails = FULL.has(code) ? Math.max(6, this.bigFails + 1) : this.bigFails + 1; this.bigLater(); }
    } finally { this.bigNow.delete(key); this.settle(); }
  }
  /** Looks first: a computer that was away for a day does not put its old sheet over the one of this morning. */
  private async sendOne(db: Db, key: string, b: Big): Promise<void> {
    const { ns } = this, doc = db.doc(this.bigPath(key)), mine = (): boolean => this.unsent.get(key) === b && ns === this.ns;
    if (old(b.at, this.since)) { if (mine()) this.unsent.delete(key); return; }
    if (b.value !== null && new Blob([JSON.stringify(b.value)]).size > LARGEST) { this.tooBig.set(key, b); return; }
    const there = bigOf(await timed(doc.get(), this.delay.limit));
    if (!mine()) return;
    if (there && !old(there.at, this.since) && there.at > b.at) { this.theirs(ns, key, there); return; }
    try { if (b.value !== null) await timed(doc.set({ at: b.at, value: b.value }), this.delay.limit); else if (there) await timed(doc.delete(), this.delay.limit); } catch (e) {
      if (codeOf(e) !== 'invalid_argument') throw e;
      this.tooBig.set(key, b);
      return;
    }
    this.tooBig.delete(key);
    // Somebody started over while this was on its way: it has arrived after everything else was taken out.
    if (b.value !== null && old(b.at, this.since)) { await timed(doc.delete(), this.delay.limit); return; }
    if (!mine()) return;
    this.unsent.delete(key);
    await this.disk.bigPut(ns, key, b.value === null ? null : { ...b, sent: true });
  }
}

export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

// ------------------------------------------------------------------------------------------------ the shapes screens use

/** Anything a screen can watch. `use()` from src/ui/hooks redraws when it changes. */
export interface Source<T> { get(): T; on(f: () => void): () => void }

export interface Rec<T extends object> extends Source<T> { set(patch: Partial<T>): void; /** For before the account has answered: anything it holds wins. */ guess(patch: Partial<T>): void; /** For what changed while nobody did anything: whatever somebody did elsewhere since wins. */ drift(patch: Partial<T>): void; /** Has this field ever been set? */ has(k: keyof T): boolean }
export interface Shelf<T extends object> extends Source<ReadonlyMap<string, T>> {
  all(): (T & { id: string })[];
  one(id: string): T | undefined;
  put(id: string, x: T): void;
  patch(id: string, p: Partial<T>): void;
  /** Returns a way to put it back. */
  remove(id: string): () => void;
}
export interface Journal<T> extends Source<readonly Entry<T>[]> { add(x: T, at?: number): string; /** Takes one entry back. */ undo(id: string, day: Day): void; days(): Day[] }
export interface Entry<T> { id: string; at: number; x: T }
export interface Drawer<T> { /** One that is older than `from` counts as none. */ get(id: string, from?: number): Promise<T | null>; /** What is put in next is newer than this. */ time(id: string): number; put(id: string, x: T): Promise<void>; remove(id: string): Promise<void> }

export function kit(store: Store) {
  /** Caches what is built from a document's cells, so a redraw with nothing new costs nothing. */
  const derived = <T>(name: string, make: (c: Cells) => T): (() => T) => { let from: Cells | null = null, val: T; return () => { const c = store.cells(name); if (c !== from) { from = c; val = make(c); } return val; }; };

  function record<T extends object>(name: string, defaults: T): Rec<T> {
    const get = derived(name, (c) => { const o = { ...defaults } as Record<string, unknown>; for (const k in c) if (c[k][1] !== null) o[k] = c[k][1]; return Object.freeze(o) as T; });
    return { get, set: (p) => store.write(name, p as Record<string, Json>), guess: (p) => store.write(name, p as Record<string, Json>, 'guess'), drift: (p) => store.write(name, p as Record<string, Json>, 'itself'), on: (f) => store.on(name, f), has: (k) => !!store.cells(name)[k as string] };
  }

  function shelf<T extends object>(name: string): Shelf<T> {
    const get = derived(name, (c) => new Map(Object.entries(c).filter(([, v]) => v[1] !== null).map(([k, v]) => [k, v[1] as T])));
    return {
      get, on: (f) => store.on(name, f),
      all: () => [...get()].map(([id, x]) => ({ ...x, id })),
      one: (id) => get().get(id),
      put: (id, x) => store.write(name, { [id]: x as Json }),
      patch: (id, p) => { const was = get().get(id); if (was) store.write(name, { [id]: { ...was, ...p } as Json }); },
      remove: (id) => { const was = get().get(id); store.write(name, { [id]: null }); return () => { if (was) store.write(name, { [id]: was as Json }); }; },
    };
  }

  /** Old versions saved a whole story under its id. Keep it as the base and merge edits field by field. */
  function parts<T extends object>(name: string): Shelf<T> {
    const get = derived(name, cells => {
      const rows = new Map<string, T>();
      for (const [id, [, value]] of Object.entries(cells)) if (!id.startsWith('~') && isBag(value)) rows.set(id, { ...value } as T);
      for (const [key, [, value]] of Object.entries(cells)) {
        if (!key.startsWith('~') || value === null) continue;
        const cut = key.lastIndexOf(':'), id = key.slice(1, cut), row = rows.get(id), field = key.slice(cut + 1);
        if (row && cut > 1 && field !== '__proto__') rows.set(id, { ...row, [field]: value });
      }
      return rows;
    });
    const replace = (id: string, value: T | null) => {
      const patch: Record<string, Json> = { [id]: value as Json };
      for (const k in store.cells(name)) if (k.startsWith('~' + id + ':')) patch[k] = null;
      store.write(name, patch);
    };
    return {
      get, on: f => store.on(name, f), all: () => [...get()].map(([id, x]) => ({ ...x, id })),
      one: id => get().get(id), put: replace,
      patch(id, p) {
        if (get().has(id)) store.write(name, Object.fromEntries(Object.entries(p).map(([k, v]) => ['~' + id + ':' + k, v as Json])));
      },
      remove(id) { const was = get().get(id); replace(id, null); return () => { if (was) replace(id, was); }; },
    };
  }

  /** One document a day, more when a day is very full: a document can hold 256 KB. */
  function journal<T>(prefix: string, perDoc = 1200): Journal<T> {
    const caches = new Map<string, () => Entry<T>[]>();
    let last: readonly Entry<T>[] = [], stamp: Cells[] = [];
    const docNames = () => store.names(prefix + '-');
    const read = (n: string): Entry<T>[] => {
      let f = caches.get(n);
      if (!f) caches.set(n, (f = derived(n, (c) => Object.entries(c).filter(([, v]) => v[1] !== null).map(([id, v]) => ({ id, at: parseInt(id.split('.')[0], 36), x: v[1] as T })))));
      return f();
    };
    return {
      get() {
        const names = docNames(), now = names.map((n) => store.cells(n));
        if (now.length !== stamp.length || now.some((c, i) => c !== stamp[i])) { stamp = now; last = names.flatMap(read).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)); }
        return last;
      },
      on: (f) => store.on(prefix + '-*', f),
      add(x, at = Date.now()) {
        const day = at > Date.now() - 1000 ? today() : dayFrom(at);
        let part = 1, name = `${prefix}-${day}`;
        while (Object.keys(store.cells(name)).length >= perDoc) name = `${prefix}-${day}.${++part}`;
        const id = `${at.toString(36)}.${Math.random().toString(36).slice(2, 6)}`;
        store.write(name, { [id]: x as Json });
        return id;
      },
      undo(id, day) { for (const n of docNames()) if (n.startsWith(`${prefix}-${day}`) && store.cells(n)[id]) store.write(n, { [id]: null }); },
      days: () => [...new Set(docNames().map((n) => n.slice(prefix.length + 1, prefix.length + 11)))],
    };
  }

  function drawer<T>(name: DrawerName): Drawer<T> {
    return { get: (id, from) => store.bigGet(`${name}/${id}`, from) as Promise<T | null>, time: (id) => store.bigTime(`${name}/${id}`), put: (id, x) => store.bigPut(`${name}/${id}`, x as Json), remove: (id) => store.bigDelete(`${name}/${id}`) };
  }
  return { record, shelf, parts, journal, drawer };
}
