/** One question from start to finish: the words, the answer area, checking, the marks, and the worked answer. */
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { check, type Response, type Verdict } from '~/core/check';
import type { Draft, Solution as Worked } from '~/core/exercise';
import type { Sure } from '~/core/mastery';
import { hash } from '~/core/rng';
import { Blocks } from '../Blocks';
import { Button, LinkButton } from '../controls';
import { useEvent, useKeys, useStopwatch } from '../hooks';
import { PenNote } from '../Pen';
import { Formula, Rich } from '../Rich';
import { ChoiceAnswer, EstimateAnswer, FlowAnswer, GridAnswer, NumberAnswer, WordAnswer } from './answers';
import { MatchAnswer, OrderAnswer, SortAnswer } from './arrange';
import { RapidAnswer, RecallAnswer } from './talk';
import { draftFor, keepDraft } from './draft';
import { blank, ready, type AnswerProps } from './types';

export interface Result { verdict: Verdict; response: Response; ms: number; sure?: Sure; hints: number }

export interface TaskViewProps {
  task: Draft;
  /** Changes when the question changes. */
  id: string;
  draftItem?: string;
  /** Called once, when it is checked. */
  onResult(r: Result): void;
  /** The way on, shown once it is checked. */
  onNext?(): void;
  nextLabel?: string;
  /** Ask how sure they are. The three answers are the check button. */
  askSure?: boolean;
  /** No hints and no marks: only that it was received. For timed tests. */
  exam?: boolean;
  /** Shown under the worked answer: other things to do with this question. */
  after?(r: Result): ComponentChildren;
  /** Leave out the worked answer; the caller shows its own. */
  bare?: boolean;
  /** Hide the prompt: the caller has already said it. */
  quietPrompt?: boolean;
}

const SURE: [Sure, string][] = [[0, 'A guess'], [1, 'Think so'], [2, 'Sure']];

