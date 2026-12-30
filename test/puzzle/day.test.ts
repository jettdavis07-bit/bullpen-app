import { beforeEach, describe, expect, it, vi } from 'vitest';
import { done, mind } from '~/core/app';
import { isSkill } from '~/core/skills';
import { another, close, earlier, FIRST, idFor, kept, kindOn, KINDS, MORE, open, seedOn } from '~/puzzle/state';
import { problems } from '../helpers/text';

vi.useFakeTimers({ now: Date.parse('2027-01-12T18:00:00Z'), toFake: ['Date'] });
beforeEach(() => { for (const { id } of kept.all()) kept.remove(id); });

describe('the puzzle of the day', () => {
  it('goes round the week', () => {
    // December 28, 2026 is a Monday.
    expect(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04'].map(kindOn)).toEqual(['who', 'foot', 'fill', 'who', 'foot', 'fill', 'who', 'who']);
    expect(new Set(['2027-01-04', '2027-01-07', '2027-01-10', '2027-01-11'].map(seedOn)).size).toBe(4);
    for (const k of Object.values(KINDS)) { expect(problems(k.about)).toEqual([]); expect(k.skills.every(isSkill)).toBe(true); }
  });

  it('opens the day that was asked for, and today for anything else', () => {
    expect([undefined, 'nonsense', '2027-01-13', '2026-12-27', '2027-02-30'].map(idFor)).toEqual(Array(5).fill('2027-01-12'));
    expect([idFor('2027-01-03'), idFor(FIRST), idFor('more')]).toEqual(['2027-01-03', FIRST, MORE]);
    expect(earlier('2027-01-12', 3)).toEqual(['2027-01-11', '2027-01-10', '2027-01-09']);
    expect(earlier('2026-12-30', 6)).toEqual(['2026-12-29', '2026-12-28']);
    expect(earlier(FIRST, 6)).toEqual([]);
  });

  it('keeps a puzzle as it was left, and counts it once', () => {
    const id = '2027-01-12', k = open(id);
    expect(k).toMatchObject({ kind: 'foot', seed: seedOn(id), wrong: [], count: 0 });
    kept.put(id, { ...k, wrong: ['0:1'], ms: 4000 });
    expect(open(id).wrong).toEqual(['0:1']);
    const before = mind().attempts.length;
    close(id, open(id), 0.75);
    close(id, open(id), 0.2);
    expect(open(id)).toMatchObject({ score: 0.75, wrong: ['0:1'] });
    expect(mind().attempts.length).toBe(before + 1);
    expect(done.one(`puzzle:${id}`)).toMatchObject({ times: 1, score: 0.75 });
  });

  it('gives as many more as anybody wants, without touching the day', () => {
    another('fill');
    const a = open(MORE);
    another('fill');
    expect(a.kind).toBe('fill'); expect(open(MORE).seed).not.toBe(a.seed);
    close(MORE, open(MORE), 1);
    expect(done.one(`puzzle:${MORE}`)).toBeUndefined();
  });
});
