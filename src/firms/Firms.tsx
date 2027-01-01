/** Every firm on the list, the ones that need something first. On the day of an interview it opens on that day instead. */
import { useRef, useState } from 'preact/hooks';
import { dates } from '~/core/app';
import { many } from '~/core/fmt';
import { go, router } from '~/core/router';
import { isDay, shortDay, today, weekday, type Day } from '~/core/time';
import { Button, DateInput, LinkButton, Menu } from '~/ui/controls';
import { openDialog, toast } from '~/ui/dialogs';
import { useSource, useTick, useTitle } from '~/ui/hooks';
import { Icon } from '~/ui/Icon';
import { firmKey } from './lists';
import { addFirm, datesOf, firms, firmsSource, giveDate, kindName, looseDates, setFirm, stageName, type Firm } from './data';
import { DayPage } from './Day';
import { board, find, interviewToday, type Entry } from './order';
import { allEvents, Out, saveCalendar } from './parts';
import { LISTS, season } from './season';

export function Firms() {
  const all = useSource(firmsSource), days = useSource(dates), arg = useSource(router).arg, [, redraw] = useState(0);
  useTick(30_000, true, () => redraw((n) => n + 1));
  useTitle('Firms');
  const found = arg === 'all' ? null : interviewToday(all, days), kept = useRef('');
  if (found || arg === 'all') kept.current = found?.date.id ?? '';
  // Writing how it went is what ends the day, so the page they write on holds still until they leave it.
  const now = found ?? (kept.current ? all.flatMap((firm) => datesOf(firm).filter((d) => d.id === kept.current).map((date) => ({ firm, date })))[0] : null);
  if (now) return <DayPage key={now.date.id} f={now.firm} d={now.date} home />;
  return <List all={all} />;
}

/** Names typed on a phone often have no capitals at all. */
const asName = (s: string): string => (/\p{Lu}/u.test(s) ? s : s.replace(/(^|[\s&-])(\p{Ll})(?=\p{L})/gu, (m, a: string, b: string, at: number) => (at && /^(of|the|and|for|in|at)\b/.test(s.slice(at + a.length)) ? m : a + b.toUpperCase())));

function List({ all }: { all: readonly Firm[] }) {
  const [words, type] = useState(''), box = useRef<HTMLInputElement>(null), b = board(all), found = find(all, words), name = words.trim(), exact = all.filter((f) => firmKey(f.name) === firmKey(name)), loose = looseDates(all), events = allEvents(all, today());
  const open = (f: Firm) => go('firm', f.id);
  const add = () => { if (!name || exact.length) return; const proper = asName(name), id = addFirm({ name: proper }); type(''); box.current?.focus(); toast(`${proper} is on your list.`, { label: 'Open it', run: () => go('firm', id) }); };
  return (
    <div class="page firms">
      <header class="page-head"><h1>Firms</h1>{all.length > 0 && <Menu label="More" items={[{ label: 'Bring in a list', icon: 'sheet', onClick: () => go('bring') }, events.length > 0 && { label: 'All dates for my calendar', icon: 'calendar', note: 'One file with everything still ahead', onClick: () => void saveCalendar('Interviews and calls', events) }]} />}</header>
      {!all.length && <p class="lead">Every firm you are talking to, what happens next at each one, and a page to read before a call. Start with one name.</p>}
      <form class="find-add" role="search" onSubmit={(e) => { e.preventDefault(); if (exact[0]) open(exact[0]); else if (found.length === 1 && !name.includes(' ')) open(found[0]); else add(); }}>
        <label class="vh" for="firm-find">{all.length ? 'Find or add a firm' : 'Name of the firm'}</label>
        <input id="firm-find" ref={box} class="input" type="text" autocomplete="off" autocapitalize="words" enterkeyhint={exact.length ? 'go' : 'done'} maxLength={120} placeholder={all.length ? 'Find or add a firm' : 'Name of the firm'} value={words} onInput={(e) => type(e.currentTarget.value)} />
        {name && !exact.length && <Button kind="main" icon="plus" onClick={add}>Add</Button>}
      </form>
      {!all.length && <p class="soft">Already keep a list in a spreadsheet? <LinkButton onClick={() => go('bring')}>Bring it in</LinkButton></p>}
      {name ? <ul class="skill-rows found">{found.map((f) => <Row key={f.id} e={{ firm: f, next: null }} stage />)}{!found.length && <li class="soft">No firm here by that name yet.</li>}</ul> : (
        <div class="topics board">
          {loose.map((d) => <p key={d.id} class="loose"><span>{d.title}{d.firm ? ` with ${d.firm}` : ''} on {weekday(d.day)}, {shortDay(d.day)}. {d.firm ? 'This firm is not on your list yet.' : 'Which firm is it with?'}</span> <LinkButton onClick={() => { if (d.firm) { const id = addFirm({ name: d.firm, stage: d.kind === 'interview' ? 'interviewing' : 'talking' }); go('firm', id); } else void whose(d.id, d.kind === 'interview'); }}>{d.firm ? 'Add it' : 'Say which'}</LinkButton> <LinkButton onClick={() => void openDialog('Change the date', close => <ChangeDay id={d.id} day={d.day} close={close} />)}>Change the date</LinkButton></p>)}
          {b.soon.length > 0 && <Group name="Next up" rows={b.soon} stage />}
          {b.groups.map((g) => <Group key={g.stage} name={g.name} rows={g.rows} />)}
          {b.closed.length > 0 && <details class="closed"><summary><span>Closed, {many(b.closed.length, 'firm')}</span><Icon name="down" size={18} /></summary><ul class="skill-rows">{b.closed.map((e) => <Row key={e.firm.id} e={e} />)}</ul></details>}
        </div>
      )}
      {!name && <Season />}
    </div>
  );
}

