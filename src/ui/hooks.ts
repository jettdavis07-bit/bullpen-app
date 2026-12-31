/** Small hooks every screen uses. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { framed } from '~/core/platform';
import type { Source } from '~/core/store';

/** Redraws when the source changes. Works with stores, records, shelves, the router, Claude, the speaker and the microphone. */
export function useSource<T>(s: { get(): T; on(f: () => void): () => void }): T {
  const [, redraw] = useState(0), seen = useRef<T>();
  const now = s.get();
  seen.current = now;
  useLayoutEffect(() => {
    if (s.get() !== seen.current) redraw((n) => n + 1);
    return s.on(() => redraw((n) => n + 1));
  }, [s]);
  return now;
}
export type { Source };

/** Always the same function, always the newest body. */
export function useEvent<A extends unknown[], R>(f: (...a: A) => R): (...a: A) => R {
  const r = useRef(f);
  r.current = f;
  return useCallback((...a: A) => r.current(...a), []);
}

export function useMedia(query: string): boolean {
  const [on, set] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query), f = () => set(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [query]);
  return on;
}
/** Fingers and not a mouse: bigger targets, our own number pad. */
export const useTouch = (): boolean => useMedia('(hover: none) and (pointer: coarse)');
export const useStill = (): boolean => useMedia('(prefers-reduced-motion: reduce)');
export const usePhone = (): boolean => useMedia('(max-width: 639px)');

/** Runs `f` every `ms` while `on`. */
export function useTick(ms: number, on: boolean, f: () => void): void {
  const run = useEvent(f);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(run, ms);
    return () => clearInterval(t);
  }, [ms, on]);
}

/** Seconds since this was started, counting only while `on`. Redraws once a second. */
export function useStopwatch(on: boolean): { seconds: number; ms(): number; reset(): void } {
  const from = useRef(0), kept = useRef(0), [, redraw] = useState(0);
  const ms = () => kept.current + (from.current ? performance.now() - from.current : 0);
  useEffect(() => {
    if (!on) return;
    from.current = performance.now();
    return () => { kept.current = ms(); from.current = 0; };
  }, [on]);
  useTick(1000, on, () => redraw((n) => n + 1));
  return { seconds: Math.floor(ms() / 1000), ms, reset: () => { kept.current = 0; from.current = on ? performance.now() : 0; redraw((n) => n + 1); } };
}

const typing = (t: EventTarget | null): boolean => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
/** Keys for a screen. Return true from the handler to say the key was used. Letters are ignored while someone is typing. */
export function useKeys(handler: (key: string, e: KeyboardEvent) => boolean | void, on = true): void {
  const run = useEvent(handler);
  useEffect(() => {
    if (!on) return;
    const f = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      if (typing(e.target) && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) return;
      if (document.querySelector('dialog[open]')) return;
      if (run(e.key, e)) e.preventDefault();
    };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  }, [on]);
}

/** The size of an element, kept up to date. */
export function useSize<E extends Element>(): [ref: { current: E | null }, size: { w: number; h: number }] {
  const ref = useRef<E | null>(null), [size, set] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => { const w = Math.round((el as unknown as HTMLElement).offsetWidth || el.getBoundingClientRect().width), h = Math.round((el as unknown as HTMLElement).offsetHeight || el.getBoundingClientRect().height); set((s) => (s.w === w && s.h === h ? s : { w, h })); };
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const o = new ResizeObserver(read);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, size];
}

/** Something loaded in the background: undefined while it is coming, an error if it did not. */
export function useLoad<T>(load: () => Promise<T>, deps: readonly unknown[]): { value?: T; error?: unknown; again(): void } {
  const [s, set] = useState<{ value?: T; error?: unknown }>({}), [turn, retry] = useState(0);
  useEffect(() => {
    let live = true;
    set((old) => (old.value === undefined && !old.error ? old : {}));
    load().then((value) => live && set({ value }), (error) => live && set({ error }));
    return () => { live = false; };
  }, [...deps, turn]);
  // On a page of its own, a file that failed once stays failed until the page is loaded again. It comes back to the same place.
  return { ...s, again: () => { if (s.error && !framed()) location.reload(); else retry((n) => n + 1); } };
}

/** Puts the screen's name in the tab, and moves the reader to the top of it. */
export function useTitle(title: string): void {
  useEffect(() => { document.title = title ? `${title} · Bullpen` : 'Bullpen'; }, [title]);
}
