/** The session itself: one question at a time, nothing else on the screen. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { fetchTask, warm } from './library';
import { answered, begin, pick, ready, running, setRun, startSession, unfinishedDrill, type Run } from './run';
import { catalog, finish, isDone, me, mind } from '~/core/app';
import type { Exercise } from '~/core/exercise';
import { many, minutes, plain } from '~/core/fmt';
import { STANDING, standing } from '~/core/mastery';
import { foundations, WHY } from '~/core/planner';
import { newSeed } from '~/core/rng';
import { go, placeOf } from '~/core/router';
import { skill, slug } from '~/core/skills';
import { lessonList } from '~/generated/catalog';
import { askFirst } from '~/ui/dialogs';
import { Button, IconButton, LinkButton, Waiting } from '~/ui/controls';
import { useKeys, useLoad, useSource, useTitle } from '~/ui/hooks';
import { PenTick } from '~/ui/Pen';
import { Rich } from '~/ui/Rich';
import { TaskView, type Result } from '~/ui/task/TaskView';
import { AskAbout } from './AskAbout';
import { FlagIt } from './flags';

export function Session() {
  const run = useSource(running);
  useEffect(() => { if (!run) go('today', undefined, { replace: true }); }, [run]);
  if (!run) return null;
  return <Going key={run.id} run={run} />;
}

/** Leaves the session. What is left stays on the first screen to pick up again. */
const returnTo = (to = 'today'): void => { const { screen, arg } = placeOf(to); go(screen, arg); };
const leave = (r: Run): void => {
  if (!unfinishedDrill(r) && !r.lines.some(l => l.score != null)) setRun(null);
  returnTo(r.back);
};

function Going({ run }: { run: Run }) {
  const firstOpen = () => { const i = run.lines.findIndex((l) => l.score == null); return i < 0 ? run.lines.length : i; };
  const [at, move] = useState(firstOpen), line = run.lines[at], top = useRef<HTMLDivElement>(null);
  const next = () => { move((i) => i + 1); scrollTo({ top: 0 }); };
  useTitle(run.title);
  useKeys((k, e) => {
    if (k !== 'Escape') return;
    const el = e.target instanceof HTMLElement ? e.target : null;
    if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) { el.blur(); return true; }
    leave(run);
    return true;
  });
  useEffect(() => { warm(run.lines[at + 1]); top.current?.focus({ preventScroll: true }); }, [at]);
  if (!line) return <Finish run={run} />;
  return (
    <div class="session" ref={top} tabIndex={-1}>
      <header class="session-top">
        <IconButton icon="close" label="Stop for now" onClick={() => leave(run)} />
        <ol class="session-steps" aria-label={`Question ${at + 1} of ${run.lines.length}`}>{run.lines.map((l, i) => <li key={i} class={i < at ? (l.right ? 'ok' : 'done') : i === at ? 'now' : undefined}>{i < at ? <span class="vh">{l.right ? 'right' : 'wrong'}</span> : i === at ? <span class="vh">now</span> : null}</li>)}</ol>
        <span class="session-count" aria-hidden="true">{at + 1} of {run.lines.length}</span>
      </header>
      <One key={at} run={run} at={at} onNext={next} last={at === run.lines.length - 1} />
    </div>
  );
}

function One({ run, at, onNext, last }: { run: Run; at: number; onNext(): void; last: boolean }) {
  const line = run.lines[at], { value: ex, error, again } = useLoad(() => fetchTask(line), [line.item, line.seed]), settings = me.get();
  // A question that has been taken out since: leave it out, and do not count it.
  useEffect(() => { if (ex === null) setRun(run.lines.length > 1 ? { ...run, lines: run.lines.filter((_, i) => i !== at) } : null); }, [ex]);
  if (error) return <div class="session-body stack"><p>This question did not load. Check your connection.</p><div class="row"><Button kind="main" onClick={again}>Try again</Button><Button onClick={onNext}>Skip it</Button></div></div>;
  if (!ex) return <div class="session-body"><Waiting>Setting it up</Waiting></div>;
  const done = (r: Result) => answered(run, at, { ex, verdict: r.verdict, ms: r.ms, sure: r.sure, hints: r.hints });
  return (
    <div class="session-body">
      <p class="session-what"><span>{skill(ex.skills[0]).name}</span><span class="dim">{WHY[line.why]}</span></p>
      <TaskView task={ex} id={`${ex.id}${line.seed}`} askSure={settings.askSure && !run.look} onResult={done} onNext={onNext} nextLabel={last ? 'Finish' : 'Next'} after={(r) => <After ex={ex} r={r} line={line.item} />} />
    </div>
  );
}

/** Things to do with a question once it is answered. */
export function After({ ex, r, line }: { ex: Exercise; r: Result; line: string }) {
  const [more, open] = useState<'ask' | null>(null), [retry, set] = useState<{ ex: Exercise; n: number } | null>(null);
  const again = async () => { const x = await fetchTask({ item: line, seed: newSeed() }); if (x) set({ ex: x, n: (retry?.n ?? 0) + 1 }); };
  return (
    <>
      <div class="after">
        {line.startsWith('d:') && <LinkButton onClick={() => void again()}>{retry ? 'Another one' : 'Same again, new numbers'}</LinkButton>}
        <AskAbout.Opener open={more === 'ask'} onOpen={() => open('ask')} />
        <LinkButton onClick={() => go('skill', slug(ex.skills[0]))}>More like this</LinkButton>
        <FlagIt ex={ex} />
      </div>
      {more === 'ask' && <AskAbout ex={ex} r={r} />}
      {retry && <section class="retry" key={retry.n}><h3>New numbers</h3><TaskView task={retry.ex} id={`${retry.ex.id}r${retry.n}`} onResult={() => {}} /></section>}
    </>
  );
}

