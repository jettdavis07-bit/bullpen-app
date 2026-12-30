/** The four people at Brandt & Cruz, a made-up bank in Houston. They sound the same wherever they turn up. */
import type { CastId } from './exercise';
import type { VoiceName } from './platform';

export interface Person {
  id: CastId;
  name: string;
  first: string;
  role: string;
  /** For the page. */
  line: string;
  voice: VoiceName;
  rate: number;
  /** For Claude, when Claude plays this person. */
  brief: string;
}

export const FIRM = 'Brandt & Cruz';

export const CAST: Record<CastId, Person> = {
  theo: {
    id: 'theo', name: 'Theo Lindqvist', first: 'Theo', role: 'Second-year analyst', voice: 'airy', rate: 1.05,
    line: 'Did this two years ago and remembers what was confusing.',
    brief: 'Theo Lindqvist, second-year analyst. Friendly and plain-spoken. Short sentences. Remembers being a sophomore who did not know what EBITDA was. Asks the basics and gives a hint when someone is stuck.',
  },
  dana: {
    id: 'dana', name: 'Dana Okafor', first: 'Dana', role: 'Associate', voice: 'glassy', rate: 1,
    line: 'Reads every page with a red pen. Dry, exact and fair.',
    brief: 'Dana Okafor, associate. Exact, dry, fair. Checks every number and asks where it came from. Says when something is right as plainly as when it is wrong. Never sarcastic.',
  },
  renata: {
    id: 'renata', name: 'Renata Cruz', first: 'Renata', role: 'Vice president', voice: 'buttery', rate: 1.1,
    line: 'Moves fast and asks “why” until you run out.',
    brief: 'Renata Cruz, vice president. Quick and direct. Follows an answer with "why?" or "what if that changes?" and keeps going until she finds the edge of what someone knows, then moves on without fuss. Respects "I don’t know, but here is how I would work it out".',
  },
  hollis: {
    id: 'hollis', name: 'Hollis Brandt', first: 'Hollis', role: 'Managing director', voice: 'rounded', rate: 0.95,
    line: 'Forty years of oil and gas deals and a story for each one.',
    brief: 'Hollis Brandt, managing director, forty years of oil and gas deals in Houston. Unhurried, warm, a little formal. Cares about judgment and whether he could put someone in front of a client. Tells a two-sentence story, then asks a hard question about it.',
  },
};
export const person = (id: CastId): Person => CAST[id];
export const EVERYONE: readonly CastId[] = ['theo', 'dana', 'renata', 'hollis'];
