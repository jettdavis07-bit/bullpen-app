/** A plain record: what has been finished, the time it took by week, and the glass, large enough to turn. */
import { useMemo, useState } from 'preact/hooks';
import { toys, type Done } from '~/core/app';
import { many, minutes, say } from '~/core/fmt';
import type { Mind } from '~/core/mastery';
import { near, shortDay } from '~/core/time';
import { Glass, SHELF } from '~/lucite/Glass';
import { canDraw } from '~/lucite/render';
import { Chart } from '~/ui/charts/Chart';
import { usePhone, useStill } from '~/ui/hooks';
import { useDark } from '~/ui/Shell';
import { Part } from './parts';
import { did, weeks } from './record';
import { dayAt } from './stand';

const LAST = 8;
export function Did({ m, things }: { m: Mind; things: (Done & { id: string })[] }) {
  const finished = useMemo(() => did(things), [things]), all = useMemo(() => weeks(m.attempts), [m]), shown = all.slice(0, LAST).reverse();
  if (!m.attempts.length && !finished.length) return null;
  return (
    <Part title="What you have done" say={m.attempts.length > 0 && <p>{many(m.attempts.length, 'question')} answered, in {minutes(m.minutes)}{m.attempts.length > 1 ? ' altogether' : ''}.</p>}>
      {finished.length > 0 && <ul class="did">{finished.map((d) => <li key={d.kind}><strong>{d.n} {d.n === 1 ? d.one : d.more}</strong><span class="soft">{d.n === 1 ? 'Finished' : 'The last one'} {near(dayAt(d.last))}.{d.best != null ? ` ${d.n === 1 ? 'It scored' : 'The best scored'} ${say(d.best, 'pct', 0)}.` : ''}</span></li>)}</ul>}
      {all.length > 1 && <Chart spec={{ kind: 'bar', title: 'Minutes of practice, by week', labels: shown.map((w) => shortDay(w.from)), values: shown.map((w) => Math.max(1, Math.round(w.minutes))), unit: 'int' }} caption={all.length > shown.length ? `The last ${LAST} weeks with practice in them. Each is named by its Monday.` : 'Each week is named by its Monday.'} />}
    </Part>
  );
}

/** One piece of glass at a time, large, with the rest beside it. */
export function Shelf() {
  const all = toys.all().sort((a, b) => b.at - a.at), [id, pick] = useState(''), phone = usePhone(), still = useStill(), [drawn] = useState(canDraw), on = all.find((t) => t.id === id) ?? all[0], wall = useDark() ? SHELF.dark : SHELF.light;
  if (!on) return null;
  return (
    <section class="shelf-big" aria-label="Your shelf">
      <div class="shelf-glass" style={{ background: wall }}><Glass key={on.id} toy={on} field={wall} width={phone ? 320 : 460} height={(phone ? 300 : 400) * (on.shape === 'plate' ? 0.68 : 1)} /></div>
      <div class="shelf-words">
        <h2>Your shelf</h2>
        <p>One for each real thing finished.{drawn && !still ? ' Turn it with a finger or the pointer.' : ''}</p>
        <ul>{all.map((t) => <li key={t.id}><button type="button" aria-pressed={t === on} onClick={() => pick(t.id)}><strong>{t.title}</strong><span>{t.line}</span><small>{shortDay(dayAt(t.at))}</small></button></li>)}</ul>
      </div>
    </section>
  );
}
