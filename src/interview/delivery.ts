/** How it was said, measured from the words: pace, length, fillers, hedging, whether the answer came first, and "we" against "I" in stories. Counted by us, never judged by Claude. */
import { clock, many } from '~/core/fmt';
import { roundTo, sum } from '~/core/num';
import { text } from '~/core/rich';
import { numbersIn } from './heard';
import { countWords, nothingSaid, stems, wordsIn } from './marks';
import type { Item, Slot, Turn } from './types';

export interface Piece { said: string; ms?: number; spoken?: boolean; slot: Slot; /** Seconds a good answer runs. */ expect: number; item?: Pick<Item, 'ask' | 'points' | 'good'>; /** The first answer to a question, and not a follow-up. */ main: boolean }

/** Every answer worth measuring, with the first try at each question marked as the main one. */
export function pieces(turns: readonly Turn[]): Piece[] {
  return turns.flatMap((t) => {
    let first = true;
    return t.lines.filter((l) => l.by === 'you' && !nothingSaid(l.text)).map((l) => { const main = first; first = false; return { said: l.text, ms: l.ms, spoken: l.spoken, slot: t.item.slot, expect: main ? t.item.expect : 25, item: t.item, main }; });
  });
}

// ------------------------------------------------------------------------------------------------ words that carry nothing

type Finder = [name: string, find: RegExp, /** Leaves out matches where the word before makes it mean something. */ not?: RegExp];
/** Counted only where they are clearly padding: "companies like this" and "what kind of company" are left alone. */
const FILLERS: Finder[] = [
  ['um', /\b(?:um+|uh+m?|er+m?|ah+|hmm+)\b/gi],
  ['like', /(?:,\s*|\b(?:and|so|but|was|were|just|it.s|is|he.s|she.s)\s+)like\b(?=\s*,|\s+(?:um|uh|you know|i|we|they|he|she|okay|really)\b)|,\s*like\s*,/gi],
  ['you know', /\byou know\b(?!\s+(?:what|how|why|that|the|if|where|when|who|a|about|your|my|which)\b)/gi],
  ['I mean', /\bi mean\b/gi],
  ['basically', /\bbasically\b/gi],
  ['literally', /\bliterally\b/gi],
  ['actually', /\bactually\b/gi],
  ['obviously', /\bobviously\b/gi],
  ['right?', /,\s*right\s*\?/gi],
];
const HEDGES: Finder[] = [
  ['I think', /\bi think\b/gi],
  ['I guess', /\bi guess\b/gi],
  ['maybe', /\bmaybe\b/gi],
  ['probably', /\bprobably\b/gi],
  ['kind of', /(?:\w+\s+)?\b(?:kind|sort) of\b/gi, /^(?:an?|the|this|that|what|which|some|any|one|every|same|different|another|other|each|no|certain)\s/i],
  ['I feel like', /\bi feel like\b/gi],
  ['I would say', /\bi(?: would|.d) say\b/gi],
  ['or something', /\bor (?:something|whatever)(?: like that)?\b|\bsomething like that\b/gi],
  ['hopefully', /\bhopefully\b/gi],
  ['not sure', /\bnot (?:really |totally |completely |entirely )?sure\b/gi],
];
export interface Counted { word: string; n: number }
const count = (said: readonly string[], finders: Finder[]): Counted[] => finders.map(([word, re, not]) => ({ word, n: sum(said.map((s) => s.match(re)?.filter((m) => !not?.test(m)).length ?? 0)) })).filter((c) => c.n).sort((a, b) => b.n - a.n);
export const fillers = (said: readonly string[]): Counted[] => count(said, FILLERS);
export const hedges = (said: readonly string[]): Counted[] => count(said, HEDGES);

// ------------------------------------------------------------------------------------------------ did the answer come first?

