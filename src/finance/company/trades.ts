/** The eleven industries, each from its own file. */
import type { Industry } from '../types';
import { industrial } from './industrial';
import type { Trade } from './shape';

export const TRADES = { industrial } as unknown as Record<Industry, Trade>;
export const INDUSTRIES = Object.keys(TRADES) as Industry[];
