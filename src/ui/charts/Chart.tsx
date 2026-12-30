/** Draws the charts that questions, lessons and labs describe as data. Every chart can also be read as a table. */
import type { ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';
import type { ChartSpec } from '~/core/exercise';
import { fmt, type Unit } from '~/core/fmt';
import { useSize } from '../hooks';
import { Bars, Stack, Waterfall } from './Bars';
import { Football } from './Football';
import { Heat } from './Heat';
import { Line } from './Line';
import { color } from './scale';

export interface Drawn<K extends ChartSpec['kind']> { spec: Extract<ChartSpec, { kind: K }>; w: number }

export function Chart({ spec, caption }: { spec: ChartSpec; caption?: ComponentChildren }) {
  const [ref, { w }] = useSize<HTMLDivElement>(), [table, show] = useState(false), id = useId();
  const named = spec.kind === 'line' || spec.kind === 'stack' ? spec.series.map((s) => s.name) : [];
  return (
    <figure class="chart" aria-labelledby={spec.title ? id : undefined}>
      {spec.title && <figcaption id={id} class="chart-title">{spec.title}</figcaption>}
      {named.length > 1 && !table && <ul class="legend">{named.map((n, i) => <li key={n}><i style={{ background: color(i) }} />{n}</li>)}</ul>}
      <div ref={ref} class="chart-box">
        {table ? <AsTable spec={spec} /> : w > 0 && <Draw spec={spec} w={w} />}
      </div>
      <div class="chart-foot">
        {caption && <div class="soft small">{caption}</div>}
        {spec.kind !== 'heat' && <button type="button" class="link small" onClick={() => show(!table)}>{table ? 'Show the chart' : 'Show the numbers'}</button>}
      </div>
    </figure>
  );
}

function Draw({ spec, w }: { spec: ChartSpec; w: number }) {
  switch (spec.kind) {
    case 'line': return <Line spec={spec} w={w} />;
    case 'bar': return <Bars spec={spec} w={w} />;
    case 'stack': return <Stack spec={spec} w={w} />;
    case 'waterfall': return <Waterfall spec={spec} w={w} />;
    case 'football': return <Football spec={spec} w={w} />;
    case 'heat': return <Heat spec={spec} w={w} />;
  }
}

function AsTable({ spec }: { spec: ChartSpec }) {
  const u: Unit = spec.unit ?? 'num', f = (v: number) => fmt(v, u);
  const [head, rows]: [string[], (string | number)[][]] =
    spec.kind === 'line' ? [[spec.xLabel ?? '', ...spec.series.map((s) => s.name)], spec.x.map((x, i) => [x, ...spec.series.map((s) => f(s.values[i]))])]
    : spec.kind === 'stack' ? [['', ...spec.series.map((s) => s.name), 'Total'], spec.labels.map((l, i) => [l, ...spec.series.map((s) => f(s.values[i])), f(spec.series.reduce((a, s) => a + s.values[i], 0))])]
    : spec.kind === 'bar' ? [['', 'Value'], spec.labels.map((l, i) => [l, f(spec.values[i])])]
    : spec.kind === 'waterfall' ? [['', 'Change'], spec.steps.map((s) => [s.label, f(s.value)])]
    : spec.kind === 'football' ? [['', 'Low', 'High'], spec.rows.map((r) => [r.label, f(r.low), f(r.high)])]
    : [[], []];
  return (
    <div class="table-scroll" tabIndex={0} role="group" aria-label="The numbers in this chart">
      <table class="table">
        <thead><tr>{head.map((h, i) => <th key={i} scope="col" class={i ? 'r' : undefined}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j ? <td key={j} class="r">{c}</td> : <th key={j} scope="row">{c}</th>))}</tr>)}</tbody>
      </table>
    </div>
  );
}
