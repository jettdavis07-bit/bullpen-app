/**
 * Marks a model somebody built against a finished one laid out the same way.
 *
 *   mark(book, key, [{ at: model.at('net_income', 2028) }, ...])   one verdict and one sentence for each cell asked for
 *   flex(book, key)                                                 changes the inputs in both, and finds what only worked for one set of numbers
 *
 * It is fair the way a good examiner is. When a formula is right and only what feeds it is wrong, the points stay, and the sentence names the cell that
 * caused it. To tell, the formula is worked out once more with the finished model's numbers going in.
 */
import type { Rich } from '~/core/exercise';
import { list, many, plain } from '~/core/fmt';
import type { Book } from './book';
import { a1 } from './refs';
import { nameOf, shown, titleOf, typedInside, whyError } from './review';
import { readsOf } from './trace';
import type { Ref, Value } from './types';
import { isErr } from './values';

export interface Check {
  at: Ref;
  /** What it counts for. 1 unless you say. */
  worth?: number;
  /** A typed number is fine here, even though the finished model has a formula. */
  typed?: boolean;
  /** How far off still counts as right. Half of the last digit shown unless you say, and never more than half a percent. */
  within?: number;
}
export type Verdict = 'right' | 'carried' | 'typed' | 'wrong' | 'blank';
export interface Mark {
  at: Ref;
  verdict: Verdict;
  say: Rich;
  earned: number;
  worth: number;
  got: Value;
  want: Value;
  /** For a carried error: the cell that caused it. */
  cause?: Ref;
}
/** The part of the points each verdict keeps. A right number that was typed gets half, because it was the formula that was asked for. */
export const CREDIT: Readonly<Record<Verdict, number>> = { right: 1, carried: 1, typed: 0.5, wrong: 0, blank: 0 };

const id = (r: Ref): string => `${r.sheet.toLowerCase()}!${r.row},${r.col}`;
const code = (s: string): string => `\`${s.replace(/`/g, "'")}\``;

