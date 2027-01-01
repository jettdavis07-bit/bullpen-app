/** Reads a formula into a tree, or says in plain words what is wrong with it. Writes it out again the way Excel tidies it. */
import { many } from '~/core/fmt';
import { signature } from './functions/define';
import { findFn } from './functions';
import { piecesOf, pointerText, type Piece, type Pointer } from './pieces';
import { numberText } from './typed';
import type { ErrCode, Value } from './types';
import { errorOf } from './values';

export type Sign = '+' | '-' | '*' | '/' | '^' | '&' | '=' | '<>' | '<' | '>' | '<=' | '>=';
/** Where a part sits in the text of the formula, counting the equals sign. */
interface Span { from: number; to: number }
export type Node = Span & (
  | { t: 'value'; value: Value }
  | { t: 'ref'; points: Pointer }
  | { t: 'name'; name: string }
  | { t: 'call'; name: string; args: Node[] }
  | { t: 'sign'; sign: Sign; a: Node; b: Node }
  | { t: 'minus' | 'plus' | 'percent' | 'bracket'; a: Node }
  /** B2:INDEX(B2:F2,3): a range whose ends are worked out. */
  | { t: 'join'; a: Node; b: Node }
  /** (B2,D2:H2): several ranges handed over as one. */
  | { t: 'union'; parts: Node[] }
  | { t: 'array'; rows: number; cols: number; values: Value[] }
  /** Nothing between two commas. */
  | { t: 'gap' }
);

export interface Formula {
  /** With its equals sign. */
  text: string;
  /** Cut again each time it is asked for, so that a book of ten thousand formulas does not have to hold on to them. */
  readonly pieces: Piece[];
  tree: Node;
  /** Has to be worked out again after every change: it uses TODAY, NOW, OFFSET or INDIRECT. */
  volatile: boolean;
  /** Only on a formula in a saved book that cannot be read. Its cell shows #NAME?. */
  trouble?: Trouble;
}
/** Why a formula cannot be read. */
export interface Trouble {
  say: string;
  /** The part to point at: text.slice(from, to). At the end of the formula both are its length. */
  from: number;
  to: number;
  /** The formula put right, when there is only one way to do it. */
  fix?: string;
}
export const isTrouble = (x: Formula | Trouble): x is Trouble => 'say' in x;

const POWER: Record<string, number> = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5, '%': 6 };
const STARTS_VALUE = new Set(['ref', 'name', 'function', 'number', 'text', 'logical', 'error', 'open', 'brace']);
const COMMAS = 'Separate the arguments with commas. A semicolon only works inside { }.';
const nameOf = (p: Piece): string => (p.text === ':' ? 'colon' : p.text);

class Reader {
  private i = 0;
  /** How many brackets are open. */
  private open = 0;
  private deep = 0;
  private steps = 0;
  private readonly list: Piece[];
  volatile = false;

  constructor(private readonly text: string, all: Piece[]) { this.list = all.some((p) => p.kind === 'space') ? all.filter((p) => p.kind !== 'space') : all; }

  read(): Node {
    const tree = this.expression(0), extra = this.list[this.i];
    if (!extra) return tree;
    if (extra.kind === 'close') throw this.trouble('There is a closing bracket too many.', extra, this.swap(extra, ''));
    throw this.leftover(extra);
  }

  private trouble(say: string, at: Span | undefined, fix?: string): Trouble { return { say, from: at?.from ?? this.text.length, to: at?.to ?? this.text.length, ...(fix == null ? {} : { fix }) }; }
  private swap(p: Span, by: string): string { return this.text.slice(0, p.from) + by + this.text.slice(p.to); }
  private missingBracket(): Trouble {
    return this.trouble(this.open === 1 ? 'There is a bracket missing at the end.' : `There are ${this.open} brackets missing at the end.`, undefined, this.text.trimEnd() + ')'.repeat(this.open));
  }
  private bad(p: Piece): Trouble {
    // One wrong character is often there several times, as with curly quotes, so all of them are put right together.
    let fix = '', from = 0;
    for (const q of this.list) if (q.kind === 'bad') { fix += this.text.slice(from, q.from) + (q.instead ?? q.text); from = q.to; }
    return this.trouble(p.say!, p, p.instead == null ? undefined : fix + this.text.slice(from));
  }

