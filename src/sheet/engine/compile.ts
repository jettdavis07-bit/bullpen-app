/** Turns the tree of a formula into a function that can be run again and again. No `eval`: the tree becomes nested closures. */
import type { Fn, Kind, Place } from './functions/define';
import { findFn } from './functions';
import type { Node, Sign } from './formula';
import { Area, Areas, firstOf, Grid, single, spread, type Operand } from './operand';
import { LENT } from './store';
import type { Err, Value } from './types';
import { compare, DIV0, finite, isErr, NA, NAME, power, REF, sameNumber, toLogical, toNumber, toText, VALUE } from './values';

type Work = () => Operand;
/** One value, or an array of them, but never cells that still have to be read. */
type Settled = Value | Grid;

const MATHS: Partial<Record<Sign, (x: number, y: number) => number | Err>> = {
  '+': (x, y) => finite(x + y),
  '-': (x, y) => finite(x - y),
  '*': (x, y) => finite(x * y + 0),
  '/': (x, y) => (y === 0 ? DIV0 : finite(x / y + 0)),
  '^': power,
};

const TESTS: Partial<Record<Sign, (order: number) => boolean>> = {
  '=': (o) => o === 0, '<>': (o) => o !== 0, '<': (o) => o < 0, '>': (o) => o > 0, '<=': (o) => o <= 0, '>=': (o) => o >= 0,
};

/** Runs a sum on two values that are not both plain numbers: text that has to be read, empties, errors, arrays. */
function slowly(work: (a: Exclude<Value, Err>, b: Exclude<Value, Err>) => Value, a: Settled, b: Settled): Settled {
  if (a instanceof Grid || b instanceof Grid) return spread([a, b], ([x, y]) => slowly(work, x, y) as Value, NA);
  return isErr(a) ? a : isErr(b) ? b : work(a, b);
}
const joined = (a: Value, b: Value): Value => {
  const s = toText(a), t = toText(b);
  return typeof s === 'string' && typeof t === 'string' ? s + t : VALUE;
};
const numbers = (work: (x: number, y: number) => number | Err) => (a: Value, b: Value): Value => {
  const x = toNumber(a), y = toNumber(b);
  return typeof x !== 'number' ? x : typeof y !== 'number' ? y : work(x, y);
};
function each(a: Settled, work: (v: Value) => Value): Settled {
  return a instanceof Grid ? new Grid(a.rows, a.cols, a.values.map(work)) : work(a);
}

const COERCE: Partial<Record<Kind, (v: Value) => unknown>> = { n: toNumber, t: toText, b: toLogical, v: (v) => v };

/** How a function takes its arguments when it is given this many. */
interface Taken {
  kinds: Kind[];
  /** The ones that are single values. When one of them turns out to be an array, the function is worked out for each value in it. */
  lists: number[];
  coerce: (((v: Value) => unknown) | undefined)[];
  /** The ones whose errors the function looks at itself. */
  through: boolean[];
}
/** Worked out once for each function and number of arguments, and shared by all the formulas that call it that way. */
const taken = new Map<Fn, Taken[]>();
function takes(f: Fn, count: number): Taken {
  let known = taken.get(f);
  if (!known) taken.set(f, (known = []));
  if (known[count]) return known[count];
  const fixed = f.kinds.length - f.repeat, t: Taken = { kinds: [], lists: [], coerce: [], through: [] };
  for (let i = 0; i < count; i++) {
    const kind = f.kinds[i < fixed ? i : fixed + ((i - fixed) % f.repeat)], cells = kind === 'z' || kind === 'r' || kind === 'a';
    t.kinds.push(kind);
    if (!cells) t.lists.push(i);
    t.coerce.push(cells ? undefined : (COERCE[kind] ?? ((v) => v)));
    t.through.push(kind === 'e' || kind === 'r' || kind === 'z');
  }
  return (known[count] = t);
}
/** Turns the arguments into what the function wants, and calls it. An error in one of them is the answer. */
function hand(f: Fn, { coerce, through }: Taken, place: Place, xs: unknown[]): Operand {
  for (let i = 0; i < xs.length; i++) {
    const c = coerce[i];
    if (c) xs[i] = c(xs[i] as Value);
    if (!through[i] && isErr(xs[i])) return xs[i] as Err;
  }
  return f.placed ? f.run(place, ...xs) : f.run(...xs);
}

