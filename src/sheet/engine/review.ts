/**
 * What an associate would circle in a model: numbers typed where a formula belongs, formulas that break the pattern of their row, sums that stop short,
 * checks that do not check. `review(book)` gives the most serious first, with a sentence for each. The same mistake across a row is said once.
 * It would rather miss something odd than cry wolf, because a list full of false alarms is a list nobody reads.
 */
import type { Rich } from '~/core/exercise';
import { list, many } from '~/core/fmt';
import type { Book, Filled } from './book';
import { show } from './format';
import { writeFormula, type Formula, type Node } from './formula';
import { findFn } from './functions';
import { a1, range } from './refs';
import { pointerCopied } from './shift';
import { labelOf, precedents, readsOf } from './trace';
import { isDate, numberText, readPlain } from './typed';
import type { Err, ErrCode, Look, Range, Ref, Value } from './types';
import { isErr } from './values';

export type FindingKind = 'error' | 'check' | 'short sum' | 'typed in row' | 'pattern' | 'typed in formula' | 'empty' | 'words' | 'negative' | 'not blue' | 'blue formula';
export interface Finding {
  at: Ref;
  kind: FindingKind;
  say: Rich;
  /** Every cell it is about, `at` included. */
  cells: Ref[];
}
/** Most serious first. */
const ORDER: readonly FindingKind[] = ['error', 'check', 'short sum', 'typed in row', 'pattern', 'typed in formula', 'empty', 'words', 'negative', 'not blue', 'blue formula'];

// ------------------------------------------------------------------------------------------------ words for cells, shared with grade.ts

/** Words out of somebody's sheet. A cell can hold anything, so what our markup would read as bold, math or a link is taken out, and a whole paragraph is cut short. */
const quiet = (s: string): string => { const t = s.replace(/[*`]|={2,}|\[{2,}|\]{2,}|\{{2,}|\}{2,}/g, '').replace(/\s+/g, ' ').trim(); return t.length > 90 ? `${t.slice(0, 87).trimEnd()}...` : t; };
/** What a cell is called, ready for a sentence: "Revenue, 2027E", or "cell B4" when there is nothing to go by. */
export const titleOf = (book: Book, at: Ref): string => quiet(labelOf(book, at)) || `cell ${a1(at)}`;
/** "Revenue, 2027E (`D6`)". The sheet is named when it is not the one being talked about. */
export function nameOf(book: Book, at: Ref, from?: Ref): string {
  const label = titleOf(book, at), place = `\`${a1(at, { sheet: !!from && from.sheet !== at.sheet })}\``;
  return label.startsWith('cell ') ? place : `${label} (${place})`;
}
/** A value the way its cell shows it, except that the dash for zero in a column of numbers is a zero in a sentence. */
export const shown = (v: Value, look: Look): string => (v === null ? 'nothing' : show(v, look.num).text.trim().replace(/^[-–—]$/, '0'));
const code = (s: string): string => `\`${s.replace(/`/g, "'")}\``;
const placed = (r: Range, home: string): string => code(a1(r, { sheet: r.sheet !== home }));

// ------------------------------------------------------------------------------------------------ reading formulas

/** Every part of a formula, from the outside in, with the part it sits in. */
function* walk(n: Node, up: Node | null = null): Generator<[Node, Node | null]> {
  yield [n, up];
  const inside = n.t === 'sign' || n.t === 'join' ? [n.a, n.b] : n.t === 'minus' || n.t === 'plus' || n.t === 'percent' || n.t === 'bracket' ? [n.a] : n.t === 'call' ? n.args : n.t === 'union' ? n.parts : [];
  for (const x of inside) yield* walk(x, n);
}
const hasRefs = (f: Formula): boolean => f.pieces.some((p) => p.kind === 'ref' || p.kind === 'name');

