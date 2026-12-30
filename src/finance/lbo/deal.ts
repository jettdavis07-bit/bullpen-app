/** One whole buyout: the day of the deal, the years, and a sale at the end of each of them. */
import { check, open } from './entry';
import { sell } from './exit';
import { project } from './run';
import type { LboInput, LboResult } from './types';

/** The whole deal. Bad deals run and show how bad they are. Inputs that cannot describe a deal throw a sentence a person can read. */
export function runLbo(input: LboInput): LboResult {
  check(input);
  const opening = open(input), { loans, years } = project(input), multiple = input.exit?.multiple ?? opening.multiple;
  const exits = years.map((_, i) => sell(input, opening, years.slice(0, i + 1), multiple)), exit = exits[(input.exit?.year ?? 5) - 1];
  return { input, opening, loans, years, exits, exit, moic: exit.moic, irr: exit.irr };
}
