/** A superday: the schedule on paper, the breaks between interviews, the room where they decide, and the call afterwards. */
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ai, askClaude } from '~/core/ai';
import { award, me, toys } from '~/core/app';
import { CAST, FIRM } from '~/core/cast';
import type { CastId } from '~/core/exercise';
import { clock, list, many } from '~/core/fmt';
import { framed } from '~/core/platform';
import { newId } from '~/core/rng';
import { go, router } from '~/core/router';
import { slug } from '~/core/skills';
import { dayOf, inDays, longDay, near, noon, now, shortDay, timeOfDay } from '~/core/time';
import { speaker } from '~/core/voice';
import { Glass } from '~/lucite/Glass';
import { topicQuestions } from '~/practice/library';
import { Button, Choices, IconButton, LinkButton, Waiting } from '~/ui/controls';
import { askFirst } from '~/ui/dialogs';
import { Face } from '~/ui/Face';
import { useLoad, usePhone, useSource, useStill, useTick, useTitle } from '~/ui/hooks';
import { Icon } from '~/ui/Icon';
import { PenMark } from '~/ui/Pen';
import { unhush } from './aloud';
import { allDays, canDecide, closing, COVERS, dayToy, days, decisionAt, LENGTHS, newDay, OFFER_WORDS, openDay, outcome, phoneCall, readTalk, retime, seatPlan, seats, talkPrompt, toyId, verdictOf, workFrom, worksAsTalk, written, type Dated, type Length, type Seat, type Spoken } from './day';
import type { Call } from './decide';
import { MANNER } from './lines';
import { carryOn } from './parts';
import { Report } from './Report';
import type { Work } from './findings';
import { unmarked } from './self';
import { fileLive, speaks } from './start';
import { live, newTape, past, pastOnes, planFor, tapes } from './tape';
import type { Tape } from './types';

