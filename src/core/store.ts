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
 */
import type { Db, DbError, QuerySnap } from './platform';
import { today, type Day } from './time';

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
export type Cell = readonly [at: number, value: Json];
export type Cells = Readonly<Record<string, Cell>>;

/** Newest wins. On a tie the larger text wins, so every device picks the same one. */
const beats = (a: Cell, b: Cell): boolean => a[0] > b[0] || (a[0] === b[0] && a !== b && JSON.stringify(a[1]) > JSON.stringify(b[1]));
/** Merges `more` into `base`. Returns `base` itself when nothing in `more` is newer. `since` drops cells from before "start over". */
export function merge(base: Cells, more: Cells, since = 0): Cells {
  let out: Record<string, Cell> | null = null;
  for (const k in more) {
    const c = more[k];
    if (!Array.isArray(c) || c.length !== 2 || typeof c[0] !== 'number' || c[0] < since) continue;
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
  who(): Promise<string | null>;
  setWho(id: string): Promise<void>;
  load(ns: string): Promise<Record<string, Cells>>;
  save(ns: string, name: string, cells: Cells): Promise<void>;
  wipe(ns: string): Promise<void>;
  bigGet(ns: string, key: string): Promise<Big | null>;
  bigPut(ns: string, key: string, v: Big | null): Promise<void>;
  bigUnsent(ns: string): Promise<[string, Big][]>;
}
export interface Big { at: number; value: Json; sent: boolean }

export function memoryDisk(): Disk {
  let id: string | null = null;
  const docs = new Map<string, Cells>(), big = new Map<string, Big>();
  return {
    who: async () => id,
    setWho: async (x) => { id = x; },
    load: async (ns) => Object.fromEntries([...docs].filter(([k]) => k.startsWith(ns + '/')).map(([k, v]) => [k.slice(ns.length + 1), v])),
    save: async (ns, name, cells) => void docs.set(`${ns}/${name}`, cells),
    wipe: async (ns) => { for (const m of [docs, big]) for (const k of [...m.keys()]) if (k.startsWith(ns + '/')) m.delete(k); },
    bigGet: async (ns, key) => big.get(`${ns}/${key}`) ?? null,
    bigPut: async (ns, key, v) => { if (v) big.set(`${ns}/${key}`, v); else big.delete(`${ns}/${key}`); },
    bigUnsent: async (ns) => [...big].filter(([k, v]) => k.startsWith(ns + '/') && !v.sent).map(([k, v]) => [k.slice(ns.length + 1), v]),
  };
}

/** IndexedDB. If the browser refuses it, memory: the account copy still holds everything. */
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
  } catch { return memoryDisk(); }
  const run = <T>(store: string, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> =>
    new Promise((ok) => { try { const r = f(db.transaction(store, mode).objectStore(store)); r.onsuccess = () => ok(r.result); r.onerror = () => ok(undefined); } catch { ok(undefined); } });
  const range = (ns: string) => IDBKeyRange.bound(ns + '/', ns + '/\uffff');
  const pairs = async <T>(store: string, ns: string): Promise<[string, T][]> => {
    const [k, v] = await Promise.all([run(store, 'readonly', (s) => s.getAllKeys(range(ns))), run(store, 'readonly', (s) => s.getAll(range(ns)))]);
    return (k ?? []).map((x, i) => [String(x).slice(ns.length + 1), (v as T[])[i]]);
  };
  return {
    who: async () => ((await run('meta', 'readonly', (s) => s.get('who'))) as string | undefined) ?? null,
    setWho: async (id) => void (await run('meta', 'readwrite', (s) => s.put(id, 'who'))),
    load: async (ns) => Object.fromEntries(await pairs<Cells>('docs', ns)),
    save: async (ns, n, cells) => void (await run('docs', 'readwrite', (s) => s.put(cells, `${ns}/${n}`))),
    wipe: async (ns) => { await run('docs', 'readwrite', (s) => s.delete(range(ns))); await run('big', 'readwrite', (s) => s.delete(range(ns))); },
    bigGet: async (ns, key) => ((await run('big', 'readonly', (s) => s.get(`${ns}/${key}`))) as Big | undefined) ?? null,
    bigPut: async (ns, key, v) => void (await run('big', 'readwrite', (s) => (v ? s.put(v, `${ns}/${key}`) : s.delete(`${ns}/${key}`)) as IDBRequest)),
    bigUnsent: async (ns) => (await pairs<Big>('big', ns)).filter(([, v]) => !v.sent),
  };
}