  /** Something that cannot follow what came before it. */
  private leftover(p: Piece): Trouble {
    const before = this.list[this.i - 1];
    if (p.kind === 'bad') return this.bad(p);
    if (p.kind === 'semicolon') return this.open ? this.trouble(COMMAS, p, this.swap(p, ',')) : this.trouble('A semicolon only works inside { }.', p);
    if (p.kind === 'comma') {
      const after = this.list[this.i + 1];
      if (before.kind === 'number' && after?.kind === 'number' && /^\d{1,3}$/.test(before.text) && /^\d{3}(\.\d*)?$/.test(after.text) && before.to === p.from && p.to === after.from)
        return this.trouble(`Leave the comma out of numbers in a formula: ${before.text}${after.text}.`, { from: before.from, to: after.to }, this.swap(p, ''));
      return this.trouble('This comma is not inside a function, so there is nothing for it to separate.', p);
    }
    if (p.text === '}') return this.trouble('This } has no { to go with it.', p);
    if ((before.kind === 'number' || before.kind === 'close' || before.text === '%') && (p.kind === 'ref' || p.kind === 'name') && /^x(\.?\d|[a-z]{1,2}[1-9]\d*$)/i.test(p.text))
      return this.trouble('Use * to multiply instead of x.', { from: before.from, to: p.to }, this.swap({ from: before.to, to: p.from + 1 }, '*'));
    const times = p.kind !== 'number' && (p.kind === 'open' || before.kind === 'close' || before.kind === 'number' || before.text === '%');
    return this.trouble(`There is no sign between ${before.kind === 'close' ? 'the closing bracket' : before.text} and ${p.kind === 'open' ? 'the bracket' : p.text}${times ? '. To multiply, put a * there.' : ', such as + or *.'}`,
      { from: before.from, to: p.to }, times ? this.swap({ from: before.to, to: p.from }, '*') : undefined);
  }

  /** Nothing where a value has to be. */
  private absent(p: Piece | undefined): Trouble {
    const before = this.list[this.i - 1];
    if (!p) {
      if (!before) return this.trouble('There is nothing after the equals sign.', undefined);
      if (before.kind === 'sign') return this.trouble(`The formula stops after the ${nameOf(before)}. Something has to come after it.`, before);
      return this.open ? this.missingBracket() : this.trouble('The formula stops too early.', undefined);
    }
    if (p.kind === 'bad') return this.bad(p);
    if (p.kind === 'semicolon') return this.trouble(COMMAS, p, this.swap(p, ','));
    if (p.text === '}') return this.trouble('This } has no { to go with it.', p);
    const what = p.kind === 'close' ? 'closing bracket' : p.kind === 'comma' ? 'comma' : nameOf(p);
    if (!before) return p.text === '=' ? this.trouble('There are two equals signs at the start.', p, this.swap(p, '')) : this.trouble(`A formula cannot start with ${p.kind === 'sign' ? p.text : `a ${what}`}.`, p);
    if (before.kind === 'open' && p.kind === 'close') return this.trouble('There is nothing inside these brackets.', { from: before.from, to: p.to });
    if (before.kind === 'sign') return this.trouble(`There is nothing between the ${nameOf(before)} and the ${what}.`, { from: before.from, to: p.to });
    return this.trouble(`There is nothing before the ${what}.`, p);
  }

  /** Counts how far down this is, and how much there is in all. No real formula comes near these limits, and past them the page would run out of room. */
  private deeper(by = 1): void {
    this.deep += by;
    if (this.deep > 200 || ++this.steps > 3000) throw this.trouble('This formula is too long for one cell. Split it over several.', { from: 0, to: this.text.length });
  }
  private expression(above: number): Node {
    this.deeper();
    let left = this.operand();
    for (;;) {
      const p = this.list[this.i], power = p?.kind === 'sign' ? POWER[p.text] : undefined;
      if (power === undefined || power <= above) { this.deep--; return left; }
      this.i++;
      this.deeper(0);
      if (p.text === '%') { left = { t: 'percent', a: left, from: left.from, to: p.to }; continue; }
      const right = this.expression(power);
      left = { t: 'sign', sign: p.text as Sign, a: left, b: right, from: left.from, to: right.to };
    }
  }