/** The names being read, outermost first. A name that turns up inside itself goes round in a ring and never ends. */
type Within = readonly string[];
const open = (name: string, place: Place, within: Within): [Node, Within] | null => {
  const key = name.toLowerCase(), tree = within.includes(key) ? undefined : place.named(name);
  return tree ? [tree, [...within, key]] : null;
};

class Compiler {
  constructor(private readonly place: Place) {}

  /** For places that take cells as cells: SUM(B2:B9), ROW(B2). */
  operand(n: Node, names: Within = []): Work {
    switch (n.t) {
      case 'value': { const { value } = n; return () => value; }
      case 'ref': {
        const p = n.points, sheet = p.sheet == null ? this.place.sheet : this.place.sheetNamed(p.sheet);
        if (!sheet) return () => REF;
        const area = new Area(sheet, p.top, p.left, p.bottom, p.right);
        return () => area;
      }
      case 'name': {
        const inside = open(n.name, this.place, names);
        return inside ? this.operand(...inside) : () => NAME;
      }
      case 'bracket': case 'plus': return this.operand(n.a, names);
      case 'gap': return () => null;
      case 'array': { const grid = new Grid(n.rows, n.cols, n.values); return () => grid; }
      case 'join': return this.join(this.operand(n.a, names), this.operand(n.b, names));
      case 'union': return this.union(n.parts.map((p) => this.operand(p, names)));
      case 'call': return this.call(n, names);
      default: return this.value(n, names);
    }
  }

  /** For places that want values: B2*2, ROUND(B2,0). */
  value(n: Node, names: Within = []): () => Settled {
    switch (n.t) {
      case 'value': { const { value } = n; return () => value; }
      case 'ref': {
        const p = n.points, sheet = p.sheet == null ? this.place.sheet : this.place.sheetNamed(p.sheet);
        if (!sheet || p.top !== p.bottom || p.left !== p.right) break;
        const { columns } = sheet, row = p.top, col = p.left;
        return () => {
          const cell = columns[col]?.[row];
          if (!cell) return null;
          if (cell.state > LENT) throw cell;
          return cell.value;
        };
      }
      case 'bracket': case 'plus': return this.value(n.a, names);
      case 'minus': { const a = this.value(n.a, names); return () => { const x = a(); return typeof x === 'number' ? 0 - x : each(x, (v) => { const y = toNumber(v); return typeof y === 'number' ? 0 - y : y; }); }; }
      case 'percent': { const a = this.value(n.a, names); return () => each(a(), (v) => { const y = toNumber(v); return typeof y === 'number' ? y / 100 : y; }); }
      case 'sign': return this.sign(n.sign, this.value(n.a, names), this.value(n.b, names));
    }
    const work = this.operand(n, names);
    return () => single(work());
  }

  private sign(sign: Sign, a: () => Settled, b: () => Settled): () => Settled {
    const maths = MATHS[sign];
    if (maths) {
      const slow = numbers(maths);
      return () => { const x = a(), y = b(); return typeof x === 'number' && typeof y === 'number' ? maths(x, y) : slowly(slow, x, y); };
    }
    const test = TESTS[sign];
    if (test) {
      const slow = (x: Exclude<Value, Err>, y: Exclude<Value, Err>) => test(compare(x, y));
      return () => slowly(slow, a(), b());
    }
    return () => slowly(joined, a(), b());
  }

  private join(a: Work, b: Work): Work {
    return () => {
      const x = a(), y = b();
      if (isErr(x)) return x;
      if (isErr(y)) return y;
      if (!(x instanceof Area) || !(y instanceof Area)) return VALUE;
      return x.sheet === y.sheet ? new Area(x.sheet, Math.min(x.top, y.top), Math.min(x.left, y.left), Math.max(x.bottom, y.bottom), Math.max(x.right, y.right)) : VALUE;
    };
  }
  private union(parts: Work[]): Work {
    return () => {
      const out: Area[] = [];
      for (const p of parts) {
        const x = p();
        if (isErr(x)) return x;
        if (x instanceof Areas) out.push(...x.parts);
        else if (x instanceof Area) out.push(x);
        else return VALUE;
      }
      return new Areas(out);
    };
  }

