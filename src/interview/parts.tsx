/** Small pieces every interview screen uses: who is across the table, the clock, the voice, and a decision in a word. */
import type { ComponentChildren } from 'preact';
import { small } from '~/core/app';
import { CAST } from '~/core/cast';
import type { CastId } from '~/core/exercise';
import { clock } from '~/core/fmt';
import { dayOf, daysBetween, near, shortDay, today } from '~/core/time';
import { speaker } from '~/core/voice';
import { IconButton } from '~/ui/controls';
import { Face } from '~/ui/Face';
import { useSource } from '~/ui/hooks';
import { Icon } from '~/ui/Icon';
import { hush, unhush } from './aloud';
import type { Call } from './decide';
import { CALL_WORDS } from './findings';
import { KIND_WORDS } from './script';
import { speaks } from './start';
import type { Kind, Tape } from './types';

/** Remembers a small choice, like whether the clock is showing. */
export const prefer = (key: 'clock' | 'sound' | 'kind' | 'minutes', value: string | number | boolean): void => small.set({ [`interview.${key}`]: value } as ReturnType<typeof small.get>);

/** A face with a name and a role beside it. `line` goes under them. */
export function Who({ who, size = 56, line }: { who: CastId; size?: number; line?: ComponentChildren }) {
  const p = CAST[who];
  return <div class="iv-who"><Face who={who} size={size} /><div><strong>{p.name}</strong><span>{p.role}</span>{line && <p>{line}</p>}</div></div>;
}

/** Time used, out of the time there is. Pressing it puts it away, and that is remembered. */
export function Clock({ seconds, of }: { seconds: number; of: number }) {
  const on = useSource(small)['interview.clock'] !== false, toggle = () => prefer('clock', !on);
  if (!on) return <IconButton icon="clock" label="Show the clock" onClick={toggle} />;
  return <button type="button" class="iv-clock" aria-label={`${clock(seconds)} of ${clock(of)} used. Put the clock away`} title="Put the clock away" onClick={toggle}><Icon name="clock" size={18} /><span>{clock(seconds)}</span><small>of {clock(of)}</small></button>;
}

/** Turns the interviewers’ voices on and off. Not drawn where the browser has no voice. */
export function Sound() {
  const { can } = useSource(speaker);
  useSource(small);
  if (!can) return null;
  const on = speaks();
  return <IconButton icon="speaker" label={on ? 'Turn the voice off' : 'Turn the voice on'} pressed={on} onClick={() => { prefer('sound', !on); if (on) hush(); else unhush(); }} />;
}

/** The decision in a word: "Next round", "Maybe", "Not yet". */
export const CallWord = ({ call }: { call: Call }) => <span class={`iv-call iv-call-${call}`}>{CALL_WORDS[call]}</span>;

/** What an interview was, in a few words: "First round with Theo". */
export const nameOf = (k: { mode: Tape['mode']; kind: Kind; who: CastId }): string => (k.mode === 'camera' ? 'Answers to a camera' : `${k.mode === 'superday' ? 'Superday' : KIND_WORDS[k.kind].name} with ${CAST[k.who].first}`);
/** "today", "yesterday", "Dec 12". */
export const whenWas = (at: number): string => { const d = dayOf(at); return daysBetween(d, today()) < 2 ? near(d) : shortDay(d); };
/** Waits for something to be saved on this device. The account can take longer, or be out of reach, and nobody should stand waiting for it. */
export const saved = (p: Promise<unknown>): Promise<unknown> => Promise.race([p.catch(() => {}), new Promise((ok) => setTimeout(ok, 1500))]);
/** Set by pressing "Carry on" somewhere else, so the room does not ask a second time. Reloading the page clears it, and then the room waits for them. */
export const carryOn = { pressed: false };
