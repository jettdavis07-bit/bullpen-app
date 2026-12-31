/**
 * Writes a book as a real .xlsx file: formulas with their saved values, formats, colors, widths, frozen panes, names, groups, notes and sensitivity tables.
 * An .xlsx is a zip of small XML files. The zip is written here too, squeezed with the browser's own CompressionStream where there is one.
 */
import type { Book, Filled } from './book';
import { formatTrouble } from './format';
import { isTrouble, readFormula, type Formula, type Node } from './formula';
import { findFn } from './functions';
import { a1, cellAt, colIndex, colName, range } from './refs';
import type { Fill, Group, Ink, Look } from './types';
import { isErr } from './values';

/** The colors of the engine's names, as Excel writes them. The grid can use the same ones. */
export const INK_RGB: Readonly<Record<Ink, string>> = { blue: '0000FF', black: '000000', green: '007A33', red: 'C00000', grey: '7F7F7F', white: 'FFFFFF' };
export const FILL_RGB: Readonly<Record<Fill, string>> = { yellow: 'FFF2CC', blue: 'DCE6F1', grey: 'EDEDED', green: 'E2EFDA', red: 'FCE4D6', navy: '1F3864' };

/** Functions that came after 2007. Inside a file, Excel wants a mark in front of them, or it shows #NAME? until somebody edits the cell. */
const NEWER = new Set(('AGGREGATE CEILING.MATH CONCAT COVARIANCE.P COVARIANCE.S DAYS FLOOR.MATH FORECAST.LINEAR FORMULATEXT IFNA IFS ISFORMULA MAXIFS MINIFS MODE.SNGL NORM.DIST NORM.INV NORM.S.DIST NORM.S.INV PDURATION '
  + 'PERCENTILE.EXC PERCENTILE.INC PERCENTRANK.INC QUARTILE.EXC QUARTILE.INC RANK.AVG RANK.EQ RRI STDEV.P STDEV.S SWITCH TEXTAFTER TEXTBEFORE TEXTJOIN VAR.P VAR.S XLOOKUP XMATCH XOR').split(' '));

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PACKAGE = 'http://schemas.openxmlformats.org/package/2006';

