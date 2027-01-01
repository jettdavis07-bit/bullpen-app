/** Buttons, switches, sliders and text boxes. */
import type { ComponentChildren, JSX, Ref } from 'preact';
import { forwardRef } from 'preact/compat';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { fmt, plain, unitParts, type Unit } from '~/core/fmt';
import { clamp, roundTo } from '~/core/num';
import { readNumber } from '~/core/parse';
import { isDay, today, type Day } from '~/core/time';
import { Icon, type IconName } from './Icon';
import { Popover } from './Popover';

type Press = { onClick?: (e: MouseEvent) => void; disabled?: boolean; title?: string; 'aria-label'?: string };

export interface ButtonProps extends Press {
  children: ComponentChildren;
  /** main: the one thing to do. plain: anything else. quiet: small print. */
  kind?: 'main' | 'plain' | 'quiet' | 'danger';
  size?: 's' | 'm' | 'l';
  icon?: IconName;
  /** An icon after the words: "Next >". */
  after?: IconName;
  wide?: boolean;
  /** Working on it: still there, cannot be pressed twice. */
  busy?: boolean;
  type?: 'button' | 'submit';
  pressed?: boolean;
  autoFocus?: boolean;
  id?: string;
  /** A key that does the same, shown on wide screens. */
  hot?: string;
}
export const Button = forwardRef(function Button({ children, kind = 'plain', size = 'm', icon, after, wide, busy, type = 'button', pressed, hot, disabled, ...rest }: ButtonProps, ref: Ref<HTMLButtonElement>) {
  return (
    <button ref={ref} type={type} class={`btn btn-${kind} btn-${size}${wide ? ' btn-wide' : ''}`} disabled={disabled || busy} aria-busy={busy || undefined} aria-pressed={pressed} {...rest}>
      {icon && <Icon name={icon} size={size === 'l' ? 22 : 18} />}
      <span>{children}</span>
      {busy && <span class="btn-dots" aria-hidden="true"><i /><i /><i /></span>}
      {after && !busy && <Icon name={after} size={size === 'l' ? 22 : 18} />}
      {hot && <kbd class="btn-hot" aria-hidden="true">{hot}</kbd>}
    </button>
  );
});

/** An icon on its own. The label is read out, and shown on hover. */
export function IconButton({ icon, label, size = 20, pressed, onClick, disabled, id }: Press & { icon: IconName; label: string; size?: number; pressed?: boolean; id?: string }) {
  return <button id={id} type="button" class="icon-btn" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick} disabled={disabled}><Icon name={icon} size={size} /></button>;
}

/** Looks like a link, acts like a button. */
export function LinkButton({ children, ...rest }: Press & { children: ComponentChildren }) { return <button type="button" class="link" {...rest}>{children}</button>; }

/** Leads to another site, which opens beside this one. Looks like a button when it has a `kind`. */
export function OutLink({ href, children, kind, onClick }: { href: string; children: ComponentChildren; kind?: 'main' | 'plain'; onClick?(): void }) {
  return <a class={kind ? `btn btn-${kind} btn-m` : 'link'} href={href} target="_blank" rel="noopener noreferrer" onClick={onClick}><span>{children}</span>{kind && <Icon name="open" size={16} />}</a>;
}

