/** Brings in a list from a file or a spreadsheet. Nothing changes until they have seen what it understood. */
import { useMemo, useRef, useState } from 'preact/hooks';
import { dates } from '~/core/app';
import { list, many } from '~/core/fmt';
import { go } from '~/core/router';
import { shortDay, today } from '~/core/time';
import { Button, Check, Choices, LinkButton, Select, TextArea } from '~/ui/controls';
import { toast } from '~/ui/dialogs';
import { useSource, useTitle } from '~/ui/hooks';
import { bringIn, FIELDS, guessColumns, planList, planWords, readList, understand, type Field, type Step } from './lists';
import { firmsSource, stageName, type Stage } from './data';
import { Back, Part } from './parts';
import { readBytes } from './table';

const BIG = 3_000_000;
export function Bring() {
  const [text, setText] = useState(''), [name, setName] = useState(''), [problem, setProblem] = useState(''), picker = useRef<HTMLInputElement>(null);
  useTitle('Bring in a list');
  const open = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > BIG) { setProblem('This file is larger than a list of firms should be. Copy just the rows you want and paste them here.'); return; }
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) { setProblem('This is an Excel workbook. Open it, select the rows, copy them and paste them here. Saving it as a CSV file works too.'); return; }
    const words = readBytes(bytes);
    if (!words.trim()) { setProblem('There is nothing in this file.'); return; }
    setProblem(''); setName(file.name); setText(words);
  };
  return (
    <div class="page bring">
      <Back to="firms">Firms</Back>
      <h1 class="bring-h">Bring in a list</h1>
      {text.trim() ? <Look key={text} text={text} name={name} again={() => { setText(''); setName(''); }} /> : (
        <div class="stack bring-start">
          <p class="lead">Copy rows out of a spreadsheet and paste them here, or open a CSV file. You will see what it understood before anything changes.</p>
          <TextArea label="Paste your list" rows={7} max={2_000_000} value={text} onInput={(v) => { setProblem(''); setText(v); }} placeholder={'Firm\tCity\tStatus\nThistle & Wren\tHouston\tcontacted'} problem={problem || undefined} />
          <div class="row"><Button icon="open" onClick={() => picker.current?.click()}>Open a file</Button><input ref={picker} class="vh" type="file" tabIndex={-1} aria-label="Open a file" accept=".csv,.tsv,.txt,text/csv,text/plain,text/tab-separated-values" onChange={(e) => { void open(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} /></div>
          <p class="soft small">The columns can have any name and any order, and a plain list of names works too. Bringing in the same list again later only adds what is new.</p>
        </div>
      )}
    </div>
  );
}

function Look({ text, name, again }: { text: string; name: string; again: () => void }) {
  const here = useSource(firmsSource), all = useSource(dates), day = today(), table = useMemo(() => readList(text), [text]), guess = useMemo(() => guessColumns(table.rows, day), [table]);
  const [columns, setColumns] = useState<Field[]>(guess.columns), [head, setHead] = useState(guess.head), [file, setFile] = useState<ReadonlySet<string>>(new Set()), [without, setWithout] = useState<ReadonlySet<string>>(new Set()), [every, showEvery] = useState(false);
  const read = useMemo(() => understand(table, columns, head, day), [table, columns, head]), plan = useMemo(() => planList(read.lines, here, all, day), [read, here, all]);
  const steps = [...plan.add, ...plan.change], key = (s: Step) => `${s.firm?.id ?? ''}|${s.name}|${s.city}`, going = steps.filter((s) => !without.has(key(s))), asks = plan.change.filter((s) => !without.has(key(s))).flatMap((s) => s.asks), body = table.rows.slice(head ? 1 : 0), noName = !columns.includes('firm');
  // A firm that only disagrees with the list changes when they choose the list's side.
  const moved = going.filter((s) => !s.firm || s.said.length > 0 || s.asks.some((a) => file.has(a.id))), news = plan.change.filter((s) => s.said.length > 0);
  const put = (i: number, f: Field) => setColumns(columns.map((c, j) => (j === i ? f : c === f && f !== 'skip' ? 'skip' : c)));
  const bring = () => {
    const undo = bringIn(plan, { file, without: new Set(steps.filter((s) => without.has(key(s)))) }), added = moved.filter((s) => !s.firm).length, changed = moved.length - added;
    go('firms', 'all');
    toast(moved.length ? `${[added ? `${many(added, 'firm')} added` : '', changed ? `${changed} brought up to date` : ''].filter(Boolean).join(', ')}.` : 'Yours stayed as it was.', { label: 'Undo', run: undo });
  };
  const label = moved.length ? (moved.every((s) => s.firm) ? `Bring ${many(moved.length, 'firm')} up to date` : `Bring in ${many(moved.length, 'firm')}`) : going.length ? 'Keep mine' : 'Bring in';
  if (!table.rows.length) return <div class="stack"><p class="lead">There is no list in this text.</p><div class="row"><Button kind="main" onClick={again}>Try another</Button></div></div>;
  const rows = (xs: Step[]) => xs.map((s) => <li key={key(s)}><Check checked={!without.has(key(s))} onChange={(on) => { const n = new Set(without); if (on) n.delete(key(s)); else n.add(key(s)); setWithout(n); }}><strong>{s.name}</strong><span class="soft"> {s.firm ? s.said.join('. ') : [s.city, typeof s.cells.stage === 'string' && stageName(s.cells.stage as Stage), s.days.length > 0 && `deadline ${list(s.days.map((d) => shortDay(d.day)))}`].filter(Boolean).join(', ')}</span></Check></li>);
  return (
    <div class="bring-look">
      <p class="lead bring-sum">{noName ? 'Say which column holds the name of the firm.' : planWords(plan)}</p>
      <div class="row bring-go"><Button kind="main" disabled={!going.length || noName} onClick={bring}>{label}</Button><Button onClick={again}>{name ? 'Another file' : 'Start over'}</Button>{name && <span class="soft small">{name}</span>}</div>
      {asks.length > 0 && (
        <Part title="You wrote something else" note="Your list and this page do not agree here. Yours stays unless you choose the one from the list.">
          <ul class="bring-asks">{asks.map((a) => <li key={a.id}><p><strong>{a.firm}</strong>, {a.label.toLowerCase()}</p><Choices label={`${a.firm}, ${a.label}`} hideLabel options={[{ value: 'mine', label: a.yours, note: 'yours' }, { value: 'file', label: a.file, note: 'from the list' }]} value={file.has(a.id) ? 'file' : 'mine'} onChange={(v) => { const n = new Set(file); if (v === 'file') n.add(a.id); else n.delete(a.id); setFile(n); }} /></li>)}</ul>
        </Part>
      )}
      <Part title="What each column is" note="Change any that it got wrong." tool={<Check checked={head} onChange={setHead}>The first row is headings</Check>}>
        <div class="table-scroll" tabIndex={0} role="group" aria-label="The first rows of the list">
          <table class="table bring-table">
            <thead><tr>{columns.map((c, i) => <th key={i} scope="col"><Select label={`Column ${i + 1}`} hideLabel value={c} options={FIELDS.map((f) => ({ value: f.id, label: f.name }))} onChange={(f) => put(i, f)} /></th>)}</tr></thead>
            <tbody>{(head ? [table.rows[0], ...body.slice(0, 4)] : body.slice(0, 5)).map((r, j) => <tr key={j} class={head && j === 0 ? 'bring-heads' : undefined}>{columns.map((c, i) => <td key={i} class={c === 'skip' ? 'dim' : undefined}>{(r[i] ?? '').slice(0, 60)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </Part>
      {[...table.problems, ...read.notes, ...read.left].length > 0 && <Part title="Worth knowing"><ul class="plain-list">{[...table.problems, ...read.left, ...read.notes].slice(0, 12).map((x) => <li key={x}>{x}</li>)}</ul></Part>}
      {plan.add.length > 0 && <Part title="New"><ul class="bring-list">{rows(every ? plan.add : plan.add.slice(0, 15))}</ul>{plan.add.length > 15 && !every && <LinkButton onClick={() => showEvery(true)}>Show all {plan.add.length}</LinkButton>}</Part>}
      {news.length > 0 && <Part title="Already here, with something new"><ul class="bring-list">{rows(news)}</ul></Part>}
    </div>
  );
}
