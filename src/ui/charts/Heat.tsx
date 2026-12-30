import { fmt, type Unit } from '~/core/fmt';
import { clamp } from '~/core/num';
import type { Drawn } from './Chart';

/** A two-way table where darker means more. The one that matters has a box around it. */
export function Heat({ spec }: Drawn<'heat'>) {
  const u: Unit = spec.unit ?? 'num', all = spec.values.flat().filter(Number.isFinite), lo = Math.min(...all), hi = Math.max(...all), at = (v: number) => (hi > lo ? clamp((v - lo) / (hi - lo), 0, 1) : 0.5);
  return (
    <div class="table-scroll" tabIndex={0} role="group" aria-label={spec.title ?? 'Two-way table'}>
      <table class="heat">
        {spec.colLabel && <caption>{spec.colLabel}</caption>}
        <thead><tr><td class="heat-corner">{spec.rowLabel}</td>{spec.cols.map((c, i) => <th key={i} scope="col" class={spec.at?.[1] === i ? 'on' : undefined}>{fmt(c, spec.colUnit ?? 'num')}</th>)}</tr></thead>
        <tbody>
          {spec.values.map((row, r) => (
            <tr key={r}>
              <th scope="row" class={spec.at?.[0] === r ? 'on' : undefined}>{fmt(spec.rows[r], spec.rowUnit ?? 'num')}</th>
              {row.map((v, c) => <td key={c} class={spec.at?.[0] === r && spec.at?.[1] === c ? 'heat-at' : undefined} style={Number.isFinite(v) ? { background: `color-mix(in oklab, var(--heat-hi) ${Math.round(6 + at(v) * 62)}%, var(--heat-lo))` } : undefined}>{Number.isFinite(v) ? fmt(v, u) : 'n/a'}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
