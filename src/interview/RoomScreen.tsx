/** The interview itself: a person, a question, and your answer. What happens next is decided in room.ts; this shows it, says it and listens. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { me } from '~/core/app';
import { CAST } from '~/core/cast';
import { Rng } from '~/core/rng';
import { go } from '~/core/router';
import { ear, speaker } from '~/core/voice';
import { Button, LinkButton, IconButton, Waiting } from '~/ui/controls';
import { Face } from '~/ui/Face';
import { sayElsewhere, useElsewhere } from '~/ui/elsewhere';
import { useEvent, useKeys, useLoad, usePhone, useSource, useTick, useTitle, useTouch } from '~/ui/hooks';
import { hush, sayNext, talking, unhush } from './aloud';
import { AnswerBox, useAnswer, type Answering } from './answer';
import { aFew, fair, withHints } from './fair';
import { onScreen, splitAsk } from './flow';
import { MANNER } from './lines';
import { carryOn, Clock, saved, Sound } from './parts';
import { further, openRoom, SLOW, worthFiling, type Room as Going } from './room';
import { gather, type Bank } from './script';
import { aboutThem, loadBank, speaks } from './start';
import { preparedFor } from './stories';
import { file, live, past } from './tape';
import type { Tape } from './types';

export function Room() {
  const [{ start, turn }, sit] = useState(() => ({ start: live.get().tape, turn: 0 })), { value: bank } = useLoad(async () => (start ? loadBank(start.plan) : null), []);
  useEffect(() => { if (!start) go('interviews', undefined, { replace: true }); }, []);
  useTitle(start ? `Interview with ${CAST[start.plan.who].first}` : 'Interviews');
  if (!start) return null;
  if (!bank) return <div class="room room-soon"><Face who={start.plan.who} size={96} /><Waiting>{CAST[start.plan.who].first} is on the way</Waiting></div>;
  return <Sitting key={turn} start={start} bank={bank} onNewer={(t) => sit({ start: t, turn: turn + 1 })} />;
}

/** Opens the room once, and closes it properly however they leave. */
function Sitting({ start, bank, onNewer }: { start: Tape; bank: Bank; /** It got further on another device. */ onNewer(t: Tape): void }) {
  const [room, open] = useState<Going | null>(null), over = useRef(false), going = useRef<Going | null>(null), { who } = start.plan, tape = (): Tape => going.current?.get().tape ?? start;
  /** Is what is kept no longer this interview, or further along than it is here? */
  const elsewhere = (t: Tape): boolean => { const now = live.get().tape; return !now || now.id !== t.id || further(now, t); };
  useElsewhere(live.on, () => !over.current && live.get().tape !== tape(), () => {
    const now = live.get().tape, mine = tape();
    if (!elsewhere(mine)) { if (further(mine, now!)) live.set({ tape: mine }); return; } // a page where only the clock ran does not take anything back
    sayElsewhere();
    if (now?.id === mine.id) { onNewer(now); return; }
    // It is over, and its report was written there.
    over.current = true;
    hush(); void ear.stop();
    if (mine.day) go('superday', undefined, { replace: true }); else if (past.one(mine.id) || worthFiling(mine)) go('debrief', mine.id, { replace: true }); else go('interviews', undefined, { replace: true });
  });
  useEffect(() => {
    unhush();
    // Nothing is said into an open microphone: it would end up in the answer.
    const pool = gather(start.plan, aFew(fair(bank), start.plan.seed)), r = openRoom(start, who === 'theo' ? withHints(pool) : pool, bank.drills, { name: me.get().name, about: aboutThem(), prepared: preparedFor, save: (tape) => { if (!over.current && !elsewhere(tape)) live.set({ tape }); }, say: (words) => { if (speaks() && ear.get().state === 'idle') void sayNext([{ who, words }]); } });
    going.current = r;
    if (carryOn.pressed) r.resume();
    carryOn.pressed = false;
    open(r);
    const away = () => { if (document.visibilityState === 'hidden') { hush(); r.pause(); } };
    document.addEventListener('visibilitychange', away);
    return () => { document.removeEventListener('visibilitychange', away); hush(); if (!over.current) r.close(); };
  }, []);
  const finish = useEvent(async () => {
    if (!room || over.current || elsewhere(room.get().tape)) return;
    over.current = true;
    hush();
    void ear.stop();
    const done = room.end(), kept = worthFiling(done);
    live.set({ tape: null, draft: '' });
    if (kept) await saved(file(done));
    if (done.day) go('superday', undefined, { replace: true }); else if (kept) go('debrief', done.id, { replace: true }); else go('interviews', undefined, { replace: true });
  });
  return room && <Across room={room} onEnd={() => void finish()} />;
}

/** Saves what is being typed, a moment after the last letter. */
function useDraft(): (t: string) => void {
  const timer = useRef(0), last = useRef<string | null>(null), save = () => { clearTimeout(timer.current); if (last.current != null && live.get().tape) live.set({ draft: last.current }); last.current = null; };
  useEffect(() => save, []);
  return (t) => { last.current = t; clearTimeout(timer.current); if (t) timer.current = window.setTimeout(save, 400); else save(); };
}

