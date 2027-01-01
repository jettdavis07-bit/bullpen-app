/** One scene: people talk, there is something to do, and afterwards it says what changed. The same view stays while a decision becomes a thing of the past, so nothing jumps. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { minus, plain } from '~/core/fmt';
import { hash } from '~/core/rng';
import { Button, LinkButton } from '~/ui/controls';
import { useStill } from '~/ui/hooks';
import { Rich } from '~/ui/Rich';
import { Solution, TaskView, type Result } from '~/ui/task/TaskView';
import { Choose, Decided, GO, Settle } from './Decide';
import { InHand } from './Paper';
import { sameTask, type Before, type Shown } from './state';
import { Talk } from './Talk';
import { STAGES, type Effect, type Move, type Scene } from './types';
import { changed, dayLine, moved, short, stageAt } from './words';

export interface SceneProps {
  slug: string;
  now: Shown;
  /** The day of the scene before, and whether this one opens a new stage. */
  since?: number;
  opens: boolean;
  client: string;
  /** What they did here the last time through. */
  before?: Before;
  /** No desk beside it, so the papers are handed over in the conversation. */
  narrow: boolean;
  busy: boolean;
  /** What the way on is called. */
  onward: string;
  onMove(m: Move): void;
  onTask(r: Result): void;
  onGo(): void;
}

/** Scenes whose lines have been heard on this visit. Coming back to one shows all of it at once. */
const heardAlready = new Set<string>();

export function SceneView(p: SceneProps) {
  const { scene, past } = p.now, key = `${p.slug}/${scene.id}`, still = useStill(), [heard, hear] = useState(!!past || !scene.lines.length || heardAlready.has(key)), [first] = useState(heard), head = useRef<HTMLHeadingElement>(null), ask = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!heard) head.current?.focus({ preventScroll: true }); scrollTo(0, 0); }, []);
  // When everybody has spoken, the question comes up. Only as far as it has to, so the last lines stay on the page.
  useEffect(() => {
    if (!heard) return;
    heardAlready.add(key);
    // Where everything is on the page at once, whoever listens to it starts at the top, and not in the first box of the question.
    if (first || still) { head.current?.focus({ preventScroll: true }); return; }
    const next = past ? null : ask.current?.querySelector<HTMLElement>('.deal-hand, .deal-prompt, .task-prompt, #deal-go');
    next?.scrollIntoView({ block: 'nearest' });
    // "Show the rest" is gone once it has been pressed, and the keyboard goes on from what comes next.
    if (document.activeElement === document.body) next?.focus({ preventScroll: true });
  }, [heard]);
  const stage = STAGES[stageAt(scene.stage)];
  return (
    <section class="deal-scene">
      <header class="deal-scene-head">
        <p class="deal-when">{dayLine(scene.day, p.since)}</p>
        <h1 ref={head} tabIndex={-1}>{scene.title}</h1>
        {p.opens && <p class="deal-stage-about"><strong>{stage.name}.</strong> {stage.about}</p>}
      </header>
      <Talk lines={scene.lines} live={!heard} onDone={() => hear(true)} />
      {heard && (
        <div class="deal-turn" ref={ask}>
          {p.narrow && !past && <InHand papers={scene.papers} day={scene.day} />}
          <Asked {...p} />
        </div>
      )}
      {past && <After key={p.now.n} {...p} />}
    </section>
  );
}

function Asked(p: SceneProps) {
  const { scene, past } = p.now, a = scene.ask;
  if (a.kind === 'task') return <Work {...p} scene={scene} ask={a} />;
  if (past) return <Decided ask={a} move={past.move} />;
  if (a.kind === 'choose') return <Choose ask={a} before={p.before?.move} busy={p.busy} onMove={(picks) => p.onMove({ scene: scene.id, picks })} />;
  if (a.kind === 'set') return <Settle ask={a} before={p.before?.move} busy={p.busy} onMove={(values) => p.onMove({ scene: scene.id, values })} />;
  return <div class="deal-foot deal-foot-read"><Button id={GO} kind="main" size="l" after="right" busy={p.busy} onClick={() => p.onMove({ scene: scene.id })}>{a.button}</Button></div>;
}

