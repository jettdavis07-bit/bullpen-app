/**
 * Checks the numbers in written answers. Work the figure out in code, then ask whether the text says it.
 *
 *   says(questions, 'acct.da-02', { short: ['$7.5m', '$2.5m'], full: ['$2.5m'] });
 *   says(questions, 'acct.da-02', { short: [$(10 * 0.75), $(10 * 0.25)] });      // better: from the sum itself
 */
import { expect } from 'vitest';
import type { Question } from '~/core/exercise';
import { text } from '~/core/rich';

type Part = 'ask' | 'short' | 'full' | 'trap' | 'points' | 'follow' | 'options';
export function partOf(q: Question, part: Part): string {
  const v = part === 'points' ? q.points.map((p) => p.text) : part === 'follow' ? (q.follow ?? []).flatMap((f) => [f.ask, f.answer]) : part === 'options' ? (q.options ?? []).flatMap((o) => [o.text, o.why ?? '']) : [q[part] ?? ''];
  return v.map((s) => text(s)).join('\n').replace(/\u2212/g, '-');
}
export function says(all: readonly Question[], id: string, want: Partial<Record<Part, (string | number)[]>>): void {
  const q = all.find((x) => x.id === id);
  if (!q) throw new Error(`There is no question ${id}`);
  for (const [part, xs] of Object.entries(want) as [Part, (string | number)[]][]) for (const x of xs) expect(partOf(q, part), `${id} ${part} should say ${x}`).toContain(String(x));
}
