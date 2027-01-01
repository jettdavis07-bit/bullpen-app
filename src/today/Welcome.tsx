/** The first visit: three short questions, then straight into five minutes of work. Everything can be changed later. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { dates, me, store } from '~/core/app';
import { codeHome } from '~/core/platform';
import type { Start } from '~/core/mastery';
import { newId, newSeed } from '~/core/rng';
import { today, type Day } from '~/core/time';
import { Glass } from '~/lucite/Glass';
import { startSession } from '~/practice/run';
import { Button, Check, DateInput, OutLink, TextInput } from '~/ui/controls';
import { useTitle } from '~/ui/hooks';

const STARTS: { id: Start; name: string; note: string }[] = [
  { id: 'new', name: 'New to this', note: 'I have heard of a DCF and could not build one.' },
  { id: 'some', name: 'I know some of it', note: 'I have taken accounting or finance, and it comes and goes.' },
  { id: 'ready', name: 'I have been studying', note: 'I can walk through the statements and a DCF. I want to find the gaps.' },
];

export function Welcome() {
  const [step, go] = useState(0), [name, setName] = useState(''), [target, setTarget] = useState(''), [day, setDay] = useState<Day | '' | null>(''), [tried, tryIt] = useState(false), [energy, setEnergy] = useState(false), home = codeHome(), lastHead = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (step === 2) lastHead.current?.focus({ preventScroll: true }); }, [step]);
  const wrong = day === null ? 'Check the year.' : day && day < today() ? 'That day has passed.' : undefined;
  useTitle('Welcome');
  const done = (start: Start) => {
    // An account that has not answered yet may know them already, and then what it holds counts.
    (store.isLooking ? me.guess : me.set)({ name: name.trim(), target: target.trim(), start, also: energy ? ['energy'] : [], since: Date.now(), plate: newSeed() % 997 });
    if (day && !wrong) dates.put(newId('d'), { kind: 'interview', title: 'Interview', day });
    startSession({ minutes: 5, look: true, title: 'Where you stand' });
  };
  return (
    <main class="welcome on-field">
      {step === 0 ? (
        <form key="s0" class="welcome-in" onSubmit={(e) => { e.preventDefault(); go(1); }}>
          <h1>Get ready for banking interviews, five minutes at a time.</h1>
          <p>Bullpen works out what to ask you next, checks your answer line by line, and shows you where it went wrong.</p>
          <TextInput label="What should the name plate say?" value={name} onInput={setName} max={24} placeholder="Your first name" autoFocus complete="given-name" />
          <div class="row"><Button kind="main" size="l" type="submit">Next</Button></div>
          <Glass field="#1f33ff" width={340} height={200} toy={{ shape: 'plate', title: name.trim() || 'Your name', line: 'Summer analyst', tint: 0, seed: 1 }} />
          {home && <p class="welcome-note">Free, with no account. {store.state === 'nowhere' ? 'This browser keeps nothing, so what you do here is gone when you close it.' : 'What you do here stays in this browser.'} The code is <OutLink href={home}>open to everyone</OutLink>.</p>}
        </form>
      ) : step === 1 ? (
        <form key="s1" class="welcome-in" onSubmit={(e) => { e.preventDefault(); if (wrong) tryIt(true); else go(2); }}>
          <h1>What are you going for?</h1>
          <TextInput label="The seat you want" value={target} onInput={setTarget} max={40} placeholder="Summer analyst, energy" autoFocus note="It goes on your name plate, and shapes the practice interviews." />
          <DateInput label="Your next interview, if you have one" value={day ?? ''} onChange={setDay} problem={tried ? wrong : undefined} />
          <Check checked={energy} onChange={setEnergy}>I am interviewing with energy groups. Add oil and gas.</Check>
          <div class="row"><Button kind="main" size="l" type="submit">Next</Button><Button size="l" onClick={() => go(0)}>Back</Button></div>
        </form>
      ) : (
        <div key="s2" class="welcome-in">
          <h1 ref={lastHead} tabIndex={-1}>Where are you starting from?</h1>
          <p>This only sets the first few questions. After that, your answers decide.</p>
          <div class="big-choices">{STARTS.map((s) => <button key={s.id} type="button" class="big-choice" onClick={() => done(s.id)}><strong>{s.name}</strong><span>{s.note}</span></button>)}</div>
          <div class="row"><Button size="l" onClick={() => go(1)}>Back</Button></div>
        </div>
      )}
    </main>
  );
}
