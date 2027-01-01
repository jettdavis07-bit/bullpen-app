/** What every kind of model shares: the sheet on the table, what to do beside it (below it on a phone), the clock, and saving as they go. */
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CAST } from '~/core/cast';
import type { Rich as RichText } from '~/core/exercise';
import { saveFile } from '~/core/platform';
import { back, go } from '~/core/router';
import { fileName, sameRef, toXlsx, type Book, type Ref } from '~/sheet/engine';
import { Sheet, type SheetControl } from '~/sheet/ui/Sheet';
import { Button, IconButton, Menu, type MenuItem } from '~/ui/controls';
import { askFirst, toast } from '~/ui/dialogs';
import { Face } from '~/ui/Face';
import { useEvent, useMedia, useStopwatch, useTitle } from '~/ui/hooks';
import { Icon } from '~/ui/Icon';
import { Rich } from '~/ui/Rich';
import { close, keep, keepBook, openWork, startAgain, type Kept, type Work } from './state';
import { reading } from './words';
import { sandboxBook, type Drawn } from './work';

export interface Desk {
  work: Work;
  kept: Kept;
  control: { current: SheetControl | null };
  /** Goes up with every change to the sheet. */
  turn: number;
  /** Changes what is kept and saves it. */
  set(p: Partial<Kept>): void;
  /** Milliseconds spent on it so far. */
  time(): number;
  finish(score: number): void;
  /** The same model with other numbers, once they have said that they mean it. */
  again(): Promise<void>;
  /** An unsaved copy of the finished sheet where blue inputs can be changed, or null. */
  trying: Book | null;
  tryNumbers(): void;
  backToSheet(): void;
}

/** How long a change waits before it is saved with the ones after it. */
const WAIT = 250;

export function useDesk(first: Work, open: (w: Work) => void): Desk {
  const { task, book } = first, [k, setK] = useState(first.kept), latest = useRef(k), [turn, count] = useState(0), control = useRef<SheetControl | null>(null), [here, setHere] = useState(true), [trying, setTrying] = useState<Book | null>(null);
  // The clock of a test goes on while they look something up elsewhere. The time on a lab is only for them, so it stops.
  const watch = useStopwatch(!k.doneAt && !!k.begun && !k.paused && (here || task.kind === 'test')), before = useRef(first.kept.ms), dirty = useRef(false), timer = useRef(0);
  const time = (): number => before.current + watch.ms();
  const current = () => first.revision?.current() ?? true;
  useEffect(() => {
    let alive = true, loading = false;
    const stop = first.revision?.onChange(() => {
      if (loading) return;
      loading = true;
      dirty.current = false;
      clearTimeout(timer.current);
      toast('This model changed on another device. Opening the latest copy.');
      void openWork(task).then(w => { if (alive) open(w); }, () => {
        if (alive) { toast('Could not open the newer sheet. Try again from Models.'); go('models'); }
      });
    });
    return () => { alive = false; stop?.(); };
  }, [first]);
  const set = useEvent((p: Partial<Kept>) => { if (!current()) return; const was = latest.current, next: Kept = { ...was, ...p, ms: was.doneAt ? was.ms : time() }; latest.current = next; setK(next); keep(task.id, next); first.revision?.wrote(); });
  const save = useEvent(() => { clearTimeout(timer.current); timer.current = 0; if (!dirty.current || !current()) return; dirty.current = false; void keepBook(task.id, book).catch(() => toast('Could not save this sheet. Keep it open and try again.')); set({}); });
  useEffect(() => {
    const stop = book.on(() => { if (!current()) return; dirty.current = true; count((n) => n + 1); if (!timer.current) timer.current = window.setTimeout(save, WAIT); if (!latest.current.begun) set({ begun: true }); });
    const away = () => { setHere(document.visibilityState !== 'hidden'); if (document.visibilityState === 'hidden') save(); };
    document.addEventListener('visibilitychange', away);
    addEventListener('pagehide', save, true);
    return () => { stop(); document.removeEventListener('visibilitychange', away); removeEventListener('pagehide', save, true); save(); };
  }, [book]);
  return {
    work: first, kept: k, control, turn, set, time,
    finish: (score) => { if (!current()) return; save(); const over = close(task, latest.current, score, time()); first.revision?.wrote(); latest.current = over; setK(over); void keepBook(task.id, book).catch(() => {}); },
    again: async () => {
      if (turn || k.begun) if (!k.doneAt && !(await askFirst({ title: 'Start again with new numbers?', text: 'What you have built so far goes away.', yes: 'Start again', no: 'Keep it' }))) return;
      if (!current()) return;
      dirty.current = false;
      open(startAgain(task));
      first.revision?.wrote();
    },
    trying,
    tryNumbers: () => setTrying(sandboxBook(first.key)),
    backToSheet: () => setTrying(null),
  };
}

/** Offers the sheet as a real Excel file. */
export async function takeFile(book: Book, title: string): Promise<void> {
  const r = await toXlsx(book).then((bytes) => saveFile(fileName(title), bytes), () => 'unavailable' as const);
  toast(r === 'saved' ? 'The Excel file is in your downloads.' : r === 'declined' ? 'Nothing was saved.' : 'This view cannot save files.');
}

export interface View {
  wanted?: readonly Ref[];
  marks?: readonly Drawn[];
  still?: boolean;
  /** Another sheet to look at in place of theirs: the finished one. */
  other?: Book;
  /** In the middle of the top line: how far along they are, or the clock. */
  status: ComponentChildren;
  /** For the strip on a phone: what to do now, and the button for it. */
  line: RichText;
  act?: ComponentChildren;
  side: ComponentChildren;
  /** Lies over the sheet while it should not be seen. */
  cover?: ComponentChildren;
  /** F9 was pressed. */
  onCheck?(): void;
  more?: (MenuItem | false | null | undefined)[];
  /** During a test: no reading of formulas, and the note is on the page already. */
  silent?: boolean;
  /** Element id(s) that describe the sheet task for screen readers. */
  describedBy?: string;
}
const NONE: readonly Drawn[] = [], NOWHERE: readonly Ref[] = [];

