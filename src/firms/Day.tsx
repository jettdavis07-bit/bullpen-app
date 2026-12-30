/** The day of an interview. One calm page: when, where, who, the few things worth reading once more, and nothing new. */
import { useMemo, useState } from 'preact/hooks';
import { catalog, mind } from '~/core/app';
import { list } from '~/core/fmt';
import { go, router } from '~/core/router';
import { daysBetween, now, today, weekday, longDay } from '~/core/time';
import { begin, pick } from '~/practice/run';
import { Button, LinkButton } from '~/ui/controls';
import { useSource, useTick, useTitle } from '~/ui/hooks';
import { dayHere, datesOf, firms, firmsSource, isOver, lengthOf, opening, patchMore, saveTalk, setFirm, span, type Firm, type FirmDate } from './data';
import { editDate } from './forms';
import { https } from './links';
import { dateName, dayWords, peopleOn } from './order';
import { AutoArea, Back, NotHere, Out, Part, eventOf, saveCalendar, useFirm } from './parts';
import { Thanks, roleWords } from './Person';
import { askList } from './Prep';
import { easyOnes } from './likely';
import { builtOpening, pitchSource, stories } from './stories';
import { clockWords, soonWords } from './when';

export function Day() {
  const id = useSource(router).arg, all = useSource(firmsSource), f = all.find((x) => datesOf(x).some((d) => d.id === id)), d = f && datesOf(f).find((x) => x.id === id);
  useTitle(d && f ? dateName(f, d) : 'Firms');
  return f && d ? <DayPage key={d.id} f={f} d={d} /> : <NotHere />;
}

export function DayPage({ f: was, d: then, home }: { f: Firm; d: FirmDate; home?: boolean }) {
  const f = useFirm(was.id) ?? was, d = datesOf(f).find((x) => x.id === then.id) ?? then, [, redraw] = useState(0);
  useTick(20_000, true, () => redraw((n) => n + 1));
  const t = now(), over = isOver(d, t), away = daysBetween(today(), dayHere(d)), from = span(d).from, soon = d.time && !over ? (t >= from ? 'It is under way.' : soonWords(from, t)) : '', people = peopleOn(f, d);
  return (
    <div class="page narrow day">
      {home ? <LinkButton onClick={() => go('firms', 'all')}>All firms</LinkButton> : <Back to={`firm-${f.id}`}>{f.name}</Back>}
      <header class="day-head">
        <h1>{dateName(f, d)} at {f.name}</h1>
        <p class="day-when">{over ? <span>{away === 0 ? 'Earlier today.' : `${longDay(dayHere(d))}.`}</span> : <mark>{dayWords(dayHere(d), today()).replace(/^./, (c) => c.toUpperCase())}{away > 1 && away < 7 ? `, ${longDay(dayHere(d)).split(', ')[1]}` : ''}{d.time ? `, ${clockWords(d.day, d.time, d.zone)}` : ''}</mark>}{soon && <span>{soon.replace(/^./, (c) => c.toUpperCase())}{soon.endsWith('.') ? '' : '.'}</span>}</p>
        {!d.time && !over && <p class="soft">No time yet. <LinkButton onClick={() => editDate(f, d)}>Add it</LinkButton></p>}
        <dl class="day-facts">
          {!over && d.time && <div><dt>How long</dt><dd>{lengthWords(lengthOf(d))}</dd></div>}
          {!over && (d.place || https(d.link)) && <div><dt>Where</dt><dd>{https(d.link) ? <Out url={d.link}>Open the call</Out> : d.place}</dd></div>}
          {people.length > 0 && <div><dt>Who</dt><dd>{people.map((p, i) => <span key={p.id}>{i > 0 && (i === people.length - 1 ? ' and ' : ', ')}<LinkButton onClick={() => go('person', `${f.id}-${p.id}`)}>{p.name}</LinkButton>{roleWords(p) && `, ${roleWords(p)}`}</span>)}</dd></div>}
        </dl>
        <div class="row">{!over && <Button size="s" icon="calendar" onClick={() => void saveCalendar(`${f.name} ${d.kind}`, [eventOf(f, d)])}>Put it in my calendar</Button>}<Button size="s" icon="pencil" onClick={() => editDate(f, d)}>Change</Button></div>
      </header>
      {over ? <After f={f} d={d} /> : <Before f={f} d={d} today={away <= 0} />}
    </div>
  );
}
const lengthWords = (m: number): string => (m < 60 ? `${m} minutes` : m === 60 ? 'An hour' : `${Math.floor(m / 60)} hour${m >= 120 ? 's' : ''}${m % 60 ? ` ${m % 60} minutes` : ''}`);

