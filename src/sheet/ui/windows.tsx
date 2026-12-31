/** The windows some commands open: go to a cell, how a cell looks, a sensitivity table, goal seek, notes, and the list of all keys. */
import type { ComponentChildren } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { a1, colName, formatTrouble, isErr, labelOf, readPlain, seek, sheetNameTrouble, show, STANDARD_WIDTH, stepsOf, type Fill, type Ink, type Look, type Sought } from '~/sheet/engine';
import { Button, Check, Select, TextArea, TextInput } from '~/ui/controls';
import { askFirst, openDialog } from '~/ui/dialogs';
import { commands, type Group } from './commands';
import { FORMATS } from './formats';
import { keyWords } from './says';
import type { SheetState, WindowName } from './state';

type Close = () => void;
interface Win { s: SheetState; close: Close }
/** The heading, what is asked, and the two buttons every window ends with. */
function Form({ title, yes, onYes, close, children, note }: { title: string; yes: string; onYes(): void; close: Close; children: ComponentChildren; note?: ComponentChildren }) {
  return (
    <form class="stack" onSubmit={(e) => { e.preventDefault(); onYes(); }}>
      <h2>{title}</h2>
      {note && <p class="soft">{note}</p>}
      {children}
      <div class="row dialog-actions"><Button kind="main" type="submit">{yes}</Button><Button onClick={close}>Cancel</Button></div>
    </form>
  );
}

function GoTo({ s, close }: Win) {
  const [text, set] = useState(s.back ? a1(s.back, { sheet: s.back.sheet !== s.sheet }) : ''), [bad, say] = useState(''), names = Object.keys(s.book.names());
  const go = (to: string) => { if (s.goTo(to)) close(); else { say(s.say ?? ''); s.say = null; } };
  return (
    <Form title="Go to" yes="Go" onYes={() => go(text)} close={close}>
      <TextInput label="An address or a name" value={text} onInput={(v) => { set(v); say(''); }} problem={bad} autoFocus note="Such as D12, Inputs!C4 or B2:F9." />
      {names.length > 0 && <div class="sh-names">{names.map((n) => <button key={n} type="button" class="link" onClick={() => go(n)}>{n}</button>)}</div>}
    </Form>
  );
}

function Width({ s, close }: Win) {
  const r = s.range, now = s.book.layout(s.sheet).widths?.[colName(r.left)] ?? STANDARD_WIDTH, [text, set] = useState(String(now)), x = readPlain(text), bad = x === null || x < 0 || x > 255;
  return (
    <Form title={r.left === r.right ? `Width of column ${colName(r.left)}` : `Width of columns ${colName(r.left)} to ${colName(r.right)}`} yes="Set the width" close={close} onYes={() => { if (!bad) { s.width(r.left, r.right, x); close(); } }}>
      <TextInput label="Characters that fit in it" value={text} onInput={set} problem={bad && text ? 'Type a number from 0 to 255.' : ''} autoFocus note={`The standard width is ${STANDARD_WIDTH}.`} />
    </Form>
  );
}

const cellIn = (s: SheetState, text: string) => { const r = text.trim() ? s.find(text) : null; return r && r.top === r.bottom && r.left === r.right ? { sheet: r.sheet, row: r.top, col: r.left } : null; };
/** The name of a cell under its box, so that a wrong address is noticed. */
const called = (s: SheetState, text: string): string => { const at = cellIn(s, text); return !text.trim() ? '' : at ? labelOf(s.book, at) : 'There is no such cell.'; };

function Table({ s, close }: Win) {
  const [across, setAcross] = useState(''), [down, setDown] = useState(''), [bad, say] = useState(''), r = s.range;
  const make = () => {
    const a = cellIn(s, across), d = cellIn(s, down);
    if ((across.trim() && !a) || (down.trim() && !d)) { say('One of the two is not the address of a cell.'); return; }
    if (s.edit('Sensitivity table', (e) => e.table(r, a, d))) close(); else { say(s.say ?? ''); s.say = null; }
  };
  return (
    <Form title="Sensitivity table" yes="Make the table" onYes={make} close={close} note={<>Select the whole block first: the formula in its top left corner, one input along the top, the other down the side. You have {a1(r)} selected.</>}>
      <TextInput label="Which cell takes the values along the top?" value={across} onInput={(v) => { setAcross(v); say(''); }} autoFocus note={called(s, across) || 'Excel calls this the row input cell.'} />
      <TextInput label="Which cell takes the values down the side?" value={down} onInput={(v) => { setDown(v); say(''); }} note={called(s, down) || 'Excel calls this the column input cell.'} problem={bad} />
    </Form>
  );
}