/** When the banks take applications. The one thing on this page that did not come from the person. */
function Season() {
  const s = season(today());
  return (
    <section class="season">
      <h2>When to apply</h2>
      {s.text.map((t) => <p key={t}>{t}</p>)}
      <ul>{LISTS.map((l) => <li key={l.url}><Out url={l.url}>{l.name}</Out></li>)}</ul>
      <p class="soft small">{s.note}</p>
    </section>
  );
}

const Group = ({ name, rows, stage }: { name: string; rows: Entry[]; stage?: boolean }) => <section><div class="topic-head"><h2>{name}</h2></div><ul class="skill-rows">{rows.map((e, i) => <Row key={e.firm.id} e={e} stage={stage} first={stage && i === 0 && e.next?.day === today()} />)}</ul></section>;
/** `first` is the one thing today is about, and the only one that is highlighted. */
function Row({ e: { firm: f, next }, stage, first }: { e: Entry; stage?: boolean; first?: boolean }) {
  const about = [f.city, f.group || kindName(f.kind)].filter(Boolean).join(', ');
  return (
    <li><button type="button" class="firm-row" onClick={() => go('firm', f.id)}>
      <span class="firm-name"><strong>{f.name}</strong>{about && <small>{about}</small>}</span>
      {next && <span class="firm-next">{next.text}{next.when && <b>{first ? <mark>{next.when}</mark> : next.when}</b>}</span>}
      {stage && <span class="firm-stage">{stageName(f.stage)}</span>}
    </button></li>
  );
}

function ChangeDay({ id, day, close }: { id: string; day: string; close(): void }) {
  const [value, set] = useState<Day | '' | null>(isDay(day) ? day : '');
  return <div class="stack">
    <h2>Change the date</h2>
    <DateInput label="Day" value={value ?? ''} onChange={set} />
    <div class="row"><Button kind="main" disabled={!value} onClick={() => { if (value) dates.patch(id, { day: value }); close(); }}>Save</Button>
      <Button onClick={close}>Cancel</Button></div>
  </div>;
}

/** Asks which firm a day belongs to. */
async function whose(id: string, interview: boolean): Promise<void> {
  const name = await openDialog<string>('Which firm?', (close) => <Whose close={close} />);
  if (!name?.trim()) return;
  const had = firms().find((f) => firmKey(f.name) === firmKey(name)), at = had?.id ?? addFirm({ name: asName(name.trim()), stage: interview ? 'interviewing' : 'talking' }), f = firms().find((x) => x.id === at);
  if (!f) return;
  giveDate(f, id);
  if (had && interview && had.stage !== 'offer') setFirm(at, { stage: 'interviewing' });
  go('firm', at);
}
function Whose({ close }: { close: (v?: string) => void }) {
  const [name, set] = useState(''), all = firms().filter((f) => f.stage !== 'closed').slice(0, 12);
  return (
    <form class="stack" onSubmit={(e) => { e.preventDefault(); close(name); }}>
      <h2>Which firm is it with?</h2>
      {all.length > 0 && <div class="row">{all.map((f) => <Button key={f.id} size="s" onClick={() => close(f.name)}>{f.name}</Button>)}</div>}
      <input class="input" aria-label="Name of the firm" placeholder={all.length ? 'Another firm' : 'Name of the firm'} maxLength={120} value={name} onInput={(e) => set(e.currentTarget.value)} autofocus={!all.length} />
      <div class="row dialog-actions"><Button kind="main" type="submit" disabled={!name.trim()}>Save</Button><Button onClick={() => close()}>Cancel</Button></div>
    </form>
  );
}
