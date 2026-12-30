/** The small box that follows the pointer over a chart. */
export interface TipRow { label: string; value: string; color?: string }
export function Tip({ x, y, w, title, rows }: { x: number; y: number; w: number; title?: string; rows: TipRow[] }) {
  const right = x > w / 2;
  return (
    <div class="tip" style={{ insetBlockStart: `${Math.max(0, y)}px`, ...(right ? { insetInlineEnd: `${w - x + 12}px` } : { insetInlineStart: `${x + 12}px` }) }}>
      {title && <strong>{title}</strong>}
      {rows.map((r) => <span key={r.label}>{r.color && <i style={{ background: r.color }} />}<b>{r.value}</b> {r.label}</span>)}
    </div>
  );
}
