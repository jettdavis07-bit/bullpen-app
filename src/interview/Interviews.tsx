/** Choosing an interview. Sensible choices are already made, so one press starts it. One that was left halfway comes first. */
import { useState } from 'preact/hooks';
import { small, store } from '~/core/app';
import { ai } from '~/core/ai';
import { CAST, EVERYONE } from '~/core/cast';
import type { CastId } from '~/core/exercise';
import { fmt, many, minutes, say, uncap } from '~/core/fmt';
import { framed } from '~/core/platform';
import { go } from '~/core/router';
import { near } from '~/core/time';
import { ear, speaker } from '~/core/voice';
import { Button, Choices, LinkButton } from '~/ui/controls';
import { toast } from '~/ui/dialogs';
import { Face } from '~/ui/Face';
import { usePhone, useSource, useTitle } from '~/ui/hooks';
import { unhush } from './aloud';
import { MANNER } from './lines';
import { cameraRun, readRun } from './camera';
import { days, openDay, seats } from './day';
import { CallWord, carryOn, nameOf, prefer, saved, whenWas } from './parts';
import { against } from './findings';
import { KIND_WORDS } from './script';
import { comingUp, datesSource, fileLive, lastKind, lastMinutes, sitDown, speaks, whoNext } from './start';
import { allStories, grid, stories } from './stories';
import { live, past, pastOnes, recovered, type Kept } from './tape';
import type { Kind, Tape } from './types';

export function Interviews() {
  const { tape } = useSource(live), [fresh, startFresh] = useState(false);
  useTitle('Interviews');
  const half = tape?.turns?.some((t) => t.lines.some((l) => l.by === 'you')) ? tape : null;
  return (
    <div class="iv">
      {half && !fresh ? <Halfway tape={half} onFresh={() => startFresh(true)} /> : <SetUp left={half} />}
      <div class="page iv-rest"><RecoveredAnswers /><Ways /><Past /></div>
    </div>
  );
}

function RecoveredAnswers() {
  useSource(recovered);
  const copies = recovered.all().sort((a, b) => b.at - a.at);
  if (!copies.length) return null;
  return (
    <section class="iv-past">
      <h2>Recovered answers</h2>
      <p>Two devices saved different versions of the same interview. These answers were missing from the newer version. They do not affect your score.</p>
      {copies.map(({ id, ...copy }) => (
        <details key={id} style={{ overflowWrap: 'anywhere' }}>
          <summary>{whenWas(copy.at)} · {copy.question || 'Your answer'}</summary>
          <p style={{ whiteSpace: 'pre-wrap' }}>{copy.answer}</p>
          <Button size="s" onClick={() => {
            recovered.remove(id);
            const removal = store.watchCell('interview-recovery', id);
            toast('Copy removed.', { label: 'Undo', run: () => { if (removal.current()) recovered.put(id, copy); } });
          }}>Remove this copy</Button>
        </details>
      ))}
    </section>
  );
}

function Halfway({ tape, onFresh }: { tape: Tape; onFresh(): void }) {
  const { first } = CAST[tape.plan.who], phone = usePhone(), left = Math.max(1, Math.round(tape.plan.minutes - tape.clock / 60)), asked = tape.turns.length;
  const end = async () => { const { id, day } = tape; await saved(fileLive()); if (day) go('superday'); else go('debrief', id); };
  return (
    <section class="iv-top on-field">
      <div class="iv-in iv-half">
        <Face who={tape.plan.who} size={phone ? 76 : 176} />
        <div class="iv-words">
          <p class="iv-day">{nameOf({ mode: tape.mode, kind: tape.plan.kind, who: tape.plan.who })}, {whenWas(tape.at)}.</p>
          <h1>{first} is waiting for you.</h1>
          <p>You stopped at question {asked}, with about {minutes(left)} to go. It carries on from there.</p>
          <div class="row"><Button kind="main" size="l" onClick={() => { unhush(); carryOn.pressed = true; go('interview'); }}>Carry on</Button><Button size="l" onClick={() => void end()}>{tape.day ? 'End it and go back to the superday' : 'End it and see the report'}</Button></div>
          {!tape.day && <p><LinkButton onClick={onFresh}>Start a different one</LinkButton></p>}
        </div>
      </div>
    </section>
  );
}

