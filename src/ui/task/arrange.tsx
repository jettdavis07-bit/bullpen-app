/** Answer areas where things are moved about: putting in order, matching, sorting. All of them work by keyboard and by touch. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Rng } from '~/core/rng';
import { useEvent, useKeys } from '../hooks';
import { Icon } from '../Icon';
import { PenNote, PenTick } from '../Pen';
import { Rich, words } from '../Rich';
import type { AnswerProps } from './types';

export function OrderAnswer({ task, value, onChange, verdict, seed }: AnswerProps<'order'>) {
  // Never hand it over already solved.
  const start = useMemo(() => { const ids = task.items.map((_, i) => i), rng = new Rng(`order${seed}`); let out = rng.shuffle(ids); for (let k = 0; k < 9 && out.every((x, i) => x === i); k++) out = rng.shuffle(ids); return out; }, [task, seed]);
  const order = value.order.length ? value.order : start, list = useRef<HTMLOListElement>(null), [drag, setDrag] = useState<{ item: number; dy: number } | null>(null), [said, say] = useState('');
  useEffect(() => { if (!value.order.length) onChange({ ...value, order: start }); }, [start]);
  const move = (from: number, to: number, way?: 'up' | 'down') => {
    if (to < 0 || to >= order.length || from === to) return;
    const next = [...order], [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    onChange({ ...value, order: next });
    say(`${words(task.items[x])} is now number ${to + 1}`);
    if (way) {
      const nextWay = way === 'up' ? (to === 0 ? 'down' : 'up') : (to === order.length - 1 ? 'up' : 'down');
      requestAnimationFrame(() => list.current?.querySelector<HTMLButtonElement>(`[data-move="${x}-${nextWay}"]`)?.focus());
    }
  };
  const lift = useEvent((e: PointerEvent, item: number) => {
    if (verdict || e.button) return;
    e.preventDefault();
    let y0 = e.clientY;
    const on = (m: PointerEvent) => {
      const dy = m.clientY - y0, rows = [...(list.current?.children ?? [])] as HTMLElement[], at = currentOrder().indexOf(item), me = rows[at], up = rows[at - 1], down = rows[at + 1];
      if (up && dy < -up.offsetHeight / 2 - 4) { y0 -= up.offsetHeight + 8; moveNow(at, at - 1); } else if (down && dy > down.offsetHeight / 2 + 4) { y0 += down.offsetHeight + 8; moveNow(at, at + 1); }
      setDrag({ item, dy: m.clientY - y0 });
      void me;
    };
    const off = () => { removeEventListener('pointermove', on); removeEventListener('pointerup', off); removeEventListener('pointercancel', off); setDrag(null); };
    addEventListener('pointermove', on);
    addEventListener('pointerup', off);
    addEventListener('pointercancel', off);
    setDrag({ item, dy: 0 });
  });
  const currentOrder = useEvent(() => order), moveNow = useEvent(move);
  return (
    <div class="stack" style={{ '--gap': '8px' }}>
      {task.first && <p class="dim small">{task.first}</p>}
      <ol class="order" ref={list}>
        {order.map((item, i) => {
          const m = verdict?.marks.find((x) => x.at === String(item)), held = drag?.item === item;
          return (
            <li key={item} class={`order-item${held ? ' held' : ''}`} style={held ? { transform: `translateY(${drag!.dy}px)` } : undefined}>
              <span class="order-n">{i + 1}</span>
              <span class="order-text"><Rich text={task.items[item]} line />{m && !m.ok && <span class="order-want">{m.want}</span>}</span>
              {verdict ? <PenTick ok={!!m?.ok} seed={item} /> : (
                <span class="order-tools">
                  <button type="button" class="icon-btn" data-move={`${item}-up`} aria-label={`Move up: ${words(task.items[item])}`} disabled={i === 0} onClick={() => move(i, i - 1, 'up')}><Icon name="up" size={18} /></button>
                  <button type="button" class="icon-btn" data-move={`${item}-down`} aria-label={`Move down: ${words(task.items[item])}`} disabled={i === order.length - 1} onClick={() => move(i, i + 1, 'down')}><Icon name="down" size={18} /></button>
                  <span class="order-grip" onPointerDown={(e) => lift(e, item)} aria-hidden="true"><Icon name="move" /></span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {task.last && <p class="dim small">{task.last}</p>}
      <span class="vh" role="status">{said}</span>
    </div>
  );
}

const LETTERS = 'ABCDEFGHIJ';
export function MatchAnswer({ task, value, onChange, verdict, seed }: AnswerProps<'match'>) {
  // Right-hand choices: the pairs first, then the extras, in an order that gives nothing away.
  const all = useMemo(() => [...task.pairs.map((p) => p.right), ...(task.extra ?? [])], [task]), order = useMemo(() => new Rng(`match${seed}`).shuffle(all.map((_, i) => i)), [all, seed]);
  const [slot, open] = useState(0), [said, say] = useState(''), left = useMemo(() => new Rng(`left${seed}`).shuffle(task.pairs.map((_, i) => i)), [task, seed]);
  const put = (choice: number) => {
    const picks = value.picks.map((p) => (p === choice ? null : p)); // each one goes in one place
    const removed = value.picks[slot] === choice;
    picks[slot] = removed ? null : choice;
    onChange({ ...value, picks });
    const next = left.find((i) => picks[i] == null && i !== slot) ?? left.find((i) => picks[i] == null);
    const what = words(task.pairs[slot].left), withWord = words(all[choice]);
    if (removed) say(`Removed ${withWord} from ${what}.`);
    else if (next != null) { open(next); say(`${what} matched with ${withWord}. Next: ${words(task.pairs[next].left)}.`); }
    else say(`${what} matched with ${withWord}.`);
  };
  useKeys((k, e) => {
    if (verdict || e.ctrlKey || e.metaKey || e.altKey || k.length !== 1) return;
    const n = LETTERS.slice(0, order.length).indexOf(k.toUpperCase());
    if (n >= 0) { put(order[n]); return true; }
  }, !verdict);
  useEffect(() => open(left[0]), [left]);
  return (
    <div class="match">
      <ul class="match-left">
        {left.map((i) => {
          const p = value.picks[i], m = verdict?.marks.find((x) => x.at === String(i));
          return (
            <li key={i}>
              <button type="button" class={`match-slot${slot === i && !verdict ? ' on' : ''}`} aria-pressed={slot === i} disabled={!!verdict} onClick={() => open(i)}>
                <span><Rich text={task.pairs[i].left} line /></span>
                <span class="match-key" aria-label={p == null ? 'Nothing yet' : `Matched with ${words(all[p])}`}>{p == null ? '' : LETTERS[order.indexOf(p)]}</span>
              </button>
              {m && (m.ok ? <PenTick ok seed={i} /> : <><span class="vh">Wrong, should be {m.want ?? ''}</span><PenNote text={m.want ?? ''} /></>)}
            </li>
          );
        })}
      </ul>
      <ul class="match-right" aria-label="Choices">
        {order.map((c, n) => {
          const used = value.picks.includes(c);
          return <li key={c}><button type="button" class={`match-choice${used ? ' used' : ''}`} disabled={!!verdict} onClick={() => put(c)}><span class="option-key" aria-hidden="true">{LETTERS[n]}</span><span><Rich text={all[c]} line /></span></button></li>;
        })}
      </ul>
      <span class="vh" role="status">{said}</span>
    </div>
  );
}

export function SortAnswer({ task, value, onChange, verdict, seed }: AnswerProps<'sort'>) {
  const order = useMemo(() => new Rng(`sort${seed}`).shuffle(task.cards.map((_, i) => i)), [task, seed]);
  const put = (i: number, bin: string) => onChange({ ...value, bins: value.bins.map((b, j) => (j === i ? bin : b)) });
  const arrow = (e: KeyboardEvent, i: number, j: number) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const k = (j + step + task.bins.length) % task.bins.length;
    put(i, task.bins[k].id);
    const group = (e.currentTarget as HTMLElement).parentElement;
    group?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[k]?.focus();
  };
  /** Four that do not fit side by side on a phone go two by two. */
  const two = task.bins.length === 4 && task.bins.reduce((a, b) => a + b.label.length, 0) > 28;
  return (
    <ul class={`sort${two ? ' sort-two' : ''}`}>
      {order.map((i) => {
        const c = task.cards[i], m = verdict?.marks.find((x) => x.at === String(i)), mine = value.bins[i], picked = task.bins.findIndex((b) => b.id === mine);
        return (
          <li key={i} class="sort-row">
            <span class="sort-text" id={`sort-${seed}-${i}`}><Rich text={c.text} line /></span>
            <span class="sort-bins" role="radiogroup" aria-labelledby={`sort-${seed}-${i}`}>
              {task.bins.map((b, j) => (
                <button key={b.id} type="button" role="radio" aria-checked={mine === b.id} tabIndex={verdict ? -1 : j === (picked >= 0 ? picked : 0) ? 0 : -1} disabled={!!verdict} class={`sort-bin${mine === b.id ? ' on' : ''}${verdict && b.id === c.bin ? ' good' : ''}${verdict && mine === b.id && b.id !== c.bin ? ' bad' : ''}`} onClick={() => put(i, b.id)} onKeyDown={(e) => arrow(e, i, j)}>{verdict && b.id === c.bin && <><Icon name="check" size={14} /> </>}{b.label}{verdict && b.id === c.bin && <span class="vh"> (right answer)</span>}</button>
              ))}
            </span>
            {m && <span class="sort-mark"><PenTick ok={m.ok} seed={i} /></span>}
            {m && c.why && <span class={`sort-why${m.ok ? ' soft small' : ''}`}>{m.ok ? <Rich text={c.why} line /> : <PenNote text={c.why} />}</span>}
          </li>
        );
      })}
    </ul>
  );
}