function Seek({ s, close }: Win) {
  const [set, onSet] = useState(a1(s.at)), [to, onTo] = useState(''), [by, onBy] = useState(''), [found, find] = useState<Sought | null>(null), goal = readPlain(to), target = cellIn(s, set), input = cellIn(s, by);
  const keep = () => { if (found && input && s.edit('Goal seek', (e) => e.set(input, found.input))) close(); };
  return (
    <Form title="Goal seek" yes={found?.found ? 'Put it in' : 'Look for it'} close={close} onYes={() => { if (found?.found) keep(); else if (target && input && goal !== null) find(seek(s.book, target, goal, input)); }} note="Finds the input that makes a formula come out at the number you want.">
      <TextInput label="The formula" value={set} onInput={(v) => { onSet(v); find(null); }} note={called(s, set)} />
      <TextInput label="Should come to" value={to} onInput={(v) => { onTo(v); find(null); }} autoFocus problem={to && goal === null ? 'Type a number, such as 25% or 120.' : ''} />
      <TextInput label="By changing" value={by} onInput={(v) => { onBy(v); find(null); }} note={called(s, by)} />
      {found && <p role="status">{found.say}</p>}
    </Form>
  );
}

function Note({ s, close }: Win) {
  const at = s.at, was = s.book.layout(s.sheet).notes?.[a1(at)] ?? '', [text, set] = useState(was);
  return (
    <Form title={`Note on ${a1(at)}`} yes="Keep the note" close={close} onYes={() => { s.note(text.trim() || null); close(); }}>
      <TextArea label="Where the number comes from, or why it is what it is" value={text} onInput={set} autoFocus note="Ctrl+Enter keeps it. Leave it empty to take the note off." onEnter={() => { s.note(text.trim() || null); close(); }} />
    </Form>
  );
}

function Rename({ s, close }: Win) {
  const [text, set] = useState(s.sheet), bad = sheetNameTrouble(text, s.book.sheets().filter((n) => n !== s.sheet));
  return <Form title="Rename the sheet" yes="Rename" close={close} onYes={() => { if (!bad) { s.renameSheet(text); close(); } }}><TextInput label="Name" value={text} onInput={set} problem={bad ?? ''} autoFocus max={31} /></Form>;
}

const INKS: { value: Ink | 'none'; label: string }[] = [{ value: 'none', label: 'Black' }, { value: 'blue', label: 'Blue' }, { value: 'green', label: 'Green' }, { value: 'red', label: 'Red' }, { value: 'grey', label: 'Gray' }, { value: 'white', label: 'White' }];
const FILLS: { value: Fill | 'none'; label: string }[] = [{ value: 'none', label: 'None' }, { value: 'yellow', label: 'Yellow' }, { value: 'blue', label: 'Light blue' }, { value: 'grey', label: 'Light gray' }, { value: 'green', label: 'Light green' }, { value: 'red', label: 'Light red' }, { value: 'navy', label: 'Dark blue' }];
function Format({ s, close }: Win) {
  const was = s.book.look(s.at), [look, set] = useState<Look>(was), [num, setNum] = useState(was.num ?? 'General'), value = s.book.value(s.at), known = FORMATS.find((f) => (f.num ?? 'General') === num), sample = typeof value === 'number' ? value : (known?.sample ?? 1234.5), bad = formatTrouble(num);
  const change = (x: Partial<Look>) => set({ ...look, ...x });
  const keep = () => { if (bad) return; const next: Partial<Look> = {}, all: Look = { ...look, num: /^general$/i.test(num) ? undefined : num }; for (const k of ['num', 'bold', 'italic', 'underline', 'ink', 'fill', 'align'] as const) if (all[k] !== was[k]) Object.assign(next, { [k]: all[k] }); if (Object.keys(next).length) s.style(next); close(); };
  return (
    <Form title="How the cells look" yes="Use this" close={close} onYes={keep}>
      <Select label="Number" value={known?.id ?? 'own'} options={[...FORMATS.map((f) => ({ value: f.id, label: f.name })), { value: 'own', label: 'Your own' }]} autoFocus onChange={(id) => { const f = FORMATS.find((x) => x.id === id); if (f) setNum(f.num ?? 'General'); }} />
      <TextInput label="Written as a number format" value={num} onInput={setNum} problem={bad ?? ''} note={bad ? undefined : <>Shows <b>{show(sample, num).text.trim() || 'nothing'}</b></>} />
      <div class="row"><Check checked={!!look.bold} onChange={(v) => change({ bold: v || undefined })}>Bold</Check><Check checked={!!look.italic} onChange={(v) => change({ italic: v || undefined })}>Italic</Check><Check checked={!!look.underline} onChange={(v) => change({ underline: v || undefined })}>Underline</Check></div>
      <div class="row"><Select label="Color" value={look.ink === 'black' ? 'none' : (look.ink ?? 'none')} options={INKS} onChange={(v) => change({ ink: v === 'none' ? undefined : v })} /><Select label="Behind it" value={look.fill ?? 'none'} options={FILLS} onChange={(v) => change({ fill: v === 'none' ? undefined : v })} /></div>
    </Form>
  );
}

