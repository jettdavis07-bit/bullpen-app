/** A guided model: one step at a time, checked when they ask for it. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { many } from '~/core/fmt';
import type { Mark, Ref } from '~/sheet/engine';
import { Button, LinkButton } from '~/ui/controls';
import { useTouch } from '~/ui/hooks';
import { Rich } from '~/ui/Rich';
import { CellList, Frame, isIn, Note, type Desk } from './Desk';
import { Ending } from './Ending';
import { checkStep, drawn, labScore, nextCell, place, showCell, type Drawn } from './work';

interface Checked { step: number; marks: Mark[]; empty: Ref[]; done: boolean }

export function Lab({ desk }: { desk: Desk }) {
  const { work: { run, key, book }, kept: k, control } = desk, steps = run.steps ?? [], over = !!k.doneAt, all = steps.flatMap((s) => s.cells), n = Math.min(k.step, steps.length - 1), step = steps[n], last = n === steps.length - 1, touch = useTouch();
  const [checked, setChecked] = useState<Checked | null>(null), [pen, draw] = useState<readonly Drawn[]>([]), [ended, setEnded] = useState(false), [told, tell] = useState(''), look = checked?.step === n ? checked : null;
  // A mark is about what was in the cell. Once that changes, the mark goes.
  useEffect(() => book.on((c) => {
    draw((xs) => xs.filter((m) => !isIn(m.at, c.cells)));
    setChecked((x) => { if (!x || x.done) return x; const marks = x.marks.filter((m) => !isIn(m.at, c.cells)); return marks.some((m) => m.verdict !== 'right') ? { ...x, marks, empty: x.empty.filter((r) => !isIn(r, c.cells)) } : null; });
  }), [book]);
  // The grid goes to where the work is, once somebody has started, and takes focus on a laptop.
  useEffect(() => { if (k.begun && !over) { const at = nextCell(book, key, step) ?? step.cells[0]; control.current?.select(at); if (!touch) requestAnimationFrame(() => control.current?.focus()); } }, [n, k.begun]);
  const wanted = useMemo(() => (k.begun && !over ? step.cells : []), [n, k.begun, over]), used = k.hints[n] ?? 0, stuck = used > 0 || !!look?.marks.some((m) => m.verdict === 'wrong');

  const check = () => {
    if (over || !k.begun || !control.current?.settle()) return;
    tell('');
    const r = checkStep(book, key, run, step), off = r.marks.filter((m) => m.verdict === 'wrong' || m.verdict === 'typed');
    if (off.length) desk.set({ missed: [...new Set([...k.missed, ...off.map((m) => place(m.at))])] });
    draw(r.marks.map(drawn));
    setChecked({ step: n, ...r });
    const go = off[0]?.at ?? r.empty[0];
    if (go) control.current.select(go);
    if (r.done && last) { setEnded(true); desk.finish(labScore(all, k.missed, k.shown)); }
  };
  const next = () => { draw([]); tell(''); setChecked(null); desk.set({ step: n + 1 }); control.current?.focus(); };
  const show = () => {
    const at = nextCell(book, key, step);
    if (!at) { check(); return; }
    showCell(book, key, at);
    desk.set({ shown: [...new Set([...k.shown, place(at)])] });
    control.current?.select(at);
    const across = step.cells.some((c) => c.sheet === at.sheet && c.row === at.row && c.col > at.col && book.value(c) === null);
    tell(across ? (touch ? 'It is filled in, and written out in words below. The rest of the row is the same formula: drag the round handle to the end of the row, then open the menu with the three dots and choose Copy right from the first column.' : 'It is filled in, and written out in words below. The rest of the row is the same formula: select from here to the end and press Ctrl+R.') : 'It is filled in, and written out in words below.');
  };

  const buttons = look?.done ? <Button kind="main" hot="F9" after="right" onClick={next}>Next step</Button> : <Button kind="main" hot="F9" onClick={check}>Check this step</Button>;
  const alone = all.filter((c) => !k.shown.includes(place(c))).length;
  const side = !k.begun ? (
    <Note desk={desk}><div class="row model-foot"><Button kind="main" size="l" onClick={() => { desk.set({ begun: true }); requestAnimationFrame(() => control.current?.focus()); }}>Start with the first step</Button></div></Note>
  ) : over ? (
    <Ending desk={desk} just={ended} score={alone ? [alone, `of ${all.length} cells done by you`] : `This time all ${all.length} cells were filled in for you`} first={steps.at(-1)?.after} />
  ) : (
    <section class="stack model-step" key={n}>
      <h2>Step {n + 1} of {steps.length}</h2>
      <div id="model-step-say"><Rich text={step.say} /></div>
      {step.hints.slice(0, used).map((h, i) => <div key={i} class="model-hint"><Rich text={h} /></div>)}
      {look && !look.done && <Verdict desk={desk} look={look} total={step.cells.length} />}
      {look?.done && <div class="model-after" role="status"><p><strong>{look.marks.length === 1 ? 'That is right.' : `All ${look.marks.length} are right.`}</strong></p>{step.after && <Rich text={step.after} />}</div>}
      <div class="row">{buttons}{!look?.done && used < step.hints.length && <Button kind="quiet" icon="hint" onClick={() => desk.set({ hints: { ...k.hints, [n]: used + 1 } })}>{used ? 'Another hint' : 'A hint'}</Button>}</div>
      {!look?.done && told && <p class="small soft" role="status">{told}</p>}
      {!look?.done && stuck && <p class="small"><LinkButton onClick={show}>{told ? 'Fill in the next one too' : 'Fill in the next cell for me'}</LinkButton></p>}
    </section>
  );
  return (
    <Frame desk={desk} view={{
      wanted, marks: pen, side, onCheck: () => (look?.done ? next() : check()),
      describedBy: k.begun && !over ? 'model-step-say' : undefined,
      status: <Steps count={steps.length} at={over ? steps.length : n} />,
      line: over ? 'All the steps are done.' : look?.done && step.after ? step.after : look && !look.done ? countUp(look, step.cells.length) : step.say, act: over ? undefined : buttons,
    }} />
  );
}

const countUp = (look: Checked, total: number): string => {
  const off = look.marks.filter((m) => m.verdict !== 'right' && m.verdict !== 'carried').length;
  return off ? `${off === 1 ? 'One cell is' : `${off} cells are`} not right yet.` : look.empty.length === total ? 'Nothing is filled in yet.' : `So far so good, with ${many(look.empty.length, 'cell')} still empty.`;
};

function Verdict({ desk, look, total }: { desk: Desk; look: Checked; total: number }) {
  const off = look.marks.filter((m) => m.verdict !== 'right');
  return (
    <div class="model-verdict" role="status">
      <p><strong>{countUp(look, total)}</strong></p>
      {off.length > 0 && <CellList desk={desk} items={rows(off).map((m) => ({ at: m.at, say: m.say, look: m.verdict === 'wrong' ? 'wrong' : 'half' }))} />}
    </div>
  );
}
/** What a mark says without its cells, years and amounts. Two cells with the same bare words have the same fault. */
const bare = (say: string): string => say.replace(/`[^`]*`/g, '`').replace(/\(?-?[$\d][\d.,]*[AE%x]?\)?|[-–]/g, '#');
/** One mark for each line: when a whole row has the same fault, saying it once is enough. */
export function rows(marks: readonly Mark[]): (Mark & { more: number })[] {
  const out: (Mark & { more: number })[] = [];
  for (const m of marks) {
    const same = out.find((x) => x.at.sheet === m.at.sheet && x.at.row === m.at.row && x.verdict === m.verdict && bare(x.say) === bare(m.say));
    if (same) same.more++; else out.push({ ...m, more: 0 });
  }
  return out;
}

export function Steps({ count, at }: { count: number; at: number }) {
  return (
    <div class="model-steps">
      <ol class="session-steps" aria-hidden="true">{Array.from({ length: count }, (_, i) => <li key={i} class={i < at ? 'done' : i === at ? 'now' : undefined} />)}</ol>
      <span class="session-count">{at >= count ? 'Done' : `${at + 1} of ${count}`}</span>
    </div>
  );
}
