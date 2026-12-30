/** Red pen on the page: strikes, circles, ticks and notes in handwriting. */
import type { ComponentChildren } from 'preact';
import { hash } from '~/core/rng';
import type { Rich as RichText } from '~/core/exercise';
import { useSize } from './hooks';
import { penPath, type PenKind } from './pen-path';
import { Rich } from './Rich';

/** Draws over whatever it is placed in. The parent needs `position: relative`. */
export function PenMark({ kind, seed = 1, color = 'red', delay = 0 }: { kind: PenKind; seed?: number | string; color?: 'red' | 'green'; delay?: number }) {
  const [ref, { w, h }] = useSize<HTMLSpanElement>(), s = typeof seed === 'number' ? seed : hash(seed) % 9973;
  return (
    <span class={`pen pen-${color}`} ref={ref} aria-hidden="true">
      {w > 0 && (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
          <path d={penPath(kind, w, h, s)} pathLength={1} style={{ animationDelay: `${delay}ms` }} />
        </svg>
      )}
    </span>
  );
}

/** A small hand-drawn tick or cross, on its own. */
export function PenTick({ ok, seed = 1, size = 20, delay = 0 }: { ok: boolean; seed?: number | string; size?: number; delay?: number }) {
  return (
    <span class="pen-tick" style={{ inlineSize: `${size}px`, blockSize: `${size}px` }}>
      <PenMark kind={ok ? 'tick' : 'cross'} seed={seed} color={ok ? 'green' : 'red'} delay={delay} />
      <span class="vh">{ok ? 'Right' : 'Wrong'}</span>
    </span>
  );
}

/** What it said, struck out, and what it should have said, written beside it. */
export function Struck({ was, want, seed }: { was: ComponentChildren; want?: ComponentChildren; seed?: number | string }) {
  return (
    <span class="struck">
      <s class="struck-was">
        {was}
        <PenMark kind="strike" seed={seed} />
      </s>
      {want != null && <ins class="struck-want">{want}</ins>}
    </span>
  );
}

/** A note in the margin, in handwriting. Keep it short: long handwriting is hard to read. */
export function PenNote({ text, color = 'red' }: { text: RichText; color?: 'red' | 'green' }) {
  return <div class={`pen-note pen-note-${color}`}><Rich text={text} /></div>;
}
