/** One skill: how you stand, what to do about it, and everything there is on it. */
import { useMemo } from 'preact/hooks';
import { catalog, isDone, mindSource } from '~/core/app';
import { many, minutes, uncap } from '~/core/fmt';
import { chance, STANDING, standing } from '~/core/mastery';
import { dueAt } from '~/core/memory';
import { back, go, router } from '~/core/router';
import { skill, skillFromSlug, slug, topic, type SkillId } from '~/core/skills';
import { now } from '~/core/time';
import { dealsOn, standing as dealt } from '~/deals/shelf';
import { lessonList } from '~/generated/catalog';
import { KINDS, modelsOn, slugOf, standing as built } from '~/models/shelf';
import { timesInTen } from '~/progress/say';
import { Button, Empty, LinkButton } from '~/ui/controls';
import { useLoad, useSource, useTitle } from '~/ui/hooks';
import { Icon } from '~/ui/Icon';
import { Rich, words } from '~/ui/Rich';
import { topicQuestions } from './library';
import { begin, pick, running, startSession, unfinishedDrill } from './run';

const LEVEL = { 1: 'Warm-up', 2: 'Interview level', 3: 'Hard follow-up' } as const;
/** "d:acct.wc/days:2" and "d:acct.wc/days:3" belong together. */
function byDrill<T extends { item: string }>(items: readonly T[]): T[][] {
  const by = new Map<string, T[]>();
  for (const d of items) { const k = d.item.slice(0, d.item.lastIndexOf(':')); by.set(k, [...(by.get(k) ?? []), d]); }
  return [...by.values()];
}

/** Those where one thing happens to a company and is followed through its statements. There can be many, so they come after the others. */
const isEvent = (item: string): boolean => /\/(walk|quick)-/.test(item);

