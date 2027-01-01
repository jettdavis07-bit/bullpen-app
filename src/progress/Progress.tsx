/** Would I pass, where I stand, what to do about it, and what I have done. The first two lines answer the question people come here with. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { catalog, done, isDone, me, mindSource, toys, type Me } from '~/core/app';
import { cap, fmt, list, many, minus, minutes, plain } from '~/core/fmt';
import { readiness, standing, type Mind, type Readiness, type Standing } from '~/core/mastery';
import { roundTo, sum } from '~/core/num';
import { canPractice } from '~/core/planner';
import { go } from '~/core/router';
import { skill, slug, topic, type SkillId } from '~/core/skills';
import { longDay } from '~/core/time';
import { lessonList } from '~/generated/catalog';
import { running, startSession } from '~/practice/run';
import { Button, LinkButton } from '~/ui/controls';
import { toast } from '~/ui/dialogs';
import { useSource, useTitle } from '~/ui/hooks';
import { Did, Shelf } from './Did';
import { goOver, MissRow, useMisses } from './Missed';
import type { Misses } from './misses';
import { FIRST, history, moments, moved, type Point } from './over';
import { lower, Part, practice } from './parts';
import { aboutTimes, passing, passMark, verdict } from './pass';
import { Over, OverSoon, Tens } from './Range';
import { count } from './say';
import { FEW, sureness } from './sure';
import { Topics } from './Topics';
import { lookBack } from './week';

export function Progress() {
  const who = useSource(me), m = useSource(mindSource), finished = useSource(done);
  useSource(toys);
  useTitle('Progress');
  const has = useMemo(() => new Set(catalog().map((c) => c.skills[0])), []), now = useMemo(() => readiness(m, who.also), [m, who.also]), wrong = useMisses(m), things = useMemo(() => done.all(), [finished]);
  const some = m.attempts.length > 0;
  return (
    <div class="prog">
      <Answer m={m} now={now} who={who} has={has} />
      <div class="page prog-rest">
        {now.known && <Raise m={m} now={now} has={has} />}
        {now.known && <MovedIt m={m} now={now} who={who} />}
        {some ? <Topics m={m} who={who} has={has} /> : <Coming />}
        {some && <Sure m={m} who={who} wrong={wrong} />}
        {some && <Wrong m={m} wrong={wrong} />}
        <Did m={m} things={things} />
        <Shelf />
        {(some || things.length > 0) && <Week m={m} now={now} who={who} has={has} things={things} />}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ would I pass

/** A bit of everything. For someone with no answers yet it is the first look, which finds out where to start. */
const warmUp = (who: Me, first = false): void => { if (!startSession({ minutes: first ? 5 : who.minutes, look: first, title: first ? 'Where you stand' : 'Warm-up', back: 'progress' })) toast('Nothing here to practice yet.'); };
function Answer({ m, now, who, has }: { m: Mind; now: Readiness; who: Me; has: ReadonlySet<SkillId> }) {
  const run = useSource(running), leftOpen = run?.lines.filter((l) => l.score == null).length ?? 0, open = !!run && leftOpen > 0 && leftOpen < run.lines.length;
  const [points, set] = useState<Point[]>([]), first = !m.attempts.length, left = FIRST - m.attempts.length, best = worth(m, now, has)[0], soon = useMemo(() => moments(m.attempts, m.at).length > 0, [m]);
  useEffect(() => { let gone = false; void history(m, now, who, () => gone).then((p) => { if (!gone) set(p); }); return () => { gone = true; }; }, [m, now]);
  const goWarm = () => (open ? go('session') : warmUp(who, first));
  const warmLabel = open ? `Carry on, ${leftOpen} left` : first ? 'Start with 5 minutes' : `Warm up, ${minutes(who.minutes)}`;
  if (!now.known) return (
    <section class="prog-top on-field"><div class="prog-top-in">
      <div class="prog-words">
        <p class="prog-ask">Would you pass?</p>
        <h1>{first ? `Answer ${FIRST} questions to find out.` : left > 0 ? `${cap(count(left))} ${left === 1 ? 'more answer' : 'more answers'} to reach the first ${FIRST}.` : 'Try a wider mix of questions.'}</h1>
        <p class="prog-sub">An estimate takes at least 20 answers across three or more interview topics. A mixed warm-up helps cover the questions interviewers ask most.</p>
        <div class="row"><Button kind="main" size="l" onClick={goWarm}>{warmLabel}</Button></div>
      </div>
    </div></section>
  );
  const p = passing(now), mark = passMark(now.of);
  return (
    <section class="prog-top on-field"><div class="prog-top-in">
      <div class="prog-words">
        <p class="prog-ask">Would you pass?</p>
        <h1>{verdict(p)}</h1>
        <p class="prog-now">If the interview were today, you would get about <strong>{plain(now.expect, 0)} of {now.of}</strong> technical questions right, and most likely between {now.low} and {now.high}.</p>
        <p class="prog-sub">Nobody publishes a pass mark, so this page counts {mark} or more as a pass. Today that would happen {aboutTimes(p)}. Fit questions are not in the number.</p>
        {best && !open ? <div class="row"><Button kind="main" size="l" onClick={() => practice(best.id)}>Practice {lower(best.id)}</Button><span class="prog-sub">It would raise this the most.</span></div> : <div class="row"><Button kind="main" size="l" onClick={goWarm}>{warmLabel}</Button>{!open && <span class="prog-sub">Nothing left would raise this much. Now and then is enough to keep it.</span>}</div>}
      </div>
      {points.length > 1 ? <Over points={points} /> : soon && !points.length ? <OverSoon /> : <p class="prog-sub prog-wait">After your next day of practice, this will also show how the number moves.</p>}
    </div></section>
  );
}
/** Skills that would still add something you could notice, the most useful first. */
const worth = (m: Mind, now: Readiness, has: ReadonlySet<SkillId>): Readiness['gains'] => now.gains.filter((g) => has.has(g.id) && g.gain >= 0.05 && canPractice(m, g.id));
const ASKED = { 5: 'Asked in almost every interview', 4: 'Asked often', 3: 'Comes up regularly', 2: 'Comes up now and then', 1: 'Comes up now and then' } as const;
const SO_FAR: Record<Standing, string> = { untried: 'and new to you', shaky: 'and still shaky', coming: 'and coming along', solid: 'and solid already', strong: 'and strong already' };
/** The five skills that would add the most, with the reason for each and one press to work on it. */
function Raise({ m, now, has }: { m: Mind; now: Readiness; has: ReadonlySet<SkillId> }) {
  const best = worth(m, now, has).slice(0, 5), more = sum(best.map((g) => g.gain));
  if (!best.length || plain(now.expect + more) === plain(now.expect)) return null;
  const lesson = (id: SkillId) => { const l = lessonList.find((x) => x.id === id); return l && !isDone('lesson', id) ? <LinkButton aria-label={`Lesson, ${minutes(l.minutes)}, ${skill(id).name}`} onClick={() => go('lesson', slug(id))}>Lesson, {minutes(l.minutes)}</LinkButton> : null; };
  return (
    <Part title="What would raise it most" say={<p>{best.length === 1 ? 'Getting this one solid' : `Getting ${best.length === 2 ? 'both' : `all ${count(best.length)}`} solid`} would take you from {plain(now.expect)} to about {plain(now.expect + more)} of {now.of}.</p>}>
      <ol class="raise">
        {best.map(({ id }) => <li key={id}><div><button type="button" class="link raise-name" onClick={() => go('skill', slug(id))}>{skill(id).name}</button><p class="soft">{ASKED[skill(id).asks]}, {SO_FAR[standing(m.skills.get(id)!)]}.</p></div><div class="row">{lesson(id)}<Button size="s" aria-label={`Practice ${skill(id).name}`} onClick={() => practice(id)}>Practice</Button></div></li>)}
      </ol>
    </Part>
  );
}

