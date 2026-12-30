/** Starting an interview from wherever someone is: what is asked first, who asks, and the bank it draws on. */
import { ai } from '~/core/ai';
import { dates, me, nextDate, small, type DateItem } from '~/core/app';
import { EVERYONE } from '~/core/cast';
import type { CastId } from '~/core/exercise';
import { go } from '~/core/router';
import { daysBetween, today } from '~/core/time';
import { topicDrills, topicQuestions } from '~/practice/library';
import { topicsFor, type Bank } from './script';
import { file, live, newTape, pastOnes, planFor } from './tape';
import { worthFiling } from './room';
import type { Kind, Plan, Tape } from './types';

/** Everything this interview could ask. A topic that will not load is left out, and the interview goes on without it. */
export async function loadBank(p: Plan): Promise<Bank> {
  const topics = topicsFor(p), none = () => [];
  const [questions, drills] = await Promise.all([Promise.all(topics.map((t) => topicQuestions(t).catch(none))), Promise.all(topics.map((t) => topicDrills(t).catch(none)))]);
  return { questions: questions.flat(), drills: drills.flat() };
}

/** Whoever they have not sat across from for the longest. Theo comes first for someone new. */
export function whoNext(): CastId {
  const seen = new Map<CastId, number>();
  for (const k of pastOnes()) if (k.mode !== 'camera' && !seen.has(k.who)) seen.set(k.who, k.at);
  return [...EVERYONE].sort((a, b) => (seen.get(a) ?? 0) - (seen.get(b) ?? 0))[0];
}
/** A real interview or call in the next two weeks. */
export const SOON = 14;
export function comingUp(): (DateItem & { id: string }) | null { const d = nextDate(['interview', 'call']); return d && daysBetween(today(), d.day) <= SOON ? d : null; }
export const datesSource = dates;

/** What they chose last time, so the next interview is one press away. */
export const lastKind = (): Kind => { const k = small.get()['interview.kind']; return k === 'tech' || k === 'fit' || k === 'energy' ? k : 'first'; };
export const lastMinutes = (): number => { const m = small.get()['interview.minutes']; return m === 20 || m === 30 ? m : 10; };
/** Do the interviewers speak? Yes, unless it was turned off here or in the preferences. */
export const speaks = (): boolean => { const s = small.get()['interview.sound']; return typeof s === 'boolean' ? s : !(me.has('aloud') && !me.get().aloud); };

/** Opens the room. One that was under way is filed first, as far as it got. */
export async function sitDown(o: Pick<Plan, 'who' | 'kind' | 'minutes'> & Partial<Plan>): Promise<void> {
  await fileLive();
  live.set({ tape: newTape(planFor(o), 'talk', ai.get() !== 'off'), draft: '' });
  go('interview');
}
/** Files whatever is still open. Gives back its id when there was something worth keeping. */
export async function fileLive(): Promise<string | null> {
  const t = live.get().tape;
  if (!t) return null;
  const done: Tape = { ...t, turns: t.turns.filter((x) => x.lines.some((l) => l.by === 'you')), ended: t.ended ?? 'cut' };
  live.set({ tape: null, draft: '' });
  if (!worthFiling(done)) return null;
  await file(done);
  return done.id;
}

/** What the person has told us about themselves, for the interviewer. */
export function aboutThem(): string { const { name, school, year, target } = me.get(); return [name && `Name: ${name}`, year && `Year: ${year}`, school && `School: ${school}`, target && `Wants: ${target}`].filter(Boolean).join('. '); }
