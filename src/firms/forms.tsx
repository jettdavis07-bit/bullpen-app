/** The small forms that open over a firm: its basics, a date, a person. */
import { useEffect, useState } from 'preact/hooks';
import type { DateItem } from '~/core/app';
import { type Day } from '~/core/time';
import { Button, Check, Choices, DateInput, Select, TextArea, TextInput } from '~/ui/controls';
import { openDialog, toast } from '~/ui/dialogs';
import { whoFrom, WHO } from './ask';
import { datesOf, firm, isOver, KINDS, removeDate, removePerson, rename, saveDate, savePerson, setFirm, type Firm, type FirmDate, type Kind, type Person, type Who } from './data';
import { https } from './links';
import { eventOf, saveCalendar } from './parts';
import { deviceZone, ZONES, zoneName, zoneOf } from './when';

// ------------------------------------------------------------------------------------------------ the firm itself

export const editFirm = (f: Firm): void => void openDialog('About this firm', (close) => <Basics f={f} close={() => close()} />);
function Basics({ f, close }: { f: Firm; close: () => void }) {
  const [v, set] = useState({ name: f.name, city: f.city, group: f.group, role: f.role, term: f.term, url: f.url }), [kind, setKind] = useState<Kind | ''>(f.kind), put = (p: Partial<typeof v>) => set({ ...v, ...p }), bad = v.url.trim() !== '' && !https(v.url);
  const save = () => { if (!v.name.trim() || bad) return; if (v.name.trim() !== f.name) rename(f, v.name.trim()); setFirm(f.id, { city: v.city.trim(), group: v.group.trim(), role: v.role.trim(), term: v.term.trim(), url: v.url.trim(), kind }); close(); };
  return (
    <form class="stack" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <h2>About this firm</h2>
      <TextInput label="Name" value={v.name} max={120} onInput={(name) => put({ name })} problem={v.name.trim() ? undefined : 'A firm needs a name.'} />
      <Select<Kind | ''> label="What kind of firm" value={kind} options={[{ value: '', label: 'Not sure yet' }, ...KINDS.map((k) => ({ value: k.id, label: k.name }))]} onChange={(k) => setKind(k)} />
      <p class="dim small under">This decides which questions you get to prepare.</p>
      <div class="pair tight"><TextInput label="City" value={v.city} max={80} placeholder="Houston, TX" onInput={(city) => put({ city })} /><TextInput label="Group or team" value={v.group} max={80} placeholder="Energy" onInput={(group) => put({ group })} /></div>
      <div class="pair tight"><TextInput label="Role" value={v.role} max={120} placeholder="Summer analyst" onInput={(role) => put({ role })} /><TextInput label="When" value={v.term} max={60} placeholder="Summer 2028" onInput={(term) => put({ term })} /></div>
      <TextInput label="Link to the job or their site" type="url" value={v.url} max={2000} placeholder="https://" onInput={(url) => put({ url })} problem={bad ? 'A link has to start with https:// to be shown here.' : undefined} />
      <div class="row dialog-actions"><Button kind="main" type="submit" disabled={!v.name.trim() || bad}>Save</Button><Button onClick={close}>Cancel</Button></div>
    </form>
  );
}

// ------------------------------------------------------------------------------------------------ a date

const KIND_WORDS: { value: DateItem['kind']; label: string }[] = [{ value: 'interview', label: 'Interview' }, { value: 'call', label: 'Call' }, { value: 'deadline', label: 'Deadline' }, { value: 'other', label: 'Other' }];
const LENGTHS = [15, 20, 30, 45, 60, 90, 120, 180, 240, 300, 360, 480];
const lengthWords = (m: number): string => (m < 60 ? `${m} minutes` : m % 60 ? `${Math.floor(m / 60)} hour${m >= 120 ? 's' : ''} ${m % 60} minutes` : `${m / 60} hour${m >= 120 ? 's' : ''}`);

