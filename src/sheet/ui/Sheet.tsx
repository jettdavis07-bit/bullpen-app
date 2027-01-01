/**
 * The spreadsheet, ready to put on a page. It fills the box it is given.
 *
 *   const book = useMemo(() => new Book(LAB.data), []), control = useRef<SheetControl | null>(null);
 *   <div style={{ blockSize: '70vh' }}>
 *     <Sheet book={book} label="Paying down a loan" wanted={LAB.blanks} marks={marks} control={control} />
 *   </div>
 *
 * Call `control.current.settle()` before marking, so that what is still being typed counts. `~/ui/dialogs` has to be on the page, as it is in the app's frame.
 */
import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { a1, hintAt, labelOf, nameTrouble, sameRef, type Book, type Hint, type Range, type Ref } from '~/sheet/engine';
import { Icon } from '~/ui/Icon';
import { useEvent, useSize, useTouch } from '~/ui/hooks';
import { PenNote } from '~/ui/Pen';
import { Rich } from '~/ui/Rich';
import { run, type CommandId } from './commands';
import { Foot } from './Foot';
import { GridView } from './GridView';
import { charOf, keyOf, nextLetters, onMac, press } from './keys';
import type { MarkOn } from './Over';
import { spoken } from './says';
import type { Sizes } from './shape';
import { OFFERS, SheetState } from './state';
import { Tools } from './Tools';
import { TypingBox } from './TypingBox';
import { colored, isFormula, splice, takesRef } from './typing';
import { openWindow } from './windows';

export type { CommandId } from './commands';

export interface SheetProps {
  book: Book;
  /** For screen readers: "Paying down a loan". */
  label: string;
  /** Where the red pen has been. Drawn on the cell; the sentence shows when the cell is selected. */
  marks?: readonly { at: Ref; look: 'right' | 'wrong' | 'half' | 'carried' | 'circle'; say: string }[];
  /** Cells the task wants filled in: marked until something is in them. */
  wanted?: readonly Ref[];
  /** Can be looked at and selected, never changed. */
  still?: boolean;
  /** Told after every command, however it was given, so that a trainer can see what was done and how. */
  onCommand?(c: { id: CommandId; by: 'keys' | 'pointer' | 'menu'; range: Range }): void;
  onSelect?(r: Range): void;
  /** Put at the right end of the toolbar: a clock, a button. */
  tools?: ComponentChildren;
  /** Filled in by the grid, for code outside it. */
  control?: { current: SheetControl | null };
  /** The grid's own state, made by somebody who wants to look into it, as the keyboard trainer does. It has to be about the same book. */
  state?: SheetState;
  /** Element id(s) describing what to do in this sheet, tied to the grid for screen readers. */
  describedBy?: string;
}
export interface SheetControl {
  /** Goes to the sheet, scrolls there, selects. */
  select(r: Range | Ref): void;
  focus(): void;
  run(id: CommandId): void;
  /** Puts down what is being typed, as Enter would. False when it cannot be read. Call it before marking. */
  settle(): boolean;
}

const NO_MARKS: readonly MarkOn[] = [], NO_CELLS: readonly Ref[] = [];
const FONT = "'Archivo', 'Arial Nova', 'Helvetica Neue', Arial, system-ui, sans-serif";

/** Measures words in the font of the cells, in digits. Without a page to draw on, one character counts as one digit. */
function ruler(px: number): { digit: number; measure(text: string, bold: boolean): number } {
  const pen = typeof document === 'undefined' ? null : (document.createElement('canvas').getContext?.('2d') ?? null), seen = new Map<string, number>();
  if (!pen) return { digit: px * 0.57, measure: (t) => t.length };
  const width = (text: string, bold: boolean) => { pen.font = `${bold ? 650 : 400} ${px}px ${FONT}`; return pen.measureText(text).width; };
  const digit = Math.max(width('0123456789', false), width('0000000000', false)) / 10 || px * 0.57;
  return { digit, measure: (text, bold) => { const key = (bold ? '!' : '') + text; let w = seen.get(key); if (w === undefined) { if (seen.size > 5000) seen.clear(); seen.set(key, (w = width(text, bold) / digit)); } return w; } };
}