// ------------------------------------------------------------------------------------------------ the store

/**
 * starting  still reading what is here
 * local     kept on this device only: there is no account storage in this view, or it refused
 * joining   reading the account copy; nothing is sent until it has answered
 * saving    changes are on their way to the account
 * saved     the account has everything
 * stuck     the account could not take the last change; it is safe here and will be tried again
 */
export type SyncState = 'starting' | 'local' | 'joining' | 'saving' | 'saved' | 'stuck';

const CONTROL = 'control'; // holds the time of the last "start over"
const NONE: Cells = Object.freeze({});

export class Store {
  private docs = new Map<string, Cells>();
  private server = new Map<string, Cells>();
  private listeners = new Map<string, Set<() => void>>();
  private changed = new Set<string>();
  private toDisk = new Set<string>();
  private toServer = new Set<string>();
  private inFlight = new Set<string>();
  private diskTimer: ReturnType<typeof setTimeout> | null = null;
  private serverTimer: ReturnType<typeof setTimeout> | null = null;
  private notifyQueued = false;
  private clock = 0;
  private ns = 'local';
  private db: Db | null = null;
  private answered = false;
  private fails = 0;
  private stop: (() => void) | null = null;
  private stateNow: SyncState = 'starting';
  private opened = false;

  constructor(private disk: Disk = memoryDisk(), private delay = { disk: 120, server: 1500 }) {}
  /** Before `open()`: where to keep copies. The app starts with memory until the browser's own storage has answered. */
  useDisk(d: Disk): void { this.disk = d; }

  // -------------------------------------------------------------- reading and writing cells

  cells(name: string): Cells { return this.docs.get(name) ?? NONE; }
  names(prefix = ''): string[] { return [...this.docs.keys()].filter((n) => n.startsWith(prefix)).sort(); }
  /** A time later than anything seen, so an edit always beats what it was based on, even with a wrong clock. */
  private tick(): number { return (this.clock = Math.max(Date.now(), this.clock + 1)); }

