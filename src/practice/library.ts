/** Fetches questions by name. Each topic is one file that loads the first time something in it is needed. */
import { ask, build, type Drill, type Exercise, type Level, type Question } from '~/core/exercise';
import type { Lesson } from '~/core/lesson';
import type { ModelTask } from '~/core/model';
import { topicOf, type SkillId, type TopicId } from '~/core/skills';
import { drillsBy, lessonsBy, modelsBy, questionsBy } from '~/generated/content';

const kept = new Map<string, Promise<unknown>>();
/** Loads once. A load that failed is tried again next time. */
function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  let p = kept.get(key) as Promise<T> | undefined;
  if (!p) { p = load(); kept.set(key, p); p.catch(() => kept.delete(key)); }
  return p;
}
export const topicDrills = (t: TopicId): Promise<readonly Drill[]> => once(`d${t}`, async () => (await drillsBy[t]?.())?.drills ?? []);
export const topicQuestions = (t: TopicId): Promise<readonly Question[]> => once(`q${t}`, async () => (await questionsBy[t]?.())?.questions ?? []);
export const topicLessons = (t: TopicId): Promise<readonly Lesson[]> => once(`l${t}`, async () => (await lessonsBy[t]?.())?.lessons ?? []);
export const lessonFor = async (id: SkillId): Promise<Lesson | null> => (await topicLessons(topicOf(id))).find((l) => l.id === id) ?? null;

export const topicModels = (t: TopicId): Promise<readonly ModelTask[]> => once(`m${t}`, async () => (await modelsBy[t]?.())?.models ?? []);
export const modelFor = async (id: string): Promise<ModelTask | null> => (await topicModels(id.slice(0, id.indexOf('.')) as TopicId)).find((m) => m.id === id) ?? null;

/** What to ask: an item from the catalog, a seed for its numbers, and whether to ask it as multiple choice. */
export interface Ask { item: string; seed: number; quick?: boolean }

/** The question itself, or null if it no longer exists. */
export async function fetchTask(a: Ask): Promise<Exercise | null> {
  const [type, id, lv] = a.item.split(':'), t = id.slice(0, id.indexOf('.')) as TopicId;
  if (type === 'd') { const d = (await topicDrills(t)).find((x) => x.id === id); return d ? build(d, a.seed, +lv as Level) : null; }
  const q = (await topicQuestions(t)).find((x) => x.id === id);
  return q ? ask(q, !!a.quick) : null;
}
/** Starts fetching in the background, so the next question is there when it is wanted. */
export const warm = (a: Ask | undefined): void => { if (a) void fetchTask(a).catch(() => {}); };