export function Sheet({ book, label, marks = NO_MARKS, wanted = NO_CELLS, still = false, onCommand, onSelect, tools, control, state, describedBy }: SheetProps) {
  const s = useMemo(() => state ?? new SheetState(book), [book, state]), [, redraw] = useState(0), touch = useTouch(), mac = useMemo(onMac, []);
  const [root, size] = useSize<HTMLDivElement>(), input = useRef<HTMLTextAreaElement>(null), bar = useRef<HTMLTextAreaElement>(null), end = useRef<HTMLSpanElement>(null), narrow = size.w > 0 && size.w < 640;
  s.still = still;
  s.wanted = wanted;

  // The web font can arrive after the first drawing, and its digits are not as wide as those of the font before it.
  const [fonts, loaded] = useState(0), px = touch ? 14 : 13;
  useEffect(() => { let live = true; void document.fonts?.ready.then(() => { if (live) loaded((n) => n + 1); }); return () => { live = false; }; }, []);
  const rule = useMemo(() => ruler(px), [px, fonts]), most = narrow ? Math.max(120, Math.round(size.w * 0.38)) : 640;
  const sizes = useMemo<Sizes>(() => ({ row: touch ? 38 : 24, digit: rule.digit, pad: touch ? 6 : 5, most }), [touch, rule, most]);
  s.measure = rule.measure;

  const told = useEvent((c: { id: CommandId; by: 'keys' | 'pointer' | 'menu'; range: Range }) => onCommand?.(c)), chosen = useEvent((r: Range) => onSelect?.(r)), last = useRef('');
  useLayoutEffect(() => {
    last.current = a1(s.range, { sheet: true });
    const stops = [s.on(() => { redraw((n) => n + 1); const now = a1(s.range, { sheet: true }); if (now !== last.current) { last.current = now; chosen(s.range); } }), s.watch(told)];
    return () => { stops.forEach((f) => f()); s.close(); };
  }, [s]);

  /** The box that is typed in has the focus. On a phone nothing has it between entries, because a text box would bring up the keyboard. */
  const focus = useCallback(() => {
    const t = s.typing, el = t ? (t.bar ? bar.current : input.current) : touch ? root.current : input.current;
    if (el && document.activeElement !== el) el.focus({ preventScroll: true });
  }, [s, touch]);
  useLayoutEffect(() => { const a = document.activeElement; if (a && (a === input.current || a === bar.current)) focus(); });
  const give = useEvent((id: CommandId) => {
    if (id === 'copy' || id === 'cut' || id === 'paste') { byMenu(id); return; }
    run(s, id, 'menu');
    if (!s.ask) focus();
  });

  useLayoutEffect(() => {
    if (!control) return;
    const mine: SheetControl = { select: (r) => s.select(r), focus, run: give, settle: () => s.settle() };
    control.current = mine;
    return () => { if (control.current === mine) control.current = null; };
  }, [s, control, focus]);

  // ------------------------------------------------------------------------------------------------ windows

  const wants = s.ask?.kind === 'window' ? s.ask.name : null;
  useEffect(() => { if (wants) void openWindow(s, wants, mac).then(() => { s.shut(); focus(); }); }, [wants]);

  // ------------------------------------------------------------------------------------------------ keys and the clipboard

  /** Alt is down and nothing has happened since. */
  const alone = useRef(false);
  /** Something may have been copied in another place since the last copy here. And: the paste that is on its way should bring numbers without formulas. */
  const elsewhere = useRef(false), bare = useRef(false);
  const onKeyDown = (e: KeyboardEvent) => {
    if (!e.repeat) alone.current = false;
    bare.current = false;
    // Tab goes from cell to cell, so there has to be another way out for somebody without a mouse.
    if (e.key === 'F6' && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); if (e.shiftKey) end.current?.focus(); else if ((e.target as HTMLElement).closest('.sh-tools')) focus(); else root.current?.querySelector<HTMLElement>('.sh-tools button:not(:disabled)')?.focus(); return; }
    const from = e.target as HTMLElement, own = from === input.current || from === bar.current || from === root.current || !!from.closest('.sh-scroll');
    if (e.isComposing || e.defaultPrevented || !own) return;
    const key = keyOf(e);
    if (!key) return;
    // Alt and = add up. The letters open when Alt is let go and nothing else was pressed with it.
    if (key === 'Alt') { if (!e.repeat) alone.current = true; if (!s.typing) e.preventDefault(); return; }
    const free = from !== input.current && from !== bar.current;
    // The browser tells about copying and pasting in its own way, and that is the only way to reach the clipboard of the computer.
    // Safari has another key for pasting without looks and would do nothing with this one, so there the last copy in the spreadsheet has to do.
    const bring = /^(Ctrl\+Shift|Shift\+Cmd)\+V$/.test(key) && (!s.copied || elsewhere.current) && !/Apple/.test(navigator.vendor);
    if (!s.ask && (bring || (mac ? /^Cmd\+[CXV]$/ : /^Ctrl\+[CXV]$/).test(key))) { bare.current = bring; if (s.ribbon) { s.ribbon = null; s.tell(); } return; }
    if (press(s, key, { char: charOf(e), mac, text: free })) { e.preventDefault(); e.stopPropagation(); if (free && s.typing) focus(); }
  };
  // Letting go of Alt would move the focus to the browser's own menu.
  const onKeyUp = (e: KeyboardEvent) => { if (e.key !== 'Alt') return; e.preventDefault(); if (alone.current) press(s, 'Alt', { mac }); alone.current = false; };
  // Alt with Tab goes to another window, and Alt with a click is no Alt on its own either.
  useEffect(() => {
    const off = () => { alone.current = false; }, left = () => { off(); elsewhere.current = true; }, copied = (e: Event) => { if (!root.current?.contains(e.target as Node)) elsewhere.current = true; };
    window.addEventListener('blur', left); window.addEventListener('pointerdown', off, true); document.addEventListener('copy', copied);
    return () => { window.removeEventListener('blur', left); window.removeEventListener('pointerdown', off, true); document.removeEventListener('copy', copied); };
  }, []);
  const onCopy = (e: ClipboardEvent, cut: boolean) => {
    if (s.typing || !e.clipboardData || (e.target as HTMLElement).closest('.sh-name')) return;
    const c = s.copy(cut);
    if (!c) return;
    elsewhere.current = false;
    e.clipboardData.setData('text/plain', c.text);
    e.clipboardData.setData('text/html', c.html);
    e.preventDefault();
    s.told(cut ? 'cut' : 'copy', 'keys');
  };
  const onPaste = (e: ClipboardEvent) => {
    if (s.typing || (e.target as HTMLElement).closest('.sh-name')) return;
    const text = e.clipboardData?.getData('text/plain') ?? '';
    e.preventDefault();
    const own = !!s.copied && (!text || s.isOwn(text)), values = own && bare.current;
    if (own) s.paste(values ? 'values' : undefined); else if (text) s.pasteOutside(text); else return;
    s.told(values ? 'paste-values' : 'paste', 'keys');
  };
  /** From a button there is no such message from the browser, so the page asks for the clipboard, and does without when it may not have it. */
  const byMenu = (id: 'copy' | 'cut' | 'paste') => {
    if (id === 'paste') { s.paste(); s.told(id, 'menu'); } else { const c = s.copy(id === 'cut'); if (c) { elsewhere.current = false; void navigator.clipboard?.writeText(c.text).catch(() => {}); s.told(id, 'menu'); } }
    focus();
  };
  useEffect(() => {
    const f = () => { const t = s.typing, el = document.activeElement; if (t && (el === input.current || el === bar.current)) { const b = el as HTMLTextAreaElement; if (b.value === t.text) s.caret(b.selectionStart, b.selectionEnd); } };
    document.addEventListener('selectionchange', f);
    return () => document.removeEventListener('selectionchange', f);
  }, [s]);

  // ------------------------------------------------------------------------------------------------ what there is to say

  const t = s.typing, at = t?.at ?? s.at, offered = s.offered, hint = t && t.from === t.to && isFormula(t.text) ? hintAt(t.text, t.from) : null, typed = book.typed(at), mark = t ? undefined : marks.find((m) => sameRef(m.at, s.at));
  const shownAs = !t && s.block.span === 'cells' ? (book.view({ sheet: s.sheet, top: at.row, bottom: at.row, left: at.col, right: at.col })[0]?.text ?? '') : '', tight = /^#+$/.test(shownAs), note = t ? undefined : book.layout(s.sheet).notes?.[a1(s.at)];
  const live = t && t.text !== t.was ? '' : spoken(book, s.at, { wanted: wanted.some((w) => sameRef(w, s.at)), mark: mark?.say }), [heard, hear] = useState('');
  // Holding an arrow key down should not read out every cell on the way.
  useEffect(() => { if (!live) return; const id = setTimeout(() => hear(live), 160); return () => clearTimeout(id); }, [live]);

  const under = t?.trouble ? <Trouble s={s} focus={focus} /> : offered ? <Offers s={s} focus={focus} /> : hint ? <Args hint={hint} /> : null;
  const pen = mark && (mark.look === 'carried' ? <p class="soft small"><Rich text={mark.say} line /></p> : <PenNote text={mark.say} color={mark.look === 'right' ? 'green' : 'red'} />);
  const word = s.ribbon || s.ask ? null : s.say ? <p role="alert">{s.say}</p>
    : tight && !still ? <p>The column is too narrow for this number. <button type="button" class="link" onMouseDown={keep} onClick={() => give('fit-column')}>Fit the column</button></p>
    : note ? <p>{note}</p> : null;
  const refs = colored(book, t?.text ?? '', at.sheet);
  // On a phone the first column is cut off, and two rows can look the same. An empty cell says there what it is for.
  const name = narrow && !t?.text && !typed && !/^cell /.test(labelOf(book, at)) ? labelOf(book, at) : '';

  const [keyboard, setKeyboard] = useState<'text' | 'decimal'>('text'), hold = useRef<HTMLDivElement>(null), [strip, setStrip] = useState(0), lift = useKeyboard(touch && !!t);
  useLayoutEffect(() => { setStrip(hold.current?.offsetHeight ?? 0); });
  useEffect(() => { if (touch && t) setKeyboard(typeof book.value(at) === 'string' || /^[a-z]/i.test(t.text) ? 'text' : 'decimal'); }, [touch, !!t]);

  const leaveId = `sh-leave-${useId()}`;
  const gridDescribedBy = [describedBy, !touch ? leaveId : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div class={`sh${touch ? ' touch' : ''}${narrow ? ' narrow' : ''}${s.typing ? ' typing' : ''}`} ref={root} tabIndex={-1} role="group" aria-label={label} aria-description="F6 goes to the tools and Shift with F6 past the spreadsheet." onKeyDown={onKeyDown} onKeyUp={onKeyUp} onCopy={(e) => onCopy(e, false)} onCut={(e) => onCopy(e, true)} onPaste={onPaste}>
      <Tools s={s} mac={mac} touch={touch} narrow={narrow} tools={tools} give={give} again={focus} />
      <div class="sh-bar">
        <NameBox s={s} focus={focus} />
        {t && <><button type="button" class="sh-do" aria-label="Throw it away" title="Throw it away (Esc)" onMouseDown={(e) => e.preventDefault()} onClick={() => { s.cancel(); focus(); }}><Icon name="close" size={16} /></button><button type="button" class="sh-do" aria-label="Put it down" title="Put it down (Enter)" onMouseDown={(e) => e.preventDefault()} onClick={() => { s.settle(); focus(); }}><Icon name="check" size={16} /></button></>}
        <div class="sh-fx">
          <TypingBox box={bar} label={`What is in ${a1(at)}`} text={t ? t.text : typed} empty={name} caret={t?.bar ? t : null} refs={refs} trouble={t?.trouble} mode={keyboard} locked={still}
            onInput={(text, from, to) => { if (t) s.input(text, from, to); else if (s.begin('edit', text, { bar: true, caret: from })) s.caret(from, to); else redraw((n) => n + 1); }}
            onFocus={() => setTimeout(() => { const b = bar.current; if (!b || document.activeElement !== b) return; if (s.typing) { s.typing.bar = true; s.caret(b.selectionStart, b.selectionEnd); s.tell(); } else if (!still && !s.begin('edit', undefined, { bar: true, caret: b.selectionStart })) focus(); })} />
        </div>
        {t?.bar && !touch && under && <div class="sh-under">{under}</div>}
      </div>
      {marks.length > 0 && <div class="sh-line">{pen}</div>}
      <GridView s={s} label={label} describedBy={gridDescribedBy} marks={marks} touch={touch} mac={mac} sizes={sizes} keyboard={keyboard} input={input} focus={focus} give={give} under={t?.bar ? null : under} floor={touch && t ? innerHeight - lift - strip : Infinity} word={word} />
      {s.ribbon && <Ribbon path={s.ribbon} press={(k) => { press(s, k, {}); focus(); }} />}
      {s.ask?.kind === 'letters' && <Letters s={s} focus={focus} />}
      {touch && t && <Strip s={s} hold={hold} lift={lift} keyboard={keyboard} setKeyboard={setKeyboard} input={() => (t.bar ? bar.current : input.current)} focus={focus}>{under}</Strip>}
      <Foot s={s} give={give} again={focus} leaveId={!touch ? leaveId : undefined} />
      <p class="vh" aria-live="polite">{heard}</p>
      <span class="vh" ref={end} tabIndex={-1}>End of the spreadsheet</span>
    </div>
  );
}