/** The numbers that stand for a unit or a calendar and not for a decision somebody made. */
const TIMES = new Set([4, 12, 52, 100, 360, 365, 366, 1000, 10_000, 1e6, 1e9]), OVER = new Set([2, ...TIMES]), POWERS = new Set([0.5, 1, 2, -1]);
/** Functions whose arguments are amounts. In the others a typed number says how to do something, as the 2 in ROUND(B4,2) does. */
const AMOUNTS = new Set(['SUM', 'PRODUCT', 'MAX', 'MIN', 'AVERAGE', 'MEDIAN', 'IF', 'IFERROR', 'IFNA', 'ABS', 'NPV', 'XNPV', 'PV', 'FV', 'PMT', 'IPMT', 'PPMT', 'EFFECT', 'NOMINAL', 'SUMPRODUCT']);

/** The numbers typed inside a formula that belong in a cell of their own. */
export function typedInside(f: Formula): string[] {
  const out: string[] = [];
  for (const [n, up] of walk(f.tree)) {
    if (n.t !== 'value' || typeof n.value !== 'number' || !up) continue;
    let x = n.value, parent: Node | null = up, text = numberText(x);
    if (parent.t === 'minus' || parent.t === 'percent') {
      if (parent.t === 'percent') { x /= 100; text += '%'; } else x = -x;
      parent = [...walk(f.tree)].find(([m]) => m === up)![1];
      while (parent?.t === 'bracket') { const inner: Node = parent; parent = [...walk(f.tree)].find(([m]) => m === inner)![1]; }
    }
    if (x === 0 || x === 1 || x === -1) continue;
    if (parent?.t === 'sign') {
      const right = parent.b.from <= n.from, { sign } = parent, size = Math.abs(x);
      if (sign === '*' && TIMES.has(size)) continue;
      if (sign === '/' && (right ? OVER.has(size) : false)) continue;
      if (sign === '^' && right && POWERS.has(x)) continue;
      if ((sign === '+' || sign === '-') && size === 0.5) continue;
      if (sign === '&') continue;
    } else if (parent?.t === 'call') {
      if (!AMOUNTS.has(parent.name) || (parent.name === 'IF' && x === 0.5)) continue;
      // The third argument of PV(...) and the like is an amount, and the last ones say when it is paid.
      if (findFn(parent.name)?.args[parent.args.indexOf(n)]?.name === 'type') continue;
    } else if (parent?.t !== 'percent' && parent?.t !== 'minus') continue;
    out.push(text);
  }
  return [...new Set(out)];
}

/**
 * A formula with its references written as distances, so that copies of one formula look the same wherever they stand. Numbers that should not be typed in
 * are blotted out: they are a mistake of their own, and two of them do not make two patterns.
 */
export function patternOf(f: Formula, at: Ref): string {
  const typed = new Set(typedInside(f).map((s) => Number(s.replace(/[-%]/g, ''))));
  return f.pieces.map((p) => {
    if (p.kind === 'space') return '';
    if (p.kind === 'number' && typed.has(p.value as number)) return '#';
    if (p.kind !== 'ref') return p.text.toUpperCase();
    const q = p.points!, row = (r: number, $: boolean) => ($ ? `R${r}` : `R[${r - at.row}]`), col = (c: number, $: boolean) => ($ ? `C${c}` : `C[${c - at.col}]`), one = row(q.top, q.$top) + col(q.left, q.$left);
    return (q.sheet === null || q.sheet === at.sheet ? '' : q.sheet.toLowerCase() + '!') + (q.kind === 'cell' ? one : `${one}:${row(q.bottom, q.$bottom)}${col(q.right, q.$right)}`);
  }).join('');
}
/** What a formula turns into when it is copied to another cell. */
export const copied = (f: Formula, from: Ref, to: Ref): string => writeFormula(f, { point: (p) => pointerCopied(p, to.row - from.row, to.col - from.col) });

// ------------------------------------------------------------------------------------------------ the sheet as rows and columns

