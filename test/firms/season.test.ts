import { describe, expect, it } from 'vitest';
import { https } from '~/firms/links';
import { LISTS, season } from '~/firms/season';
import { problems } from '../helpers/text';

describe('when to apply', () => {
  const now = season('2026-12-30'), later = season('2027-06-15');
  it('says to look now while the season is on, and when the next one starts once it is over', () => {
    expect(now.open).toBe(true); expect(now.text.join(' ')).toContain('took applications in September 2026'); expect(now.text.join(' ')).toContain('look this week');
    expect(later.open).toBe(false); expect(later.text.join(' ')).toContain('summer 2029 starts in September 2027'); expect(later.text.join(' ')).not.toContain('this week');
  });
  it('says when it was checked', () => { expect(now.note).toBe('Checked on December 30, 2026.'); });
  it('leads only to https, and reads well', () => { for (const l of LISTS) expect(https(l.url)).toBe(l.url); for (const t of [...now.text, ...later.text, now.note]) expect(problems(t), t).toEqual([]); });
});
