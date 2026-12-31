/** The lesson screen: every lesson there is, or one of them, a step at a time. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { finish, isDone } from '~/core/app';
import type { Lesson } from '~/core/lesson';
import { many } from '~/core/fmt';
import { newSeed } from '~/core/rng';
import { back, go, router } from '~/core/router';
import { skillFromSlug } from '~/core/skills';
import { now } from '~/core/time';
import { speaker } from '~/core/voice';
import { lessonFor } from '~/practice/library';
import { Button, Empty, IconButton, LinkButton, Waiting } from '~/ui/controls';
import { useKeys, useLoad, useSource, useStill, useTitle } from '~/ui/hooks';
import { bookmarks } from './bookmarks';
import { Ending } from './Ending';
import { GO_ON } from './GoOn';
import { LessonList } from './LessonList';
import { answer, atEnd, begin, bookmark, moveOn, openAt, type Visit } from './place';
import { Step } from './Step';

export function LessonPage() {
  const { arg } = useSource(router);
  return arg ? <Find key={arg} name={arg} /> : <LessonList />;
}

function Find({ name }: { name: string }) {
  const id = skillFromSlug(name), { value: lesson, error, again } = useLoad(async () => (id ? await lessonFor(id) : null), [id]);
  if (error) return <div class="page read stack"><h1>This lesson did not load</h1><p>Check your connection and try again. Your place is kept.</p><div class="row"><Button kind="main" onClick={again}>Try again</Button><Button onClick={() => go('lesson')}>All lessons</Button></div></div>;
  if (lesson === undefined) return <div class="page"><Waiting>Opening the lesson</Waiting></div>;
  if (!lesson) return <div class="page read"><Empty page title="There is no lesson on this yet." action={<Button onClick={() => go('lesson')}>All lessons</Button>} /></div>;
  return <Reader lesson={lesson} />;
}

function Reader({ lesson }: { lesson: Lesson }) {
  const { id, steps } = lesson, still = useStill(), top = useRef<HTMLDivElement>(null), opened = useRef(false);
  const [visit, set] = useState<Visit>(() => openAt(steps, bookmarks.one(id), isDone('lesson', id), newSeed())), [retry, tryAgain] = useState<number | null>(null);
  const { at, whole } = visit, last = atEnd(steps, visit), asking = !whole && steps[at].type === 'try' && !visit.answered.includes(at);
  const keep = (v: Visit) => {
    set(v);
    if (v.whole) return;
    if (atEnd(steps, v)) { bookmarks.remove(id); finish('lesson', id); } else bookmarks.put(id, bookmark(steps, v, now()));
  };
  const next = () => { speaker.stop(); tryAgain(null); keep(moveOn(steps, visit)); };
  useTitle(lesson.title);
  // A lesson has the window to itself, like a session does.
  useEffect(() => { document.documentElement.classList.add('in-lesson'); return () => { document.documentElement.classList.remove('in-lesson'); speaker.stop(); }; }, []);
  useEffect(() => {
    const again = opened.current;
    opened.current = true;
    if (whole || !at) { if (again) scrollTo(0, 0); top.current?.focus({ preventScroll: true }); return; }
    const el = document.getElementById(`step-${at}`);
    // A question may have put the cursor in its first box already. Otherwise the step itself takes the focus, and says which one it is.
    if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'start', behavior: again && !still ? 'smooth' : 'auto' });
  }, [at]);
  useKeys((k, e) => {
    if (k === 'Escape') {
      const el = e.target instanceof HTMLElement ? e.target : null;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) { el.blur(); return true; }
      back('lesson');
      return true;
    }
    // While an earlier question is open again, Enter belongs to it.
    if (k !== 'Enter' || retry !== null || (e.target as Element).closest?.('button, a, summary, textarea, select, input:not([type=range])')) return;
    const b = document.getElementById(GO_ON);
    b?.click();
    return !!b;
  });
  const body = steps.slice(0, last ? steps.length - 1 : at + 1);
  return (
    <div class="lesson" ref={top} tabIndex={-1}>
      <header class="session-top">
        <IconButton icon="close" label="Leave the lesson" onClick={() => back('lesson')} />
        <ol class="session-steps" aria-label={whole ? 'Finished' : `Step ${at + 1} of ${steps.length}`}>{steps.map((_, i) => <li key={i} class={i < at || last ? 'done' : i === at ? 'now' : undefined} />)}</ol>
        <span class="session-count" aria-hidden="true">{whole ? many(steps.length, 'step') : `${at + 1} of ${steps.length}`}</span>
      </header>
      <div class="lesson-body">
        <div class="lesson-head">
          <h1>{lesson.title}</h1>
          <p class="lead">{lesson.blurb}</p>
          {whole && <div><LinkButton onClick={() => keep(begin(newSeed()))}>Take it again, one step at a time</LinkButton></div>}
        </div>
        {body.map((_, i) => (
          <Step key={`${visit.seed}-${i}`} lesson={lesson} n={i} live={!whole && i === at} seed={visit.seed} answered={visit.answered.includes(i)} onAnswer={() => { tryAgain(null); keep(answer(visit, i)); }} onNext={next} retry={retry} onRetry={asking ? undefined : tryAgain} />
        ))}
      </div>
      {last && <Ending lesson={lesson} n={steps.length - 1} />}
    </div>
  );
}