  write(name: string, patch: Record<string, Json | undefined>): void {
    const at = this.tick(), have = this.cells(name), next: Record<string, Cell> = { ...have };
    let any = false;
    for (const k in patch) {
      const v = patch[k] ?? null, was = have[k];
      if (was ? same(was[1], v) : v === null) continue;
      next[k] = [at, v]; any = true;
    }
    if (!any) return;
    this.docs.set(name, next);
    this.touch(name);
    this.keep(name);
    this.toServer.add(name);
    this.queueServer();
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
  get state(): SyncState { return this.stateNow; }
  /** Has the copy on this device been read? Until then, an empty shelf means nothing. */
  get isOpen(): boolean { return this.opened; }
  /** Has the account answered at least once this visit? */
  get isJoined(): boolean { return this.answered; }

  // -------------------------------------------------------------- this device

  async open(): Promise<void> {
    this.ns = (await this.disk.who()) ?? 'local';
    this.take(await this.disk.load(this.ns), false);
    this.opened = true;
    this.touch('$open');
    if (this.stateNow === 'starting') this.setState('local');
  }
  private take(docs: Record<string, Cells>, keep: boolean): void {
    const control = docs[CONTROL];
    if (control) this.absorb(CONTROL, control, keep);
    for (const n in docs) if (n !== CONTROL) this.absorb(n, docs[n], keep);
  }
  private get since(): number { const v = this.cells(CONTROL).from?.[1]; return typeof v === 'number' ? v : 0; }
  private absorb(name: string, cells: Cells, keep = true): void {
    if (!cells || typeof cells !== 'object') return;
    const have = this.cells(name), since = name === CONTROL ? 0 : this.since, next = merge(have, cells, since);
    if (next === have) return;
    const horizon = Date.now() + 86_400_000; // a clock more than a day fast does not get to set ours
    for (const k in cells) { const at = cells[k]?.[0]; if (typeof at === 'number' && at > this.clock && at < horizon) this.clock = at; }
    this.docs.set(name, next);
    this.touch(name);
    if (keep) this.keep(name);
    if (name === CONTROL) this.forgetBefore(this.since);
  }
  private forgetBefore(t: number): void {
    for (const [n, c] of this.docs) {
      if (n === CONTROL) continue;
      const left = Object.fromEntries(Object.entries(c).filter(([, v]) => v[0] >= t));
      if (Object.keys(left).length !== Object.keys(c).length) { this.docs.set(n, left); this.touch(n); this.keep(n); this.toServer.add(n); }
    }
    this.queueServer();
  }
  private keep(name: string): void {
    this.toDisk.add(name);
    this.diskTimer ??= setTimeout(() => void this.flushDisk(), this.delay.disk);
  }
  async flushDisk(): Promise<void> {
    if (this.diskTimer) clearTimeout(this.diskTimer);
    this.diskTimer = null;
    const names = [...this.toDisk];
    this.toDisk.clear();
    await Promise.all(names.map((n) => this.disk.save(this.ns, n, this.cells(n))));
  }

  // -------------------------------------------------------------- the account

  private path(name: string): string { return `data/users/${this.ns}/${name}`; }

  /** Joins this device to the account's copy. Reads first; sends only once the account has answered. */
  async join(db: Db | null, uid: string | null): Promise<void> {
    if (!db || !uid) { this.setState('local'); return; }
    if (this.ns !== uid) {
      await this.flushDisk();
      if (this.ns === 'local') {
        // Work done before the account was known moves in with it.
        for (const [k, b] of await this.disk.bigUnsent('local')) await this.disk.bigPut(uid, k, b);
        await this.disk.wipe('local');
      } else { for (const n of this.docs.keys()) this.touch(n); this.docs.clear(); }
      this.ns = uid;
      await this.disk.setWho(uid);
      this.take(await this.disk.load(uid), false);
      for (const n of this.docs.keys()) this.keep(n);
    }
    this.db = db;
    this.setState('joining');
    this.stop?.();
    this.stop = db.collection(`data/users/${uid}`).onSnapshot((s) => this.hear(s), (e) => this.lost(e));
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
    this.answered = true;
    for (const d of s.docs) if (!d.metadata.hasPendingWrites) { const b = d.data() as { c?: Cells } | undefined; if (b?.c) this.server.set(d.id, b.c); }
    for (const [n, c] of this.docs) if (ahead(c, this.server.get(n))) this.toServer.add(n);
    this.touch('$state');
    if (this.toServer.size) this.queueServer(); else this.setState('saved');
    void this.sendBig();
  }
  private lost(e: DbError): void { this.db = null; this.answered = false; this.setState(e?.code === 'unavailable' ? 'stuck' : 'local'); }

  private queueServer(wait = this.delay.server): void {
    if (!this.db || !this.answered) return;
    if (this.toServer.size) this.setState(this.fails ? 'stuck' : 'saving');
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
      if (!ahead(cells, this.server.get(n)) && !this.stale(n)) return;
      this.inFlight.add(n);
      try { await db.doc(this.path(n)).set({ v: 1, c: cells as unknown as Json }); this.server.set(n, cells); this.fails = 0; } catch (e) {
        const code = (e as DbError)?.code;
        this.toServer.add(n);
        if (code === 'revoked' || code === 'not_granted' || code === 'capability_disabled' || code === 'invalid_argument') { this.lost({ code }); return; }
        this.fails++;
      } finally { this.inFlight.delete(n); }
    }));
    if (!this.db) return;
    if (this.toServer.size) this.queueServer(Math.min(60_000, this.delay.server * 2 ** Math.min(6, this.fails)));
    else if (!this.inFlight.size) this.setState('saved');
  }
  /** After "start over", the account may still hold cells from before it. */
  private stale(n: string): boolean { const s = this.server.get(n), t = this.since; return !!s && n !== CONTROL && Object.values(s).some((c) => c[0] < t); }
  /** Everything out now: the page is about to go away. */
  async flush(): Promise<void> { await this.flushDisk(); await this.flushServer(); }

  /** Forget everything, here and on every other device, however old its copy. */
  async startOver(): Promise<void> {
    const t = this.tick();
    this.docs.set(CONTROL, { from: [t, t] });
    this.touch(CONTROL); this.keep(CONTROL); this.toServer.add(CONTROL);
    this.forgetBefore(t);
    await this.flush();
  }

  /** One file with everything in it, and the way back. */
  dump(): { app: 'bullpen'; v: 1; at: string; docs: Record<string, Cells> } { return { app: 'bullpen', v: 1, at: new Date().toISOString(), docs: Object.fromEntries(this.docs) }; }
  restore(file: unknown): number {
    const f = file as { app?: string; docs?: Record<string, Cells> };
    if (f?.app !== 'bullpen' || !f.docs || typeof f.docs !== 'object') throw new Error('That is not a Bullpen backup.');
    let n = 0;
    for (const name in f.docs) {
      if (name === CONTROL) continue;
      const have = this.cells(name), next = merge(have, f.docs[name]);
      if (next === have) continue;
      // Written now, so that they also beat a "start over" that came after the backup was made.
      const fresh: Record<string, Json> = {};
      for (const k in next) if (next[k] !== have[k]) { fresh[k] = next[k][1]; n++; }
      this.write(name, fresh);
    }
    return n;
  }

  // -------------------------------------------------------------- big things

  private bigPath(key: string): string { return `data/users/${this.ns}/lists/${key}`; }
  async bigGet(key: string): Promise<Json | null> {
    const here = await this.disk.bigGet(this.ns, key);
    if (here && !here.sent) return here.value;
    if (this.db) try {
      const s = await this.db.doc(this.bigPath(key)).get(), d = s.exists ? (s.data() as { at?: number; value?: Json }) : null;
      if (d && (d.at ?? 0) >= (here?.at ?? 0)) { await this.disk.bigPut(this.ns, key, { at: d.at ?? 0, value: d.value ?? null, sent: true }); return d.value ?? null; }
    } catch { /* what is on this device will do */ }
    return here?.value ?? null;
  }
  async bigPut(key: string, value: Json): Promise<void> {
    const b: Big = { at: this.tick(), value, sent: false };
    await this.disk.bigPut(this.ns, key, b);
    await this.sendOne(key, b);
  }
  async bigDelete(key: string): Promise<void> {
    await this.disk.bigPut(this.ns, key, null);
    try { await this.db?.doc(this.bigPath(key)).delete(); } catch { /* its entry on the shelf is gone, so nobody will look for it */ }
  }
  private async sendOne(key: string, b: Big): Promise<void> {
    if (!this.db || !this.answered) return;
    try { await this.db.doc(this.bigPath(key)).set({ at: b.at, value: b.value }); const cur = await this.disk.bigGet(this.ns, key); if (cur?.at === b.at) await this.disk.bigPut(this.ns, key, { ...b, sent: true }); } catch { /* sent again next time */ }
  }
  private sending = false;
  private async sendBig(): Promise<void> {
    if (this.sending) return;
    this.sending = true;
    try { for (const [k, b] of await this.disk.bigUnsent(this.ns)) await this.sendOne(k, b); } finally { this.sending = false; }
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

export interface Rec<T extends object> extends Source<T> { set(patch: Partial<T>): void; /** Has this field ever been set? */ has(k: keyof T): boolean }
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
export interface Drawer<T> { get(id: string): Promise<T | null>; put(id: string, x: T): Promise<void>; remove(id: string): Promise<void> }

export function kit(store: Store) {
  /** Caches what is built from a document's cells, so a redraw with nothing new costs nothing. */
  const derived = <T>(name: string, make: (c: Cells) => T): (() => T) => { let from: Cells | null = null, val: T; return () => { const c = store.cells(name); if (c !== from) { from = c; val = make(c); } return val; }; };

  function record<T extends object>(name: string, defaults: T): Rec<T> {
    const get = derived(name, (c) => { const o = { ...defaults } as Record<string, unknown>; for (const k in c) if (c[k][1] !== null) o[k] = c[k][1]; return Object.freeze(o) as T; });
    return { get, set: (p) => store.write(name, p as Record<string, Json>), on: (f) => store.on(name, f), has: (k) => !!store.cells(name)[k as string] };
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

  function drawer<T>(name: string): Drawer<T> {
    return { get: (id) => store.bigGet(`${name}/${id}`) as Promise<T | null>, put: (id, x) => store.bigPut(`${name}/${id}`, x as Json), remove: (id) => store.bigDelete(`${name}/${id}`) };
  }
  return { record, shelf, journal, drawer };
}
const dayFrom = (at: number): Day => { const d = new Date(at - 4 * 3_600_000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
