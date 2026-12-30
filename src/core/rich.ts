/**
 * Our small markup, turned into a tree. `src/ui/Rich.tsx` draws it.
 *
 * Blocks: paragraphs (blank line between), "- item", "1. item", "| a | b |" tables, "### heading",
 * a line that is only {{ math }}, and callouts: "> tip: ...", "> trap: ...", "> rule: ...", "> say: ...", "> note: ...".
 * Inline: **bold**, *italic*, `cell`, ==highlight==, [[glossary term]], [[glossary term|words shown]], {{ math }}.
 * A dollar sign is always just a dollar sign.
 */

export type Inline =
  | { t: 'text'; v: string }
  | { t: 'b' | 'i' | 'mark'; c: Inline[] }
  | { t: 'code'; v: string }
  | { t: 'term'; id: string; c: Inline[] }
  | { t: 'math'; v: MathNode; src: string };

export type CalloutKind = 'tip' | 'trap' | 'rule' | 'say' | 'note';
export type BlockNode =
  | { t: 'p'; c: Inline[] }
  | { t: 'h'; c: Inline[] }
  | { t: 'ul'; items: Inline[][] }
  | { t: 'ol'; from: number; items: Inline[][] }
  | { t: 'table'; head: Inline[][] | null; rows: Inline[][][]; right: boolean[] }
  | { t: 'math'; v: MathNode; src: string }
  | { t: 'call'; kind: CalloutKind; c: BlockNode[] };

const cache = new Map<string, BlockNode[]>();
export function parse(src: string): BlockNode[] {
  const hit = cache.get(src);
  if (hit) return hit;
  const out = blocks(src.replace(/\r/g, '').split('\n'));
  if (cache.size > 800) cache.clear();
  cache.set(src, out);
  return out;
}

const CALL = /^>\s*(?:(tip|trap|rule|say|note):\s*)?(.*)$/i, UL = /^\s*[-•]\s+(.*)$/, OL = /^\s*\d+[.)]\s+(.*)$/;
/** A numbered list starts at 1, or goes on from the one before it. Any other number is the start of a sentence: "391. They are both..." */
const startsList = (l: string, before: BlockNode[]): boolean => {
  if (!OL.test(l)) return false;
  const n = parseInt(l, 10), last = before.findLast((b) => b.t === 'ol');
  return n === 1 || (last?.t === 'ol' && n === last.from + last.items.length);
};
const special = (l: string): boolean => /^\s*$/.test(l) || CALL.test(l) || UL.test(l) || OL.test(l) || /^\s*\|/.test(l) || /^###\s/.test(l) || /^\s*\{\{.*\}\}\s*$/.test(l);

