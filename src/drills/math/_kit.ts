/** What the math drills share: rapid rounds built from small question makers, and money written the way people say it. */
import type { RapidTask } from '~/core/exercise';
import { $, fmt, list, n, pct, step, x as times, type Rng, type Step } from '~/drills/kit';
import { whole } from '../acct/_kit';

/** One question of a rapid round, with the short way to do it. */
export type Quick = RapidTask['items'][number] & { trick: string };
/** Makes one kind of quick question. The name is what the round is called when it is in it. */
export type Maker = [name: string, make: (r: Rng) => Quick];

export const num = (ask: string, answer: number, trick: string): Quick => ({ ask, answer, unit: 'num', trick });
export const per = (ask: string, answer: number, trick: string): Quick => ({ ask, answer, unit: 'pct', trick });
export const usd = (ask: string, answer: number, trick: string): Quick => ({ ask, answer, unit: 'usdm', trick });
/** Counts when it is within 2%, or as close as it says. */
export const about = (q: Quick, rel = 0.02): Quick => ({ ...q, within: { rel } });

/** "a 20%", and "an 18%". */
export const an = (x: string): string => `${/^(8|11%|11\.|18%|18\.)/.test(x) ? 'an' : 'a'} ${x}`;
/** "$31.50", and "$72" when there are no cents. */
export const ps = (x: number): string => (whole(x) ? `$${n(x)}` : fmt(x, 'ps'));

export interface Round { items: Quick[]; /** "percentages of a number, margins and changes" */ about: string }
/** A round about some of the kinds and not the others, so that two rounds in a row do not feel the same. */
export function round(rng: Rng, makers: Maker[], count: number, kinds = 4): Round {
  const picked = rng.some(makers, kinds), items: Quick[] = [], seen = new Set<string>();
  for (let i = 0; items.length < count && i < 300; i++) { const q = picked[i % kinds][1](rng); if (!seen.has(q.ask)) { seen.add(q.ask); items.push(q); } }
  return { items: rng.shuffle(items), about: list(picked.map(([name]) => name)) };
}
export const asked = (r: Round): RapidTask['items'] => r.items.map(({ trick: _, ...q }) => q);
const answer = (q: Quick): string => (q.unit === 'pct' ? pct(q.answer, 2) : q.unit === 'usdm' ? $(q.answer) : q.unit === 'x' ? times(q.answer) : q.unit === 'years' ? `${n(q.answer)} years` : n(q.answer, 2));
/** The short way for every question of a round. */
export const tricks = (r: Round): Step[] => r.items.map((q) => step(`**${q.ask}: ${answer(q)}.** ${q.trick}`));
