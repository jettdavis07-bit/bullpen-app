/**
 * One interview while it is going on. It keeps the tape, asks Claude once for each answer, and always knows a way on when Claude does not come back.
 * The screen draws what is here and hands over what the person said; nothing in this file knows about buttons.
 */
import { ai, AiError, askClaude } from '~/core/ai';
import { CAST } from '~/core/cast';
import type { Drill } from '~/core/exercise';
import { answered, begin, cutIn, moveOn, onScreen, openingOf, patience, respond, wholeAnswer } from './flow';
import { countWords, figuresIn, nothingThere } from './marks';
import { priorLines, prompt, readReply, spokenSoFar, wordsDone, type Reading } from './reply';
import { mayFollow, type Pool } from './script';
import type { Item, Line, Tape, Turn } from './types';

export interface Now {
  tape: Tape;
  phase: 'yours' | 'waiting' | 'over';
  /** What they are saying, while it arrives. */
  saying: string;
  /** Nothing has come for a while: offer a way on. */
  slow: boolean;
  /** One line about what is not working, when something is not. */
  note: string;
  paused: boolean;
}
export interface RoomOptions {
  name: string;
  /** What the person has told us about themselves. Theirs, so it only goes into prompts as material. */
  about: string;
  /** Says it out loud, or does nothing. */
  say(words: string): void;
  save(t: Tape): void;
  /** What they had written down for this question. */
  prepared(i: Item): string;
}
export interface Answer { text: string; ms: number; spoken?: boolean }
export interface Room {
  get(): Now;
  on(f: () => void): () => void;
  answer(a: Answer): void;
  /** Gives up on Claude for this answer. */
  goOn(): void;
  pause(): void;
  resume(): void;
  /** Time goes by. `quiet` is how long nothing has been heard or typed. */
  pass(seconds: number, quiet: number, busy: boolean): void;
  /** Have they been going on so long that this person would cut in? */
  runsOn(words: number): boolean;
  /** Cuts in. What they had said goes down first; what they were typing stays where it is. */
  interrupt(a: Answer | null): void;
  /** Says the question again. */
  repeat(): void;
  /** Stops here. The tape is ready to be filed. */
  end(): Tape;
  /** Leaves the room without ending it. */
  close(): void;
}

/** Seconds without a word from Claude before the person is offered a way on. */
export const SLOW = 8;
/** Claude will not come back in this interview, whatever we ask. */
const GONE = new Set(['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed', 'unavailable', 'session_expired']);