const signed = (x: number): string => minus(fmt(x, 'num', { sign: true, parens: false }));
/** What changed since a week before the last answer, topic by topic. The rows and the remainder add up to the change in the sentence. */
function MovedIt({ m, now, who }: { m: Mind; now: Readiness; who: Me }) {
  const r = useMemo(() => moved(m, now, who), [m, now]);
  if (!r) return <Part title="What moved it" say={<p>A few more answers, and this will say which topics moved the number and by how much.</p>} />;
  const from = roundTo(r.before, 1), to = roundTo(r.after, 1), by = roundTo(to - from, 1), rows = r.topics.map((t) => ({ ...t, size: Math.abs(t.by), by: roundTo(t.by, 1) })).filter((t) => t.by).slice(0, 5), rest = roundTo(by - sum(rows.map((t) => t.by)), 1), most = Math.max(...rows.map((t) => t.size), 0.1);
  const since = r.since ? `since ${longDay(r.since)}` : `since your first ${FIRST} answers`, all = r.topics.flatMap((t) => t.skills), tries = sum(all.map((s) => s.tries));
  return (
    <Part title="What moved it" say={<p>{by === 0 ? `About the same ${since}: ${plain(to)} of ${now.of}.` : `${by > 0 ? 'Up' : 'Down'} ${plain(Math.abs(by))} ${since}, from ${plain(from)} to ${plain(to)} of ${now.of}.`}{!rows.length && ` The ${many(tries, 'answer')} since then ${tries === 1 ? 'was' : 'were'} about what this page expected of you.`}</p>}>
      {rows.length > 0 && (
        <ul class="moves">
          {rows.map((t) => (
            <li key={t.id}>
              <strong>{topic(t.id).name}</strong><b>{signed(t.by)}</b>
              <span class="move-bar" aria-hidden="true"><i class={t.by < 0 ? 'down' : undefined} style={{ inlineSize: `${(t.size / most) * 50}%` }} /></span>
              <p class="soft">{list([...t.skills.filter((s) => s.tries).slice(0, 2).map((s) => `${s.right} of ${s.tries} right on ${lower(s.id)}`), ...(t.skills.length > 2 ? [many(t.skills.length - 2, 'other skill')] : [])])}.</p>
            </li>
          ))}
          {rest !== 0 && <li class="moves-rest"><span class="soft">Everything else, a little each</span><b>{signed(rest)}</b></li>}
        </ul>
      )}
    </Part>
  );
}

