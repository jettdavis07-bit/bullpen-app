/** Bars, stacked bars and waterfalls. All of them start at zero. */
import { useState } from 'preact/hooks';
import { delta, fmt, minus, type Unit } from '~/core/fmt';
import { sum } from '~/core/num';
import type { Drawn } from './Chart';
import { axis, color, tickText, wide } from './scale';
import { Tip } from './Tip';

/** Splits a label over two lines when the bar under it is narrow. */
function Label({ x, y, text, room }: { x: number; y: number; text: string; room: number }) {
  if (wide(text, 12) <= room || !text.includes(' ')) return <text x={x} y={y} text-anchor="middle" class="ax-t">{text}</text>;
  const w = text.split(' '), lines: string[] = [];
  for (const p of w) { const last = lines[lines.length - 1]; if (last && wide(`${last} ${p}`, 12) <= room) lines[lines.length - 1] = `${last} ${p}`; else lines.push(p); }
  return <text x={x} y={y} text-anchor="middle" class="ax-t">{lines.slice(0, 3).map((l, i) => <tspan key={i} x={x} dy={i ? 14 : 0}>{l}</tspan>)}</text>;
}
const linesFor = (labels: readonly string[], room: number): number => Math.min(3, Math.max(...labels.map((l) => (wide(l, 12) <= room ? 1 : Math.min(l.split(' ').length, Math.ceil(wide(l, 12) / room) + 0)))));
const bar = (x: number, w: number, y0: number, y1: number): string => {
  // Rounded at the data end, square on the axis.
  const h = Math.abs(y1 - y0), r = Math.min(3, h, w / 2), s = y1 < y0 ? 1 : -1;
  return `M${x} ${y0}V${y1 + s * r}Q${x} ${y1} ${x + r} ${y1}H${x + w - r}Q${x + w} ${y1} ${x + w} ${y1 + s * r}V${y0}Z`;
};

export function Bars({ spec, w }: Drawn<'bar'>) {
  const u: Unit = spec.unit ?? 'num', n = spec.labels.length, [at, point] = useState<number | null>(null);
  const long = Math.max(...spec.labels.map((l) => wide(l, 13)));
  if (n > 8 || long > (w / n) * 1.9) { // too many or too long for columns: lay them on their side
    const row = 32, left = Math.min(w * 0.42, long + 12), values = spec.values.map((v) => fmt(v, u)), right = Math.max(...values.map((v) => wide(v))) + 10, a = axis(spec.values, left, w - right, { zero: true });
    return (
      <svg width={w} height={n * row + 6} role="img" aria-label={`${spec.title ?? 'Bar chart'}. ${spec.labels.map((l, i) => `${l}: ${values[i]}`).join(', ')}`}>
        {spec.values.map((v, i) => (
          <g key={i}>
            <text x={left - 10} y={i * row + row / 2 + 5} text-anchor="end" class="ax-n">{spec.labels[i]}</text>
            <rect x={Math.min(a.at(0), a.at(v))} y={i * row + 6} width={Math.max(1, Math.abs(a.at(v) - a.at(0)))} height={row - 12} rx={2} fill={spec.highlight == null || spec.highlight === i ? 'var(--c1)' : 'var(--rule-2)'} />
            <text x={Math.max(a.at(0), a.at(v)) + 6} y={i * row + row / 2 + 5} class="ax-v">{values[i]}</text>
          </g>
        ))}
      </svg>
    );
  }
  const slot = w / n, bw = Math.min(72, slot - 8 - slot * 0.18), lines = linesFor(spec.labels, slot - 6), foot = 10 + lines * 14 + 6, h = 200 + foot, a = axis(spec.values, h - foot, 26, { zero: true });
  return (
    <svg width={w} height={h} role="img" aria-label={`${spec.title ?? 'Bar chart'}. ${spec.labels.map((l, i) => `${l}: ${fmt(spec.values[i], u)}`).join(', ')}`} onPointerLeave={() => point(null)}>
      <line x1={0} x2={w} y1={a.at(0)} y2={a.at(0)} class="ax-0" />
      {spec.values.map((v, i) => (
        <g key={i} onPointerEnter={() => point(i)}>
          <rect x={i * slot} y={0} width={slot} height={h} fill="transparent" />
          <path d={bar(i * slot + (slot - bw) / 2, bw, a.at(0), a.at(v))} fill={spec.highlight == null || spec.highlight === i ? 'var(--c1)' : 'var(--rule-2)'} opacity={at == null || at === i ? 1 : 0.75} />
          <text x={i * slot + slot / 2} y={v >= 0 ? a.at(v) - 7 : a.at(v) + 16} text-anchor="middle" class="ax-v">{fmt(v, u, { trim: true })}</text>
          <Label x={i * slot + slot / 2} y={h - foot + 20} text={spec.labels[i]} room={slot - 6} />
        </g>
      ))}
    </svg>
  );
}

