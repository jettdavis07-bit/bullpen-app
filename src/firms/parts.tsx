/** Small pieces the firm screens share: text boxes that save as you type, links out, dates, and the calendar file. */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { dates } from '~/core/app';
import { list } from '~/core/fmt';
import { saveFile } from '~/core/platform';
import { back } from '~/core/router';
import { now, shortDay, weekday, type Day } from '~/core/time';
import { Button, IconButton, LinkButton, TextArea, TextInput } from '~/ui/controls';
import { toast } from '~/ui/dialogs';
import { useEvent, useSource } from '~/ui/hooks';
import { Icon } from '~/ui/Icon';
import { datesOf, firm, firmsSource, lengthOf, looseDates, type Firm, type FirmDate } from './data';
import { calendarFile, type CalendarEvent } from './ics';
import { https, site } from './links';
import { dateName, peopleOn, whenWords } from './order';
import { deviceZone } from './when';

/** One firm, redrawn when it changes. */
export function useFirm(id: string): Firm | null { useSource(firmsSource); useSource(dates); return firm(id); }

/** Text that saves shortly after the last letter, and at once when they leave the box. A change from another device shows up unless they are typing. */
export function useDraft(saved: string, save: (v: string) => void): { value: string; onInput(v: string): void; flush(): void } {
  const [value, set] = useState(saved), timer = useRef(0), dirty = useRef<string | null>(null), last = useRef(saved), put = useEvent(save);
  const flush = useEvent(() => { clearTimeout(timer.current); if (dirty.current != null) { const v = dirty.current; dirty.current = null; last.current = v.trim(); put(v); } });
  useEffect(() => { if (dirty.current == null && saved !== last.current) { last.current = saved; set(saved); } }, [saved]);
  useEffect(() => { addEventListener('pagehide', flush); return () => { removeEventListener('pagehide', flush); flush(); }; }, []);
  return { value, onInput: (v) => { set(v); dirty.current = v; clearTimeout(timer.current); timer.current = window.setTimeout(flush, 350); }, flush };
}
interface AutoProps { label: ComponentChildren; saved: string; save(v: string): void; placeholder?: string; note?: ComponentChildren; hideLabel?: boolean; rows?: number; max?: number; onValue?: (v: string) => void }
export function AutoArea({ saved, save, onValue, ...rest }: AutoProps) {
  const d = useDraft(saved, save);
  return <div onFocusOut={d.flush}><TextArea {...rest} value={d.value} onInput={(v) => { d.onInput(v); onValue?.(v); }} /></div>;
}
export function AutoLine({ saved, save, label, placeholder, max }: AutoProps) {
  const d = useDraft(saved, save);
  return <div onFocusOut={d.flush}><TextInput label={label} value={d.value} placeholder={placeholder} max={max} onInput={d.onInput} onEnter={d.flush} /></div>;
}

/** A link to another site, always with its name. Nothing is drawn for an address that is not https. */
export function Out({ url, children }: { url: string; children?: ComponentChildren }): JSX.Element | null {
  const href = https(url);
  return href ? <a class="out" href={href} target="_blank" rel="noopener noreferrer">{children ?? site(href)}<Icon name="open" size={14} /></a> : null;
}
export const Back = ({ to, children }: { to: string; children: ComponentChildren }) => <LinkButton onClick={() => back(to)}><Icon name="left" size={16} /> {children}</LinkButton>;

/** A heading over a thin black line, with one thing to do beside it. */
export function Part({ title, tool, children, id, note }: { title: ComponentChildren; tool?: ComponentChildren; children?: ComponentChildren; id?: string; note?: ComponentChildren }) {
  return <section class="part" id={id}><div class="topic-head"><div><h2>{title}</h2>{note && <p>{note}</p>}</div>{tool}</div>{children}</section>;
}

// ------------------------------------------------------------------------------------------------ dates

const REMIND = { interview: 60, call: 15, deadline: 900, other: 60 } as const;
/** What goes into a calendar: when, where and who. Notes about people stay here. */
export function eventOf(f: Firm, d: FirmDate): CalendarEvent {
  const who = peopleOn(f, d).map((p) => p.name).filter(Boolean), title = d.kind === 'deadline' ? d.title : d.kind === 'call' && who.length ? `${d.title || 'Call'} with ${list(who)}, ${f.name}` : `${d.title || 'Interview'} with ${f.name}`;
  return { id: d.id, title, day: d.day, time: d.time, zone: d.time ? d.zone || deviceZone() : undefined, minutes: lengthOf(d), place: d.place || (https(d.link) ? d.link : undefined), url: d.link, about: who.length && d.kind !== 'call' ? `With ${list(who)}.` : undefined, remind: REMIND[d.kind], version: d.version };
}
const fileName = (s: string): string => `${s.normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'dates'}.ics`;
export async function saveCalendar(name: string, events: CalendarEvent[]): Promise<void> {
  const r = await saveFile(fileName(name), calendarFile(events, now()));
  if (r === 'saved') toast(events.length === 1 ? 'Open the file, and your calendar will offer to add it.' : 'Open the file, and your calendar will offer to add them all.', undefined, 6000);
  else if (r === 'unavailable') toast('This view cannot save files, so the date has to be typed into your calendar.');
}
/** Every day still ahead, for one file. */
export const allEvents = (fs: readonly Firm[], from: Day): CalendarEvent[] => [...fs.flatMap((f) => datesOf(f).filter((d) => d.day >= from).map((d) => eventOf(f, d))), ...looseDates(fs).map((d) => ({ id: d.id, title: d.title + (d.firm ? ` with ${d.firm}` : ''), day: d.day, time: d.time, zone: d.time ? deviceZone() : undefined, remind: REMIND[d.kind] }))];

/** One day on a firm's page. */
export function DateRow({ f, d, onOpen, onEdit }: { f: Firm; d: FirmDate; onOpen?: () => void; onEdit: () => void }) {
  const who = d.kind === 'call' ? [] : peopleOn(f, d).map((p) => p.name), words = <><strong>{dateName(f, d)}</strong><small>{weekday(d.day)}, {shortDay(d.day)}{d.time ? `, ${whenWords(d, d.day).replace(/^today, /, '')}` : ''}{who.length ? `, with ${list(who)}` : ''}</small></>;
  return (
    <li class="firm-date">
      {onOpen ? <button type="button" class="firm-date-main" onClick={onOpen}>{words}</button> : <div class="firm-date-main plain">{words}</div>}
      <IconButton icon="calendar" label={`Put ${dateName(f, d).toLowerCase()} in my calendar`} onClick={() => void saveCalendar(`${f.name} ${d.kind}`, [eventOf(f, d)])} />
      <IconButton icon="pencil" label={`Change ${dateName(f, d).toLowerCase()}`} onClick={onEdit} />
    </li>
  );
}
export const NotHere = () => <div class="page narrow"><div class="stack"><h1>This firm is not on your list</h1><p class="soft">It may have been removed on another device.</p><div class="row"><Button kind="main" onClick={() => back('firms')}>Back to Firms</Button></div></div></div>;
