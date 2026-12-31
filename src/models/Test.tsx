/** A model against the clock. The clock starts with the first change, nothing is checked before it is handed in, and then everything is. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { clock, many, minutes } from '~/core/fmt';
import { a1, Book, type Mark, type Ref } from '~/sheet/engine';
import { Button, IconButton, LinkButton } from '~/ui/controls';
import { askFirst } from '~/ui/dialogs';
import { useTouch } from '~/ui/hooks';
import { Rich } from '~/ui/Rich';
import { CellList, Frame, Note, type Desk } from './Desk';
import { Ending } from './Ending';
import { rows } from './Lab';
import { drawn, handIn, holds, unfilled, type Result } from './work';

/** For a sentence. The clock and the lists have the short form. */
const inWords = (min: number): string => (min === 60 ? 'an hour' : `${min} minutes`);

export function Test({ desk }: { desk: Desk }) {
  const { work: { run, key, book, task }, kept: k, control } = desk, over = !!k.doneAt, limit = task.minutes * 60, touch = useTouch();
  useEffect(() => { if (k.begun && !over && !touch) requestAnimationFrame(() => control.current?.focus()); }, []);
  const start = useMemo(() => (run.free ? new Book(run.start) : undefined), [run.free, run.start]);
  const [ended, setEnded] = useState(false), [free, work] = useState(false), [finished, look] = useState(false), [round, again] = useState(0);
  // After it was handed in, the marks are about the sheet as it is now. They are worked out again when asked for and not with every key.
  const result = useMemo<Result | null>(() => (over ? handIn(book, key, run.checks, { free: run.free, start }) : null), [over, round, book]);
  const spent = Math.floor(desk.time() / 1000), left = limit - spent, empty = useMemo(() => unfilled(book, run.checks).length, [book, desk.turn]);

  const hand = async () => {
    if (!control.current?.settle()) return;
    const blank = unfilled(book, run.checks).length;
    if (blank && !(await askFirst({ title: 'Hand it in now?', text: blank === run.checks.length ? 'None of the cells that count are filled in yet.' : `${many(blank, 'cell that counts is', 'cells that count are')} still empty.`, yes: 'Hand it in', no: 'Keep working' }))) return;
    setEnded(true);
    desk.finish(handIn(book, key, run.checks, { free: run.free, start }).score);
  };
  const time = left >= 0 ? `${clock(left)} left` : `${clock(-left)} over`;
  const status = over ? <span class="session-count">Handed in</span> : (
    <span class="model-clock">
      {!k.begun ? <span class="session-count">{minutes(task.minutes)}</span> : k.quiet ? <LinkButton onClick={() => desk.set({ quiet: false })}>Show the clock</LinkButton> : <button type="button" class={`model-time${left < 0 ? ' late' : ''}`} title="Hide the clock" onClick={() => desk.set({ quiet: true })}><span role="timer">{time}</span></button>}
      {k.begun && <IconButton icon={k.paused ? 'play' : 'pause'} label={k.paused ? 'Carry on' : 'Stop the clock'} onClick={() => desk.set({ paused: !k.paused })} />}
    </span>
  );
  const button = <Button kind="main" onClick={() => void hand()}>Hand it in</Button>;
  const side = !k.begun ? (
    <Note desk={desk}><p class="soft">You have {inWords(task.minutes)}. The clock starts with your first change, and you can stop it.</p><div class="row model-foot"><Button kind="main" size="l" onClick={() => { desk.set({ begun: true }); requestAnimationFrame(() => control.current?.focus()); }}>Start the clock</Button></div></Note>
  ) : over && result ? (
    <Ending desk={desk} just={ended} score={[Math.round((k.score ?? 0) * 100), 'of 100 points']} title={(k.score ?? 0) >= 0.995 ? 'Every cell is right.' : (k.score ?? 0) >= 0.8 ? 'You would pass with this.' : 'Here is how it went.'}>
      <Marks desk={desk} result={result} finished={finished} />
      <div class="row">
        <Button size="s" pressed={finished} onClick={() => look(!finished)}>{finished ? 'Back to yours' : 'See the finished model'}</Button>
        {!finished && (free ? <Button size="s" onClick={() => { if (control.current?.settle()) again(round + 1); }}>Mark it again</Button> : <Button size="s" onClick={() => work(true)}>Keep working on it</Button>)}
      </div>
      {free && <p class="small soft">Your score stays as it was.</p>}
    </Ending>
  ) : (
    <section class="stack model-step">
      <h2>{left >= 0 ? 'Your turn' : 'The time is up'}</h2>
      {left < 0 && <p>In a real test you would stop here. Hand it in as it is, or finish it without the clock. Both are worth doing.</p>}
      <Rich text={task.note} />
      <p class="soft">{empty ? `${many(empty, 'cell that counts is', 'cells that count are')} still empty.` : 'Everything that counts is filled in.'}</p>
      <div class="row model-foot">{button}</div>
    </section>
  );
  return (
    <Frame desk={desk} view={{
      side, status, silent: !over, still: (over && !free) || !!k.paused, other: over && finished ? key : undefined,
      wanted: over ? undefined : run.checks.map((c) => c.at), marks: over && result && !finished ? result.marks.map(drawn) : undefined,
      cover: k.paused && !over ? <div class="model-cover"><p>The clock is stopped.</p><Button kind="main" onClick={() => desk.set({ paused: false })}>Carry on</Button></div> : undefined,
      line: over ? 'Handed in. See how it went.' : left < 0 ? 'The time is up. Hand it in, or finish without the clock.' : `${many(empty, 'cell')} to fill in.`, act: over ? undefined : button,
    }} />
  );
}