  /** A minus sign in front of a value holds tighter than anything but a colon, so -2^2 is 4. */
  private operand(): Node {
    const p = this.list[this.i];
    if (p?.kind === 'sign' && (p.text === '-' || p.text === '+')) {
      this.i++;
      this.deeper();
      const a = this.operand();
      this.deep--;
      return { t: p.text === '-' ? 'minus' : 'plus', a, from: p.from, to: a.to };
    }
    let left = this.value();
    while (this.list[this.i]?.text === ':') {
      const colon = this.list[this.i++], right = this.value(), ends = { from: left.from, to: right.to };
      if ((left.t === 'name' || (left.t === 'ref' && left.points.sheet == null)) && right.t === 'ref' && right.points.sheet != null) throw this.trouble('A range that runs through several sheets does not work here. Add the sheets one at a time.', ends);
      const cells = (n: Node) => n.t === 'ref' || n.t === 'call' || n.t === 'name' || n.t === 'bracket' || n.t === 'join' || (n.t === 'value' && typeof n.value === 'object');
      if (!cells(left) || !cells(right)) throw this.trouble('A colon needs a cell on each side, as in B2:B9.', colon);
      left = { t: 'join', a: left, b: right, ...ends };
    }
    return left;
  }

  private value(): Node {
    const p = this.list[this.i];
    if (!p || !STARTS_VALUE.has(p.kind) || p.text === '}') throw this.absent(p);
    this.i++;
    const { from, to } = p;
    switch (p.kind) {
      case 'ref': return { t: 'ref', points: p.points!, from, to };
      case 'name': return { t: 'name', name: p.text, from, to };
      case 'function': return this.call(p);
      case 'brace': return this.array(p);
      case 'open': return this.bracket(p);
      case 'error': return { t: 'value', value: errorOf(p.value as ErrCode), from, to };
      default: return { t: 'value', value: p.value!, from, to };
    }
  }

  private bracket(p: Piece): Node {
    this.open++;
    const parts = [this.expression(0)], refs = () => parts.every((n) => n.t === 'ref' || n.t === 'name' || n.t === 'call' || n.t === 'join');
    while (this.list[this.i]?.kind === 'comma' && refs()) { this.i++; parts.push(this.expression(0)); }
    const end = this.list[this.i];
    if (!end) throw this.missingBracket();
    if (end.kind !== 'close') throw this.leftover(end);
    this.i++;
    this.open--;
    return parts.length > 1 ? { t: 'union', parts, from: p.from, to: end.to } : { t: 'bracket', a: parts[0], from: p.from, to: end.to };
  }

  private call(p: Piece): Node {
    this.i++; // the bracket
    this.open++;
    const args: Node[] = [];
    if (this.list[this.i]?.kind !== 'close') {
      for (;;) {
        const next = this.list[this.i];
        if (next?.kind === 'comma' || next?.kind === 'close' || (!next && args.length)) args.push({ t: 'gap', from: next?.from ?? this.text.length, to: next?.from ?? this.text.length });
        else args.push(this.expression(0));
        const after = this.list[this.i];
        if (!after) throw this.missingBracket();
        if (after.kind === 'close') break;
        if (after.kind !== 'comma') throw this.leftover(after);
        this.i++;
      }
    }
    const end = this.list[this.i++];
    this.open--;
    const name = p.text.toUpperCase(), f = findFn(name), span = { from: p.from, to: end.to };
    if (f) {
      const n = args.length, how = n < f.least || n > f.most || f.repeat > 1 ? ` Write it as ${signature(f)}.` : '';
      if (n < f.least || n > f.most) throw this.trouble((f.most === 0 ? `${name} takes nothing inside its brackets.` : `${name} ${n < f.least ? 'needs' : 'takes'} ${f.least === f.most ? '' : n < f.least ? 'at least ' : 'at most '}${many(n < f.least ? f.least : f.most, 'argument')}, and this has ${n}.`) + how, span);
      if (f.repeat > 1 && name !== 'SWITCH' && (n - (f.args.length - f.repeat)) % f.repeat) throw this.trouble(`${name} takes a ${f.args[f.args.length - 2].name} and a ${f.args[f.args.length - 1].name} together, and the last one here is alone.${how}`, span);
      if (f.volatile) this.volatile = true;
    }
    return { t: 'call', name, args, from: p.from, to: end.to };
  }

