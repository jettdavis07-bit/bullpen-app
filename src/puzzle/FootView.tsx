/** "One of these numbers is wrong": a table to add up, and a cell to put right. */
import { useMemo, useRef, useState } from 'preact/hooks';
import { plain } from '~/core/fmt';
import { readNumber } from '~/core/parse';
import { Button } from '~/ui/controls';
import { NumberCell } from '~/ui/NumberCell';
import { PenNote, Struck } from '~/ui/Pen';
import { Rich } from '~/ui/Rich';
import type { ViewProps } from './Puzzle';
import { afterFoot, makeFoot, missesFoot, replyFoot, scoreFoot } from './foot';

export function FootView({ kept: k, change, finish }: ViewProps) {
  const f = useMemo(() => makeFoot(k.seed), [k.seed]), over = !!k.doneAt, [r0, c0] = f.at, [off, missed] = useState(false), typed = k.typed.fix ?? '', noteRef = useRef<HTMLDivElement>(null);
  const last = k.wrong[k.wrong.length - 1], spot = typeof last === 'string' ? (last.split(':').map(Number) as [number, number]) : null;
  const pick = (r: number, c: number) => {
    if (r === r0 && c === c0) change({ found: true });
    else { change({ wrong: [...k.wrong, `${r}:${c}`] }); requestAnimationFrame(() => noteRef.current?.focus({ preventScroll: true })); }
  };
  const fix = () => {
    const x = readNumber(typed);
    if (x == null) return;
    if (x === f.right) finish(scoreFoot(k.wrong.length, k.count), k);
    else { missed(true); change({ count: k.count + 1 }); }
  };
  const after = over ? afterFoot(f) : null;
  return (
    <div class="foot stack">
      <div>
        <h2>{f.title}</h2>
        <p class="dim small">{f.unit}</p>
      </div>
      <table class="foot-table">
        <thead><tr><td />{f.cols.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>
          {f.cells.map((r, i) => (
            <tr key={i} class={i === f.rows.length - 1 ? 'total' : undefined}>
              <th scope="row">{f.rows[i]}</th>
              {r.map((x, j) => {
                const it = i === r0 && j === c0, tried = k.wrong.includes(`${i}:${j}`), text = plain(x, 0);
                return (
                  <td key={j} class={`${j === r.length - 1 ? 'foot-sum' : ''}${it && (k.found || over) ? ' foot-it' : ''}`}>
                    {it && over ? <Struck was={text} want={plain(f.right, 0)} seed={k.seed} /> : k.found || over ? <span class="foot-n">{text}</span> : <button type="button" class={`foot-n${tried ? ' foot-fine' : ''}`} disabled={tried} aria-label={`${f.rows[i]}, ${f.cols[j]}: ${text}${tried ? ', checked and fine' : ''}`} onClick={() => pick(i, j)}>{text}</button>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div ref={noteRef} tabIndex={-1} role="status" aria-live="polite">{!k.found && !over && (spot ? <PenNote text={replyFoot(f, spot)} /> : <p class="soft">Press the number that is wrong.</p>)}</div>
      {k.found && !over && (
        <form class="foot-fix" onSubmit={(e) => { e.preventDefault(); fix(); }}>
          <p>That is the one. What should it say?</p>
          <div class="row"><NumberCell label="The right number" unit="num" size="mid" value={typed} autoFocus onInput={(v) => { missed(false); change({ typed: { fix: v } }); }} onEnter={fix} /><Button kind="main" type="submit" disabled={readNumber(typed) == null}>Put it right</Button></div>
          <div role="status" aria-live="polite">{off && <PenNote text="With that number, the line still does not reach its total. Take everything else in the line away from the total." />}</div>
        </form>
      )}
      {after && (
        <div class="stack foot-after">
          <p>You found it {missesFoot(k.wrong.length)}.</p>
          <ul class="foot-sums">{after.sums.map((s) => <li key={s} class="num"><Rich text={s} line /></li>)}</ul>
          <p><Rich text={after.how} line /></p>
          <p class="soft"><Rich text={after.trick} line /></p>
        </div>
      )}
    </div>
  );
}