export function SkillPage() {
  const id = skillFromSlug(useSource(router).arg ?? ''), mind = useSource(mindSource);
  const run = useSource(running);
  const resume = id && run?.back === `skill-${slug(id)}` ? unfinishedDrill(run) : undefined;
  useTitle(id ? skill(id).name : 'Practice');
  const items = useMemo(() => catalog().filter((c) => c.skills[0] === id), [id]);
  const models = useMemo(() => (id ? modelsOn(id) : []), [id]), inDeals = useMemo(() => (id ? dealsOn(id) : []), [id]);
  const { value: questions } = useLoad(async () => (id ? (await topicQuestions(skill(id).topic)).filter((q) => q.skills[0] === id) : []), [id]);
  if (!id) return <div class="page read"><Empty page title="There is no skill by that name." action={<Button onClick={() => go('practice')}>Back to Practice</Button>} /></div>;
  const s = skill(id), state = mind.skills.get(id)!, lesson = lessonList.find((l) => l.id === id), drills = items.filter((i) => i.type === 'drill'), tried = items.filter((i) => mind.cards.has(i.item)), due = tried.filter((i) => dueAt(mind.cards.get(i.item)!) <= now()).length, before = s.after.map((a) => skill(a as SkillId)).filter((a) => standing(mind.skills.get(a.id as SkillId)!) === 'untried' || standing(mind.skills.get(a.id as SkillId)!) === 'shaky');
  const last = new Map<string, boolean>();
  const loose = new Set(drills.filter((d) => d.kind === 'rapid' || d.kind === 'recall').map((d) => d.item)); // these count as right on the page from 80% on
  for (const a of mind.attempts) if (a.skills[0] === id) last.set(a.item, loose.has(a.item) ? a.right : a.score >= 0.999);
  const go2 = () => startSession({ only: { skill: id }, title: s.name, back: `skill-${slug(id)}` });
  return (
    <div class="page">
      <LinkButton onClick={() => back('practice')}><Icon name="left" size={16} />{topic(s.topic).name}</LinkButton>
      <header class="skill-head">
        <h1>{s.name}</h1>
        <p class="lead">{s.can}</p>
        <p class="soft">{STANDING[standing(state)]}.{state.tries ? ` You would get an interview-level question right about ${timesInTen(chance(state, 2))}.` : ''}{due ? ` ${many(due, 'question')} due again.` : ''} {s.asks >= 5 ? 'Asked in almost every interview.' : s.asks >= 4 ? 'Asked often.' : s.asks >= 3 ? 'Comes up regularly.' : 'Comes up now and then.'}</p>
        {before.length > 0 && !state.tries && <p class="soft">Feels steep? Start with {before.map((b, i) => <span key={b.id}>{i > 0 && ' or '}<button type="button" class="link" onClick={() => go('skill', slug(b.id))}>{uncap(b.name)}</button></span>)}.</p>}
        <div class="row">
          <Button kind="main" size="l" disabled={!items.length} onClick={go2}>Practice this</Button>
          {lesson && <Button size="l" icon="book" onClick={() => go('lesson', slug(id))}>{isDone('lesson', id) ? 'Read the lesson again' : `Lesson, ${minutes(lesson.minutes)}`}</Button>}
        </div>
      </header>
      {drills.length > 0 && (
        <section class="section">
          <h2>Drills</h2>
          <p class="soft">Three questions with fresh numbers, at the level you pick.</p>
          <ul class="skill-rows">
            {byDrill([...drills.filter((d) => !isEvent(d.item)), ...drills.filter((d) => isEvent(d.item))]).map((levels) => (
              <li key={levels[0].item} class="drill-row">
                <strong>{levels[0].name}</strong>
                <span class="drill-levels">
                  {levels.map((d) => {
                    const seen = last.has(d.item), won = last.get(d.item) === true, carry = resume === d.item;
                    return <Button key={d.item} size="s" icon={won ? 'check' : undefined} aria-label={`${d.name}, ${LEVEL[d.level].toLowerCase()}${carry ? ', carry on' : won ? ', done before' : seen ? ', tried before' : ''}`} onClick={() => carry ? go('session') : begin({ title: d.name, lines: [pick(d.item), pick(d.item), pick(d.item)], back: `skill-${slug(id)}` })}>{LEVEL[d.level]}{carry ? ' (carry on)' : seen && !won ? ' (tried)' : ''}</Button>;
                  })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {models.length > 0 && (
        <section class="section">
          <h2>Build it</h2>
          <p class="soft">In a spreadsheet that works like Excel.</p>
          <ul class="skill-rows">
            {models.map((m) => (
              <li key={m.id}>
                <button type="button" class="skill-row" onClick={() => go('model', slugOf(m.id))}>
                  <span><strong>{m.title}</strong><small>{KINDS[m.kind].name}, {minutes(m.minutes)}</small></span>
                  <span class="stand">{{ new: 'New', started: 'On your desk', done: 'Done before' }[built(m).state]}</span>
                  <Icon name="right" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {inDeals.length > 0 && (
        <section class="section">
          <h2>Use it in a deal</h2>
          <p class="soft">You run the sale of a company, and this comes up on the way.</p>
          <ul class="skill-rows">
            {inDeals.slice(0, 3).map((d) => (
              <li key={d.id}>
                <button type="button" class="skill-row" onClick={() => go('deal', d.id)}>
                  <span><strong>{d.title}</strong><small>{d.company}, {minutes(d.minutes)}</small></span>
                  <span class="stand">{{ new: 'New', started: 'On your desk', done: 'Done before' }[dealt(d.id).state]}</span>
                  <Icon name="right" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!!questions?.length && (
        <section class="section">
          <h2>What they ask</h2>
          <p class="soft">{many(questions.length, 'question')}, most common first. Open one to read a good answer, or answer it out loud.</p>
          <ul class="q-list">
            {[...questions].sort((a, b) => b.asks - a.asks || a.level - b.level).map((q) => (
              <li key={q.id}>
                <details>
                  <summary><span><Rich text={q.ask} line /></span><Icon name="down" size={18} /></summary>
                  <div class="q-body">
                    <p class="q-short">{words(q.short)}</p>
                    <Rich text={q.full} />
                    {q.trap && <aside class="call call-trap"><strong class="call-head">Watch out</strong><Rich text={q.trap} /></aside>}
                    {q.follow && <div class="stack" style={{ '--gap': '10px' }}><h3>What they ask next</h3>{q.follow.map((f) => <div key={f.ask}><p><strong><Rich text={f.ask} line /></strong></p><Rich text={f.answer} /></div>)}</div>}
                    <div class="row"><Button size="s" onClick={() => begin({ title: s.name, lines: [pick(`q:${q.id}`)], back: `skill-${slug(id)}` })}>Answer this one</Button></div>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!items.length && <Empty title="Nothing here yet.">This skill has no questions yet.</Empty>}
    </div>
  );
}
