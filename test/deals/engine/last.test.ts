/** The end of a deal: a promise to one buyer, the plan for its time alone, the call that does not always come, and what a policy leaves to the two sides. */
import { describe, expect, it } from 'vitest';
import { text as plain } from '~/core/rich';
import { engine } from '~/deals/engine';
import { begin } from '~/deals/engine/base';
import { judgments, playOut } from '~/deals/engine/judge';
import { onTable, ranked } from '~/deals/engine/market';
import type { Spec, State, Suit } from '~/deals/engine/model';
import { heldOf, wireOf } from '~/deals/engine/money';
import { STEPS } from '~/deals/engine/stages';
import type { Move } from '~/deals/types';
import { byId, MANDATES, through } from './play';

const written = MANDATES as readonly Spec[], drawn = Array.from({ length: 40 }, (_, i) => engine.fresh(i + 1) as Spec), specs = [...written, ...drawn.slice(0, 8)];
const moves = (x: Record<string, string>): Map<string, Move> => new Map(Object.entries(x).map(([scene, p]) => [scene, { scene, picks: p.split('+') }]));
const terms = STEPS.find((x) => x.id === 'close.terms')!;

describe('a buyer that was promised the company', () => {
  it('is the only one left to choose, while the others can still be called later', () => {
    let seen = 0;
    for (const spec of specs) for (const how of ['today', 'take']) through(spec, 21, { 'final.push': [how] }, (scene, s) => {
      if (scene.id !== 'final.pick' || scene.ask.kind !== 'choose') return;
      const all = ranked(s).length, board = scene.papers[0].blocks[0];
      expect(scene.ask.options.map((o) => o.id)).toEqual(onTable(s).map((x) => x.id)); expect(onTable(s)).toHaveLength(how === 'today' ? 1 : all);
      expect(board.type === 'table' && board.rows.length).toBe(onTable(s).length); expect(scene.papers).toHaveLength(1 + onTable(s).length);
      expect(plain(scene.ask.prompt)).toMatch(scene.ask.options.length === 1 ? /^One offer is left/ : /^Which offer/);
      if (how === 'today' && all > 1) seen++;
    });
    expect(seen).toBeGreaterThan(5);
    const { s } = playOut(byId('bolts') as Spec, moves({ 'final.push': 'today' }));
    expect(s.second).not.toBeNull(); expect(s.second!.id).not.toBe(s.chosen!.id);
  });
});

describe('the time alone', () => {
  const given = (needs: number, days: string): State => { const s = begin(byId('boat') as Spec, true); s.chosen = { ...s.suits[0], needs }; terms.then(s, { scene: 'close.terms', picks: [days] }); return s; };
  it('grows by the weeks that a buyer still needs, and the calendar with it', () => {
    // It needs 35 days and gets 30: five days short, so one more week. 45 days short by fifteen: three weeks. 52 and 45: one week.
    expect([[35, '30'], [45, '30'], [52, '45'], [52, '30']].map(([n, d]) => given(n as number, d as string).alone)).toEqual([37, 51, 52, 58]);
    expect([[35, '30'], [45, '30']].map(([n, d]) => given(n as number, d as string).day)).toEqual([7, 21]);
    // Enough is enough.
    expect([[30, '30'], [45, '45'], [35, '60']].map(([n, d]) => { const s = given(n as number, d as string); return [s.alone, s.day]; })).toEqual([[30, 0], [45, 0], [60, 0]]);
  });
  it('is written on the plan of the buyer, which ends on the day it needs', () => {
    for (const spec of specs) through(spec, 5, { 'final.push': ['take'] }, (scene, s) => {
      if (scene.id !== 'close.terms') return;
      const x: Suit = s.chosen!, [ask, plan] = scene.papers[0].blocks;
      if (ask.type !== 'text' || plan.type !== 'table') throw new Error('no plan');
      expect(plain(ask.text)).toContain(`${x.asks} days`); expect(plan.rows[plan.rows.length - 1]).toEqual([x.finish, x.needs]);
      const days = plan.rows.map((r) => r[1] as number); expect([...days].sort((a, b) => a - b)).toEqual(days); expect(new Set(days).size).toBe(days.length); expect(x.asks).toBeGreaterThanOrEqual(x.needs);
    });
  });
  it('is asked for in different lengths, so that no number of days is always right', () => {
    const best = new Set(drawn.map((spec) => playOut(spec, new Map()).moves.find((m) => m.scene === 'close.terms')?.picks?.[0]));
    expect(best.size).toBeGreaterThan(1);
  });
});

