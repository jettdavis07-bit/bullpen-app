/** Tests for deal engine tester findings: asked-1, asked-2, asked-12, asked-25, keys-26. */
import { describe, expect, it } from 'vitest';
import { text as plain } from '~/core/rich';
import { engine } from '~/deals/engine';
import { baseOf, begin } from '~/deals/engine/base';
import { judgments, playOut } from '~/deals/engine/judge';
import type { Spec } from '~/deals/engine/model';
import { LOST, run } from '~/deals/engine/run';
import { STEPS } from '~/deals/engine/stages';
import type { Move } from '~/deals/types';
import { byId, through } from './play';

const spec = (id: string): Spec => byId(id) as Spec;

describe('asked-1: disclosed finding is not deducted twice in meet.price', () => {
  it('excludes the ground in Odessa from sums in wells when disclosed early', () => {
    const s = through(spec('wells'), 1, { 'papers.snag': ['early'], 'meet.found': ['give'] }, (scene) => {
      if (scene.id !== 'meet.price') return;
      expect(scene.ask.kind).toBe('task');
      if (scene.ask.kind !== 'task' || scene.ask.task.kind !== 'number') return;
      const fields = Object.fromEntries(scene.ask.task.fields.map((f) => [f.id, f.answer]));
      // Repair (0.9) only — ground (1.6) was already in the letters, so NOT 2.5.
      expect(fields.once).toBeCloseTo(0.9, 6);
      expect(fields.all).toBeCloseTo(fields.yearly + 0.9, 6);
      expect(plain(scene.ask.task.prompt)).toMatch(/already in the book/i);
      const show = scene.ask.task.show?.[0];
      expect(show?.type).toBe('facts');
      if (show?.type === 'facts') {
        expect(show.items.some((i) => /already in the letters/i.test(i.label) && /odessa/i.test(i.label))).toBe(true);
      }
    });
    expect(s.spoke).toBe('early');
  });

  it('excludes the gifts without a name from sums in gifts when disclosed early', () => {
    through(spec('gifts'), 1, { 'papers.snag': ['early'], 'meet.found': ['hold'] }, (scene) => {
      if (scene.id !== 'meet.price') return;
      if (scene.ask.kind !== 'task' || scene.ask.task.kind !== 'number') throw new Error('expected number task');
      const fields = Object.fromEntries(scene.ask.task.fields.map((f) => [f.id, f.answer]));
      // Repair (0.5) only — gifts (0.9) were already in the letters, so NOT 1.4.
      expect(fields.once).toBeCloseTo(0.5, 6);
    });
  });

  it('excludes the warehouse rent from sums in bolts when disclosed early', () => {
    through(spec('bolts'), 1, { 'papers.snag': ['early'], 'meet.found': ['hold'] }, (scene) => {
      if (scene.id !== 'meet.price') return;
      if (scene.ask.kind !== 'task' || scene.ask.task.kind !== 'number') throw new Error('expected number task');
      const fields = Object.fromEntries(scene.ask.task.fields.map((f) => [f.id, f.answer]));
      // Rent (0.2 yearly) was already in the letters, so no yearly field is deducted.
      expect(fields.yearly).toBeUndefined();
      expect(fields.once).toBeCloseTo(0.4, 6);
    });
  });

  // The buyer already counted rent only if the book disclosed it at the start.
  // At 9.7 times, multiply the combined yearly reduction before rounding.
  for (const [when, choice, cost] of [
    ['early', 'give', 1.9], ['early', 'split', 1.0],
    ['asked', 'give', 3.9], ['asked', 'split', 2.9],
  ] as const) it(`counts freight once alongside warehouse rent: ${when}, ${choice}`, () => {
    let seen = 0;
    through(spec('bolts'), 1, { 'papers.snag': [when], 'meet.found': [choice] }, (scene) => {
      if (scene.id !== 'meet.price' || scene.ask.kind !== 'task' || scene.ask.task.kind !== 'number') return;
      seen++;
      const fields = Object.fromEntries(scene.ask.task.fields.map((f) => [f.id, f.answer]));
      expect(fields.yearly).toBeCloseTo(cost, 6);
      expect(fields.once).toBeCloseTo(0.4, 6);
      expect(fields.all).toBeCloseTo(cost + 0.4, 6);
      const facts = scene.ask.task.show?.[0];
      if (facts?.type !== 'facts') throw new Error('Missing findings');
      expect(facts.items.filter((i) => /freight/.test(i.label))).toHaveLength(1);
      expect(facts.items.filter((i) => /rent/.test(i.label))).toHaveLength(1);
    });
    expect(seen).toBe(1);
  });

  it('still deducts the snag when it was NOT disclosed early', () => {
    through(spec('wells'), 1, { 'papers.snag': ['never'], 'meet.found': ['give'] }, (scene) => {
      if (scene.id !== 'meet.price') return;
      if (scene.ask.kind !== 'task' || scene.ask.task.kind !== 'number') throw new Error('expected number task');
      const fields = Object.fromEntries(scene.ask.task.fields.map((f) => [f.id, f.answer]));
      expect(fields.once).toBeCloseTo(2.5, 6);
      expect(fields.all).toBeCloseTo(fields.yearly + 2.5, 6);
    });
  });
});

