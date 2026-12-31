/** Hearing and being heard. Both are null in many browsers and on phones, so the words are always on the page as well. */
import { CAST } from './cast';
import type { CastId, Rich } from './exercise';
import { use, type Dictation, type ListenState, type SpeakLine, type SpeakState, type Tts } from './platform';
import { text } from './rich';

type Watch = { on(f: () => void): () => void };
const emitter = () => { const ears = new Set<() => void>(); return { fire: () => ears.forEach((f) => f()), on: (f: () => void) => { ears.add(f); return () => void ears.delete(f); } }; };

export interface SpeakerState { can: boolean; state: SpeakState; /** The line being read, by its id. */ line: string | null }
let tts: Tts | null = null, speaking: SpeakerState = { can: false, state: 'idle', line: null };
const heard = emitter();
const say = (p: Partial<SpeakerState>): void => { speaking = { ...speaking, ...p }; heard.fire(); };

export const speaker: Watch & { get(): SpeakerState; speak(who: CastId, words: Rich, o?: { rate?: number }): Promise<boolean>; read(lines: { who: CastId; words: Rich; id?: string }[], o?: { rate?: number }): Promise<boolean>; stop(): void; pause(): void; resume(): void } = {
  on: heard.on,
  get: () => speaking,
  speak: (who, words, o) => speaker.read([{ who, words }], o),
  /** Resolves true when everything was heard, false when it was stopped or could not be. Never rejects. */
  async read(lines, o = {}) {
    if (!tts) return false;
    const out: SpeakLine[] = lines.flatMap((l) => split(spoken(l.words)).map((t, i) => ({ text: t, voice: CAST[l.who].voice, rate: CAST[l.who].rate * (o.rate ?? 1), language: 'en', id: l.id ?? `${i}`, gapBeforeMs: i ? 120 : 350 })));
    if (!out.length) return true;
    try { await tts.speak(out.slice(0, 100)); return true; } catch (e) {
      const code = (e as { code?: string })?.code;
      if (code === 'not_granted' || code === 'unavailable') { tts = null; say({ can: false, state: 'idle', line: null }); }
      return false;
    }
  },
  stop: () => void tts?.stop().catch(() => {}),
  pause: () => void tts?.pause().catch(() => {}),
  resume: () => void tts?.resume().catch(() => {}),
};

/** How a sentence full of finance should be said out loud. */
export function spoken(src: Rich): string {
  return text(src)
    .replace(/\(\$([\d.,]+)\s?m\)/g, 'negative $$$1 million').replace(/\$([\d.,]+)\s?bn\b/g, '$$$1 billion').replace(/\$([\d.,]+)\s?m\b/g, '$$$1 million')
    .replace(/(\d)x\b/g, '$1 times').replace(/\bbps\b/g, 'basis points').replace(/\/bbl\b/g, ' a barrel').replace(/\/mcf\b/g, ' per M C F').replace(/\bboe\/d\b/g, 'barrels a day')
    .replace(/\bEV\/EBITDA\b/g, 'E V to EBITDA').replace(/\bP\/E\b/g, 'P E').replace(/\bD&A\b/g, 'D and A').replace(/\bPP&E\b/g, 'P P and E').replace(/\bM&A\b/g, 'M and A').replace(/\bLBO\b/g, 'L B O').replace(/\bDCF\b/g, 'D C F').replace(/\bWACC\b/g, 'whack').replace(/\bSG&A\b/g, 'S G and A')
    .replace(/\s\*\s/g, ' times ').replace(/\s\/\s/g, ' divided by ').replace(/\s=\s/g, ' equals ').replace(/\s\+\s/g, ' plus ').replace(/[ \t]+/g, ' ').trim();
}
function split(s: string, max = 1500): string[] {
  const out: string[] = [];
  for (const p of s.split(/\n+/)) {
    let cur = '';
    for (const x of p.match(/[^.!?]+[.!?]*\s*/g) ?? []) { if ((cur + x).length > max) { out.push(cur.trim()); cur = ''; } cur += x; }
    if (cur.trim()) out.push(cur.trim().slice(0, 2000));
  }
  return out;
}

export interface MicState { can: boolean; state: ListenState; /** The guess at what is being said right now. */ guess: string; /** Why it is not working, ready to show. */ problem: string }
let dict: Dictation | null = null, mic: MicState = { can: false, state: 'idle', guess: '', problem: '' }, sink: ((words: string) => void) | null = null;
const listened = emitter();
const tell = (p: Partial<MicState>): void => { mic = { ...mic, ...p }; listened.fire(); };

export const ear: Watch & { get(): MicState; start(onWords: (words: string) => void): Promise<boolean>; stop(): Promise<void> } = {
  on: listened.on,
  get: () => mic,
  /** Call straight from a click. `onWords` gets each finished phrase, ready to append. */
  start(onWords) {
    if (!dict) return Promise.resolve(false);
    speaker.stop();
    sink = onWords;
    tell({ problem: '', state: 'starting' });
    return dict.start().then(() => true, (e: { code?: string }) => {
      const code = e?.code;
      if (code === 'unavailable') { dict = null; tell({ can: false }); }
      tell({ state: 'idle', problem: code === 'not_granted' ? 'The microphone is blocked for this page. You can type instead, or allow it from the page’s Permissions menu.' : code === 'rate_limited' ? 'The microphone is busy. Try again in a moment, or type.' : code === 'stopped' || code === 'dismissed' ? '' : 'I could not hear you. Try again, or type.' });
      return false;
    });
  },
  stop: () => dict?.stop().catch(() => {}) ?? Promise.resolve(),
};

/** Called once at the start. Nothing is asked of the person until they press a button. */
export function findVoice(): void {
  void use('tts').then((t) => {
    if (!t) return;
    tts = t;
    t.onState(({ state }) => say({ state, line: state === 'idle' ? null : speaking.line }));
    t.onLine(({ id }) => say({ line: id ?? null }));
    say({ can: true });
  });
  void use('dictation').then((d) => {
    if (!d) return;
    dict = d;
    d.onPartial(({ text: g }) => tell({ guess: g }));
    d.onFinal(({ text: w }) => { tell({ guess: '' }); sink?.(w); });
    d.onState(({ state }) => {
      const unfinished = state === 'idle' && mic.guess.trim();
      if (unfinished) sink?.(unfinished);
      tell({ state, ...(state === 'idle' ? { guess: '' } : {}), ...(unfinished ? { problem: 'Listening stopped. Check the last few words.' } : {}) });
    });
    tell({ can: true });
  });
}
