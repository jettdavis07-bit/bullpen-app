/** What every kind of answer area gets. */
import type { Response, Verdict } from '~/core/check';
import type { Draft, TaskKind } from '~/core/exercise';

export type TaskOf<K extends TaskKind> = Extract<Draft, { kind: K }>;
export type ResponseOf<K extends TaskKind> = Extract<Response, { kind: K }>;

export interface AnswerProps<K extends TaskKind> {
  task: TaskOf<K>;
  value: ResponseOf<K>;
  onChange(v: ResponseOf<K>): void;
  /** Set once checked: the area draws the marks and stops taking input. */
  verdict: Verdict | null;
  /** The person is finished: Enter on the last cell, or time ran out. */
  onSubmit(): void;
  /** Moves on to the button without pressing it. */
  onLast(): void;
  /** For shuffles, so that nothing moves when the page redraws. */
  seed: number;
}

/** The empty answer to start from. */
export function blank(t: Draft): Response {
  switch (t.kind) {
    case 'number': case 'flow': case 'grid': return { kind: t.kind, values: {} };
    case 'choice': return { kind: 'choice', picked: [] };
    case 'order': return { kind: 'order', order: [] };
    case 'match': return { kind: 'match', picks: t.pairs.map(() => null) };
    case 'sort': return { kind: 'sort', bins: t.cards.map(() => null) };
    case 'recall': return { kind: 'recall', text: '', hit: [] };
    case 'estimate': case 'word': return { kind: t.kind, value: '' };
    case 'rapid': return { kind: 'rapid', values: [], ms: [] };
  }
}

/** Is there enough of an answer to check? */
export function ready(t: Draft, r: Response): boolean {
  switch (r.kind) {
    case 'number': return t.kind === 'number' && t.fields.every((f) => r.values[f.id]?.trim());
    case 'grid': return t.kind === 'grid' && Object.values(r.values).filter((v) => v.trim()).length >= t.rows.flatMap((x) => x.cells).filter((c) => typeof c === 'object' && 'ask' in c).length;
    case 'flow': return Object.values(r.values).some((v) => v.trim());
    case 'choice': return r.picked.length > 0;
    case 'order': return true;
    case 'match': return r.picks.every((p) => p != null);
    case 'sort': return r.bins.every((b) => b != null);
    case 'recall': return true;
    case 'estimate': case 'word': return !!r.value.trim();
    case 'rapid': return true;
  }
}
