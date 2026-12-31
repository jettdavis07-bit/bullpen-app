import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { Book } from '~/sheet/engine/book';
import { a1, within, range } from '~/sheet/engine/refs';
import type { BookData } from '~/sheet/engine/types';
import { fileName, toXlsx } from '~/sheet/engine/xlsx';
import { buyoutModel, BUYOUT } from './models/buyout';
import { dcfModel } from './models/dcf';
import { statementsModel } from './models/statements';

/** Everything that could trip up a file: odd names and text, every kind of value, newer functions, arrays, tables one way and two ways, groups and notes. */
const ODD: BookData = {
  v: 1, names: { tax_rate: "'Bob''s case'!$B$2" },
  sheets: [
    {
      name: "Bob's case",
      cells: {
        A1: ['Words with "quotes", <tags> & a line\nbreak', 0], B1: ['  spaces  '], C1: ['_x0041_ stays'], D1: ["'=not a formula"], E1: ["''007"], A2: ['Tax'], B2: [0.25, 1], C2: [true], D2: ['=1/0'], E2: ['=NA()'], F2: ['="a"&"b"'], G2: ['=TRUE'],
        A3: [1, 2], B3: [2, 3], C3: [3, 4], D3: [4, 5], E3: [5, 6], A4: ['=SUM(IF(A3:E3>2,A3:E3,0))'], B4: ['=SUMPRODUCT((A3:E3>2)*A3:E3)'], C4: ['=XLOOKUP(3,A3:E3,A3:E3*2)'], D4: ['=STDEV.S(A3:E3)'], E4: ['=IFNA(MATCH(9,A3:E3,0),"none")'], F4: ['=MAXIFS(A3:E3,A3:E3,"<4")'], G4: ['=tax_rate*100'],
        A5: [46418, 7], B5: [-1234.5, 8], C5: [0, 8], D5: [1e-7], E5: [123456789012], F5: ['=TEXTJOIN(", ",TRUE,"x","y")'], G5: ['=SUM(ROUND(A3:E3/3,1))'], A6: ['=IFS(A3>1,"big",TRUE,"small")'], B6: ['=SWITCH(B3,2,"two","other")'], C6: ['=MEDIAN(IF(A3:E3>1,A3:E3))'], D6: ['=INDEX(A3:E3,1,3)'],
        E6: ['=SUMIFS(A3:E3,A3:E3,">2")'], A8: ['=SUM(IFERROR(6/(A3:E3-2),0))'], B8: ['=SUM(IFERROR(D2:E3,0))'], C8: ['=SUM(IF(A3:E3,1,0))'], F6: ['=NORM.S.DIST(1,TRUE)'], G6: ['=PERCENTILE.INC(A3:E3,0.3)'], A7: ['=SUMPRODUCT(ROUND(A3:E3/3,0))'], B7: ['=MAX(ABS(A3:E3-3))'], C7: ['=SUM(LARGE(A3:E3,{1,2}))'],
      },
      looks: [{ wrap: true }, { num: '0.0%', ink: 'blue' }, { bold: true, fill: 'yellow' }, { italic: true, top: 'thin' }, { underline: true, bottom: 'double' }, { box: true, align: 'center' }, { indent: 2, ink: 'red' }, { num: 'm/d/yyyy' }, { num: '#,##0.0_);[Red](#,##0.0);"-"_)', fill: 'navy', ink: 'white' }],
      widths: { A: 30, C: 4 }, freeze: 'B2', groups: { rows: [[7, 9, true], [2, 3]], cols: [[4, 5]] }, notes: { B2: 'The rate for the "whole" company.\nAsk about it.', A3: 'Another' },
    },
    {
      name: 'Tables',
      cells: { A1: [10], A2: ['=A1*2'], A3: ['=A1+1'], C4: ['=A2'], D4: ['=A3'], B5: [1], B6: [2], B7: [3], F4: [5], G4: [6], E5: ['=A2'], A9: [3], J4: ['=A1*10+A9'], K4: [1], L4: [2], M4: [7], J5: [100], J6: [200] },
      tables: [{ at: 'B4:D7', colInput: 'A1' }, { at: 'E4:G5', rowInput: 'A1' }, { at: 'J4:M6', rowInput: 'A1', colInput: 'A9' }], freeze: 'A3',
    },
  ],
};
const FILES: Record<string, BookData> = { statements: statementsModel().data, loop: statementsModel({ average: true }).data, dcf: dcfModel().data, buyout: buyoutModel().data, buyoutloop: buyoutModel({ ...BUYOUT, average: true }).data, odd: ODD };