export function Superday() {
  const { arg } = useSource(router);
  useSource(days); useSource(past);
  const day = (arg && allDays().find((d) => d.id === arg)) || openDay(), [reading, read] = useState<string | null>(null);
  useTitle('Superday');
  // An interview is read, and marked, without leaving the day.
  if (day && reading) {
    const back = () => { read(null); scrollTo(0, 0); };
    return <Report key={reading} id={reading} back={`superday-${day.id}`} top={<LinkButton onClick={back}><Icon name="left" size={16} />Back to your superday</LinkButton>} after={<div class="row section"><Button kind="main" onClick={back}>Back to your superday</Button></div>} />;
  }
  return (
    <div class="sd on-field">
      <header class="sd-top"><IconButton icon="close" label={day && !day.decided ? 'Stop for now' : 'Back to Interviews'} onClick={() => go('interviews')} /><span>Superday</span></header>
      {!day ? <Setup /> : day.decided ? <TheCall day={day} onRead={read} /> : <Going key={day.id} day={day} onRead={read} />}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ before it starts

function Setup() {
  const [length, set] = useState<Length>('short'), been = allDays(), plan = useMemo(() => newDay(length, now(), { been: been.length > 0 }), [length]);
  const start = () => { const id = newId('sd'); days.put(id, newDay(length, now(), { seed: plan.seed, been: been.length > 0 })); scrollTo(0, 0); };
  return (
    <div class="sd-in">
      <div class="sd-words">
        <h1>One day, all four of them.</h1>
        <p>A superday is the last round. You meet everyone in a row, they compare notes, and they decide the same day. This one works the same way, and it ends with a call.</p>
        <Choices label="How long" options={(Object.keys(LENGTHS) as Length[]).map((v) => ({ value: v, label: LENGTHS[v].name, note: LENGTHS[v].note }))} value={length} onChange={(v) => set(v)} />
        <p class="sd-small">{LENGTHS[length].line} You can stop after any of them and pick it up another day.</p>
        <div class="row"><Button kind="main" size="l" onClick={start}>Start the day</Button></div>
        {been.length > 0 && (
          <div class="sd-past">
            <h2>Days you have done</h2>
            <ul>{been.filter((d) => d.decided).slice(0, 6).map((d) => <li key={d.id}><button type="button" class="link" onClick={() => go('superday', d.id)}>{shortDay(dayOf(d.at))}</button><span>{OFFER_WORDS[d.offer ?? 'no'].short}</span></li>)}</ul>
          </div>
        )}
      </div>
      <Paper length={length} rows={plan.order.map((who, i) => ({ who, at: plan.times[i], state: 'later' as const, kept: null }))} end={decisionAt(plan)} />
    </div>
  );
}

/** The schedule, the way it would be handed over in reception. */
function Paper({ rows, end, length, over }: { rows: Seat[]; end: number; length: Length; over?: boolean }) {
  const name = useSource(me).name.trim(), next = rows.find((r) => r.state === 'open' || r.state === 'next') ?? rows[rows.length - 1], main = dayOf(next.at);
  return (
    <section class="sd-paper" aria-label="Your schedule">
      <header>
        <p class="sd-firm">{FIRM}</p>
        <h2>Interview schedule</h2>
        <p>{name ? <><strong>{name}</strong>, summer analyst</> : 'Summer analyst'}<br />{longDay(main)}</p>
      </header>
      <ol>
        {rows.map((r) => (
          <li key={r.who} class={`sd-row is-${r.state}`} aria-current={r.state === 'open' || r.state === 'next' ? 'step' : undefined}>
            <time dateTime={new Date(r.at).toISOString()}>{timeOfDay(r.at)}{dayOf(r.at) !== main && <small>{shortDay(dayOf(r.at))}</small>}</time>
            <Face who={r.who} size={44} />
            <span class="sd-who"><strong>{CAST[r.who].name}</strong><small>{CAST[r.who].role}</small><small>{COVERS[r.who]}</small></span>
            {r.state === 'done' ? <span class="sd-tick"><PenMark kind="tick" seed={r.who} color="green" /><span class="vh">Done</span></span> : r.state === 'open' ? <span class="sd-now">Under way</span> : r.state === 'next' ? <span class="sd-now">Next</span> : null}
          </li>
        ))}
        <li class={`sd-row sd-end${over ? ' is-next' : ''}`}><time dateTime={new Date(end).toISOString()}>{timeOfDay(end)}</time><span class="sd-who"><strong>The four of them decide</strong><small>You hear the same day</small></span>{over && <span class="sd-now">Now</span>}</li>
      </ol>
      <footer>{LENGTHS[length].minutes} minutes each. Someone will come and get you.</footer>
    </section>
  );
}

/** The heading of a new step takes the focus, so the keyboard and a screen reader go on from there. */
function Head({ children }: { children: ComponentChildren }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return <h1 ref={ref} tabIndex={-1}>{children}</h1>;
}

// ------------------------------------------------------------------------------------------------ the day itself

/** The whole conversation of every interview so far, in the order they sat down. */
async function sofar(rows: readonly Seat[]): Promise<Tape[]> { return (await Promise.all(rows.map((r) => (r.kept ? tapes.get(r.kept.id).catch(() => null) : null)))).flatMap((t) => (t ? [t] : [])); }

function Going({ day, onRead }: { day: Dated; onRead(id: string): void }) {
  const { tape } = useSource(live), rows = seats(day, pastOnes(), tape), at = rows.findIndex((r) => r.state === 'open' || r.state === 'next'), count = rows.filter((r) => r.state === 'done').length, seat = at < 0 ? null : rows[at];
  const [busy, set] = useState(false), [, redraw] = useState(0);
  // Coming back later prints the times again, so the paper never shows a start that has gone by.
  useEffect(() => { if (seat?.state === 'next' && (day.times[at] < now() || day.times[at] - now() > LENGTHS[day.length].every * 60_000)) days.patch(day.id, { times: retime(day.times, day.length, at, now()) }); }, [at]);
  useTick(1000, day.length === 'full' && count > 0 && !!seat && day.times[at] > now(), () => redraw((n) => n + 1));

  const sit = async (who: CastId) => {
    if (busy) return;
    set(true);
    await fileLive();
    const others = await sofar(rows.filter((r) => r.who !== who)), fit = await topicQuestions('fit').catch(() => []), i = day.order.indexOf(who);
    live.set({ tape: { ...newTape(planFor(seatPlan(day, who, others, { fit, energy: me.get().also.includes('energy') })), 'superday', ai.get() !== 'off'), day: day.id }, draft: '' });
    days.patch(day.id, { times: day.times.map((t, k) => (k === i ? now() : t)) });
    go('interview');
  };
  const drop = async () => { if (await askFirst({ title: 'Call off this superday?', text: 'The interviews you have done stay in your list. The rest of the day goes away.', yes: 'Call it off', no: 'Keep it', danger: true })) { days.remove(day.id); } };

  if (!seat) return <Evening day={day} rows={rows} onSit={(w) => void sit(w)} onRead={onRead} />;
  const p = CAST[seat.who], left = Math.ceil((day.times[at] - now()) / 1000), wait = day.length === 'full' && count > 0 && left > 0 && seat.state === 'next', last = rows[at - 1]?.kept, back = last && dayOf(last.at) !== dayOf(now()) ? near(dayOf(last.at)) : '';
  return (
    <div class="sd-in">
      <div class="sd-words">
        <div class="sd-next"><Face who={seat.who} size={96} /><p>{p.name}<br /><span>{p.role}</span></p></div>
        <Head key={`${seat.who}${seat.state}`}>{seat.state === 'open' ? `You are in the middle of it with ${p.first}.` : count ? `${p.first} is next.` : `${p.first} is first.`}</Head>
        {seat.state === 'open' ? <p>Your place is kept, down to the last answer.</p> : (
          <>
            {back && <p>You did {count === 1 ? 'the first one' : `the first ${['', '', 'two', 'three'][count]}`} {back}. The schedule has been printed again from now.</p>}
            <h2 class="sd-label">What {seat.who === 'theo' || seat.who === 'hollis' ? 'he tends' : 'she tends'} to ask</h2>
            <p>{MANNER[seat.who].tend}</p>
            {count > 0 && <p class="sd-small">They talk to each other between rooms. If an answer went badly, somebody may come back to it, and a better one the second time counts.</p>}
            {wait && <p class="sd-small" role="timer">{p.first} is ready at {timeOfDay(day.times[at])}, in {clock(left)}. Get some water, or go in early.</p>}
          </>
        )}
        <div class="row">
          <Button kind="main" size="l" busy={busy} onClick={() => { if (seat.state !== 'open') { void sit(seat.who); return; } unhush(); carryOn.pressed = true; go('interview'); }}>{seat.state === 'open' ? 'Go back in' : 'Go in'}</Button>
          <Button size="l" onClick={() => go('interviews')}>{count ? 'Stop here for today' : 'Not yet'}</Button>
        </div>
        <p><LinkButton onClick={() => void drop()}>Call off the day</LinkButton></p>
      </div>
      <Paper rows={rows} end={decisionAt(day)} length={day.length} />
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ after the last one

/** Answers in this one that nobody has marked. */
const left = (t: Tape): number => unmarked(t.turns).length;
/** All four are done. Either they have what they need, or it says who does not and what to do about it. */
function Evening({ day, rows, onSit, onRead }: { day: Dated; rows: Seat[]; onSit(who: CastId): void; onRead(id: string): void }) {
  const { value: all, error, again } = useLoad(() => sofar(rows), [rows.map((r) => `${r.kept?.id}${r.kept?.marked}`).join()]);
  if (error) return <div class="sd-in"><div class="sd-words"><h1>Your interviews did not load.</h1><p>Check your connection and try again. They are safe.</p><div class="row"><Button kind="main" onClick={again}>Try again</Button></div></div></div>;
  if (!all) return <div class="sd-in"><Waiting>Getting the notes together</Waiting></div>;
  const calls = all.map((t) => verdictOf(t).call), open = all.filter((t) => left(t) > 0);
  if (canDecide(calls, all.map(left))) return <Deciding day={day} all={all} rows={rows} />;
  // Without Claude nothing has been marked yet, and the person is the one who knows how it went.
  const mark = open.length > 0, thin = all.filter((t, i) => calls[i] === 'short' && !left(t));
  return (
    <div class="sd-in">
      <div class="sd-words">
        <Head>{mark ? 'Mark your answers, and they can decide.' : 'They did not hear enough to decide.'}</Head>
        <p>{mark ? `${open.some((t) => t.live) ? 'The marks did not come through, so you do it.' : framed() ? 'Claude was not there to mark them, so you do it.' : 'Here you mark your own answers.'} Each question shows what a good answer covers. Tick what you said and be honest: they decide from this and nothing else.` : `${list(thin.map((t) => CAST[t.plan.who].first))} saw too little of you to have a view. Sit down again and the day goes on from there.`}</p>
        <ul class="sd-todo">
          {(mark ? open : thin).map((t, i) => <li key={t.id}><Face who={t.plan.who} size={44} /><span><strong>{CAST[t.plan.who].first}</strong><small>{mark ? `${many(left(t), 'answer')} to mark` : 'Ended early'}</small></span><Button kind={i ? 'plain' : 'main'} onClick={() => (mark ? onRead(t.id) : onSit(t.plan.who))}>{mark ? 'Mark them' : 'Go back in'}</Button></li>)}
        </ul>
      </div>
      <Paper rows={rows} end={decisionAt(day)} length={day.length} />
    </div>
  );
}

/** Seconds a line stays the newest one: about as long as it takes to say. */
const pause = (s: Spoken): number => 700 + (s.words.split(/\s+/).length / 2.9) * 1000;

/** The room where they decide. Claude writes what they say from what happened; without Claude, or if it does not come, our own lines do. */
function Deciding({ day, all, rows }: { day: Dated; all: Tape[]; rows: Seat[] }) {
  const offer = useMemo(() => outcome(all), [all]), [lines, setLines] = useState<Spoken[]>([]), [ready, setReady] = useState(false), [shown, show] = useState(0), [begun, begin] = useState(false), still = useStill(), voice = useSource(speaker);
  const end = useRef<HTMLDivElement>(null), aloud = useRef(false), stop = useRef<AbortController | null>(null), names = list(rows.map((r) => CAST[r.who].first));
  useEffect(() => () => { stop.current?.abort(); speaker.stop(); }, []);

  const listen = async () => {
    begin(true);
    let out: Spoken[] = [];
    if (ai.get() !== 'off') {
      const c = (stop.current = new AbortController()), slow = setTimeout(() => c.abort(), 25_000);
      try { out = readTalk((await askClaude(talkPrompt(all, offer), { signal: c.signal })).text, true); } catch { /* ours will do */ }
      clearTimeout(slow);
    }
    out = worksAsTalk(out) ? [...out, { who: 'hollis', words: closing(offer, verdictOf(all.find((t) => t.plan.who === 'hollis') ?? all[0]).call) }] : written(all, offer);
    setLines(out); setReady(true); show(still ? out.length : 1);
    if (speaks() && speaker.get().can && !still) { aloud.current = true; void speaker.read(out.map((l, i) => ({ who: l.who, words: l.words, id: String(i) }))).then((all2) => { aloud.current = false; if (all2) show(out.length); }); }
  };
  // With a voice the page follows the voice. Without one, each line stays as long as it takes to say.
  useEffect(() => { const i = Number(voice.line); if (aloud.current && voice.line != null && Number.isFinite(i)) show((n) => Math.max(n, i + 1)); }, [voice.line]);
  useEffect(() => { if (!ready || shown >= lines.length || (aloud.current && voice.state !== 'idle')) return; const t = setTimeout(() => show((n) => n + 1), pause(lines[shown - 1])); return () => clearTimeout(t); }, [ready, shown, lines, voice.state]);
  useEffect(() => { if (shown > 1) end.current?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' }); }, [shown]);

  const over = ready && shown >= lines.length, ring = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (over && (!document.activeElement || document.activeElement === document.body)) ring.current?.focus({ preventScroll: true }); }, [over]);
  const talking = ready && !over ? lines[shown - 1]?.who : null;
  const pickUp = () => {
    speaker.stop();
    award(toyId(day.id), dayToy(day, noon(dayOf(now())).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })));
    days.patch(day.id, { offer, decided: now(), talk: lines });
    go('superday', day.id, { replace: true }); scrollTo(0, 0);
  };
  return (
    <div class="sd-room">
      <div class="sd-table" aria-hidden="true">{rows.map((r) => <span key={r.who} class={talking === r.who ? 'on' : undefined}><Face who={r.who} size={72} /></span>)}</div>
      {!begun ? (
        <div class="sd-words sd-mid">
          <Head>That was the last one.</Head>
          <p>{names} are in the small room at the end of the floor. Normally you never hear this part.</p>
          <div class="row"><Button kind="main" size="l" onClick={() => void listen()}>Listen in</Button><Button size="l" onClick={() => go('interviews')}>Later</Button></div>
        </div>
      ) : !ready ? <div class="sd-words sd-mid"><Waiting>They are sitting down</Waiting></div> : (
        <div class="sd-talk">
          <ol aria-live="polite">{lines.slice(0, shown).map((l, i) => <li key={i} class={!over && i === shown - 1 ? 'now' : undefined}><Face who={l.who} size={40} /><p><strong>{CAST[l.who].first}</strong>{l.words}</p></li>)}</ol>
          <div class="sd-ring" ref={end}>
            {over ? <><p>A little later, your phone rings.</p><Button ref={ring} kind="main" size="l" onClick={pickUp}>Pick up</Button></> : <LinkButton onClick={() => { speaker.stop(); aloud.current = false; show(lines.length); }}>Show the rest</LinkButton>}
          </div>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ the call

const VOTED: Record<Call, string> = { yes: 'Said yes', maybe: 'Was not sure', no: 'Said no', short: 'Did not hear enough' };
const follow = (w: Work): void => { const l = w.link; if (!l) return; if (l.to === 'skill') go('skill', slug(l.skill)); else if (l.to === 'stories') go('stories'); else go('stories', l.to); };

function TheCall({ day, onRead }: { day: Dated; onRead(id: string): void }) {
  const rows = seats(day, pastOnes(), null), { value: all } = useLoad(() => sofar(rows), [day.id]), offer = day.offer ?? 'no', w = OFFER_WORDS[offer], phone = usePhone(), name = useSource(me).name, toy = toys.one(toyId(day.id));
  const said = useMemo(() => (all?.length ? phoneCall(all, offer, name) : []), [all, offer, name]), work = useMemo(() => (all?.length ? workFrom(all) : []), [all]);
  return (
    <>
      <div class="sd-in sd-call">
        <div class="sd-words">
          <div class="sd-next"><Face who="hollis" size={72} /><p>Hollis Brandt<br /><span>{timeOfDay(day.decided ?? day.at)}, {inDays(dayOf(day.decided ?? day.at))}</span></p></div>
          <Head>{w.title}</Head>
          {said.map((s, i) => <p key={i}>{s}</p>)}
        </div>
        {toy && <div class="sd-toy"><Glass toy={toy} field="#1f33ff" width={phone ? 200 : 280} height={phone ? 250 : 350} /><p class="sd-small">For your shelf. It stands for finishing, whatever the answer was.</p></div>}
      </div>
      <div class="sd-after">
        <div class="page">
          {work.length > 0 && (
            <section>
              <h2>{w.list}</h2>
              <ol class="sd-work">{work.map((x) => <li key={x.id}><h3>{x.title}</h3><p>{x.why}</p><p><strong>{x.todo}</strong></p>{x.link && <Button size="s" onClick={() => follow(x)}>{x.link.to === 'skill' ? 'Practice this' : x.link.to === 'stories' ? 'Open your stories' : 'Work on it'}</Button>}</li>)}</ol>
            </section>
          )}
          <section class="section">
            <h2>How each of them saw it</h2>
            <ul class="sd-saw">{rows.map((r) => <li key={r.who}><Face who={r.who} size={44} /><span><strong>{CAST[r.who].name}</strong><small>{VOTED[r.kept?.call ?? 'short']}</small></span>{r.kept && <Button size="s" onClick={() => { onRead(r.kept!.id); scrollTo(0, 0); }}>Read the interview</Button>}</li>)}</ul>
          </section>
          {!!day.talk?.length && <section class="section"><details class="sd-again"><summary><h2>What they said in the room</h2><Icon name="down" size={18} /></summary><ol>{day.talk.map((l, i) => <li key={i}><Face who={l.who} size={36} /><p><strong>{CAST[l.who].first}</strong>{l.words}</p></li>)}</ol></details></section>}
          <div class="row section"><Button kind="main" onClick={() => go('interviews')}>Done</Button></div>
        </div>
      </div>
    </>
  );
}
