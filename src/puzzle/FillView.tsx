/** "Fill in the statements": three small statements with holes in them, and afterwards the order in which they could be filled. */
import { useMemo, useRef, useState } from 'preact/hooks';
import type { Mark } from '~/core/check';
import { plain } from '~/core/fmt';
import { readNumber } from '~/core/parse';
import { Button } from '~/ui/controls';
import { useTouch } from '~/ui/hooks';
import { nextCell, NumberCell } from '~/ui/NumberCell';
import { Formula, Rich } from '~/ui/Rich';
import type { ViewProps } from './Puzzle';
import { hintFor, LINES, makeFill, nameOf, scoreFill, solve, sumFor, type Part } from './fill';

const NAMES: Record<Part, string> = { is: 'Income statement', cf: 'Cash flow statement', bs: 'Balance sheet' };
/** As statements print them: money going out in parentheses. */
const shown = (x: number): string => (x < 0 ? `(${plain(-x, 0)})` : plain(x, 0));

export function FillView({ kept: k, change, finish }: ViewProps) {
  const f = useMemo(() => makeFill(k.seed), [k.seed]), root = useRef<HTMLDivElement>(null), over = !!k.doneAt, [hint, tell] = useState<{ id: string; say: string } | null>(null), touch = useTouch();
  const value = (id: string): number | null => readNumber(k.typed[id] ?? ''), right = (id: string): boolean => value(id) === f.cells[id], filled = f.missing.filter((id) => value(id) != null).length, full = filled === f.missing.length;
  const mark = (id: string): Mark | undefined => (over ? { at: id, ok: right(id), want: shown(f.cells[id]) } : undefined);
  const check = () => { if (full) { tell(null); finish(scoreFill(f.missing.filter(right).length, k.count), k); } };
  const ask = () => {
    const h = hintFor(f, Object.fromEntries(f.missing.map((id) => [id, right(id)])));
    if (!h) return;
    tell(h);
    if (h.id !== hint?.id) change({ count: k.count + 1 });
    root.current?.querySelector<HTMLInputElement>(`[id="fill-${h.id}"]`)?.focus();
  };
  const cell = (id: string, label: string) => (f.missing.includes(id)
    ? <NumberCell id={`fill-${id}`} size="line" bare unit="usdm" label={label} value={k.typed[id] ?? ''} mark={mark(id)} onInput={(v) => change({ typed: { ...k.typed, [id]: v } })} onEnter={() => { if (!nextCell(root.current)) check(); }} />
    : <span class="num">{shown(f.cells[id])}</span>);
  return (
    <div class="fill stack" ref={root}>
      <div>
        <h2>{f.name}</h2>
        <p class="dim small">In millions of dollars. Money that leaves is in parentheses: {touch ? 'use +/− on the number pad.' : 'type it as (12) or -12.'}</p>
      </div>
      <div class="fill-parts">
        {(['is', 'cf', 'bs'] as const).map((part) => (
          <table key={part} class={`fill-part fill-${part}`}>
            <caption>{NAMES[part]}</caption>
            {part === 'bs' && <thead><tr><td /><th scope="col">Last year</th><th scope="col">This year</th></tr></thead>}
            <tbody>
              {LINES.filter((l) => l.part === part).map((l) => (
                <tr key={l.id} class={l.total ? 'total' : undefined}>
                  <th scope="row">{l.label}</th>
                  {part === 'bs' ? ([0, 1] as const).map((y) => <td key={y}>{cell(`${l.id}${y}`, nameOf(`${l.id}${y}`))}</td>) : <td>{cell(l.id, nameOf(l.id))}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
      {!over && (
        <div class="stack fill-go">
          {hint && !right(hint.id) && <p role="status"><Rich text={hint.say} line /></p>}
          <div class="row"><Button kind="main" disabled={!full} onClick={check}>Check</Button><Button kind="quiet" icon="hint" onClick={ask}>What can I find next?</Button><span class="dim small">{filled} of {f.missing.length} filled in</span></div>
        </div>
      )}
      {over && (
        <section class="stack">
          <h3>One order that works</h3>
          <ol class="fill-order">
            {solve(f.missing).map((x) => { const sum = sumFor(x, f.cells); return <li key={x.id} class={right(x.id) ? undefined : 'fill-miss'}><p><strong>{nameOf(x.id)}, {shown(f.cells[x.id])}.</strong> <Rich text={x.rule.say} line /></p>{sum && <Formula src={sum} />}</li>; })}
          </ol>
        </section>
      )}
    </div>
  );
}