/** "In 2028E and 3 more years", for a mark that stands for a whole row. */
const also = (m: Mark & { more: number }): string | undefined => (m.more ? `The same goes for ${many(m.more, 'more cell')} in this row.` : undefined);
const where = (r: Ref): string => a1(r, { sheet: true });

function Marks({ desk, result, finished }: { desk: Desk; result: Result; finished: boolean }) {
  const off = rows(result.marks.filter((m) => !holds(m))), late = result.marks.filter((m) => m.verdict === 'carried').length, right = result.marks.filter((m) => m.verdict === 'right').length, [all, show] = useState(false), some = all ? off : off.slice(0, 6), flaws = result.moved?.flaws ?? [];
  return (
    <>
      <section class="stack">
        <h3>{off.length ? 'What to look at' : 'The marks'}</h3>
        <p>{right} of {result.marks.length} cells are right{finished ? ', and this is the finished model' : ''}.{late > 0 && <> Another {late === 1 ? 'one has the right formula and a number that is off' : `${late} have the right formula and a number that is off`} because of another cell. {late === 1 ? 'It keeps its point.' : 'They keep their points.'}</>}</p>
        {some.length > 0 && <CellList desk={desk} items={some.map((m) => ({ at: m.at, say: m.say, look: m.verdict === 'wrong' || m.verdict === 'blank' ? 'wrong' : 'half', more: also(m) }))} />}
        {!all && off.length > some.length && <p class="small"><LinkButton onClick={() => show(true)}>Show the other {off.length - some.length}</LinkButton></p>}
      </section>
      {result.circled.length > 0 && (
        <section class="stack">
          <h3>What Dana would circle</h3>
          <CellList desk={desk} items={result.circled.slice(0, 6).map((f) => ({ at: f.at, say: f.say }))} />
        </section>
      )}
      {result.moved && (
        <section class="stack">
          <h3>When the inputs change</h3>
          <Rich text={result.moved.works ? 'I moved every input a little and worked both models out again. Everything you had right stayed right, so the model is alive.' : result.moved.say} />
          {flaws.length > 0 && <CellList desk={desk} items={flaws.slice(0, 5).map((f) => ({ at: f.at, say: f.say, more: where(f.at) }))} />}
        </section>
      )}
    </>
  );
}
