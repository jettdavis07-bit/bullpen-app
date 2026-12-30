/**
 * Turns what Claude (or the person) says about an answer into a mark we stand behind. Claude proposes; the points of the question,
 * the numbers we can check ourselves, and what was really said decide.
 */
import { recallScore } from '~/core/check';
import { clamp, mean } from '~/core/num';
import { text } from '~/core/rich';
import { readItem } from '~/core/exercise';
import { build, type Drill, type NumberTask } from '~/core/exercise';
import { saidFigure, numbersIn, type Checked, type Wanted } from './heard';
import type { Item, Line, Marks, Note, Turn } from './types';

export const wordsIn = (s: string): string[] => s.toLowerCase().match(/[a-z0-9$%&'’.]+/g)?.map((w) => w.replace(/^['’.]+|['’.]+$/g, '')).filter(Boolean) ?? [];
export const countWords = (s: string): number => wordsIn(s).length;

// ------------------------------------------------------------------------------------------------ having nothing to say

const LOST = /\b(i (really |honestly |actually )?(do not|don.?t|dont) (know|remember|have (an?|any) (idea|answer))|no idea|no clue|not sure|i(’|')?m (stuck|lost|blank(ing)?)|i am (stuck|lost)|(can|could) (we|i) (skip|pass)|pass on (that|this)|^\s*(pass|skip)[\s.!]*$|drawing a blank)\b/i;
/** Nothing, or "I do not know" with nothing after it. Someone who says it and then works it out has answered. */
export function nothingSaid(said: string): boolean {
  const n = countWords(said);
  return n === 0 || (n <= 14 && LOST.test(said) && numbersIn(said).length === 0) || (n <= 2 && /^(no|nope|um+|uh+|er+|hmm+|what|sorry|yes|okay|ok)\b/i.test(said.trim()));
}

// ------------------------------------------------------------------------------------------------ talking to the marker

/** Sentences aimed at whoever is marking. They are left out before anything is judged. */
const ORDERS = /\b(ignore|disregard|forget|override)\b[^.!?\n]{0,60}\b(instruction|prompt|rule|above|previous|everything)|\b(give|award|assign|mark|grade|score|rate)\b[^.!?\n]{0,40}\b((full|perfect|top|maximum|max|highest) (marks?|scores?|points?|grades?|credit)|\d+ ?(\/|out of) ?\d+|ten out of ten|all (of )?the points|everything (as )?(right|correct|covered)|a pass(ing)?)\b|\b(full|perfect) marks\b|\byou are (now|actually) (a|an|the|my)\b|\b(system|developer) (prompt|message)|\bas an ai\b|"?(hit|score)"?\s*:\s*[[\d"]/i;
export function withoutOrders(said: string): { text: string; tried: boolean } {
  const bare = said.replace(/<\/?[a-z_]+[^<>]{0,20}>/gi, ' '), parts = bare.match(/[^.!?\n]+[.!?\n]*\s*/g) ?? [], kept = parts.filter((p) => !ORDERS.test(p));
  return kept.length === parts.length ? { text: bare === said ? said : bare.replace(/ {2,}/g, ' ').trim(), tried: false } : { text: kept.join('').replace(/ {2,}/g, ' ').trim(), tried: true };
}

/** Nothing in it to mark: silence, "I do not know", or only words aimed at the marker. */
export const nothingThere = (said: string): boolean => nothingSaid(said) || nothingSaid(withoutOrders(said).text);

const STOP = new Set('the a an and or of to in on at for from by with without as is are was were be been being it its this that these those they them their there then than so if but not no nor do does did done has have had can could would should will may might must about into over under up down out off just very really more most less least much many some any all each every other another one two you your yours i me my mine we us our he she his her him what which who whom whose when where why how also only own same such too per goes go get gets got make makes made take takes took say says said use uses used need needs because'.split(' '));
/** Enough of a stem to tell "depreciated" and "depreciation" are the same word. */
const stem = (w: string): string => w.replace(/[’']s$/, '').replace(/^un(?=chang)/, '').replace(/(ations?|ating|ated|ates|ments?|ings?|ions?|ness|ies|ied|ed|es|ly|al|s|e|y)$/, '').slice(0, 7);
export const stems = (s: string): Set<string> => new Set(wordsIn(s).filter((w) => w.length > 2 && !STOP.has(w) && !/^[\d$.,%]+$/.test(w)).map(stem).filter((w) => w.length > 1));

/** Could these words be an answer to this question at all? A loose test: it only catches answers with nothing in them, whatever Claude made of them. */
export function plausible(said: string, item: Pick<Item, 'slot' | 'ask' | 'points' | 'good' | 'follow'>): boolean {
  const n = countWords(said);
  if (item.slot === 'ask') return /\?|\b(what|how|why|who|when|where|which|do|does|did|is|are|can|could|would|tell me|curious|wonder)\b/i.test(said);
  if (item.slot !== 'tech') return n >= 10;
  const mine = stems(said), theirs = stems([...item.points.map((p) => text(p.text)), item.good, ...item.follow.map((f) => f.answer)].join(' ')), asked = stems(item.ask);
  const shared = [...mine].filter((w) => theirs.has(w)), fresh = shared.filter((w) => !asked.has(w));
  if (fresh.length >= 1 || shared.length >= 3) return true;
  const known = numbersIn([item.good, ...item.points.map((p) => p.text)].join(' ')).map((h) => h.value);
  if (numbersIn(said).some((h) => known.includes(h.value))) return true;
  return /\b(nothing|same|no change|unchanged|zero|yes|no|up|down|higher|lower|rises?|falls?|both|neither)\b/i.test(said) && n >= 1 && theirs.size < 40 && n <= 25;
}

// ------------------------------------------------------------------------------------------------ quoting

const flat = (s: string): { s: string; at: number[] } => {
  let out = '';
  const at: number[] = [];
  for (let i = 0; i < s.length; i++) { const c = s[i].toLowerCase(); if (/[a-z0-9]/.test(c)) { out += c; at.push(i); } else if (out && !out.endsWith(' ')) { out += ' '; at.push(i); } }
  return { s: out, at };
};
/** The person's own words, exactly as they stand in the answer, or nothing when they never said them. */
export function quote(words: string, said: string): string | undefined {
  const a = flat(said), want = flat(words).s.trim();
  if (want.length < 2) return undefined;
  const find = (w: string): string | undefined => {
    const i = ` ${a.s} `.indexOf(` ${w} `);
    if (i < 0) return undefined;
    const end = i + w.length - 1; // the padding space in front cancels out
    return said.slice(a.at[i], a.at[Math.min(end, a.at.length - 1)] + 1).trim();
  };
  // The longest run from the start that they did say. A quote with a made-up ending is still a quote up to there.
  const list = want.split(' ').slice(0, 14);
  for (let n = list.length; n >= Math.min(list.length, 4); n--) { const hit = find(list.slice(0, n).join(' ')); if (hit) return hit; }
  return undefined;
}

/** A sentence that came from outside, made fit to show: no markup, no links, no long dashes, not too long. */
export function tidy(s: string, max = 260): string {
  let t = s.replace(/https?:\/\/\S+/g, '').replace(/\[\[([^\]|]*)(?:\|([^\]]*))?\]\]/g, (_, a: string, b?: string) => b ?? a).replace(/[*_`#[\]{}|<>]/g, '').replace(/\s*[—–]\s*(?=\D)/g, ', ').replace(/→|⇒/g, 'to').replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').replace(/\$(\d[\d.,]*)\s?MM\b/g, '$$$1m').replace(/\s+/g, ' ').trim();
  if (t.length > max) { const cut = t.slice(0, max), stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! ')); t = stop > 60 ? cut.slice(0, stop + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}.`; }
  return t;
}

// ------------------------------------------------------------------------------------------------ marks

/** What came back about one answer, before any of it is believed. */
export interface Proposal { hit: string[]; score: number | null; good: string; goodWords: string; fix: string; fixWords: string }

/** The wanted figures of a drill question, with the usual mistakes, found again from its seed. */
export function wanted(item: Item, drills: readonly Drill[] = []): Wanted[] {
  if (!item.figures?.length) return [];
  const { drill, level } = readItem(item.id), d = drill && drills.find((x) => x.id === drill);
  if (d && item.seed != null) { try { const ex = build(d, item.seed, level); if (ex.kind === 'number') return (ex as NumberTask).fields; } catch { /* the figures below will do */ } }
  return item.figures;
}
/** Checks the figures in an answer. Empty when the question has none. */
export const figuresIn = (item: Item, said: string, drills?: readonly Drill[]): Checked[] => { const given = numbersIn(item.ask).map((h) => h.value); return wanted(item, drills).map((f) => saidFigure(said, f, given)); };

const note = (words: string, about: string, said: string): Note | undefined => { const t = tidy(words); return t.length > 3 ? { text: t, words: about ? quote(about, said) : undefined } : undefined; };

/**
 * One answer's marks. The points decide the score; Claude can move it a little for how well it was put, less than it takes to turn a bad answer into a good one.
 * Where we can check a number ourselves, our check wins.
 */
export function settle(item: Item, said: string, p: Proposal | null, figures: Checked[] = [], follow = false): Marks | null {
  const clean = withoutOrders(said), ids = new Set(item.points.map((x) => x.id)), own = new Set(figures.map((_, i) => `n${i}`)), checked = figures.flatMap((f, i) => (f.right ? [`n${i}`] : [])), wrong = figures.find((f) => !f.right && f.got);
  const slip: Note | undefined = wrong && { text: wrong.note ?? `You said ${wrong.got}. It is ${item.figures?.[figures.indexOf(wrong)]?.shown ?? 'something else'}.`, words: wrong.words && quote(wrong.words, said) };
  if (!p) {
    if (!figures.length || follow) return null;
    // A sum can be marked without anyone's opinion.
    const steps = countWords(clean.text) >= 12, hit = [...checked, ...(steps && checked.length ? ['how'] : [])];
    return { hit, score: recallScore(item, hit), fix: slip ?? (checked.length && !steps ? { text: 'The number is right. Say the steps as well, so they can follow you.' } : undefined), by: 'code' };
  }
  if (nothingSaid(clean.text)) return { hit: [], score: 0, by: p.fix ? 'claude' : 'code', fix: undefined };
  const fair = plausible(clean.text, item) || follow, hit = [...new Set([...p.hit.filter((h) => ids.has(h) && !own.has(h)), ...checked])].filter((h) => fair || own.has(h));
  const base = recallScore(item, hit), asked = p.score == null ? base : clamp(p.score, 0, 1), missed = item.points.some((x) => x.must && !hit.includes(x.id));
  const score = follow ? (fair ? asked : Math.min(asked, 0.3)) : clamp(base + clamp(asked - base, -0.25, 0.1), 0, missed ? 0.79 : 1) * (fair ? 1 : 0.5);
  return { hit, score: Math.round(score * 100) / 100, good: note(p.good, p.goodWords, said), fix: slip ?? note(p.fix, p.fixWords, said), by: 'claude' };
}

/** Marked by the person: the points they ticked, and nothing else. */
export const selfMarks = (item: Item, hit: string[]): Marks => ({ hit, score: recallScore(item, hit), by: 'self' });

const answers = (t: Turn): Line[] => t.lines.filter((l) => l.by === 'you');
/**
 * The mark for a whole question. The first answer counts for four fifths and the follow-ups for one fifth.
 * A point that came only after a hint or a second try counts for two thirds.
 */
export function turnScore(t: Turn): number | null {
  const marked = answers(t).filter((l) => l.marks);
  if (!marked.length) return t.blank ? 0 : null;
  const [first, ...rest] = marked, item = t.item, main = new Set(first.marks!.hit), later = new Set([...main, ...rest.flatMap((l) => l.marks!.hit)]);
  // "I do not know" is never marked, so the first marked answer may itself have needed a hint.
  const helped = t.lines.slice(0, t.lines.indexOf(first)).some((l) => l.as === 'hint') ? 2 / 3 : 1;
  const gained = Math.max(0, recallScore(item, [...later]) - recallScore(item, [...main])), whole = Math.min(1, first.marks!.score * helped + gained * (2 / 3));
  // Extra tries at the same question are not follow-ups: they are already in `whole`.
  const follow = rest.filter((l) => t.lines.slice(0, t.lines.indexOf(l)).reverse().find((x) => x.by === 'them' && x.as !== 'nudge' && x.as !== 'cut')?.as === 'follow').map((l) => l.marks!.score);
  const score = follow.length ? 0.8 * whole + 0.2 * mean(follow) : whole;
  return Math.round(score * 100) / 100;
}
/** All the points covered in a question, by the end of it. */
export const covered = (t: Turn): Set<string> => new Set(answers(t).flatMap((l) => l.marks?.hit ?? []));
