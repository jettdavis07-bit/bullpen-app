/** The industries, each from its own file. To add one, import it and put it in the list. */
import type { Industry } from '../types';
import { consumer } from './consumer';
import { distribution } from './distribution';
import { healthcare } from './healthcare';
import { industrial } from './industrial';
import { media } from './media';
import { midstream } from './midstream';
import { oilfield } from './oilfield';
import { restaurants } from './restaurants';
import { services } from './services';
import type { Trade } from './shape';
import { software } from './software';
import { upstream } from './upstream';

export const TRADES: Record<Industry, Trade> = { industrial, consumer, healthcare, software, services, distribution, restaurants, media, upstream, midstream, oilfield };
export const INDUSTRIES = Object.keys(TRADES) as Industry[];
