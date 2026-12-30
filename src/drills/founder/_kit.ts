/** What the drills on founder finance share: small amounts written out in full, the products a question can be about, and helpers from the other topics. */
import { say } from '~/core/fmt';
import { roundTo } from '~/core/num';
import type { Rng } from '~/core/rng';
import { companyName } from '../kit';

export { addsUp, ask, blank, cardSteps, deal, draw, gaveUp, places, whole, type Card } from '../acct/_kit';
export { mx, usd } from '../lbo/_kit';
export { cash, count } from '~/finance/startup/words';

/** Dollars as they are, with both cents or none: "$1,250", "$7.50", "-$8". */
export const dollars = (x: number): string => say(roundTo(x, 2), 'ps');
/** A name for a young company that sells software. */
export const startup = (rng: Rng): string => companyName(rng, 'software');

/** Things that are sold by the month, to follow "You run". */
const APPS = ['a booking app for hair salons', 'an invoicing tool for plumbers', 'a scheduling tool for cafes', 'a math app for high school students', 'a payroll service for small restaurants', 'a meal-planning app', 'a stock-keeping tool for flower shops', 'an app for dog walkers', 'a practice app for piano students', 'a parking app for small towns'];
export const app = (rng: Rng): string => rng.pick(APPS);