/** Words people say while they are getting ready to answer. They may also turn up in a good answer, and prove nothing. */
const WARMUP = stems('want like know think let see question great good way ways thing things first second time different put give start talk tell mean bit lot sure maybe probably basically actually well okay right look work working people person guess feel try kind sort point part example usually general depends seen done called');
/** How many words went by before the first word that belongs to the answer. Null when it never came. */
export function wordsBefore(said: string, item: Pick<Item, 'ask' | 'points' | 'good'>): number | null {
  const theirs = stems([...item.points.map((p) => text(p.text)), item.good].join(' ')), asked = stems(item.ask), figures = new Set(numbersIn([item.good, ...item.points.map((p) => p.text)].join(' ')).map((h) => h.value));
  const ws = wordsIn(said);
  for (let i = 0; i < ws.length; i++) {
    const [s] = stems(ws[i]);
    if (s && theirs.has(s) && !asked.has(s) && !WARMUP.has(s)) return i;
    if (/^(nothing|same|unchanged|zero)$/.test(ws[i]) || (i === 0 && /^(yes|no)$/.test(ws[i]))) return i;
    if (/\d/.test(ws[i]) && numbersIn(ws[i]).some((h) => figures.has(h.value))) return i;
  }
  return null;
}
/** Within this many words the answer still comes first. About eight seconds of talking. */
export const SOON = 20;

// ------------------------------------------------------------------------------------------------ the measures

export interface Measure { id: 'pace' | 'length' | 'fillers' | 'hedges' | 'first' | 'we'; name: string; /** The number, as it is shown. */ value: string; line: string; state: 'good' | 'watch' | 'fix'; /** What to do about it, when there is something to do. */ todo?: string }
export interface Delivery { words: number; wpm: number | null; fillers: Counted[]; hedges: Counted[]; long: number; short: number; of: number; first: { yes: number; of: number }; we: number; i: number; measures: Measure[] }

const per100 = (n: number, words: number): number => (words ? (n / words) * 100 : 0);
const top = (xs: readonly Counted[]): string => xs.slice(0, 3).map((x) => `"${x.word}" ${x.n}`).join(', ');
/** A comfortable pace. Ordinary conversation in American English runs about 150 words a minute. */
export const PACE = { slow: 110, low: 120, high: 170, fast: 190 };

