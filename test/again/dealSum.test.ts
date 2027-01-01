/** asked-1 again: the sum in "What a finding costs" against what the final bids really take off, in every deal, for every way of telling and every way of conceding. */
import { describe, expect, it } from 'vitest';
import { roundTo } from '~/core/num';
import { text as plain } from '~/core/rich';
import { engine } from '~/deals/engine';
import { inFinals, inLetters, overOf, snagKnown, spanOf } from '~/deals/engine/market';
import type { Spec, State } from '~/deals/engine/model';
import { copy } from '~/deals/engine/run';
import type { Scene } from '~/deals/types';
import { MANDATES, through } from '../deals/engine/play';

const specs: readonly Spec[] = [...(MANDATES as readonly Spec[]), ...Array.from({ length: 30 }, (_, i) => engine.fresh(i + 1) as Spec)];
const fields = (scene: Scene): Record<string, number> => { if (scene.ask.kind !== 'task' || scene.ask.task.kind !== 'number') throw new Error('no sum'); return Object.fromEntries(scene.ask.task.fields.map((f) => [f.id, f.answer])); };

interface Seen { id: string; spoke: string; how: string; sum: Record<string, number>; bids: number; rows: string[]; lines: string; prompt: string; alone: boolean; m: number }
/** What the finals take off against the letters for the same buyer on the same day, when nobody wonders and nobody has heard: the add-backs that fell in the scene before are taken out again. */
function off(s: State): number {
  const q: State = { ...copy(s), doubt: 0, leaked: false, spec: { ...s.spec, market: undefined } };
  const x = { ...q.suits.find((y) => y.limit > 0)!, floor: q.base.worth.ev, limit: q.base.worth.ev };
  const first = spanOf(q, x, inLetters(q), true).floor, last = spanOf(q, x, inFinals(q), false).floor;
  return first - last - overOf(q) * q.base.multiple;
}
function all(one: boolean): Seen[] {
  const seen: Seen[] = [];
  for (const spec of specs) for (const spoke of ['early', 'asked', 'never']) for (const how of ['hold', 'split', 'give']) for (const seed of [1, 2]) {
    let n = 0;
    through({ ...spec, trust: 90 } as Spec, seed, { 'papers.snag': [spoke], 'meet.found': [how], ...(one ? { 'bids.invite': (s: State) => [s.suits.find((x) => x.state === 'bidding')!.id] } : {}) }, (scene, s) => {
      if (scene.id !== 'meet.price') return;
      n++;
      const t = scene.ask.kind === 'task' ? scene.ask.task : null, show = t?.show?.[0];
      seen.push({ id: spec.id, spoke, how, sum: fields(scene), bids: off(s), rows: show?.type === 'facts' ? show.items.map((i) => `${plain(i.label)} ${i.value}`) : [], lines: scene.lines.map((l) => plain(l.text)).join(' | '), prompt: plain(t!.prompt), alone: s.suits.filter((x) => x.state === 'visiting').length === 1, m: s.base.multiple });
    });
    if (!n) seen.push({ id: spec.id, spoke, how, sum: {}, bids: NaN, rows: [], lines: 'not reached', prompt: '', alone: one, m: 0 });
  }
  return seen;
}
const many = all(false), lonely = all(true);

describe('asked-1', () => {
  it('prints the eight written deals', () => {
    const done = new Set<string>(), out: string[] = [];
    for (const x of many) { const k = `${x.id} ${x.spoke} ${x.how}`; if (done.has(k)) continue; done.add(k); out.push(`${k} ${JSON.stringify(x.sum)} bids ${roundTo(x.bids, 3)} at ${x.m}x`, `   ${x.lines}`, `   ${x.prompt}`, `   ${x.rows.join('; ')}`); }

  });
  it('asks for what the final bids take off, in every combination', () => {
    const bad: string[] = []; let n = 0;
    for (const x of [...many, ...lonely]) { if (Number.isNaN(x.bids)) continue; n++; const said = x.sum.all ?? x.sum.once; if (Math.abs(said - x.bids) > 0.1) bad.push(`${x.id} ${x.spoke} ${x.how}: says ${said}, bids ${roundTo(x.bids, 2)}`); }
    expect(n).toBeGreaterThan(300);
    expect([...new Set(bad)]).toEqual([]);
  });
});
