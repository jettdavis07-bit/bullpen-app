/** Reads a formula out loud: the same thing in the words of the sheet, and once more in its numbers. */
import { a1, labelOf, type Book, type Piece, type Ref } from '~/sheet/engine';

/** One part of a formula. A reference carries what it points at in words, and what that comes to. */
export interface Said { kind: 'ref' | 'sign' | 'name'; words: string; number: string; at?: Ref }
export interface Reading { label: string; parts: Said[]; result: string }

const SIGNS: Record<string, string> = { '*': '×', '/': '÷', '-': '−', '<=': '≤', '>=': '≥', '<>': '≠' };
/** "Loan, 2026A" for last year's loan, and only "Tax rate" when it is in the same year as the cell that reads it. */
function short(label: string, own: string): string {
  const year = /, ([^,]+)$/.exec(own)?.[1];
  return year && label.endsWith(`, ${year}`) ? label.slice(0, -year.length - 2) : label;
}

/** An amount as the sheet shows it. The dash that stands for zero in a column is a zero in a sentence. */
const amount = (text: string): string => text.trim().replace(/^[-–—]?$/, '0');

export function reading(book: Book, at: Ref): Reading | null {
  const f = book.formula(at);
  if (!f) return null;
  const own = labelOf(book, at), parts: Said[] = [], names = book.names();
  const cell = (r: Ref): Said => {
    const empty = book.value(r) === null && !book.formula(r);
    return { kind: 'ref', words: empty ? `${a1(r, { sheet: r.sheet !== at.sheet })}, which is empty` : short(labelOf(book, r), own), number: amount(book.text(r)), at: r };
  };
  const say = (p: Piece): Said | null => {
    if (p.kind === 'space') return null;
    if (p.kind === 'ref' && p.points) {
      const { points } = p, sheet = points.sheet ?? at.sheet, from: Ref = { sheet, row: points.top, col: points.left }, to: Ref = { sheet, row: points.bottom, col: points.right };
      if (points.kind === 'cell' || (points.top === points.bottom && points.left === points.right)) return cell(from);
      const a = short(labelOf(book, from), own), b = short(labelOf(book, to), own), size = (points.bottom - points.top + 1) * (points.right - points.left + 1);
      return { kind: 'ref', words: `${a} to ${b}`, number: size < 10_000 ? `${size} cells` : a1({ sheet, top: points.top, left: points.left, bottom: points.bottom, right: points.right }), at: from };
    }
    if (p.kind === 'name') { const text = names[p.text] ?? Object.entries(names).find(([n]) => n.toLowerCase() === p.text.toLowerCase())?.[1]; return { kind: 'name', words: p.text.replace(/_/g, ' '), number: text ?? p.text }; }
    return { kind: 'sign', words: SIGNS[p.text] ?? (p.kind === 'comma' ? ', ' : p.text), number: SIGNS[p.text] ?? (p.kind === 'comma' ? ', ' : p.text) };
  };
  for (const p of f.pieces) { const s = say(p); if (s) parts.push(s); }
  return { label: own, parts, result: amount(book.text(at)) };
}