/** The address of the active cell. Type another one to go there, or a word to give the selection that name. */
function NameBox({ s, focus }: { s: SheetState; focus(): void }) {
  const r = s.range, names = s.book.names(), here = `${r.sheet}!${a1({ ...r })}`, named = Object.keys(names).find((n) => { const to = s.find(n); return to && `${to.sheet}!${a1(to)}` === here; });
  const many = r.top !== r.bottom || r.left !== r.right, now = s.typing ? a1(s.typing.at) : (named ?? (many && s.block.span === 'cells' ? a1(r) : many ? a1(r) : a1(s.at))), [text, set] = useState<string | null>(null);
  const go = () => {
    const to = text?.trim() ?? '';
    set(null);
    if (to && to !== now) {
      if (s.find(to)) s.goTo(to);
      else { const bad = nameTrouble(to); if (bad) { s.say = `${to} is no cell of this sheet. ${bad}`; s.tell(); } else if (!s.nameIt(to)) s.tell(); }
    }
    focus();
  };
  return <input class="sh-name" type="text" aria-label="Active cell. Type an address to go there, or a name for what is selected" title="Type an address to go there, or a name for what is selected" autocomplete="off" spellcheck={false} value={text ?? now} onFocus={(e) => { if (s.typing && !s.settle()) { focus(); return; } set(now); const el = e.currentTarget; requestAnimationFrame(() => { if (document.activeElement === el) el.select(); }); }} onInput={(e) => set(e.currentTarget.value)} onBlur={() => set(null)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } if (e.key === 'Escape') { e.preventDefault(); set(null); focus(); } }} />;
}