/** Half of the last digit a number format shows. */
function halfDigit(num: string | undefined): number {
  const first = (num ?? '').split(';')[0].replace(/"[^"]*"|\\.|_.|\[[^\]]*\]/g, '');
  return /[0#]/.test(first) ? 10 ** -((/\.([0#?]+)/.exec(first)?.[1].length ?? 0) + (first.includes('%') ? 2 : 0)) / 2 : 0;
}
/** Whether two values count as the same answer. Rounding to the digits shown is fine. */
function agrees(got: Value, want: Value, num: string | undefined, within?: number): boolean {
  if (isErr(got) || isErr(want)) return isErr(got) && isErr(want) && got.err === want.err;
  if (typeof want !== 'number') return typeof got === 'string' && typeof want === 'string' ? got.trim().toLowerCase() === want.trim().toLowerCase() : got === want || ((want === null || want === '') && (got === null || got === ''));
  const x = got === null ? 0 : got;
  return typeof x === 'number' && Math.abs(x - want) <= (within ?? Math.max(1e-6, Math.min(halfDigit(num), Math.abs(want) * 0.005), Math.abs(want) * 1e-6)) * (1 + 1e-9);
}

/** Somebody's book next to the finished one. */
class Pair {
  private readonly verdicts = new Map<string, boolean>();
  constructor(readonly book: Book, readonly key: Book, readonly shared?: ReadonlySet<string>, readonly free = false) {}

  /** Whether the finished model has anything in a cell. For a free-layout test, only shared cells count as the same cell. */
  known(at: Ref): boolean { return this.shared ? this.shared.has(id(at)) : this.key.value(at) !== null || this.key.formula(at) !== null; }
  same(at: Ref, within?: number): boolean { return agrees(this.book.value(at), this.key.value(at), this.key.look(at).num, within); }
  /** Typed as a number, or as a formula with nothing but numbers in it. */
  isTyped(book: Book, at: Ref): boolean { const f = book.formula(at); return !f || !f.pieces.some((p) => p.kind === 'ref' || p.kind === 'name'); }

  /**
   * The cells a formula rests on that the finished model has too. Cells a person added for themselves are looked through, to what they read in turn.
   * Empty ones count: a formula that waits for a cell nobody has filled in rests on it all the same.
   */
  feeds(book: Book, at: Ref): Ref[] {
    const out: Ref[] = [], seen = new Set([id(at)]), go = (from: Ref): void => {
      for (const r of readsOf(book, from)) {
        const mine = book.used(r.sheet), theirs = this.key.used(r.sheet), bottom = Math.min(r.bottom, Math.max(mine?.bottom ?? 0, theirs?.bottom ?? 0)), right = Math.min(r.right, Math.max(mine?.right ?? 0, theirs?.right ?? 0));
        for (let row = r.top; row <= bottom; row++) for (let col = r.left; col <= right; col++) {
          const c: Ref = { sheet: r.sheet, row, col }, k = id(c);
          if (seen.has(k)) continue;
          seen.add(k);
          if (this.known(c)) out.push(c);
          else if (book.formula(c)) go(c);
        }
      }
    };
    go(at);
    return out;
  }
  /** What the person's formula gives with the finished model's numbers going in. */
  fed(at: Ref): Value { return this.book.whatIf(this.feeds(this.book, at).map((r) => [r, this.key.value(r)] as const), [at])[0]; }
  sound(at: Ref): boolean {
    const k = id(at);
    let ok = this.verdicts.get(k);
    if (ok === undefined) this.verdicts.set(k, (ok = !this.isTyped(this.book, at) && agrees(this.fed(at), this.key.value(at), this.key.look(at).num)));
    return ok;
  }
  /** Where a wrong number started: the nearest cells further up that are wrong by themselves. Empty when it goes round in a loop with no fault in it. */
  causes(at: Ref): Ref[] {
    const out: Ref[] = [], seen = new Set([id(at)]);
    let edge = [at];
    while (edge.length) {
      const next: Ref[] = [];
      for (const c of edge) for (const f of this.feeds(this.book, c)) {
        if (seen.has(id(f)) || this.same(f)) continue;
        seen.add(id(f));
        if (this.sound(f)) next.push(f);
        else out.push(f);
      }
      edge = next;
    }
    return out;
  }
  name(at: Ref, from?: Ref): string { return nameOf(this.key, at, from); }
  /** "Revenue, 2027E", or its place when it has no name. */
  label(at: Ref): string { const l = titleOf(this.key, at); return l.startsWith('cell ') ? `Cell ${code(a1(at))}` : l; }
  show(book: Book, at: Ref, v = book.value(at)): string { return shown(v, this.key.look(at).num ? this.key.look(at) : book.look(at)); }
}

/** What went wrong inside a formula, once everything that feeds it is put right. */
function whatIsWrong(p: Pair, at: Ref, { hide = false }: { hide?: boolean } = {}): string {
  const { book, key } = p, want = key.value(at), typed = p.isTyped(book, at), got = typed ? book.value(at) : p.fed(at), num = key.look(at).num;
  if (isErr(got)) {
    const f = book.formula(at);
    if (f) {
      const why = whyError(book, { at, typed: book.typed(at), formula: f, value: got, look: book.look(at), table: false }, got.err);
      if (why) return ` ${why}`;
    }
    return ` It shows ${got.err}.`;
  }
  if (typeof got === 'string') return ' There are words in it where a number belongs.';
  if (!typed && !p.isTyped(key, at)) {
    // Check for a reference that slid right/down when filled without a $ sign, before comparing numbers against neighboring columns.
    const rawMine = readsOf(book, at), theirs = p.feeds(key, at), mine = p.feeds(book, at);
    const missing = theirs.filter((r) => !mine.some((m) => id(m) === id(r)));
    for (const m of missing) {
      for (const r of rawMine) {
        if (r.top === r.bottom && r.left === r.right && r.sheet.toLowerCase() === m.sheet.toLowerCase()) {
          if (r.top === m.row && r.left !== m.col && Math.abs(r.left - m.col) <= Math.abs(at.col - m.col) && at.col !== m.col && (!p.free || p.known(m))) {
            const empty = book.value({ sheet: r.sheet, row: r.top, col: r.left }) === null && !book.formula({ sheet: r.sheet, row: r.top, col: r.left });
            if (empty || !p.same({ sheet: r.sheet, row: r.top, col: r.left })) {
              return ` It reads \`${a1({ sheet: r.sheet, row: r.top, col: r.left }, { sheet: r.sheet !== at.sheet })}\`, which is ${empty ? 'empty' : 'the wrong cell'}. Put a $ on \`${a1(m, { sheet: m.sheet !== at.sheet })}\` (F4) before you fill right.`;
            }
          }
        }
      }
    }
  }
  if (typeof got === 'number' && typeof want === 'number' && want !== 0 && got !== 0) {
    if (agrees(-got, want, num)) return ' The size is right and the sign is the wrong way round.';
    for (const k of [1e6, 1000, 100, 365, 12]) {
      if (agrees(got / k, want, num)) return ` It is ${plain(k, 0)} times too big, so check the units.`;
      if (agrees(got * k, want, num)) return ` It is ${plain(k, 0)} times too small, so check the units.`;
    }
    for (const step of [-1, 1]) {
      const next: Ref = { ...at, col: at.col + step };
      if (next.col >= 0 && (!p.free || p.known(next)) && typeof key.value(next) === 'number' && agrees(got, key.value(next), num)) return ` That is ${p.name(next)}, one column to the ${step < 0 ? 'left' : 'right'}.`;
    }
  }
  if (typed || p.isTyped(key, at)) return '';
  if (p.free) {
    // On a free layout, inspect own-layout precedents for an empty shifted ref (missing $ when filled right) before blaming a shared answer cell.
    const seen = new Set<string>([id(at)]), queue: Ref[] = [at];
    while (queue.length) {
      const cur = queue.shift()!;
      for (const rng of readsOf(book, cur)) {
        if (rng.top !== rng.bottom || rng.left !== rng.right) {
          for (let row = rng.top; row <= Math.min(rng.bottom, (book.used(rng.sheet)?.bottom ?? rng.top)); row++)
            for (let col = rng.left; col <= Math.min(rng.right, (book.used(rng.sheet)?.right ?? rng.left)); col++) {
              const c: Ref = { sheet: rng.sheet, row, col }, k = id(c);
              if (!seen.has(k) && !p.known(c) && book.formula(c)) { seen.add(k); queue.push(c); }
            }
          continue;
        }
        const r: Ref = { sheet: rng.sheet, row: rng.top, col: rng.left }, k = id(r);
        if (seen.has(k)) continue;
        if (!p.known(r) && book.value(r) === null && !book.formula(r) && cur.col > 0 && r.col > 0) {
          const left: Ref = { sheet: r.sheet, row: r.row, col: r.col - 1 };
          if (book.value(left) !== null || book.formula(left)) {
            return ` Check \`${a1(cur, { sheet: cur.sheet !== at.sheet })}\`: it reads \`${a1(r, { sheet: r.sheet !== at.sheet })}\`, which is empty. Put a $ on \`${a1(left, { sheet: left.sheet !== at.sheet })}\` (F4) before you fill right.`;
          }
        }
        if (!p.known(r) && book.formula(r)) { seen.add(k); queue.push(r); }
      }
    }
  }
  const mine = p.feeds(book, at), theirs = p.feeds(key, at), missing = theirs.filter((r) => !mine.some((m) => id(m) === id(r))), extra = mine.filter((r) => !theirs.some((t) => id(t) === id(r)));
  const names = (rs: Ref[]) => list(rs.map((r) => p.name(r, at)));
  if (missing.length && missing.length <= 2 && extra.length <= 2) return ` The finished model reads ${names(missing)} here, and yours ${extra.length ? `reads ${names(extra)}` : 'does not'}.`;
  if (!p.free && extra.length && extra.length <= 2 && !missing.length) return ` Yours reads ${names(extra)}, and the finished model does not.`;
  return missing.length ? (hide ? ' Look at the hint.' : '') : ' It reads the right cells, so check the signs and the brackets.';
}

/** Options for grading. `free` is for tests where the student builds their own layout below the answers. */
export interface GradeOptions { hide?: boolean; free?: boolean; shared?: readonly Ref[] }

/** Marks each cell that was asked for. With `hide`, a mark says what is off and keeps the finished formula to itself, for somebody who is going to try again. */
export function mark(book: Book, key: Book, checks: readonly Check[], { hide = false, free = false, shared }: GradeOptions = {}): Mark[] {
  const sharedSet = shared ? new Set(shared.map(id)) : undefined;
  const p = new Pair(book, key, sharedSet, free);
  return checks.map((c): Mark => {
    const { at, worth = 1 } = c, got = book.value(at), want = key.value(at), label = p.label(at), formula = key.formula(at), answer = hide ? '' : formula && !p.isTyped(key, at) && !free ? ` The finished model has ${code(formula.text)}, which gives ${p.show(key, at)}.` : ` It should be ${p.show(key, at)}.`;
    const done = (verdict: Verdict, say: string, cause?: Ref): Mark => ({ at, verdict, say, earned: worth * CREDIT[verdict], worth, got, want, ...(cause && { cause }) });
    if (got === null && !book.formula(at)) return done('blank', `${label} is still empty.${answer}`);
    const right = p.same(at, c.within);
    if (formula && !p.isTyped(key, at) && !c.typed && p.isTyped(book, at)) {
      return right ? done('typed', `${label} has the right number, and it is typed. ${hide ? 'Put a formula there, so that it moves when the inputs do.' : free ? 'A formula was asked for, so this gets half the points. Link it to your model so it moves when the inputs do.' : `A formula was asked for, so this gets half the points. ${code(formula.text)} gives the same number and moves when the inputs do.`}`)
        : done('wrong', `${label} is a typed ${p.show(book, at)} where a formula was asked for.${whatIsWrong(p, at, { hide })}${answer}`);
    }
    if (right) {
      if (!free && formula && !p.isTyped(key, at) && !c.typed && !p.isTyped(book, at)) {
        const inside = typedInside(book.formula(at)!);
        if (inside.length) {
          const mine = p.feeds(book, at), missing = p.feeds(key, at).filter((r) => !mine.some((m) => id(m) === id(r)));
          const hit = missing.find((r) => { const v = key.value(r); return typeof v === 'number' && inside.some((s) => Math.abs(v - Number(s.replace(/%$/, '')) / (s.endsWith('%') ? 100 : 1)) <= 1e-6); });
          if (hit) return done('typed', `${label} has the right number, and ${list(inside)} is typed inside. Point at ${p.name(hit, at)} instead.`);
        }
      }
      return done('right', `${label} is right.`);
    }
    if (!p.isTyped(book, at) && p.sound(at)) {
      const causes = p.causes(at), [first] = causes;
      if (!first) return done('carried', `${label} has the right formula and sits in a loop that ${isErr(got) ? `is stuck on ${got.err}. An error got in once and the cells keep handing it to each other. You keep the points. Break the loop for a moment and close it again.` : 'has not settled on the same number. You keep the points. Press F9 to let it settle.'}`);
      const others = causes.length - 1, empty = book.value(first) === null && !book.formula(first);
      return done('carried', `${label} has the right formula. The number is off only because ${p.name(first, at)} is ${empty ? 'still empty' : 'wrong'}${others ? `, and so ${others === 1 ? 'is one other cell' : `are ${others} other cells`} it rests on` : ''}. You keep the points.`, first);
    }
    const wrongToo = !p.isTyped(book, at) && p.causes(at).length > 0;
    return done('wrong', `${label} comes to ${p.show(book, at)}${hide ? ', which is not right yet' : ''}.${whatIsWrong(p, at, { hide })}${answer}${wrongToo ? ' Some of what goes into it is off as well.' : ''}`);
  });
}
/** The points of a whole test. */
export const score = (marks: readonly Mark[]): { earned: number; worth: number } => ({ earned: marks.reduce((n, m) => n + m.earned, 0), worth: marks.reduce((n, m) => n + m.worth, 0) });

// ------------------------------------------------------------------------------------------------ other inputs

export interface Try {
  /** What is different, inside a sentence: "revenue growth of 12%". */
  label: string;
  set: readonly (readonly [at: Ref, value: Value])[];
}
export interface Flaw {
  at: Ref;
  kind: 'typed' | 'number inside' | 'wrong cell';
  say: Rich;
}
export interface Flexed {
  label: string;
  works: boolean;
  say: Rich;
  /** The cells that cause it. Everything that is off only because of them is counted and left out. */
  flaws: Flaw[];
}

/** Every typed amount that something reads, moved a little and each by a different part, so that two mistakes cannot cancel out. Switches, counts and headings stay. */
export function shaken(key: Book): Try {
  const set: [Ref, Value][] = [], read = new Set<string>();
  for (const s of key.sheets()) for (const c of key.cells(s)) if (c.formula) for (const r of readsOf(key, c.at)) if (r.bottom - r.top < 5000 && r.right - r.left < 500) for (let row = r.top; row <= r.bottom; row++) for (let col = r.left; col <= r.right; col++) read.add(`${r.sheet.toLowerCase()}!${row},${col}`);
  for (const s of key.sheets()) for (const c of key.cells(s)) {
    const { value: v, look } = c;
    if (c.formula || typeof v !== 'number' || v === 0 || look.ink === 'white' || !read.has(id(c.at)) || (Number.isInteger(v) && (Math.abs(v) <= 12 || (v >= 1950 && v <= 2150)) && !/[%x]|0\.0/.test(look.num ?? ''))) continue;
    set.push([c.at, v * (1.02 + 0.01 * ((set.length * 7) % 5))]);
  }
  return { label: 'every input a little different', set };
}

/**
 * Changes the inputs in both books and compares every formula again. What was right before and is wrong now only worked for one set of numbers: a typed number,
 * a number inside a formula, or a formula that points at the wrong cell while two cells happen to hold the same thing. Neither book is changed.
 */
export function flex(book: Book, key: Book, tries: readonly Try[] = [shaken(key)], { free = false, shared, checks }: { free?: boolean; shared?: readonly Ref[]; checks?: readonly Ref[] } = {}): Flexed[] {
  const sharedSet = shared ? new Set(shared.map(id)) : undefined;
  const p = new Pair(book, key, sharedSet, free);
  const cells = (free && checks ? checks : key.sheets().flatMap((s) => key.cells(s)).map((c) => c.at)).filter((at) => key.formula(at) && !p.isTyped(key, at) && p.same(at) && (book.value(at) !== null || book.formula(at)));
  const ownFault = (start: Ref): Flaw | null => {
    const seen = new Set<string>(), stack = [start];
    while (stack.length) {
      const c = stack.pop()!, k = id(c);
      if (seen.has(k)) continue;
      seen.add(k);
      if (c !== start && sharedSet?.has(k)) continue;
      if (p.isTyped(book, c)) {
        if (typeof book.value(c) === 'number') return { at: c, kind: 'typed', say: `Cell \`${a1(c)}\` stays at ${p.show(book, c)} when the inputs change, because it is typed. Link it to the inputs instead.` };
        continue;
      }
      const f = book.formula(c)!, inside = typedInside(f);
      if (inside.length) return { at: c, kind: 'number inside', say: `Cell \`${a1(c)}\` has ${list(inside)} typed inside its formula, so that part never changes. Point it at the input cell instead.` };
      for (const r of readsOf(book, c)) {
        const used = book.used(r.sheet), bottom = Math.min(r.bottom, used?.bottom ?? r.bottom), right = Math.min(r.right, used?.right ?? r.right);
        for (let row = r.top; row <= bottom; row++) for (let col = r.left; col <= right; col++) stack.push({ sheet: r.sheet, row, col });
      }
    }
    return null;
  };
  return tries.map(({ label, set }): Flexed => {
    const all = key.sheets().flatMap((s) => key.cells(s)).map((c) => c.at), after = new Map(key.whatIf(set, all).map((v, i) => [id(all[i]), v])), got = book.whatIf(set, cells);
    for (const [at, v] of set) after.set(id(at), v);
    const num = (at: Ref) => key.look(at).num, off = cells.filter((at, i) => { const want = after.get(id(at)) ?? null; return !isErr(want) && !agrees(got[i], want, num(at)); });
    const given = new Set(set.map(([at]) => id(at))), flaws: Flaw[] = [], flawIds = new Set<string>();
    for (const at of off) {
      if (free) {
        const found = ownFault(at);
        if (found) { if (!flawIds.has(id(found.at))) { flawIds.add(id(found.at)); flaws.push(found); } }
        else flaws.push({ at, kind: 'wrong cell', say: `${p.name(at)} is right only while the inputs stay as they are. Check what it reads.` });
        continue;
      }
      const feeds = p.feeds(book, at), typed = p.isTyped(book, at), own = typed ? book.value(at) : book.whatIf([...set, ...feeds.filter((r) => !given.has(id(r))).map((r) => [r, after.get(id(r)) ?? key.value(r)] as const)], [at])[0];
      if (agrees(own, after.get(id(at)) ?? null, num(at))) continue;
      const text = key.formula(at)!.text, inside = typed ? [] : typedInside(book.formula(at)!), name = p.name(at);
      if (typed) flaws.push({ at, kind: 'typed', say: `${name} stays at ${p.show(book, at)} when the inputs change, because it is typed. Put the formula back: ${code(text)}.` });
      else if (inside.length) flaws.push({ at, kind: 'number inside', say: `${name} has ${list(inside)} typed inside its formula, so that part never changes. The finished model has ${code(text)}.` });
      else {
        const theirs = p.feeds(key, at), missing = theirs.filter((r) => !feeds.some((m) => id(m) === id(r))), extra = feeds.filter((r) => !theirs.some((t) => id(t) === id(r)));
        flaws.push({ at, kind: 'wrong cell', say: `${name} is right only while the inputs stay as they are. ${missing.length === 1 && extra.length === 1 ? `It reads ${p.name(extra[0], at)} and should read ${p.name(missing[0], at)}. The two hold the same number today.` : `It has ${code(book.formula(at)!.text)}, and the finished model has ${code(text)}.`}` });
      }
    }
    const rest = off.length - flaws.length, one = off.length === 1;
    const why = !flaws.length ? `${one ? 'It rests' : 'They rest'} on a number that was already wrong, so put that right first.` : !rest ? (one ? 'The cell itself is the cause.' : 'Each of them has a cause of its own.')
      : `${many(flaws.length, 'cell')} ${flaws.length === 1 ? 'causes' : 'cause'} it, and the other ${rest === 1 ? 'one only follows' : `${rest} only follow`}.`;
    return {
      label, flaws, works: off.length === 0,
      say: off.length === 0 ? `With ${label}, everything that was right stays right.` : `With ${label}, ${many(off.length, 'cell')} that ${one ? 'was' : 'were'} right ${one ? 'goes' : 'go'} wrong. ${why}`,
    };
  });
}
