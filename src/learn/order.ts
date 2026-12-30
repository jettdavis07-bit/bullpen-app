/** Which lessons there are, in the order to take them, and which one comes next. */
import { ALL_SKILLS, topic, topicOf, TOPICS, type SkillId, type Topic, type TopicId } from '~/core/skills';

export interface Entry { id: SkillId; title: string; blurb: string; minutes: number }

const PLACE = new Map(ALL_SKILLS.map((s, i) => [s.id, i]));
/** Skills are listed so that each one comes after what it builds on, and lessons follow that order. */
export const inOrder = (list: readonly Entry[]): Entry[] => [...list].sort((a, b) => PLACE.get(a.id)! - PLACE.get(b.id)!);

export const byTopic = (list: readonly Entry[]): { topic: Topic; lessons: Entry[] }[] => TOPICS.map((t) => ({ topic: t, lessons: inOrder(list).filter((l) => topicOf(l.id) === t.id) })).filter((x) => x.lessons.length);

/** The next one not done yet: first the ones after `from`, then anything skipped on the way. Optional topics wait until they are turned on. */
export function nextLesson(list: readonly Entry[], done: (id: SkillId) => boolean, o: { from?: SkillId; also?: readonly TopicId[] } = {}): Entry | null {
  const here = o.from && topicOf(o.from), wanted = (t: TopicId) => t === here || !topic(t).optional || !!o.also?.includes(t);
  const left = inOrder(list).filter((l) => l.id !== o.from && !done(l.id) && wanted(topicOf(l.id)));
  return (o.from ? left.find((l) => PLACE.get(l.id)! > PLACE.get(o.from!)!) : undefined) ?? left[0] ?? null;
}
