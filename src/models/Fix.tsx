/** Somebody else's model. A mistake counts as found when its cell works again, however the repair was made. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { many } from '~/core/fmt';
import { labelOf, type Ref } from '~/sheet/engine';
import { Button, LinkButton } from '~/ui/controls';
import { useTouch } from '~/ui/hooks';
import { Rich } from '~/ui/Rich';
import { CellList, Frame, Note, type Desk } from './Desk';
import { Ending } from './Ending';
import { fixScore, repaired, showCell, strays, type Drawn } from './work';

export function Fix({ desk }: { desk: Desk }) {
  const { work: { run, key, book }, kept: k, control, turn } = desk, planted = run.planted ?? [], over = !!k.doneAt, [ended, setEnded] = useState(false), touch = useTouch();
  useEffect(() => { if (k.begun && !over && !touch) requestAnimationFrame(() => control.current?.focus()); }, []);
  const good = useMemo(() => repaired(book, key, planted), [book, turn]), odd = useMemo(() => (turn || k.begun ? strays(book, key, planted) : []), [book, turn, k.begun]);
  const found = good.filter(Boolean).length, left = planted.length - found, open = planted.findIndex((_, i) => !good[i]), hinted = k.hints[open] ?? 0;
  const marks: Drawn[] = planted.flatMap((p, i) => (good[i] ? [{ at: p.at, look: 'right' as const, say: p.say }] : []));
  const at = (r: Ref): string => labelOf(book, r);
  useEffect(() => {
    if (over || !planted.length || left) return;
    setEnded(true);
    desk.finish(fixScore(planted.length, Object.keys(k.hints).map(Number), k.shown.map(Number)));
  }, [left, over]);

  const putBack = (r: Ref) => { showCell(book, key, r); control.current?.select(r); };
  const show = () => {
    if (open < 0) return;
    desk.set({ shown: [...new Set([...k.shown, String(open)])] });
    showCell(book, key, planted[open].at);
    control.current?.select(planted[open].at);
  };
  const stories = found > 0 && (
    <section class="stack">
      <h3>{over ? 'What was wrong' : 'Found so far'}</h3>
      <CellList desk={desk} items={planted.flatMap((p, i) => (good[i] ? [{ at: p.at, say: p.say, look: k.shown.includes(String(i)) ? ('half' as const) : ('right' as const) }] : []))} />
    </section>
  );
  const changed = odd.length > 0 && (
    <section class="stack model-odd">
      <h3>These were fine before</h3>
      <ul class="model-back">{odd.slice(0, 6).map((r) => <li key={`${r.sheet}${r.row},${r.col}`}><span>{at(r)}</span><LinkButton onClick={() => putBack(r)}>Put it back</LinkButton></li>)}</ul>
    </section>
  );
  const side = !k.begun ? (
    <Note desk={desk}><div class="row model-foot"><Button kind="main" size="l" onClick={() => { desk.set({ begun: true }); requestAnimationFrame(() => control.current?.focus()); }}>Look for them</Button></div></Note>
  ) : over ? (
    <Ending desk={desk} just={ended} score={k.shown.length === planted.length ? 'This time every one of them was shown to you' : [planted.length - k.shown.length, `of ${planted.length} found by you`]} title={`All ${planted.length} are put right.`}>{stories}{changed}</Ending>
  ) : (
    <section class="stack model-step">
      <h2>{found ? `${many(left, 'mistake')} to go` : `There are ${planted.length} mistakes in here`}</h2>
      <p>Correct the cell itself. As soon as it works again, its story appears here.</p>
      {hinted > 0 && <div class="model-hint"><Rich text={planted[open].hint} /></div>}
      <div class="row">
        {!hinted && <Button icon="hint" onClick={() => desk.set({ hints: { ...k.hints, [open]: 1 } })}>Where should I look?</Button>}
        {hinted > 0 && <Button onClick={show}>Show me this one</Button>}
      </div>
      {changed}
      {stories}
    </section>
  );
  return (
    <Frame desk={desk} view={{
      marks, side,
      status: <span class="session-count">{found} of {planted.length} found</span>,
      line: over ? 'Every mistake is put right.' : hinted ? planted[open].hint : `${many(left, 'mistake')} to find. Correct the cell itself.`,
    }} />
  );
}
