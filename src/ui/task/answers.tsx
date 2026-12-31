/** Answer areas that are typed or picked: numbers, choices, statements, tables, words and estimates. */
import { useEffect, useMemo, useRef } from 'preact/hooks';
import { gridKey } from '~/core/check';
import type { Cell } from '~/core/exercise';
import { fmt } from '~/core/fmt';
import { readNumber } from '~/core/parse';
import { Rng } from '~/core/rng';
import { useKeys, useTouch } from '../hooks';
import { NumberCell, nextCell } from '../NumberCell';
import { PenMark, PenNote, PenTick, Struck } from '../Pen';
import { Rich } from '../Rich';
import { Statement } from '../Statement';
import type { AnswerProps } from './types';

const badTyped = (v: string | undefined, unit: Parameters<typeof readNumber>[1]): boolean => {
  const s = v?.trim() ?? '';
  return !!s && !/^[-+.$(]+$/.test(s) && readNumber(s, unit) == null;
};

export function NumberAnswer({ task, value, onChange, verdict, onLast }: AnswerProps<'number'>) {
  const root = useRef<HTMLDivElement>(null), one = task.fields.length === 1, set = (id: string, v: string) => onChange({ ...value, values: { ...value.values, [id]: v } });
  return (
    <div class={one ? 'ans-one' : 'ans-rows'} ref={root}>
      {task.fields.map((f, i) => {
        const m = verdict?.marks.find((x) => x.at === f.id), typed = value.values[f.id] ?? '', bad = !verdict && badTyped(typed, f.unit);
        return (
          <div key={f.id} class="ans-row">
            <span class="ans-label">{f.label}</span>
            <NumberCell size={one ? 'big' : 'mid'} label={f.label} unit={f.unit} decimals={f.decimals} value={typed} onInput={(v) => set(f.id, v)} mark={m} autoFocus={i === 0 && !verdict} onEnter={() => { if (!nextCell(root.current)) onLast(); }} />
            {bad && <p class="field-problem" role="status">I cannot read that as a number.</p>}
            {m && !m.ok && m.note && <PenNote text={m.note} />}
          </div>
        );
      })}
    </div>
  );
}

const LETTERS = 'ABCDEFGH';
export function ChoiceAnswer({ task, value, onChange, verdict, seed }: AnswerProps<'choice'>) {
  const order = useMemo(() => { const ids = task.options.map((_, i) => i); return task.fixed ? ids : new Rng(`opts${seed}`).shuffle(ids); }, [task, seed]);
  const pick = (i: number) => onChange({ ...value, picked: task.many ? (value.picked.includes(i) ? value.picked.filter((x) => x !== i) : [...value.picked, i]) : [i] });
  useKeys((k) => { const n = LETTERS.indexOf(k.toUpperCase()); if (k.length === 1 && n >= 0 && n < order.length) { pick(order[n]); return true; } }, !verdict);
  return (
    <fieldset class="options" disabled={!!verdict}>
      <legend class={task.many ? 'soft small' : 'vh'}>{task.many ? 'Pick every one that fits.' : 'Pick one.'}</legend>
      {order.map((i, n) => {
        const o = task.options[i], on = value.picked.includes(i), m = verdict?.marks.find((x) => x.at === String(i));
        return (
          <label key={i} class={`option${on ? ' on' : ''}${verdict ? ' done' : ''}${m ? (o.correct ? ' good' : ' bad') : ''}`}>
            <input type={task.many ? 'checkbox' : 'radio'} name={`o${seed}`} checked={on} onChange={() => pick(i)} />
            <span class="option-key" aria-hidden="true">{LETTERS[n]}</span>
            <span class="option-words">
              <span class="option-text"><Rich text={o.text} line />{verdict && on && !o.correct && <PenMark kind="strike" seed={i + 1} />}</span>
              {m && o.why && <span class="option-why"><Rich text={o.why} line /></span>}
            </span>
            {verdict && o.correct && <PenTick ok seed={i} size={26} delay={on ? 0 : 300} />}
          </label>
        );
      })}
    </fieldset>
  );
}

export function FlowAnswer({ task, value, onChange, verdict, onLast }: AnswerProps<'flow'>) {
  const unit = task.unit ?? 'usdm', bad = !verdict && Object.values(value.values).some((v) => badTyped(v, unit));
  return (
    <div class="stack" style={{ '--gap': '8px' }}>
      <p class="dim small">Changes in {task.unit === 'num' ? 'units' : '$ millions'}. Plus for up, minus for down. A line you leave blank counts as no change.</p>
      <Statement lines={task.lines} unit={task.unit} values={value.values} onInput={(id, v) => onChange({ ...value, values: { ...value.values, [id]: v } })} marks={verdict?.marks} onLast={onLast} />
      {bad && <p class="field-problem" role="status">I cannot read one of those as a number.</p>}
    </div>
  );
}

/** A row of whole amounts of $1,000 or more needs no cents: $45,000 and not $45,000.00. */
const noCents = (row: { cells: readonly Cell[] }): 0 | undefined => (row.cells.every((c) => typeof c !== 'object' || !('given' in c) || (Number.isInteger(c.given) && Math.abs(c.given) >= 1000)) ? 0 : undefined);

export function GridAnswer({ task, value, onChange, verdict, onLast }: AnswerProps<'grid'>) {
  const root = useRef<HTMLDivElement>(null), wrong = verdict?.marks.filter((m) => !m.ok && m.note) ?? [], cols = Math.max(...task.rows.map((r) => r.cells.length));
  const bad = !verdict && task.rows.some((row, r) => row.cells.some((c, i) => typeof c === 'object' && 'ask' in c && badTyped(value.values[gridKey(r, i)], c.unit)));
  // The same slip in every year is told once.
  const notes = new Map<string, string[]>();
  for (const m of wrong) { const [r, c] = m.at.split(':').map(Number); notes.set(m.note!, [...(notes.get(m.note!) ?? []), `${task.rows[r].label}, ${task.head[c + 1]}`]); }
  return (
    <div class="stack" ref={root}>
      <div class="table-scroll grid-scroll">
        <table class="table grid-task" style={{ '--cols': cols }}>
          <thead><tr>{task.head.map((h, i) => <th key={i} scope="col" class={i ? 'r' : undefined}>{h}</th>)}</tr></thead>
          <tbody>
            {task.rows.map((row, r) => (
              <tr key={r} class={row.total ? 'total' : row.head ? 'subhead' : undefined}>
                <th scope="row">{row.label}</th>
                {row.cells.map((c, i) => {
                  if (typeof c === 'string') return <td key={i} class="r"><Rich text={c} line /></td>;
                  if (typeof c === 'number') return <td key={i} class="r">{fmt(c, task.unit ?? 'num', { decimals: task.decimals, bare: task.unit === 'usdm' })}</td>;
                  if ('given' in c) return <td key={i} class="r">{fmt(c.given, c.unit ?? task.unit ?? 'num', { decimals: c.decimals ?? task.decimals ?? ((c.unit ?? task.unit) === 'usd' ? noCents(row) : undefined), bare: (c.unit ?? task.unit) === 'usdm' })}</td>;
                  const k = gridKey(r, i);
                  return <td key={i} class="r"><NumberCell size="line" label={`${row.label}, ${task.head[i + 1] ?? ''}`} unit={c.unit} decimals={c.decimals} bare={c.unit === 'usdm'} value={value.values[k] ?? ''} onInput={(v) => onChange({ ...value, values: { ...value.values, [k]: v } })} mark={verdict?.marks.find((m) => m.at === k)} onEnter={() => { if (!nextCell(root.current)) onLast(); }} /></td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {bad && <p class="field-problem" role="status">I cannot read one of those as a number.</p>}
      {[...notes].map(([note, at]) => <div key={note} class="grid-note"><span class="dim small">{at.length > 3 ? `${at.length} cells` : at.join('; ')}</span><PenNote text={note} /></div>)}
    </div>
  );
}

export function EstimateAnswer({ task, value, onChange, verdict, onLast }: AnswerProps<'estimate'>) {
  const m = verdict?.marks[0], touch = useTouch(), bad = !verdict && badTyped(value.value, task.unit);
  const parsed = readNumber(value.value, task.unit), nonPos = !verdict && !!value.value.trim() && parsed != null && parsed <= 0;
  const stated = /within \d+%|within .* times|half to double/i.test(task.prompt);
  const rule = stated ? '' : `Anything within ${task.factor === 2 ? 'half to double' : `${task.factor} times either way`} counts.`;
  const note = [rule, touch ? '' : 'You can type sums, like 330 * 2.'].filter(Boolean).join(' ');
  return (
    <div class="ans-one">
      <div class="ans-row">
        <span class="ans-label">{task.label}</span>
        <NumberCell size="big" label={task.label} unit={task.unit} value={value.value} onInput={(v) => onChange({ ...value, value: v })} mark={m} autoFocus={!verdict} onEnter={onLast} />
        {bad && <p class="field-problem" role="status">I cannot read that as a number.</p>}
        {nonPos && <p class="field-problem" role="status">Enter a positive number.</p>}
        {!verdict && note && <p class="dim small">{note}</p>}
      </div>
    </div>
  );
}

export function WordAnswer({ task, value, onChange, verdict, onLast }: AnswerProps<'word'>) {
  const ref = useRef<HTMLInputElement>(null), m = verdict?.marks[0];
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  if (m) return <div class="ans-one"><div class="ans-row"><span class="ans-label">{task.label}</span><span class="word-done">{m.ok ? <>{value.value} <PenTick ok size={24} /></> : <Struck was={value.value || 'blank'} want={m.want} />}</span></div></div>;
  return (
    <div class="ans-one">
      <label class="ans-row">
        <span class="ans-label">{task.label}</span>
        <input ref={ref} class="input input-big" type="text" autocomplete="off" spellcheck={false} maxLength={80} value={value.value} onInput={(e) => onChange({ ...value, value: e.currentTarget.value })} onKeyDown={(e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); onLast(); } }} />
      </label>
    </div>
  );
}