/** Work an analyst does, marked on the spot. The first try counts. */
function Work({ slug, now: { scene, past }, ask, before, onMove, onTask }: SceneProps & { scene: Scene; ask: Extract<Scene['ask'], { kind: 'task' }> }) {
  // Somebody who comes back after answering has the marks no longer, only how it went.
  const [gone] = useState(!!past), again = !past && !!before && sameTask(before.task, ask.task) && typeof before.move.score === 'number', [redo, set] = useState(false);
  if (gone) return <div class="deal-decided"><p class="deal-prompt"><Rich text={ask.task.prompt} line /></p><p>{(past?.move.score ?? 0) >= 0.995 ? 'You had all of it right the first time.' : `Your first try got ${plain((past?.move.score ?? 0) * 100, 0)} of 100 points. The deal goes on with the right numbers.`}</p><Solution of={ask.task.solution} open={false} /></div>;
  if (again && !redo) return <div class="deal-decided"><p class="deal-prompt"><Rich text={ask.task.prompt} line /></p><p>You worked this out the last time through, and nothing before it has changed the numbers.</p><div class="row"><Button id={GO} kind="main" onClick={() => onMove({ scene: scene.id, score: before!.move.score, ...(before!.move.shown ? { shown: true as const } : {}) })}>Use it again</Button><LinkButton onClick={() => set(true)}>Work it out again</LinkButton></div></div>;
  return <div class="deal-task"><TaskView key={scene.id} id={`deal-${slug}-${scene.id.replace(/[^a-z0-9]+/gi, '-')}-${hash(ask.task.prompt)}`} task={ask.task} onResult={onTask} /></div>;
}

/** What people say to it, what changed and why, and the way on. */
function After({ now: { scene, past }, client, onward, busy, onGo }: SceneProps) {
  const { after, effects } = past!, [told, tell] = useState(!after.length), box = useRef<HTMLDivElement>(null), who = short(client), asked = scene.ask.kind === 'task', kept = effects.filter((e) => e.say || moved(e));
  // A marked question brings its own marks into view first. After a choice, what comes of it is the thing to look at.
  useEffect(() => { if (!asked) box.current?.scrollIntoView({ block: 'nearest' }); }, []);
  useEffect(() => { if (told && document.activeElement?.tagName !== 'INPUT') { const b = document.getElementById(GO); b?.focus({ preventScroll: true }); if (b) requestAnimationFrame(() => { const r = b.getBoundingClientRect(); if (r.bottom > innerHeight || r.top < 0) b.scrollIntoView({ block: 'center' }); else if (!asked) b.scrollIntoView({ block: 'nearest' }); }); } }, [told]);
  return (
    <div class="deal-after" ref={box}>
      <Talk lines={after} live onDone={() => tell(true)} label="What they say to it" />
      {told && (
        <>
          {kept.length > 0 && <Changes of={kept} who={who} />}
          <div class="deal-foot deal-foot-read"><Button id={GO} kind="main" size="l" after="right" busy={busy} onClick={onGo}>{onward}</Button></div>
        </>
      )}
    </div>
  );
}

/** The ledger of a decision. In plain ink, whichever way it went: whether it was a good one comes out later. */
export function Changes({ of, who }: { of: readonly Effect[]; who: string }) {
  return (
    <section class="deal-changes" aria-label="What changed">
      <h2>What changed</h2>
      <dl>{of.map((e, i) => { const c = changed(e, who); return <div key={i}><dt>{c.label}</dt><dd class="deal-by">{moved(e) ? minus(c.value) : ''}</dd><dd><Rich text={e.say} line /></dd></div>; })}</dl>
    </section>
  );
}