const keep = (e: Event) => e.preventDefault();
function Trouble({ s, focus }: { s: SheetState; focus(): void }) {
  const { trouble } = s.typing!;
  return <div class="sh-trouble" role="alert"><p>{trouble!.say}</p>{trouble!.fix && <button type="button" class="link" onMouseDown={keep} onClick={() => { s.repair(); run(s, 'enter', 'menu'); focus(); }}>Make it {trouble!.fix}</button>}</div>;
}
function Offers({ s, focus }: { s: SheetState; focus(): void }) {
  const o = s.offered!, pick = s.typing!.pick;
  return (
    <ul class="sh-offers" role="listbox" aria-label="Functions and names">
      {o.list.slice(0, OFFERS).map((x, i) => <li key={x.name} role="option" aria-selected={i === pick} onMouseDown={keep} onClick={() => { s.accept(i); focus(); }}><b>{x.name}</b>{i === pick && <span>{x.say}</span>}</li>)}
    </ul>
  );
}
/** SUM(number1, [number2], ...), with the argument that is being typed in bold. */
function Args({ hint }: { hint: Hint }) {
  return <p class="sh-args">{hint.fn.name}({hint.args.map((a, i) => <span key={i}>{i > 0 && ', '}{i === hint.arg ? <b>{a}</b> : a}</span>)}){hint.arg < 0 && <em> That is more than it takes.</em>}</p>;
}