export function openRoom(start: Tape, pool: Pool, drills: readonly Drill[], o: RoomOptions): Room {
  const ears = new Set<() => void>(), p = start.plan, first = CAST[p.who].first;
  let now: Now = { tape: start, phase: 'yours', saying: '', slow: false, note: '', paused: start.turns.length > 0 }, asking: AbortController | null = null, gone = !start.live, told = 0, waited = 0, unsaved = 0, closed = false;
  const set = (x: Partial<Now>): void => { now = { ...now, ...x }; ears.forEach((f) => f()); };
  const keep = (x: Partial<Tape>): void => { const tape = { ...now.tape, ...x }; set({ tape }); unsaved = 0; o.save(tape); };
  /** Nothing is said out loud while it is paused. */
  const speak = (w: string): void => { if (!now.paused && w) o.say(w); };
  const said = (a: Answer): Line => ({ by: 'you', as: 'answer', text: a.text.trim(), ms: Math.round(a.ms), ...(a.spoken ? { spoken: true } : {}) });
  const last = (): Turn => now.tape.turns[now.tape.turns.length - 1], earlier = (): Turn[] => now.tape.turns.slice(0, -1);
  const put = (t: Turn): Turn[] => [...earlier(), t];

  /** Asks Claude about the newest answer. Null when there is nothing to use, for any reason. */
  async function read(before: Turn, line: Line): Promise<{ r: Reading | null; heard: string }> {
    const { item } = before, clock = now.tape.clock, more = mayFollow(p, before, clock), said = wholeAnswer(before, line.text), stop = (asking = new AbortController());
    let heard = '';
    waited = 0;
    set({ phase: 'waiting', saying: '', slow: false });
    const o2 = { more, before: before.lines, long: item.slot === 'ask' };
    // Going on must work at once, even where Claude is slow to hear that it was stopped.
    const stopped = new Promise<never>((_, no) => stop.signal.addEventListener('abort', () => no(new AiError('cancelled', ''))));
    try {
      const a = await Promise.race([stopped, askClaude(prompt({ who: p.who, item, before: priorLines(before), said, figures: item.figures ? figuresIn(item, said, drills) : undefined, more, about: o.about, opening: openingOf(earlier()), prepared: o.prepared(item) }), {
        signal: stop.signal,
        onText: (raw) => {
          if (stop.signal.aborted) return;
          const s = spokenSoFar(raw);
          if (s && s !== now.saying) set({ saying: s, slow: false });
          // The words are complete before the marks are. Say them now, so nobody waits for data.
          if (!heard && wordsDone(raw)) { heard = readReply(raw, item, o2).say; speak(heard); }
        },
      })]);
      return { r: readReply(a.text, item, o2), heard };
    } catch (e) {
      const { code, say, partial } = e as AiError;
      if (closed) return { r: null, heard };
      const limit = /limit for now/.test(say ?? '');
      if (limit || GONE.has(code) || ai.get() === 'off') {
        gone = true;
        set({ note: `${limit ? 'You have reached your Claude limit for now.' : code === 'not_granted' ? 'Claude is not allowed on this page. You can change that in its Permissions menu.' : 'Claude is not available right now.'} ${first} goes on from a written list, and you mark the rest yourself at the end.` });
      } else set({ note: before.score == null ? 'That answer was not marked. You can mark it yourself at the end.' : 'That answer was not marked. Your mark is for what you said before it.' });
      // What was said before the line dropped still counts, unless Claude took it back.
      const r = code !== 'refused' && code !== 'cancelled' && partial ? readReply(partial, item, o2) : null;
      return { r: r?.say || r?.marks ? r : null, heard };
    } finally { asking = null; }
  }

  /** Works out what they say to the newest answer and what comes next. Also picks up an answer that was still waiting when the page closed. */
  async function react(): Promise<void> {
    const t = last(), line = t.lines[t.lines.length - 1], before: Turn = { ...t, lines: t.lines.slice(0, -1) }, whole = wholeAnswer(before, line.text);
    const { r, heard } = !gone && ai.get() !== 'off' && line.text && !nothingThere(whole) ? await read(before, line) : { r: null, heard: '' };
    if (closed) return;
    const done = answered({ ...before, seconds: last().seconds }, line, r, drills), x = respond(p, done, earlier(), now.tape.clock, r);
    let turns = put({ ...done, lines: [...done.lines, x.line] }), over = false;
    // Only what has not been heard yet is read out.
    const rest = heard && x.line.text.startsWith(heard) ? x.line.text.slice(heard.length).trim() : heard ? '' : x.line.text, words = [rest];
    if (!x.wait) { const y = moveOn(p, pool, turns, now.tape.clock); turns = y.turns; over = y.over; words.push(turns[turns.length - 1].lines.at(-1)!.text); }
    told = 0;
    set({ phase: over ? 'over' : 'yours', saying: '', slow: false });
    keep({ turns, ...(over ? { ended: 'finished' as const } : {}) });
    words.forEach(speak);
  }

  const room: Room = {
    get: () => now,
    on: (f) => { ears.add(f); return () => void ears.delete(f); },
    answer(a) {
      if (now.phase !== 'yours' || now.paused) return;
      const t = last();
      set({ note: '' });
      keep({ turns: put({ ...t, lines: [...t.lines, said(a)] }) });
      void react();
    },
    goOn: () => asking?.abort(),
    pause: () => { if (!now.paused && now.phase !== 'over') { set({ paused: true }); keep({}); } },
    resume() {
      if (!now.paused) return;
      set({ paused: false });
      // The page may have closed while an answer was still being read.
      if (now.phase !== 'over' && last().lines[last().lines.length - 1].by === 'you') { if (!asking) void react(); } else room.repeat();
    },
    pass(seconds, quiet, busy) {
      if (now.paused || closed) return;
      if (now.phase === 'waiting') { waited += seconds; if (!now.slow && !now.saying && waited >= SLOW) set({ slow: true }); return; }
      if (now.phase !== 'yours') return;
      const t = last(), tape = { ...now.tape, clock: now.tape.clock + seconds, turns: put({ ...t, seconds: t.seconds + seconds }) };
      set({ tape });
      unsaved += seconds;
      if (unsaved >= 15) keep({});
      const nudge = busy ? null : patience(p, t, quiet, told);
      if (nudge) { told++; keep({ turns: put({ ...last(), lines: [...last().lines, nudge] }) }); speak(nudge.text); }
    },
    runsOn: (words) => now.phase === 'yours' && !now.paused && !!cutIn(p, last(), words),
    interrupt(a) {
      const t = last(), cut = cutIn(p, t, Infinity);
      if (!cut || now.phase !== 'yours') return;
      const part: Line[] = a?.text.trim() ? [said(a)] : [];
      keep({ turns: put({ ...t, lines: [...t.lines, ...part, cut] }) });
      speak(cut.text);
    },
    repeat: () => { const s = onScreen(now.tape.turns); speak(s.ask || s.react); },
    end() {
      closed = true;
      asking?.abort();
      // A question nobody got to answer is not part of the interview.
      const turns = now.tape.turns.filter((t) => t.lines.some((l) => l.by === 'you'));
      return { ...now.tape, turns, ended: now.phase === 'over' ? 'finished' : 'cut' };
    },
    close() { closed = true; asking?.abort(); o.save(now.tape); },
  };

  if (!start.turns.length) { keep({ turns: begin(p, pool, o.name) }); last()?.lines.forEach((l) => speak(l.text)); }
  if (!last() || start.ended === 'finished') now = { ...now, phase: 'over', paused: false };
  return room;
}

const lines = (t: Tape): string[] => t.turns.flatMap((x) => x.lines.map((l) => l.text));
/** Has `a` got further than `b`, or somewhere else? The clock does not count: it runs on a page that nobody is at. */
export function further(a: Tape, b: Tape): boolean { const x = lines(a), y = lines(b); return x.length > y.length || (x.length === y.length && x.some((l, i) => l !== y[i])); }

/** Is this enough for a report? An answer or two is not an interview. */
export const worthFiling = (t: Tape): boolean => t.turns.some((x) => x.lines.some((l) => l.by === 'you' && (countWords(l.text) > 0 || !!l.ms)));
