/** What every engine for deals asks of its input first. A box on the screen that was just emptied hands over NaN, and one of those would run through a whole model without a word. */
import { need } from '../tvm';

const sound = (x: unknown): boolean => (typeof x === 'number' ? Number.isFinite(x) : typeof x !== 'object' || Object.values(x ?? {}).every(sound));
/** Stops with a sentence when any number in here, however deep, is not one. What is undefined was left out, and that is fine. */
export const onlyNumbers = (...given: readonly unknown[]): void => need(sound(given), 'Every amount, rate and year has to be a number.');
/** A tax rate that leaves something over. */
export const taxRates = (...rates: readonly number[]): void => need(rates.every((t) => t >= 0 && t < 1), 'A tax rate has to be between 0% and 100%.');