const Shut = ({ onClick }: { onClick(): void }) => <button type="button" class="sh-shut" tabIndex={-1} aria-label="Close" onMouseDown={keep} onClick={onClick}><Icon name="close" size={16} /></button>;
/** The letters that can come next after Alt. */
function Ribbon({ path, press: hit }: { path: readonly string[]; press(key: string): void }) {
  return (
    <div class="sh-panel" role="group" aria-label="Letters after Alt">
      <Shut onClick={() => hit('Alt')} />
      <p class="sh-path">Alt{path.map((l) => `, ${l}`).join('')}</p>
      <ul class="sh-letters">{nextLetters(path).map((n) => <li key={n.letter}><button type="button" tabIndex={-1} onMouseDown={keep} onClick={() => hit(n.letter)}><kbd>{n.letter}</kbd><span>{n.name}</span></button></li>)}</ul>
    </div>
  );
}
function Letters({ s, focus }: { s: SheetState; focus(): void }) {
  const a = s.ask;
  if (a?.kind !== 'letters') return null;
  return (
    <div class="sh-panel" role="group" aria-label={a.title}>
      <Shut onClick={() => { s.shut(); focus(); }} />
      <p class="sh-path">{a.title} <small>Press a letter, then Enter.</small></p>
      <ul class="sh-letters">{a.options.map((o, i) => <li key={o.letter}><button type="button" tabIndex={-1} aria-pressed={i === a.pick} onMouseDown={keep} onClick={() => { s.choice(i, 'pointer'); if (!s.ask) focus(); }}><kbd>{o.letter}</kbd><span>{o.name}</span></button></li>)}</ul>
    </div>
  );
}

