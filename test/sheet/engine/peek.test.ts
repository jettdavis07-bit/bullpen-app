import { describe, expect, it } from 'vitest';
import { a1, Book, hintAt, isErr, jump, pointing, preview, range, ref, regionOf, suggestions, sumFor, summaryOf, troubleIn, turnDollars, type BookData, type SheetData } from '~/sheet/engine';

const M = 'Model';
type Cells = Record<string, string | number | boolean | null>;
const bookOf = (cells: Cells, more: Partial<BookData> = {}, sheet: Partial<SheetData> = {}): Book =>
  new Book({ v: 1, sheets: [{ name: M, cells: Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, [v]])), ...sheet }, { name: 'Debt schedule', cells: { C4: [7] } }], ...more });
const at = (s: string) => ref(s, M);
const b = bookOf({ A1: 'Revenue', B1: 100, C1: 110, D1: '=C1*1.1', A2: 'Costs', B2: 60, C2: '=B2', B5: 0.1, B6: '=1/0', B7: true }, { names: { rate: 'Model!$B$5' } }, { widths: { B: 6 } });

describe('while someone types a formula', () => {
  it('finds the cells it points at, finished or not, and gives the same cells the same color', () => {
    const text = "=SUM(B1:C1)*rate-'Debt schedule'!C4+b1:c1/(D1", found = pointing(b, text, M);
    expect(found.map((p) => [text.slice(p.from, p.to), a1(p.cells, { sheet: true }), p.color])).toEqual([
      ['B1:C1', 'Model!B1:C1', 0], ['rate', 'Model!B5', 1], ["'Debt schedule'!C4", "'Debt schedule'!C4", 2], ['b1:c1', 'Model!B1:C1', 0], ['D1', 'Model!D1', 3],
    ]);
    expect([pointing(b, 'B1', M), pointing(b, '=Nowhere!B1', M)]).toEqual([[], []]);
  });
  it('knows which function and which argument the caret is in', () => {
    const hint = (text: string) => { const i = text.indexOf('|'), h = hintAt(text.replace('|', ''), i); return h && [h.fn.name, h.args[h.arg] ?? 'too many']; };
    expect(hint('=PMT(|')).toEqual(['PMT', 'rate']);
    expect(hint('=PMT(B5/12,|')).toEqual(['PMT', 'nper']);
    expect(hint('=PMT(B5/12,60,B1,0,1,|')).toEqual(['PMT', 'too many']);
    expect(hint('=IF(SUM(B1,C1|')).toEqual(['SUM', '[number2]']);
    expect(hint('=IF(SUM(B1,C1),|')).toEqual(['IF', 'value_if_true']);
    expect(hint('=SUM(B1,C1,D1,E1,|')).toEqual(['SUM', '[number5]']);
    expect(hint('=SUMIFS(D:D,A:A,"x",|')).toEqual(['SUMIFS', '[criteria_range2]']);
    expect(hint('=MAX((B1+|')).toEqual(['MAX', 'number1']);
    expect(hint('=INDEX({1,2,3},|')?.[0]).toBe('INDEX');
    expect(hint('=INDEX({1,2,3},|')?.[1]).toBe('row_num');
    expect(hint('=SUM(B1)|')).toBeNull();
    expect(hint('=B1+|')).toBeNull();
    expect(hint('=IF(A1="a,b(",|')).toEqual(['IF', 'value_if_true']);
  });
  it('suggests functions and names for a half-typed word', () => {
    const s = suggestions(b, '=1+xl', 5)!;
    expect([s.from, s.to, s.list.map((x) => x.name)]).toEqual([3, 5, ['XLOOKUP']]);
    expect(suggestions(b, '=ra', 3)!.list.map((x) => [x.name, x.kind])).toContainEqual(['rate', 'name']);
    expect(suggestions(b, '=ra', 3)!.list.map((x) => x.name)).toContain('RANK');
    expect([suggestions(b, '=SUM(', 5), suggestions(b, 'su', 2), suggestions(b, '=zzz', 4)]).toEqual([null, null, null]);
  });
  it('says what is wrong in words, and nothing about text or a good formula', () => {
    expect(troubleIn('=B1*')).toMatchObject({ say: 'The formula stops after the *. Something has to come after it.', from: 3, to: 4 });
    expect([troubleIn('=B1*2'), troubleIn('Revenue ('), troubleIn('=')]).toEqual([null, null, null]);
  });
  it('shows what the cell would show, without touching the book', () => {
    const before = b.toData(), show = (cell: string, text: string) => { const p = preview(b, at(cell), text); return p.trouble ? p.trouble.say : p.text; };
    expect(show('E1', '=SUM(B1:D1)')).toBe('331');
    expect(show('E1', '12.5%')).toBe('12.50%');
    expect(show('E1', '=B1/0')).toBe('#DIV/0!');
    expect(show('E1', '=SUM(B1')).toBe('There is a bracket missing at the end.');
    // C1 is read by D1, so a formula in C1 that reads D1 goes round in a circle.
    expect(show('C1', '=D1+1')).toBe('#CIRC!');
    expect(show('C1', '=C1')).toBe('#CIRC!');
    expect(show('C1', '=B1+1')).toBe('101');
    expect([b.toData(), b.canUndo]).toEqual([before, null]);
  });
});

