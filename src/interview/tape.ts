/** Where interviews are kept: the one under way, a line for each past one, and the whole conversation of each in a drawer of its own. */
import { finish, kit, me, mind, remember } from '~/core/app';
import type { CastId } from '~/core/exercise';
import type { Recovered } from '~/core/recovery';
import { strength } from '~/core/mastery';
import { newId, newSeed } from '~/core/rng';
import type { SkillId } from '~/core/skills';
import { now } from '~/core/time';
import { rateOf, deliver, pieces } from './delivery';
import { decide, weigh, type Call } from './decide';
import { allStories, isReady } from './stories';
import type { Kind, Plan, Tape, Turn } from './types';

/** One line in the list of past interviews. The conversation itself is fetched only when it is opened. */
export interface Kept {
  at: number;
  mode: Tape['mode'];
  who: CastId;
  kind: Kind;
  minutes: number;
  /** Seconds really used. */
  clock: number;
  cut?: boolean;
  call: Call;
  all: number;
  tech: number | null;
  fit: number | null;
  asked: number;
  marked: number;
  wpm: number | null;
  /** Filler words and hedges for every hundred words. */
  pad: number;
  hedge: number;
  /** Answers that came first, of how many. */
  first: [number, number];
  /** The superday it was part of. */
  day?: string;
  /** What to work on, as skill ids. */
  weak: SkillId[];
  title?: string;
}
export const past = kit.shelf<Kept>('interviews');
export const recovered = kit.shelf<Recovered>('interview-recovery');
export const tapes = kit.drawer<Tape>('tapes');
/** The interview under way. Written after every line, so closing the page loses at most the sentence being said. */
export const live = kit.record<{ tape: Tape | null; /** Words typed and not sent yet. */ draft: string }>('interview', { tape: null, draft: '' });

export const pastOnes = (): (Kept & { id: string })[] => past.all().filter((x) => typeof x.at === 'number' && !!x.who).sort((a, b) => b.at - a.at);
/** The question ids asked in the last few interviews, so the next one is mostly new. Kept small, newest first. */
const RECENT = 60;
export const recent = kit.record<{ ids: string[] }>('interview-asked', { ids: [] });

/** Everything the script needs to know about the person, frozen at the start. */
export function planFor(o: Pick<Plan, 'who' | 'kind' | 'minutes'> & Partial<Plan>): Plan {
  const m = mind(), levels: Plan['levels'] = {};
  for (const [id, s] of m.skills) levels[id] = Math.round(strength(s) * 100) / 100;
  return { seed: newSeed(), levels, also: me.get().also, recent: recent.get().ids, told: [...new Set(allStories().filter(isReady).flatMap((s) => s.themes))], ...o };
}
export const newTape = (plan: Plan, mode: Tape['mode'], isLive: boolean): Tape => ({ id: newId('iv'), at: now(), mode, plan, turns: [], clock: 0, live: isLive });

/** What goes in the list. */
export function keptOf(t: Tape, day?: string): Kept {
  const v = decide(weigh(t.turns), t.plan.kind), d = deliver(pieces(t.turns)), low = t.turns.filter((x) => x.score != null && x.score < 0.7).sort((a, b) => a.score! - b.score!);
  return {
    at: t.at, mode: t.mode, who: t.plan.who, kind: t.plan.kind, minutes: t.plan.minutes, clock: Math.round(t.clock), ...(t.ended === 'cut' ? { cut: true } : {}), call: v.call, all: round(v.all), tech: v.tech && round(v.tech), fit: v.fit && round(v.fit),
    asked: t.turns.length, marked: t.turns.filter((x) => x.score != null).length, wpm: d.wpm, pad: rateOf(d.fillers, d.words), hedge: rateOf(d.hedges, d.words), first: [d.first.yes, d.first.of], ...(day ? { day } : {}), weak: [...new Set(low.map((x) => x.item.skills[0]))].slice(0, 3), ...(t.plan.setting ? { title: t.plan.setting.title } : {}),
  };
}
const round = (x: number): number => Math.round(x * 1000) / 1000;

/** Files a finished interview: the line in the list, the whole tape, and each marked question for the practice sessions to pick up. Filing it again after more marks replaces it. */
export async function file(tape: Tape, day?: string): Promise<Tape> {
  const t: Tape = { ...tape, turns: teach(tape.turns) }, k = keptOf(t, day ?? tape.day ?? past.one(tape.id)?.day), first = !past.one(t.id);
  past.put(t.id, k);
  if (first) { finish('interview', t.mode === 'talk' ? t.plan.kind : t.mode, { ...(k.call === 'short' ? {} : { score: k.all }), ms: t.clock * 1000 }); recent.set({ ids: [...new Set([...t.turns.map((x) => x.item.id), ...recent.get().ids])].slice(0, RECENT) }); }
  await tapes.put(t.id, t);
  return t;
}
export async function forget(id: string): Promise<void> { past.remove(id); await tapes.remove(id).catch(() => {}); }

/** Every marked question counts once towards what we know about the person, whether it was marked in the room or by them afterwards. Gives back the turns with the counted ones noted. */
export function teach(turns: readonly Turn[]): Turn[] {
  return turns.map((x) => {
    if (x.score == null || x.counted) return x;
    const ms = x.lines.filter((l) => l.by === 'you').reduce((a, l) => a + (l.ms ?? 0), 0);
    remember({ ex: { item: x.item.id, skills: x.item.skills, level: x.item.level }, seed: x.item.seed, verdict: { score: x.score, right: x.score >= 0.8 }, ms, hints: x.lines.some((l) => l.as === 'hint') ? 1 : 0, where: 'interview' });
    return { ...x, counted: true };
  });
}