const KEYS = [['=', '+', '-', '*', '/', '%'], ['(', ')', ',', ':']] as const;
const SAID: Record<string, string> = { '=': 'equals', '+': 'plus', '-': 'minus', '*': 'times', '/': 'divided by', '%': 'percent', '(': 'open bracket', ')': 'close bracket', ',': 'comma', ':': 'colon' };
interface StripProps { s: SheetState; hold: { current: HTMLDivElement | null }; lift: number; keyboard: 'text' | 'decimal'; setKeyboard(k: 'text' | 'decimal'): void; input(): HTMLTextAreaElement | null; focus(): void; children: ComponentChildren }
/** Right above the keyboard of a phone: the signs it hides, the sheets, because the tabs at the bottom are covered, and whatever there is to say about the formula. */
function Strip({ s, hold, lift, keyboard, setKeyboard, input, focus, children }: StripProps) {
  const t = s.typing!, sheets = s.book.sheets(), more = s.missing.some((r) => !sameRef(r, t.at));
  const put = (c: string) => { s.input(splice(t.text, t.from, t.to, c), t.from + c.length); focus(); };
  const swap = () => { const next = keyboard === 'text' ? 'decimal' : 'text', el = input(); setKeyboard(next); if (el) { el.inputMode = next; el.blur(); el.focus({ preventScroll: true }); } };
  const signs = (row: readonly string[]) => row.map((k) => <button key={k} type="button" tabIndex={-1} aria-label={SAID[k]} onClick={() => put(k)}>{k}</button>);
  return (
    <div class="sh-strip" ref={hold} style={{ bottom: `${lift}px` }} onMouseDown={keep}>
      {children && <div class="sh-hint">{children}</div>}
      {sheets.length > 1 && takesRef(t) && <div class="sh-tabs" role="tablist" aria-label="Sheets to point at">{sheets.map((name) => <button key={name} type="button" role="tab" tabIndex={-1} class="sh-tab" aria-selected={name === s.sheet} onClick={() => { s.openSheet(name); focus(); }}>{name}</button>)}</div>}
      <div class="sh-signs">
        {signs(KEYS[0])}
        <button type="button" tabIndex={-1} class="word-key" aria-label={keyboard === 'text' ? 'Digits' : 'Letters'} onClick={swap}>{keyboard === 'text' ? '123' : 'abc'}</button>
        {signs(KEYS[1])}
        <button type="button" tabIndex={-1} aria-label="Hold the reference still" onClick={() => { const was = t.text; s.turn(); if (s.typing?.text === was) put('$'); else focus(); }}>$</button>
        <button type="button" tabIndex={-1} class="go" aria-label={more ? 'Put it down and go to the next empty one' : 'Put it down'} onClick={() => { if (s.settle()) { s.told('enter', 'pointer'); if (more) { s.nextMissing(); s.begin('enter'); } } focus(); }}><Icon name="check" size={20} />{more && <span>Next</span>}</button>
      </div>
    </div>
  );
}
/** How much of the bottom of the page the keyboard covers. It lies over the page, and only the visual viewport says how tall it is. */
function useKeyboard(on: boolean): number {
  const [lift, raise] = useState(0);
  useEffect(() => {
    const v = on ? window.visualViewport : null;
    if (!v) { raise(0); return; }
    const f = () => raise(Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)));
    f();
    v.addEventListener('resize', f);
    v.addEventListener('scroll', f);
    return () => { v.removeEventListener('resize', f); v.removeEventListener('scroll', f); };
  }, [on]);
  return lift;
}
