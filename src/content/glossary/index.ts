/** The glossary: every term in docs/terms.md, one file for each heading there. Behind each word with a dotted line under it. */
import { termId } from '~/core/rich';
import { accounting } from './accounting';
import { buyouts } from './buyouts';
import { discounting } from './discounting';
import { energy } from './energy';
import { founder } from './founder';
import { job } from './job';
import { markets } from './markets';
import { math } from './math';
import { mergers } from './mergers';
import { search } from './search';
import type { Term } from './types';
import { valuation } from './valuation';
import { value } from './value';

export type { Term } from './types';

export const glossary: readonly Term[] = [accounting, value, valuation, discounting, mergers, buyouts, energy, markets, founder, math, job].flat().map((e) => ({ id: termId(e.name), ...e }));

const byName = new Map<string, Term>(glossary.flatMap((t) => [t.id, ...(t.aka ?? []).map(termId)].map((k) => [k, t] as const)));

/** A term by its id, its name or anything else it is called: "net-debt", "Net debt", "NWC". */
export const term = (id: string): Term | undefined => byName.get(termId(id));

/** The terms that fit best, best first: "ebitda marg", "net wrking capital", "money owed to suppliers". */
export const searchTerms = (query: string, max = 8): Term[] => search(glossary, query, max);