/** One sheet's cells, by place, with the patterns of its formulas. */
class Page {
  readonly cells = new Map<string, Filled>();
  readonly patterns = new Map<Filled, string>();
  readonly tables: Range[];
  constructor(readonly book: Book, readonly name: string) {
    for (const c of book.cells(name)) {
      this.cells.set(`${c.at.row},${c.at.col}`, c);
      if (c.formula) this.patterns.set(c, patternOf(c.formula, c.at));
    }
    this.tables = (book.layout(name).tables ?? []).map((t) => range(t.at, name));
  }
  get(row: number, col: number): Filled | undefined { return this.cells.get(`${row},${col}`); }
  /** Years and dates along the top, and anything in white on a dark band. */
  isHeading(c: Filled): boolean {
    if (c.look.ink === 'white') return true;
    const time = (x: Filled | undefined): number | null => (x && typeof x.value === 'number' && (isDate(x.look.num) || (Number.isInteger(x.value) && x.value >= 1950 && x.value <= 2150)) ? x.value : null), now = time(c);
    if (now === null) return false;
    return [this.get(c.at.row, c.at.col - 1), this.get(c.at.row, c.at.col + 1)].some((n) => { const t = time(n); return t !== null && t !== now && (isDate(c.look.num) || Math.abs(t - now) === 1); });
  }
  inTable(c: Filled): boolean { return c.table || this.tables.some((t) => c.at.row >= t.top && c.at.row <= t.bottom && c.at.col >= t.left && c.at.col <= t.right); }
  /** Cells that stand next to each other in a row (or below each other in a column), with numbers or formulas in them. */
  runs(across: boolean): Filled[][] {
    const out: Filled[][] = [], lane = (c: Filled) => (across ? c.at.row : c.at.col), step = (c: Filled) => (across ? c.at.col : c.at.row);
    let run: Filled[] = [];
    for (const c of [...this.cells.values()].filter((x) => (x.formula || typeof x.value === 'number') && !this.inTable(x) && !this.isHeading(x)).sort((a, b) => lane(a) - lane(b) || step(a) - step(b))) {
      const before = run[run.length - 1];
      if (before && lane(before) === lane(c) && step(before) === step(c) - 1) run.push(c);
      else out.push((run = [c]));
    }
    return out;
  }
}

type Circle = (kind: FindingKind, cells: readonly Ref[], say: Rich) => void;
/** How many more there are like the first, for the end of a sentence. */
const andMore = (cells: readonly unknown[], across = true): string => (cells.length > 1 ? ` The same goes for the ${cells.length > 2 ? `${cells.length - 1} cells` : 'cell'} ${across ? 'to the right' : 'below'}.` : '');

// ------------------------------------------------------------------------------------------------ errors

