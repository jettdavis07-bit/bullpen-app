/** Answer areas you say or race through: spoken answers, and rapid fire. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { KeyPoint } from '~/core/exercise';
import { clock } from '~/core/fmt';
import { ear } from '~/core/voice';
import { ai } from '~/core/ai';
import { Button, Check, TextArea } from '../controls';
import { useSource, useStopwatch } from '../hooks';
import { NumberCell } from '../NumberCell';
import { PenTick, Struck } from '../Pen';
import { Rich } from '../Rich';
import { fmt } from '~/core/fmt';
import { readNumber } from '~/core/parse';
import { markAnswer } from './marker';
import type { AnswerProps } from './types';

/**
 * Say it out loud, or type it. Then either Claude reads it against the points, or the person ticks off what they covered.
 * Ticking works with no AI and no microphone, so this is never a dead end.
 */
export function RecallAnswer({ task, value, onChange, verdict, onSubmit }: AnswerProps<'recall'>) {
  const mic = useSource(ear), claude = useSource(ai), [stage, go] = useState<'say' | 'marking' | 'tick'>('say'), [problem, tell] = useState(''), watch = useStopwatch(!verdict && stage === 'say'), stop = useRef<AbortController | null>(null), live = mic.state === 'listening' || mic.state === 'starting', talk = task.talk ?? 40;
  const text = useRef(value.text);
  text.current = value.text;
  useEffect(() => () => { void ear.stop(); stop.current?.abort(); }, []);
  const listen = () => { if (live) void ear.stop(); else void ear.start((w) => { const t = text.current; onChange({ ...value, text: (t && !/\s$/.test(t) ? t + ' ' : t) + w }); }); };
  const mark = async () => {
    await ear.stop();
    go('marking'); tell('');
    stop.current = new AbortController();
    try {
      const r = await markAnswer(task, text.current, stop.current.signal);
      onChange({ ...value, text: text.current, hit: r.hit, by: 'claude', note: r.note });
      onSubmit();
    } catch (e) { tell((e as { say?: string }).say ?? 'Claude could not mark it this time.'); go('tick'); }
  };
  if (verdict) {
    return (
      <div class="stack">
        {value.text.trim() && <div class="said"><span class="dim small">What you said</span><p>{value.text}</p></div>}
        <ul class="points">{task.points.map((p) => { const hit = value.hit.includes(p.id); return <li key={p.id}><PenTick ok={hit} seed={p.id} /><span class={hit ? undefined : 'points-miss'}><Rich text={p.text} line /></span></li>; })}</ul>
        {value.note && <div class="said-note"><Rich text={value.note} /></div>}
      </div>
    );
  }
  if (stage === 'marking') return <div class="marking" role="status"><p>Reading your answer<span class="btn-dots" aria-hidden="true"><i /><i /><i /></span></p><Button kind="quiet" size="s" onClick={() => { stop.current?.abort(); go('tick'); }}>I will mark it myself</Button></div>;
  if (stage === 'tick') return <Tick points={task.points} answer={task.solution.answer} said={value.text} problem={problem} hit={value.hit} onHit={(hit) => onChange({ ...value, hit, by: 'self' })} onDone={onSubmit} />;
  const typed = value.text.trim().split(/\s+/).filter(Boolean).length;
  return (
    <div class="stack recall">
      <p class="soft">{mic.can ? 'Say it out loud, the way you would across a table.' : 'Say it out loud, then tick off what you covered. Or type it.'} A good answer runs about {talk} seconds.</p>
      <div class="recall-bar">
        <span class={`recall-time${watch.seconds > talk * 1.6 ? ' over' : ''}`} aria-label={`${watch.seconds} seconds`}>{clock(watch.seconds)}</span>
        {mic.can && <Button kind={live ? 'danger' : 'plain'} icon={live ? 'stop' : 'mic'} onClick={listen}>{live ? 'Stop' : value.text ? 'Say more' : 'Record it'}</Button>}
      </div>
      {mic.problem && <p class="field-problem">{mic.problem}</p>}
      <TextArea label="Your answer" hideLabel value={value.text + (live && mic.guess ? `${value.text ? ' ' : ''}${mic.guess}` : '')} onInput={(t) => onChange({ ...value, text: t })} placeholder={mic.can ? 'Or type it here' : 'Type your answer here, if you like'} rows={4} onEnter={() => (claude === 'ready' && typed >= 5 ? void mark() : go('tick'))} />
      <div class="row">
        {claude === 'ready' && typed >= 5 ? <><Button kind="main" onClick={() => void mark()}>Mark it for me</Button><Button kind="quiet" onClick={() => { void ear.stop(); go('tick'); }}>Mark it myself</Button></> : <Button kind="main" onClick={() => { void ear.stop(); go('tick'); }}>Compare with a good answer</Button>}
      </div>
    </div>
  );
}