function blocks(lines: string[]): BlockNode[] {
  const out: BlockNode[] = [];
  for (let i = 0; i < lines.length; ) {
    const l = lines[i];
    if (/^\s*$/.test(l)) { i++; continue; }
    if (/^###\s/.test(l)) { out.push({ t: 'h', c: inline(l.replace(/^###\s+/, '')) }); i++; continue; }
    const only = /^\s*\{\{([\s\S]*)\}\}\s*$/.exec(l);
    if (only && !only[1].includes('}}')) { out.push({ t: 'math', v: math(only[1]), src: only[1].trim() }); i++; continue; }
    if (CALL.test(l)) {
      const kind = (CALL.exec(l)![1]?.toLowerCase() ?? 'note') as CalloutKind, inner: string[] = [];
      for (let first = true; i < lines.length && lines[i].startsWith('>'); i++, first = false) {
        const m = CALL.exec(lines[i])!;
        if (!first && m[1]) break; // the next callout starts here
        inner.push(m[2]);
      }
      out.push({ t: 'call', kind, c: blocks(inner) });
      continue;
    }
    const isList = UL.test(l) ? UL : startsList(l, out) ? OL : null;
    if (isList) {
      const items: string[] = [];
      for (; i < lines.length; i++) {
        const m = isList.exec(lines[i]);
        if (m) items.push(m[1]);
        else if (items.length && /^\s{2,}\S/.test(lines[i])) items[items.length - 1] += ' ' + lines[i].trim();
        else break;
      }
      out.push(isList === UL ? { t: 'ul', items: items.map((x) => inline(x)) } : { t: 'ol', from: parseInt(l, 10), items: items.map((x) => inline(x)) });
      continue;
    }
    if (/^\s*\|/.test(l)) {
      const rows: string[][] = [];
      let rule: string[] | null = null;
      for (; i < lines.length && /^\s*\|/.test(lines[i]); i++) {
        const cells = splitRow(lines[i]);
        if (cells.every((c) => /^:?-{2,}:?$/.test(c))) rule = cells;
        else rows.push(cells);
      }
      const head = rule ? rows.shift() ?? null : null, body = rows, n = Math.max(head?.length ?? 0, ...body.map((r) => r.length));
      const right = Array.from({ length: n }, (_, c) => (rule?.[c] ? rule[c].endsWith(':') && !rule[c].startsWith(':') : false) || (c > 0 && body.length > 0 && body.every((r) => !r[c] || /^[($+\-–]?[$(]?[\d.,]+\s*(%|x|m|bn|bps|\/bbl|\/mcf|\)|\))*\)?$/.test(r[c].replace(/\*/g, '').trim()))));
      out.push({ t: 'table', head: head?.map((c) => inline(c)) ?? null, rows: body.map((r) => r.map((c) => inline(c))), right });
      continue;
    }
    const para = [l.trim()];
    for (i++; i < lines.length && !special(lines[i]); i++) para.push(lines[i].trim());
    out.push({ t: 'p', c: inline(para.join(' ')) });
  }
  return out;
}

/** Splits a table row on bars, leaving the bar inside [[term|words]] alone. */
function splitRow(l: string): string[] {
  const s = l.trim().replace(/^\|/, '').replace(/\|$/, ''), out: string[] = [];
  let cur = '', depth = 0;
  for (let i = 0; i < s.length; i++) {
    if (s.startsWith('[[', i)) { depth++; cur += '[['; i++; } else if (s.startsWith(']]', i)) { depth--; cur += ']]'; i++; } else if (s[i] === '|' && depth <= 0) { out.push(cur.trim()); cur = ''; } else cur += s[i];
  }
  out.push(cur.trim());
  return out;
}