const divisor = (book: Book, c: Filled): Ref | null => {
  for (const [n] of walk(c.formula!.tree)) {
    if (n.t !== 'sign' || n.sign !== '/') continue;
    let b: Node = n.b;
    while (b.t === 'bracket') b = b.a;
    if (b.t !== 'ref' || b.points.kind !== 'cell') continue;
    const at: Ref = { sheet: b.points.sheet ?? c.at.sheet, row: b.points.top, col: b.points.left }, v = book.value(at);
    if (v === 0 || v === null) return at;
  }
  return null;
};
export function whyError(book: Book, c: Filled, err: ErrCode): string {
  const f = c.formula;
  if (!f) return 'Type the number that belongs there.';
  if (err === '#DIV/0!') {
    const by = divisor(book, c);
    if (!by) return 'Something in it is divided by zero, or averaged where there are no numbers.';
    const empty = book.value(by) === null && !book.formula(by);
    return `It divides by ${empty ? code(a1(by, { sheet: by.sheet !== c.at.sheet })) : nameOf(book, by, c.at)}, which is ${empty ? 'empty' : 'zero'}.`;
  }
  if (err === '#REF!') return f.pieces.some((p) => p.kind === 'error') ? 'It points at a cell that was deleted. Point it at the right one again.' : 'It reaches for a cell or a sheet that is not there.';
  if (err === '#NAME?') {
    const fn = f.pieces.find((p) => p.kind === 'function' && !findFn(p.text)), name = f.pieces.find((p) => p.kind === 'name' && !(p.text.toLowerCase() in Object.fromEntries(Object.keys(book.names()).map((n) => [n.toLowerCase(), 1]))));
    return fn ? `There is no function called ${fn.text.toUpperCase()}.` : name ? `Nothing in this book has the name ${name.text}.` : 'It uses a name Excel does not know.';
  }
  if (err === '#VALUE!') {
    const text = precedents(book, c.at).find((r) => typeof book.value(r) === 'string');
    return text ? `It does arithmetic on ${code(a1(text, { sheet: text.sheet !== c.at.sheet }))}, which holds the words "${quiet(String(book.value(text)))}".` : 'It does arithmetic on something that is not a number.';
  }
  if (err === '#N/A') return 'It looks something up and does not find it.';
  if (err === '#NUM!') return 'Its numbers have no answer, the way an IRR has none when no money ever comes back.';
  return '';
}
/** Puts cells that read each other in a group, after the groups they read. A cell in no loop is a group by itself. (Tarjan's way, without recursion.) */
function tangles(cells: Iterable<string>, reads: (cell: string) => readonly string[]): string[][] {
  const order = new Map<string, number>(), low = new Map<string, number>(), stack: string[] = [], open = new Set<string>(), out: string[][] = [];
  const lower = (k: string, n: number) => low.set(k, Math.min(low.get(k)!, n));
  for (const start of cells) {
    const work: [cell: string, next: number][] = order.has(start) ? [] : [[start, 0]];
    while (work.length) {
      const top = work[work.length - 1], [k, n] = top, to = reads(k)[n];
      if (!n) { low.set(k, order.size); order.set(k, order.size); stack.push(k); open.add(k); }
      if (to !== undefined) {
        top[1]++;
        if (!order.has(to)) work.push([to, 0]);
        else if (open.has(to)) lower(k, order.get(to)!);
        continue;
      }
      work.pop();
      if (work.length) lower(work[work.length - 1][0], low.get(k)!);
      if (low.get(k) === order.get(k)) { const group = stack.splice(stack.lastIndexOf(k)); for (const g of group) open.delete(g); out.push(group); }
    }
  }
  return out;
}
function errors(book: Book, pages: readonly Page[], circle: Circle): Set<string> {
  const key = (r: Ref): string => a1(r, { sheet: true }), all = pages.flatMap((p) => [...p.cells.values()]).filter((c) => isErr(c.value)), wrong = new Set(all.map((c) => key(c.at))), makers = new Set<Filled>();
  const loops = book.loops().filter((l) => !l.settled), told = new Set(loops.flatMap((l) => l.cells.map(key)));
  // An error starts where nothing further up has one. In a loop every cell can blame the next, so a loop is looked at as a whole.
  const mine = new Map(all.filter((c) => !c.table).map((c) => [key(c.at), c])), rank = new Map(all.map((c, i) => [c, i])), above = new Map([...mine].map(([k, c]) => [k, precedents(book, c.at).map(key).filter((p) => wrong.has(p))])), reads = (k: string) => above.get(k) ?? [];
  for (const group of tangles(mine.keys(), reads)) {
    const inside = new Set(group), members = group.flatMap((k) => mine.get(k) ?? []).sort((a, b) => rank.get(a)! - rank.get(b)!);
    if (!members.length || group.some((k) => told.has(k) || reads(k).some((p) => !inside.has(p)))) continue;
    // With a harmless number in every other cell of the loop, the cell that makes the error still shows it.
    const maker = members.length === 1 && !reads(group[0]).length ? members[0] : members.find((c) => isErr(book.whatIf(members.filter((x) => x !== c).map((x) => [x.at, 1] as const), [c.at])[0]));
    if (maker) { makers.add(maker); continue; }
    for (const k of group) told.add(k);
    circle('error', members.map((c) => c.at), `${nameOf(book, members[0].at)} is in a loop that is stuck on ${(members[0].value as Err).err}. An error got in once, and now the cells hand it to each other, so it stays although its cause is gone. Break the loop, let the numbers come back, and close it again. A switch that turns interest on average balances off and on does it in two steps.`);
  }
  // Everything else shows an error because of one of these.
  const roots = all.filter((c) => makers.has(c)), carried = all.filter((c) => !told.has(key(c.at)) && !makers.has(c)).length;
  for (const l of loops) {
    const [first] = l.cells, home = first.sheet, path = l.cells.slice(0, 5).map((r) => code(a1(r, { sheet: r.sheet !== home })));
    circle('error', l.cells, `${nameOf(book, first)} reads itself. The loop runs through ${list(path)}${l.cells.length > 5 ? ` and ${many(l.cells.length - 5, 'more cell')}` : ''}. ${book.iterate ? 'It does not settle on a number, so look for a sign that is the wrong way round.' : 'Break it, or turn on iterative calculation if it is there on purpose, as with interest on average debt.'}`);
  }
  for (const c of roots) {
    const { err } = c.value as { err: ErrCode }, prior = roots.find((r) => r.at.sheet === c.at.sheet && r.at.row === c.at.row && r.at.col === c.at.col - 1);
    // One bad cell to its left with the same formula has already said it.
    if (prior?.formula && c.formula && patternOf(prior.formula, prior.at) === patternOf(c.formula, c.at)) continue;
    circle('error', [c.at], `${nameOf(book, c.at)} shows ${err}. ${whyError(book, c, err)}${carried > 0 && c === roots[0] ? ` ${carried === 1 ? 'Another cell shows an error only because it reads' : `${carried} other cells show errors only because they read`} ${roots.length > 1 ? 'one like this' : 'this one'}.` : ''}`);
  }
  return wrong;
}

