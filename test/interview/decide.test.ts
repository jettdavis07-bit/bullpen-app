import { describe, expect, it } from 'vitest';
import { Rng } from '~/core/rng';
import { decide, decideDay, ORDER, stood, weigh, type Verdict, type Weighed } from '~/interview/decide';
import type { Item, Kind, Slot, Turn } from '~/interview/types';
import { questions } from './bank';

const KINDS: Kind[] = ['first', 'tech', 'fit', 'energy'], SLOT: Slot[] = ['open', 'why', 'tech', 'tech', 'tech', 'judge', 'story', 'ask'];
const some = (r: Rng, n: number): Weighed[] => Array.from({ length: n }, (_, i) => ({ id: `q${i}`, slot: r.pick(SLOT), score: Math.round(r.next() * 100) / 100, level: r.int(1, 3) }));
const x = (slot: Slot, score: number, level = 2): Weighed => ({ id: slot, slot, score, level });

describe('the decision', () => {
  it('never gets worse when a mark gets better', () => {
    for (let n = 0; n < 4000; n++) {
      const r = new Rng(`d${n}`), xs = some(r, r.int(1, 16)), kind = r.pick(KINDS), was = decide(xs, kind), i = r.int(0, xs.length - 1), better = xs.map((y, k) => (k === i ? { ...y, score: Math.min(1, y.score + r.next()) } : y)), now = decide(better, kind);
      expect(ORDER[now.call], `${n}: ${was.call} became ${now.call}`).toBeGreaterThanOrEqual(ORDER[was.call]);
      expect(now.all).toBeGreaterThanOrEqual(was.all - 1e-12);
    }
  });
  it('passes good answers, fails bad ones, and is unsure in between', () => {
    for (const kind of KINDS) {
      const all = (s: number) => decide([x('open', s), x('why', s), x('tech', s), x('tech', s), x('tech', s), x('story', s)], kind).call;
      expect([all(1), all(0.8), all(0.55), all(0.2), all(0)], kind).toEqual(['yes', 'yes', 'maybe', 'no', 'no']);
    }
  });
  it('does not let a lovely story carry someone who knows no finance, or the other way round', () => {
    expect(decide([x('open', 1), x('why', 1), x('story', 1), x('tech', 0.1), x('tech', 0.2), x('tech', 0)], 'first').call).toBe('no');
    expect(decide([x('open', 0.1), x('why', 0), x('story', 0.1), x('tech', 1), x('tech', 1), x('tech', 1)], 'first').call).toBe('no');
    // In a fit round the finance matters less.
    expect(decide([x('open', 0.9), x('why', 0.9), x('story', 0.9), x('story', 0.8), x('tech', 0.4)], 'fit').call).toBe('yes');
  });
  it('gives credit for a hard question', () => { const at = (level: number) => decide([x('tech', 0.6, level), x('tech', 0.6, level), x('open', 0.7), x('story', 0.7)], 'first').all; expect(at(3)).toBeGreaterThan(at(2)); expect(at(2)).toBeGreaterThan(at(1)); });
  it('says so when there is too little to go on', () => { expect(decide([], 'first').call).toBe('short'); expect(decide([x('open', 1), x('ask', 1)], 'first').call).toBe('short'); expect(decide([x('open', 1), x('why', 1), x('tech', 1)], 'first').call).toBe('yes'); });
});

describe('the day', () => {
  const v = (call: Verdict['call'], all: number): Verdict => ({ call, all, tech: all, fit: all, marked: 5 }), RANK = { no: 0, maybe: 1, offer: 2 };
  it('is worked out from the four calls', () => {
    const Y = v('yes', 0.8), M = v('maybe', 0.6), N = v('no', 0.3), S = v('short', 0.9);
    expect(decideDay([Y, Y, Y, Y])).toBe('offer');
    expect(decideDay([Y, Y, M, M])).toBe('offer');
    expect(decideDay([Y, Y, Y, N])).toBe('offer');
    expect(decideDay([Y, Y, M, N])).toBe('maybe');
    expect(decideDay([M, M, M, M])).toBe('maybe');
    expect(decideDay([M, M, N, N])).toBe('no');
    expect(decideDay([N, N, N, N])).toBe('no');
    expect(decideDay([S, S, S, S])).toBe('no');
    expect(decideDay([Y, Y, Y, S])).toBe('offer');
  });
  it('never gets worse when one interview goes better', () => {
    for (let n = 0; n < 4000; n++) {
      const r = new Rng(`day${n}`), kind: Kind = 'first', four = Array.from({ length: 4 }, () => some(r, r.int(3, 10))), i = r.int(0, 3), j = r.int(0, four[i].length - 1), up = four.map((xs, a) => (a === i ? xs.map((y, b) => (b === j ? { ...y, score: Math.min(1, y.score + r.next()) } : y)) : xs));
      const call = (f: Weighed[][]) => RANK[decideDay(f.map((xs) => decide(xs, kind)))];
      if (four.every((xs) => decide(xs, kind).call !== 'short')) expect(call(up), String(n)).toBeGreaterThanOrEqual(call(four));
    }
  });
});

describe('what stood out', () => {
  const turn = (id: string, slot: Slot, score: number | null): Turn => { const q = questions.find((y) => y.id === id)!; return { item: { id: `q:${id}`, slot, skills: q.skills, level: q.level } as unknown as Item, lines: [], score, seconds: 60 }; };
  it('picks the best, the worry, and what would have changed most', () => {
    const turns = [turn('fit.story-01', 'open', 0.7), turn('acct.da-02', 'tech', 0.2), turn('mkts.bonds-01', 'tech', 0.2), turn('ev.bridge-01', 'tech', 1), turn('fit.behav-01', 'story', 0.8), turn('fit.ask-01', 'ask', 0), turn('dcf.wacc-01', 'tech', null)], s = stood(turns);
    expect(s.best?.item.id).toBe('q:ev.bridge-01');
    // Both went equally badly, and depreciation is asked far more often than bonds.
    expect(s.worry?.item.id).toBe('q:acct.da-02');
    expect(s.gains[0].id).toBe('acct.da');
    expect(s.gains.map((g) => g.id)).not.toContain('ev.bridge');
    expect(weigh(turns)).toHaveLength(6);
  });
  it('has nothing to point at when nothing was marked', () => expect(stood([turn('acct.da-02', 'tech', null)])).toEqual({ best: null, worry: null, gains: [] }));
});
