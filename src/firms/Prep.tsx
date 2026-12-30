/** The prep sheet: one page about a firm, built to be read ten minutes before a call. */
import { useEffect, useState } from 'preact/hooks';
import { ai } from '~/core/ai';
import { catalog } from '~/core/app';
import type { CatalogItem } from '~/core/catalog';
import { list } from '~/core/fmt';
import { newSeed } from '~/core/rng';
import { go, router } from '~/core/router';
import { topicOf } from '~/core/skills';
import { now } from '~/core/time';
import { topicQuestions } from '~/practice/library';
import { begin, pick } from '~/practice/run';
import { Button, Check, Choices, LinkButton, TextArea, Waiting } from '~/ui/controls';
import { toast } from '~/ui/dialogs';
import { useLoad, useSource, useTick, useTitle } from '~/ui/hooks';
import { Icon } from '~/ui/Icon';
import { PenNote } from '~/ui/Pen';
import { Rich, words } from '~/ui/Rich';
import { questionsFor, whoIs, type Meeting } from './ask';
import { datesOf, isOver, saveAsks, saveFact, setFirm, span, type Firm, type FirmDate, type Slot } from './data';
import { editDate, editFirm, editPerson } from './forms';
import { PersonRow } from './Firm';
import { looks, startLook, stopLook } from './looking';
import { dropUnchecked, told } from './look';
import { dateName, firstName, peopleOn, whenWords } from './order';
import { AutoArea, Back, NotHere, Out, Part, useFirm } from './parts';
import { aboutYou, likely } from './likely';
import { stories, storiesSource } from './stories';
import { soonWords } from './when';
import { readWhy, whyQuestions } from './why';

export function PrepPage() {
  const f = useFirm(useSource(router).arg ?? '');
  useTitle(f ? `Prep sheet, ${f.name}` : 'Firms');
  return f ? <Sheet key={f.id} f={f} /> : <NotHere />;
}
/** What the next meeting is, or what it would be from where things stand. */
export const meetingOf = (f: Firm, d?: FirmDate): Meeting => (d ? (d.kind === 'interview' ? 'interview' : 'call') : f.stage === 'interviewing' || f.stage === 'offer' ? 'interview' : 'call');
export const nextMeeting = (f: Firm): FirmDate | undefined => datesOf(f).find((d) => !isOver(d) && (d.kind === 'interview' || d.kind === 'call'));
/** The five on the sheet: theirs once they have changed them, ours until then. */
export function askList(f: Firm, meeting: Meeting, d?: FirmDate): string[] {
  if (f.asks) return f.asks;
  const met = d && peopleOn(f, d).length ? peopleOn(f, d) : f.people.slice(0, 2);
  return questionsFor({ who: met.map(whoIs), alum: met.some((p) => p.alum), kind: f.kind, meeting, seed: f.id }).map((q) => q.ask);
}

