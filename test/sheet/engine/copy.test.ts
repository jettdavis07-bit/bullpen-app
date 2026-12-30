import { describe, expect, it } from 'vitest';
import { Book } from '~/sheet/engine/book';
import { copyHtml, copyText, pasteText, readText } from '~/sheet/engine/copy';
import { a1, range } from '~/sheet/engine/refs';
import type { BookData } from '~/sheet/engine/types';

const DATA: BookData = {
  v: 1, sheets: [{
    name: 'S', widths: { A: 20 },
    cells: { A1: ['Sales <net> & "gross"', 0], B1: [0.2534, 1], C1: ['=B1*10', 2], A2: ['two\nlines'], B2: [-1234.5, 2], C2: ['"quoted" first'], A3: ['a\ttab'], B3: ['=1/0'], C3: [true], A5: ["'=text"] },
    looks: [{ bold: true, ink: 'white', fill: 'navy', indent: 2 }, { num: '0%', ink: 'blue' }, { num: '#,##0.0_);(#,##0.0);"-"_)', top: 'thin', bottom: 'double' }],
  }],
};
const book = () => new Book(DATA), S = (at: string) => range(at, 'S');

describe('text for other programs', () => {
  it('has tabs, line breaks and quotes the way Excel writes them', () => {
    expect(copyText(book(), S('A1:C3'))).toBe('Sales <net> & "gross"\t25%\t2.5\r\n"two\nlines"\t(1,234.5)\t"""quoted"" first"\r\n"a\ttab"\t#DIV/0!\tTRUE\r\n');
    expect(copyText(book(), S('B1:C3'), true)).toBe('25.34%\t=B1*10\r\n-1234.5\t"""quoted"" first"\r\n=1/0\tTRUE\r\n');
  });
  it('stops where the sheet does when whole columns are copied', () => {
    expect(copyText(book(), S('B:B')).split('\r\n')).toHaveLength(6);
    expect(copyText(book(), S('2:2'))).toBe('"two\nlines"\t(1,234.5)\t"""quoted"" first"\r\n');
  });
});

describe('text from other programs', () => {
  const cases: [string, string, string[][]][] = [
    ['one cell', '5', [['5']]], ['a block with the line break Excel puts last', 'a\tb\r\nc\td\r\n', [['a', 'b'], ['c', 'd']]], ['line breaks from a Mac or Linux', 'a\nb\rc', [['a'], ['b'], ['c']]],
    ['empty cells and rows', '\ta\t\n\n\tb', [['', 'a', ''], [''], ['', 'b']]], ['quotes around tabs, breaks and quotes', '"a\tb"\t"c\r\nd"\t"say ""hi"""', [['a\tb', 'c\nd', 'say "hi"']]],
    ['a quote mark that is only an inch mark', '6" pipe\t"loose\nnext', [['6" pipe', '"loose'], ['next']]], ['quotes that close too early', '"a"b\tc', [['"a"b', 'c']]], ['nothing', '', [['']]], ['an empty cell in quotes', '""\tx', [['', 'x']]],
  ];
  for (const [what, text, want] of cases) it(`reads ${what}`, () => expect(readText(text)).toEqual(want));

  it('goes in as if a person had typed it', () => {
    const b = book();
    let filled = '';
    b.edit('Paste', (e) => { filled = a1(pasteText(e, '12%\t(1,500)\t=B1*2\r\n$3.50\tword\r\n=SUM(\t\t2x', { sheet: 'S', row: 9, col: 1 })); });
    const at = (cell: string) => { const r = S(cell); return { sheet: 'S', row: r.top, col: r.left }; };
    expect(filled).toBe('B10:D12');
    expect([b.value(at('B10')), b.value(at('C10')), b.value(at('D10')), b.value(at('B11')), b.value(at('C11')), b.value(at('D11'))]).toEqual([0.12, -1500, 0.5068, 3.5, 'word', null]);
    expect(b.value(at('B12'))).toBe('=SUM('); // it cannot be read as a formula, so it stays as text
    expect(b.undo()).toBeTruthy();
    expect(b.value(at('B10'))).toBeNull();
  });
  it('comes back the same after going out, formulas and all', () => {
    const b = book();
    b.edit('Paste', (e) => pasteText(e, copyText(b, S('A1:C5'), true), { sheet: 'S', row: 20, col: 0 }));
    for (const from of [[0, 0], [0, 1], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2], [4, 0]]) expect(b.typed({ sheet: 'S', row: from[0] + 20, col: from[1] }), String(from)).toBe(b.typed({ sheet: 'S', row: from[0], col: from[1] }));
  });
});

describe('the table for Excel, Word and email', () => {
  const page = copyHtml(book(), S('A1:C2'));
  const cells = [...page.matchAll(/<td style="([^"]*)"([^>]*)>(.*?)<\/td>/g)].map((m) => ({ style: m[1], more: m[2], text: m[3] }));
  it('has every cell once, in order, with nothing left to break the page', () => {
    expect(cells.map((c) => c.text)).toEqual(['Sales &lt;net&gt; &amp; &quot;gross&quot;', '25%', '2.5', 'two<br>lines', '(1,234.5)', '&quot;quoted&quot; first']);
    expect(page.match(/<tr>/g)).toHaveLength(2);
    expect(page).toContain('<col style="width:145px">');
  });
  it('keeps the formats and the whole number behind them', () => {
    expect(cells[0].style).toContain('font-weight:bold;color:#FFFFFF;background:#');
    expect(cells[0].style).toContain('padding-left:24px');
    expect(cells[1]).toMatchObject({ more: ' x:num="0.2534"' });
    expect(cells[1].style).toContain('mso-number-format:&quot;0%&quot;');
    expect(cells[2].style).toContain('border-top:1px solid #000000;border-bottom:3px double #000000');
    expect(cells[2].style).toContain('mso-number-format:&quot;#,##0.0_);(#,##0.0);\\0022-\\0022_)&quot;');
    expect([cells[0].style, cells[1].style].map((s) => s.slice(0, 16))).toEqual(['text-align:left;', 'text-align:right']);
  });
});
