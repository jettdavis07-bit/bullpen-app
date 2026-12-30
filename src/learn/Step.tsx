/** One step of a lesson: words, a picture, people talking, a question, something to play with, or a line-by-line working. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { me, remember } from '~/core/app';
import type { Lesson, LessonStep } from '~/core/lesson';
import { hash, Rng } from '~/core/rng';
import { speaker } from '~/core/voice';
import { Blocks, Quote } from '~/ui/Blocks';
import { Button } from '~/ui/controls';
import { useSource, useStill } from '~/ui/hooks';
import { Formula, Rich } from '~/ui/Rich';
import { Solution, TaskView, type Result } from '~/ui/task/TaskView';
import { GoOn } from './GoOn';
import { itemFor, taskFor } from './place';
import { PlayView } from './PlayView';

type Of<T extends LessonStep['type']> = Extract<LessonStep, { type: T }>;

export interface StepProps {
  lesson: Lesson;
  /** Which step, counting from 0. */
  n: number;
  /** The one being worked on. Every other step is there to look back at. */
  live: boolean;
  seed: number;
  /** This question was answered earlier, before the page was opened again. */
  answered: boolean;
  onAnswer(): void;
  onNext(): void;
  /** The question opened again to have another go at, if any. One at a time, because questions listen to the keyboard. */
  retry: number | null;
  onRetry?: (n: number) => void;
}

export function Step(p: StepProps) {
  const { lesson, n, live } = p, step = lesson.steps[n], next = live ? p.onNext : undefined;
  return (
    <section class={`step step-${step.type}`} id={`step-${n}`} tabIndex={-1} aria-label={`Step ${n + 1} of ${lesson.steps.length}`}>
      {step.type === 'text' && <><Rich text={step.text} />{next && <GoOn onClick={next} />}</>}
      {step.type === 'show' && <>{step.text && <Rich text={step.text} />}<Blocks of={[step.block]} />{step.after && <Rich text={step.after} />}{next && <GoOn onClick={next} />}</>}
      {step.type === 'scene' && <><Scene step={step} n={n} live={live} />{next && <GoOn onClick={next} />}</>}
      {step.type === 'walk' && <Walk step={step} onNext={next} />}
      {step.type === 'play' && <PlayView play={step.play} onNext={next} />}
      {step.type === 'try' && <Try {...p} step={step} />}
      {step.type === 'keep' && <aside class="call call-rule"><Rich text={step.text} /></aside>}
    </section>
  );
}

function Scene({ step, n, live }: { step: Of<'scene'>; n: number; live: boolean }) {
  const voice = useSource(speaker), mine = (i: number) => `lesson-${n}-${i}`, reading = voice.state !== 'idle' && !!voice.line?.startsWith(`lesson-${n}-`);
  const read = () => void speaker.read(step.lines.map((l, i) => ({ who: l.who, words: l.text, id: mine(i) })));
  useEffect(() => { if (live && me.get().aloud && voice.can) read(); }, []);
  return (
    <div class="scene">
      {step.lines.map((l, i) => <div key={i} class={`scene-line${reading && voice.line === mine(i) ? ' on' : ''}`}><Quote who={l.who} text={l.text} /></div>)}
      {voice.can && <div><Button kind="quiet" size="s" icon={reading ? 'stop' : 'speaker'} onClick={() => (reading ? speaker.stop() : read())}>{reading ? 'Stop reading' : 'Read it aloud'}</Button></div>}
    </div>
  );
}

function Walk({ step, onNext }: { step: Of<'walk'>; onNext?: () => void }) {
  const all = step.lines.length, [shown, show] = useState(onNext ? 1 : all), list = useRef<HTMLOListElement>(null), still = useStill();
  useEffect(() => { if (shown > 1 && onNext) list.current?.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' }); }, [shown]);
  return (
    <div class="walk">
      <h2>{step.title}</h2>
      <ol class="steps" aria-live="polite" ref={list}>
        {step.lines.slice(0, shown).map((l, i) => <li key={i} class={i ? 'line-in' : undefined}><Rich text={l.say} />{l.math && <Formula src={l.math} big />}{l.show && <Blocks of={[l.show]} />}</li>)}
      </ol>
      {onNext && (shown < all ? <GoOn onClick={() => show(shown + 1)}>Next line</GoOn> : <GoOn onClick={onNext} />)}
    </div>
  );
}

function Try({ lesson, step, n, live, seed, answered, onAnswer, onNext, retry, onRetry }: StepProps & { step: Of<'try'> }) {
  const [asked] = useState(live && !answered), [given, give] = useState(false), [turn, again] = useState(0), counts = useRef(!answered);
  const own = turn ? hash(`${seed}/${turn}`) : seed, task = useMemo(() => taskFor(step, new Rng(`${lesson.id}|${n}|${own}`)), [step, own]), item = itemFor(lesson, n);
  const got = (r: Result) => {
    // The first answer each time through is the one that says something about them.
    if (counts.current) remember({ ex: { item, skills: [lesson.id], level: 1 }, seed: own, verdict: r.verdict, ms: r.ms, hints: r.hints, where: 'lesson' });
    counts.current = false;
    give(true);
    onAnswer();
  };
  if (given || (asked && live) || retry === n) return <TaskView key={own} task={task} id={`${item}@${own}`} onResult={got} onNext={live ? onNext : undefined} nextLabel="Go on" />;
  return (
    <div class="past">
      <Rich text={task.prompt} />
      {task.show && <Blocks of={task.show} />}
      {onRetry && <div><Button size="s" onClick={() => { if (!counts.current) again(turn + 1); onRetry(n); }}>{answered ? 'Try it again' : 'Try it'}</Button></div>}
      <Solution of={task.solution} open={false} name="The answer" />
      {live && <GoOn onClick={onNext} />}
    </div>
  );
}