function Sheet({ f }: { f: Firm }) {
  const next = nextMeeting(f), [chosen, choose] = useState<Meeting | null>(null), meeting = chosen ?? meetingOf(f, next), [, redraw] = useState(0);
  useTick(30_000, true, () => redraw((n) => n + 1));
  const soon = next ? soonWords(span(next).from, now()) : '', people = next && peopleOn(f, next).length ? peopleOn(f, next) : f.people;
  return (
    <div class="page narrow prep">
      <Back to={`firm-${f.id}`}>{f.name}</Back>
      <header class="prep-head"><h1>Prep sheet</h1>
        {next ? <p class="prep-when"><mark>{dateName(f, next)}, {whenWords(next)}{soon && next.time ? `, ${soon}` : ''}</mark>{next.kind === 'interview' && <> <LinkButton onClick={() => go('day', next.id)}>The page for that day</LinkButton></>}</p> : <p class="soft">No call or interview on the calendar yet. <LinkButton onClick={() => editDate(f, undefined, 'call')}>Add one</LinkButton></p>}
      </header>
      <Facts f={f} />
      <WhyThem f={f} />
      <Part title={next && peopleOn(f, next).length ? 'Who you are meeting' : 'Who you know there'} tool={<Button size="s" icon="plus" onClick={() => void editPerson(f)}>Add</Button>}>
        {people.length ? <ul class="prep-people">{people.map((p) => <li key={p.id}><ul class="skill-rows"><PersonRow f={f} p={p} /></ul>{p.met && <p class="soft">{p.met}</p>}{p.ask && <p><strong>Ask {firstName(p.name)}:</strong> {p.ask}</p>}</li>)}</ul> : <p class="soft empty-line">Nobody yet. Add a name and the questions below will fit who they are.</p>}
      </Part>
      <Asks f={f} meeting={meeting} d={next} />
      <TheyAsk f={f} meeting={meeting} choose={next ? undefined : choose} />
      <Stories />
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ facts

const HINT: Record<Slot, { label: string; hint: string }> = {
  what: { label: 'What they do', hint: 'Who hires them, for what, and in which industries. Their own site says so on the first page.' },
  deal1: { label: 'A deal', hint: 'Who bought whom, when, and which side they were on. Look on their site under Transactions, Deals or News.' },
  deal2: { label: 'Another deal', hint: 'One that you find interesting, so you can say why.' }, deal3: { label: 'Another deal', hint: 'One close to the group you want to join.' },
  news: { label: 'Something new', hint: 'A new office, a new partner, a change in their business.' },
};
function Facts({ f }: { f: Firm }) {
  useSource(ai);
  const look = useSource(looks).get(f.id), knows = useSource(told).yes, deals = (['deal1', 'deal2', 'deal3'] as Slot[]).filter((s) => f.facts[s]), free = (['deal1', 'deal2', 'deal3'] as Slot[]).find((s) => !f.facts[s]), [more, showMore] = useState<Slot | null>(null), unchecked = Object.values(f.facts).filter((x) => x.from === 'claude' && !x.checked).length;
  const can = ai.get() === 'ready' && ai.searches;
  const listed = [...deals, ...(more && !deals.includes(more) ? [more] : !deals.length ? (['deal1'] as Slot[]) : [])];
  return (
    <>
      <Part title="What they do" tool={can && (look?.busy ? <Button size="s" icon="stop" onClick={() => stopLook(f.id)}>Stop</Button> : <Button size="s" icon="search" onClick={() => startLook(f.id, f.name)}>{unchecked || f.found ? 'Look again' : 'Look them up'}</Button>)}>
        {can && !knows && !look && <p class="dim small told">Looking them up sends the name of the firm to a web search by Claude. Nothing about you or the people you know goes with it.</p>}
        {look?.busy && <p class="look-now" role="status">Looking up {f.name}{look.far ? `. So far: ${look.far}.` : '. This can take a minute.'}<span class="btn-dots" aria-hidden="true"><i /><i /><i /></span></p>}
        {look?.say && !look.busy && <p class="look-say" role="status">{look.say}</p>}
        {f.found && !look?.busy && <p class="soft small found-firm">The search found: {f.found}. {unchecked > 0 && <LinkButton onClick={() => { const undo = dropUnchecked(f); toast('Taken out.', { label: 'Undo', run: undo }); }}>That is another firm</LinkButton>}</p>}
        <FactBox key="what" f={f} slot="what" />
      </Part>
      <Part title="Deals to know" tool={deals.length > 0 && free && !more && <LinkButton onClick={() => showMore(free)}>Add one</LinkButton>} note={!deals.length && !look?.busy ? 'Two is enough. Know who, when, which side, and why it made sense.' : undefined}>
        <div class="facts-list">{listed.map((s) => <FactBox key={s} f={f} slot={s} />)}</div>
      </Part>
      {f.facts.news && <Part title="Worth mentioning"><FactBox f={f} slot="news" /></Part>}
    </>
  );
}

function FactBox({ f, slot }: { f: Firm; slot: Slot }) {
  // A box that starts blank stays a box until they press Done, so the page does not jump while they type.
  const x = f.facts[slot], [box, edit] = useState<'no' | 'blank' | 'yes'>(x ? 'no' : 'blank'), h = HINT[slot];
  useEffect(() => { if (!x) edit('blank'); }, [!x]);
  if (!x || box === 'yes' || (box === 'blank' && x.from === 'you')) return (
    <div class="fact-edit">
      <AutoArea label={h.label} hideLabel rows={2} max={600} saved={x?.text ?? ''} placeholder={h.hint} save={(t) => saveFact(f.id, slot, t.trim() ? { text: t, url: x?.url ?? '', from: 'you', checked: true } : null)} />
      {x && <div class="row"><Button size="s" onClick={() => edit('no')}>Done</Button></div>}
    </div>
  );
  return (
    <div class="fact">
      <p>{x.text}</p>
      <div class="fact-foot">
        {x.from === 'claude' && <Check checked={x.checked} onChange={(checked) => saveFact(f.id, slot, { ...x, checked })}>{x.checked ? 'Checked' : x.url ? 'I read the page and this is right' : 'I looked this up and it is right'}</Check>}
        <Out url={x.url} />
        <LinkButton onClick={() => edit('yes')}>Change</LinkButton>
      </div>
      {x.from === 'claude' && !x.checked && !x.url && <p class="dim small">No page came with this one. Find it yourself before you say it.</p>}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ why them

function WhyThem({ f }: { f: Firm }) {
  const [text, set] = useState(f.why), [n, next] = useState(0), qs = whyQuestions(f), r = readWhy(text, f);
  return (
    <Part title="Why them, in your words" note={text.trim() ? undefined : 'They will ask. Two or three sentences that would not be true of the bank next door.'}>
      <div class="why">
        <p class="why-q"><span>{qs[n % qs.length]}</span> <LinkButton onClick={() => next(n + 1)}>Another question</LinkButton></p>
        <AutoArea label="Why this firm" hideLabel rows={4} max={3000} saved={f.why} placeholder="Start by answering the question above, as if a friend had asked." save={(why) => setFirm(f.id, { why: why.trim() })} onValue={set} />
        {r.notes.map((x) => <div key={x.note} class="why-note"><span>“{x.words}”</span><PenNote text={x.note} /></div>)}
        {r.whole && <PenNote text={r.whole} />}
        {r.seconds >= 10 && <p class="dim small">{r.seconds > 75 ? `About ${Math.round(r.seconds / 15) * 15} seconds out loud. Under a minute is better.` : `About ${Math.round(r.seconds / 5) * 5} seconds out loud.`}</p>}
      </div>
    </Part>
  );
}

// ------------------------------------------------------------------------------------------------ questions both ways

function Asks({ f, meeting, d }: { f: Firm; meeting: Meeting; d?: FirmDate }) {
  const [editing, edit] = useState(false), xs = askList(f, meeting, d), who = d && peopleOn(f, d).length ? peopleOn(f, d) : f.people.slice(0, 2);
  const others = () => { const was = f.asks; saveAsks(f.id, questionsFor({ who: who.map(whoIs), alum: who.some((p) => p.alum), kind: f.kind, meeting, seed: newSeed(), skip: new Set(xs) }).map((q) => q.ask)); toast('Five others.', { label: 'Undo', run: () => saveAsks(f.id, was) }); };
  return (
    <Part title="Ask them" tool={<span class="row"><LinkButton onClick={() => edit(!editing)}>{editing ? 'Done' : 'Change these'}</LinkButton>{!editing && <LinkButton onClick={others}>Five others</LinkButton>}</span>}>
      {editing ? <EditAsks f={f} xs={xs} /> : <ol class="asks">{xs.map((q) => <li key={q}>{q}</li>)}</ol>}
    </Part>
  );
}
function EditAsks({ f, xs }: { f: Firm; xs: string[] }) {
  const [text, set] = useState(xs.join('\n'));
  return <div class="stack"><TextArea label="Your questions" hideLabel rows={6} value={text} max={3000} onInput={(v) => { set(v); const lines = v.split('\n').map((l) => l.trim()).filter(Boolean); saveAsks(f.id, lines.length ? lines.slice(0, 12) : null); }} note="One question to a line." />{f.asks && <LinkButton onClick={() => { saveAsks(f.id, null); set(askList({ ...f, asks: null }, 'call').join('\n')); }}>Start over from ours</LinkButton>}</div>;
}

function TheyAsk({ f, meeting, choose }: { f: Firm; meeting: Meeting; choose?: (m: Meeting) => void }) {
  const qs = likely(catalog(), f.kind, meeting), you = qs.filter(aboutYou), tech = qs.filter((q) => !aboutYou(q));
  return (
    <Part title="They may ask you" tool={qs.length > 0 && <Button size="s" onClick={() => begin({ title: `Before ${f.name}`, lines: qs.map((q) => pick(q.item)), back: `prep-${f.id}` })}>{qs.length === 1 ? 'Practice it' : qs.length === 2 ? 'Practice both' : `Practice all ${qs.length}`}</Button>}>
      {choose && <div class="part-pick"><Choices label="Getting ready for" options={[{ value: 'call', label: 'A call' }, { value: 'interview', label: 'An interview' }]} value={meeting} onChange={choose} /></div>}
      {!qs.length && <p class="soft empty-line">There are no questions of this kind in the bank yet. Say out loud why you want this job and walk through your resume in 90 seconds: those two come up every time.</p>}
      {tech.length > 0 && you.length > 0 && <h3 class="prep-h">About you</h3>}
      <QList qs={you} f={f} />
      {tech.length > 0 && <h3 class="prep-h">About finance</h3>}
      <QList qs={tech} f={f} />
      {!f.kind && qs.length > 0 && <p class="soft after-list"><LinkButton onClick={() => editFirm(f)}>Say what kind of firm this is</LinkButton> and the questions will fit it better.</p>}
    </Part>
  );
}
const QList = ({ qs, f }: { qs: CatalogItem[]; f: Firm }) => (qs.length ? <ul class="q-list">{qs.map((q) => <Question key={q.item} q={q} back={`prep-${f.id}`} />)}</ul> : null);
export function Question({ q, back }: { q: CatalogItem; back: string }) {
  const [open, set] = useState(false);
  return (
    <li><details onToggle={(e) => set(e.currentTarget.open)}>
      <summary><span><Rich text={q.name} line /></span><Icon name="down" size={18} /></summary>
      {open && <Answer q={q} back={back} />}
    </details></li>
  );
}
function Answer({ q, back }: { q: CatalogItem; back: string }) {
  const { value, error, again } = useLoad(async () => (await topicQuestions(topicOf(q.skills[0]))).find((x) => `q:${x.id}` === q.item) ?? null, [q.item]), yours = aboutYou(q);
  if (error) return <div class="q-body"><p class="soft">This answer did not load.</p><div class="row"><Button size="s" onClick={again}>Try again</Button></div></div>;
  if (value === undefined) return <div class="q-body"><Waiting /></div>;
  return (
    <div class="q-body">
      {value ? <>{yours && <p class="dim small">How one person might answer. Yours has to be true for you.</p>}<p class="q-short">{words(value.short)}</p>{value.trap && <aside class="call call-trap"><strong class="call-head">Watch out</strong><Rich text={value.trap} /></aside>}</> : <p class="soft">This question has changed. Practice it to see the newest answer.</p>}
      <div class="row"><Button size="s" onClick={() => begin({ title: 'One question', lines: [pick(q.item)], back })}>Answer this one</Button></div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ stories

export function Stories() {
  useSource(storiesSource);
  const xs = stories();
  return (
    <Part title="Your stories" tool={<LinkButton onClick={() => (xs.length ? go('stories', 'practice') : go('stories'))}>{xs.length ? 'Practice them' : 'Write one'}</LinkButton>}>
      {xs.length ? <ul class="story-list">{xs.slice(0, 8).map((s) => <li key={s.id}><strong>{s.title}</strong>{s.line && <p class="soft">{s.line}</p>}{s.shows.length > 0 && <p class="dim small">Shows {list(s.shows)}</p>}</li>)}</ul> : <p class="soft empty-line">The true stories you write under Interviews show up here, so you can pick one before you walk in.</p>}
    </Part>
  );
}
