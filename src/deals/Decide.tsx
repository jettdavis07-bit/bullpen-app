/** Making up your mind: picking from a few, or settling on numbers. One press chooses and one more makes it so. Nothing here says whether it was a good idea. */
import { useId, useMemo, useState } from 'preact/hooks';
import { fmt, minus } from '~/core/fmt';
import { Button, Slider } from '~/ui/controls';
import { useKeys } from '~/ui/hooks';
import { Rich } from '~/ui/Rich';
import type { Ask, Choice, Move } from './types';
import { count } from './words';

type Of<K extends Ask['kind']> = Extract<Ask, { kind: K }>;
/** The page presses this button when somebody presses Enter. */
export const GO = 'deal-go';
const LETTERS = 'ABCDEFGHIJKLMNOP';

export function Choose({ ask, before, busy, onMove }: { ask: Of<'choose'>; /** What they did here the last time through this deal. */ before?: Move; busy: boolean; onMove(picks: string[]): void }) {
  const one = ask.max === 1 && ask.min === 1, name = useId(), [picks, set] = useState<string[]>([]), n = picks.length, full = !one && n >= ask.max, can = n >= ask.min && n <= ask.max, long = ask.options.some((o) => o.facts?.some((f) => f.value.length > 22));
  const pick = (o: Choice) => { if (o.shut || busy) return; if (one) set([o.id]); else if (picks.includes(o.id)) set(picks.filter((x) => x !== o.id)); else if (!full) set([...picks, o.id]); };
  useKeys((k, e) => {
    const i = k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey ? LETTERS.indexOf(k.toUpperCase()) : -1;
    if (i >= 0 && i < ask.options.length) { pick(ask.options[i]); return true; }
  });
  const go = <Button id={GO} kind="main" busy={busy} disabled={!can} data-idle={!one && n === 0 ? '1' : undefined} onClick={() => onMove(ask.options.filter((o) => picks.includes(o.id)).map((o) => o.id))}>{one ? 'Go with this' : n ? `Go with ${n === 1 ? 'this one' : `these ${count(n)}`}` : ask.min ? 'Go with these' : 'Go with none of them'}</Button>;
  const range = ask.min === ask.max ? `Pick ${count(ask.min)}.` : ask.min ? `Pick between ${count(ask.min)} and ${count(ask.max)}.` : ask.max >= ask.options.length ? 'Pick as many as you like, or none.' : `Pick up to ${count(ask.max)}, or none.`;
  return (
    <fieldset class="deal-ask" disabled={busy}>
      <legend class="deal-prompt" tabIndex={-1}><Rich text={ask.prompt} line /></legend>
      <ul class="deal-options">
        {ask.options.map((o, i) => {
          const on = picks.includes(o.id), off = !!o.shut || (full && !on);
          return (
            <li key={o.id} class={`deal-option${on ? ' on' : ''}${o.shut ? ' shut' : off ? ' off' : ''}`}>
              <label>
                <input type={one ? 'radio' : 'checkbox'} name={name} checked={on} disabled={off} onChange={() => pick(o)} />
                <span class="deal-key" aria-hidden="true">{LETTERS[i]}</span>
                <span class="deal-option-words">
                  <strong><Rich text={o.label} line /></strong>
                  {before?.picks?.includes(o.id) && <em class="deal-last">What you did last time</em>}
                  {o.note && <span class="deal-note-line"><Rich text={o.note} line /></span>}
                  {o.shut && <span class="deal-note-line">Not possible. <Rich text={o.shut} line /></span>}
                  {!!o.facts?.length && <span class={`deal-facts${long ? ' is-long' : ''}`}>{o.facts.map((f) => <span key={f.label}>{' '}<small>{f.label}</small> <b>{minus(f.value)}</b></span>)}</span>}
                </span>
              </label>
              {one && on && <div class="deal-confirm">{go}</div>}
            </li>
          );
        })}
      </ul>
      {!one && <div class="deal-foot"><p role="status">{range} {n ? `You have ${count(n)}.` : ''}</p>{go}</div>}
    </fieldset>
  );
}

export function Settle({ ask, before, busy, onMove }: { ask: Of<'set'>; before?: Move; busy: boolean; onMove(values: Record<string, number>): void }) {
  const [v, set] = useState(() => Object.fromEntries(ask.dials.map((d) => [d.id, d.value]))), [touched, touch] = useState(false), now = useMemo(() => ask.work(v), [ask, v]);
  return (
    <fieldset class="deal-ask" disabled={busy}>
      <legend class="deal-prompt" tabIndex={-1}><Rich text={ask.prompt} line /></legend>
      <div class="deal-set">
        <div class="deal-dials">{ask.dials.map((d) => <Slider key={d.id} label={d.label} unit={d.unit} value={v[d.id]} min={d.min} max={d.max} step={d.step} decimals={d.decimals} mark={before?.values?.[d.id]} onChange={(x) => { touch(true); set({ ...v, [d.id]: x }); }} />)}{before?.values && <p class="small soft">The thin line is where you had it last time.</p>}</div>
        <dl class="deal-reads">{now.out.map((r) => <div key={r.label} class={r.strong ? 'strong' : r.linked ? 'linked' : undefined}><dt>{r.label}</dt><dd>{minus(fmt(r.value, r.unit, { decimals: r.decimals }))}</dd></div>)}</dl>
      </div>
      <div class="deal-means" role="status">{now.stop ? <p class="deal-stop"><Rich text={now.stop} line /></p> : now.say ? <Rich text={now.say} /> : null}</div>
      <div class="deal-foot"><Button id={GO} kind="main" busy={busy} disabled={!!now.stop} data-idle={!touched ? '1' : undefined} onClick={() => onMove(v)}>Settle on this</Button></div>
    </fieldset>
  );
}

/** What was decided, once it has been. */
export function Decided({ ask, move }: { ask: Ask; move: Move }) {
  if (ask.kind === 'choose') {
    const took = ask.options.filter((o) => move.picks?.includes(o.id));
    return <div class="deal-decided"><p class="deal-prompt"><Rich text={ask.prompt} line /></p>{took.length ? <ul>{took.map((o) => <li key={o.id}><Rich text={o.label} line /></li>)}</ul> : <p>You picked none of them.</p>}</div>;
  }
  if (ask.kind !== 'set') return null;
  return <div class="deal-decided"><p class="deal-prompt"><Rich text={ask.prompt} line /></p><ul>{ask.dials.map((d) => <li key={d.id}>{d.label}: <strong>{minus(fmt(move.values?.[d.id] ?? d.value, d.unit, { decimals: d.decimals }))}</strong></li>)}</ul></div>;
}
