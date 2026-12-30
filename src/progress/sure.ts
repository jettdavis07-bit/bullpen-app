/** How well someone knows what they know: how often "sure" was right, and what to do about it. */
import type { Attempt, Sure } from '~/core/mastery';
import { often } from './say';

export interface Felt { sure: Sure; name: string; n: number; right: number; /** Eight times in ten the true rate is in here. */ low: number; high: number }
export interface Sureness {
  /** Sure first. Only what has been said at least once. */
  rows: Felt[];
  n: number;
  /** Too few to say. Right less often than they feel. More often. As often, for certain. Or close, and not enough answers to tell. */
  kind: 'few' | 'over' | 'under' | 'even' | 'near';
  /** The first sentence. */
  say: string;
  /** What to do about it. */
  advice: string;
}
const NAMES: Record<Sure, string> = { 2: 'Sure', 1: 'Think so', 0: 'A guess' };
/** Old feelings say little about today, so only the latest ones count. */
const LATEST = 150;
export const FEW = 8;

/** Wilson's range for a rate, which behaves with few answers and near the ends. */
export function rate(right: number, n: number, z = 1.2816): { low: number; high: number } {
  if (!n) return { low: 0, high: 1 };
  const p = right / n, k = z * z, mid = (p + k / (2 * n)) / (1 + k / n), half = (z / (1 + k / n)) * Math.sqrt((p * (1 - p)) / n + k / (4 * n * n));
  return { low: Math.max(0, mid - half), high: Math.min(1, mid + half) };
}

export function sureness(attempts: readonly Attempt[]): Sureness {
  const xs = attempts.filter((a) => a.sure != null).slice(-LATEST), rows = ([2, 1, 0] as Sure[]).map((sure) => { const of = xs.filter((a) => a.sure === sure), right = of.filter((a) => a.right).length; return { sure, name: NAMES[sure], n: of.length, right, ...rate(right, of.length) }; }).filter((r) => r.n);
  const [sure, think, guess] = ([2, 1, 0] as Sure[]).map((k) => rows.find((r) => r.sure === k)), out = (kind: Sureness['kind'], say: string, advice: string): Sureness => ({ rows, n: xs.length, kind, say, advice });
  if (!sure || sure.n < FEW) {
    const shy = xs.length >= 4 * FEW && think && think.n >= FEW && think.low > 0.7;
    if (shy) return out('under', `You almost never say you are sure, and when you think so you are right ${often(think.right, think.n)}.`, 'You know more than you say. Next time one feels right, say sure, and see what happens.');
    return out('few', '', '');
  }
  const say = sure.right ? `When you say you are sure, you are right ${often(sure.right, sure.n)}.` : `You said you were sure ${sure.n} times, and missed every one.`, saysLess = 'You know more than you say. In the room, give that answer first, and then say how you would check it.';
  // Sure should mean about nine in ten. It only counts as too sure when even the kind end of the range falls short of that.
  if (sure.high < 0.88) return out('over', say, 'In an interview, a wrong answer said with certainty costs more than a careful one. Before you say sure, check two things: does it move the way it should, and is the size sensible?');
  if (think && think.n >= FEW && think.low > 0.82) return out('under', `${say} When you only think so, you are right ${often(think.right, think.n)}.`, saysLess);
  if (guess && guess.n >= FEW && guess.low > 0.6) return out('under', `${say} Even your guesses are right ${often(guess.right, guess.n)}.`, saysLess);
  if (sure.low >= 0.8) return out('even', say, 'That is a feeling you can trust. When it is missing in an interview, say what you would check, and work it out aloud.');
  return out('near', say, 'Sure should mean about 9 times in 10, so this is close. A few more answers will show which way it leans.');
}
/** Said with certainty and wrong. The ones an interviewer would catch, newest first. */
export const traps = (attempts: readonly Attempt[]): Attempt[] => attempts.filter((a) => a.sure === 2 && !a.right).reverse();