const INLINE = /(\{\{[\s\S]+?\}\})|(\[\[[^\]]+\]\])|(`[^`]+`)|(\*\*(?=\S)[\s\S]+?\*\*)|(==(?=\S)[\s\S]+?==)|(\*(?=\S)[^*]+?\*(?!\*))/g;
export function inline(src: string): Inline[] {
  const out: Inline[] = [];
  let at = 0;
  const text = (s: string) => { if (s) out.push({ t: 'text', v: s }); };
  for (const m of src.matchAll(INLINE)) {
    text(src.slice(at, m.index));
    const s = m[0];
    if (m[1]) out.push({ t: 'math', v: math(s.slice(2, -2)), src: s.slice(2, -2).trim() });
    else if (m[2]) { const [id, label] = s.slice(2, -2).split('|'); out.push({ t: 'term', id: termId(id), c: inline(label ?? id) }); }
    else if (m[3]) out.push({ t: 'code', v: s.slice(1, -1) });
    else if (m[4]) out.push({ t: 'b', c: inline(s.slice(2, -2)) });
    else if (m[5]) out.push({ t: 'mark', c: inline(s.slice(2, -2)) });
    else out.push({ t: 'i', c: inline(s.slice(1, -1)) });
    at = m.index + s.length;
  }
  text(src.slice(at));
  return out;
}
/** "Enterprise Value" and "enterprise value" are the same entry: "enterprise-value". */
export const termId = (s: string): string => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The words only: for speech, for Claude, for search, for screen readers. */
export function text(src: string): string {
  const of = (xs: Inline[]): string => xs.map((x) => (x.t === 'text' || x.t === 'code' ? x.v : x.t === 'math' ? x.src : of(x.c))).join('');
  const bl = (b: BlockNode): string => {
    switch (b.t) {
      case 'p': case 'h': return of(b.c);
      case 'ul': case 'ol': return b.items.map((x, i) => (b.t === 'ol' ? `${b.from + i}. ` : '- ') + of(x)).join('\n');
      case 'table': return [...(b.head ? [b.head] : []), ...b.rows].map((r) => r.map(of).join(' | ')).join('\n');
      case 'math': return b.src;
      case 'call': return b.c.map(bl).join('\n');
    }
  };
  return parse(src).map(bl).join('\n\n');
}

/** Every glossary term a text points at. Tests use it to find broken links. */
export function terms(src: string): string[] {
  const found: string[] = [];
  for (const m of src.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)) found.push(termId(m[1]));
  return found;
}

// ------------------------------------------------------------------------------------------------ math

/**
 * Math is written the way you would type it: TV = FCF * (1 + g) / (WACC - g)
 * Words next to each other are one name: "Net debt". A number and the words after it stay together: "2 million". A slash stacks a fraction, two slashes keep it on one line: EV//EBITDA.
 * ^ raises, _ lowers, and what follows goes with it: (1 + r)^n, r_f. sqrt(x), sum(t = 1, n, x), beta, sigma, Delta and "?" for a blank.
 */
export type MathNode =
  | { m: 'row'; c: MathNode[] }
  | { m: 'name'; v: string }
  | { m: 'num'; v: string }
  | { m: 'op'; v: string }
  | { m: 'frac'; a: MathNode; b: MathNode }
  | { m: 'sup'; a: MathNode; b: MathNode }
  | { m: 'sub'; a: MathNode; b: MathNode }
  | { m: 'paren'; c: MathNode; open: string; close: string }
  | { m: 'sqrt'; c: MathNode }
  | { m: 'sum'; from: MathNode; to: MathNode; c: MathNode }
  | { m: 'call'; f: string; args: MathNode[] }
  | { m: 'blank' };

const GREEK: Record<string, string> = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', sigma: 'σ', Sigma: 'Σ', mu: 'μ', rho: 'ρ', lambda: 'λ', pi: 'π', infinity: '∞' };
const OPS: Record<string, string> = { '*': '×', '-': '−', '<=': '≤', '>=': '≥', '!=': '≠', '~': '≈', '//': '/', '->': '→' };
type Tok = { k: 'num' | 'name' | 'op' | 'open' | 'close' | 'comma' | 'blank'; v: string };

function lex(s: string): Tok[] {
  const out: Tok[] = [];
  for (let i = 0; i < s.length; ) {
    const rest = s.slice(i);
    let m: RegExpExecArray | null;
    if ((m = /^\s+/.exec(rest))) { i += m[0].length; continue; }
    if ((m = /^"([^"]*)"/.exec(rest))) out.push({ k: 'name', v: m[1] });
    else if ((m = /^\$?\d+(?:,\d{3})*(?:\.\d+)?(?:%|x(?![a-z])|bn|m(?![a-z])|bps)?|^\$?\.\d+%?/i.exec(rest))) out.push({ k: 'num', v: m[0] });
    else if ((m = /^(\/\/|<=|>=|!=|->|[+\-*/^_=<>~×−≈≤≥→±:])/.exec(rest))) out.push({ k: 'op', v: m[0] });
    else if ((m = /^[([]/.exec(rest))) out.push({ k: 'open', v: m[0] });
    else if ((m = /^[)\]]/.exec(rest))) out.push({ k: 'close', v: m[0] });
    else if ((m = /^,/.exec(rest))) out.push({ k: 'comma', v: ',' });
    else if ((m = /^\?/.exec(rest))) out.push({ k: 'blank', v: '?' });
    else if ((m = /^[A-Za-zΑ-ω$%&'’∞][A-Za-zΑ-ω0-9$%&'’.]*/u.exec(rest))) out.push({ k: 'name', v: m[0] });
    else m = /^[\s\S]/u.exec(rest)!, out.push({ k: 'op', v: m[0] });
    i += m![0].length;
  }
  return out;
}

export function math(src: string): MathNode {
  const toks = lex(src);
  let i = 0;
  const row = (stop: (t: Tok) => boolean): MathNode => {
    const c: MathNode[] = [];
    while (i < toks.length && !stop(toks[i])) {
      const t = toks[i];
      if (t.k === 'op' && t.v === '/' && c.length && c[c.length - 1].m !== 'op') { i++; const a = c.pop()!; c.push({ m: 'frac', a: bare(a), b: bare(factor()) }); continue; }
      if (t.k === 'op') { i++; c.push({ m: 'op', v: OPS[t.v] ?? t.v }); continue; }
      if (t.k === 'comma' || t.k === 'close') { i++; c.push({ m: 'op', v: t.v }); continue; }
      c.push(factor());
    }
    return c.length === 1 ? c[0] : { m: 'row', c };
  };
  const factor = (): MathNode => {
    let a = atom();
    while (i < toks.length && toks[i].k === 'op' && (toks[i].v === '^' || toks[i].v === '_')) {
      const up = toks[i++].v === '^';
      const neg = toks[i]?.k === 'op' && toks[i].v === '-' ? (i++, true) : false, b = bare(atom());
      a = { m: up ? 'sup' : 'sub', a, b: neg ? { m: 'row', c: [{ m: 'op', v: '−' }, b] } : b };
    }
    return a;
  };
  const args = (): MathNode[] => {
    i++; // the opening bracket
    const out: MathNode[] = [];
    while (i < toks.length && toks[i].k !== 'close') { out.push(row((t) => t.k === 'comma' || t.k === 'close')); if (toks[i]?.k === 'comma') i++; }
    i++;
    return out;
  };
  const calls = (at: number): boolean => toks[at + 1]?.k === 'open' && /^(sqrt|sum|max|min|ln|log|exp|avg|average|IRR|NPV)$/.test(toks[at].v);
  const atom = (): MathNode => {
    const t = toks[i];
    if (!t) return { m: 'blank' };
    if (t.k === 'num') { i++; const n: MathNode = { m: 'num', v: t.v }; return toks[i]?.k === 'name' && !calls(i) ? { m: 'row', c: [n, atom()] } : n; }
    if (t.k === 'blank') { i++; return { m: 'blank' }; }
    if (t.k === 'open') { i++; const c = row((x) => x.k === 'close'), close = toks[i]?.v ?? (t.v === '[' ? ']' : ')'); i++; return { m: 'paren', c, open: t.v, close }; }
    if (t.k === 'name') {
      i++;
      const next = toks[i];
      if (next?.k === 'open' && next.v === '(') {
        if (t.v === 'sqrt') return { m: 'sqrt', c: args()[0] ?? { m: 'blank' } };
        if (t.v === 'sum') { const [from, to, c] = args(); return { m: 'sum', from: from ?? { m: 'blank' }, to: to ?? { m: 'blank' }, c: c ?? { m: 'blank' } }; }
        if (/^(max|min|ln|log|exp|avg|average|IRR|NPV)$/.test(t.v)) return { m: 'call', f: t.v, args: args() };
      }
      const words = [GREEK[t.v] ?? t.v];
      while (toks[i]?.k === 'name' && !(toks[i + 1]?.k === 'open' && /^(sqrt|sum|max|min|ln|log|exp)$/.test(toks[i].v))) words.push(GREEK[toks[i].v] ?? toks[i].v), i++;
      return { m: 'name', v: words.join(' ') };
    }
    i++;
    return { m: 'op', v: OPS[t.v] ?? t.v };
  };
  const bare = (n: MathNode): MathNode => (n.m === 'paren' && n.open === '(' ? n.c : n);
  return row(() => false);
}
