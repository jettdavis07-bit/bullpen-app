import { describe, expect, it } from 'vitest';
import { ALL_SKILLS, topic, topicOf, TOPICS, type SkillId } from '~/core/skills';
import { byTopic, inOrder, nextLesson, type Entry } from '~/learn/order';

const lesson = (id: SkillId): Entry => ({ id, title: id, blurb: '', minutes: 5 });
const optional = TOPICS.find((t) => t.optional)!, extra = ALL_SKILLS.filter((s) => topicOf(s.id) === optional.id).map((s) => s.id);
const shuffled = [extra[1], 'ev.bridge', 'acct.da', 'acct.is', extra[0], 'acct.link'].map((id) => lesson(id as SkillId));
const next = (done: SkillId[], o?: Parameters<typeof nextLesson>[2]) => nextLesson(shuffled, (id) => done.includes(id), o)?.id;

describe('the order of lessons', () => {
  it('is the order of the skills, topic by topic', () => {
    const ids = inOrder(shuffled).map((l) => l.id), place = ids.map((id) => ALL_SKILLS.findIndex((s) => s.id === id));
    expect(place).toEqual([...place].sort((a, b) => a - b));
    expect(byTopic(shuffled).map((t) => t.topic.id)).toEqual(TOPICS.map((t) => t.id).filter((t) => ids.some((id) => topicOf(id) === t)));
    expect(byTopic(shuffled).flatMap((t) => t.lessons.map((l) => l.id))).toEqual(ids);
  });
});

describe('the next lesson', () => {
  it('is the first one not done', () => {
    expect(next([])).toBe('acct.is');
    expect(next(['acct.is'])).toBe('acct.link');
  });
  it('after a lesson is the one that follows it, then whatever was skipped', () => {
    expect(next([], { from: 'acct.link' })).toBe('acct.da');
    expect(next(['acct.da'], { from: 'acct.link' })).toBe('ev.bridge');
    expect(next(['acct.link', 'acct.da', 'ev.bridge'], { from: 'ev.bridge' })).toBe('acct.is');
  });
  it('is never the one they are on, and there may be none', () => {
    expect(next(['acct.is', 'acct.link', 'acct.da'], { from: 'ev.bridge' })).toBeUndefined();
    expect(nextLesson([], () => false)).toBeNull();
  });
  it('leaves an optional topic alone until it is turned on, or they are already in it', () => {
    expect(topic(optional.id).optional).toBe(true);
    const rest: SkillId[] = ['acct.is', 'acct.link', 'acct.da', 'ev.bridge'];
    expect(next(rest)).toBeUndefined();
    expect(next(rest, { also: [optional.id] })).toBe(extra[0]);
    expect(next(rest, { from: extra[0] })).toBe(extra[1]);
  });
});
