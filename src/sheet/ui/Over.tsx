/** Everything that lies over the cells of a pane: the selection, the references of a formula in their colors, the dashed line around a copy, red pen, and arrows. */
import type { Range, Ref } from '~/sheet/engine';
import { PenMark } from '~/ui/Pen';
import type { Rect, Shape } from './shape';

export interface MarkOn { at: Ref; look: 'right' | 'wrong' | 'half' | 'carried' | 'circle'; say: string }
export interface Layers {
  range: Range;
  active: { row: number; col: number };
  /** The selection is hidden while a formula is being typed on another sheet. */
  quiet: boolean;
  refs: readonly { cells: Range; color: number; live: boolean }[];
  copied: Range | null;
  /** Where the corner has been dragged to. */
  filling: Range | null;
  marks: readonly MarkOn[];
  wanted: readonly (Ref & { filled: boolean })[];
  notes: readonly { row: number; col: number }[];
  arrows: readonly { from: Range; to: Ref }[];
  /** Whether numbers sit at the right of a cell, so that a mark goes on the other side. */
  right(at: Ref): boolean;
  handle: 'corner' | 'grips' | null;
}

/** A box cut down to what can be seen and a little more, so that a whole column does not become an element 25 million pixels tall. */
const cut = (r: Rect, view: Rect): Rect => { const x = Math.max(r.x, view.x - 400), y = Math.max(r.y, view.y - 400); return { x, y, w: Math.max(0, Math.min(r.x + r.w, view.x + view.w + 400) - x), h: Math.max(0, Math.min(r.y + r.h, view.y + view.h + 400) - y) }; };
const css = ({ x, y, w, h }: Rect) => ({ left: `${x}px`, top: `${y}px`, inlineSize: `${w}px`, blockSize: `${h}px` });
/** The dashes lie on a line in the color of the page, so that they show on top of the selection too. */
const ants = (r: Rect, color?: number) => (r.w > 0 && r.h > 0 ? <svg class={`sh-ants${color === undefined ? '' : ` ref-${color % 6}`}`} style={css({ x: r.x - 1, y: r.y - 1, w: r.w + 1, h: r.h + 1 })} width={r.w + 1} height={r.h + 1}>{['bed', undefined].map((c) => <rect key={c ?? ''} class={c} x="1" y="1" width={Math.max(0, r.w - 1)} height={Math.max(0, r.h - 1)} />)}</svg> : null);

export function Over({ shape, view, on }: { shape: Shape; view: Rect; on: Layers }) {
  const box = (r: Omit<Range, 'sheet'>): Rect => cut(shape.rect(r), view), cell = (r: { row: number; col: number }): Rect => shape.rect({ top: r.row, bottom: r.row, left: r.col, right: r.col });
  const { range } = on, sel = box(range), act = cell(on.active), many = range.top !== range.bottom || range.left !== range.right, whole = shape.rect(range);
  // The pen takes a moment between marks. A whole page of them still takes about a second.
  const pace = Math.min(60, 1000 / Math.max(1, on.marks.length));
  return (
    <div class="sh-over" aria-hidden="true">
      {on.wanted.map((w) => { const r = cell(w); return r.w && r.h && !w.filled ? <span key={`${w.row},${w.col}`} class="sh-want" style={css({ x: r.x, y: r.y, w: r.w - 1, h: r.h - 1 })} /> : null; })}
      {on.notes.map((n) => { const r = cell(n); return r.w && r.h ? <span key={`n${n.row},${n.col}`} class="sh-note" style={{ left: `${r.x + r.w - 8}px`, top: `${r.y}px` }} /> : null; })}
      {!on.quiet && many && <div class="sh-tint" style={css(sel)}><span style={css({ x: act.x - sel.x, y: act.y - sel.y, w: act.w, h: act.h })} /></div>}
      {on.refs.map((f, i) => (f.live ? <span key={i}>{<span class={`sh-ref ref-${f.color % 6} live`} style={css(box(f.cells))} />}{ants(box(f.cells), f.color)}</span> : <span key={i} class={`sh-ref ref-${f.color % 6}`} style={css(box(f.cells))} />))}
      {!on.quiet && sel.w > 0 && sel.h > 0 && <div class="sh-sel" style={css({ x: sel.x - 1, y: sel.y - 1, w: sel.w + 1, h: sel.h + 1 })} />}
      {on.filling && <div class="sh-filling" style={css(box(on.filling))} />}
      {on.copied && ants(box(on.copied))}
      {on.marks.map((m, i) => {
        const r = cell(m.at), key = `${m.at.row},${m.at.col}`;
        if (!r.w || !r.h) return null;
        if (m.look === 'circle') return <span key={key} class="sh-pen" style={css({ x: r.x + 3, y: r.y + 3, w: r.w - 7, h: r.h - 6 })}><PenMark kind="circle" seed={key} delay={i * pace} /></span>;
        const size = Math.min(16, r.h - 8), x = on.right(m.at) ? r.x + 4 : r.x + r.w - size - 5;
        return <span key={key} class="sh-pen" style={css({ x, y: r.y + (r.h - size) / 2 - 1, w: size, h: size })}>{m.look === 'half' ? <b class="sh-half">½</b> : m.look === 'carried' ? <b class="sh-carried" aria-hidden="true">=</b> : <PenMark kind={m.look === 'right' ? 'tick' : 'cross'} color={m.look === 'right' ? 'green' : 'red'} seed={key} delay={i * pace} />}</span>;
      })}
      {/* They start and end at the left of the cells, where they cover the fewest digits. */}
      {on.arrows.length > 0 && (
        <svg class="sh-arrows" width="1" height="1">
          {on.arrows.map((a, i) => {
            const f = shape.rect(a.from), t = cell(a.to), one = a.from.top === a.from.bottom && a.from.left === a.from.right, x1 = f.x + shape.colW(a.from.left) / 5, y1 = f.y + shape.sizes.row / 2, x2 = t.x + t.w / 5, y2 = t.y + t.h / 2, turn = Math.atan2(y2 - y1, x2 - x1), tip = (d: number) => `${x2 - 9 * Math.cos(turn + d)} ${y2 - 9 * Math.sin(turn + d)}`;
            return <g key={i}>{!one && <rect x={f.x} y={f.y} width={f.w - 1} height={f.h - 1} />}<circle cx={x1} cy={y1} r="3" /><path d={`M${x1} ${y1}L${x2} ${y2}`} /><path class="sh-tip" d={`M${tip(0.42)}L${x2} ${y2}L${tip(-0.42)}Z`} /></g>;
          })}
        </svg>
      )}
      {!on.quiet && on.handle === 'corner' && whole.w > 0 && whole.h > 0 && <span class="sh-handle" data-do="fill" style={{ left: `${whole.x + whole.w - 4}px`, top: `${whole.y + whole.h - 4}px` }} />}
      {!on.quiet && on.handle === 'grips' && whole.w > 0 && whole.h > 0 && <><span class="sh-grip" data-do="grip-start" style={{ left: `${Math.max(whole.x, 8)}px`, top: `${Math.max(whole.y, 8)}px` }} /><span class="sh-grip" data-do="grip-end" style={{ left: `${whole.x + whole.w - 1}px`, top: `${whole.y + whole.h - 1}px` }} /></>}
    </div>
  );
}
