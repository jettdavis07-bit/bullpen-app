/** A pretend account storage: one server, any number of devices, each of which can lose its connection. */
import type { Db, DbError, DocSnap, QuerySnap } from '~/core/platform';

export class Account {
  docs = new Map<string, Record<string, unknown>>();
  writes = 0;
  private ears = new Set<(path: string | null) => void>();
  device(o: { online?: boolean; cached?: boolean } = {}): Db & { online: boolean; refuse: string | null; wake(): void } {
    const self = this;
    const snap = (path: string, body: Record<string, unknown> | undefined): DocSnap => ({ id: path.split('/').pop()!, exists: !!body, data: () => body, metadata: { fromCache: false, hasPendingWrites: false } });
    const dev = {
      online: o.online ?? true,
      refuse: null as string | null,
      wake: () => {},
      doc: (path: string) => ({
        async get() { if (!dev.online) throw { code: 'unavailable' }; return snap(path, self.docs.get(path)); },
        async set(data: Record<string, unknown>) {
          await Promise.resolve();
          if (dev.refuse) throw { code: dev.refuse } satisfies DbError;
          if (!dev.online) throw { code: 'unavailable' } satisfies DbError;
          if (JSON.stringify(data).length > 256 * 1024) throw { code: 'invalid_argument' };
          self.docs.set(path, JSON.parse(JSON.stringify(data)));
          self.writes++;
          for (const e of [...self.ears]) e(path);
        },
        async delete() { self.docs.delete(path); for (const e of [...self.ears]) e(path); },
      }),
      collection: (col: string) => ({
        doc: (id?: string) => dev.doc(`${col}/${id ?? Math.random().toString(36).slice(2)}`),
        async get() { return all([]); },
        onSnapshot(next: (s: QuerySnap) => void) {
          let seen = new Map<string, Record<string, unknown>>();
          const send = () => {
            if (!dev.online) return;
            const now = inside(), changes: { type: 'added' | 'modified' | 'removed'; doc: DocSnap }[] = [];
            for (const [p, b] of now) if (seen.get(p) !== b) changes.push({ type: seen.has(p) ? 'modified' : 'added', doc: snap(p, b) });
            for (const [p, b] of seen) if (!now.has(p)) changes.push({ type: 'removed', doc: snap(p, b) });
            seen = now;
            next(all(changes));
          };
          const hear = () => queueMicrotask(send);
          self.ears.add(hear); dev.wake = send; hear();
          return () => void self.ears.delete(hear);
        },
      }),
    };
    const inside = () => new Map([...self.docs].filter(([p]) => p.startsWith('data/users/') && p.split('/').length === 4));
    const all = (changes: { type: 'added' | 'modified' | 'removed'; doc: DocSnap }[]): QuerySnap => ({ docs: [...inside()].map(([p, b]) => snap(p, b)), docChanges: () => changes, metadata: { fromCache: false, hasPendingWrites: false } });
    return dev;
  }
}
export const settle = (ms = 0): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