/** The end: what happened, what moved, and one thing to do next. */
function Finish({ run }: { run: Run }) {
  const good = run.lines.filter((l) => l.right).length, ms = run.lines.reduce((a, l) => a + (l.ms ?? 0), 0), missed = run.lines.filter((l) => l.score != null && !l.right), now = useMemo(() => ready(), [run.id]);
  const skills = useMemo(() => { const m = mind(), of = new Map(catalog().map((c) => [c.item, c.skills[0]])), ids = [...new Set(run.lines.flatMap((l) => of.get(l.item) ?? []))]; return ids.map((id) => ({ id, s: standing(m.skills.get(id)!) })); }, [run.id]);
  /** After the first look: the lesson on what they missed that everything else stands on. */
  const lesson = useMemo(() => {
    if (!run.look) return undefined;
    const of = new Map(catalog().map((c) => [c.item, c.skills[0]])), ids = missed.flatMap((l) => of.get(l.item) ?? []).sort((a, b) => foundations(b) - foundations(a) || skill(b).asks - skill(a).asks);
    return ids.flatMap((id) => lessonList.find((l) => l.id === id && !isDone('lesson', id)) ?? [])[0];
  }, [run.id]);
  useTitle('Done');
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (run.look) finish('look', 'first'); heading.current?.focus({ preventScroll: true }); }, []);
  const close = (to = run.back ?? 'today') => { setRun(null); returnTo(to); };
  const gain = now.expect - (run.before ?? now.expect);
  return (
    <div class="session session-end">
      <div class="end-field on-field">
        <div class="end-inner">
          <h1 ref={heading} tabIndex={-1}>{run.look ? 'That is where you are starting from.' : good === run.lines.length ? 'All of them.' : `${good} of ${run.lines.length} right.`}</h1>
          <p>{many(run.lines.length, 'question')} in {minutes(ms / 60_000)}. {now.known ? <>If the interview were today, you would get about <strong>{plain(now.expect, 0)} of {now.of}</strong>.{Math.abs(gain) >= 0.15 && !run.look ? ` That is ${gain > 0 ? 'up' : 'down'} ${plain(Math.abs(gain), 1)} from before.` : ''}</> : 'A few more sessions and I can tell you how an interview would go.'}</p>
          <div class="row"><Button kind="main" size="l" onClick={() => close()}>Done</Button>{missed.length > 0 && <Button size="l" onClick={() => begin({ title: 'The ones you missed', lines: missed.map((l) => pick(l.item, { quick: l.quick, seed: l.item[0] === 'd' ? undefined : l.seed })), back: run.back })}>Go over {missed.length === 1 ? 'the one you missed' : `the ${missed.length} you missed`}</Button>}</div>
        </div>
      </div>
      <div class="page read stack" style={{ '--gap': '40px' }}>
        {lesson && (
          <section class="end-next">
            <h2>A good place to start</h2>
            <p><strong>{lesson.title}</strong> {lesson.blurb}</p>
            <Button icon="book" onClick={() => close(`lesson-${slug(lesson.id)}`)}>Lesson, {minutes(lesson.minutes)}</Button>
          </section>
        )}
        <section>
          <h2>{run.look ? 'What I asked about' : 'What you worked on'}</h2>
          <ul class="end-list">{skills.map(({ id, s }) => <li key={id}><button type="button" class="link" onClick={() => close(`skill-${slug(id)}`)}>{skill(id).name}</button>{!run.look && <span class={`stand stand-${s}`}>{STANDING[s]}</span>}</li>)}</ul>
        </section>
        <section>
          <h2>Question by question</h2>
          <EndLines run={run} />
        </section>
        <div class="row"><Button onClick={() => { if (!startSession({ title: 'Another round', back: run.back, skip: new Set(run.lines.map((l) => l.item)) })) close(); }}>Another {me.get().minutes} minutes</Button></div>
      </div>
    </div>
  );
}
function EndLines({ run }: { run: Run }) {
  const { value } = useLoad(() => Promise.all(run.lines.map((l) => fetchTask(l).catch(() => null))), [run.id]);
  return <ol class="end-lines">{run.lines.map((l, i) => <li key={i}><PenTick ok={!!l.right} seed={i} size={18} /><span>{value?.[i] ? <Rich text={value[i]!.kind === 'recall' || value[i]!.item.startsWith('q:') ? value[i]!.prompt : value[i]!.title} line /> : '…'}</span></li>)}</ol>;
}

/** Asks before throwing away a session that is under way. */
export async function dropRun(): Promise<boolean> { return (await askFirst({ title: 'Drop the session you started?', text: 'Your answers so far are kept. The rest of the questions go away.', yes: 'Drop it', no: 'Keep it' })) && (setRun(null), true); }
