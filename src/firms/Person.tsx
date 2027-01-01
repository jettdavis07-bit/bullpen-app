/** One person at a firm: what to ask them, room for what they say while they say it, and a thank-you note to copy afterwards. */
import { useRef, useState } from 'preact/hooks';
import { me } from '~/core/app';
import { copyText } from '~/core/platform';
import { newSeed } from '~/core/rng';
import { router } from '~/core/router';
import { now, shortDay, today, weekday } from '~/core/time';
import { Button, Check, IconButton, LinkButton } from '~/ui/controls';
import { toast } from '~/ui/dialogs';
import { useSource, useTick, useTitle } from '~/ui/hooks';
import { Icon } from '~/ui/Icon';
import { questionsFor, whoFrom, whoIs, WHO } from './ask';
import { datesOf, firm, isOver, mergeDayTalks, removeTalk, savePerson, saveTalk, span, type Firm, type Person, type Talk } from './data';
import { editDate, editPerson } from './forms';
import { blanks, thanks, WAYS } from './note';
import { dateName, firstName, whenWords } from './order';
import { AutoArea, Back, NotHere, Part, useFirm } from './parts';
import { soonWords } from './when';

export function PersonPage() {
  const [firmId, personId] = (useSource(router).arg ?? '').split('-'), f = useFirm(firmId), p = f?.people.find((x) => x.id === personId);
  useTitle(p?.name || f?.name || 'Firms');
  if (!f) return <NotHere />;
  return p ? <One key={p.id} f={f} p={p} /> : <div class="page narrow stack"><Back to={`firm-${f.id}`}>{f.name}</Back><h1>This person is not on your list</h1></div>;
}

/** The conversation being written down now: today's, or a new one as soon as there is something to keep. */
const FRESH = (person: string): Omit<Talk, 'id'> => ({ person, day: today(), notes: '', asked: [], thanked: '' });

function One({ f, p }: { f: Firm; p: Person }) {
  const day = today(), mine = f.talks.filter((t) => t.person === p.id), same = mine.filter((t) => t.day === day), current = mergeDayTalks(same)[0], earlier = mergeDayTalks(mine.filter((t) => t.day !== day && (t.notes.trim() || t.asked.length))), [turn, swap] = useState(0), [, redraw] = useState(0);
  useTick(30_000, true, () => redraw((n) => n + 1));
  // Every save starts from what is stored right now (merging any split same-day talks), so a tick and a note from different devices stay in one conversation.
  const started = useRef('');
  const storedAll = () => { const all = (firm(f.id) ?? f).talks.filter((t) => t.person === p.id && t.day === day); if (!all.length && started.current) { const hit = (firm(f.id) ?? f).talks.find((t) => t.id === started.current); return hit ? [hit] : []; } return all; };
  const stored = () => mergeDayTalks(storedAll())[0];
  const save = (x: Partial<Talk>) => {
    const all = storedAll(), { id, ...was } = mergeDayTalks(all)[0] ?? { ...FRESH(p.id), id: '' };
    const keepId = id || started.current || undefined;
    started.current = saveTalk(f.id, { ...was, ...x }, keepId);
    for (const dup of all) if (dup.id !== started.current) removeTalk(f.id, dup.id);
  };
  const tick = (q: string, on: boolean) => { const had = (stored()?.asked ?? []).filter((x) => x !== q); save({ asked: on ? [...had, q] : had }); };
  const call = datesOf(f).find((d) => d.people.includes(p.id) && !isOver(d)), soon = call?.time ? soonWords(span(call).from, now()) : '', asked = current?.asked ?? [], before = new Set(earlier.flatMap((t) => t.asked));
  const qs = [...new Set([...asked, ...questionsFor({ who: [whoIs(p)], alum: p.alum, kind: f.kind, meeting: 'call', seed: `${p.id}${turn}`, skip: before }).map((q) => q.ask)])].slice(0, Math.max(5, asked.length)), known = p.role || (p.who && WHO.find((w) => w.id === p.who)!.name), last = current?.notes.trim() || current?.asked.length ? current : earlier[0];
  return (
    <div class="page narrow person">
      <Back to={`firm-${f.id}`}>{f.name}</Back>
      <header class="prep-head">
        <div class="spread"><h1>{p.name}</h1><IconButton icon="pencil" label={`Change ${firstName(p.name)}’s details`} onClick={() => void editPerson(f, p)} /></div>
        <p class="soft">{known ? <>{known} at {f.name}{p.alum ? ', went to your school' : ''}</> : <LinkButton onClick={() => void editPerson(f, p)}>Say what they do there</LinkButton>}{!known && ', and the questions will fit them.'}</p>
        {p.met && <p class="soft">{p.met}</p>}
        {call ? <p class="prep-when"><mark>{dateName(f, call)}, {whenWords(call)}{soon ? `, ${soon}` : ''}</mark></p> : <p><LinkButton onClick={() => editDate(f, undefined, 'call', [p.id])}>Put a call on the calendar</LinkButton></p>}
      </header>
      {p.ask.trim() && <p class="ask-now"><mark>You wanted to ask:</mark> {p.ask}</p>}
      <Part title={`Ask ${firstName(p.name)}`} note="Tick the ones you ask." tool={<LinkButton onClick={() => swap(turn + 1)}>Other questions</LinkButton>}>
        <div class="ask-list">{qs.map((q) => <Check key={q} checked={asked.includes(q)} onChange={(on) => tick(q, on)}>{q}</Check>)}</div>
      </Part>
      <Part title="What they say">
        <AutoArea label="Notes" hideLabel rows={5} max={12_000} saved={current?.notes ?? ''} placeholder="A few words are enough. A name, a deal, a piece of advice." save={(notes) => { if (notes.trim() || current) save({ notes: notes.trimEnd() }); }} note="Saved as you type. Only you can see this, and it is never part of a web search." />
      </Part>
      <Thanks f={f} p={p} talk={last} save={save} />
      <Part title="Next time">
        <AutoArea label={`What to ask ${firstName(p.name)} next time`} hideLabel rows={2} max={1000} saved={p.ask} placeholder="How did the deal they mentioned turn out?" save={(ask) => { const { id, ...rest } = p; savePerson(f.id, { ...rest, ask: ask.trim() }, id); }} />
      </Part>
      {earlier.length > 0 && <details class="closed"><summary><span>Earlier talks</span><Icon name="down" size={18} /></summary>{earlier.map((t) => <div key={t.id} class="talk"><h3>{weekday(t.day)}, {shortDay(t.day)}</h3>{t.notes.split('\n').filter(Boolean).map((l, i) => <p key={i}>{l}</p>)}{t.asked.length > 0 && <p class="soft small">You asked: {t.asked.join(' ')}</p>}</div>)}</details>}
    </div>
  );
}