const NUMBER: Record<number, string> = { 10: 'Ten', 20: 'Twenty', 30: 'Thirty' };
function SetUp({ left }: { left: Tape | null }) {
  const [who, sit] = useState<CastId>(whoNext), [length, setLength] = useState(lastMinutes), [kind, setKind] = useState<Kind>(lastKind), [real, count] = useState(true), [busy, wait] = useState(false), phone = usePhone();
  const claude = useSource(ai), voice = useSource(speaker), mic = useSource(ear), { first } = CAST[who];
  useSource(datesSource); useSource(small);
  const next = comingUp(), setting = next && real ? { title: next.title, day: next.day, ...(next.firm ? { firm: next.firm } : {}) } : undefined;
  const begin = async () => {
    wait(true);
    unhush();
    prefer('kind', kind); prefer('minutes', length);
    if (left) await saved(fileLive()); // the one that was left gets its report first
    await sitDown({ who, kind, minutes: length, ...(setting ? { setting } : {}) });
  };
  const loud = `You answer out loud${mic.can ? ' or by typing' : ', or type'}`;
  const how = claude === 'off'
    ? `${framed() ? 'Claude is not here, so ' : ''}${first} asks from a written list. ${loud}, and mark your own answers at the end.`
    : `${voice.can && speaks() ? `${first} talks to you.` : `${first} writes the questions.`} ${loud}.`;
  return (
    <section class="iv-top on-field">
      <div class="iv-in">
        <div class="iv-words">
          {next && <p class="iv-day">{/^(first |phone )?(interview|call|superday)$/i.test(next.title.trim()) ? `Your ${next.title.trim().toLowerCase()}` : next.title}{next.firm ? ` with ${next.firm}` : ''} is {near(next.day)}. {real ? `This is practice for it${next.firm ? `, so ${first} will ask why you want to work there` : ''}.` : 'This one is not about it.'} <LinkButton onClick={() => count(!real)}>{real ? 'Leave it out' : 'Make it practice for that'}</LinkButton></p>}
          <h1>{NUMBER[length]} minutes with {first}.</h1>
          <p>{MANNER[who].like}</p>
        </div>
        <fieldset class="iv-people">
          <legend class="vh">Who to sit down with</legend>
          {EVERYONE.map((id) => <label key={id} class="iv-person"><input type="radio" name="iv-who" checked={id === who} onChange={() => sit(id)} /><Face who={id} size={phone ? 76 : 132} /><span><strong>{CAST[id].first}</strong><small>{CAST[id].role}</small></span></label>)}
        </fieldset>
        <div class="iv-do">
          <Button kind="main" size="l" busy={busy} onClick={() => void begin()}>Start the interview</Button>
          <p class="iv-how">{how}</p>
          <Choices<number> label="How long" value={length} onChange={setLength} options={[10, 20, 30].map((m) => ({ value: m, label: `${m} min` }))} />
          <Choices<Kind> label="What kind" value={kind} onChange={setKind} options={(Object.keys(KIND_WORDS) as Kind[]).map((k) => ({ value: k, label: KIND_WORDS[k].name }))} />
          <p class="iv-how">{KIND_WORDS[kind].line}.</p>
        </div>
      </div>
    </section>
  );
}

