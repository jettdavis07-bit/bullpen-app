/** One firm: where things stand, what happens next, the days, the people, and the way to its prep sheet. */
import { useState } from 'preact/hooks';
import { list, many } from '~/core/fmt';
import { go, router } from '~/core/router';
import { addDays, noon, shortDay, today, weekday, type Day } from '~/core/time';
import { Button, Choices, DateInput, LinkButton, Menu, TextInput } from '~/ui/controls';
import { toast } from '~/ui/dialogs';
import { useSource, useTitle } from '~/ui/hooks';
import { Icon } from '~/ui/Icon';
import { whoIs, WHO } from './ask';
import { datesOf, isOver, kindName, removeDate, removeFirm, setFirm, STAGES, type Firm, type FirmDate, type Person, type Stage } from './data';
import { editDate, editFirm, editPerson } from './forms';
import { https } from './links';
import { AutoLine, Back, DateRow, NotHere, Out, Part, eventOf, saveCalendar, useFirm } from './parts';

/** Steps that usually come next, to press and not type. */
const STEPS: Record<Stage, string[]> = {
  looking: ['Read about them', 'Find someone to talk to', 'Apply'], applied: ['Write to someone there', 'Prepare for a first call'], talking: ['Ask for a call', 'Send a thank-you note', 'Apply'],
  interviewing: ['Read the prep sheet', 'Practice their questions', 'Send thank-you notes'], offer: ['Call them back', 'Ask when they need an answer'], closed: [],
};
/** Monday, or the one after when today is Monday. */
const monday = (from: Day): Day => addDays(from, ((8 - noon(from).getDay()) % 7) || 7);

export function FirmPage() {
  const f = useFirm(useSource(router).arg ?? '');
  useTitle(f?.name ?? 'Firms');
  return f ? <One f={f} /> : <NotHere />;
}

function One({ f }: { f: Firm }) {
  const days = datesOf(f), ahead = days.filter((d) => !isOver(d)), past = days.filter((d) => isOver(d)).reverse(), about = [f.city, f.group, kindName(f.kind)].filter(Boolean).join(', '), job = [f.role, f.term].filter(Boolean).join(', ');
  const remove = () => { const undo = removeFirm(f.id); go('firms', undefined, { replace: true }); toast(`${f.name} is off your list.`, { label: 'Undo', run: undo }); };
  const stage = (s: Stage) => {
    setFirm(f.id, { stage: s });
    if (s === 'closed' && ahead.length) toast(`Closed. ${ahead.length === 1 ? 'One date is' : `${ahead.length} dates are`} still ahead.`, { label: ahead.length === 1 ? 'Take it off' : 'Take them off', run: () => ahead.forEach((d) => removeDate(f, d.id)) });
  };
  return (
    <div class="page narrow firm">
      <Back to="firms">Firms</Back>
      <header class="firm-head">
        <div class="spread"><h1>{f.name}</h1><Menu label="More about this firm" items={[{ label: 'Change name, city and more', icon: 'pencil', onClick: () => editFirm(f) }, ahead.length > 0 && { label: 'Dates for my calendar', icon: 'calendar', onClick: () => void saveCalendar(f.name, ahead.map((d) => eventOf(f, d))) }, { label: 'Remove this firm', icon: 'trash', danger: true, onClick: remove }]} /></div>
        {about ? <p class="soft">{about}</p> : <p><LinkButton onClick={() => editFirm(f)}>Add the city and the kind of firm</LinkButton></p>}
        {(job || https(f.url)) && <p class="soft">{job}{job && https(f.url) ? '. ' : ''}<Out url={f.url} /></p>}
      </header>
      <Choices label="Where things stand" wrap options={STAGES.map((s) => ({ value: s.id, label: s.name }))} value={f.stage} onChange={stage} />
      <section class="firm-prep"><div><strong>Prep sheet</strong><p class="soft">{filled(f)}</p></div><Button kind="main" icon="book" onClick={() => go('prep', f.id)}>Open it</Button></section>
      <NextStep key={f.id} f={f} />
      <Part title="Dates" tool={<Button size="s" icon="plus" onClick={() => editDate(f)}>Add a date</Button>}>
        {ahead.length ? <ul class="skill-rows">{ahead.map((d) => <DateRow key={d.id} f={f} d={d} onOpen={openerOf(f, d)} onEdit={() => editDate(f, d)} />)}</ul> : <p class="soft empty-line">Interviews, calls and deadlines go here. They show on the first screen too, and each one can go into your calendar.</p>}
        {past.length > 0 && <details class="closed"><summary><span>Earlier</span><Icon name="down" size={18} /></summary><ul class="skill-rows">{past.map((d) => <DateRow key={d.id} f={f} d={d} onOpen={openerOf(f, d)} onEdit={() => editDate(f, d)} />)}</ul></details>}
      </Part>
      <Part title="People" tool={<Button size="s" icon="plus" onClick={() => void editPerson(f).then((id) => { if (id) go('person', `${f.id}-${id}`); })}>Add someone</Button>}>
        {f.people.length ? <ul class="skill-rows">{f.people.map((p) => <PersonRow key={p.id} f={f} p={p} />)}</ul> : <p class="soft empty-line">Everyone you have talked to or want to talk to there. Each person gets questions worth asking them, and room for what they said.</p>}
      </Part>
      {f.rows.size > 0 && <FromList f={f} />}
    </div>
  );
}

