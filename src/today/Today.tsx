/** The first screen. One button, the truth about where you stand, and what is coming up. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { dates, isDone, me, mindSource, nextDate, toys } from '~/core/app';
import { cap, list, many, minutes, plain, uncap } from '~/core/fmt';
import { readiness } from '~/core/mastery';
import { canPractice, nextSkill } from '~/core/planner';
import { hash } from '~/core/rng';
import { go } from '~/core/router';
import { skill, slug, type SkillId } from '~/core/skills';
import { inDays, longDay, today, weekday } from '~/core/time';
import { deals, nextListed } from '~/deals/shelf';
import { lessonList, modelList } from '~/generated/catalog';
import { Glass, SHELF } from '~/lucite/Glass';
import { kept as models, nextModel, slugOf, standing } from '~/models/shelf';
import { preview, running, startSession } from '~/practice/run';
import { FIRST } from '~/progress/over';
import { count } from '~/progress/say';
import { kept, KINDS, kindOn } from '~/puzzle/state';
import { Button, LinkButton } from '~/ui/controls';
import { usePhone, useSource, useTick, useTitle } from '~/ui/hooks';
import { useDark } from '~/ui/Shell';
import { Hallway } from './Hallway';

const TIMES = [5, 10, 20];

export function Today() {
  const who = useSource(me), mind = useSource(mindSource), run = useSource(running), phone = usePhone(), day = today();
  useSource(dates); useSource(toys); useTurn();
  useTitle('Today');
  const [length, setLength] = useState(who.minutes), seed = hash(`${day}${mind.attempts.length}${length}`);
  const plan = useMemo(() => preview({ minutes: length, seed }), [seed, who]);
  const r = useMemo(() => readiness(mind, who.also), [mind, who.also]);
  const next = nextDate(), first = !mind.attempts.length, need = FIRST - mind.attempts.length, left = run?.lines.filter((l) => l.score == null).length ?? 0, open = !!run && left > 0 && left < run.lines.length;
  const interview = next?.day === day && next.kind === 'interview';
  const gain = r.gains.find((g) => canPractice(mind, g.id));
  const about = [...new Set(plan.map((p) => uncap(skill(p.item.skills[0]).name)))], secs = plan.reduce((a, p) => a + p.seconds, 0);
  const lesson = lessonList.find((l) => l.id === nextLesson(nextSkill(mind, who.also)));
  return (
    <div class="today">
      <section class="hero on-field">
        <div class="hero-inner">
          <div class="hero-words">
            <p class="hero-day">{next ? <button type="button" class="link" onClick={() => go('firms')}>{weekday(day)}. {next.title}{next.firm ? ` with ${next.firm}` : ''} is {inDays(next.day)}.</button> : <>{longDay(day)}.</>}</p>
            <h1>{first ? 'Let’s see where you stand.' : r.known ? <>If the interview were today, you would get about <span class="hero-n">{plain(r.expect, 0)} of {r.of}</span>.</> : 'You are on your way.'}</h1>
            {!first && !r.known && <p class="hero-sub">{need > 0 ? `${cap(count(need))} ${need === 1 ? 'more answer' : 'more answers'}, on three topics or more, and this page will tell you how an interview would go.` : 'Your answers are all on a few topics so far. A mixed warm-up would let this page say how one would go.'}</p>}
            {r.known && <p class="hero-sub">Most likely between {r.low} and {r.high}. {gain && !interview ? <>What would raise it most: <button type="button" class="link" onClick={() => go('skill', slug(gain.id))}>{uncap(skill(gain.id).name)}</button>.</> : null}</p>}
            {interview && <div class="hero-go"><Button kind="main" size="l" onClick={() => go('firms')}>{next.firm ? 'Open today’s interview' : 'Add the firm for today'}</Button></div>}
            {open ? (
              <div class="hero-go"><Button kind={interview ? 'plain' : 'main'} size="l" onClick={() => go('session')}>Carry on, {left} left</Button><Button size="l" onClick={() => startSession({ minutes: length, seed })}>Start fresh</Button></div>
            ) : (
              <div class="hero-go"><Button kind={interview ? 'plain' : 'main'} size="l" disabled={!plan.length} onClick={() => startSession({ minutes: length, seed, look: first, title: first ? 'Where you stand' : 'Warm-up' })}>{first ? 'Start with 5 minutes' : `Warm up, ${minutes(length)}`}</Button>
                {!first && <span class="hero-times" role="group" aria-label="How long">{TIMES.map((t) => <button key={t} type="button" aria-pressed={t === length} onClick={() => setLength(t)}>{t} min</button>)}</span>}</div>
            )}
            {plan.length > 0 && !open && <p class="hero-plan">{many(plan.length, 'question')}, about {minutes(Math.max(1, secs / 60))}{about.length ? `: ${list([...about.slice(0, 3), ...(about.length > 3 ? [many(about.length - 3, 'more topic', 'more topics')] : [])])}` : ''}.</p>}
          </div>
          <div class="hero-glass"><Glass field="#1f33ff" width={phone ? 300 : 420} height={phone ? 190 : 270} toy={{ shape: 'plate', title: who.name || 'Your name', line: who.target || 'Summer analyst', tint: 0, seed: who.plate }} /></div>
        </div>
      </section>
      <div class="page today-rest">
        <Hallway key={day} />
        <Puzzle />
        {lesson && !interview && (
          <section class="today-row">
            <div><h2>{lesson.title}</h2><p class="soft">{lesson.blurb}</p></div>
            <Button icon="book" onClick={() => go('lesson', slug(lesson.id))}>Lesson, {minutes(lesson.minutes)}</Button>
          </section>
        )}
        {!first && !interview && <Longer />}
        <Shelf />
      </div>
    </div>
  );
}
/** Draws the page again when the day turns, or when what comes next is over: it can be left open overnight. */
function useTurn(): void {
  const say = () => `${today()} ${nextDate()?.id ?? ''}`, [, turn] = useState(say), look = () => turn(say());
  useTick(60_000, true, look);
  useEffect(() => { document.addEventListener('visibilitychange', look); return () => document.removeEventListener('visibilitychange', look); }, []);
}
const nextLesson = (id: SkillId): SkillId | undefined => (lessonList.some((l) => l.id === id) && !isDone('lesson', id) ? id : lessonList.find((l) => !isDone('lesson', l.id))?.id);

