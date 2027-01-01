/** A cell to type a number in. Blue because it is yours. After checking, the red pen strikes a wrong one and writes the right one. */
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import type { Mark } from '~/core/check';
import { fmt, unitParts, type Unit } from '~/core/fmt';
import { readNumber } from '~/core/parse';
import { useEvent, useTouch } from './hooks';
import { keypad } from './pad';
import { PenTick, Struck } from './Pen';

export interface NumberCellProps {
  label: string;
  unit: Unit;
  value: string;
  onInput(v: string): void;
  /** Set once checked. */
  mark?: Mark;
  decimals?: number;
  autoFocus?: boolean;
  disabled?: boolean;
  onEnter?: () => void;
  /** big: alone on the page. line: in a statement or a table. */
  size?: 'big' | 'mid' | 'line';
  /** Leave the unit marks off: the heading already says. */
  bare?: boolean;
  placeholder?: string;
  id?: string;
}

/** What was typed, written properly: "1250" becomes "$1,250.0m". Left alone if it cannot be read. */
export function written(typed: string, unit: Unit, o: { decimals?: number; bare?: boolean } = {}): string {
  const v = readNumber(typed, unit);
  return v == null ? typed : fmt(v, unit, { decimals: o.decimals, bare: o.bare, trim: o.decimals == null });
}

export function NumberCell({ label, unit, value, onInput, mark, decimals, autoFocus, disabled, onEnter, size = 'mid', bare, placeholder, id }: NumberCellProps) {
  const own = useId(), key = id ?? own, ref = useRef<HTMLInputElement>(null), touch = useTouch(), [on, focus] = useState(false), [a, b] = bare ? ['', ''] : unitParts(unit);
  // The pad holds on to its "Next" while someone types, so it always gets the newest one.
  const enter = useEvent(() => onEnter?.()), done = !!mark;
  useEffect(() => { if (autoFocus && !touch) ref.current?.focus({ preventScroll: true }); }, [autoFocus, touch]);
  // A cell that goes away or turns into a mark lets go of the pad.
  useEffect(() => { const input = ref.current; return () => keypad.close(input); }, [done]);
  if (mark) {
    const was = value.trim() ? written(value, unit, { bare }) : 'blank';
    return (
      <span class={`cell cell-${size} cell-done`}>
        <span class="vh">{label}: </span>
        {mark.ok ? <span class="cell-ok">{value.trim() ? (mark.want ?? was) : fmt(0, unit, { bare, trim: true })}<PenTick ok seed={key} size={size === 'big' ? 26 : 16} /></span> : <Struck was={was} want={mark.want} seed={key} />}
      </span>
    );
  }
  return (
    <span class={`cell cell-${size}${on ? ' cell-on' : ''}${value ? ' cell-full' : ''}`} onPointerDown={(e) => { if (e.target !== ref.current) { e.preventDefault(); ref.current?.focus(); } }}>
      {a && <span class="unit">{a}</span>}
      <input
        ref={ref} id={key} type="text" aria-label={label} value={value} disabled={disabled} placeholder={placeholder}
        inputMode={touch ? 'none' : 'decimal'} autocomplete="off" spellcheck={false} maxLength={40} size={size === 'line' ? 7 : 9} enterkeyhint={onEnter ? 'next' : 'done'}
        onInput={(e) => onInput(e.currentTarget.value)}
        onFocus={(e) => { focus(true); if (touch) keypad.open(e.currentTarget, { unit, label, enter: onEnter && enter }); else if (e.currentTarget.value) e.currentTarget.select(); }}
        onBlur={(e) => { if (/^[-+.$(]+$/.test(e.currentTarget.value.trim())) onInput(''); focus(false); keypad.close(ref.current); }}
        onKeyDown={(e) => { if (e.key === 'Enter' && onEnter && !e.isComposing) { e.preventDefault(); e.stopPropagation(); onEnter(); } }}
      />
      {b && <span class="unit">{b}</span>}
      <i class="cell-handle" aria-hidden="true" />
    </span>
  );
}

/** Moves to the next empty cell inside `root`, or to the next one at all. Returns false when there is none. */
export function nextCell(root: ParentNode | null, from: Element | null = document.activeElement, { wrap = true }: { wrap?: boolean } = {}): boolean {
  const all = [...(root?.querySelectorAll<HTMLInputElement>('.cell input:not(:disabled)') ?? [])], i = all.indexOf(from as HTMLInputElement), after = wrap ? [...all.slice(i + 1), ...all.slice(0, Math.max(0, i))] : all.slice(i + 1), to = after.find((x) => !x.value) ?? null;
  if (!to) return false;
  to.focus();
  return true;
}