export function Frame({ desk, view }: { desk: Desk; view: View }) {
  const { task, book } = desk.work, narrow = useMedia('(max-width: 899px)'), [open, set] = useState(!desk.kept.begun || !!desk.kept.doneAt), [at, select] = useState<Ref | null>(null), [tryTurn, bumpTry] = useState(0), side = useRef<HTMLElement>(null), table = desk.trying ?? view.other ?? book, from = CAST[task.from];
  useEffect(() => (desk.trying ? desk.trying.on(() => bumpTry((n) => n + 1)) : undefined), [desk.trying]);
  useTitle(task.title);
  // Without room for both, the words cover part of the sheet. Once they have been read, the sheet has the screen.
  useEffect(() => { if (desk.kept.begun && !desk.kept.doneAt) set(false); }, [desk.kept.begun]);
  useEffect(() => { if (desk.kept.doneAt) { set(true); side.current?.scrollTo(0, 0); } }, [desk.kept.doneAt]);
  const shut = narrow && !open;
  return (
    <div class={`model${open ? ' open' : ''}`}>
      <header class="model-top">
        <IconButton icon="close" label="Back to the models" onClick={() => back('models')} />
        <h1>{task.title}</h1>
        <div class="model-status">{view.status}</div>
        <Menu label="More" items={[
          { label: 'Start again with new numbers', icon: 'dice', onClick: () => void desk.again() },
          { label: 'Get it as an Excel file', icon: 'save', onClick: () => void takeFile(table, task.title) },
          ...(view.more ?? []),
          { label: 'All models', icon: 'sheet', onClick: () => go('models') },
        ]} />
      </header>
      <div class="model-body">
        <div class="model-sheet">
          <Sheet key={desk.trying ? 'try' : view.other ? 'other' : 'own'} book={table} label={desk.trying ? `${task.title}, copy to try other numbers` : view.other ? `${task.title}, finished` : task.title} marks={desk.trying ? NONE : (view.marks ?? NONE)} wanted={desk.trying ? NOWHERE : (view.wanted ?? NOWHERE)} still={desk.trying ? false : view.still || !!view.other} control={desk.control} describedBy={view.describedBy} onSelect={(r) => select({ sheet: r.sheet, row: r.top, col: r.left })} onCommand={(c) => { if (c.id === 'recalculate') view.onCheck?.(); }} />
          {view.cover}
        </div>
        <aside class="model-side" ref={side} aria-label="What to do">
          {shut ? (
            <div class="model-strip">
              <button type="button" class="model-strip-words" aria-expanded={false} onClick={() => set(true)}><span><Rich text={view.line} line /></span><Icon name="up" size={18} /></button>
              {view.act}
            </div>
          ) : (
            <>
              {narrow && <div class="model-shut"><Button size="s" kind="quiet" after="down" onClick={() => set(false)}>Back to the sheet</Button></div>}
              {view.side}
              {!view.silent && desk.kept.begun && <Explain book={table} at={at} turn={desk.trying ? tryTurn : desk.turn} />}
              {desk.kept.begun && !view.silent && (
                <details class="model-note-again">
                  <summary>What {from.first} wrote</summary>
                  <Rich text={task.note} />
                </details>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

/** What somebody at the bank wrote when they handed it over. */
export function Note({ desk, children }: { desk: Desk; children?: ComponentChildren }) {
  const { task } = desk.work, from = CAST[task.from];
  return (
    <section class="model-note stack">
      <div class="model-from"><Face who={task.from} size={44} /><p><strong>{from.name}</strong><br /><span class="dim small">{from.role}</span></p></div>
      <Rich text={task.note} />
      {children}
    </section>
  );
}

/** The selected cell, read out: its formula in the words of the sheet, and in its numbers. */
function Explain({ book, at, turn }: { book: Book; at: Ref | null; turn: number }) {
  const said = useMemo(() => (at ? reading(book, at) : null), [book, at?.sheet, at?.row, at?.col, turn]);
  if (!said || !said.parts.length) return null;
  const simple = said.parts.length === 1 && said.parts[0].kind === 'ref';
  return (
    <section class="model-explain" aria-label="The selected cell in words">
      <h3>{said.label}</h3>
      <p class="model-formula">{said.parts.map((p, i) => <span key={i} class={`f-${p.kind}`}>{p.words}</span>)}</p>
      <p class="model-numbers">{!simple && <>{said.parts.map((p, i) => <span key={i} class={`f-${p.kind}`}>{p.number}</span>)}<span class="f-sign">=</span></>}<strong>{said.result}</strong></p>
    </section>
  );
}

/** A list of things about cells. Pressing one goes to its cell. */
export function CellList({ desk, items }: { desk: Desk; items: readonly { at: Ref; say: RichText; look?: 'right' | 'wrong' | 'half'; more?: string }[] }) {
  return (
    <ul class="model-list">
      {items.map((x, i) => (
        <li key={i} class={x.look && `is-${x.look}`}>
          <button type="button" onClick={() => { desk.control.current?.select(x.at); desk.control.current?.focus(); }}><Rich text={x.say} />{x.more && <span class="dim small">{x.more}</span>}</button>
        </li>
      ))}
    </ul>
  );
}
export const isIn = (at: Ref, list: readonly Ref[]): boolean => list.some((r) => sameRef(r, at));