/** One of a few. For more than five, use a Select. */
export function Choices<T extends string | number>({ label, options, value, onChange, hideLabel = false, wrap = false }: { label: string; options: { value: T; label: ComponentChildren; note?: string }[]; value: T | null; onChange(v: T): void; hideLabel?: boolean; wrap?: boolean }) {
  const name = useId();
  return (
    <fieldset class="choices">
      <legend class={hideLabel ? 'vh' : 'label'}>{label}</legend>
      <div class={`choices-row${wrap ? ' choices-wrap' : ''}`}>
        {options.map((o) => (
          <label key={String(o.value)} class="choice-chip">
            <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
            <span>{o.label}{o.note && <small>{o.note}</small>}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Switch({ label, note, checked, onChange, disabled }: { label: ComponentChildren; note?: ComponentChildren; checked: boolean; onChange(v: boolean): void; disabled?: boolean }) {
  return (
    <label class={`switch${disabled ? ' off' : ''}`}>
      <span class="switch-words"><span>{label}</span>{note && <small>{note}</small>}</span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.currentTarget.checked)} />
      <span class="switch-track" aria-hidden="true" />
    </label>
  );
}

export function Check({ children, checked, onChange, disabled }: { children: ComponentChildren; checked: boolean; onChange(v: boolean): void; disabled?: boolean }) {
  return (
    <label class="check">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.currentTarget.checked)} />
      <span class="check-box" aria-hidden="true"><Icon name="check" size={16} /></span>
      <span class="check-words">{children}</span>
    </label>
  );
}

/** Label above, note below, problem in red. */
export function Field({ label, note, problem, children, id, errId }: { label: ComponentChildren; note?: ComponentChildren; problem?: string; children: ComponentChildren; id?: string; errId?: string }) {
  return (
    <div class="field">
      <label class="label" for={id}>{label}</label>
      {children}
      {problem ? <p id={errId} class="field-problem" role="alert">{problem}</p> : note ? <p class="dim small">{note}</p> : null}
    </div>
  );
}

type TextProps = { label: ComponentChildren; value: string; onInput(v: string): void; note?: ComponentChildren; problem?: string; placeholder?: string; max?: number; autoFocus?: boolean; onEnter?: () => void };
/** Puts the cursor in a box when it appears. The browser's own way only works while the page is opening. */
function useFocusFirst(ref: { current: HTMLElement | null }, on: boolean | undefined): void {
  useEffect(() => { if (on) ref.current?.focus({ preventScroll: true }); }, []);
}
export function TextInput({ label, value, onInput, note, problem, max = 200, onEnter, type = 'text', complete = 'off', autoFocus, ...rest }: TextProps & { type?: 'text' | 'date' | 'time' | 'url' | 'search'; complete?: string }) {
  const id = useId(), errId = `${id}-err`, ref = useRef<HTMLInputElement>(null);
  useFocusFirst(ref, autoFocus);
  return (
    <Field label={label} note={note} problem={problem} id={id} errId={errId}>
      <input id={id} ref={ref} class="input" type={type} value={value} maxLength={max} autocomplete={complete as 'off'} spellcheck={type === 'text'} aria-invalid={!!problem} aria-describedby={problem ? errId : undefined} onInput={(e) => onInput(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && onEnter && !e.isComposing) { e.preventDefault(); onEnter(); } }} {...rest} />
    </Field>
  );
}

/**
 * What a date box holds, as a day. Whoever types 27 for the year means 2027, and a box that is still being typed into goes through years like
 * 2, 20 and 202 first. Null while it is not a day anybody could mean, and empty when the box is.
 */
export function readTyped(v: string, unfinished: boolean, t: Day = today()): Day | '' | null {
  if (!v) return unfinished ? null : '';
  const m = /^(\d{4})(-\d\d-\d\d)$/.exec(v), y = +(m?.[1] ?? 0), here = +t.slice(0, 4), short = y < 100 ? 2000 + y : 0;
  if (!m || (short ? short < here - 1 || short > here + 6 : y < 1990 || y > here + 10)) return null;
  const day = `${short || y}${m[2]}`;
  return isDay(day) ? day : null;
}
/** A day. The box keeps what is typed until somebody leaves it, and only whole days go out: null says that this is not one yet. */
export function DateInput({ label, value, onChange, note, problem }: { label: ComponentChildren; value: Day | ''; onChange(day: Day | '' | null): void; note?: ComponentChildren; problem?: string }) {
  const id = useId(), errId = `${id}-err`, [typed, type] = useState<string>(value), [left, leave] = useState(false), sent = useRef<Day | '' | null>(value);
  // Changed from outside, by an undo or by another device.
  useLayoutEffect(() => { if (value !== (sent.current ?? '')) { sent.current = value; type(value); leave(false); } }, [value]);
  const read = (box: HTMLInputElement) => readTyped(box.value, !!box.validity?.badInput);
  const wrong = left && sent.current === null ? 'Check the year.' : undefined;
  return (
    <Field label={label} note={note} problem={problem ?? wrong} id={id} errId={errId}>
      <input id={id} class="input" type="date" value={typed} autocomplete="off" aria-invalid={!!(problem ?? wrong)} aria-describedby={problem ?? wrong ? errId : undefined}
        onInput={(e) => { const day = read(e.currentTarget); type(e.currentTarget.value); leave(false); if (day !== sent.current) { sent.current = day; onChange(day); } }}
        onBlur={(e) => { const day = read(e.currentTarget); if (day) type(day); if (day !== sent.current) { sent.current = day; onChange(day); } leave(!!e.currentTarget.value || !!e.currentTarget.validity?.badInput); }} />
    </Field>
  );
}

