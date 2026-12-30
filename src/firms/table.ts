/**
 * Reads a table out of text: a CSV file, or cells copied from a spreadsheet. A broken file gives everything that can be read,
 * and says in words what could not.
 */

export type Mark = ',' | '\t' | ';' | '|';
export interface Table {
  rows: string[][];
  /** The line of the file each row starts on, from 1. */
  lines: number[];
  /** What separates the cells, or null for a plain list with one thing to a line. */
  mark: Mark | null;
  problems: string[];
}

export const MOST_ROWS = 1000;

/** Bytes to text. Excel saves some files as UTF-16, and older ones in the Windows alphabet. */
export function readBytes(b: Uint8Array): string {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}

interface Cut { rows: string[][]; lines: number[]; /** Where a quotation mark opened that cannot have been meant as one. */ stray: number | null }

/** Cuts text into cells. Quotation marks work the way every spreadsheet writes them: "a ""quoted"" word, with a comma". */
function cut(s: string, mark: string | null, ignore: ReadonlySet<number>, most = Infinity): Cut {
  const rows: string[][] = [], lines: number[] = [];
  let row: string[] = [], cell = '', fresh = true, line = 1, from = 1;
  const endCell = () => { row.push(cell); cell = ''; fresh = true; }, endRow = () => { endCell(); rows.push(row); lines.push(from); row = []; };
  for (let i = 0; i < s.length && rows.length < most; i++) {
    const c = s[i];
    if (c === '"' && ignore.has(i)) continue;
    if (c === '"' && fresh) {
      const open = i, at = line;
      cell = '';
      for (i++; i < s.length; i++) {
        if (s[i] === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else break; } else { cell += s[i]; if (s[i] === '\n') line++; }
      }
      let after = i + 1;
      while (s[after] === ' ') after++;
      const next = s[after];
      // Either it never closed, or it closed in the middle of a later row: the first mark was a slip of the hand.
      if (i >= s.length || (line > at && next !== undefined && next !== mark && next !== '\n')) return { rows, lines, stray: open };
      fresh = false;
    } else if (c === mark) endCell();
    else if (c === '\n') { endRow(); from = ++line; }
    else { cell += c; if (c !== ' ') fresh = false; }
  }
  if (rows.length < most && (cell || row.length)) endRow();
  return { rows, lines, stray: null };
}

const tidy = (c: string): string => c.replace(/[ \t\u00a0\u200b]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
const filled = (r: readonly string[]): boolean => r.some((c) => /[\p{L}\p{N}]/u.test(c));

/** What separates the cells. `known` says whether a word is a heading we expect, which settles most cases at once. */
function markOf(s: string, known: (cell: string) => boolean): Mark | null {
  let best: { mark: Mark; score: number } | null = null;
  for (const mark of ['\t', ',', ';', '|'] as Mark[]) {
    const rows = cut(s, mark, new Set(), 25).rows.filter(filled);
    if (!rows.length) continue;
    const widths = rows.map((r) => r.length), usual = [...widths].sort((a, b) => widths.filter((w) => w === b).length - widths.filter((w) => w === a).length || b - a)[0];
    const agree = widths.filter((w) => w === usual).length / widths.length, heads = rows[0].filter((c) => known(tidy(c))).length;
    if (heads < 2 && (usual < 2 || agree < 0.6)) continue;
    const score = heads * 100 + usual * agree + (mark === '\t' ? 0.5 : 0);
    if (!best || score > best.score) best = { mark, score };
  }
  return best?.mark ?? null;
}

export function readTable(text: string, known: (cell: string) => boolean = () => false): Table {
  const s = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\0/g, ''), mark = markOf(s, known), problems: string[] = [], ignore = new Set<number>();
  let c = cut(s, mark, ignore);
  while (c.stray != null && ignore.size < 200) {
    if (ignore.size < 3) problems.push(`Line ${s.slice(0, c.stray).split('\n').length} has a quotation mark that never closes. It was read without it.`);
    ignore.add(c.stray);
    c = cut(s, mark, ignore);
  }
  const keep = c.rows.map((r, i) => ({ r: r.map(tidy), line: c.lines[i] })).filter((x) => filled(x.r));
  if (keep.length > MOST_ROWS + 1) problems.push(`This list has ${keep.length.toLocaleString('en-US')} rows. The first ${MOST_ROWS.toLocaleString('en-US')} were read.`);
  const some = keep.slice(0, MOST_ROWS + 1);
  return { rows: some.map((x) => x.r), lines: some.map((x) => x.line), mark, problems };
}
