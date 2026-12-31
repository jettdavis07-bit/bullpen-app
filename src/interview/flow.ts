/**
 * What happens in the room, one step at a time: they ask, you answer, they come back to it or move on. Pure, like the script,
 * so the screen only has to show it and say it. Works from Claude's reading of an answer, or from the question's own follow-ups without one.
 */
import type { CastId, Drill } from '~/core/exercise';
import { Rng } from '~/core/rng';
import { text } from '~/core/rich';
import { honest, NO_IDEA } from './house';
import { fill, greet, MANNER, PROBE } from './lines';
import { countWords, figuresIn, nothingSaid, nothingThere, settle, turnScore, withoutOrders } from './marks';
import { sentences, type Reading } from './reply';
import { mayFollow, next, TASTE, type Pool } from './script';
import type { Item, Line, Plan, Said, Turn } from './types';

const rngFor = (p: Plan, t: Turn, what: string): Rng => new Rng(p.seed).fork(`${what}${t.item.id}${t.lines.length}`);
const say = (as: Said, words: string, want?: string): Line => ({ by: 'them', as, text: words.trim(), ...(want ? { want } : {}) });

// ------------------------------------------------------------------------------------------------ beginning and going on

export const helloLine = (p: Plan, name: string): Line => { const rng = new Rng(p.seed).fork('hello'); return say('hello', `${greet(p.who, name)} ${fill(rng.pick(MANNER[p.who].hello), { minutes: p.minutes })}`); };
export const askLine = (item: Item): Line => say('ask', `${item.lead} ${item.ask}`);
export const byeLine = (p: Plan): Line => say('bye', new Rng(p.seed).fork('bye').pick(p.ground ? MANNER[p.who].byeDay : MANNER[p.who].bye));

const opened = (item: Item, before: Line[] = []): Turn => ({ item, lines: [...before, askLine(item)], score: null, seconds: 0 });

/** The first question, after hello. */
export function begin(p: Plan, pool: Pool, name: string, before: Line[] = []): Turn[] {
  const x = next(p, pool, []);
  return x.done ? [] : [opened(x.item, [helloLine(p, name), ...before])];
}

/** Closes the question under way and asks the next, or says goodbye. `clock` is the seconds used so far. */
export function moveOn(p: Plan, pool: Pool, turns: readonly Turn[], clock: number): { turns: Turn[]; over: boolean } {
  const x = next(p, pool, turns, clock);
  if (!x.done) return { turns: [...turns, opened(x.item)], over: false };
  const last = turns[turns.length - 1];
  return { turns: last ? [...turns.slice(0, -1), { ...last, lines: [...last.lines, byeLine(p)] }] : [...turns], over: true };
}

// ------------------------------------------------------------------------------------------------ after an answer

const asks = (t: Turn): number => t.lines.filter((l) => l.as === 'follow' || l.as === 'hint').length;
const mine = (t: Turn): Line[] => t.lines.filter((l) => l.by === 'you');
const lately = (turns: readonly Turn[], n = 4): Set<string> => new Set(turns.slice(-n).flatMap((t) => t.lines.filter((l) => l.as === 'react').map((l) => l.text)));

/** A word that gives nothing away, and not the same one twice running. */
export function okay(p: Plan, t: Turn, turns: readonly Turn[] = []): string {
  const old = lately(turns), xs = MANNER[p.who].okay.filter((x) => !old.has(x));
  return rngFor(p, t, 'okay').pick(xs.length ? xs : MANNER[p.who].okay);
}

/** Has nothing to say. The first time they get a way in, in that person's manner; the second time the subject is dropped without fuss. */
function stuck(p: Plan, t: Turn, clock: number): Line {
  const m = MANNER[p.who], rng = rngFor(p, t, 'stuck'), before = t.lines.some((l) => l.as === 'hint'), first = t.item.slot === 'ask' ? '' : hint(p.who, t.item);
  if (before || !first || !mayFollow(p, t, clock)) return say('react', rng.pick(m.stuck));
  return say('hint', `${rng.pick(m.stuck)} ${first}`);
}
/** A way in: Theo gives part of the answer, the others ask for the first step. */
export function hint(who: CastId, item: Item): string {
  if (item.slot === 'open') return 'Start with where you study and what got you interested.';
  if (item.slot === 'why') return 'Start with the first time it interested you.';
  if (item.slot !== 'tech') return MANNER[who][item.slot === 'story' ? 'small' : 'stillThere'];
  if (who !== 'theo') return item.hints[0] && who === 'dana' ? `${MANNER.dana.nudge} ${item.hints[0]}` : MANNER[who].stillThere;
  const point = item.hints[0] ?? text((item.points.find((p) => !p.must) ?? item.points[item.points.length - 1])?.text ?? '');
  return point ? `${MANNER.theo.nudge} ${point} Does that get you started?` : MANNER.theo.stillThere;
}

