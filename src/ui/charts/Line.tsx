import { useState } from 'preact/hooks';
import { fmt } from '~/core/fmt';
import type { Drawn } from './Chart';
import { axis, color, spread, tickText, wide } from './scale';
import { Tip } from './Tip';

/** One or more lines over time, or over anything with an order. */
export function Line({ spec, w }: Drawn<'line'>) {
  const [at, point] = useState<number | null>(null), u = spec.unit ?? 'num', all = spec.series.flatMap((s) => s.values), many = spec.series.length;
  const h = Math.round(Math.min(300, Math.max(190, w * 0.46))), top = 14, foot = 30, rough = axis(all, h - foot, top, { pad: 0.04 });
  const left = Math.max(...rough.ticks.map((t) => wide(tickText(t, rough.ticks, u)))) + 10, named = many > 1 && many <= 4 && w > 420, right = named ? Math.min(130, Math.max(...spec.series.map((s) => wide(s.name))) + 14) : 14;
  const n = spec.x.length, numeric = spec.x.every((x) => typeof x === 'number') && n > 1, xs = spec.x as number[], x0 = left + 6, x1 = w - right;
  const px = (i: number) => (n < 2 ? (x0 + x1) / 2 : numeric ? x0 + ((xs[i] - xs[0]) / (xs[n - 1] - xs[0] || 1)) * (x1 - x0) : x0 + (i / (n - 1)) * (x1 - x0));
  const room = Math.max(1, Math.ceil((Math.max(...spec.x.map((x) => wide(String(x), 12))) + 14) / Math.max(1, (x1 - x0) / Math.max(1, n - 1)))), ends = spread(spec.series.map((s) => rough.at(s.values[n - 1])), 17, top + 4, h - foot);
  const move = (e: PointerEvent) => { const box = (e.currentTarget as Element).getBoundingClientRect(), x = e.clientX - box.left; let best = 0; for (let i = 1; i < n; i++) if (Math.abs(px(i) - x) < Math.abs(px(best) - x)) best = i; point(best); };
  return (
    <>
      <svg width={w} height={h + (spec.xLabel ? 18 : 0)} role="img" aria-label={`${spec.title ?? 'Line chart'}. ${spec.series.map((s) => `${s.name}: from ${fmt(s.values[0], u)} to ${fmt(s.values[n - 1], u)}`).join('. ')}`} onPointerMove={move} onPointerDown={move} onPointerLeave={() => point(null)}>
        {rough.ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={x1 + 6} y1={rough.at(t)} y2={rough.at(t)} class={t === 0 ? 'ax-0' : 'ax'} />
            <text x={left - 6} y={rough.at(t) + 4} text-anchor="end" class="ax-t">{tickText(t, rough.ticks, u)}</text>
          </g>
        ))}
        {spec.x.map((x, i) => (i % room === 0 && (i === 0 || i + room <= n || i === n - 1) ? <text key={i} x={px(i)} y={h - 10} text-anchor={i === 0 && n > 1 ? 'start' : i === n - 1 && !named ? 'end' : 'middle'} class="ax-t">{String(x)}</text> : null))}
        {spec.xLabel && <text x={(x0 + x1) / 2} y={h + 10} text-anchor="middle" class="ax-t">{spec.xLabel}</text>}
        {at != null && <line x1={px(at)} x2={px(at)} y1={top} y2={h - foot} class="ax-0" />}
        {spec.series.map((s, k) => (
          <g key={s.name}>
            <path d={s.values.map((v, i) => `${i ? 'L' : 'M'}${px(i).toFixed(1)} ${rough.at(v).toFixed(1)}`).join('')} class="ln" stroke={color(k)} />
            {n <= 12 && s.values.map((v, i) => <circle key={i} cx={px(i)} cy={rough.at(v)} r={at === i ? 5 : i === n - 1 ? 4 : 0} fill={color(k)} class="dot" />)}
            {n > 12 && at != null && <circle cx={px(at)} cy={rough.at(s.values[at])} r={5} fill={color(k)} class="dot" />}
            {named && <text x={x1 + 10} y={ends[k] + 4} class="ax-n">{s.name}</text>}
          </g>
        ))}
      </svg>
      {at != null && <Tip x={px(at)} y={top} w={w} title={`${spec.xLabel && numeric ? spec.xLabel + ' ' : ''}${spec.x[at]}`} rows={spec.series.map((s, k) => ({ label: many > 1 ? s.name : '', value: fmt(s.values[at], u), color: many > 1 ? color(k) : undefined }))} />}
    </>
  );
}