/** The other rooms. */
function Ways() {
  useSource(stories); useSource(days); useSource(past);
  const set = readRun(useSource(cameraRun).run), day = openDay(), seated = day ? seats(day, pastOnes(), null) : [], seen = seated.filter((s) => s.state === 'done').length, next = seated.find((s) => s.state === 'next');
  const mine = allStories(), covered = grid(mine).filter((g) => g.stories.length).length, of = grid(mine).length;
  const way = (title: string, words: string, press: string, to: string) => <li key={to}><h2>{title}</h2><p>{words}</p><Button onClick={() => go(to)}>{press}</Button></li>;
  return (
    <ul class="iv-ways">
      {set
        ? way('Answers to a camera', `You stopped at question ${set.at + 1} of ${set.items.length}. It carries on from there.`, 'Carry on', 'camera')
        : way('Answers to a camera', 'Many banks send a link first. A question appears, you get half a minute to think and two minutes to talk, and nobody is there.', 'Practice with a camera', 'camera')}
      {day
        ? way('Your superday', next ? (seen ? `You have seen ${many(seen, 'person', 'people')} of the four. ${CAST[next.who].first} is next.` : `The schedule is printed. ${CAST[next.who].first} is first.`) : 'You have seen all four. They are ready to decide.', 'Go back to it', 'superday')
        : way('A superday', 'All four of them, one after another, and then they decide. About 40 minutes, or two hours for the full day.', 'Go to the superday', 'superday')}
      {way('Your stories', mine.length ? `You have ${many(mine.length, 'story', 'stories')}, good for ${covered} of the ${of} things people ask about.` : 'Six to eight true stories answer nearly every question about you. Write them down once and use them everywhere.', mine.length ? 'Open your stories' : 'Write the first one', 'stories')}
    </ul>
  );
}

const pct = (x: number | null): string => (x == null ? '' : say(x, 'pct', 0));
const SHOWN = 6;
/** Every interview so far, side by side, newest first. */
function Past() {
  useSource(past);
  const [all, show] = useState(false), xs = pastOnes();
  if (!xs.length) return null;
  const line = change(xs), paced = xs.some((k) => k.wpm != null);
  return (
    <section class="iv-past">
      <h2>Past interviews</h2>
      {line && <p class="soft">{line}</p>}
      <table class="table">
        <thead><tr><th scope="col">Interview</th><th scope="col">They said</th><th scope="col" class="r wide">Finance</th><th scope="col" class="r wide">You</th><th scope="col" class="r wide">Answer first</th><th scope="col" class="r wide">Fillers in 100 words</th>{paced && <th scope="col" class="r wide">Words a minute</th>}</tr></thead>
        <tbody>
          {(all ? xs : xs.slice(0, SHOWN)).map((k) => (
            <tr key={k.id}>
              <th scope="row"><button type="button" class="link" onClick={() => go('debrief', k.id)}>{nameOf(k)}</button><small>{whenWas(k.at)}, {minutes(Math.max(1, k.clock / 60))}{k.cut ? ', cut short' : ''}</small></th>
              <td><CallWord call={k.call} /></td>
              <td class="r wide">{pct(k.tech)}</td><td class="r wide">{pct(k.fit)}</td><td class="r wide">{k.first[1] ? `${k.first[0]} of ${k.first[1]}` : ''}</td><td class="r wide">{fmt(k.pad, 'num')}</td>{paced && <td class="r wide">{k.wpm ?? ''}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {xs.length > SHOWN && <p><LinkButton onClick={() => show(!all)}>{all ? 'Show fewer' : `Show all ${xs.length}`}</LinkButton></p>}
    </section>
  );
}
/** What moved between the last two that can be compared, in a sentence. */
function change(xs: readonly Kept[]): string {
  const judged = xs.filter((k) => k.mode === 'talk' && k.call !== 'short');
  if (judged.length < 2) return '';
  const rows = against(judged[0], judged[1]), said = (way: 'up' | 'down') => rows.filter((r) => r.way === way).map((r) => `${uncap(r.name)} from ${r.before} to ${r.now}`);
  const up = said('up'), down = said('down');
  return up.length ? `Better than the time before: ${up.join(', ')}.${down.length ? ` Worse: ${down.join(', ')}.` : ''}` : down.length ? `Worse than the time before: ${down.join(', ')}.` : '';
}