export function Stack({ spec, w }: Drawn<'stack'>) {
  const u: Unit = spec.unit ?? 'num', n = spec.labels.length, [at, point] = useState<number | null>(null), totals = spec.labels.map((_, i) => sum(spec.series.map((s) => Math.max(0, s.values[i])))), lows = spec.labels.map((_, i) => sum(spec.series.map((s) => Math.min(0, s.values[i]))));
  const rough = axis([...totals, ...lows], 0, 1, { zero: true }), left = Math.max(...rough.ticks.map((t) => wide(tickText(t, rough.ticks, u)))) + 10, slot = (w - left) / n, bw = Math.min(72, slot * 0.7), lines = linesFor(spec.labels, slot - 6), foot = 10 + lines * 14 + 6, h = 210 + foot, a = axis([...totals, ...lows], h - foot, 14, { zero: true });
  return (
    <>
      <svg width={w} height={h} role="img" aria-label={`${spec.title ?? 'Stacked bars'}. ${spec.labels.map((l, i) => `${l}: ${spec.series.map((s) => `${s.name} ${fmt(s.values[i], u)}`).join(', ')}`).join('. ')}`} onPointerLeave={() => point(null)}>
        {a.ticks.map((t) => <g key={t}><line x1={left} x2={w} y1={a.at(t)} y2={a.at(t)} class={t === 0 ? 'ax-0' : 'ax'} /><text x={left - 6} y={a.at(t) + 4} text-anchor="end" class="ax-t">{tickText(t, a.ticks, u)}</text></g>)}
        {spec.labels.map((l, i) => {
          let up = 0, down = 0;
          return (
            <g key={i} onPointerEnter={() => point(i)} onPointerDown={() => point(i)}>
              <rect x={left + i * slot} y={0} width={slot} height={h} fill="transparent" />
              {spec.series.map((s, k) => {
                const v = s.values[i], from = v >= 0 ? up : down, to = from + v;
                if (v >= 0) up = to; else down = to;
                const y0 = a.at(from), y1 = a.at(to), top = Math.min(y0, y1), hh = Math.abs(y1 - y0);
                return hh < 0.5 ? null : <rect key={s.name} x={left + i * slot + (slot - bw) / 2} y={top + 1} width={bw} height={Math.max(1, hh - 2)} fill={color(k)} opacity={at == null || at === i ? 1 : 0.7} />;
              })}
              <Label x={left + i * slot + slot / 2} y={h - foot + 20} text={l} room={slot - 6} />
            </g>
          );
        })}
      </svg>
      {at != null && <Tip x={left + (at + 0.5) * slot} y={4} w={w} title={spec.labels[at]} rows={[...spec.series.map((s, k) => ({ label: s.name, value: fmt(s.values[at], u), color: color(k) })).reverse(), { label: 'Total', value: fmt(totals[at] + lows[at], u) }]} />}
    </>
  );
}

/** From one total to another, one change at a time. */
export function Waterfall({ spec, w }: Drawn<'waterfall'>) {
  const u: Unit = spec.unit ?? 'usdm', n = spec.steps.length;
  let run = 0;
  const bars = spec.steps.map((s) => { const from = s.total ? 0 : run, to = s.total ? s.value : run + s.value; run = to; return { ...s, from, to }; });
  const slot = w / n, bw = Math.min(76, slot - 6), lines = linesFor(spec.steps.map((s) => s.label), slot - 4), foot = 10 + lines * 14 + 6, h = 210 + foot, a = axis(bars.flatMap((b) => [b.from, b.to]), h - foot, 26, { zero: true });
  return (
    <svg width={w} height={h} role="img" aria-label={`${spec.title ?? 'Waterfall'}. ${spec.steps.map((s) => `${s.label}: ${s.total ? fmt(s.value, u) : delta(s.value, u)}`).join(', ')}`}>
      <line x1={0} x2={w} y1={a.at(0)} y2={a.at(0)} class="ax-0" />
      {bars.map((b, i) => {
        const x = i * slot + (slot - bw) / 2, y0 = a.at(b.from), y1 = a.at(b.to), top = Math.min(y0, y1);
        return (
          <g key={i}>
            {i < n - 1 && <line x1={x + bw} x2={x + slot} y1={y1} y2={y1} class="ax-0" />}
            {b.total ? <path d={bar(x, bw, a.at(0), y1)} fill="var(--ink-2)" /> : <rect x={x} y={top} width={bw} height={Math.max(2, Math.abs(y1 - y0))} rx={1.5} fill={b.value >= 0 ? 'var(--c1)' : 'var(--c2)'} />}
            <text x={x + bw / 2} y={top - 7} text-anchor="middle" class="ax-v">{b.total ? fmt(b.value, u, { trim: true }) : minus(delta(b.value, u))}</text>
            <Label x={x + bw / 2} y={h - foot + 20} text={b.label} room={slot - 4} />
          </g>
        );
      })}
    </svg>
  );
}