// ------------------------------------------------------------------------------------------------ rows that should be all alike

function series(page: Page, circle: Circle, done: Set<Filled>): void {
  const { book } = page;
  for (const across of [true, false]) for (const run of page.runs(across)) {
    if (run.length < 3) continue;
    const count = new Map<string, number>();
    for (const c of run) { const p = page.patterns.get(c); if (p) count.set(p, (count.get(p) ?? 0) + 1); }
    const [best, times] = [...count].sort((a, b) => b[1] - a[1])[0] ?? ['', 0], formulas = run.filter((c) => c.formula).length;
    // A table has a formula of its own in every column. Only a lane where one formula rules has a pattern to break.
    if (across ? times < 2 || times < formulas * 0.5 : times < 3 || times < run.length * 0.7) continue;
    const fits = run.map((c) => page.patterns.get(c) === best);
    run.forEach((c, i) => {
      if (fits[i] || done.has(c)) return;
      const left = fits.lastIndexOf(true, i), right = fits.indexOf(true, i), between = left >= 0 && right >= 0, lastOne = i === run.length - 1 && fits[i - 1] && fits[i - 2] && fits[i - 3];
      if (!between && !(lastOne && across)) return;
      const model = run[left], should = copied(model.formula!, model.at, c.at), lane = across ? 'row' : 'column';
      if (!c.formula) {
        done.add(c);
        circle('typed in row', [c.at], `${nameOf(book, c.at)} is a typed ${shown(c.value, c.look)} in a ${lane} of formulas, so it stays put when the inputs change. Copy the formula ${across ? 'across' : 'down'} from ${code(a1(model.at))}. It becomes ${code(should)}.`);
        return;
      }
      // An error, or a number typed inside, is what makes it different, and is circled as that.
      if (isErr(c.value)) return;
      if (typedInside(c.formula).length && !typedInside(model.formula!).length) return;
      // A total or a growth rate at the end of a row looks back along its own row, and is meant to be different.
      if (!between && readsOf(book, c.at).some((r) => r.sheet === c.at.sheet && r.top === c.at.row && r.bottom === c.at.row && (r.left !== r.right || r.left < c.at.col - 1))) return;
      done.add(c);
      circle('pattern', [c.at], `${nameOf(book, c.at)} does not follow the rest of its ${lane}. It says ${code(c.formula.text)}, and ${across ? 'the cells beside it' : 'the cells around it'} would make it ${code(should)}. Copy the formula ${across ? 'across' : 'down'}, or leave a note that says why this one is different.`);
    });
  }
}