/** Where pressing a day leads: the day of an interview, the person on a call, or the prep sheet. */
export function openerOf(f: Firm, d: FirmDate): () => void {
  if (d.kind === 'interview') return () => go('day', d.id);
  if (d.kind === 'call' && d.people.length === 1 && f.people.some((p) => p.id === d.people[0])) return () => go('person', `${f.id}-${d.people[0]}`);
  return () => go('prep', f.id);
}

/** What is on the sheet already, and what is still blank. */
export function filled(f: Firm): string {
  const deals = (['deal1', 'deal2', 'deal3'] as const).filter((s) => f.facts[s]).length, has = [f.facts.what && 'what they do', deals && many(deals, 'deal'), f.why.trim() && 'why them'].filter((x): x is string => !!x), blank = [!f.facts.what && 'what they do', !deals && 'a deal or two', !f.why.trim() && 'why them'].filter((x): x is string => !!x);
  return has.length ? `It has ${list(has)}.${blank.length ? ` Still blank: ${list(blank)}.` : ''}` : 'One page to read before a call: what they do, their deals, why them, and questions both ways.';
}

function NextStep({ f }: { f: Firm }) {
  const t = today(), quick: [string, Day][] = [['Today', t], ['Tomorrow', addDays(t, 1)], [weekday(monday(t)), monday(t)]];
  const done = () => { const was = { next: f.next, nextOn: f.nextOn }; setFirm(f.id, { next: '', nextOn: '' }); toast('Done.', { label: 'Undo', run: () => setFirm(f.id, was) }); };
  return (
    <Part title="What happens next" tool={(f.next || f.nextOn) && <Button size="s" icon="check" onClick={done}>Done</Button>}>
      <div class="next-step"><AutoLine label="The next step" saved={f.next} max={160} placeholder="One small thing" save={(next) => setFirm(f.id, { next: next.trim() })} />{(f.next || f.nextOn) && <DateInput label="On" value={f.nextOn} onChange={(nextOn) => { if (nextOn !== null) setFirm(f.id, { nextOn }); }} />}</div>
      {!f.next && STEPS[f.stage].length > 0 && <div class="row chips">{STEPS[f.stage].map((s) => <Button key={s} size="s" onClick={() => setFirm(f.id, { next: s })}>{s}</Button>)}</div>}
      {f.next && !f.nextOn && <div class="row chips">{quick.map(([label, d]) => <Button key={label} size="s" onClick={() => setFirm(f.id, { nextOn: d })}>{label}</Button>)}</div>}
    </Part>
  );
}

export function PersonRow({ f, p }: { f: Firm; p: Person }) {
  const talk = f.talks.find((t) => t.person === p.id && t.notes.trim()), who = p.role || (p.who ? WHO.find((w) => w.id === whoIs(p))!.name : '');
  return (
    <li><button type="button" class="skill-row" onClick={() => go('person', `${f.id}-${p.id}`)}>
      <span><strong>{p.name}</strong><small>{[who, p.alum && 'went to your school', talk && (talk.day === today() ? 'talked today' : `talked on ${shortDay(talk.day).replace(' ', '\u00a0')}`)].filter(Boolean).join(', ') || p.met.slice(0, 90)}</small></span>
      <Icon name="right" />
    </button></li>
  );
}

/** What the imported list said, as it said it. */
function FromList({ f }: { f: Firm }) {
  const [open, set] = useState(false), SHOWN: [string, string][] = [['role', 'Role'], ['term', 'Term'], ['deadline', 'Deadline'], ['status', 'Status'], ['source', 'Found on'], ['found', 'Found'], ['notes', 'Notes']];
  return (
    <details class="closed" open={open} onToggle={(e) => set(e.currentTarget.open)}>
      <summary><span>From your list{f.rows.size > 1 ? `, ${f.rows.size} openings` : ''}</span><Icon name="down" size={18} /></summary>
      {[...f.rows].map(([k, r]) => <dl key={k} class="from-list">{SHOWN.filter(([c]) => r[c]).map(([c, name]) => <div key={c}><dt>{name}</dt><dd>{r[c]}</dd></div>)}{r.url && https(r.url) && <div><dt>Link</dt><dd><Out url={r.url} /></dd></div>}</dl>)}
    </details>
  );
}