/** The files inside a zip, read by its directory at the end, as every program does. */
function unzip(bytes: Uint8Array): Map<string, string> {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), end = bytes.length - 22, out = new Map<string, string>();
  expect(v.getUint32(end, true)).toBe(0x06054b50);
  let at = v.getUint32(end + 16, true);
  for (let n = v.getUint16(end + 10, true); n > 0; n--) {
    expect(v.getUint32(at, true)).toBe(0x02014b50);
    const method = v.getUint16(at + 10, true), packed = v.getUint32(at + 20, true), size = v.getUint32(at + 24, true), long = v.getUint16(at + 28, true), local = v.getUint32(at + 42, true), name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + long));
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true), body = bytes.subarray(start, start + packed), data = method === 8 ? inflateRawSync(body) : body;
    expect(data.length).toBe(size);
    out.set(name, new TextDecoder().decode(data));
    at += 46 + long + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return out;
}
const cellXml = (sheet: string, at: string): string => new RegExp(`<c r="${at}"(?: [^>]*)?(?:/>|>.*?</c>)`).exec(sheet)?.[0] ?? '';

describe('an .xlsx file', () => {
  it('holds every part it says it holds, each of them well formed', async () => {
    for (const data of Object.values(FILES)) {
      const files = unzip(await toXlsx(new Book(data))), types = files.get('[Content_Types].xml')!;
      for (const m of types.matchAll(/PartName="\/([^"]+)"/g)) expect(files.has(m[1]), m[1]).toBe(true);
      for (const [name, text] of files) {
        for (const m of name.endsWith('.rels') ? text.matchAll(/Target="([^"]+)"/g) : []) { const base = name.replace(/_rels\/[^/]*$/, ''); expect(files.has(new URL(m[1], `http://x/${base}`).pathname.slice(1)), m[1]).toBe(true); }
        const open: string[] = [];
        for (const m of text.matchAll(/<(\/?)([A-Za-z][\w:]*)((?:\s+[\w:]+="[^"<]*")*)\s*(\/?)>/g)) { if (m[1]) expect(open.pop()).toBe(m[2]); else if (!m[4]) open.push(m[2]); }
        expect(open, name).toEqual([]);
        expect(text.replace(/<[^>]*>/g, ''), name).not.toMatch(/[<>]|&(?!(amp|lt|gt|quot);)/);
      }
    }
  });

  it('writes formulas, values and formats the way Excel wants them', async () => {
    const files = unzip(await toXlsx(new Book(ODD))), one = files.get('xl/worksheets/sheet1.xml')!, two = files.get('xl/worksheets/sheet2.xml')!, book = files.get('xl/workbook.xml')!, styles = files.get('xl/styles.xml')!;
    expect(cellXml(one, 'D2')).toBe('<c r="D2" t="e"><f>1/0</f><v>#DIV/0!</v></c>');
    expect(cellXml(one, 'F2')).toBe('<c r="F2" t="str"><f>&quot;a&quot;&amp;&quot;b&quot;</f><v>ab</v></c>');
    expect(cellXml(one, 'C2')).toBe('<c r="C2" t="b"><v>1</v></c>');
    // Newer functions carry their mark, and a formula that works on whole ranges says so. SUMPRODUCT needs no telling.
    expect(cellXml(one, 'D4')).toContain('<f>_xlfn.STDEV.S(A3:E3)</f>');
    expect(cellXml(one, 'A4')).toContain('<f t="array" ref="A4">SUM(IF(A3:E3&gt;2,A3:E3,0))</f><v>12</v>');
    expect(cellXml(one, 'B4')).toContain('<f>SUMPRODUCT((A3:E3&gt;2)*A3:E3)</f><v>12</v>');
    expect(cellXml(one, 'G5')).toContain('t="array"');
    expect(cellXml(one, 'A7')).toContain('<f>SUMPRODUCT(ROUND(A3:E3/3,0))</f>');
    expect(cellXml(one, 'C7')).toContain('SUM(LARGE(A3:E3,{1,2}))</f><v>9</v>');
    expect(cellXml(two, 'C5')).toBe('<c r="C5"><f t="dataTable" ref="C5:D7" dt2D="0" dtr="0" r1="A1"/><v>2</v></c>');
    expect(cellXml(two, 'F5')).toContain('<f t="dataTable" ref="F5:G5" dt2D="0" dtr="1" r1="A1"/>');
    expect(cellXml(two, 'K5')).toBe('<c r="K5"><f t="dataTable" ref="K5:M6" dt2D="1" dtr="1" r1="A1" r2="A9"/><v>110</v></c>');
    expect(one).toContain('<pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/>');
    expect(two).toContain('<pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/>');
    expect(one).toMatch(/<row r="8" outlineLevel="1" hidden="1">.*<row r="11" collapsed="1">/);
    expect(one).toContain('<col min="1" max="1" width="30.7109375" customWidth="1"/>');
    expect(book).toContain('<definedName name="tax_rate">&apos;'.replace('&apos;', "'") + "Bob''s case'!$B$2</definedName>");
    expect(book).toContain('<sheet name="Bob\'s case" sheetId="1" r:id="rId1"/>');
    expect(styles).toContain('formatCode="#,##0.0_);[Red](#,##0.0);&quot;-&quot;_)"');
    expect(files.get('xl/sharedStrings.xml')).toContain('<t xml:space="preserve">_x005F_x0041_ stays</t>');
    expect(files.get('xl/comments1.xml')).toContain('<comment ref="B2" authorId="0">');
  });

  it('marks the formulas that Excel has to work out for every cell of a range, and no others', async () => {
    const each = ['SUM(IF(A1:E1>2,A1:E1,0))', 'SUM(IF(A1:E1,1,0))', 'SUM(IFERROR(A1:E1,0))', 'SUM(IFNA(A1:E1,0))', 'SUMPRODUCT(IFERROR(A1:E1,0))', 'SUMPRODUCT(ROUND(IF(A1:E1>1,A1:E1,0),0))', 'SUM(SWITCH(A1:E1,1,10,0))', 'SUM(IFS(A1:E1>2,1,TRUE,0))', 'MAX(A1:E1*2)', 'SUM(ROUND(A1:E1/3,1))'];
    const once = ['IFERROR(VLOOKUP(2,A1:E1,1,FALSE),0)', 'IF(SUM(A1:E1)>0,1,0)', 'IFERROR(A1/B1,0)', 'IFNA(MATCH(3,A1:E1,0),0)', 'SUMPRODUCT(--(A1:E1>1))', 'SUMPRODUCT(ROUND(A1:E1/3,0))', 'SUM(CHOOSE(2,A1:C1,D1:E1))', 'NPV(0.1,A1:E1)', 'INDEX(A1:E1,MATCH(3,A1:E1,0))', 'CONCATENATE(A1,"x")', 'IF(A1>0,B1,C1)'];
    const all = [...each, ...once], book = new Book({ v: 1, sheets: [{ name: 'One', cells: { A1: [1], B1: [2], C1: [3], D1: [4], E1: [5], ...Object.fromEntries(all.map((f, i) => [`A${i + 3}`, [`=${f}`]])) } }] }), sheet = unzip(await toXlsx(book)).get('xl/worksheets/sheet1.xml')!;
    expect(all.filter((_, i) => cellXml(sheet, `A${i + 3}`).includes('t="array"'))).toEqual(each);
  });

  it('lets loops settle when the book does, and is the same file every time', async () => {
    const book = new Book(FILES.loop), a = await toXlsx(book), b = await toXlsx(book);
    expect(unzip(a).get('xl/workbook.xml')).toContain('iterate="1" iterateCount="100" iterateDelta="1e-9"');
    expect(Buffer.compare(a, b)).toBe(0);
    expect(unzip(await toXlsx(new Book(FILES.dcf))).get('xl/workbook.xml')).not.toContain('iterate=');
  });

  it('leaves out what Excel would want to repair', async () => {
    const files = unzip(await toXlsx(new Book({
      v: 1, names: { lost: 'Gone!$A$1', fine: 'S!$A$5' },
      sheets: [{ name: 'S', cells: { A1: ['=SUM('], A2: ['=Gone!A1+1'], A3: ['=FOO(1)'], A4: ['a\u0001b'], A5: [5, 0], A6: ['=s!A5'], C2: [null] }, looks: [{ num: '0.0"open' }], tables: [{ at: 'B1:C2' }] }],
    }))), one = files.get('xl/worksheets/sheet1.xml')!, strings = files.get('xl/sharedStrings.xml')!;
    // A formula it cannot read is kept as words. One with a function it does not know is fine, and shows #NAME?.
    expect([cellXml(one, 'A1'), cellXml(one, 'A2'), cellXml(one, 'A3'), cellXml(one, 'A6')]).toEqual(['<c r="A1" t="s"><v>0</v></c>', '<c r="A2" t="s"><v>1</v></c>', '<c r="A3" t="e"><f>FOO(1)</f><v>#NAME?</v></c>', '<c r="A6"><f>S!A5</f><v>5</v></c>']);
    expect([...strings.matchAll(/<t[^>]*>([^<]*)</g)].map((m) => m[1])).toEqual(['=SUM(', '=Gone!A1+1', 'ab']);
    expect(files.get('xl/workbook.xml')).toContain('<definedNames><definedName name="fine">S!$A$5</definedName></definedNames>');
    expect(files.get('xl/styles.xml')).not.toContain('<numFmt');
    expect(one).not.toContain('undefined');
  });

  it('names the file after the book', () => {
    expect(fileName('Alder Foods: DCF / base case')).toBe('Alder Foods DCF base case.xlsx');
    expect(fileName(' ?? ')).toBe('Model.xlsx');
  });

  // OUTSIDE=1 npx vitest run test/sheet/engine/xlsx.test.ts
  it.runIf(process.env.OUTSIDE)('reads the same in openpyxl, and works out the same in LibreOffice', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'sheets-'));
    for (const [name, data] of Object.entries(FILES)) {
      const b = new Book(data), chained = (at: Parameters<typeof within>[1]) => name !== 'odd' && (b.layout(at.sheet).tables ?? []).some((t) => within(range(t.at, at.sheet), at));
      writeFileSync(join(folder, `${name}.xlsx`), await toXlsx(b));
      writeFileSync(join(folder, `${name}.json`), JSON.stringify({ loop: name.endsWith('loop'), sheets: Object.fromEntries(b.sheets().map((s) => [s, Object.fromEntries(b.cells(s).map((c) => [a1(c.at), { value: c.value, formula: c.formula?.text ?? null, num: c.look.num ?? null, skip: chained(c.at) }]))])) }));
    }
    const said = JSON.parse(execFileSync('python3', ['-I', join(import.meta.dirname, 'outside.py'), folder], { encoding: 'utf8' })) as { cells: number; worked: number; wrong: string[] };
    rmSync(folder, { recursive: true });
    expect(said.wrong).toEqual([]);
    expect(said.worked).toBeGreaterThan(900);
  }, 120_000);
});
