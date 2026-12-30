import { describe, expect, it } from 'vitest';
import { Book, pasteText, range, ref, type BookData, type SheetData } from '~/sheet/engine';

const M = 'Model';
const at = (s: string) => ref(s, M), block = (s: string) => range(s, M);
const DOLLARS = '$#,##0', TENTHS = '#,##0.0', PCT = '0.0%', DATE = 'm/d/yyyy';

/** A book with these values, each cell shown through the format given for it. */
function bookOf(cells: Record<string, string | number | boolean>, formats: Record<string, string> = {}, more: Partial<BookData> = {}): Book {
  const sheet: SheetData = { name: M, cells: Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, [v]])) };
  const b = new Book({ v: 1, sheets: [sheet], ...more });
  b.edit('Formats', (e) => { for (const [where, num] of Object.entries(formats)) e.style(block(where), { num }); });
  b.forgetSteps();
  return b;
}
const enter = (b: Book, where: string, text: string) => { b.edit('Type', (e) => { e.type(at(where), text); }); return b.look(at(where)).num; };
/** The format a formula typed into E9 comes away with. */
const taken = (cells: Record<string, string | number | boolean>, formats: Record<string, string>, formula: string) => enter(bookOf(cells, formats), 'E9', formula);

describe('a typed formula takes over the number format of what it adds', () => {
  it('takes the format of a direct reference', () => {
    const b = bookOf({ B2: 1200 }, { B2: DOLLARS });
    expect([enter(b, 'C2', '=B2'), b.text(at('C2'))]).toEqual([DOLLARS, '$1,200']);
  });
  it('takes the shared format through sums, differences, signs, brackets and typed numbers', () => {
    const cells = { B2: 1, B3: 2, B4: 3 }, formats = { 'B2:B4': TENTHS };
    for (const f of ['=SUM(B2:B4)', '=AVERAGE(B2:B4)', '=min(B2:B4)', '=MAX(B2,B3,10)', '=MEDIAN(B2:B4)', '=-B2', '=+B2', '=(B2+B3)-B4', '=B2+100', '=SUM(B2:B3)-(-B4)'])
      expect([f, taken(cells, formats, f)]).toEqual([f, TENTHS]);
    expect(taken({ B2: 0.4, B3: 0.1 }, { 'B2:B3': PCT }, '=B2-B3')).toBe(PCT);
  });
  it('takes nothing when the formats differ, or there is none to take', () => {
    expect(taken({ B2: 1, B3: 2 }, { B2: TENTHS, B3: DOLLARS }, '=B2+B3')).toBeUndefined();
    expect(taken({ B2: 1, B3: 2 }, {}, '=B2+B3')).toBeUndefined();
    expect(taken({}, {}, '=1+2')).toBeUndefined();
  });
  it('does not count cells that are empty, hold text or true, or have no format', () => {
    expect(taken({ B2: 1, B3: 2, B4: 'n/a', B6: true }, { B2: TENTHS, 'B4:B6': DOLLARS }, '=SUM(B2:B6)')).toBe(TENTHS);
  });
  it('takes nothing from any other shape of formula', () => {
    const cells = { B2: 6, C2: 2 }, formats = { 'B2:C2': DOLLARS };
    const no = ['=B2*C2', '=B2/C2', '=B2^2', '=B2&""', '=B2>C2', '=B2%', '=B2+5%', '=IF(B2>0,B2,C2)', '=ROUND(B2,0)', '=SUM(B2,C2*1)', '=SUM((B2,C2))', '=SUM({1,2})+B2', '=SUM(B2:INDEX(B2:C2,2))', '=B2+"1"', '=B2+TRUE', '=SUM(B2,)'];
    for (const f of no) expect([f, taken(cells, formats, f)]).toEqual([f, undefined]);
  });
  it('takes a date or a time only from a single cell, because a difference of dates is a number of days', () => {
    const cells = { B1: 46000, B2: 46030 }, formats = { 'B1:B2': DATE };
    for (const f of ['=B1', '=+B1', '=(B1)', '=+(+B1)']) expect([f, taken(cells, formats, f)]).toEqual([f, DATE]);
    for (const f of ['=B2-B1', '=B1+30', '=-B1', '=SUM(B1)', '=MAX(B1:B2)', '=SUM(B1:B2)', '=B1:B2']) expect([f, taken(cells, formats, f)]).toEqual([f, undefined]);
    expect(taken({ B1: 0.5 }, { B1: 'h:mm AM/PM' }, '=B1')).toBe('h:mm AM/PM');
  });
  it('never takes the text format, and leaves a format that is already there', () => {
    expect(taken({ B1: 5 }, { B1: '@' }, '=B1')).toBeUndefined();
    const b = bookOf({ B1: 5 }, { B1: DOLLARS, C1: PCT });
    expect(enter(b, 'C1', '=B1')).toBe(PCT);
  });
  it('takes only the number format', () => {
    const b = bookOf({ B1: 5 }, { B1: DOLLARS });
    b.edit('Looks', (e) => e.style(block('B1'), { bold: true, ink: 'blue', fill: 'yellow', bottom: 'thin' }));
    enter(b, 'C1', '=B1');
    expect(b.look(at('C1'))).toEqual({ num: DOLLARS });
  });
  it('follows names and other sheets', () => {
    const inputs: SheetData = { name: 'Inputs', cells: { A1: [7, 0] }, looks: [{ num: DOLLARS }] };
    const b = new Book({ v: 1, sheets: [{ name: M, cells: {} }, inputs], names: { price: 'Inputs!$A$1', again: 'price', markup: '2' } });
    expect([enter(b, 'B1', '=Inputs!A1'), enter(b, 'B2', '=price'), enter(b, 'B3', '=SUM(again)+markup')]).toEqual([DOLLARS, DOLLARS, DOLLARS]);
    expect([enter(b, 'B4', '=nothing+Inputs!A1'), enter(b, 'B5', '=price*2')]).toEqual([undefined, undefined]);
  });
  it('reads whole columns and whole rows', () => {
    const b = bookOf({ B1: 1, B900000: 2, C3: 4 }, { B1: TENTHS, B900000: TENTHS, C3: TENTHS });
    expect([enter(b, 'D1', '=SUM(B:B)'), enter(b, 'E5', '=SUM(3:3)')]).toEqual([TENTHS, TENTHS]);
    expect(b.value(at('D1'))).toBe(3);
  });
  it('does no harm when a formula reads its own cell', () => {
    const b = bookOf({ A1: 1, A2: 2 }, { 'A1:A2': DOLLARS });
    expect(enter(b, 'A3', '=SUM(A1:A3)')).toBe(DOLLARS);
    expect(b.loops()).toHaveLength(1);
    const own = bookOf({});
    expect(enter(own, 'A1', '=A1')).toBeUndefined();
  });
  it('counts a formula that was typed a moment earlier in the same edit', () => {
    const b = bookOf({ A1: 2 }, { 'A1:C1': TENTHS });
    b.edit('Type', (e) => { e.type(at('B1'), '=A1*2'); e.type(at('D1'), '=B1'); });
    expect([b.look(at('D1')).num, b.text(at('D1'))]).toEqual([TENTHS, '4.0']);
  });
  it('sees the earlier changes of the same edit, also after rows moved', () => {
    const b = bookOf({ A2: 3 }, { A2: DOLLARS });
    b.edit('Type', (e) => { e.insertRows(M, 0, 1); e.set(at('B1'), '=A3+1'); e.style(block('B1'), { num: DOLLARS }); e.type(at('C1'), '=B1'); });
    expect(b.look(at('C1')).num).toBe(DOLLARS);
  });
  it('does not count a formula that comes to text or an error', () => {
    expect(taken({ B1: '="a"', B2: '=1/0', B3: 4 }, { 'B1:B2': DOLLARS, B3: TENTHS }, '=SUM(B1:B3)')).toBe(TENTHS);
  });
  it('is one step to undo, value and look together', () => {
    const b = bookOf({ B1: 5 }, { B1: DOLLARS });
    enter(b, 'C1', '=B1');
    b.undo();
    expect([b.typed(at('C1')), b.look(at('C1')), b.canUndo]).toEqual(['', {}, null]);
    b.redo();
    expect([b.typed(at('C1')), b.look(at('C1'))]).toEqual(['=B1', { num: DOLLARS }]);
  });
  it('happens only when typing, not when setting, loading, filling or pasting', () => {
    const b = bookOf({ B1: 5, B2: 6, D1: '=B1' }, { 'B1:B2': DOLLARS });
    b.edit('Set', (e) => e.set(at('C1'), '=B1'));
    b.edit('Fill', (e) => e.fill(block('C1'), block('C1:C2')));
    b.edit('Paste', (e) => { pasteText(e, '=B1', at('E1')); });
    expect(['C1', 'C2', 'D1', 'E1'].map((c) => b.look(at(c)).num)).toEqual([undefined, undefined, undefined, undefined]);
    expect(b.value(at('E1'))).toBe(5);
  });
  it('takes the format of the answers of a sensitivity table, also of one made a moment earlier', () => {
    // A2 = A1 * 10, worked out again for 2 and 3 in place of A1.
    const b = bookOf({ A1: 1, A2: '=A1*10', B4: '=A2', A5: 2, A6: 3 }, { 'B5:B6': TENTHS });
    b.edit('Table', (e) => { e.table(block('A4:B6'), null, at('A1')); e.type(at('D1'), '=SUM(B5:B6)'); });
    expect([b.value(at('D1')), b.look(at('D1')).num]).toEqual([50, TENTHS]);
    expect(enter(b, 'D2', '=B5')).toBe(TENTHS);
  });
  it('takes one step back where a loop that settles was worked out in the middle of the edit', () => {
    // B1 = C1 / 2 + D1 and C1 = B1 come to rest at twice D1.
    const b = bookOf({ B1: '=C1/2+D1', C1: '=B1', D1: 1 }, { 'B1:D1': TENTHS }, { iterate: { max: 100, change: 0.001 } });
    b.edit('Type', (e) => { e.set(at('D1'), 5); e.type(at('E1'), '=B1'); });
    expect(b.value(at('E1'))).toBeCloseTo(10, 2);
    expect(b.look(at('E1')).num).toBe(TENTHS);
    b.undo();
    expect([b.typed(at('D1')), b.typed(at('E1')), b.look(at('E1'))]).toEqual(['1', '', {}]);
    expect(b.value(at('B1'))).toBeCloseTo(2, 2);
    expect(b.value(at('C1'))).toBeCloseTo(2, 2);
  });
  it('takes the whole edit back when it is refused after the book was worked out in the middle of it', () => {
    const b = bookOf({ A1: 1, B1: '=A1*2', D1: 7 }, { B1: DOLLARS });
    b.edit('Lock', (e) => e.lock(M, ['D1']), { force: true });
    const change = b.edit('Type', (e) => { e.set(at('A1'), 10); e.type(at('C1'), '=B1'); e.set(at('D1'), 0); });
    expect(change.refused).toBe('D1 is fixed for the test and cannot be changed.');
    expect([b.value(at('A1')), b.value(at('B1')), b.typed(at('C1')), b.look(at('C1'))]).toEqual([1, 2, '', {}]);
  });
});
