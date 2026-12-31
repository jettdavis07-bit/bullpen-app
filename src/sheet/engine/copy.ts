/**
 * Copying to and from other programs. Text goes out and comes in the way Excel does it: a tab between cells and a line break between rows, with quotes
 * around a cell that has either of them inside. The HTML table is what lets Excel, Word and an email keep the formats. Put both on the clipboard.
 */
import type { Book } from './book';
import type { Editor } from './editor';
import { colName } from './refs';
import type { Look, Range, Ref } from './types';
import { FILL_RGB, INK_RGB } from './xlsx';

/** The part of a block worth copying. Whole rows and columns stop where the sheet does. */
function inUse(book: Book, r: Range): Range {
  const used = book.used(r.sheet);
  return { ...r, bottom: Math.max(r.top, Math.min(r.bottom, used?.bottom ?? r.top)), right: Math.max(r.left, Math.min(r.right, used?.right ?? r.left)) };
}
const rowsOf = <T>(r: Range, one: (at: Ref) => T): T[][] =>
  Array.from({ length: r.bottom - r.top + 1 }, (_, i) => Array.from({ length: r.right - r.left + 1 }, (__, j) => one({ sheet: r.sheet, row: r.top + i, col: r.left + j })));

const quoted = (s: string): string => (/[\t\r\n]/.test(s) || s.startsWith('"') ? `"${s.replace(/"/g, '""')}"` : s);

/** A block as text. Cells go out as they are shown, without the spaces that line up parentheses, or as they were typed with `formulas` on. */
export function copyText(book: Book, block: Range, formulas = false): string {
  return rowsOf(inUse(book, block), (at) => quoted(formulas ? book.typed(at) : typeof book.value(at) === 'string' ? book.text(at) : book.text(at).trim())).map((r) => r.join('\t')).join('\r\n') + '\r\n';
}

/** Text from another program as rows of cells. Quotes only count at the start of a cell, and only when they are closed again, so a stray inch mark stays what it is. */
export function readText(text: string): string[][] {
  const rows: string[][] = [[]], CELL = /"((?:[^"]|"")*)"(?=\t|\r?\n|\r|$)|([^\t\r\n]*)/y;
  // Excel ends the last row with a line break, and that is not another row.
  const all = text.replace(/\r\n$|[\r\n]$/, '');
  for (let i = 0; ; ) {
    CELL.lastIndex = i;
    const m = CELL.exec(all)!;
    rows[rows.length - 1].push(m[1] !== undefined ? m[1].replace(/""/g, '"').replace(/\r\n?/g, '\n') : m[2]);
    i += m[0].length;
    if (i >= all.length) return rows;
    if (all[i] === '\t') i++;
    else { i += all.startsWith('\r\n', i) ? 2 : 1; rows.push([]); }
  }
}

/**
 * Types text from another program into a sheet, starting at a cell, and says which block it filled. Each cell goes in as if a person had typed it, so "12%"
 * is a percentage. A formula that cannot be read goes in as text. Use it inside `book.edit`.
 */
export function pasteText(e: Editor, text: string, at: Ref): Range {
  const rows = readText(text), wide = Math.max(...rows.map((r) => r.length));
  rows.forEach((cells, i) => {
    for (let j = 0; j < wide; j++) {
      const to = { sheet: at.sheet, row: at.row + i, col: at.col + j };
      if (e.type(to, cells[j] ?? '', { borrow: false })) e.set(to, `'${cells[j]}`);
    }
  });
  return { sheet: at.sheet, top: at.row, left: at.col, bottom: at.row + rows.length - 1, right: at.col + wide - 1 };
}

const html = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\r?\n/g, '<br>').replace(/ {2}/g, ' &nbsp;');

function styleOf(look: Look, number: boolean): string {
  const line = (kind: 'thin' | 'double' | undefined) => (kind === 'double' ? '3px double #000000' : kind ? '1px solid #000000' : undefined), box = look.box ? 'thin' : undefined;
  const parts: [string, string | undefined][] = [
    ['text-align', look.align ?? (number ? 'right' : 'left')], ['font-weight', look.bold ? 'bold' : undefined], ['font-style', look.italic ? 'italic' : undefined], ['text-decoration', look.underline ? 'underline' : undefined],
    ['color', look.ink && `#${INK_RGB[look.ink]}`], ['background', look.fill && `#${FILL_RGB[look.fill]}`],
    ['border-top', line(look.top ?? box)], ['border-bottom', line(look.bottom ?? box)], ['border-left', line(box)], ['border-right', line(box)],
    ['padding-left', look.indent ? `${look.indent * 12}px` : undefined], ['white-space', look.wrap ? 'normal' : 'nowrap'],
    // Excel reads the number format from here. Inside a style attribute its own quote marks have to be spelled out, and its backslashes doubled.
    ['mso-number-format', look.num ? `"${look.num.replace(/\\/g, '\\\\').replace(/"/g, '\\0022')}"` : undefined],
  ];
  return parts.flatMap(([k, v]) => (v === undefined ? [] : [`${k}:${v}`])).join(';');
}

/** A block as an HTML table with its formats, for the clipboard next to the text. `x:num` carries the whole number, so that 25.3% does not arrive as 25%. */
export function copyHtml(book: Book, block: Range): string {
  const r = inUse(book, block), widths = book.layout(r.sheet).widths ?? {};
  const cols = Array.from({ length: r.right - r.left + 1 }, (_, j) => `<col style="width:${Math.round((widths[colName(r.left + j)] ?? 8.43) * 7 + 5)}px">`).join('');
  const rows = rowsOf(r, (at) => {
    const v = book.value(at), number = typeof v === 'number', text = typeof v === 'string' ? book.text(at) : book.text(at).trim();
    return `<td style="${html(styleOf(book.look(at), number))}"${number ? ` x:num="${v}"` : ''}>${html(text)}</td>`;
  });
  return `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><body><table style="border-collapse:collapse;font-family:Calibri,Arial,sans-serif;font-size:11pt">${cols}${rows.map((c) => `<tr>${c.join('')}</tr>`).join('')}</table></body></html>`;
}