export const editDate = (f: Firm, d?: FirmDate, kind?: DateItem['kind'], people?: string[]): void => void openDialog(d ? 'Change this date' : 'Add a date', (close) => <DateForm f={f} d={d} start={kind} people={people} close={() => close()} />);
function DateForm({ f, d, start, people, close }: { f: Firm; d?: FirmDate; start?: DateItem['kind']; people?: string[]; close: () => void }) {
  const [kind, setKind] = useState<DateItem['kind']>(d?.kind ?? start ?? 'interview'), [title, setTitle] = useState(d && d.kind !== 'deadline' ? d.title : ''), [day, setDay] = useState<Day | '' | null>(d?.day ?? ''), [time, setTime] = useState(d?.time ?? ''), [zone, setZone] = useState(d?.zone || zoneOf(f.city) || deviceZone()), [minutes, setMinutes] = useState(d?.minutes || 0), [where, setWhere] = useState(d ? d.link || d.place : ''), [who, setWho] = useState<string[]>(d?.people ?? people ?? []), [newName, setNew] = useState(''), [tried, setTried] = useState(false);
  const zones = [...ZONES.map((z) => z.id), deviceZone(), zone].filter((z, i, xs) => xs.indexOf(z) === i), length = minutes || (kind === 'call' ? 30 : 60), untitled = { interview: 'Interview', call: 'Call', deadline: '', other: 'Meeting' }[kind];
  const save = () => {
    if (!day) { setTried(true); return; }
    const fresh = firm(f.id) ?? f, added = newName.trim() ? [savePerson(f.id, { name: newName.trim(), role: '', who: '', alum: false, met: '', ask: '' })] : [], link = https(where) ? where.trim() : '';
    const id = saveDate(fresh, { kind, title: kind === 'deadline' ? '' : title.trim() || untitled, day, time: time || undefined, note: d?.note }, { zone: time ? zone : '', minutes: time ? length : 0, link, place: link ? '' : where.trim(), people: kind === 'deadline' ? [] : [...who, ...added] }, d?.id);
    close();
    const kept = datesOf(firm(f.id)!).find((x) => x.id === id);
    toast(kept && isOver(kept) ? 'Saved. It is over, so it is under Earlier.' : 'Saved. The first screen shows it too.', { label: 'Put it in my calendar', run: () => { const now = firm(f.id), x = now && datesOf(now).find((y) => y.id === id); if (now && x) void saveCalendar(`${now.name} ${x.kind}`, [eventOf(now, x)]); } });
  };
  return (
    <form class="stack" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <h2>{d ? 'Change this date' : 'Add a date'}</h2>
      <Choices<DateItem['kind']> label="What is it?" hideLabel options={KIND_WORDS} value={kind} onChange={(k) => setKind(k)} />
      <div class="pair tight"><DateInput label="Day" value={day ?? ''} onChange={setDay} problem={tried && !day ? (day === null ? 'Check the year.' : 'Pick a day.') : undefined} /><TextInput label="Time, if you know it" type="time" value={time} onInput={setTime} /></div>
      {time !== '' && <div class="pair tight"><Select label="Whose clock?" value={zone} options={zones.map((z) => ({ value: z, label: `${zoneName(z)}${z === deviceZone() ? ', like here' : ''}` }))} onChange={setZone} /><Select label="How long" value={String(length)} options={[...new Set([...LENGTHS, length])].sort((a, b) => a - b).map((m) => ({ value: String(m), label: lengthWords(m) }))} onChange={(m) => setMinutes(+m)} /></div>}
      {kind !== 'deadline' && <>
        {kind !== 'call' && <TextInput label="What they call it" value={title} max={80} placeholder={kind === 'interview' ? 'First round, superday' : untitled} onInput={setTitle} />}
        <fieldset><legend class="label">With whom</legend>{f.people.map((p) => <Check key={p.id} checked={who.includes(p.id)} onChange={(on) => setWho(on ? [...who, p.id] : who.filter((x) => x !== p.id))}>{p.name}{p.role && <span class="dim">, {p.role}</span>}</Check>)}
          <input class="input" aria-label={f.people.length ? 'Add someone new' : 'With whom'} placeholder={f.people.length ? 'Someone new' : 'Their name'} value={newName} maxLength={80} onInput={(e) => setNew(e.currentTarget.value)} /></fieldset>
        <TextInput label="Where, or the link to the call" value={where} max={2000} placeholder="Address, phone number or https://" onInput={setWhere} />
      </>}
      <div class="row dialog-actions"><Button kind="main" type="submit">Save</Button>{d ? <Button kind="danger" onClick={() => { const undo = removeDate(firm(f.id) ?? f, d.id); close(); toast('Date removed.', { label: 'Undo', run: undo }); }}>Remove</Button> : <Button onClick={close}>Cancel</Button>}</div>
    </form>
  );
}

// ------------------------------------------------------------------------------------------------ a person

export const editPerson = (f: Firm, p?: Person): Promise<string | undefined> => openDialog<string>(p ? 'Change this person' : 'Add someone', (close) => <PersonForm f={f} p={p} close={close} />);
function PersonForm({ f, p, close }: { f: Firm; p?: Person; close: (id?: string) => void }) {
  const [v, set] = useState<Omit<Person, 'id'>>(p ? { name: p.name, role: p.role, who: p.who, alum: p.alum, met: p.met, ask: p.ask } : { name: '', role: '', who: '', alum: false, met: '', ask: '' }), put = (x: Partial<typeof v>) => set({ ...v, ...x }), guess = whoFrom(v.role), [shown, show] = useState(false);
  // The box measures itself before the dialog is on the screen, so it is drawn once more when it is.
  useEffect(() => show(true), []);
  return (
    <form class="stack" onSubmit={(e) => { e.preventDefault(); if (v.name.trim()) close(savePerson(f.id, { ...v, name: v.name.trim(), role: v.role.trim(), met: v.met.trim() }, p?.id)); }}>
      <h2>{p ? 'Change this person' : `Someone at ${f.name}`}</h2>
      <TextInput label="Name" value={v.name} max={80} onInput={(name) => put({ name })} />
      <TextInput label="What they do there" value={v.role} max={80} placeholder="Analyst, vice president, recruiter" onInput={(role) => put({ role })} />
      {v.role.trim() !== '' && !guess && <Select<Who | ''> label="That is closest to" value={v.who} options={[{ value: '', label: 'Not sure' }, ...WHO.map((w) => ({ value: w.id, label: w.name }))]} onChange={(who) => put({ who })} />}
      <TextArea key={String(shown)} label="How you met" rows={2} value={v.met} max={600} placeholder="Career fair in October" onInput={(met) => put({ met })} />
      <Check checked={v.alum} onChange={(alum) => put({ alum })}>Went to my school</Check>
      <p class="dim small">Notes about people stay in your own storage. They are never part of a web search.</p>
      <div class="row dialog-actions"><Button kind="main" type="submit" disabled={!v.name.trim()}>Save</Button>{p ? <Button kind="danger" onClick={() => { const undo = removePerson(firm(f.id) ?? f, p.id); close(); toast(`${p.name} is off the list, with your notes.`, { label: 'Undo', run: undo }); }}>Remove</Button> : <Button onClick={() => close()}>Cancel</Button>}</div>
    </form>
  );
}