function Across({ room, onEnd }: { room: Going; onEnd(): void }) {
  const now = useSource(room), voice = useSource(speaker), touch = useTouch(), phone = usePhone(), { tape, phase, paused } = now, { plan } = tape, them = CAST[plan.who], turn = tape.turns[tape.turns.length - 1];
  const a = useAnswer(live.get().draft, useDraft()), box = useRef<HTMLTextAreaElement>(null), go1 = useRef<HTMLButtonElement>(null), calm = useRef(performance.now()), sending = useRef(false), [unheard, missed] = useState(false), typed = useRef(!a.can);
  const heard = useRef({ saying: '', at: 0 }), [stuck, stick] = useState(false); // a reply can also stop halfway
  const seen = onScreen(tape.turns), theirs = turn?.item.slot === 'ask', said = tape.turns.some((t) => t.lines.some((l) => l.by === 'you')), yours = phase === 'yours' && !paused, talks = voice.state === 'speaking' || voice.state === 'starting';

  useTick(1000, !paused && phase !== 'over', () => {
    const t = performance.now(), busy = talking() || a.live;
    if (busy || phase !== 'yours') calm.current = t;
    if (heard.current.saying !== now.saying) heard.current = { saying: now.saying, at: t };
    stick(phase === 'waiting' && !!now.saying && t - heard.current.at >= SLOW * 1000);
    room.pass(1, (t - Math.max(a.last(), calm.current)) / 1000, busy);
    if (room.runsOn(a.words) && !sending.current) { sending.current = true; void (async () => { room.interrupt(a.live ? await a.take() : null); sending.current = false; })(); }
  });
  const send = useEvent(async () => {
    if (!yours || sending.current) return;
    sending.current = true;
    typed.current = !a.live;
    const x = await a.take();
    sending.current = false;
    missed(!x.text);
    if (x.text) { unhush(); room.answer(x); }
  });
  /** Everything that is not an answer in words: having none, or having said it to nobody. */
  const put = (text: string, ms = 0) => { if (!yours) return; missed(false); unhush(); typed.current = true; room.answer({ text, ms }); };
  const listen = () => { missed(false); if (a.live) void a.stop(); else a.listen(); };
  const pause = () => { hush(); void a.stop(); room.pause(); };
  useKeys((k, e) => {
    if (paused || phase === 'over') return;
    if (k === 'Escape') { pause(); return true; }
    const on = e.target instanceof Element ? e.target : null;
    if (!yours || e.ctrlKey || e.metaKey || e.altKey || on?.closest('textarea, input')) return;
    if (k.length === 1 && k !== ' ') { box.current?.focus(); return; } // the letter itself lands in the box
    if (on?.closest('button, a')) return;
    if (k === ' ' && a.can) { if (a.live) void send(); else listen(); return true; } // once to start talking, once more when done
    if (k === 'Enter' && a.words) { void send(); return true; }
  });
  // A new question: put them where they were, ready to answer the same way as last time. On a phone that would bring up the keyboard, so nothing moves.
  useEffect(() => {
    if (touch) return;
    if (yours) (typed.current ? box.current : go1.current)?.focus({ preventScroll: true }); else if (phase === 'over') go1.current?.focus({ preventScroll: true });
  }, [yours, tape.turns.length, phase]);

  if (paused) return <Paused first={them.first} who={plan.who} said={said} day={!!tape.day} onGo={() => { unhush(); calm.current = performance.now(); room.resume(); }} onEnd={onEnd} />;
  const waits = phase === 'waiting', stream = waits && now.saying ? (now.saying.trim().endsWith('?') ? splitAsk(now.saying) : { react: now.saying, ask: '' }) : null;
  // Being cut off should be felt: what they just said is what counts now, and the question steps back.
  const last = yours ? turn.lines[turn.lines.length - 1] : undefined, words = stream ?? (last?.as === 'cut' ? { react: seen.ask, ask: last.text } : seen);
  const mood = a.live ? 'Listening to you' : talks ? 'Talking' : them.role;
  return (
    <div class="room">
      <header class="room-top">
        <IconButton icon="close" label="Leave the interview" onClick={pause} />
        <div><Clock seconds={tape.clock} of={plan.minutes * 60} /><Sound /><IconButton icon="pause" label="Pause" onClick={pause} /></div>
      </header>
      <div class="room-in">
        <div class="room-them">
          <Face who={plan.who} size={phone ? 72 : 184} />
          <div><strong>{them.name}</strong><span class={`room-mood${a.live || talks ? ' on' : ''}`}>{(a.live || talks) && <i class="room-bars" aria-hidden="true"><b /><b /><b /></i>}{mood}</span></div>
        </div>
        <div class="room-talk">
          <div class={`room-says${waits && !stream ? ' then' : ''}`} aria-live="polite" aria-busy={waits}>
            {words.react && <p class={words.ask || stream ? 'room-react' : 'room-ask'}>{words.react}</p>}
            {words.ask && <h1 class={`room-ask${words.ask.length > 200 ? ' long' : ''}`}>{words.ask}</h1>}
            {seen.aside && !waits && <p class="room-aside">{seen.aside}</p>}
          </div>
          {waits && !stream && <p class="room-busy" role="status">{busyLine(plan.seed, tape.turns.length, plan.who)}<span class="btn-dots" aria-hidden="true"><i /><i /><i /></span></p>}
          {waits && (now.slow || stuck) && <div class="room-slow"><p>This is taking longer than usual.</p><Button size="s" onClick={() => room.goOn()}>Go on without it</Button></div>}
          {yours && (
            <section class="room-you" aria-label={theirs ? 'Your question' : 'Your answer'}>
              <AnswerBox a={a} label={theirs ? `Your question for ${them.first}` : 'Your answer'} onSend={() => void send()} box={box} rows={phone ? 2 : 3} />
              {unheard && !a.words && <p class="soft" role="status">Nothing was heard. Say it again, or type it.</p>}
              <Buttons a={a} go={go1} theirs={theirs} onSend={() => void send()} onListen={listen} onAloud={() => put('', Math.max(1000, performance.now() - calm.current))} />
              {!a.words && !a.live && (
                <p class="room-help">
                  {voice.can && speaks() && <LinkButton onClick={() => { unhush(); room.repeat(); }}>Say it again</LinkButton>}
                  {theirs ? <LinkButton onClick={() => put('No, that is everything.')}>{said && turn.lines.some((l) => l.by === 'you') ? 'No more questions' : 'I have no questions'}</LinkButton> : <Stuck first={them.first} hinted={turn.lines.some((l) => l.as === 'hint')} theo={plan.who === 'theo'} tech={turn.item.slot === 'tech'} onStuck={put} />}
                </p>
              )}
            </section>
          )}
          {phase === 'over' && <div class="room-you"><Button ref={go1} kind="main" size="l" onClick={onEnd}>{tape.day ? 'Back to the schedule' : `See what ${them.first} thought`}</Button></div>}
          {now.note && <p class="room-note" role="status">{now.note}</p>}
        </div>
      </div>
    </div>
  );
}
const busyLine = (seed: number, turn: number, who: Tape['plan']['who']): string => new Rng(seed).fork(`busy${turn}`).pick(MANNER[who].busy);

