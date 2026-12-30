/** Something to play with: dials on one side and what they do on the other, with something to make happen. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Play, Readout } from '~/core/lesson';
import { fmt, minus } from '~/core/fmt';
import { same } from '~/core/num';
import { Chart } from '~/ui/charts/Chart';
import { Table } from '~/ui/Blocks';
import { LinkButton, Slider } from '~/ui/controls';
import { useStill } from '~/ui/hooks';
import { PenTick } from '~/ui/Pen';
import { Rich, words } from '~/ui/Rich';
import { GoOn } from './GoOn';

/** Long enough that dragging a dial straight past the answer does not count as finding it. */
const SETTLE = 350;
const GLIDE = 220;
/** The height of the bar across the top of a lesson, in pixels. */
const TOP_BAR = 52;

export function PlayView({ play, onNext }: { play: Play; /** Given while this is the step being worked on. */ onNext?: () => void }) {
  const start = useMemo(() => Object.fromEntries(play.dials.map((d) => [d.id, d.value])), [play]);
  const [v, turn] = useState(start), [met, meet] = useState(false), [hint, open] = useState(false);
  const now = useMemo(() => play.work(v), [play, v]), first = useMemo(() => play.work(start), [play]);
  const moved = play.dials.some((d) => !same(v[d.id], d.value)), goal = play.goal, still = useStill(), panel = useRef<HTMLDivElement>(null), reads = useRef<HTMLDListElement>(null), line = useRef<HTMLDivElement>(null);
  /** On a phone the dials lie over the bottom of the page. Whatever results are under them come up when a dial is touched, and the line below them too if there is room. */
  const clear = () => {
    const a = panel.current!.getBoundingClientRect(), b = reads.current!.getBoundingClientRect(), low = (line.current ?? reads.current!).getBoundingClientRect().bottom, under = Math.min(low - a.top, b.top - TOP_BAR);
    if (a.right > b.left && under > 1) scrollBy({ top: under, behavior: still ? 'auto' : 'smooth' });
  };
  // The words of a goal that is met, and a hint, make the panel taller, so look again then.
  useEffect(() => { if (moved || hint) clear(); }, [v, met, hint]);
  // Once the goal is met it stays met, so they can go on playing without losing it.
  useEffect(() => { if (met || !goal?.done(v)) return; const t = setTimeout(() => meet(true), SETTLE); return () => clearTimeout(t); }, [v, met]);
  return (
    <div class="play">
      {play.title && <h2>{play.title}</h2>}
      {play.text && <Rich text={play.text} />}
      <div class="play-body">
        <div class="play-dials" ref={panel} onPointerDown={clear} onFocusCapture={clear}>
          {goal && (
            <div class={`goal${met ? ' goal-met' : ''}`} role="status">
              {met ? <><PenTick ok seed={goal.text} size={24} /><div class="goal-words"><Rich text={goal.after ?? 'That is it.'} /></div></> : <div class="goal-words"><Rich text={goal.text} />{hint && <div class="goal-hint"><Rich text={goal.hint!} /></div>}</div>}
            </div>
          )}
          {play.dials.map((d) => <Slider key={d.id} label={d.label} unit={d.unit} value={v[d.id]} min={d.min} max={d.max} step={d.step} decimals={d.decimals} mark={same(v[d.id], d.value) ? undefined : d.value} onChange={(x) => turn({ ...v, [d.id]: x })} />)}
          <div class="play-tools">
            {goal?.hint && !met && !hint && <LinkButton onClick={() => open(true)}>Hint</LinkButton>}
            <LinkButton disabled={!moved} onClick={() => turn(start)}>Put the {play.dials.length > 1 ? 'dials' : 'dial'} back</LinkButton>
          </div>
        </div>
        <div class="play-out">
          <dl class="reads" ref={reads}>{now.out.map((r, i) => <Read key={r.label} r={r} was={first.out[i]?.value ?? r.value} />)}</dl>
          {now.say && <div class="play-say" ref={line}><Rich text={now.say} /></div>}
          {now.chart && <Chart spec={now.chart} />}
          {now.table && <Table b={now.table} />}
          <Heard out={now.out} say={now.say} />
        </div>
      </div>
      {onNext && <GoOn quiet={!!goal && !met} onClick={onNext} />}
    </div>
  );
}

/** One result. It says what it was before anyone touched the dials, so what moved and what did not can be read at a glance. */
function Read({ r, was }: { r: Readout; was: number }) {
  const [lit, light] = useState(false), show = (x: number) => minus(fmt(x, r.unit, { decimals: r.decimals })), changed = show(was) !== show(r.value);
  useEffect(() => { if (!changed && !lit) return; light(true); const t = setTimeout(() => light(false), 260); return () => clearTimeout(t); }, [r.value]);
  return (
    <div class={`play-read${r.strong ? ' play-read-strong' : ''}${r.linked ? ' play-read-linked' : ''}${lit ? ' play-read-lit' : ''}`}>
      <dt>{r.label}</dt>
      <dd class="play-read-was">{changed ? `was ${show(was)}` : ''}</dd>
      <dd class="play-read-now"><span><Gliding value={r.value} show={show} /></span></dd>
    </div>
  );
}

/** A number that runs to its new value, so the eye can follow it. */
function Gliding({ value, show }: { value: number; show(x: number): string }) {
  const still = useStill(), [at, set] = useState(value);
  useEffect(() => {
    if (still || at === value) { set(value); return; }
    const from = at, t0 = performance.now();
    let frame = 0;
    const run = (t: number) => { const p = Math.min(1, Math.max(0, (t - t0) / GLIDE)); set(p < 1 ? from + (value - from) * (1 - (1 - p) ** 3) : value); if (p < 1) frame = requestAnimationFrame(run); };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [value, still]);
  return <>{show(at)}</>;
}

/** For someone listening: the results, once the dials have been still for a moment. */
function Heard({ out, say }: { out: Readout[]; say?: string }) {
  const [said, set] = useState(''), line = `${out.map((r) => `${r.label} ${fmt(r.value, r.unit, { decimals: r.decimals, parens: false })}`).join(', ')}. ${say ? words(say) : ''}`, [first] = useState(line);
  useEffect(() => { if (line === first && !said) return; const t = setTimeout(() => set(line), 700); return () => clearTimeout(t); }, [line]);
  return <p class="vh" role="status">{said}</p>;
}