function Tick({ points, answer, said, hit, onHit, onDone, problem }: { points: KeyPoint[]; answer: string; said: string; hit: string[]; onHit(h: string[]): void; onDone(): void; problem: string }) {
  const head = useRef<HTMLDivElement>(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, []);
  return (
    <div class="stack">
      {problem && <p class="soft">{problem} Mark it yourself this time.</p>}
      <div class="model-answer" ref={head} tabIndex={-1}><span class="dim small">A good answer</span><Rich text={answer} /></div>
      {said.trim() && <details class="said"><summary class="small">What you said</summary><p>{said}</p></details>}
      <fieldset class="points-tick">
        <legend class="label">What did you cover? Be strict. Nobody else sees this.</legend>
        {points.map((p) => <Check key={p.id} checked={hit.includes(p.id)} onChange={(on) => onHit(on ? [...hit, p.id] : hit.filter((x) => x !== p.id))}><Rich text={p.text} line />{p.must && <span class="must"> Needed</span>}</Check>)}
      </fieldset>
      <div class="row"><Button kind="main" onClick={onDone}>Done</Button>{hit.length < points.length && <Button kind="quiet" onClick={() => onHit(points.map((p) => p.id))}>I had all of it</Button>}</div>
    </div>
  );
}

/** One quick sum after another. Enter moves on, and an empty answer is a pass. */
export function RapidAnswer({ task, value, onChange, verdict, onSubmit }: AnswerProps<'rapid'>) {
  const i = value.values.length, [now, type] = useState(''), [bad, tell] = useState(false), from = useRef(performance.now()), [going, begin] = useState(false), box = useRef<HTMLDivElement>(null);
  const next = () => {
    // A slip of the finger is pointed out and not counted. Empty is a pass.
    if (now.trim() && readNumber(now, task.items[i].unit) == null) { tell(true); return; }
    const v = { ...value, values: [...value.values, now], ms: [...value.ms, Math.round(performance.now() - from.current)] };
    from.current = performance.now();
    type('');
    onChange(v);
    if (v.values.length >= task.items.length) queueMicrotask(onSubmit);
    else box.current?.querySelector('input')?.focus({ preventScroll: true }); // ready for the next one, however they moved on
  };
  if (verdict) {
    return (
      <ol class="rapid-list">
        {task.items.map((q, k) => {
          const m = verdict.marks[k], s = (value.ms[k] ?? 0) / 1000;
          return <li key={k}><span class="rapid-ask">{q.ask}</span><span class="rapid-got">{m.ok ? <>{fmt(q.answer, q.unit, { trim: true })} <PenTick ok seed={k} size={16} /></> : <Struck was={value.values[k] || 'pass'} want={m.want} seed={k} />}</span><span class="dim small rapid-s">{s.toFixed(1)} s</span></li>;
        })}
      </ol>
    );
  }
  if (!going) return <div class="stack"><p class="soft">{task.items.length} quick ones. Press Enter for the next one, or leave it empty to pass.</p><div class="row"><Button kind="main" autoFocus onClick={() => { from.current = performance.now(); begin(true); }}>Start</Button></div></div>;
  const q = task.items[Math.min(i, task.items.length - 1)];
  return (
    <div class="rapid" ref={box}>
      <span class="dim small">{Math.min(i + 1, task.items.length)} of {task.items.length}</span>
      <p class="rapid-now" aria-live="polite">{q.ask}</p>
      <NumberCell size="big" label={q.ask} unit={q.unit} value={now} onInput={(x) => { type(x); tell(false); }} onEnter={next} autoFocus />
      {bad && <p class="field-problem" role="status">I cannot read that as a number.</p>}
      <Button kind={now ? 'main' : 'plain'} onClick={next}>{now ? 'Next' : 'Pass'}</Button>
    </div>
  );
}