/** One thing to press at a time: start talking, then say that you are done. */
function Buttons({ a, go: ref, theirs, onSend, onListen, onAloud }: { a: Answering; go: { current: HTMLButtonElement | null }; theirs: boolean; onSend(): void; onListen(): void; onAloud(): void }) {
  const done = theirs ? 'Ask it' : 'That is my answer';
  if (a.live) return <div class="room-do"><Button ref={ref} kind="main" size="l" hot="Space" onClick={onSend}>{done}</Button><Button size="l" icon="stop" onClick={onListen}>Stop listening</Button></div>;
  if (a.words) return <div class="room-do"><Button ref={ref} kind="main" size="l" hot="Ctrl Enter" onClick={onSend}>{done}</Button>{a.can && <Button size="l" icon="mic" onClick={onListen}>Say more</Button>}</div>;
  if (a.can) return <div class="room-do"><Button ref={ref} kind="main" size="l" icon="mic" hot="Space" onClick={onListen}>{theirs ? 'Ask out loud' : 'Answer out loud'}</Button></div>;
  return <div class="room-do"><Button ref={ref} size="l" onClick={onAloud}>I said it out loud</Button></div>;
}

/** A way out of a question. The first time it gets them a hint, the second time it lets the question go. */
function Stuck({ first, hinted, theo, tech, onStuck }: { first: string; hinted: boolean; theo: boolean; tech: boolean; onStuck(words: string): void }) {
  return <LinkButton onClick={() => onStuck(tech ? 'I do not know this one.' : 'I am stuck.')}>{hinted ? 'Move on to the next one' : theo ? `Ask ${first} for a hint` : tech ? 'I do not know this one' : 'I am stuck'}</LinkButton>;
}

/** Stopped for now. The question is put away, so a pause is a rest and not more time to think. */
function Paused({ first, who, said, day, onGo, onEnd }: { first: string; who: Tape['plan']['who']; said: boolean; day: boolean; onGo(): void; onEnd(): void }) {
  return (
    <div class="room room-soon">
      <Face who={who} size={96} />
      <h1>{first} is waiting for you.</h1>
      <p class="soft">The clock has stopped and everything you said is saved. When you carry on, {first} asks the last question again.</p>
      <div class="row"><Button kind="main" size="l" autoFocus onClick={onGo}>Carry on</Button><Button size="l" onClick={onEnd}>{!said ? 'Leave' : day ? 'End it and go back to the schedule' : 'End it and see the report'}</Button></div>
      {said && <LinkButton onClick={() => go(day ? 'superday' : 'interviews')}>Come back to it later</LinkButton>}
    </div>
  );
}
