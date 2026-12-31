/**
 * What the oil and gas drills share: who a question is about, and amounts for one barrel, for one day and in the ground, written the way people in the business say them.
 *
 * There is no `companyName` here. Nearly every good name in this business belongs to a real company, so a question says where somebody drills: "An oil producer in the Eagle Ford".
 */
import { say } from '~/core/fmt';
import { roundTo } from '~/core/num';
import type { Rng } from '~/core/rng';
import { DAYS } from '~/finance/energy/units';
import { places } from '../acct/_kit';

export { addsUp, ask, blank, cardSteps, deal, draw, gaveUp, places, whole, type Card } from '../acct/_kit';
export { mx, usd } from '../lbo/_kit';
export { DAYS, GALLONS, HOURS, MADE_UP, MCF_PER_BOE } from '~/finance/energy/units';

const FIELDS = {
  oil: ['the Midland Basin', 'the Delaware Basin', 'the Eagle Ford', 'the Bakken', 'the DJ Basin', 'the Powder River Basin', 'the Uinta Basin', 'the Anadarko Basin'],
  gas: ['the Haynesville', 'the Marcellus', 'the Utica', 'the Fayetteville', 'the Barnett', 'the San Juan Basin'],
} as const;

/** Where a question puts its producer. All of Utah pumped 186,000 barrels a day in 2025 and all of Wyoming 289,000, so nobody there is as large as the producers in these drills. */
const HOMES = { oil: [...FIELDS.oil.filter((x) => !/Uinta|Powder River/.test(x)), 'the Permian Basin'], gas: FIELDS.gas } as const;
/** "An oil producer in the Eagle Ford", to start a sentence with. */
export const producer = (rng: Rng, makes: 'oil' | 'gas' = 'oil'): string => `${makes === 'oil' ? 'An oil' : 'A gas'} producer in ${rng.pick(HOMES[makes])}`;
/** For a question that takes about 5% of production tax: North Dakota takes twice that. */
export const lowTax = (who: string): string => who.replace('the Bakken', 'the Midland Basin');
/** So many fields that are not the same, for a table with several producers in it. */
export const fields = (rng: Rng, count: number, makes: 'oil' | 'gas' = 'oil'): string[] => rng.some([...FIELDS[makes]], count).map((x) => x.replace(/^the /, ''));

/** Dollars for one barrel, mcf, acre or gallon: "$70", "$3.50", "$1,250". */
export const each = (x: number): string => say(roundTo(x, 4), 'ps', Math.abs(roundTo(x, 0) - x) < 1e-9 ? 0 : 2);
/** "24,000 barrels a day". */
export const daily = (x: number, what = 'barrels'): string => `${say(x, 'int')} ${what} a day`;
/** Reserves, or what was made in a year, in millions: "12.5 million barrels". */
export const inMillions = (x: number, what = 'barrels'): string => `${say(x, 'num', places(x))} million ${what}`;
/** Barrels a day over a year, in millions of barrels. */
export const overYear = (perDay: number): number => (perDay * DAYS) / 1e6;
