/** Dialogs and short messages. The page cannot use the browser's own alert and confirm, so these stand in for them. */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Button, IconButton } from './controls';
import { useSource } from './hooks';

interface Shown { id: number; draw(close: (v?: unknown) => void): ComponentChildren; done(v: unknown): void; wide?: boolean; label: string; /** Pressing outside or Escape closes it. */ loose: boolean }
let stack: readonly Shown[] = [], count = 0;
const ears = new Set<() => void>(), set = (s: readonly Shown[]) => { stack = s; ears.forEach((f) => f()); };
const source = { get: () => stack, on: (f: () => void) => { ears.add(f); return () => void ears.delete(f); } };

/** Opens a dialog and resolves with what `close` was given, or undefined when it was dismissed. */
export function openDialog<T = void>(label: string, draw: (close: (v?: T) => void) => ComponentChildren, o: { wide?: boolean; loose?: boolean } = {}): Promise<T | undefined> {
  return new Promise((done) => set([...stack, { id: ++count, label, draw: draw as Shown['draw'], done: done as Shown['done'], wide: o.wide, loose: o.loose ?? true }]));
}

/** Asks before something that cannot be taken back. */
export async function askFirst(o: { title: string; text?: ComponentChildren; yes: string; no?: string; danger?: boolean }): Promise<boolean> {
  return !!(await openDialog<boolean>(o.title, (close) => (
    <div class="stack">
      <h2>{o.title}</h2>
      {o.text && <div class="soft">{o.text}</div>}
      <div class="row dialog-actions">
        <Button kind={o.danger ? 'danger' : 'main'} onClick={() => close(true)}>{o.yes}</Button>
        <Button autoFocus onClick={() => close(false)}>{o.no ?? 'Cancel'}</Button>
      </div>
    </div>
  )));
}

function One({ it }: { it: Shown }) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = (v?: unknown) => { if (!stack.includes(it)) return; ref.current?.close(); set(stack.filter((s) => s !== it)); it.done(v); };
  useLayoutEffect(() => { const d = ref.current; if (d && !d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); } }, []);
  return (
    <dialog ref={ref} class={`dialog${it.wide ? ' dialog-wide' : ''}`} aria-label={it.label} onCancel={(e) => { e.preventDefault(); if (it.loose) close(); }} onClick={(e) => { if (it.loose && e.target === ref.current) close(); }}>
      <div class="dialog-body">
        {it.loose && <span class="dialog-x"><IconButton icon="close" label="Close" onClick={() => close()} /></span>}
        {it.draw(close)}
      </div>
    </dialog>
  );
}
export const Dialogs = () => <>{useSource(source).map((s) => <One key={s.id} it={s} />)}</>;

// ------------------------------------------------------------------------------------------------ short messages

interface Note { id: number; text: ComponentChildren; act?: { label: string; run(): void } }
let note: Note | null = null, timer = 0;
const noteEars = new Set<() => void>(), setNote = (n: Note | null) => { note = n; noteEars.forEach((f) => f()); };
const noteSource = { get: () => note, on: (f: () => void) => { noteEars.add(f); return () => void noteEars.delete(f); } };

/** One line at the bottom of the screen, with a way to undo when there is one. */
export function toast(text: ComponentChildren, act?: Note['act'], ms = act ? 8000 : 4000): void {
  clearTimeout(timer);
  const id = ++count;
  setNote({ id, text, act });
  timer = window.setTimeout(() => { if (note?.id === id) setNote(null); }, ms);
}
const SIGNS = ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const;
/** For something that happened while the page may have been open with nobody there. It goes a while after the first sign of somebody. */
export function toastOnReturn(text: ComponentChildren, ms = 8000): void {
  clearTimeout(timer);
  const id = ++count, back = () => { for (const s of SIGNS) removeEventListener(s, back); if (note?.id === id) timer = window.setTimeout(() => { if (note?.id === id) setNote(null); }, ms); };
  setNote({ id, text });
  for (const s of SIGNS) addEventListener(s, back, { passive: true });
}
export function Toasts() {
  const n = useSource(noteSource), [seen, see] = useState<Note | null>(null);
  useEffect(() => { if (n) see(n); }, [n]);
  return (
    <div class="toasts" role="status" aria-live="polite">
      {n && <div key={n.id} class="toast"><span>{n.text}</span>{n.act && <button type="button" onClick={() => { n.act!.run(); setNote(null); }}>{n.act.label}</button>}</div>}
      {!n && seen && <span hidden />}
    </div>
  );
}