  private array(p: Piece): Node {
    const values: Value[] = [];
    let cols = 0, width = 0, rows = 1;
    if (p.text !== '{') throw this.absent(p);
    for (;;) {
      let v = this.list[this.i++], sign = 1;
      if (v?.text === '-' || v?.text === '+') { sign = v.text === '-' ? -1 : 1; v = this.list[this.i++]; }
      if (!v) throw this.trouble('This { has no } to close it.', p, this.text.trimEnd() + '}');
      if (v.kind === 'bad') throw this.bad(v);
      if (v.kind === 'number') values.push(sign * (v.value as number));
      else if (sign === 1 && (v.kind === 'text' || v.kind === 'logical')) values.push(v.value!);
      else if (sign === 1 && v.kind === 'error') values.push(errorOf(v.value as ErrCode));
      else throw this.trouble('Only plain numbers and words can go inside { }.', v);
      width++;
      const after = this.list[this.i++];
      if (!after) throw this.trouble('This { has no } to close it.', p, this.text.trimEnd() + '}');
      if (after.kind === 'comma') continue;
      if (after.kind !== 'semicolon' && after.text !== '}') throw this.trouble('Inside { }, put a comma between columns and a semicolon between rows.', after);
      if (cols && width !== cols) throw this.trouble('Every row inside { } needs the same number of values.', { from: p.from, to: after.to });
      cols = width;
      width = 0;
      if (after.text === '}') return { t: 'array', rows, cols, values, from: p.from, to: after.to };
      rows++;
    }
  }
}

class Whole implements Formula {
  constructor(readonly text: string, readonly tree: Node, readonly volatile: boolean, readonly trouble?: Trouble) {}
  get pieces(): Piece[] { return piecesOf(this.text); }
}
/** A formula that cannot be read. It keeps its text and comes to an error, so that a mistake in a saved book is seen and nothing is lost. */
export const brokenFormula = (text: string, trouble: Trouble): Formula => new Whole(text, { t: 'value', value: errorOf('#NAME?'), from: 1, to: text.length }, false, trouble);

/** Whether any part of a formula passes a test, from the outside in. */
export function somePart(n: Node, test: (n: Node) => boolean): boolean {
  if (test(n)) return true;
  switch (n.t) {
    case 'sign': case 'join': return somePart(n.a, test) || somePart(n.b, test);
    case 'minus': case 'plus': case 'percent': case 'bracket': return somePart(n.a, test);
    case 'call': return n.args.some((a) => somePart(a, test));
    case 'union': return n.parts.some((a) => somePart(a, test));
    default: return false;
  }
}

const cache = new Map<string, Formula | Trouble>();
/** Excel's own limit. */
const LONGEST = 8192;

/** Reads a formula, with or without its equals sign. Brings back the tree, or the trouble with it in words. */
export function readFormula(text: string): Formula | Trouble {
  const known = cache.get(text);
  if (known) return known;
  if (text.length > LONGEST) return { say: `A formula can have at most ${LONGEST.toLocaleString('en-US')} characters, and this has ${text.length.toLocaleString('en-US')}.`, from: LONGEST, to: text.length };
  let out: Formula | Trouble;
  try {
    const reader = new Reader(text, piecesOf(text)), tree = reader.read();
    out = new Whole(text, tree, reader.volatile);
  } catch (e) {
    if (e instanceof Error) throw e;
    out = mend(e as Trouble, text);
  }
  if (cache.size > 40_000) cache.clear();
  cache.set(text, out);
  return out;
}

/** Keeps a suggested fix only when it leads to a formula that can be read. Several small things may need fixing one after another. */
function mend(t: Trouble, text: string): Trouble {
  const { fix, ...rest } = t;
  if (fix == null || fix === text) return rest;
  const again = readFormula(fix);
  if (!isTrouble(again)) return t;
  return again.fix == null ? rest : { ...rest, fix: again.fix };
}

export interface Rewrite {
  /** Moves a reference. Null means the cells are gone, and it becomes #REF!. */
  point?: (p: Pointer) => Pointer | null;
  /** The sheet's own spelling: "inputs" becomes "Inputs". */
  sheet?: (name: string) => string;
  name?: (name: string) => string;
}
/** Writes a formula out the way Excel tidies it: functions and cells in capitals, 1.50 as 1.5, spaces and line breaks where they were. */
export function writeFormula(f: Pick<Formula, 'pieces'>, o: Rewrite = {}): string {
  let out = '=';
  const { pieces } = f;
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    if (p.kind === 'space') {
      if (i < pieces.length - 1 && !(pieces[i - 1]?.kind === 'function')) out += p.text;
    } else if (p.kind === 'ref') {
      const q = o.point ? o.point(p.points!) : p.points!;
      if (q) out += pointerText(q.sheet != null && o.sheet ? { ...q, sheet: o.sheet(q.sheet) } : q);
      else out += '#REF!';
    } else if (p.kind === 'number') out += numberText(p.value as number);
    else if (p.kind === 'function' || p.kind === 'logical') out += p.text.toUpperCase();
    else if (p.kind === 'error') out += p.text.replace(/#.*$/, (code) => code.toUpperCase());
    else out += p.kind === 'name' && o.name ? o.name(p.text) : p.text;
  }
  return out;
}