/** One small thing that is different every day. */
function Puzzle() {
  const day = today(), k = useSource(kept).get(day), kind = KINDS[kindOn(day)], done = k?.doneAt != null;
  return (
    <section class="today-row">
      <div><h2>{kind.title}</h2><p class="soft">{done ? `Today’s puzzle, done for ${Math.round((k.score ?? 0) * 100)} of 100 points.` : kind.about}</p></div>
      <Button icon="puzzle" kind={done ? 'quiet' : 'plain'} onClick={() => go('puzzle')}>{done ? 'Look at it again' : k ? 'Carry on' : `Today’s puzzle, ${minutes(kind.minutes)}`}</Button>
    </section>
  );
}

/** One longer thing for somebody who has the time: whatever lies open, else a deal on some days and a model on the others. */
function Longer() {
  useSource(deals); useSource(models);
  const deal = nextListed(), model = nextModel(modelList), begun = !!model && standing(model).state === 'started', turn = hash(`${today()} longer`) % 2 === 0;
  const sell = deal && (!model || (deal.on && begun ? deal.kept!.at >= (models.one(model.id)?.at ?? 0) : deal.on || (!begun && turn)));
  if (sell) {
    return (
      <section class="today-row">
        <div><h2>{deal.deal?.title ?? 'A company nobody has seen'}</h2><p class="soft">{deal.deal?.hook ?? 'You are in the middle of selling it.'}</p></div>
        <Button icon="phone" onClick={() => go('deal', deal.slug)}>{deal.on ? `Carry on from day ${deal.kept!.day}` : `Deal, ${minutes(deal.deal!.minutes)}`}</Button>
      </section>
    );
  }
  if (!model) return null;
  return (
    <section class="today-row">
      <div><h2>{model.title}</h2><p class="soft">{model.blurb}</p></div>
      <Button icon="sheet" onClick={() => go('model', slugOf(model.id))}>{begun ? 'Carry on with the model' : `Model, ${minutes(model.minutes)}`}</Button>
    </section>
  );
}

/** The deals closed and tests passed so far, in glass. Not shown until there is one. */
function Shelf() {
  const all = toys.all().sort((a, b) => b.at - a.at), wall = useDark() ? SHELF.dark : SHELF.light, phone = usePhone();
  if (!all.length) return null;
  return (
    <section class="shelf">
      <div class="spread"><h2>Your shelf</h2><LinkButton onClick={() => go('progress')}>See all {all.length}</LinkButton></div>
      <div class="shelf-row" style={{ background: wall }} role="group" aria-label="The newest ones" tabIndex={phone ? 0 : undefined}>{all.slice(0, 5).map((t) => <Glass key={t.id} toy={t} width={170} height={190} field={wall} />)}</div>
    </section>
  );
}