/** XML has no way to hold most control characters, so they are left out. */
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;
const xml = (s: string): string => s.replace(CONTROL, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Excel reads _x0041_ inside text as a character code, so text that looks like one gets its underscore spelled out. */
const words = (s: string): string => xml(s.replace(/_(?=x[0-9A-Fa-f]{4}_)/g, '_x005F_')).replace(/\r/g, '_x000D_');

// ------------------------------------------------------------------------------------------------ looks

/** Numbers each different thing once, in the order it is first seen. */
class Numbered {
  readonly all: string[] = [];
  private readonly known = new Map<string, number>();
  constructor(...first: string[]) { for (const f of first) this.of(f); }
  of(s: string): number { let n = this.known.get(s); if (n === undefined) { n = this.all.push(s) - 1; this.known.set(s, n); } return n; }
}

class Styles {
  private readonly nums = new Numbered();
  private readonly fonts = new Numbered(fontXml({}));
  private readonly fills = new Numbered('<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>');
  private readonly borders = new Numbered(borderXml({}));
  private readonly formats = new Numbered('<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>');

  of(look: Look): number {
    if (!Object.keys(look).length) return 0;
    // Numbers below 164 are taken by the formats Excel is born with.
    const num = look.num && !/^general$/i.test(look.num) && !formatTrouble(look.num) ? 164 + this.nums.of(look.num) : 0, font = this.fonts.of(fontXml(look)), border = this.borders.of(borderXml(look));
    const fill = look.fill ? this.fills.of(`<fill><patternFill patternType="solid"><fgColor rgb="FF${FILL_RGB[look.fill]}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    const align = look.align || look.indent || look.wrap ? `<alignment${look.align ? ` horizontal="${look.align}"` : look.indent ? ' horizontal="left"' : ''}${look.wrap ? ' vertical="bottom" wrapText="1"' : ''}${look.indent ? ` indent="${look.indent}"` : ''}/>` : '';
    return this.formats.of(`<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0"${num ? ' applyNumberFormat="1"' : ''}${font ? ' applyFont="1"' : ''}${fill ? ' applyFill="1"' : ''}${border ? ' applyBorder="1"' : ''}${align ? ` applyAlignment="1">${align}</xf>` : '/>'}`);
  }
  xml(): string {
    const part = (tag: string, all: string[]) => `<${tag} count="${all.length}">${all.join('')}</${tag}>`;
    return `${HEAD}<styleSheet xmlns="${MAIN}">${this.nums.all.length ? part('numFmts', this.nums.all.map((code, i) => `<numFmt numFmtId="${164 + i}" formatCode="${xml(code)}"/>`)) : ''}`
      + part('fonts', this.fonts.all) + part('fills', this.fills.all) + part('borders', this.borders.all) + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
      + part('cellXfs', this.formats.all) + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/><tableStyles count="0" defaultTableStyle="TableStyleMedium9" defaultPivotStyle="PivotStyleLight16"/></styleSheet>';
  }
}
const fontXml = (l: Look): string => `<font>${l.bold ? '<b/>' : ''}${l.italic ? '<i/>' : ''}${l.underline ? '<u/>' : ''}<sz val="11"/><color rgb="FF${INK_RGB[l.ink ?? 'black']}"/><name val="Calibri"/><family val="2"/></font>`;
function borderXml(l: Look): string {
  const side = (tag: string, style: string | undefined) => (style ? `<${tag} style="${style}"><color rgb="FF000000"/></${tag}>` : `<${tag}/>`), box = l.box ? 'thin' : undefined;
  return `<border>${side('left', box)}${side('right', box)}${side('top', l.top ?? box)}${side('bottom', l.bottom ?? box)}<diagonal/></border>`;
}

// ------------------------------------------------------------------------------------------------ formulas

/** Functions that Excel gives one value for each argument, though here they take a range as it comes. */
const SINGLE = new Set(['IF', 'IFERROR', 'IFNA', 'IFS', 'SWITCH', 'CONCATENATE']);
/**
 * Whether a formula works on whole ranges where Excel expects one value, as in SUM(IF(B2:B9>0,B2:B9)). Newer versions of Excel do that by themselves when
 * a person types it, but read it from a file the old way unless it is marked as an array formula. SUMPRODUCT does it in every version, except for an IF or an IFERROR inside it.
 */
function needsArray(n: Node, free = false, top = true): boolean {
  const wide = (x: Node): boolean => (x.t === 'ref' ? x.points.top !== x.points.bottom || x.points.left !== x.points.right : x.t === 'bracket' ? wide(x.a) : x.t === 'array' && x.rows * x.cols > 1);
  const one = (x: Node, open = free): boolean => (wide(x) && !open) || needsArray(x, open, false);
  switch (n.t) {
    case 'ref': return top && wide(n);
    case 'sign': return one(n.a) || one(n.b);
    case 'minus': case 'percent': return one(n.a);
    case 'bracket': case 'plus': return needsArray(n.a, free, top);
    case 'call': {
      const f = findFn(n.name), single = SINGLE.has(n.name), open = !single && (free || n.name === 'SUMPRODUCT' || n.name === 'MMULT');
      return n.args.some((a, i) => {
        const kind = f?.kinds[i < f.kinds.length ? i : f.kinds.length - f.repeat + ((i - f.kinds.length) % Math.max(1, f.repeat))] ?? 'r', whole = !single && (kind === 'r' || kind === 'a' || kind === 'z');
        return whole ? needsArray(a, open, false) : one(a, open);
      });
    }
    default: return false;
  }
}
/**
 * Whether Excel can read a formula and find every sheet in it. Data from elsewhere can hold one it cannot, and a single one makes Excel offer to repair the
 * whole file. Such a formula goes in as words.
 */
const opensCleanly = (book: Book, f: Formula): boolean => !f.trouble && f.pieces.every((p) => !p.points?.sheet || book.sheets().some((s) => s.toLowerCase() === p.points!.sheet!.toLowerCase()));
/** The formula as it goes into the file: no equals sign, and the newer functions marked. */
const fileFormula = (f: Formula): string => f.pieces.map((p) => (p.kind === 'function' && NEWER.has(p.text.toUpperCase()) ? `_xlfn.${p.text.toUpperCase()}` : p.text)).join('').trim();

// ------------------------------------------------------------------------------------------------ one sheet

const spanOf = (groups: readonly Group[] | undefined, n: number): { level: number; closed: boolean } => {
  const mine = (groups ?? []).filter(([from, to]) => n >= from && n <= to);
  return { level: Math.min(7, mine.length), closed: mine.some((g) => g[2]) };
};
/** The row or column right after a closed group carries the plus sign that opens it. */
const opens = (groups: readonly Group[] | undefined, n: number): boolean => (groups ?? []).some(([, to, closed]) => closed && to + 1 === n);
const deepest = (groups: readonly Group[] | undefined): number => Math.max(0, ...(groups ?? []).map(([from]) => spanOf(groups, from).level));
/** Excel counts a little room at the sides into the width of a column. */
const fileWidth = (chars: number): number => Math.floor((chars + 5 / 7) * 256) / 256;

function valueXml(c: Filled, strings: Numbered): [type: string, inside: string] {
  const v = c.value, formula = !!c.formula || c.table;
  if (typeof v === 'number') return ['', `<v>${Object.is(v, -0) ? 0 : v}</v>`];
  if (typeof v === 'boolean') return [' t="b"', `<v>${v ? 1 : 0}</v>`];
  // Excel has no error for a loop. It shows zero and warns about the loop when the file opens.
  if (isErr(v)) return v.err === '#CIRC!' ? ['', '<v>0</v>'] : [' t="e"', `<v>${v.err}</v>`];
  if (typeof v === 'string') return formula ? [' t="str"', `<v>${words(v)}</v>`] : [' t="s"', `<v>${strings.of(v)}</v>`];
  return ['', formula ? '<v>0</v>' : ''];
}

function sheetXml(book: Book, name: string, first: boolean, styles: Styles, strings: Numbered): string {
  const layout = book.layout(name), used = book.used(name), cells = book.cells(name, true), rows = new Map<number, string[]>(), { groups } = layout;
  const tables = new Map((layout.tables ?? []).map((t) => { const b = range(t.at, name); return [`${b.top + 1},${b.left + 1}`, { t, inside: a1({ ...b, top: b.top + 1, left: b.left + 1 }) }]; }));
  for (const cell of cells) {
    const c = cell.formula && !opensCleanly(book, cell.formula) ? { ...cell, value: cell.formula.text, formula: null } : cell;
    const { row, col } = c.at, [type, inside] = valueXml(c, strings), style = styles.of(c.look), start = tables.get(`${row},${col}`), at = colName(col) + (row + 1);
    let formula = '';
    if (c.formula) { const text = c.formula, array = text.tree && needsArray(text.tree); formula = `<f${array ? ` t="array" ref="${at}"` : ''}>${xml(fileFormula(text))}</f>`; }
    else if (start && (start.t.rowInput || start.t.colInput)) {
      const { rowInput: across, colInput: down } = start.t;
      formula = `<f t="dataTable" ref="${start.inside}" ${across && down ? `dt2D="1" dtr="1" r1="${across}" r2="${down}"` : `dt2D="0" dtr="${across ? 1 : 0}" r1="${across ?? down}"`}/>`;
    }
    let list = rows.get(row);
    if (!list) rows.set(row, (list = []));
    list.push(`<c r="${at}"${style ? ` s="${style}"` : ''}${type}${formula || inside ? `>${formula}${inside}</c>` : '/>'}`);
  }
  for (const [from, to] of groups?.rows ?? []) for (let r = from; r <= to + 1; r++) if (!rows.has(r)) rows.set(r, []);
  const rowsXml = [...rows].sort(([a], [b]) => a - b).map(([r, list]) => {
    const { level, closed } = spanOf(groups?.rows, r);
    return `<row r="${r + 1}"${level ? ` outlineLevel="${level}"` : ''}${closed ? ' hidden="1"' : ''}${opens(groups?.rows, r) ? ' collapsed="1"' : ''}>${list.join('')}</row>`;
  }).join('');

  const widths = new Map(Object.entries(layout.widths ?? {}).map(([c, w]) => [colIndex(c), w])), columns = new Set(widths.keys());
  for (const [from, to] of groups?.cols ?? []) for (let c = from; c <= to + 1; c++) columns.add(c);
  const colsXml = [...columns].filter((c) => c >= 0).sort((a, b) => a - b).map((c) => {
    const { level, closed } = spanOf(groups?.cols, c), w = widths.get(c);
    return `<col min="${c + 1}" max="${c + 1}" width="${fileWidth(w ?? 8.43)}"${w === undefined ? '' : ' customWidth="1"'}${level ? ` outlineLevel="${level}"` : ''}${closed ? ' hidden="1"' : ''}${opens(groups?.cols, c) ? ' collapsed="1"' : ''}/>`;
  }).join('');

  const held = layout.freeze ? cellAt(layout.freeze) : null;
  let pane = '';
  if (held && (held.row || held.col)) {
    const where = held.row && held.col ? 'bottomRight' : held.row ? 'bottomLeft' : 'topRight', at = colName(held.col) + (held.row + 1);
    pane = `<pane${held.col ? ` xSplit="${held.col}"` : ''}${held.row ? ` ySplit="${held.row}"` : ''} topLeftCell="${at}" activePane="${where}" state="frozen"/><selection pane="${where}" activeCell="${at}" sqref="${at}"/>`;
  }
  const rowLevel = deepest(groups?.rows), colLevel = deepest(groups?.cols);
  return `${HEAD}<worksheet xmlns="${MAIN}" xmlns:r="${REL}"><sheetPr>${rowLevel || colLevel ? '<outlinePr/>' : ''}<pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="${used ? a1(used) : 'A1'}"/>`
    + `<sheetViews><sheetView${first ? ' tabSelected="1"' : ''} workbookViewId="0">${pane}</sheetView></sheetViews>`
    + `<sheetFormatPr defaultRowHeight="15"${rowLevel ? ` outlineLevelRow="${rowLevel}"` : ''}${colLevel ? ` outlineLevelCol="${colLevel}"` : ''}/>${colsXml ? `<cols>${colsXml}</cols>` : ''}<sheetData>${rowsXml}</sheetData>`
    + `<pageMargins left="0.5" right="0.5" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToHeight="0"/>${layout.notes && Object.keys(layout.notes).length ? '<legacyDrawing r:id="rId1"/>' : ''}</worksheet>`;
}

// ------------------------------------------------------------------------------------------------ notes

/** A note is kept twice: its words in one file, and the box it is drawn in in another, which is written in the drawing language Excel used before 2007. */
function notesXml(notes: Record<string, string>, sheet: number): { words: string; boxes: string } {
  const all = Object.entries(notes).flatMap(([at, text]) => { const c = cellAt(at); return c ? [{ at, text, ...c }] : []; }).sort((a, b) => a.row - b.row || a.col - b.col);
  return {
    words: `${HEAD}<comments xmlns="${MAIN}"><authors><author></author></authors><commentList>${all.map((n) => `<comment ref="${n.at}" authorId="0"><text><t xml:space="preserve">${words(n.text)}</t></text></comment>`).join('')}</commentList></comments>`,
    boxes: '<xml xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><o:shapelayout v:ext="edit">' + `<o:idmap v:ext="edit" data="${sheet}"/></o:shapelayout>`
      + '<v:shapetype id="_x0000_t202" coordsize="21600,21600" o:spt="202" path="m,l,21600r21600,l21600,xe"><v:stroke joinstyle="miter"/><v:path gradientshapeok="t" o:connecttype="rect"/></v:shapetype>'
      + all.map((n, i) => `<v:shape id="_x0000_s${1024 * sheet + 1 + i}" type="#_x0000_t202" style="position:absolute;margin-left:80pt;margin-top:5pt;width:200pt;height:${Math.min(200, 20 + 14 * Math.ceil(n.text.length / 34))}pt;z-index:${i + 1};visibility:hidden" fillcolor="#ffffe1" o:insetmode="auto">`
        + `<v:fill color2="#ffffe1"/><v:shadow on="t" color="black" obscured="t"/><v:path o:connecttype="none"/><v:textbox style="mso-direction-alt:auto"><div style="text-align:left"></div></v:textbox>`
        + `<x:ClientData ObjectType="Note"><x:MoveWithCells/><x:SizeWithCells/><x:AutoFill>False</x:AutoFill><x:Row>${n.row}</x:Row><x:Column>${n.col}</x:Column></x:ClientData></v:shape>`).join('') + '</xml>',
  };
}

// ------------------------------------------------------------------------------------------------ the zip

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
async function squeezed(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const out = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    return out.length < bytes.length ? out : null;
  } catch {
    return null; // An older browser may know the class and not this kind.
  }
}
/** January 1, 1980, the first day a zip can hold. A fixed date makes the same book give the same file. */
const ZIP_DATE = 0x21;
async function zip(files: readonly [name: string, text: string][]): Promise<Uint8Array> {
  const encode = new TextEncoder(), parts: Uint8Array[] = [], index: Uint8Array[] = [];
  let at = 0;
  for (const [name, text] of files) {
    const bytes = encode.encode(text), small = await squeezed(bytes), body = small ?? bytes, path = encode.encode(name);
    // The fields both headers share: version, flags (names are UTF-8), method, time, date, checksum, sizes, length of the name.
    const shared = (v: DataView, o: number) => {
      v.setUint16(o, 20, true); v.setUint16(o + 2, 0x0800, true); v.setUint16(o + 4, small ? 8 : 0, true); v.setUint16(o + 6, 0, true); v.setUint16(o + 8, ZIP_DATE, true);
      v.setUint32(o + 10, crc32(bytes), true); v.setUint32(o + 14, body.length, true); v.setUint32(o + 18, bytes.length, true); v.setUint16(o + 22, path.length, true);
    };
    const local = new Uint8Array(30 + path.length), l = new DataView(local.buffer), entry = new Uint8Array(46 + path.length), e = new DataView(entry.buffer);
    l.setUint32(0, 0x04034b50, true); shared(l, 4); local.set(path, 30);
    e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); shared(e, 6); e.setUint32(42, at, true); entry.set(path, 46);
    parts.push(local, body); index.push(entry);
    at += local.length + body.length;
  }
  const size = index.reduce((n, x) => n + x.length, 0), end = new Uint8Array(22), v = new DataView(end.buffer);
  v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, at, true);
  const out = new Uint8Array(at + size + 22);
  let to = 0;
  for (const p of [...parts, ...index, end]) { out.set(p, to); to += p.length; }
  return out;
}

