/** Two ways to draw a guess with its range: readiness over time, and one chance on a scale from never to always. */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { plain } from '~/core/fmt';
import { shortDay } from '~/core/time';
import { wide } from '~/ui/charts/scale';
import { Tip } from '~/ui/charts/Tip';
import { useSize } from '~/ui/hooks';
import type { Point } from './over';
import { passMark } from './pass';
import { dayAt, type Likely } from './stand';

const HIGH = 232, TOP = 14, FOOT = 28, LEFT = 24, RIGHT = 14, GAP = 14;

/** The line is the best guess, and the band is where eight interviews in ten would land. The scale is always the whole interview, so a small change looks small. */
export function Over({ points }: { points: readonly Point[] }) {
  const [ref, { w }] = useSize<HTMLDivElement>(), [at, look] = useState<number | null>(null), [table, show] = useState(false);
  const n = points.length, first = points[0], last = points[n - 1], of = last.of, pass = passMark(of), name = (i: number) => (i === n - 1 ? 'Today' : shortDay(dayAt(points[i].at)));
  const x = (i: number) => LEFT + ((points[i].at - first.at) / (last.at - first.at || 1)) * (w - LEFT - RIGHT), y = (v: number) => HIGH - FOOT - (v / of) * (HIGH - FOOT - TOP), to = (i: number, v: number) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
  const nearest = (e: PointerEvent) => { const px = e.clientX - (e.currentTarget as Element).getBoundingClientRect().left; let best = 0; for (let i = 1; i < n; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i; look(best); };
  // The words for the dashed line go to whichever end the best guess is further away from.
  const room = (side: (i: number) => boolean) => Math.min(...points.flatMap((p, i) => (side(i) ? [Math.abs(y(p.expect) - y(pass) + 11)] : []))), left = room((i) => x(i) < LEFT + 110) >= room((i) => x(i) > w - RIGHT - 110);
  const band = `M${points.map((p, i) => to(i, p.high)).join('L')}L${points.map((_, i) => to(n - 1 - i, points[n - 1 - i].low)).join('L')}Z`, line = `M${points.map((p, i) => to(i, p.expect)).join('L')}`;
  return (
    <figure class="over">
      <div ref={ref} class="over-box">
        {table ? <Numbers points={points} name={name} /> : w > 0 && (
          <>
            <svg width={w} height={HIGH} role="img" aria-label={`Good answers out of ${of}, over time: about ${plain(first.expect, 0)} on ${shortDay(dayAt(first.at))}, about ${plain(last.expect, 0)} today. Today’s range is ${last.low} to ${last.high}.`} onPointerMove={nearest} onPointerDown={nearest} onPointerLeave={() => look(null)}>
              {[0, of / 3, pass, of].map((v) => <g key={v}><line x1={LEFT} x2={w - RIGHT} y1={y(v)} y2={y(v)} class={v === pass ? 'over-pass' : 'over-rule'} /><text x={LEFT - 8} y={y(v) + 4} text-anchor="end">{v}</text></g>)}
              <path d={band} class="over-band" />
              {at != null && <line x1={x(at)} x2={x(at)} y1={TOP} y2={HIGH - FOOT} class="over-rule" />}
              <path d={line} class="over-line" />
              <text x={left ? LEFT + 6 : w - RIGHT - 6} y={y(pass) - 7} text-anchor={left ? 'start' : 'end'}>{pass} is a pass here</text>
              {(at == null ? [n - 1] : [at]).map((i) => <circle key={i} cx={x(i)} cy={y(points[i].expect)} r={5} class="over-dot" />)}
              {dayMarks(n, name, x).map((m) => <text key={m.i} x={m.x} y={HIGH - 8} text-anchor={m.anchor}>{name(m.i)}</text>)}
            </svg>
            {at != null && <Tip x={x(at)} y={0} w={w} title={name(at)} rows={[{ value: `About ${plain(points[at].expect, 1, true)}`, label: `of ${of}` }, { value: `${points[at].low} to ${points[at].high}`, label: 'most likely' }]} />}
          </>
        )}
      </div>
      <figcaption><span>{CAPTION}</span> <button type="button" class="link" onClick={() => show(!table)}>{table ? 'Show the chart' : 'Show the numbers'}</button></figcaption>
    </figure>
  );
}
const CAPTION = 'The line is the best guess. The band is where 8 interviews in 10 would land.';
/** Keeps the room free while the days are being worked out, so that nothing on the page moves when the chart arrives. */
export const OverSoon = () => <figure class="over over-soon" aria-hidden="true"><div class="over-box" /><figcaption><span>{CAPTION}</span> <button type="button" class="link" tabIndex={-1}>Show the numbers</button></figcaption></figure>;
/** Days along the bottom: the first and the last, then whatever fits between them. */
function dayMarks(n: number, name: (i: number) => string, x: (i: number) => number): { i: number; x: number; anchor: 'start' | 'middle' | 'end' }[] {
  const put: { i: number; x: number; anchor: 'start' | 'middle' | 'end'; from: number; to: number }[] = [];
  for (const i of [n - 1, ...Array.from({ length: n - 1 }, (_, k) => k)]) {
    const size = wide(name(i), 12), anchor = i === n - 1 ? 'end' : i === 0 ? 'start' : 'middle', from = x(i) - (anchor === 'end' ? size : anchor === 'middle' ? size / 2 : 0), to = from + size;
    if (put.every((p) => to + GAP < p.from || from > p.to + GAP)) put.push({ i, x: x(i), anchor, from, to });
  }
  return put;
}
const Numbers = ({ points, name }: { points: readonly Point[]; name: (i: number) => string }) => (
  <div class="over-table" tabIndex={0} role="group" aria-label="The numbers in this chart">
    <table>
      <thead><tr><th scope="col">Day</th><th scope="col">Best guess</th><th scope="col">Range</th></tr></thead>
      <tbody>{points.map((p, i) => <tr key={p.at}><th scope="row">{name(i)}</th><td>{plain(p.expect)}</td><td>{p.low} to {p.high}</td></tr>).reverse()}</tbody>
    </table>
  </div>
);

/** One chance between never and always. The words are always beside it, so it is only decoration to a screen reader. */
export const LikelyBar = ({ is }: { is: Likely | null }) => <span class="likely" aria-hidden="true" style={is ? ({ '--low': is.low, '--high': is.high, '--p': is.p } as JSX.CSSProperties) : undefined}>{is && <><i /><b /></>}</span>;
/** So many out of ten, as cells. */
export const Tens = ({ share }: { share: number }) => <span class="tens" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} class={i < Math.round(share * 10) ? 'on' : undefined} />)}</span>;