/** Formulas next to each other in a row with the same thing wrong, told once. */
function together(cells: readonly Filled[], same: (a: Filled, b: Filled) => boolean): Filled[][] {
  const out: Filled[][] = [];
  for (const c of cells) {
    const last = out[out.length - 1], before = last?.[last.length - 1];
    if (before && before.at.row === c.at.row && before.at.col === c.at.col - 1 && same(before, c)) last.push(c);
    else out.push([c]);
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ one cell at a time

function insideFormulas(page: Page, circle: Circle): void {
  const found = [...page.cells.values()].filter((c) => c.formula && !page.isHeading(c) && hasRefs(c.formula) && typedInside(c.formula).length);
  for (const group of together(found, (a, b) => page.patterns.get(a) === page.patterns.get(b))) {
    const [c] = group, numbers = typedInside(c.formula!);
    circle('typed in formula', group.map((g) => g.at), `${nameOf(page.book, c.at)} has ${list(numbers)} typed inside its formula, ${code(c.formula!.text)}. Put ${numbers.length > 1 ? 'each number in a cell of its own with a label' : 'it in a cell of its own with a label'} and point at that, so that people can see it and change it.${andMore(group)}`);
  }
}

function sums(page: Page, circle: Circle): void {
  interface Short { c: Filled; left: Filled; from: Range; fixed: string }
  const found = new Map<Filled, Short>();
  for (const c of page.cells.values()) {
    if (!c.formula || page.isHeading(c)) continue;
    const reads = readsOf(page.book, c.at);
    for (const [n] of walk(c.formula.tree)) {
      if (n.t !== 'call' || n.name !== 'SUM' || n.args.length !== 1 || n.args[0].t !== 'ref' || n.args[0].points.kind !== 'range' || (n.args[0].points.sheet ?? c.at.sheet) !== c.at.sheet) continue;
      const p = n.args[0].points, down = p.left === p.right && p.left === c.at.col && p.bottom === c.at.row - 2, across = p.top === p.bottom && p.top === c.at.row && p.right === c.at.col - 2;
      if (!down && !across) continue;
      const left = down ? page.get(c.at.row - 1, c.at.col) : page.get(c.at.row, c.at.col - 1);
      // Left out on purpose when the formula deals with it somewhere else, or when it is a total of the same cells.
      if (!left || typeof left.value !== 'number' || page.isHeading(left) || reads.some((r) => r.sheet === c.at.sheet && left.at.row >= r.top && left.at.row <= r.bottom && left.at.col >= r.left && left.at.col <= r.right)) continue;
      if (left.formula && readsOf(page.book, left.at).some((r) => r.top <= p.bottom && r.bottom >= p.top && r.left <= p.right && r.right >= p.left && r.sheet === c.at.sheet)) continue;
      const wide = writeFormula(c.formula, { point: (q) => (q.top === p.top && q.bottom === p.bottom && q.left === p.left && q.right === p.right ? { ...q, bottom: down ? q.bottom + 1 : q.bottom, right: down ? q.right : q.right + 1 } : q) });
      found.set(c, { c, left, from: { sheet: c.at.sheet, top: p.top, left: p.left, bottom: p.bottom, right: p.right }, fixed: wide });
      break;
    }
  }
  for (const group of together([...found.keys()], (a, b) => page.patterns.get(a) === page.patterns.get(b))) {
    const { c, left, from, fixed } = found.get(group[0])!;
    circle('short sum', group.map((g) => g.at), `${nameOf(page.book, c.at)} adds up ${placed(from, c.at.sheet)} and leaves out ${nameOf(page.book, left.at)}, which comes right after it. Make it ${code(fixed)}.${andMore(group)}`);
  }
}

/** Places in a formula where an empty cell is expected: ISBLANK(B4), COUNTA(B4), B4="". */
function asksAbout(f: Formula): Set<string> {
  const out = new Set<string>();
  for (const [n, up] of walk(f.tree)) {
    if (n.t !== 'ref' || !up) continue;
    const other = up.t === 'sign' ? (up.a === n ? up.b : up.a) : null;
    if ((up.t === 'call' && /^(IS|COUNT|N$|T$|IFERROR|CELL|ROW|COLUMN|OFFSET)/.test(up.name)) || up.t === 'join' || (up.t === 'sign' && (up.sign === '&' || (other?.t === 'value' && typeof other.value === 'string')))) out.add(`${n.points.sheet ?? ''}!${n.points.top},${n.points.left}`);
  }
  return out;
}
function pointsAtNothing(page: Page, circle: Circle, wrong: ReadonlySet<string>): void {
  const { book } = page, empty = new Map<Filled, Ref>(), text = new Map<Filled, Ref>();
  for (const c of page.cells.values()) {
    if (!c.formula || wrong.has(a1(c.at, { sheet: true }))) continue;
    const fine = asksAbout(c.formula);
    for (const p of c.formula.pieces) {
      if (!p.points || p.points.kind === 'cols' || p.points.kind === 'rows') continue;
      const q = p.points, sheet = q.sheet ?? c.at.sheet;
      if (q.kind === 'cell') {
        const at: Ref = { sheet, row: q.top, col: q.left };
        if (book.value(at) === null && !book.formula(at) && !fine.has(`${q.sheet ?? ''}!${q.top},${q.left}`)) { if (!empty.has(c)) empty.set(c, at); }
        continue;
      }
      for (let row = q.top; row <= Math.min(q.bottom, q.top + 2000); row++) for (let col = q.left; col <= Math.min(q.right, q.left + 200); col++) {
        const v = book.value({ sheet, row, col });
        if (typeof v === 'string' && !text.has(c) && !book.formula({ sheet, row, col }) && readPlain(v) !== null) text.set(c, { sheet, row, col });
      }
    }
  }
  const same = (a: Filled, b: Filled) => page.patterns.get(a) === page.patterns.get(b);
  for (const group of together([...empty.keys()], same)) {
    const [c] = group, at = empty.get(c)!, label = titleOf(book, at);
    circle('empty', group.map((g) => g.at), `${nameOf(book, c.at)} reads ${code(a1(at, { sheet: at.sheet !== c.at.sheet }))}${label.startsWith('cell ') ? '' : ` (${label})`}, and there is nothing in it. Excel counts an empty cell as zero and does not warn you. Check that it points at the right cell.${andMore(group)}`);
  }
  for (const group of together([...text.keys()], same)) {
    const [c] = group, at = text.get(c)!;
    circle('words', group.map((g) => g.at), `${nameOf(book, c.at)} skips ${quiet(rowName(book, at)) ? `${quiet(rowName(book, at))} in ` : ''}${code(a1(at, { sheet: at.sheet !== c.at.sheet }))}, because the ${String(book.value(at))} there is stored as text. Type the number again without the apostrophe in front.`);
  }
}

/** "Average check" is what a restaurant's guests spend, and not a check. */
const CHECK = /\bchecks?\b|\bshould (be|equal|come to) (zero|0)\b|\bbalances\?/i, BILL = /\b(average|avg\.?|guest|per) checks?\b|\bcheck (size|average|growth)\b/i;
const rowName = (book: Book, at: Ref): string => { for (let col = at.col - 1; col >= 0; col--) { const v = book.value({ ...at, col }); if (typeof v === 'string' && v.trim().length > 3) return v.trim(); } return ''; };

/** Things there can be none of, and never less than none. What it means when there is, in a sentence. */
const NEVER_BELOW: readonly [RegExp, string][] = [
  [/^(ending |closing |minimum )?cash( balance| and (cash )?equivalents|,? (at )?(the )?end of (the )?(year|period|month))?$/i, 'A company cannot have less than no cash. It has to borrow, or spend less, before it gets there.'],
  [/^(total |net |senior |term |bank )?(debt|loans?|revolver|notes?|term loan [ab]|senior notes|subordinated notes)( balance)?(,? (at )?(the )?(end|start|beginning) of (the )?(year|period|month))?$/i, 'A loan cannot go below zero, so more is being repaid than is owed. Hold the repayment to the balance with MIN.'],
  [/^(total |net )?(revenues?|sales)$/i, 'Revenue below zero is almost always a sign that is the wrong way round.'],
  [/^(accounts )?(receivables?|payables?)$|^inventor(y|ies)$|^(net )?pp&e$|^property, plant and equipment(, net)?$|^goodwill$|^intangible assets(, net)?$|^total assets$|^(basic |diluted )?shares( outstanding)?$|^(depreciation|amortization|depreciation and amortization|d&a)$|^head ?count$|^(enterprise value|share price|price per share|tax rate|discount rate( \(wacc\))?|wacc)$/i, 'There can be none of it, and never less than none. Look for a sign that is the wrong way round.'],
];

function labelledRows(page: Page, circle: Circle, wrong: ReadonlySet<string>): void {
  const { book } = page, rows = new Map<number, Filled[]>();
  for (const c of page.cells.values()) if (c.at.col > 0 && !page.inTable(c) && !page.isHeading(c) && !wrong.has(a1(c.at, { sheet: true }))) { const r = rows.get(c.at.row); if (r) r.push(c); else rows.set(c.at.row, [c]); }
  for (const cells of rows.values()) {
    const name = rowName(book, cells[0].at);
    if (!name) continue;
    if (CHECK.test(name) && !BILL.test(name)) {
      const off = cells.filter((c) => c.formula && ((typeof c.value === 'number' && Math.abs(c.value) >= 0.0005) || c.value === false || (typeof c.value === 'string' && /error|false|off|no\b|not/i.test(c.value))));
      // A check that says 1 or TRUE when all is well has been written the other way round.
      if (off.length && !(off.length === cells.length && off.every((c) => c.value === 1))) {
        const [c] = off;
        circle('check', off.map((x) => x.at), `${nameOf(book, c.at)} shows ${shown(c.value, c.look)}${typeof c.value === 'number' ? ' and should be zero' : ''}. ${off.length > 1 ? `It goes wrong here first and stays wrong, so start with this one.` : 'Something on this page does not tie.'} Fix it before you look at anything else, because every number after it is in doubt.`);
      }
      continue;
    }
    const rule = NEVER_BELOW.find(([re]) => re.test(name)), numbers = cells.filter((c) => typeof c.value === 'number' && !c.look.num?.includes('%') === !/rate|wacc/i.test(name)), below = numbers.filter((c) => (c.value as number) < -1e-6);
    // A whole row below zero is a way of writing costs and claims, as in "less debt".
    if (!rule || !below.length || (below.length === numbers.length && numbers.length > 1)) continue;
    const [c] = below, link = c.formula?.tree.t === 'ref' ? readsOf(book, c.at)[0] : undefined;
    // A line that only brings the number over from another sheet: the place to look is over there, and it is circled there.
    if (link && NEVER_BELOW.some(([re]) => re.test(rowName(book, { sheet: link.sheet, row: link.top, col: link.left })))) continue;
    circle('negative', below.map((x) => x.at), `${nameOf(book, c.at)} is ${shown(c.value, c.look)}. ${rule[1]}`);
  }
}

function colors(page: Page, circle: Circle, done: ReadonlySet<Filled>): void {
  const { book } = page, all = [...page.cells.values()].filter((c) => !page.isHeading(c) && !c.table), typed = all.filter((c) => typeof c.value === 'number' && (!c.formula || !hasRefs(c.formula)));
  const black = typed.filter((c) => c.look.ink !== 'blue' && !done.has(c) && !page.inTable(c)), blue = all.filter((c) => c.formula && hasRefs(c.formula) && c.look.ink === 'blue');
  if (black.length > 3 && !typed.some((c) => c.look.ink === 'blue')) {
    circle('not blue', black.map((c) => c.at), `None of the ${black.length} typed numbers on this sheet are blue. Color what is typed blue and leave what is worked out black, so that anyone can see which numbers they may change.`);
  } else for (const group of together(black, () => true)) {
    circle('not blue', group.map((c) => c.at), `${nameOf(book, group[0].at)} is typed and not blue. Make it blue, so that people can see it is an input and not something the model worked out.${andMore(group)}`);
  }
  for (const group of together(blue, () => true)) circle('blue formula', group.map((c) => c.at), `${nameOf(book, group[0].at)} is a formula and shows in blue. Blue tells people they can type over it. Make it black.${andMore(group)}`);
}

/** Everything an associate would circle, most serious first. A clean model gives an empty list. */
export function review(book: Book): Finding[] {
  const out: Finding[] = [], circle: Circle = (kind, cells, say) => { out.push({ at: cells[0], kind, say, cells: [...cells] }); };
  const names = book.sheets(), pages = names.map((n) => new Page(book, n)), wrong = errors(book, pages, circle);
  for (const page of pages) {
    const done = new Set<Filled>();
    series(page, circle, done);
    insideFormulas(page, circle);
    sums(page, circle);
    pointsAtNothing(page, circle, wrong);
    labelledRows(page, circle, wrong);
    colors(page, circle, done);
  }
  const place = (f: Finding) => names.indexOf(f.at.sheet) * 1e10 + f.at.row * 16384 + f.at.col;
  return out.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || place(a) - place(b));
}