/** Grows with what is typed. Command or Control with Enter sends, or Enter alone when `enterSends` is set. */
export const TextArea = forwardRef(function TextArea({ label, value, onInput, note, problem, max = 6000, onEnter, enterSends, rows = 3, hideLabel, autoFocus, ...rest }: TextProps & { rows?: number; hideLabel?: boolean; enterSends?: boolean }, outer: Ref<HTMLTextAreaElement>) {
  const id = useId(), ref = useRef<HTMLTextAreaElement>(null);
  useFocusFirst(ref, autoFocus);
  useLayoutEffect(() => { const t = ref.current; if (!t) return; t.style.blockSize = 'auto'; t.style.blockSize = `${Math.min(t.scrollHeight + 2, Math.max(240, innerHeight * 0.5))}px`; }, [value]);
  return (
    <div class="field">
      <label class={hideLabel ? 'vh' : 'label'} for={id}>{label}</label>
      {value.length >= max - 1 && <p role="status" class="field-problem">This box holds {max.toLocaleString('en-US')} characters. Check that the end is here.</p>}
      <textarea id={id} class="input" rows={rows} value={value} maxLength={max} aria-invalid={!!problem} ref={(el) => { ref.current = el; if (typeof outer === 'function') outer(el); else if (outer) (outer as { current: HTMLTextAreaElement | null }).current = el; }} onInput={(e) => onInput(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.isComposing && onEnter && (enterSends ? !e.shiftKey : e.metaKey || e.ctrlKey)) { e.preventDefault(); onEnter(); } }} {...rest} />
      {problem ? <p class="field-problem" role="alert">{problem}</p> : note ? <p class="dim small">{note}</p> : null}
    </div>
  );
});

export function Select<T extends string>({ label, value, options, onChange, hideLabel, autoFocus }: { label: string; value: T; options: { value: T; label: string }[]; onChange(v: T): void; hideLabel?: boolean; autoFocus?: boolean }) {
  const id = useId(), ref = useRef<HTMLSelectElement>(null);
  useFocusFirst(ref, autoFocus);
  return (
    <div class="field">
      <label class={hideLabel ? 'vh' : 'label'} for={id}>{label}</label>
      <span class="select">
        <select id={id} ref={ref} value={value} onChange={(e) => onChange(e.currentTarget.value as T)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        <Icon name="down" size={16} />
      </span>
    </div>
  );
}

export interface SliderProps { label: ComponentChildren; unit?: Unit; value: number; min: number; max: number; step: number; decimals?: number; onChange(v: number): void; /** Marks a value worth knowing: where it started, or what the market has. */ mark?: number; note?: ComponentChildren }
/** A dial: drag it, or press the number and type. The number is blue because it is yours. */
export function Slider({ label, unit = 'num', value, min, max, step, decimals, onChange, mark, note }: SliderProps) {
  const id = useId(), [typed, type] = useState<string | null>(null), at = (v: number) => `${clamp(((v - min) / (max - min || 1)) * 100, 0, 100)}%`;
  const places = decimals ?? Math.max(0, Math.min(4, -Math.floor(Math.log10(unit === 'pct' ? step * 100 : step) + 1e-9)));
  /** A typed number goes to the nearest stop of the dial, because what the dial moves is only made for those. */
  const stop = (v: number) => roundTo(min + clamp(Math.round((v - min) / step), 0, Math.floor((max - min) / step + 1e-9)) * step, 6);
  const plainly = unit === 'pct' ? plain(value * 100, places, true) : plain(value, places, true).replace(/,/g, '');
  const commit = () => { if (typed == null) return; const v = typed === plainly ? null : readNumber(typed, unit); type(null); if (v != null) onChange(stop(v)); };
  return (
    <div class="slider">
      <div class="slider-top">
        <label for={id} class="slider-label">{label}</label>
        <input class="slider-value" type="text" inputMode="decimal" aria-label={typeof label === 'string' ? `${label}, type a value` : 'Type a value'} value={typed ?? fmt(value, unit, { decimals: places })} onFocus={(e) => { type(plainly); const t = e.currentTarget; requestAnimationFrame(() => t.select()); }} onInput={(e) => type(e.currentTarget.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.stopPropagation(); type(null); requestAnimationFrame(() => (e.target as HTMLElement).blur()); } }} />
      </div>
      <div class="slider-track" style={{ '--at': at(value) } as JSX.CSSProperties}>
        {mark != null && mark >= min && mark <= max && <span class="slider-mark" style={{ insetInlineStart: at(mark) }} aria-hidden="true" />}
        <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={fmt(value, unit, { decimals: places, parens: false })} onInput={(e) => onChange(roundTo(+e.currentTarget.value, 6))} />
      </div>
      {note && <p class="dim small">{note}</p>}
    </div>
  );
}