export function TaskView({ task, id, draftItem, onResult, onNext, nextLabel = 'Next', askSure = false, exam = false, after, bare = false, quietPrompt = false }: TaskViewProps) {
  const [response, set] = useState<Response>(() => draftFor(id, task.kind) ?? blank(task)), [verdict, judge] = useState<Verdict | null>(null), [hints, hint] = useState(0), result = useRef<Result | null>(null), last = useRef<HTMLButtonElement>(null), foot = useRef<HTMLDivElement>(null), watch = useStopwatch(!verdict), latest = useRef(response), seed = useMemo(() => hash(id) % 1_000_003, [id]);
  latest.current = response;
  const change = (r: Response) => { latest.current = r; set(r); keepDraft(id, r, draftItem); };
  const own = task.kind === 'recall' || task.kind === 'rapid'; // these say themselves when they are done
  const submit = useEvent((sure?: Sure) => {
    if (result.current) return;
    const v = check(task, latest.current), r: Result = { verdict: v, response: latest.current, ms: Math.round(watch.ms()), sure, hints };
    result.current = r;
    keepDraft(id, null);
    judge(v);
    onResult(r);
    if (exam) onNext?.();
  });
  const can = ready(task, response), toLast = () => {
    if (askSure && !exam) {
      if (last.current && !last.current.disabled) last.current.focus();
      else foot.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus();
    } else if (can) submit();
  };
  const root = useRef<HTMLElement>(null);
  useKeys((k, e) => {
    // A question inside this one, "Same again, new numbers", answers for itself.
    const mine = (e.target as Element | null)?.closest?.('.task');
    if (mine && mine !== root.current) return;
    const busyEl = (e.target as Element | null)?.closest?.('button, a, summary, textarea, select') ?? document.activeElement?.closest?.('button, a, summary, textarea, select');
    if (verdict && onNext && k === 'Enter' && !busyEl) { onNext(); return true; }
    if (!verdict && can && !own) { if (askSure && !exam && '123'.includes(k) && task.kind !== 'number') { submit((+k - 1) as Sure); return true; } if (k === 'Enter' && !busyEl) { toLast(); return true; } }
  });
  // Bring the verdict into view, and put the keyboard on the way forward.
  const hintList = useRef<HTMLOListElement>(null);
  useEffect(() => { if (hints > 0) (hintList.current?.lastElementChild as HTMLElement | null)?.focus({ preventScroll: true }); }, [hints]);
  useEffect(() => {
    if (!verdict || exam) return;
    const t = setTimeout(() => {
      const nxt = foot.current?.querySelector<HTMLElement>('#next');
      nxt?.focus({ preventScroll: true });
      const v = document.getElementById(`v-${seed}`);
      v?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      if (nxt) { const b = nxt.getBoundingClientRect(); if (b.bottom > innerHeight || b.top < 0) nxt.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    }, 60);
    return () => clearTimeout(t);
  }, [verdict]);
  const p = { value: response, onChange: change, verdict: exam ? null : verdict, onSubmit: () => submit(), onLast: toLast, seed };
  return (
    <article ref={root} class={`task task-${task.kind}${verdict ? ' task-done' : ''}`}>
      {!quietPrompt && <div class="task-prompt" role="heading" aria-level={2} id={`p-${seed}`} tabIndex={-1}><Rich text={task.prompt} /></div>}
      {task.show && <div class="task-show"><Blocks of={task.show} /></div>}
      <div class="task-answer"><Area task={task} {...p} /></div>
      {!verdict && hints > 0 && <ol class="hints" ref={hintList} role="status" aria-live="polite">{task.hints!.slice(0, hints).map((h, i) => <li key={i} tabIndex={-1}><Rich text={h} /></li>)}</ol>}
      {!verdict && !own && (
        <div class="task-foot" ref={foot}>
          {askSure && !exam ? (
            <div class="sure" role="group" aria-label="How sure are you? Pressing one checks your answer.">
              <span class="sure-ask">How sure are you?</span>
              {SURE.map(([s, w]) => <Button key={s} ref={s === 1 ? last : undefined} disabled={!can} onClick={() => submit(s)}>{w}</Button>)}
            </div>
          ) : <Button kind="main" ref={last} disabled={!can} onClick={() => submit()}>{exam ? 'Lock it in' : 'Check'}</Button>}
          {!exam && <span class="task-help">
            {task.hints && hints < task.hints.length && <LinkButton onClick={() => hint(hints + 1)}>{hints ? 'Another hint' : 'Hint'}</LinkButton>}
            <LinkButton onClick={() => submit(0)}>Show me</LinkButton>
          </span>}
        </div>
      )}
      {verdict && !exam && result.current && (
        <div class="task-after" ref={foot}>
          <div class={`verdict${verdict.right ? ' verdict-right' : ''}`} id={`v-${seed}`} role="status">
            <PenNote text={verdict.headline} color={verdict.right ? 'green' : 'red'} />
            {verdict.note && task.kind !== 'recall' && <Rich text={verdict.note} />}
          </div>
          {onNext && <div class="row task-next"><Button kind="main" id="next" aria-describedby={`v-${seed}`} after="right" onClick={onNext}>{nextLabel}</Button></div>}
          <div class="task-more">
            {!bare && <Solution of={task.solution} open={!verdict.right || task.kind === 'recall'} name={task.kind === 'recall' ? 'A good answer' : undefined} fold={task.kind === 'flow' && !verdict.right} />}
            {task.kind === 'recall' && task.follow && <Follow of={task.follow} />}
            {after?.(result.current)}
          </div>
        </div>
      )}
    </article>
  );
}

function Area({ task, ...p }: { task: Draft } & Omit<AnswerProps<Draft['kind']>, 'task' | 'value' | 'onChange'> & { value: Response; onChange(v: Response): void }) {
  // Each area knows its own kind; the pair always matches because both come from the same task.
  const q = p as never;
  switch (task.kind) {
    case 'number': return <NumberAnswer task={task} {...(q as Omit<AnswerProps<'number'>, 'task'>)} />;
    case 'choice': return <ChoiceAnswer task={task} {...(q as Omit<AnswerProps<'choice'>, 'task'>)} />;
    case 'flow': return <FlowAnswer task={task} {...(q as Omit<AnswerProps<'flow'>, 'task'>)} />;
    case 'grid': return <GridAnswer task={task} {...(q as Omit<AnswerProps<'grid'>, 'task'>)} />;
    case 'estimate': return <EstimateAnswer task={task} {...(q as Omit<AnswerProps<'estimate'>, 'task'>)} />;
    case 'word': return <WordAnswer task={task} {...(q as Omit<AnswerProps<'word'>, 'task'>)} />;
    case 'order': return <OrderAnswer task={task} {...(q as Omit<AnswerProps<'order'>, 'task'>)} />;
    case 'match': return <MatchAnswer task={task} {...(q as Omit<AnswerProps<'match'>, 'task'>)} />;
    case 'sort': return <SortAnswer task={task} {...(q as Omit<AnswerProps<'sort'>, 'task'>)} />;
    case 'recall': return <RecallAnswer task={task} {...(q as Omit<AnswerProps<'recall'>, 'task'>)} />;
    case 'rapid': return <RapidAnswer task={task} {...(q as Omit<AnswerProps<'rapid'>, 'task'>)} />;
  }
}

/** The worked answer. Open when it was wrong; a press away when it was right. */
export function Solution({ of: s, open, name = 'How it works', fold = false }: { of: Worked; open: boolean; name?: string; /** Keep the steps behind a second press. */ fold?: boolean }) {
  const steps = s.steps.length > 0 && (
    <ol class="steps">
      {s.steps.map((x, i) => (
        <li key={i}>
          <Rich text={x.say} />
          {x.math && <Formula src={x.math} big />}
          {x.show && <Blocks of={[x.show]} />}
        </li>
      ))}
    </ol>
  );
  return (
    <details class="solution" open={open}>
      <summary><span>{name}</span></summary>
      <div class="solution-body">
        <div class="solution-answer"><Rich text={s.answer} /></div>
        {!fold && steps}
        {s.rule && <aside class="call call-rule"><strong class="call-head">Remember</strong><Rich text={s.rule} /></aside>}
        {s.say && s.say !== s.answer && <aside class="call call-say"><strong class="call-head">Say it like this</strong><Rich text={s.say} /></aside>}
        {fold && steps && <details class="solution-lines"><summary>Every line, explained</summary>{steps}</details>}
      </div>
    </details>
  );
}

function Follow({ of }: { of: { ask: string; answer: string }[] }) {
  return (
    <section class="follow">
      <h3>What they ask next</h3>
      {of.map((f) => <details key={f.ask}><summary><Rich text={f.ask} line /></summary><Rich text={f.answer} /></details>)}
    </section>
  );
}
