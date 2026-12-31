/** The three statements side by side: changes to type in, or a finished set to read. */
import { useRef } from 'preact/hooks';
import type { Mark } from '~/core/check';
import type { FlowLine } from '~/core/exercise';
import { fmt, type Unit } from '~/core/fmt';
import { NumberCell, nextCell } from './NumberCell';
import { PenNote } from './Pen';

const PARTS = [['is', 'Income statement'], ['cf', 'Cash flow statement'], ['bs', 'Balance sheet']] as const;

export interface StatementProps {
  lines: readonly FlowLine[];
  unit?: Unit;
  /** Given when it is being filled in. */
  values?: Record<string, string>;
  onInput?(id: string, v: string): void;
  marks?: readonly Mark[];
  /** Enter on the last cell. */
  onLast?(): void;
  /** Show every number and its reason. */
  open?: boolean;
}

export function Statement({ lines, unit = 'usdm', values, onInput, marks, onLast, open }: StatementProps) {
  const root = useRef<HTMLDivElement>(null), mark = new Map(marks?.map((m) => [m.at, m])), checked = !!marks;
  return (
    <div class="statement" ref={root}>
      {PARTS.map(([part, name]) => {
        const xs = lines.filter((l) => l.part === part);
        return xs.length > 0 && (
          <section key={part} class="statement-part">
            <h3>{name}</h3>
            <ul>
              {xs.map((l) => {
                const m = mark.get(l.id), quiet = !l.ask && !checked && !open;
                return (
                  <li key={l.id} class={`sl${l.total ? ' sl-total' : ''}${quiet ? ' sl-quiet' : ''}${m && !m.ok ? ' sl-wrong' : ''}`}>
                    <span class="sl-name">{l.label}</span>
                    <span class="sl-value">
                      {l.ask && !open ? <NumberCell size="line" label={`${name}, ${l.label}`} unit={unit} bare value={values?.[l.id] ?? ''} onInput={(v) => onInput?.(l.id, v)} mark={m} placeholder="0" onEnter={() => { if (!nextCell(root.current, document.activeElement, { wrap: false })) onLast?.(); }} /> : checked || open ? <span class={l.answer === 0 ? 'dim' : undefined}>{l.answer === 0 ? '0' : fmt(l.answer, unit, { bare: true, decimals: Number.isInteger(l.answer) ? 0 : l.answer * 10 === Math.round(l.answer * 10) ? 1 : 2 })}</span> : null}
                    </span>
                    {m && !m.ok && m.note ? <div class="sl-note"><PenNote text={m.note} /></div> : open && l.note ? <div class="sl-note soft small">{l.note}</div> : null}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