describe('the call before signing', () => {
  it('stays away in about half of the made-up deals in which somebody is still waiting and nothing was hidden', () => {
    let warm = 0, quiet = 0;
    for (const spec of drawn) {
      const { s, moves: made } = playOut(spec, new Map()), called = made.some((m) => m.scene === 'close.retrade');
      if (!s.second || s.notes.cold || s.alone > 45 || s.notes.hidden) { if (!s.chosen!.proud) expect([spec.id, called]).toEqual([spec.id, true]); continue; }
      warm++; expect([spec.id, called]).toEqual([spec.id, !spec.luck!.calm]);
      if (called) continue;
      quiet++;
      const wire = engine.play(spec, made).past.find((p) => p.scene.id === 'close.wire')!.scene;
      expect(wire.lines.map((l) => plain(l.text)).join(' ')).toContain(`waited for the call that asks for money back. It did not come. ${s.second.name} still picks up the phone`);
    }
    expect(warm).toBeGreaterThan(12); expect(quiet / warm).toBeGreaterThan(0.3); expect(quiet / warm).toBeLessThan(0.7);
  });
  it('always comes in the written deals, unless the buyer is one that says a number once', () => { for (const spec of written) { const { s, moves: made } = playOut(spec, new Map()); if (!s.chosen!.proud) expect([spec.id, made.some((m) => m.scene === 'close.retrade')]).toEqual([spec.id, true]); } });
  it('comes when something was hidden, however calm the buyer is', () => {
    const spec = drawn.find((x) => x.luck!.calm && x.snag.shows === 'close')!, { moves: made, s } = playOut(spec, moves({ 'papers.snag': 'never' }));
    expect(s.notes.hidden).toBe(1); expect(made.some((m) => m.scene === 'close.retrade')).toBe(true);
  });
});

describe('what stands behind the promises', () => {
  const at = (id: string, guard: 'escrow' | 'insurance', claim: number) => { const { s } = playOut(byId(id) as Spec, new Map()), w = wireOf({ ...s, guard, luck: { ...s.luck, claim } }); return { s, w, back: w.lines.find((l) => l.label === 'Escrow paid back')!, held: -w.lines.find((l) => l.label === 'Held in escrow')!.amount }; };
  it('holds a share of what is paid at the closing, and nothing of what may never be paid', () => {
    expect(heldOf({ headline: 107.7, later: 36 }, false)).toBe(7.2); expect(heldOf({ headline: 107.7, later: 0 }, false)).toBe(10.8); expect(heldOf({ headline: 144.6, later: 0 }, true)).toBe(0.7);
  });
  it('takes the first part of a claim out of the small escrow, and the insurer pays the rest', () => {
    // Half a percent of $144.6m is $0.7m. A claim of $2.6m takes all of it. A claim of $0.3m leaves $0.4m.
    const large = at('name', 'insurance', 2.6), small = at('name', 'insurance', 0.3), none = at('name', 'insurance', 0);
    expect(large.s.bid!.headline).toBeCloseTo(144.6, 6); expect([large.held, large.back.amount, small.back.amount, none.back.amount]).toEqual([0.7, 0, 0.4, 0.7]);
    expect(plain(large.back.say!)).toMatch(/\$0\.7m is gone, and the insurer paid the rest/); expect(plain(small.back.say!)).toMatch(/It came out of the money held back/);
    // The owner loses what was held back and no more: $0.7m, against the whole $2.6m with an escrow.
    expect(none.w.toOwner - large.w.toOwner).toBeCloseTo(0.7, 6);
    expect(at('name', 'escrow', 0).w.toOwner - at('name', 'escrow', 2.6).w.toOwner).toBeCloseTo(2.6, 6);
  });
});

describe('a verdict', () => {
  const row = (id: string, changed: Record<string, string>, scene: string) => { const spec = byId(id) as Spec, usual = playOut(spec, new Map()), mine = playOut(spec, new Map([...new Map(usual.moves.map((m) => [m.scene, m])), ...moves(changed)])); return judgments(spec, mine.moves, mine).find((j) => j.scene === scene)!; };
  it('puts the cost of a mistake where it was made', () => {
    // Showing the largest competitor everything is the mistake of that deal.
    expect(row('rival', { 'meet.window': 'all' }, 'meet.window').money).toBeGreaterThan(50);
    // Inviting only the slowest buyer is a mistake of the invitation. The list before it was fine.
    expect(row('bolts', { 'bids.invite': 'b5' }, 'buyers.list').money).toBeLessThan(3);
  });
});
