/** What someone is saying or typing. Both go into the same box, so an answer can start out loud and be finished by hand. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { ear } from '~/core/voice';
import { TextArea } from '~/ui/controls';
import { useEvent, useSource, useTouch } from '~/ui/hooks';
import { countWords } from './marks';
import type { Answer } from './room';

export interface Answering {
  /** Everything so far, without the guess at the words being said right now. */
  text: string;
  /** What the box shows. */
  shown: string;
  /** There is a microphone. */
  can: boolean;
  /** It is on. */
  live: boolean;
  problem: string;
  words: number;
  type(t: string): void;
  /** Call straight from a press. */
  listen(): void;
  stop(): Promise<void>;
  /** Waits for the last words, hands over the whole answer and empties the box. */
  take(): Promise<Answer>;
  /** When the last word came, on the page's own clock. */
  last(): number;
}

const join = (a: string, b: string): string => (a && !/\s$/.test(a) && b ? `${a} ${b}` : a + b);
/** Mostly said out loud, so its pace means something. */
const SPOKEN = 0.6;

export function useAnswer(start = '', onText?: (t: string) => void): Answering {
  const mic = useSource(ear), [text, set] = useState(start), live = mic.state === 'listening' || mic.state === 'starting' || mic.state === 'finishing';
  // `turn` keeps a late word from landing in the next answer. `talk` adds up the time from the first word of each go to the last.
  const now = useRef({ text: start, heard: 0, from: 0, last: performance.now(), talk: 0, since: 0, turn: 0 }), changed = useEvent((t: string) => onText?.(t));
  const put = (t: string): void => { const n = now.current; n.text = t; n.last = performance.now(); n.from ||= n.last; set(t); changed(t); };
  useEffect(() => ear.on(() => { if (!ear.get().guess) return; const n = now.current; n.last = performance.now(); n.from ||= n.last; n.since ||= n.last; }), []);
  useEffect(() => () => void ear.stop(), []);
  return {
    text, can: mic.can, live, problem: mic.problem, words: countWords(text),
    shown: live && mic.guess ? join(text, mic.guess) : text,
    type(t) {
      // The box also shows the guess. It is not theirs until the microphone is sure of it.
      const g = ear.get().guess, i = g ? t.lastIndexOf(g) : -1;
      put(i < 0 ? t : (t.slice(0, i) + t.slice(i + g.length)).replace(/\s+$/, ''));
    },
    listen() {
      const turn = now.current.turn;
      now.current.since = 0;
      void ear.start((w) => { const n = now.current; if (n.turn !== turn || !w.trim()) return; const t = performance.now(); n.talk += n.since ? t - n.since : 0; n.since = t; n.heard += countWords(w); put(join(n.text, w.trim())); });
    },
    stop: () => ear.stop(),
    async take() {
      await ear.stop();
      const n = now.current, said = n.text.trim(), all = countWords(said), out = all > 0 && n.heard >= all * SPOKEN;
      now.current = { text: '', heard: 0, from: 0, last: performance.now(), talk: 0, since: 0, turn: n.turn + 1 };
      set(''); changed('');
      return { text: said, ms: Math.round(out ? n.talk : n.from ? n.last - n.from : 0), ...(out ? { spoken: true } : {}) };
    },
    last: () => now.current.last,
  };
}

/** The box itself. Empty, it says how to use it here: by voice, by hand, or with the phone's own dictation. */
export function AnswerBox({ a, label, onSend, box, rows = 3 }: { a: Answering; label: string; onSend(): void; box?: { current: HTMLTextAreaElement | null }; rows?: number }) {
  const touch = useTouch();
  return (
    <>
      <TextArea ref={box} label={label} hideLabel rows={rows} value={a.shown} onInput={a.type} onEnter={onSend} placeholder={a.live ? 'Listening' : a.can ? 'Or type it here' : touch ? 'Type it here. The microphone key on your keyboard works too.' : 'Type it here'} />
      {a.problem && <p class="field-problem">{a.problem}</p>}
    </>
  );
}
