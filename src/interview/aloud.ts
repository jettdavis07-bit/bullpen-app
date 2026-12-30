/** The interviewer's voice. The shared speaker drops the line it is on when it is given another; here a second line waits for the first, so a word back and the next question run on like speech. */
import { CAST } from '~/core/cast';
import type { CastId } from '~/core/exercise';
import { use, type SpeakLine } from '~/core/platform';
import { speaker, spoken } from '~/core/voice';

/** Set when the person stopped the voice. It stays quiet until they press something again. */
let hushed = false, watching = false;

export interface Said { who: CastId; words: string }
/** Reads these after whatever is being read. Does nothing where there is no voice, and never fails out loud. */
export async function sayNext(lines: readonly Said[]): Promise<void> {
  if (hushed) return;
  const t = await use('tts');
  if (!t || hushed) return;
  if (!watching) { watching = true; t.onState(({ state, reason }) => { if (state === 'idle' && reason === 'viewer_stopped') hushed = true; }); }
  const out: SpeakLine[] = lines.filter((l) => l.words.trim()).map((l, i) => ({ text: spoken(l.words).slice(0, 1900), voice: CAST[l.who].voice, rate: CAST[l.who].rate, language: 'en', gapBeforeMs: i ? 420 : 120 }));
  if (out.length) await t.add(out).then(() => {}, () => {});
}
/** Stops what is being read, and anything still waiting. */
export function hush(): void { hushed = true; speaker.stop(); }
/** Call from a press: the voice may be used again. */
export function unhush(): void { hushed = false; }
export const talking = (): boolean => speaker.get().state !== 'idle';