/** For someone who has not answered anything yet: what this page will hold, and what it takes. */
const Coming = () => (
  <Part title="What will be here" say={<p>All of it is worked out from your answers, so there is nothing to fill in.</p>}>
    <ul class="coming">
      <li><strong>Where you stand in each topic</strong><span class="soft">After six answers in it.</span></li>
      <li><strong>Whether you can trust the feeling of being sure</strong><span class="soft">After {count(FEW)} answers you said you were sure of.</span></li>
      <li><strong>Every question you missed, ready to try again</strong><span class="soft">From the first one.</span></li>
      <li><strong>What moved the number, and what would raise it most</strong><span class="soft">After {FIRST} answers.</span></li>
    </ul>
  </Part>
);

// ------------------------------------------------------------------------------------------------ knowing what you know

function Sure({ m, who, wrong }: { m: Mind; who: Me; wrong: Misses }) {
  const s = useMemo(() => sureness(m.attempts), [m]), said = s.rows.find((r) => r.sure === 2)?.n ?? 0, traps = wrong.open.filter((x) => x.sure);
  const title = 'How well you know what you know';
  if (s.kind === 'few') return (
    <Part title={title} say={who.askSure ? <p>{cap(count(FEW - said))} more {FEW - said === 1 ? 'answer' : 'answers'} that you say you are sure of, and this can tell you whether to trust that feeling.</p> : <><p>Say how sure you are before each check, and this will show how often you are right when you feel sure.</p><div class="row"><Button size="s" onClick={() => { me.set({ askSure: true }); toast('It asks from the next question on.'); }}>Ask me each time</Button></div></>}>{s.rows.length > 0 && <Felt rows={s.rows} />}</Part>
  );
  return (
    <Part title={title} say={<><p class="prog-big">{s.say}</p></>}>
      <Felt rows={s.rows} />
      <p>{s.advice}</p>
      {traps.length > 0 && <div class="row"><Button size="s" onClick={() => goOver(traps, 'progress')}>{traps.length === 1 ? 'Go over the one you were sure of and missed' : `Go over ${traps.length > 10 ? 'ten' : count(traps.length)} you were sure of and missed`}</Button></div>}
    </Part>
  );
}
const Felt = ({ rows }: { rows: ReturnType<typeof sureness>['rows'] }) => <ul class="felt">{rows.map((r) => <li key={r.sure}><strong>{r.name}</strong><Tens share={r.right / r.n} /><span class="soft">{r.right} of {r.n} right</span></li>)}</ul>;

// ------------------------------------------------------------------------------------------------ what went wrong

function Wrong({ m, wrong: { open, cleared } }: { m: Mind; wrong: Misses }) {
  const few = open.slice(0, 4), since = cleared ? ` ${cleared === 1 ? 'One more has' : `${cap(count(cleared))} more have`} gone right since you missed ${cleared === 1 ? 'it' : 'them'}.` : '';
  if (!open.length) return <Part title="What you got wrong" say={<p>{cleared ? `Nothing is left. ${cleared === 1 ? 'The one' : `All ${count(cleared)}`} you missed ${cleared === 1 ? 'has' : 'have'} gone right since.` : 'Nothing yet. A question you miss will wait here until you get it right.'}</p>} />;
  return (
    <Part title="What you got wrong" say={<><p>{open.length === 1 ? 'One question' : `${cap(count(open.length))} questions`} you missed and have not got right since.{since}</p>{open.length > few.length && <p><LinkButton onClick={() => go('missed')}>See all {open.length}, by skill</LinkButton></p>}</>}>
      <ul class="misses">{few.map((x) => <MissRow key={x.key} x={x} m={m} back="progress" named />)}</ul>
    </Part>
  );
}

// ------------------------------------------------------------------------------------------------ the last seven days

function Week({ m, now, who, has, things }: { m: Mind; now: Readiness; who: Me; has: ReadonlySet<SkillId>; things: ReturnType<typeof done.all> }) {
  const w = useMemo(() => lookBack(m, now, who, things, has), [m, now, things]), first = !m.attempts.length, run = useSource(running), left = run?.lines.filter((l) => l.score == null).length ?? 0, open = !!run && left > 0 && left < run.lines.length;
  if (!w) return null;
  return (
    <Part title="The last seven days">
      <div class="week">{w.says.map((s) => <p key={s}>{s}</p>)}</div>
      <div class="row">{open && !w.next ? <Button kind="main" onClick={() => go('session')}>Carry on, {left} left</Button> : <Button kind="main" onClick={() => (w.next ? practice(w.next) : warmUp(who, first))}>Next: {w.next ? lower(w.next) : `a warm-up, ${minutes(first ? 5 : who.minutes)}`}</Button>}</div>
    </Part>
  );
}