/** The note fills in as they type two short things. It is copied, never sent. */
export function Thanks({ f, p, talk, save, meeting = 'call' }: { f: Firm; p: Person; talk?: Talk; save?: (x: Partial<Talk>) => void; meeting?: 'call' | 'interview' }) {
  const [open, show] = useState(false), [said, setSaid] = useState(''), [will, setWill] = useState(''), [way, setWay] = useState(() => newSeed() % WAYS), from = me.get().name;
  if (!open) return <Part title="A thank-you note" tool={<Button size="s" icon="pencil" onClick={() => show(true)}>Write it</Button>} note={talk?.thanked ? `Copied on ${shortDay(talk.thanked)}.` : 'Best on the same day. It takes two short answers.'} />;
  const note = thanks({ to: p.name, from, day: talk?.day ?? today(), today: today(), meeting, said, will, way }), left = blanks(note);
  const copy = async () => { if (await copyText(note)) { save?.({ thanked: today() }); toast('Copied. Paste it into your email and send it yourself.'); } else toast('Copying is blocked here. Select the note and copy it by hand.'); };
  return (
    <Part title="A thank-you note" tool={<LinkButton onClick={() => setWay(way + 1)}>Another way to say it</LinkButton>}>
      <div class="stack">
        <label class="field"><span class="label">What you said about ...</span><input class="input" value={said} maxLength={200} placeholder="checking the cash first" onInput={(e) => setSaid(e.currentTarget.value)} /></label>
        <label class="field"><span class="label">I am going to ... (you can skip this)</span><input class="input" value={will} maxLength={200} placeholder="read the filing you mentioned" onInput={(e) => setWill(e.currentTarget.value)} /></label>
        <div class="note-paper">{note.split('\n\n').map((para, i) => <p key={i}>{para.split(/(\[[^\]]+\])/).map((x, j) => (x.startsWith('[') ? <b key={j} class="blue">{x}</b> : x.split('\n').flatMap((l, k) => (k ? [<br key={`${j}.${k}`} />, l] : [l]))))}</p>)}</div>
        <div class="row"><Button kind="main" icon="copy" onClick={() => void copy()}>Copy the note</Button>{left.length > 0 && <span class="soft small">Still to fill in: {left.join(', ')}</span>}</div>
        <p class="dim small">Bullpen does not send anything. Copy it, read it once more, and send it from your own email.{f.people.length > 1 ? ' Write to each person separately.' : ''}</p>
      </div>
    </Part>
  );
}
export const roleWords = (p: Person): string => p.role || (p.who || whoFrom(p.role) ? WHO.find((w) => w.id === whoIs(p))!.name : '');