export interface MenuItem { label: string; icon?: IconName; onClick(): void; danger?: boolean; disabled?: boolean; checked?: boolean; note?: string }
/** A button that opens a short list of actions. */
export function Menu({ label, icon = 'more', items, children, align = 'end' }: { label: string; icon?: IconName; items: (MenuItem | false | null | undefined)[]; children?: ComponentChildren; align?: 'start' | 'end' }) {
  const [open, set] = useState(false);
  return (
    <span class="menu">
      {children ? <button type="button" class="menu-words" aria-haspopup="menu" aria-expanded={open} onClick={() => set(!open)}><span class="vh">{label}: </span>{children}<Icon name="down" size={14} /></button> : <button type="button" class="icon-btn" aria-label={label} title={label} aria-haspopup="menu" aria-expanded={open} onClick={() => set(!open)}><Icon name={icon} /></button>}
      {open && (
        <Popover role="menu" label={label} onClose={() => set(false)} align={align} width={248}>
          {items.filter((i): i is MenuItem => !!i).map((i) => (
            <button key={i.label} type="button" role={i.checked == null ? 'menuitem' : 'menuitemradio'} aria-checked={i.checked} class={`menu-item${i.danger ? ' danger' : ''}`} disabled={i.disabled} onClick={() => { set(false); i.onClick(); }}>
              {i.icon ? <Icon name={i.icon} size={18} /> : i.checked != null ? <span class="menu-check">{i.checked && <Icon name="check" size={18} />}</span> : null}
              <span>{i.label}{i.note && <small>{i.note}</small>}</span>
            </button>
          ))}
        </Popover>
      )}
    </span>
  );
}

/** How far along. Always says the numbers too. */
export function Bar({ value, max = 1, label, tone = 'blue' }: { value: number; max?: number; label: string; tone?: 'blue' | 'green' | 'ink' }) {
  const p = max > 0 ? clamp(value / max, 0, 1) : 0;
  return <div class={`bar bar-${tone}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)}><span style={{ inlineSize: `${p * 100}%` }} /></div>;
}

/** Waiting for something. Says what, and only shows up if the wait is long enough to notice. */
export function Waiting({ children = 'Loading' }: { children?: ComponentChildren }) {
  const [shown, show] = useState(false);
  useEffect(() => { const t = setTimeout(() => show(true), 250); return () => clearTimeout(t); }, []);
  return <p class="waiting" role="status">{shown ? <>{children}<span class="btn-dots" aria-hidden="true"><i /><i /><i /></span></> : null}</p>;
}

/** When there is nothing yet: say what will be here and how to get it. */
export function Empty({ title, page, children, action }: { title: string; /** It is all there is on the page, so its title is the heading of the page. */ page?: boolean; children?: ComponentChildren; action?: ComponentChildren }) {
  return <div class="empty">{page ? <h1>{title}</h1> : <h3>{title}</h3>}{children && <div class="soft">{children}</div>}{action && <div class="row">{action}</div>}</div>;
}
/** A unit's marks around a number that is still being typed. */
export const Around = ({ unit, children }: { unit: Unit; children: ComponentChildren }) => { const [a, b] = unitParts(unit); return <>{a && <span class="unit">{a}</span>}{children}{b && <span class="unit">{b}</span>}</>; };