function Before({ f, d, today: isToday }: { f: Firm; d: FirmDate; today: boolean }) {
  useSource(pitchSource);
  const first = useSource(opening), built = builtOpening(), easy = useMemo(() => easyOnes(catalog(), mind(), 10, d.id), [d.id]), asks = askList(f, d.kind === 'interview' ? 'interview' : 'call', d), told = stories().slice(0, 3), video = !!https(d.link);
  return (
    <>
      <p class="day-calm">{isToday ? 'Nothing new to learn today. Read this page once, warm up if you like, and go.' : `This page is for ${weekday(dayHere(d))}. It opens by itself that morning. You can get it ready now.`}</p>
      {built ? <Part title="Your opening" tool={<LinkButton onClick={() => go('stories', 'pitch-story')}>Change it</LinkButton>}><p class="day-opening">{built}</p></Part> : (
        <Part title="Your opening" note={first.text.trim() ? undefined : 'They will start with “tell me about yourself”. Four or five sentences: where you are from, what got you into finance, what you did about it, why you are here.'}>
          <AutoArea label="Your opening" hideLabel rows={4} max={3000} saved={first.text} placeholder="I grew up in ..." save={(text) => opening.set({ text: text.trim() })} note="The same words serve every firm, so this is kept once." />
        </Part>
      )}
      <Part title={`Why ${f.name}`} tool={<LinkButton onClick={() => go('prep', f.id)}>The whole prep sheet</LinkButton>}>
        <AutoArea label="Why this firm" hideLabel rows={3} max={3000} saved={f.why} placeholder="Two sentences that would not be true of the bank next door." save={(why) => setFirm(f.id, { why: why.trim() })} />
        {(f.facts.what || f.facts.deal1) && <ul class="day-facts-short">{(['what', 'deal1', 'deal2'] as const).flatMap((s) => (f.facts[s] ? [<li key={s}>{f.facts[s]!.text}</li>] : []))}</ul>}
      </Part>
      <Part title="Ask them"><ol class="asks">{asks.map((q) => <li key={q}>{q}</li>)}</ol></Part>
      {told.length > 0 && <Part title="Your stories"><ul class="story-list">{told.map((s) => <li key={s.id}><strong>{s.title}</strong>{s.shows.length > 0 && <p class="dim small">Shows {list(s.shows)}</p>}</li>)}</ul></Part>}
      {easy.length > 0 && <Part title="Warm up" note={`${easy.length === 1 ? 'One question' : `${easy.length === 10 ? 'Ten' : easy.length} questions`} you already get right. This is to hear yourself being right, and nothing else.`} tool={<Button size="s" onClick={() => begin({ title: 'Ones you know', lines: easy.map((e) => pick(e.item.item, { quick: e.quick })), back: `day-${d.id}` })}>Start</Button>} />}
      <Part title="Before you go in"><ul class="plain-list">{(video ? ['Open the link ten minutes early, and check the sound and the light.', 'Put this page where you can see it without looking away.', 'Have a glass of water and a pen.'] : d.place ? ['Know the way, and get there ten minutes early.', 'Take a pen, some paper and two copies of your resume.', 'Turn your phone off.'] : ['Have a pen, some paper and your resume in front of you.', 'Find a quiet place ten minutes early.']).map((x) => <li key={x}>{x}</li>)}<li>If you do not know something, say so, and say how you would work it out.</li></ul></Part>
    </>
  );
}

function After({ f, d }: { f: Firm; d: FirmDate }) {
  const people = peopleOn(f, d);
  return (
    <>
      <Part title="How did it go?" note="What did they ask? What do you wish you had said? Two lines now are worth more than a page next week.">
        <AutoArea label="How it went" hideLabel rows={5} max={8000} saved={d.after} placeholder="They asked about ..." save={(after) => { const now = firms().find((x) => x.id === f.id) ?? f; patchMore(now, d.id, { after: after.trim() }); }} note="Only you can see this." />
      </Part>
      {people.map((p) => { const talk = f.talks.find((t) => t.person === p.id && t.day === dayHere(d)); return <div key={p.id}><p class="thanks-for">To {p.name}</p><Thanks f={f} p={p} talk={talk ?? { id: '', person: p.id, day: dayHere(d), notes: '', asked: [], thanked: '' }} meeting="interview" save={(x) => { const { id, ...rest } = { ...(talk ?? { id: '', person: p.id, day: dayHere(d), notes: '', asked: [], thanked: '' as const }), ...x }; saveTalk(f.id, rest, id || undefined); }} /></div>; })}
      {!people.length && <p class="soft">Add who you met, and there is a thank-you note to copy for each of them. <LinkButton onClick={() => editDate(f, d)}>Add them</LinkButton></p>}
      <Part title="What happens next"><p class="soft empty-line">Write the next step on the firm’s page, so that this one does not have to stay in your head.</p><div class="row after-list"><Button onClick={() => go('firm', f.id)}>Open {f.name}</Button></div></Part>
    </>
  );
}