  private argument(arg: Node, kind: Kind, optional: boolean, names: Within): () => unknown {
    if (kind !== 'z' && kind !== 'r' && kind !== 'a') return this.value(arg, names);
    const work = this.operand(arg, names);
    if (kind === 'z') return () => work;
    if (arg.t === 'gap' && optional) return () => undefined;
    return kind === 'r' ? work : () => { const x = work(); return x instanceof Area || isErr(x) ? x : x instanceof Areas ? x.parts[0] : VALUE; };
  }
  private call(n: Extract<Node, { t: 'call' }>, names: Within): Work {
    const f = findFn(n.name);
    if (!f) return () => NAME;
    const { place } = this, count = n.args.length, t = takes(f, count), { lists, coerce } = t, get: (() => unknown)[] = [];
    for (let i = 0; i < count; i++) get.push(this.argument(n.args[i], t.kinds[i], i < f.kinds.length - f.repeat && f.args[i].optional, names));
    return () => {
      const xs: unknown[] = new Array(count);
      let wide = false;
      for (let i = 0; i < count; i++) if ((xs[i] = get[i]()) instanceof Grid && coerce[i]) wide = true;
      if (!wide) return hand(f, t, place, xs);
      return spread(lists.map((i) => xs[i] as Settled), (vs) => {
        const one = xs.slice();
        lists.forEach((i, k) => (one[i] = vs[k]));
        return firstOf(hand(f, t, place, one));
      }, NA);
    };
  }
}

/** What a formula comes to as an operand: cells stay cells. Used by the functions that ask what a part of a formula points at. */
export const compileOperand = (tree: Node, place: Place): Work => new Compiler(place).operand(tree);

/** A formula ready to run. The answer is the one value its cell shows. */
export function compile(tree: Node, place: Place): () => Value {
  const c = new Compiler(place);
  if (tree.t === 'sign' && (tree.sign === '+' || tree.sign === '-')) {
    // Excel turns a last subtraction that comes out at a hair from nothing into exactly 0, so that assets less liabilities is 0 and not 1.1E-13.
    // It does so only for the last step of a formula, and a pair of brackets around the whole thing switches it off.
    const a = c.value(tree.a), b = c.value(tree.b), { sign } = tree, slow = numbers(MATHS[sign]!);
    return () => {
      const x = a(), y = b();
      if (typeof x !== 'number' || typeof y !== 'number') return firstOf(slowly(slow, x, y)) ?? 0;
      return sameNumber(x, sign === '-' ? y : -y) ? 0 : finite(sign === '-' ? x - y : x + y);
    };
  }
  const work = c.operand(tree);
  return () => {
    const v = firstOf(work()) ?? 0;
    return typeof v === 'string' && v.length > 32_767 ? VALUE : v;
  };
}

/** Every block of cells a formula mentions, which is all it can read unless it uses OFFSET or INDIRECT. */
export function reads(tree: Node, place: Place): Area[] {
  const out: Area[] = [];
  const see = (n: Node, names: Within): void => {
    switch (n.t) {
      case 'ref': {
        const p = n.points, sheet = p.sheet == null ? place.sheet : place.sheetNamed(p.sheet);
        if (sheet) out.push(new Area(sheet, p.top, p.left, p.bottom, p.right));
        return;
      }
      case 'name': { const inside = open(n.name, place, names); if (inside) see(...inside); return; }
      case 'minus': case 'plus': case 'percent': case 'bracket': return see(n.a, names);
      case 'sign': see(n.a, names); return see(n.b, names);
      case 'call': for (const a of n.args) see(a, names); return;
      case 'union': for (const p of n.parts) see(p, names); return;
      case 'join': {
        // B2:INDEX(D2:F2,2) also covers what lies between, so the whole box counts.
        const from = out.length;
        see(n.a, names);
        see(n.b, names);
        const parts = out.slice(from), first = parts[0];
        if (first && parts.every((a) => a.sheet === first.sheet)) {
          out.length = from;
          out.push(new Area(first.sheet, Math.min(...parts.map((a) => a.top)), Math.min(...parts.map((a) => a.left)), Math.max(...parts.map((a) => a.bottom)), Math.max(...parts.map((a) => a.right))));
        }
      }
    }
  };
  see(tree, []);
  return out;
}
