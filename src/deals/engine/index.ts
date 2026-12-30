/** The deals. Being written: see docs/briefs/dl-deals.md, part DL1. */
import type { DealEngine } from '../types';

export const engine: DealEngine = {
  mandates: [],
  fresh() { throw new Error('There are no deals yet.'); },
  play() { throw new Error('There are no deals yet.'); },
};