/** The follow-up someone would ask without Claude: the question's own, or about the part of the answer that is missing. */
function dig(p: Plan, t: Turn): Line | null {
  const said = mine(t).map((l) => l.text).join(' '), rng = rngFor(p, t, 'dig'), probe = PROBE[p.who], n = asks(t), { item } = t, asked = (s: string): boolean => t.lines.some((l) => l.by === 'them' && l.text.includes(s));
  const eager = rng.chance(TASTE[p.who].digs);
  if (item.figures?.length) return (p.who === 'dana' || (p.who === 'renata' && eager)) && !asked(probe.source) && n === 0 ? say('follow', probe.source) : null;
  if (item.slot === 'story' && item.theme && said) {
    // Listen for the parts of a story that did not come: whose work it was, and how it ended.
    const i = said.match(/\b(i|my|i.m|i.d|i.ve)\b/gi)?.length ?? 0, we = said.match(/\b(we|our|us|we.d|we.ve)\b/gi)?.length ?? 0, ended = /\b(in the end|result|ended|finally|because of (that|this)|we won|i got|came (first|second|third)|by the end|since then|now)\b|\d/i.test(said);
    if (we > i + 1 && !asked(probe.you)) return say('follow', probe.you);
    if (!ended && !asked(probe.end)) return say('follow', probe.end);
    return eager && !asked(probe.why) && n < 2 ? say('follow', probe.why) : null;
  }
  const list = item.follow.filter((f) => !asked(f.ask));
  // Renata changes an assumption when the question allows it, and asks why when it does not.
  const changed = p.who === 'renata' ? list.find((f) => /^(and )?(what if|suppose|say|if|now)\b/i.test(f.ask)) ?? list.find((f) => /^why\b/i.test(f.ask)) : undefined, pick = changed ?? list[0];
  if (pick && eager) return say('follow', pick.ask, pick.answer);
  if (p.who === 'renata' && !pick && n === 0 && said && countWords(said) > 12 && !asked(probe.why)) return say('follow', probe.why);
  return !said && !pick ? null : countWords(said) < 6 && said && n === 0 && item.slot !== 'tech' ? say('follow', probe.more) : null;
}

/** Their question about the firm, answered from what is true about it, and an invitation to ask another. */
export function answerThem(p: Plan, t: Turn, said: string | null, reading: string | null, clock: number): { line: Line; wait: boolean } {
  const asked = mine(t).length, again = asked < 3 && clock + 40 < p.minutes * 60;
  if (said == null) return { line: say(again ? 'follow' : 'react', again ? 'Type a few words of it if you want to hear what I would say.' : MANNER[p.who].okay[0]), wait: again };
  const done = /^(no|nope|nothing|that(.s| is) (all|it)|i.m (good|all set|fine)|i am (good|all set|fine)|not (really|right now|at the moment))\b/i.test(said.trim()) || nothingSaid(said), rng = rngFor(p, t, 'more');
  if (done) return { line: say('react', reading ?? (asked <= 1 ? 'That is fine.' : new Rng(p.seed).fork('done').pick(MANNER[p.who].okay))), wait: false };
  const words = reading ?? honest(p.who, said)?.says ?? NO_IDEA[p.who];
  return { line: say(again ? 'follow' : 'react', again ? `${words} ${rng.pick(MANNER[p.who].anythingElse)}` : words), wait: again };
}

/** What they say to the newest answer, and whether they want another before the next question. */
export function respond(p: Plan, t: Turn, turns: readonly Turn[], clock: number, r: Reading | null): { line: Line; wait: boolean } {
  const last = mine(t)[mine(t).length - 1], said = last?.text ?? '', aloud = !!last && !last.text && !!last.ms; // said out loud with nothing listening
  // Trying it on once gets a dry word and another chance. After that it is the same as having no answer.
  if (said && nothingThere(said) && withoutOrders(said).tried && !t.lines.some((l) => l.as === 'nudge' && l.text === MANNER[p.who].sly)) return { line: say('nudge', MANNER[p.who].sly), wait: true };
  if (t.item.slot === 'ask') return answerThem(p, t, aloud ? null : said, r?.say || null, clock);
  if (!aloud && nothingThere(said)) { const line = stuck(p, t, clock); return { line, wait: line.as === 'hint' }; }
  if (r?.say) return { line: say(r.follow ? 'follow' : 'react', r.say, r.follow?.want), wait: !!r.follow };
  if (mayFollow(p, t, clock) && !aloud) { const d = dig(p, t); if (d) return { line: d, wait: true }; }
  if (mayFollow(p, t, clock) && aloud) { const own = t.item.follow.find((f) => !t.lines.some((l) => l.text.includes(f.ask))); if (own && rngFor(p, t, 'aloud').chance(TASTE[p.who].digs)) return { line: say('follow', own.ask, own.answer), wait: true }; }
  return { line: say('react', okay(p, t, turns)), wait: false };
}

