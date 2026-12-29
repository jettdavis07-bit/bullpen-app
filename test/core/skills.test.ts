import { describe, expect, it } from 'vitest';
import { ALL_SKILLS, TOPICS, isSkill, skillFromSlug, skillsIn, slug, topicOf } from '~/core/skills';

describe('the skill list', () => {
  it('has unique ids that name their topic', () => {
    expect(new Set(ALL_SKILLS.map((s) => s.id)).size).toBe(ALL_SKILLS.length);
    for (const s of ALL_SKILLS) { expect(topicOf(s.id)).toBe(s.topic); expect(skillFromSlug(slug(s.id))).toBe(s.id); }
  });
  it('gives every topic at least five skills', () => { for (const t of TOPICS) expect(skillsIn(t.id).length, t.id).toBeGreaterThanOrEqual(5); });
  it('has no loops and no missing skills in what comes first', () => {
    const seen = new Map<string, 'open' | 'done'>();
    const visit = (id: string): void => {
      expect(isSkill(id), id).toBe(true);
      if (seen.get(id) === 'done') return;
      expect(seen.get(id), `loop at ${id}`).toBeUndefined();
      seen.set(id, 'open');
      for (const a of ALL_SKILLS.find((s) => s.id === id)!.after) visit(a);
      seen.set(id, 'done');
    };
    for (const s of ALL_SKILLS) visit(s.id);
  });
});
