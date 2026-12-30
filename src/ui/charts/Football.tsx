import { fmt, type Unit } from '~/core/fmt';
import type { Drawn } from './Chart';
import { axis, tickText, wide } from './scale';

/** The football field: a low and a high for each way of valuing something, and a line for where it stands now. */
export function Football({ spec, w }: Drawn<'football'>) {
  const u: Unit = spec.unit ?? 'usdm', narrow = w < 520, row = narrow ? 56 : 42, vals = spec.rows.flatMap((r) => [r.low, r.high]).concat(spec.line?.value ?? []), f = (v: number) => fmt(v, u, { trim: u !== 'ps' }), edge = Math.max(...spec.rows.flatMap((r) => [wide(f(r.low)), wide(f(r.high))])) + 10;
  const left = narrow ? edge : Math.min(w * 0.34, Math.max(...spec.rows.map((r) => wide(r.label))) + 12) + edge, a = axis(vals, left, w - edge - 4, { pad: 0.02 }), top = spec.line ? 26 : 8, h = top + spec.rows.length * row + 26;
  return (
    <svg width={w} height={h} role="img" aria-label={`${spec.title ?? 'Football field'}. ${spec.rows.map((r) => `${r.label}: ${f(r.low)} to ${f(r.high)}`).join('. ')}${spec.line ? `. ${spec.line.label}: ${f(spec.line.value)}` : ''}`}>
      {a.ticks.map((t) => <g key={t}><line x1={a.at(t)} x2={a.at(t)} y1={top} y2={h - 22} class="ax" /><text x={a.at(t)} y={h - 6} text-anchor="middle" class="ax-t">{tickText(t, a.ticks, u)}</text></g>)}
      {spec.rows.map((r, i) => {
        const y = top + i * row + (narrow ? 24 : 9), x0 = a.at(r.low), x1 = a.at(r.high);
        return (
          <g key={r.label}>
            <text x={narrow ? 0 : left - edge - 12} y={narrow ? y - 7 : y + 17} text-anchor={narrow ? 'start' : 'end'} class="ax-n">{r.label}</text>
            <rect x={x0} y={y} width={Math.max(3, x1 - x0)} height={24} rx={3} fill="var(--c1)" />
            {r.mark != null && <line x1={a.at(r.mark)} x2={a.at(r.mark)} y1={y + 3} y2={y + 21} stroke="#fff" stroke-width={2} />}
          </g>
        );
      })}
      {spec.line && <g><line x1={a.at(spec.line.value)} x2={a.at(spec.line.value)} y1={top - 4} y2={h - 22} stroke="var(--ink)" stroke-width={1.5} stroke-dasharray="4 3" /><text x={Math.min(w - 4, Math.max(4, a.at(spec.line.value)))} y={14} text-anchor={a.at(spec.line.value) > w * 0.7 ? 'end' : a.at(spec.line.value) < w * 0.3 ? 'start' : 'middle'} class="ax-v">{spec.line.label}: {f(spec.line.value)}</text></g>}
      {/* After the line, so that it stops at a price instead of running through it. */}
      {spec.rows.map((r, i) => {
        const y = top + i * row + (narrow ? 24 : 9) + 17;
        return <g key={r.label}><text x={a.at(r.low) - 6} y={y} text-anchor="end" class="ax-v ax-over">{f(r.low)}</text><text x={a.at(r.high) + 6} y={y} class="ax-v ax-over">{f(r.high)}</text></g>;
      })}
    </svg>
  );
}
