/** "Which business is this?": lines from the books on one side, six companies on the other. */
import { useMemo } from 'preact/hooks';
import { many } from '~/core/fmt';
import { Button } from '~/ui/controls';
import { PenMark, PenNote } from '~/ui/Pen';
import { Rich } from '~/ui/Rich';
import type { ViewProps } from './Puzzle';
import { afterWho, makeWho, replyTo, scoreWho, sideBySide } from './who';

export function WhoView({ kept: k, change, finish }: ViewProps) {
  const w = useMemo(() => makeWho(k.seed), [k.seed]), over = !!k.doneAt, shown = over ? w.clues.length : k.count, more = w.clues.length - shown;
  const guess = (i: number) => {
    if (i === w.answer) finish(scoreWho(k.count, k.wrong.length), k);
    // A wrong guess brings the next line with it, so that there is something new to think about.
    else change({ wrong: [...k.wrong, i], count: Math.min(w.clues.length, k.count + 1) });
  };
  const after = over ? afterWho(w) : null, last = k.wrong[k.wrong.length - 1];
  return (
    <div class="who">
      <section class="who-lines" aria-label="From its books">
        <dl aria-live="polite">
          {w.clues.slice(0, shown).map((c) => <div key={c.id} class="who-line"><dt>{c.label}</dt><dd class="num">{c.text}</dd></div>)}
        </dl>
        {!over && more > 0 && <Button onClick={() => change({ count: k.count + 1 })}>Show another line</Button>}
        {!over && <p class="dim small">{more > 0 ? `${many(more, 'more line')} to come. The fewer you need, the better.` : 'That is all there is. One of the six fits every line.'}</p>}
      </section>
      <ul class="who-names">
        {w.companies.map((c, i) => {
          const wrong = k.wrong.includes(i), right = over && i === w.answer, reply = wrong ? replyTo(w, i, over ? w.clues.length : k.count) : null;
          return (
            <li key={c.id} class={`who-name${wrong ? ' who-out' : ''}${right ? ' who-in' : ''}`}>
              <button type="button" disabled={over || wrong} onClick={() => guess(i)}>
                <strong>{c.name}{right && <PenMark kind="circle" seed={k.seed} color="green" />}{wrong && <PenMark kind="strike" seed={i} />}</strong>
                <span>{c.what}</span>
                {right && <span class="vh">This is the one.</span>}
              </button>
              {wrong && (over || last === i) && <PenNote text={reply ?? 'It could have been. Nothing on the page rules it out yet, so here is another line.'} />}
            </li>
          );
        })}
      </ul>
      {after && (
        <section class="who-after stack">
          <p><Rich text={after.settled} line /></p>
          <div class="table-scroll" tabIndex={0} role="group" aria-label="All six side by side">
            <table class="table who-table">
              <thead><tr><th scope="col">All six, side by side</th>{w.companies.map((c, i) => <th key={c.id} scope="col" class={`r${i === w.answer ? ' who-it' : ''}`}>{c.name}</th>)}</tr></thead>
              <tbody>{sideBySide(w).map((r) => <tr key={r.label}><td>{r.label}</td>{r.cells.map((x, i) => <td key={i} class={`r${i === w.answer ? ' who-it' : ''}`}>{x}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <div class="soft"><Rich text={after.about} /></div>
        </section>
      )}
    </div>
  );
}