// ------------------------------------------------------------------------------------------------ the file

/** The whole book as the bytes of an .xlsx file. */
export async function toXlsx(book: Book): Promise<Uint8Array> {
  const names = book.sheets(), styles = new Styles(), strings = new Numbered(), files: [string, string][] = [], sheets = names.map((n, i) => sheetXml(book, n, i === 0, styles, strings));
  const relation = (id: number, type: string, target: string) => `<Relationship Id="rId${id}" Type="${REL}/${type}" Target="${target}"/>`, relations = (all: string[]) => `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">${all.join('')}</Relationships>`;
  const noted = names.flatMap((n, i) => { const { notes } = book.layout(n); return notes && Object.keys(notes).length ? [{ i, ...notesXml(notes, i + 1) }] : []; });
  const type = (part: string, what: string) => `<Override PartName="/xl/${part}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${what}+xml"/>`;
  files.push(['[Content_Types].xml', `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>`
    + `${noted.length ? '<Default Extension="vml" ContentType="application/vnd.openxmlformats-officedocument.vmlDrawing"/>' : ''}${type('workbook', 'sheet.main')}${names.map((_, i) => type(`worksheets/sheet${i + 1}`, 'worksheet')).join('')}`
    + `${type('styles', 'styles')}${type('sharedStrings', 'sharedStrings')}${noted.map(({ i }) => type(`comments${i + 1}`, 'comments')).join('')}</Types>`]);
  files.push(['_rels/.rels', relations([relation(1, 'officeDocument', 'xl/workbook.xml')])]);

  const defined = Object.entries(book.names()).filter(([, to]) => { const f = readFormula(to.startsWith('=') ? to : `=${to}`); return !isTrouble(f) && opensCleanly(book, f); }).map(([name, to]) => `<definedName name="${xml(name)}">${xml(to.replace(/^=/, ''))}</definedName>`).join(''), { iterate } = book;
  files.push(['xl/workbook.xml', `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${names.map((n, i) => `<sheet name="${xml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>`
    + `${defined ? `<definedNames>${defined}</definedNames>` : ''}<calcPr calcId="191029"${iterate ? ` iterate="1" iterateCount="${iterate.max}" iterateDelta="${iterate.change}"` : ''} fullCalcOnLoad="1"/></workbook>`]);
  files.push(['xl/_rels/workbook.xml.rels', relations([...names.map((_, i) => relation(i + 1, 'worksheet', `worksheets/sheet${i + 1}.xml`)), relation(names.length + 1, 'styles', 'styles.xml'), relation(names.length + 2, 'sharedStrings', 'sharedStrings.xml')])]);
  sheets.forEach((s, i) => files.push([`xl/worksheets/sheet${i + 1}.xml`, s]));
  files.push(['xl/styles.xml', styles.xml()]);
  files.push(['xl/sharedStrings.xml', `${HEAD}<sst xmlns="${MAIN}" uniqueCount="${strings.all.length}">${strings.all.map((s) => `<si><t xml:space="preserve">${words(s)}</t></si>`).join('')}</sst>`]);
  for (const { i, words: text, boxes } of noted) {
    files.push([`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, relations([relation(1, 'vmlDrawing', `../drawings/vmlDrawing${i + 1}.vml`), relation(2, 'comments', `../comments${i + 1}.xml`)])]);
    files.push([`xl/comments${i + 1}.xml`, text], [`xl/drawings/vmlDrawing${i + 1}.vml`, boxes]);
  }
  return zip(files);
}

/** A name for the file, from the name of the book: "Alder Foods: DCF" becomes "Alder Foods DCF.xlsx". */
export const fileName = (title: string): string => `${title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Model'}.xlsx`;