describe('F4', () => {
  const press = (text: string, times: number) => { let from = text.indexOf('|'), to = from, s = text.replace('|', ''); for (let i = 0; i < times; i++) { const r = turnDollars(s, from, to)!; ({ text: s, from, to } = r); } return s; };
  it('goes through the four ways to hold a cell', () => { expect([1, 2, 3, 4].map((n) => press('=B4|*2', n))).toEqual(['=$B$4*2', '=B$4*2', '=$B4*2', '=B4*2']); });
  it('turns one end of a range with the caret in it, and both when both are selected', () => {
    expect(press('=SUM(B|2:B9)', 1)).toBe('=SUM($B$2:B9)');
    expect(turnDollars('=SUM(B2:B9)', 5, 10)).toEqual({ text: '=SUM($B$2:$B$9)', from: 5, to: 14 });
    expect(turnDollars("='Debt schedule'!C4", 19, 19)?.text).toBe("='Debt schedule'!$C$4");
    expect(turnDollars('=SUM(C:C)', 5, 8)?.text).toBe('=SUM($C:$C)');
  });
  it('does nothing where there is no reference', () => { expect([turnDollars('=1+2', 2, 2), turnDollars('B4', 1, 1), turnDollars('=SUM(B4)+1', 10, 10)]).toEqual([null, null, null]); });
});

describe('a selection', () => {
  it('is added up, averaged and counted the way the status bar does it', () => {
    expect(summaryOf(b, range('A1:D2', M))).toEqual({ count: 7, numbers: 5, sum: 451, average: 90.2, min: 60, max: 121.00000000000001 });
    expect(summaryOf(b, [range('B1:B2', M), range('B1:C1', M)])).toMatchObject({ count: 3, sum: 270 });
    expect(summaryOf(b, range('A1:A9', M))).toEqual({ count: 2, numbers: 0, sum: null, average: null, min: null, max: null });
    expect(isErr(summaryOf(b, range('B:B', M)).sum)).toBe(true);
    expect(summaryOf(b, range('B:B', M)).count).toBe(5);
  });
  it('goes where Ctrl and an arrow go', () => {
    const go = (from: string, way: 'up' | 'down' | 'left' | 'right') => a1(jump(b, at(from), way));
    expect([go('A1', 'right'), go('B1', 'down'), go('B2', 'down'), go('B7', 'down'), go('B9', 'up'), go('D9', 'up'), go('F1', 'left'), go('A1', 'left'), go('E9', 'left')]).toEqual(['D1', 'B2', 'B5', 'B1048576', 'B7', 'D1', 'D1', 'A1', 'A9']);
  });
  it('grows to the block around a cell', () => { expect([a1(regionOf(b, at('B2'))), a1(regionOf(b, at('B6'))), a1(regionOf(b, at('F9')))]).toEqual(['A1:D2', 'B5:B7', 'F9']); });
  it('finds the numbers to add up, above first and then to the left', () => {
    const c = bookOf({ A1: 'Revenue', B1: 2026, B3: 1, B4: 2, B5: 3, C9: 4, D9: 5, B9: 'Total' });
    expect(['B6', 'E9', 'B7', 'F9', 'Z30', 'C5'].map((x) => { const r = sumFor(c, at(x)); return r && a1(r); })).toEqual(['B3:B5', 'C9:D9', 'B3:B6', 'C9:E9', null, 'B5']);
  });
});

it('draws a block of cells, each cut to the width of its column', () => {
  const c = new Book({ v: 1, sheets: [{ name: M, cells: { A1: ['Revenue'], B1: [1234567, 0], C1: [1234567, 0], B2: [0.123456789], C3: [null, 1] }, looks: [{ num: '#,##0' }, { bold: true }], widths: { B: 6, C: 12 } }] });
  expect(c.view(range('A1:Z50', M)).map((d) => [d.row, d.col, d.text, d.look])).toEqual([[0, 0, 'Revenue', {}], [0, 1, '######', { num: '#,##0' }], [1, 1, '0.1235', {}], [0, 2, '1,234,567', { num: '#,##0' }], [2, 2, '', { bold: true }]]);
  expect(c.view(range('B:B', M)).length).toBe(2);
});