export function deliver(xs: readonly Piece[]): Delivery {
  const said = xs.map((x) => x.said), words = sum(said.map(countWords)), measures: Measure[] = [];

  const timed = xs.filter((x) => x.spoken && x.ms != null && x.ms >= 6000 && countWords(x.said) >= 12), minutes = sum(timed.map((x) => x.ms!)) / 60_000, wpm = timed.length && minutes >= 0.4 ? Math.round(sum(timed.map((x) => countWords(x.said))) / minutes) : null;
  if (wpm != null) {
    const [state, line, todo]: [Measure['state'], string, string?] = wpm > PACE.fast ? ['fix', 'That is fast. People stop following numbers at this speed.', 'Stop for a full breath after each number you say.'] : wpm > PACE.high ? ['watch', 'A little fast, which is normal when you are nervous.', 'Slow down on the numbers and leave the rest as it is.'] : wpm < PACE.slow ? ['watch', 'On the slow side. Fine when you are thinking, and long for a whole answer.', 'Decide on your first sentence before you start, then say it without stopping.'] : wpm < PACE.low ? ['good', 'Unhurried and easy to follow.'] : ['good', 'An easy pace to follow.'];
    measures.push({ id: 'pace', name: 'Pace', value: `${wpm} words a minute`, line, state, todo });
  }

  // Spoken answers are held against the clock, typed ones against the words that would fill it.
  const mains = xs.filter((x) => x.main && x.slot !== 'ask'), ratio = (x: Piece): number => (x.spoken && x.ms ? x.ms / 1000 : countWords(x.said) / 2.4) / x.expect, long = mains.filter((x) => ratio(x) > 1.6), short = mains.filter((x) => ratio(x) < (x.slot === 'tech' ? 0.2 : 0.4)), seconds = (x: Piece): number => ratio(x) * x.expect;
  if (mains.length) {
    const worst = [...long].sort((a, b) => ratio(b) - ratio(a))[0];
    if (long.length > mains.length * 0.25 && worst) measures.push({ id: 'length', name: 'Length', value: `${long.length} of ${mains.length} ran long`, line: `The longest ran about ${clock(seconds(worst))} on a question that needs ${clock(worst.expect)}.`, state: long.length > mains.length / 2 ? 'fix' : 'watch', todo: 'Give the answer and one reason, then stop. They will ask if they want more.' });
    else if (short.length > mains.length * 0.3) measures.push({ id: 'length', name: 'Length', value: `${short.length} of ${mains.length} were very short`, line: 'A few words make them do the work of asking.', state: short.length > mains.length * 0.6 ? 'fix' : 'watch', todo: 'After the answer, add one sentence that starts with "because".' });
    else measures.push({ id: 'length', name: 'Length', value: `${mains.length - long.length - short.length} of ${mains.length} about right`, line: 'Most answers were as long as the question needed.', state: 'good' });
  }

  const pad = fillers(said), n = sum(pad.map((x) => x.n)), rate = per100(n, words), heard = xs.some((x) => x.spoken);
  if (words >= 60 && (heard || n)) measures.push({ id: 'fillers', name: 'Filler words', value: n ? `${many(n, 'time')} in ${words} words` : 'None', line: n ? `${top(pad)}.${heard ? ' The microphone leaves some out, so the real number is higher.' : ''}` : heard ? 'None that the microphone caught.' : 'None.', state: rate > 5 ? 'fix' : rate > 2.5 ? 'watch' : 'good', todo: rate > 2.5 ? 'When you feel one coming, close your mouth. A second of silence sounds like thinking.' : undefined });

  const soft = hedges(said), h = sum(soft.map((x) => x.n)), softness = per100(h, words);
  if (words >= 60) measures.push({ id: 'hedges', name: 'Hedging', value: h ? `${many(h, 'time')} in ${words} words` : 'None', line: h ? `${top(soft)}.${softness > 1.5 ? ' On something you know, it makes a right answer sound like a guess.' : ' That is an ordinary amount.'}` : 'You said what you knew as if you knew it.', state: softness > 3 ? 'fix' : softness > 1.5 ? 'watch' : 'good', todo: softness > 1.5 ? 'Say "it is" when you know. Keep "I think" for opinions.' : undefined });

  const tech = mains.filter((x) => x.slot === 'tech' && x.item && countWords(x.said) >= 8), soon = tech.filter((x) => { const b = wordsBefore(x.said, x.item!); return b != null && b <= SOON; });
  if (tech.length >= 2) measures.push({ id: 'first', name: 'Answer first', value: `${soon.length} of ${tech.length}`, line: soon.length === tech.length ? 'Every time, the answer came before the explanation.' : 'In the others the answer came late, after the background.', state: soon.length >= tech.length * 0.75 ? 'good' : soon.length >= tech.length * 0.5 ? 'watch' : 'fix', todo: soon.length < tech.length * 0.75 ? 'Make the first sentence the answer, even if it feels blunt.' : undefined });

  const told = xs.filter((x) => x.slot === 'story').map((x) => x.said).join(' '), i = told.match(/\b(i|i['’](m|d|ve|ll)|me|my|mine|myself)\b/gi)?.length ?? 0, we = told.match(/\b(we|we['’](re|d|ve|ll)|us|our|ours|ourselves)\b/gi)?.length ?? 0;
  if (countWords(told) >= 40 && i + we >= 4) measures.push({ id: 'we', name: '"I" and "we" in stories', value: `${i} and ${we}`, line: we > i ? 'They are hiring you and not the group, so they need to hear which part was yours.' : we * 2 > i ? 'A fair mix. Make sure the important step starts with "I".' : 'It was clear which part was yours.', state: we > i * 1.5 ? 'fix' : we > i ? 'watch' : 'good', todo: we > i ? 'Say what the group did once. After that, start each step with "I".' : undefined });

  return { words, wpm, fillers: pad, hedges: soft, long: long.length, short: short.length, of: mains.length, first: { yes: soon.length, of: tech.length }, we, i, measures };
}
/** Per hundred words, to one decimal: for comparing one interview with another. */
export const rateOf = (xs: readonly Counted[], words: number): number => roundTo(per100(sum(xs.map((x) => x.n)), words), 1);
