/** The last seven days in up to four sentences, worked out from the answers, with one thing to do next. */
import type { Done } from '~/core/app';
import { list, many, minutes, plain, uncap } from '~/core/fmt';
import { chance, counted, readiness, type Attempt, type Mind, type Readiness } from '~/core/mastery';
import { skill, topic, topicOf, type SkillId, type TopicId } from '~/core/skills';
import { addDays, HOUR, noon } from '~/core/time';
import { FIRST, mindAt, type Who } from './over';
import { did } from './record';
import { count, timesInTen } from './say';
import { countBy, dayAt } from './stand';

export interface LookBack { says: string[]; /** The one suggestion. Null means a bit of everything, which is best until there is enough to go on. */ next: SkillId | null }
interface Tally { id: SkillId; tries: number; right: number; part: number }

export function lookBack(m: Mind, now: Readiness, who: Who, done: readonly (Done & { id: string })[], has: ReadonlySet<SkillId>): LookBack | null {
  const from = noon(addDays(dayAt(m.at), -6)).getTime() - 8 * HOUR, before = countBy(m.attempts, from - 1), xs = m.attempts.slice(before), finished = did(done.filter((d) => d.at >= from));
  if (!xs.length && !finished.length) return null;
  const by = new Map<SkillId, Tally>();
  for (const a of xs) { const id = a.skills[0], t = by.get(id) ?? { id, tries: 0, right: 0, part: 0 }; t.tries++; t.right += a.right ? 1 : 0; t.part += !a.right && a.score >= 0.5 ? 1 : 0; by.set(id, t); }
  const all = [...by.values()], then = mindAt(m.attempts, from - 1, who), says = [whatYouDid(xs, finished)];
  const better = all.filter((t) => t.tries >= 3).map((t) => ({ ...t, was: chance(then.skills.get(t.id)!, 2), is: chance(m.skills.get(t.id)!, 2), before: then.skills.get(t.id)!.tries })).filter((t) => t.right && t.is - t.was >= 0.08).sort((a, b) => b.is - b.was - (a.is - a.was))[0];
  const missed = (t: Tally) => t.tries - t.right, good = all.filter((t) => t.tries >= 3 && t.right / t.tries >= 0.8).sort((a, b) => b.right - a.right)[0], right = xs.filter((a) => a.right).length;
  // The skill that was just praised is not the one that gave trouble, even when it was asked so often that it also has the most misses.
  const others = all.filter((t) => t.id !== (better ?? good)?.id).sort((a, b) => missed(b) - missed(a)), hard = others.find((t) => missed(t) >= 2 && t.right / t.tries < 0.7), most = others[0];
  if (better) says.push(`${skill(better.id).name} ${better.before ? 'moved most' : 'went best'}: an interview question on it would now go right about ${timesInTen(better.is)}${better.before && Math.round(better.is * 10) > Math.round(better.was * 10) ? `, up from ${Math.round(better.was * 10)}` : ''}.`);
  else if (good) says.push(`${skill(good.id).name} went best, with ${good.right === good.tries ? `all ${count(good.right)}` : `${count(good.right)} of ${count(good.tries)}`} right.`);
  else if (xs.length >= 3) says.push(right ? `${right} of them went right.` : xs.filter((a) => a.score >= 0.5).length * 2 >= xs.length ? 'None was fully right yet, and most were close.' : 'None went right yet, and that is what the lessons are for.');
  if (hard) says.push(`${skill(hard.id).name} gave the most trouble, with ${count(missed(hard))} of ${count(hard.tries)} ${hard.part * 2 >= missed(hard) ? 'not fully right' : 'missed'}.`);
  else if (xs.length >= 10) says.push(most && missed(most) >= 2 ? `${skill(most.id).name} ${most.part * 2 >= missed(most) ? 'was not fully right' : 'went wrong'} ${missed(most) === 2 ? 'twice' : `${count(missed(most))} times`} in ${count(most.tries)}, which is fine.` : `Nothing ${all.some((t) => missed(t) >= 2) ? 'else ' : ''}went wrong more than once.`);
  says.push(whereThatLeaves(m, now, before >= FIRST ? readiness(then, who.also) : null));
  const weights = new Map(counted(who.also).map((c) => [c.id, c.weight])), first = now.known ? (now.gains.find((g) => has.has(g.id))?.id ?? null) : null;
  return { says: says.filter(Boolean), next: hard && has.has(hard.id) && (weights.has(hard.id) || !first) ? hard.id : first };
}

function whatYouDid(xs: readonly Attempt[], finished: ReturnType<typeof did>): string {
  const spent = xs.reduce((a, x) => a + Math.min(x.ms, 600_000), 0) / 60_000, topics = new Map<TopicId, number>();
  for (const x of xs) { const t = topicOf(x.skills[0]); topics.set(t, (topics.get(t) ?? 0) + 1); }
  const [t, n] = [...topics].sort((a, b) => b[1] - a[1])[0] ?? [null, 0], mostly = t && xs.length >= 5 && n / xs.length > 0.5 ? `, ${n === xs.length ? 'all' : 'mostly'} on ${uncap(topic(t).name)}` : '';
  const answered = xs.length ? `answered ${many(xs.length, 'question')}${spent ? ` in ${minutes(spent)}` : ''}${mostly}` : '', things = finished.map((f) => `${f.n} ${f.n === 1 ? f.one : f.more}`);
  return `In the last seven days you ${answered}${things.length ? `${answered ? (mostly ? ', and ' : ' and ') : ''}finished ${list(things)}` : ''}.`;
}
function whereThatLeaves(m: Mind, now: Readiness, then: Readiness | null): string {
  if (!now.known) return m.attempts.length < FIRST ? `${m.attempts.length ? many(FIRST - m.attempts.length, 'more answer', 'more answers') : `${FIRST} answers`}, on three topics or more, and this page can say how an interview would go.` : 'So far the answers are all on a few topics. A mixed warm-up would let this page say how an interview would go.';
  const a = plain(now.expect, 0), b = then?.known ? plain(then.expect, 0) : null;
  return `If the interview were today, you would get about ${a} of ${now.of}${b == null ? '' : +a > +b ? `, up from ${b} a week ago` : +a < +b ? `, down from ${b} a week ago` : ', the same as a week ago'}.`;
}