describe('asked-2: accurate reasons for proud walk-away and five-week pace', () => {
  it('explains that Blue Norther left after a no, not that it could not finish, and does not blame hurry for full pace', () => {
    const wells = spec('wells');
    const fixed = new Map<string, Move>([
      ['buyers.pace', { scene: 'buyers.pace', picks: ['full'] }],
      ['final.pick', { scene: 'final.pick', picks: ['b1'] }],
      ['close.retrade', { scene: 'close.retrade', picks: ['hold'] }],
    ]);
    const play = playOut(wells, fixed);
    expect(play.s.notes.fell).toBe(2);
    const rows = judgments(wells, play.moves, play);
    const pick = rows.find((j) => j.scene === 'final.pick')!;
    const pace = rows.find((j) => j.scene === 'buyers.pace')!;
    expect(plain(pick.say)).not.toMatch(/could not finish/i);
    expect(plain(pick.say)).toMatch(/left when Gail said no/i);
    expect(plain(pace.say)).not.toMatch(/^The hurry cost/i);
  });
});

describe('asked-12: shown tasks cost 1 trust instead of WRONG = 5 and do not kill the deal', () => {
  it('costs 1 trust per shown sum and does not count toward wrong numbers or end the deal', () => {
    const wells = spec('wells');
    const moves: Move[] = [];
    const { s } = run(wells, (step, st) => {
      const m: Move = step.usual ? (wells.usual?.[step.id]?.(st) ?? step.usual(st)) : { scene: step.id, score: 0, shown: true };
      moves.push(m);
      return m;
    }, { quiet: false });
    const d = engine.play(wells, moves);
    expect(s.notes.wrong ?? 0).toBe(0);
    expect(s.trust).toBeGreaterThanOrEqual(LOST);
    expect(d.outcome?.sold).toBe(true);
    const shownEffects = d.past.flatMap((p) => p.effects).filter((e) => e.kind === 'trust' && /stayed late/i.test(plain(e.say)));
    expect(shownEffects.length).toBeGreaterThan(0);
    for (const e of shownEffects) expect(e.by).toBe(-1);
  });
});

describe('asked-25: quality of earnings, diligence, and S corporation wording', () => {
  it('mentions quality of earnings or diligence in wells, gifts, and bolts, and treats bolts as an S corporation', () => {
    for (const id of ['wells', 'gifts', 'bolts']) {
      const lines: string[] = [];
      through(spec(id), 1, {}, (scene) => {
        lines.push(...scene.lines.map((l) => plain(l.text)));
      });
      const all = lines.join(' ');
      expect(all, id).toMatch(/quality of earnings/i);
      expect(all, id).toMatch(/diligence/i);
    }
    const bolts = spec('bolts');
    const s = begin(bolts, false);
    STEPS.find((x) => x.id === 'pitch.number')!.then(s, { scene: 'pitch.number', values: { low: 50, high: 60 } });
    expect(s.after.map((l) => plain(l.text)).join(' ')).toMatch(/S corporation/i);
  });
});

describe('keys-26: owner trust delta matches rounded start and end values', () => {
  it('reports -4 when trust goes from 56 to 51.5 (displayed 52)', () => {
    const wells = spec('wells');
    const { extras } = baseOf(wells);
    expect(extras.length).toBe(3);
    const d = engine.play(wells, [{ scene: 'call.owner' }, { scene: 'call.books', score: 1 }, { scene: 'call.addbacks', picks: [] }]);
    expect(d.trust).toBe(52);
    const trustEffect = d.past.at(-1)!.effects.find((e) => e.kind === 'trust')!;
    expect(trustEffect.by).toBe(-4);
    expect(wells.trust + 1 + trustEffect.by).toBe(d.trust);
  });
});
