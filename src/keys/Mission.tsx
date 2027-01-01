/** One mission: a small sheet, something to do on it, and no mouse. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { many } from '~/core/fmt';
import { back, go, router } from '~/core/router';
import { Book, ref } from '~/sheet/engine';
import { command } from '~/sheet/ui/commands';
import { onMac } from '~/sheet/ui/keys';
import { Sheet, type SheetControl } from '~/sheet/ui/Sheet';
import { SheetState } from '~/sheet/ui/state';
import { Button, Empty, IconButton } from '~/ui/controls';
import { useEvent, useSource, useStopwatch, useTitle, useTouch } from '~/ui/hooks';
import { PenNote } from '~/ui/Pen';
import { Rich } from '~/ui/Rich';
import { Caps, Tap } from './Caps';
import { chapters, mission, missions, reached, slipOf, type Mission as Job } from './missions';
import { bestOf, finishMission, following, nextMission } from './state';
import { counter, linesOf, par, shortest, withKeys } from './ways';

export function MissionPage() {
  const { arg } = useSource(router), m = mission(arg), [turn, again] = useState(0);
  if (!m) return <div class="page read"><Empty page title="There is no such mission." action={<Button onClick={() => go('keys')}>The keyboard</Button>} /></div>;
  return <One key={`${m.id} ${turn}`} m={m} again={() => again(turn + 1)} />;
}

interface Over { presses: number; first: boolean }
const SHOWN = 7;

function One({ m, again }: { m: Job; again(): void }) {
  useTitle(m.title);
  const mac = useMemo(onMac, []), touch = useTouch(), control = useRef<SheetControl | null>(null), at = missions.indexOf(m), chapter = chapters.find((c) => c.id === m.chapter)!, whole = m.chapter === 'whole';
  const { book, s } = useMemo(() => { const b = new Book(m.book()), state = new SheetState(b); state.select(ref(m.from, b.sheets()[0])); return { book: b, s: state }; }, []);
  // On a phone there is nothing to press, so there it is for reading. The first key of a keyboard that is plugged in wakes it up.
  const [keyed, plug] = useState(false), reading = touch && !keyed;
  const presses = useRef(0), [last, show] = useState<{ n: number; tap: string }[]>([]), [over, end] = useState<Over | null>(null), [way, reveal] = useState(false), [help, open] = useState(!whole), [mouse, tell] = useState(false), [slip, say] = useState<string | null>(null), next = useRef<HTMLDivElement>(null);
  const watch = useStopwatch(!over && !reading), least = par(m, mac), lines = useMemo(() => linesOf(m, mac), [m, mac]);
  const focus = useCallback(() => control.current?.focus(), []);

  const pressed = useEvent((taps: string[]) => { if (over || !taps.length) return; if (reading) { plug(true); return; } presses.current += taps.length; tell(false); show((xs) => [...xs, ...taps.map((tap, i) => ({ n: presses.current - taps.length + i, tap }))].slice(-SHOWN)); });
  const look = useEvent(() => {
    if (over) return;
    say(slipOf(m, s));
    if (s.typing || s.ask || s.ribbon || !reached(m, s) || !presses.current) return;
    const first = bestOf(m.id) === undefined;
    finishMission(m, { presses: presses.current, par: least, ms: watch.ms(), shown: way });
    end({ presses: presses.current, first });
  });
  // The keys are counted on the way down, before the grid deals with them, and in its windows too.
  useEffect(() => {
    const c = counter(), down = (e: KeyboardEvent) => pressed(c.down(e)), up = (e: KeyboardEvent) => pressed(c.up(e));
    addEventListener('keydown', down, true); addEventListener('keyup', up, true);
    return () => { removeEventListener('keydown', down, true); removeEventListener('keyup', up, true); };
  }, []);
  useEffect(() => s.on(look), [s]);
  useEffect(() => { if (!reading) focus(); }, [reading]);
  // The key that finished it is still on its way up, so the button waits a moment before it takes the focus.
  useEffect(() => { if (!over) return; const t = setTimeout(() => next.current?.querySelector('button')?.focus({ preventScroll: true }), 450); return () => clearTimeout(t); }, [over]);

  const after = following(m.id) ?? nextMission(m.id), onward = () => (after ? go('mission', after.id, { replace: true }) : go('keys'));
  const shield = (e: Event) => { e.preventDefault(); if (reading) return; if (!over) tell(true); focus(); };
  const text = (t: string) => withKeys(t, mac);
  return (
    <div class="model key-mission" onMouseDown={(e) => { if (!(e.target as HTMLElement).closest('button, a, summary, dialog, input')) e.preventDefault(); }}>
      <header class="model-top">
        <IconButton icon="close" label="Back to the keyboard" onClick={() => back('keys')} />
        <h1>{m.title}</h1>
        <p class="session-count">{at + 1} of {missions.length}</p>
      </header>
      <div class="model-body">
        <div class="model-sheet key-sheet">
          <Sheet book={book} state={s} label={m.title} control={control} still={!!over || reading} describedBy={over ? undefined : 'key-say'} />
          <div class="key-shield" aria-hidden="true" onMouseDown={shield} onTouchStart={shield} />
          {mouse && !over && <p class="key-mouse" role="status">The mouse is off in here. The arrow keys move you.</p>}
        </div>
        <aside class="model-side" aria-label="What to do">
          <section class="stack key-goal">
            <p class="dim small">{chapter.name}</p>
            <div class="key-say" id="key-say"><Rich text={text(m.say)} /></div>
          </section>
          {over ? (
            <section class="stack key-over">
              <div role="status"><h2>{over.presses <= least ? 'That is the shortest way there is.' : 'Done.'}</h2><p>{over.presses <= least ? `${many(over.presses, 'key')}, and none of them wasted.` : `You took ${many(over.presses, 'key')}. It can be done in ${least}:`}</p></div>
              {over.presses > least && <Way lines={lines} mac={mac} />}
              <Rich text={text(m.after)} />
              <div class="row" ref={next}><Button kind="main" after="right" onClick={onward}>{after ? 'Next' : 'Back to the keyboard'}</Button><Button onClick={again}>Once more</Button></div>
              {after && <p class="dim small">The next one is “{after.title}”.</p>}
            </section>
          ) : reading ? (
            <section class="stack">
              <h2>How it is done</h2>
              <Way lines={lines} mac={mac} />
              <Rich text={text(m.after)} />
              <p class="soft small">A phone has no such keys. Do this one on a laptop, and it counts as done.</p>
              <div class="row"><Button kind="main" after="right" onClick={onward}>{after ? 'Next' : 'Back to the keyboard'}</Button></div>
            </section>
          ) : (
            <section class="stack">
              {help ? <dl class="key-list">{m.keys.map((id) => <div key={id}><dt><Caps keys={shortest(id, mac)} mac={mac} /></dt><dd>{command(id).name}</dd></div>)}</dl>
                : <div class="row"><Button size="s" icon="hint" onClick={() => { open(true); focus(); }}>Which keys?</Button></div>}
              {m.tip && help && <div class="soft"><Rich text={text(m.tip)} /></div>}
              <div role="status" class="key-slip">{slip && <PenNote text={text(slip)} />}</div>
              {way && <Way lines={lines} mac={mac} />}
              <div class="key-last" aria-hidden="true">{last.length ? last.map((x) => <Tap key={x.n} tap={x.tap} mac={mac} />) : <span class="dim small">The keys you press show up here.</span>}</div>
              <div class="row">
                {!way && <Button size="s" kind="quiet" onClick={() => { reveal(true); focus(); }}>Show me the way</Button>}
                <Button size="s" kind="quiet" onClick={again}>Start over</Button>
                <Button size="s" kind="quiet" onClick={onward}>Skip it</Button>
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

/** The shortest way, one line for each key. */
function Way({ lines, mac }: { lines: ReturnType<typeof linesOf>; mac: boolean }) {
  return (
    <ol class="key-way">
      {lines.map((l, i) => (
        <li key={i}>
          {l.keys ? <Caps keys={l.keys} mac={mac} /> : <span class="key-typed"><code>{l.text}</code>{l.enter && <Caps keys="Enter" mac={mac} />}</span>}
          <span>{l.says}{l.times > 1 && <strong>, {l.times === 2 ? 'twice' : `${l.times} times`}</strong>}</span>
        </li>
      ))}
    </ol>
  );
}
