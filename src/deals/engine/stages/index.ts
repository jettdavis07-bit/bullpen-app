/** The usual scenes of a sale, in order. */
import type { Step } from '../model';
import { bids } from './bids';
import { buyers } from './buyers';
import { call } from './call';
import { close } from './close';
import { finals } from './final';
import { meetings } from './meetings';
import { papers } from './papers';
import { pitch } from './pitch';

export const STEPS: readonly Step[] = [...call, ...pitch, ...papers, ...buyers, ...bids, ...meetings, ...finals, ...close];
