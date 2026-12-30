/** The puzzle of the day: two to four minutes, one try, nothing lost by skipping it. Earlier ones stay open. */
import { useEffect, useRef } from 'preact/hooks';
import { clock, cap } from '~/core/fmt';
import { go, router } from '~/core/router';
import { longDay, near, today } from '~/core/time';
import { Button } from '~/ui/controls';
import { useSource, useStopwatch, useTitle } from '~/ui/hooks';
import { FillView } from './FillView';
import { FootView } from './FootView';
import { another, close, earlier, idFor, isDaily, kept, kindOn, KINDS, MORE, open, type Kept, type PuzzleKind } from './state';
import { WhoView } from './WhoView';

export interface ViewProps { kept: Kept; change(patch: Partial<Kept>): void; finish(score: number, k: Kept): void }
const VIEWS: Record<PuzzleKind, (p: ViewProps) => preact.JSX.Element> = { who: WhoView, foot: FootView, fill: FillView };

export function Puzzle() {
  const { arg } = useSource(router), all = useSource(kept), id = idFor(arg);
  // The extra one is made when somebody asks for it. Coming back to its address without one gives a fresh one.
  useEffect(() => { if (id === MORE && !kept.one(MORE)) another('who'); }, [id]);
  const k = id === MORE ? all.get(MORE) : open(id);
  return k ? <One key={`${id}${k.seed}`} id={id} k={k} /> : null;
}

function One({ id, k }: { id: string; k: Kept }) {
  const kind = KINDS[k.kind], View = VIEWS[k.kind], over = !!k.doneAt, watch = useStopwatch(!over), before = useRef(k.ms), end = useRef<HTMLParagraphElement>(null), was = useRef(over), day = today(), daily = isDaily(id);
  useTitle(kind.title);
  const now = (): number => before.current + watch.ms();
  const change = (patch: Partial<Kept>) => { if (!over) kept.put(id, { ...k, ...patch, ms: now() }); };
  const finish = (score: number, from: Kept) => close(id, { ...from, ms: now() }, score);
  // When it has just been solved, the reader lands on the result.
  useEffect(() => { if (over && !was.current) end.current?.focus({ preventScroll: true }); was.current = over; }, [over]);
  const days = earlier(day, 6), next = kindOn(day) === k.kind ? k.kind : kindOn(day);
  return (
    <div class="page puzzle">
      <header class="stack puzzle-head">
        <p class="soft">{daily ? (id === day ? `${longDay(day)}, about ${kind.minutes} minutes` : cap(near(id, day))) : 'One more'}</p>
        <h1>{kind.title}</h1>
        {!over && <p class="puzzle-about">{kind.about}</p>}
        {over && <p class="puzzle-done" ref={end} tabIndex={-1} role="status">Done in {clock(Math.max(1, k.ms / 1000))}{k.score != null ? `, for ${Math.round(k.score * 100)} of 100 points` : ''}.</p>}
      </header>
      <View kept={k} change={change} finish={finish} />
      {over && (
        <div class="row puzzle-next">
          {id !== day && !kept.one(day)?.doneAt && <Button kind="main" onClick={() => go('puzzle')}>Today’s puzzle</Button>}
          <Button onClick={() => { another(k.kind); go('puzzle', MORE); scrollTo(0, 0); }}>Another one like this</Button>
          <Button kind="quiet" onClick={() => go('today')}>Back to Today</Button>
        </div>
      )}
      <section class="section stack">
        <h2>Earlier ones</h2>
        {days.length ? (
          <ul class="puzzle-days">
            {days.map((d) => { const x = kept.one(d); return <li key={d}><button type="button" onClick={() => go('puzzle', d)} aria-current={d === id ? 'true' : undefined}><span>{cap(near(d, day))}</span><strong>{KINDS[kindOn(d)].title}</strong><span class="dim">{x?.doneAt ? `${Math.round((x.score ?? 0) * 100)} points` : x ? 'Started' : 'Open'}</span></button></li>; })}
          </ul>
        ) : <p class="soft">This is the first one. From tomorrow, the days you missed are kept here.</p>}
        {id !== day && over && <p class="dim small">Today it is “{KINDS[next].title}”.</p>}
      </section>
    </div>
  );
}
