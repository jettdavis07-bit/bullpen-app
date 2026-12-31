/** A pretend account storage: one server, any number of devices, each of which can lose its connection. */
import type { Db, DbError, DocSnap, QuerySnap } from '~/core/platform';

type Body = Record<string, unknown>;
type Change = { type: 'added' | 'modified' | 'removed'; doc: DocSnap };
export interface Device extends Db {
  online: boolean;
  /** Every write is refused with this code. */
  refuse: string | null;
  /** Paths whose writes neither arrive nor fail. */
  hangs: ((path: string) => boolean) | null;
  /** Reads and writes that were started and never came back. */
  hung: number;
  /** Whoever listens to this device's snapshots hears the state of things. */
  wake(): void;
  /** The listener ends with an error, as it does when the connection is given up. New ones can be refused as well. */
  cut(code: string, o?: { stays?: boolean }): void;
  /** Lets new listeners in again after a cut that stayed. */
  mend(): void;
  /** How many times somebody started to listen. */
  listens: number;
}

const within = (col: string, path: string): boolean => path.startsWith(col + '/') && path.split('/').length === col.split('/').length + 1;

export class Account {
  docs = new Map<string, Body>();
  writes = 0;
  /** Every path that was written or deleted, in order. */
  log: string[] = [];
  private ears = new Set<() => void>();
  device(o: { online?: boolean } = {}): Device {
    const self = this, stop = new Set<(e: DbError) => void>();
    let closed: string | null = null;
    const snap = (path: string, body: Body | undefined): DocSnap => ({ id: path.split('/').pop()!, exists: !!body, data: () => body, metadata: { fromCache: false, hasPendingWrites: false } });
    const inside = (col: string) => new Map([...self.docs].filter(([p]) => within(col, p)));
    const all = (col: string, changes: Change[]): QuerySnap => ({ docs: [...inside(col)].map(([p, b]) => snap(p, b)), docChanges: () => changes, metadata: { fromCache: false, hasPendingWrites: false } });
    const pass = async (path: string, writes: boolean): Promise<void> => {
      await Promise.resolve();
      if (dev.hangs?.(path)) { dev.hung++; await new Promise(() => {}); }
      if (writes && dev.refuse) throw { code: dev.refuse } satisfies DbError;
      if (!dev.online || closed) throw { code: closed ?? 'unavailable' } satisfies DbError;
    };
    const tell = () => { for (const e of [...self.ears]) e(); };
    const dev: Device = {
      online: o.online ?? true, refuse: null, hangs: null, hung: 0, listens: 0,
      wake: () => {},
      cut: (code, c = {}) => { if (c.stays) closed = code; for (const f of [...stop]) f({ code }); },
      mend: () => { closed = null; },
      doc: (path) => ({
        async get() { await pass(path, false); return snap(path, self.docs.get(path)); },
        async set(data) {
          await pass(path, true);
          if (JSON.stringify(data).length > 256 * 1024) throw { code: 'invalid_argument' };
          self.docs.set(path, JSON.parse(JSON.stringify(data)));
          self.writes++; self.log.push(path);
          tell();
        },
        async delete() { await pass(path, true); self.docs.delete(path); self.log.push(path); tell(); },
      }),
      collection: (col) => ({
        doc: (id) => dev.doc(`${col}/${id ?? Math.random().toString(36).slice(2)}`),
        async get() { await pass(col, false); return all(col, []); },
        onSnapshot(next, error) {
          dev.listens++;
          let seen = new Map<string, Body>(), on = true;
          const send = () => {
            if (!on || !dev.online) return;
            const now = inside(col), changes: Change[] = [];
            for (const [p, b] of now) if (seen.get(p) !== b) changes.push({ type: seen.has(p) ? 'modified' : 'added', doc: snap(p, b) });
            for (const [p, b] of seen) if (!now.has(p)) changes.push({ type: 'removed', doc: snap(p, b) });
            seen = now;
            next(all(col, changes));
          };
          const hear = () => queueMicrotask(send), off = () => { on = false; self.ears.delete(hear); stop.delete(fail); }, fail = (e: DbError) => { off(); error?.(e); };
          if (closed) { const code = closed; queueMicrotask(() => error?.({ code })); return () => {}; }
          self.ears.add(hear); stop.add(fail); dev.wake = send; hear();
          return off;
        },
      }),
    };
    return dev;
  }
}
export const settle = (ms = 0): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