const spokenLines = (t: Turn): Line[] => t.lines.filter((l) => l.as !== 'nudge');
/** The whole answer: when they were cut off, what came before the cut belongs to it. */
export function wholeAnswer(t: Turn, now: string): string {
  const xs = spokenLines(t), cut = xs[xs.length - 1]?.as === 'cut', part = xs[xs.length - 2];
  return cut && part?.by === 'you' ? `${part.text} ${now}`.trim() : now;
}
/** Is the next answer one to a follow-up? */
export const onFollow = (t: Turn): boolean => { const xs = spokenLines(t).filter((l) => l.as !== 'cut'); return xs[xs.length - 1]?.as === 'follow' || (xs[xs.length - 1]?.by === 'you' && xs[xs.length - 2]?.as === 'follow'); };

/** Puts an answer down, with its marks when there are any, and works out where the question stands. */
export function answered(t: Turn, line: Line, r: Reading | null, drills: readonly Drill[] = []): Turn {
  const said = wholeAnswer(t, line.text), figures = t.item.figures ? figuresIn(t.item, said, drills) : [], marks = line.text && !(nothingThere(said) && withoutOrders(said).tried) ? settle(t.item, said, r?.marks ?? null, figures, onFollow(t)) : null, lines = [...t.lines, { ...line, ...(marks ? { marks } : {}) }], now = { ...t, lines };
  // Blank only while everything they have said comes to nothing.
  const blank = lines.filter((l) => l.by === 'you').every((l) => !(!l.text && l.ms) && nothingThere(l.text));
  const { blank: _, ...rest } = now;
  return { ...rest, ...(blank ? { blank } : {}), score: turnScore({ ...rest, ...(blank ? { blank } : {}) }) };
}

// ------------------------------------------------------------------------------------------------ silence and going on too long

/** Seconds of silence before a word of patience, and before a way out. */
export const PATIENCE = [22, 60] as const;
/** What they say when nothing has come. `told` is how many times they have said something already. */
export function patience(p: Plan, t: Turn, quiet: number, told: number): Line | null {
  if (told >= PATIENCE.length || quiet < PATIENCE[told]) return null;
  return say('nudge', told === 0 ? rngFor(p, t, 'wait').pick(MANNER[p.who].wait) : t.item.slot === 'ask' ? 'If nothing comes to mind, that is fine.' : t.item.slot === 'tech' ? MANNER[p.who].stillThere : hint(p.who, t.item));
}
const RUNS_ON: Record<CastId, number> = { theo: 3, dana: 2.4, renata: 1.7, hollis: 3.2 };
/** How many words an answer may run before this person cuts in. */
export const patienceFor = (who: CastId, item: Item): number => Math.round(Math.max(90, item.expect * 2.4 * RUNS_ON[who]));
/** Cutting in, once for each question and never in the middle of a story that has only begun. */
export function cutIn(p: Plan, t: Turn, words: number): Line | null {
  if (t.item.slot === 'ask' || t.lines.some((l) => l.as === 'cut') || words < patienceFor(p.who, t.item)) return null;
  return say('cut', rngFor(p, t, 'cut').pick(MANNER[p.who].cut));
}

/** What they said when asked about themselves: remembered through the rest of the interview. */
export const openingOf = (turns: readonly Turn[]): string => turns.find((t) => t.item.slot === 'open')?.lines.filter((l) => l.by === 'you').map((l) => l.text).join(' ').trim() ?? '';

// ------------------------------------------------------------------------------------------------ what the screen shows

/** Splits what they say into the words before and the question itself, which goes in large type. */
export function splitAsk(said: string): { react: string; ask: string } {
  const xs = sentences(said), at = xs.map((x) => x.endsWith('?')).lastIndexOf(true), i = at < 0 ? xs.length - 1 : at;
  return { react: xs.slice(0, i).join(' '), ask: xs.slice(i).join(' ') };
}
/** The question on the table: the last follow-up, or the question itself. */
function onTable(t: Turn): string { const f = [...t.lines].reverse().find((l) => l.as === 'follow'); return f ? splitAsk(f.text).ask : t.item.ask; }

export interface Shown { react: string; ask: string; /** A word of patience, under the question. */ aside: string; over: boolean }
/** Their side of the page: everything they have said since the last answer. */
export function onScreen(turns: readonly Turn[]): Shown {
  const all = turns.slice(-2).flatMap((t) => t.lines.map((l) => ({ l, t })));
  let from = all.length;
  while (from > 0 && all[from - 1].l.by === 'them') from--;
  const out: Shown = { react: '', ask: '', aside: '', over: false }, add = (s: string): void => { out.react = `${out.react} ${s}`.trim(); };
  for (const { l, t } of all.slice(from)) {
    if (l.as === 'nudge') out.aside = l.text;
    else if (l.as === 'ask') { add(t.item.lead); out.ask = t.item.ask; }
    else if (l.as === 'follow') { const x = splitAsk(l.text); add(x.react); out.ask = x.ask; }
    else { add(l.text); if (l.as === 'hint' || l.as === 'cut') out.ask = onTable(t); if (l.as === 'bye') { out.ask = ''; out.over = true; } }
  }
  if (!out.ask && !out.over && turns.length) out.ask = onTable(turns[turns.length - 1]); // a word of patience leaves the question where it is
  return out;
}