function Steps({ s, close }: Win) {
  const at = s.at, steps = useMemo(() => stepsOf(s.book, at), []), v = s.book.value(at);
  return (
    <div class="stack">
      <h2>{a1(at)}, step by step</h2>
      {steps.length ? (
        <ol class="sh-steps">
          {steps.map((x, i) => <li key={i}>{x.text.slice(0, x.from)}<mark>{x.text.slice(x.from, x.to)}</mark>{x.text.slice(x.to)}</li>)}
          <li><b>{isErr(v) ? v.err : s.book.text(at).trim()}</b></li>
        </ol>
      ) : <p>There is no formula in this cell.</p>}
      {steps.length > 0 && <p class="dim small">The marked part is worked out next.</p>}
      <div class="row"><Button onClick={close} autoFocus>Close</Button></div>
    </div>
  );
}

const GROUPS: readonly Group[] = ['Move', 'Select', 'Type', 'Copy', 'Look', 'Rows and columns', 'Check'];
/** Every command with its keys, and a box to find one. */
export function KeyList({ mac, focus = false }: { mac: boolean; focus?: boolean }) {
  const [find, set] = useState(''), words = find.trim().toLowerCase();
  return (
    <div class="stack">
      <p class="soft">These are Excel's own keys for {mac ? 'a Mac. The Windows ones work here too' : 'Windows'}. Where your browser keeps one for itself, the key that works on this page stands beside it. F6 goes to the tools above the grid, and Shift+F6 leaves the spreadsheet.</p>
      <TextInput label="Find" type="search" value={find} onInput={set} autoFocus={focus} />
      {GROUPS.map((g) => {
        const list = commands.filter((c) => c.group === g && (!words || `${c.name} ${c.win.join(' ')} ${c.mac.join(' ')}`.toLowerCase().includes(words)));
        return list.length > 0 && (
          <section key={g} class="sh-keys">
            <h3>{g}</h3>
            <dl>
              {list.map((c) => {
                const real = mac && c.mac.length ? c.mac : c.win, gone = mac && c.mac.length ? c.takenMac : c.taken;
                return <div key={c.id}><dt>{c.name}</dt><dd>{real.length ? <kbd>{keyWords(real[0], mac)}</kbd> : (c.here ?? []).map((k) => <kbd key={k}>{keyWords(k, mac)}</kbd>)}{gone && <small>Your browser keeps this one. Here: <kbd>{keyWords([...real.slice(1), ...(c.here ?? [])][0] ?? '', mac)}</kbd></small>}{!real.length && !c.here && c.noKey && <small>{c.noKey}</small>}</dd></div>;
              })}
            </dl>
          </section>
        );
      })}
    </div>
  );
}
const Keys = ({ close, mac }: Win & { mac: boolean }) => <div class="stack"><h2>Keys</h2><KeyList mac={mac} focus /><div class="row"><Button onClick={close}>Close</Button></div></div>;

const TITLES: Record<WindowName, string> = { format: 'How the cells look', 'go-to': 'Go to', width: 'Column width', table: 'Sensitivity table', seek: 'Goal seek', note: 'Note', rename: 'Rename the sheet', 'delete-sheet': 'Delete the sheet', steps: 'Step by step', keys: 'Keys' };
/** Opens the window a command asked for, and resolves once it is closed. */
export async function openWindow(s: SheetState, name: WindowName, mac: boolean): Promise<void> {
  if (name === 'delete-sheet') { if (await askFirst({ title: `Delete ${s.sheet}?`, text: 'Formulas on other sheets that read it will show #REF!. Undo brings it back.', yes: 'Delete it', danger: true })) s.removeSheet(); return; }
  await openDialog(TITLES[name], (done) => {
    const props = { s, close: () => done() };
    switch (name) {
      case 'format': return <Format {...props} />;
      case 'go-to': return <GoTo {...props} />;
      case 'width': return <Width {...props} />;
      case 'table': return <Table {...props} />;
      case 'seek': return <Seek {...props} />;
      case 'note': return <Note {...props} />;
      case 'rename': return <Rename {...props} />;
      case 'steps': return <Steps {...props} />;
      case 'keys': return <Keys {...props} mac={mac} />;
    }
  }, { wide: name === 'keys' });
}
