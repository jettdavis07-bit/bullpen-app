import { describe, expect, it } from 'vitest';
import { a1, Book, isErr, range, ref, type BookData, type Ref, type SheetData, type Value } from '~/sheet/engine';

const M = 'Model';
const bookOf = (cells: Record<string, string | number | boolean>, more: Partial<BookData> = {}, sheet: Partial<SheetData> = {}): Book =>
  new Book({ v: 1, sheets: [{ name: M, cells: Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, [v]])), ...sheet }], ...more });
const at = (s: string) => ref(s, M), block = (s: string) => range(s, M);
const plain = (v: Value) => (isErr(v) ? v.err : v);
const value = (b: Book, s: string) => plain(b.value(ref(s, M)));
const typed = (b: Book, s: string) => b.typed(ref(s, M));
const row = (b: Book, s: string) => { const r = range(s, M), out: string[] = []; for (let i = r.top; i <= r.bottom; i++) for (let j = r.left; j <= r.right; j++) out.push(b.text({ sheet: M, row: i, col: j })); return out; };

describe('typing', () => {
  const put = (text: string, num?: string) => { const b = bookOf({}); b.edit('Type', (e) => { if (num) e.style(block('B2'), { num }); e.type(at('B2'), text); }); return [plain(b.value(at('B2'))), b.text(at('B2')), b.typed(at('B2'))]; };
  it('reads what a person types the way Excel does', () => {
    expect(put('12%')).toEqual([0.12, '12%', '12%']);
    expect(put('12.5%')).toEqual([0.125, '12.50%', '12.5%']);
    expect(put('1/31/2027')).toEqual([46418, '1/31/2027', '1/31/2027']);
    expect(put('(5)')).toEqual([-5, '-5', '-5']);
    expect(put('$1,250')).toEqual([1250, '$1,250 ', '1250']);
    expect(put("'007")).toEqual(['007', '007', "'007"]);
    expect(put('=sum( b3:b5 )*2')).toEqual([0, '0', '=SUM( B3:B5 )*2']);
    expect(put('+B3*2')).toEqual([0, '0', '=+B3*2']);
    expect(put('true')).toEqual([true, 'TRUE', 'TRUE']);
    expect(put('  12  ')).toEqual([12, '12', '12']);
    expect(put('')).toEqual([null, '', '']);
  });
  it('takes 5 as 5% in a cell that shows percentages, and keeps a format that is already there', () => {
    expect(put('5', '0.0%')).toEqual([0.05, '5.0%', '5%']);
    expect(put('0.5', '0.0%')).toEqual([0.5, '50.0%', '50%'].map((x, i) => (i === 0 ? 0.5 : x)));
    expect(put('1200', '#,##0.0_);(#,##0.0)')).toEqual([1200, '1,200.0 ', '1200']);
    expect(put('007', '@')).toEqual(['007', '007', '007']);
  });
  it('leaves the cell alone when a formula cannot be read, and says what is wrong', () => {
    const b = bookOf({ B2: 7 });
    let trouble: unknown;
    const change = b.edit('Type', (e) => { trouble = e.type(at('B2'), '=SUM(B3:B5'); });
    expect(trouble).toMatchObject({ say: 'There is a bracket missing at the end.', fix: '=SUM(B3:B5)' });
    expect([value(b, 'B2'), change.cells, b.canUndo]).toEqual([7, [], null]);
  });
  it('keeps a broken formula in saved data as it was, shows #NAME?, and says what is wrong', () => {
    const b = bookOf({ B2: '=SUM(B3:B5', C2: '=B2+1' });
    expect([value(b, 'B2'), value(b, 'C2'), typed(b, 'B2'), b.formula(at('B2'))?.trouble?.say]).toEqual(['#NAME?', '#NAME?', '=SUM(B3:B5', 'There is a bracket missing at the end.']);
    expect(b.toData().sheets[0].cells.B2).toEqual(['=SUM(B3:B5']);
  });
  it('sets exactly what it is given', () => {
    const b = bookOf({});
    b.edit('Set', (e) => { e.set(at('A1'), '12%'); e.set(at('A2'), "'=B1"); e.set(at('A3'), "''quoted"); e.set(at('A4'), '=b1*1.50'); e.set(at('A5'), false); e.set(at('A6'), Infinity); e.set(at('A7'), -0); });
    expect(['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7'].map((c) => value(b, c))).toEqual(['12%', '=B1', "'quoted", 0, false, '#NUM!', 0]);
    expect(['A1', 'A2', 'A3', 'A4'].map((c) => typed(b, c))).toEqual(["'12%", "'=B1", "''quoted", '=B1*1.5']);
    expect(new Book(b.toData()).toData()).toEqual(b.toData());
    expect(JSON.parse(JSON.stringify(b.toData()))).toEqual(b.toData());
  });
});

describe('undo and redo', () => {
  it('takes one whole edit back at a time, and says which', () => {
    const b = bookOf({ A1: 1, B1: '=A1*2' }), seen: string[] = [];
    const stop = b.on((c) => seen.push(`${c.label}: ${c.cells.map((r) => a1(r)).sort()}`));
    b.edit('Type 5', (e) => e.set(at('A1'), 5));
    b.edit('Bold', (e) => { e.style(block('A1:B1'), { bold: true }); e.set(at('C1'), 'x'); });
    expect([b.canUndo, b.canRedo]).toEqual(['Bold', null]);
    b.undo();
    expect([b.look(at('A1')), value(b, 'C1'), value(b, 'B1'), b.canUndo, b.canRedo]).toEqual([{}, null, 10, 'Type 5', 'Bold']);
    b.undo();
    expect([value(b, 'A1'), value(b, 'B1'), b.undo()]).toEqual([1, 2, null]);
    b.redo();
    expect(value(b, 'B1')).toBe(10);
    stop();
    b.redo();
    expect(seen).toEqual(['Type 5: A1,B1', 'Bold: A1,B1,C1', 'Bold: A1,B1,C1', 'Type 5: A1,B1', 'Type 5: A1,B1']);
  });
  it('names every cell that shows something else, also where rows moved and where a sensitivity table came or went', () => {
    const cells = (c: { cells: Ref[] } | null) => c!.cells.map((r) => a1(r)).sort().join(' ');
    // Both formulas read =A9*2 before and after, and the one that moves up to B2 shows another number there.
    const b = bookOf({ A9: 4, B2: '=A9*2', B3: '=A10*2', A10: 7 });
    expect([value(b, 'B2'), value(b, 'B3')]).toEqual([8, 14]);
    const gone = b.edit('Take row 2 out', (e) => e.deleteRows(M, 1, 1));
    expect([typed(b, 'B2'), value(b, 'B2'), cells(gone).includes('B2')]).toEqual(['=A9*2', 14, true]);
    expect([cells(b.undo()).includes('B2'), value(b, 'B2')]).toEqual([true, 8]);
    const t = bookOf({ A1: 2, C2: 1, D2: 3, B3: '=A1*10' });
    const made = t.edit('Table', (e) => e.table(block('B2:D3'), at('A1'), null));
    expect([cells(made), value(t, 'C3'), value(t, 'D3')]).toEqual(['C3 D3', 10, 30]);
    expect([cells(t.undo()), value(t, 'C3'), cells(t.redo())]).toEqual(['C3 D3', null, 'C3 D3']);
    expect([cells(t.edit('Clear', (e) => e.clear(block('C3:D3')))), t.layout(M).tables]).toEqual(['C3 D3', undefined]);
  });
  it('forgets what was undone once something else happens, and an edit that changes nothing is no step', () => {
    const b = bookOf({ A1: 1 });
    b.edit('Two', (e) => e.set(at('A1'), 2));
    b.undo();
    b.edit('Same', (e) => e.set(at('A1'), 1));
    expect(b.canRedo).toBe('Two');
    b.edit('Three', (e) => e.set(at('A1'), 3));
    expect([b.canRedo, b.canUndo]).toEqual([null, 'Three']);
  });
  it('takes everything back when the code inside an edit fails', () => {
    const b = bookOf({ A1: 1, B1: '=A1' }), before = b.toData();
    expect(() => b.edit('Fails', (e) => { e.set(at('A1'), 9); e.insertRows(M, 0, 1); e.set(ref('A1', 'Nowhere'), 1); })).toThrow('There is no sheet called Nowhere.');
    expect([b.toData(), value(b, 'B1'), b.canUndo]).toEqual([before, 1, null]);
  });
  it('works values out in the middle of an edit when somebody asks', () => {
    const b = bookOf({ A1: 1, B1: '=A1*2' });
    b.edit('Look', (e) => { e.set(at('A1'), 4); expect(value(b, 'B1')).toBe(8); e.insertRows(M, 0, 1); expect(value(b, 'B2')).toBe(8); e.set(at('A2'), 5); });
    expect(value(b, 'B2')).toBe(10);
    b.undo();
    expect([value(b, 'B1'), typed(b, 'B1')]).toEqual([2, '=A1*2']);
  });
});

describe('filling', () => {
  const drag = (cells: Record<string, string | number>, from: string, to: string, how?: 'auto' | 'copy' | 'series') => { const b = bookOf({}); b.edit('Type', (e) => { for (const [k, v] of Object.entries(cells)) if (typeof v === 'string') e.type(at(k), v); else e.set(at(k), v); }); b.edit('Fill', (e) => e.fill(block(from), block(to), how)); return b; };
  it('carries on numbers, years, months, days, quarters and text with a number', () => {
    expect(row(drag({ B1: 2026, C1: 2027 }, 'B1:C1', 'B1:F1'), 'B1:F1')).toEqual(['2026', '2027', '2028', '2029', '2030']);
    expect(row(drag({ B1: 5, C1: 10 }, 'B1:C1', 'B1:F1'), 'B1:F1')).toEqual(['5', '10', '15', '20', '25']);
    expect(row(drag({ B1: 'Jan' }, 'B1', 'B1:O1'), 'B1:O1')).toEqual(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb']);
    expect(row(drag({ B1: 'Friday' }, 'B1', 'B1:B4'), 'B1:B4')).toEqual(['Friday', 'Saturday', 'Sunday', 'Monday']);
    expect(row(drag({ B1: 'Q3' }, 'B1', 'B1:F1'), 'B1:F1')).toEqual(['Q3', 'Q4', 'Q1', 'Q2', 'Q3']);
    expect(row(drag({ B1: '2026E' }, 'B1', 'B1:D1'), 'B1:D1')).toEqual(['2026E', '2027E', '2028E']);
    expect(row(drag({ B1: 'Year 1' }, 'B1', 'B1:D1'), 'B1:D1')).toEqual(['Year 1', 'Year 2', 'Year 3']);
    expect(row(drag({ B1: 'Mar', C1: 'Jun' }, 'B1:C1', 'B1:F1'), 'B1:F1')).toEqual(['Mar', 'Jun', 'Sep', 'Dec', 'Mar']);
    expect(row(drag({ B1: 'Q1', C1: 'Q3' }, 'B1:C1', 'B1:E1'), 'B1:E1')).toEqual(['Q1', 'Q3', 'Q1', 'Q3']);
    expect(row(drag({ B1: 0.1, C1: 0.2 }, 'B1:C1', 'B1:E1'), 'B1:E1')).toEqual(['0.1', '0.2', '0.3', '0.4']);
  });
  it('carries on dates by the day, by the month and by the month end', () => {
    expect(row(drag({ B1: '1/30/2027' }, 'B1', 'B1:D1'), 'B1:D1')).toEqual(['1/30/2027', '1/31/2027', '2/1/2027']);
    expect(row(drag({ B1: '12/31/2026', C1: '3/31/2027' }, 'B1:C1', 'B1:F1'), 'B1:F1')).toEqual(['12/31/2026', '3/31/2027', '6/30/2027', '9/30/2027', '12/31/2027']);
    expect(row(drag({ B1: '1/15/2027', C1: '2/15/2027' }, 'B1:C1', 'B1:D1'), 'B1:D1')).toEqual(['1/15/2027', '2/15/2027', '3/15/2027']);
    // February comes first here, and the months after it still end on their own last day.
    expect(row(drag({ B1: '2/28/2027', C1: '3/31/2027' }, 'B1:C1', 'B1:F1'), 'B1:F1')).toEqual(['2/28/2027', '3/31/2027', '4/30/2027', '5/31/2027', '6/30/2027']);
    expect(row(drag({ B1: '1/1/2027', C1: '1/8/2027' }, 'B1:C1', 'B1:D1'), 'B1:D1')).toEqual(['1/1/2027', '1/8/2027', '1/15/2027']);
  });
  it('copies one plain number, other text and formulas', () => {
    expect(row(drag({ B1: 2026 }, 'B1', 'B1:D1'), 'B1:D1')).toEqual(['2026', '2026', '2026']);
    expect(row(drag({ B1: 2026 }, 'B1', 'B1:D1', 'series'), 'B1:D1')).toEqual(['2026', '2027', '2028']);
    expect(row(drag({ B1: 'Jan', C1: 'Feb' }, 'B1', 'B1:D1', 'copy'), 'B1:D1')).toEqual(['Jan', 'Jan', 'Jan']);
    expect(row(drag({ B1: 'FY2026E' }, 'B1', 'B1:C1'), 'B1:C1')).toEqual(['FY2026E', 'FY2026E']);
    const b = drag({ B1: 100, C1: '=B1*(1+$A$1)' }, 'C1', 'C1:F1');
    expect(['D1', 'E1', 'F1'].map((c) => typed(b, c))).toEqual(['=C1*(1+$A$1)', '=D1*(1+$A$1)', '=E1*(1+$A$1)']);
  });
  it('repeats a pattern, fills upward and to the left, and fills a block both ways', () => {
    expect(row(drag({ B1: 1, B2: 2, B3: 'x' }, 'B1:B3', 'B1:B9'), 'B1:B9')).toEqual(['1', '2', 'x', '3', '4', 'x', '5', '6', 'x']);
    expect(row(drag({ F1: 2030, G1: 2031 }, 'F1:G1', 'C1:G1'), 'C1:G1')).toEqual(['2027', '2028', '2029', '2030', '2031']);
    const b = drag({ A1: 1, B1: '=A1+1' }, 'B1', 'B1:D3', 'copy');
    expect(['D1', 'B3', 'D3'].map((c) => typed(b, c))).toEqual(['=C1+1', '=A3+1', '=C3+1']);
  });
  it('brings the look along', () => {
    const b = bookOf({ B1: 1 }, {}, { looks: [{ bold: true, num: '0.0x' }], cells: { B1: [1, 0] } });
    b.edit('Fill', (e) => e.fill(block('B1'), block('B1:B3')));
    expect([b.look(at('B3')), b.text(at('B3'))]).toEqual([{ num: '0.0x', bold: true }, '1.0x']);
  });
});

describe('pasting', () => {
  const start = () => bookOf({ A1: 10, B1: '=A1*2', A2: 20, B2: '=A2*2', D1: '=SUM($A$1:A1)' }, {}, { cells: { A1: [10, 0], B1: ['=A1*2'], A2: [20], B2: ['=A2*2'], D1: ['=SUM($A$1:A1)'] }, looks: [{ ink: 'blue' }] });
  const paste = (how?: 'all' | 'formulas' | 'values' | 'formats' | 'transpose', from = 'A1:B2', to = 'F5') => { const b = start(); let where = ''; b.edit('Paste', (e) => { where = a1(e.paste(b.clip(block(from)), to.includes(':') ? block(to) : at(to), how)); }); return { b, where }; };
  it('moves relative references and brings looks along', () => {
    const { b, where } = paste();
    expect([where, typed(b, 'F5'), typed(b, 'G5'), value(b, 'G6'), b.look(at('F5'))]).toEqual(['F5:G6', '10', '=F5*2', 40, { ink: 'blue' }]);
  });
  it('pastes values, formulas or formats alone', () => {
    const v = paste('values').b, f = paste('formulas').b, l = paste('formats').b;
    expect([typed(v, 'G5'), v.look(at('F5'))]).toEqual(['20', {}]);
    expect([typed(f, 'G5'), f.look(at('F5'))]).toEqual(['=F5*2', {}]);
    expect([typed(l, 'F5'), l.look(at('F5'))]).toEqual(['', { ink: 'blue' }]);
  });
  it('swaps rows and columns', () => {
    const { b, where } = paste('transpose', 'A1:B2', 'F5');
    expect(where).toBe('F5:G6');
    expect(['F5', 'G5', 'F6', 'G6'].map((c) => typed(b, c))).toEqual(['10', '20', '=F5*2', '=G5*2']);
  });
  it('fills a selection that holds the copied block a whole number of times', () => {
    expect(row(paste('values', 'A1:A2', 'F1:F6').b, 'F1:F6')).toEqual(['10', '20', '10', '20', '10', '20']);
    expect(row(paste('values', 'A1:A2', 'F1:F5').b, 'F1:F5')).toEqual(['10', '20', '', '', '']);
  });
  it('gives #REF! where a reference runs off the sheet', () => { expect(typed(paste('all', 'B1', 'A5').b, 'A5')).toBe('=#REF!*2'); });
  it('empties cells where the copied block is empty', () => { const { b } = paste('all', 'A3:B3', 'A1'); expect([typed(b, 'A1'), typed(b, 'B1'), typed(b, 'A2')]).toEqual(['', '', '20']); });
  it('pastes an error as an error', () => { const b = bookOf({ A1: '=1/0' }); b.edit('Paste', (e) => e.paste(b.clip(block('A1')), at('B1'), 'values')); expect([typed(b, 'B1'), value(b, 'B1')]).toEqual(['=#DIV/0!', '#DIV/0!']); });
});

describe('cut and paste', () => {
  it('takes formulas elsewhere along, and keeps what the moved formula points at', () => {
    const b = bookOf({ A1: 5, A2: '=A1*2', C1: '=A2+A1', C2: '=SUM(A1:A2)' });
    b.edit('Move', (e) => e.move(block('A2'), at('F9')));
    expect(['F9', 'C1', 'C2', 'A2'].map((c) => typed(b, c))).toEqual(['=A1*2', '=F9+A1', '=SUM(A1:A2)', '']);
    expect([value(b, 'C1'), value(b, 'C2')]).toEqual([15, 5]);
    b.undo();
    expect([typed(b, 'C1'), value(b, 'C2')]).toEqual(['=A2+A1', 15]);
  });
  it('turns references to what was pasted over into #REF!', () => {
    const b = bookOf({ A1: 5, B1: 7, C1: '=B1*2', D1: '=A1' });
    b.edit('Move', (e) => e.move(block('A1'), at('B1')));
    expect([typed(b, 'C1'), typed(b, 'D1'), value(b, 'D1')]).toEqual(['=#REF!*2', '=B1', 5]);
  });
  it('moves a block over part of itself', () => {
    const b = bookOf({ A1: 1, A2: '=A1+1', A3: '=A2+1', C1: '=A3' });
    b.edit('Move', (e) => e.move(block('A1:A3'), at('A2')));
    expect(['A1', 'A2', 'A3', 'A4', 'C1'].map((c) => typed(b, c))).toEqual(['', '1', '=A2+1', '=A3+1', '=A4']);
    expect(value(b, 'C1')).toBe(3);
  });
  it('writes the sheet into references when a cell moves to another one', () => {
    const b = new Book({ v: 1, names: { rate: 'Model!$A$1' }, sheets: [{ name: M, cells: { A1: [0.1], A2: ['=A1*2'], A3: ['=A2'] } }, { name: 'Other', cells: { B1: ['=Model!A2'], B2: ['=rate'] } }] });
    b.edit('Move', (e) => e.move(block('A2'), ref('C5', 'Other')));
    expect([b.typed(ref('Other!C5')), typed(b, 'A3'), b.typed(ref('Other!B1'))]).toEqual(['=Model!A1*2', '=Other!C5', '=Other!C5']);
    b.edit('Move', (e) => e.move(block('A1'), ref('A9', 'Other')));
    expect([b.names().rate, b.typed(ref('Other!C5')), plain(b.value(ref('Other!B2')))]).toEqual(['Other!$A$9', '=Other!A9*2', 0.1]);
  });
});

describe('rows and columns', () => {
  const sums = () => bookOf({ B2: 1, B3: 2, B4: 3, B5: '=SUM(B2:B4)', C5: '=B5/$B$2' });
  it('widens a sum when a row goes in inside it, and leaves it at its lower edge, as Excel does', () => {
    const b = sums();
    b.edit('Row', (e) => { e.insertRows(M, 2, 1); e.set(at('B3'), 10); });
    expect([typed(b, 'B6'), value(b, 'B6'), typed(b, 'C6')]).toEqual(['=SUM(B2:B5)', 16, '=B6/$B$2']);
    b.edit('Row', (e) => { e.insertRows(M, 5, 1); e.set(at('B6'), 100); });
    expect([typed(b, 'B7'), value(b, 'B7')]).toEqual(['=SUM(B2:B5)', 16]);
    b.edit('Row', (e) => e.insertRows(M, 1, 1));
    expect(typed(b, 'B8')).toBe('=SUM(B3:B6)');
    b.undo(); b.undo(); b.undo();
    expect([typed(b, 'B5'), value(b, 'B5')]).toEqual(['=SUM(B2:B4)', 6]);
  });
  it('takes rows out, and what pointed at them says #REF!', () => {
    const b = sums();
    b.edit('Out', (e) => e.deleteRows(M, 1, 1));
    expect([typed(b, 'B4'), value(b, 'B4'), typed(b, 'C4'), value(b, 'C4')]).toEqual(['=SUM(B2:B3)', 5, '=B4/#REF!', '#REF!']);
  });
  it('gives new rows the look of the row above', () => {
    const b = bookOf({}, {}, { cells: { A1: ['x', 0], A2: [1] }, looks: [{ bold: true }] });
    b.edit('Row', (e) => e.insertRows(M, 1, 2));
    expect([b.look(at('A2')), b.look(at('A3')), b.look(at('A4')), value(b, 'A4')]).toEqual([{ bold: true }, { bold: true }, {}, 1]);
  });
  it('moves widths, notes, groups, frozen panes, names and tables along', () => {
    const b = new Book({
      v: 1, names: { rate: 'Model!$C$2' },
      sheets: [{ name: M, cells: { C2: [0.1], B4: ['=C2*2'], B5: [1], C4: [2] }, widths: { B: 20, C: 12 }, freeze: 'C3', notes: { C2: 'a guess' }, groups: { rows: [[4, 6, true]], cols: [[1, 2]] }, tables: [{ at: 'B4:C5', colInput: 'C2' }] }],
    });
    b.edit('Both', (e) => { e.insertRows(M, 1, 2); e.insertCols(M, 1, 1); });
    expect(b.layout(M)).toEqual({ name: M, widths: { C: 20, D: 12 }, freeze: 'D5', notes: { D4: 'a guess' }, groups: { rows: [[6, 8, true]], cols: [[2, 3]] }, tables: [{ at: 'C6:D7', colInput: 'D4' }] });
    expect(b.names().rate).toBe('Model!$D$4');
    b.edit('Out', (e) => { e.deleteRows(M, 1, 2); e.deleteCols(M, 1, 1); });
    b.undo();
    expect(b.layout(M).freeze).toBe('D5');
    b.undo();
    expect(b.layout(M).widths).toEqual({ B: 20, C: 12 });
  });
  it('keeps frozen panes on the sheet, and does not trip over saved ones that make no sense', () => {
    const b = bookOf({ A1: 1 }, {}, { freeze: 'XFD1048576' }), c = bookOf({ A1: 1 }, {}, { freeze: 'here' });
    for (const x of [b, c]) x.edit('Both', (e) => { e.insertCols(M, 0, 2); e.insertRows(M, 0, 2); e.deleteCols(M, 0, 1); });
    expect([b.layout(M).freeze, value(b, 'B3'), value(c, 'B3')]).toEqual(['XFC1048576', 1, 1]);
  });
  it('will not cut through a sensitivity table', () => {
    const b = bookOf({ A1: 0.1, B4: '=A1*2', B5: 1, C4: 2 }, {}, { tables: [{ at: 'B4:D6', colInput: 'A1' }] }), before = b.toData();
    for (const work of [(e: Parameters<Parameters<Book['edit']>[1]>[0]) => e.insertRows(M, 4, 1), (e: Parameters<Parameters<Book['edit']>[1]>[0]) => e.deleteCols(M, 2, 1), (e: Parameters<Parameters<Book['edit']>[1]>[0]) => e.set(at('C5'), 1), (e: Parameters<Parameters<Book['edit']>[1]>[0]) => e.clear(block('C5'))]) expect(b.edit('No', work).refused).toMatch(/sensitivity table in B4:D6/);
    expect(b.toData()).toEqual(before);
    expect(b.edit('Clear', (e) => e.clear(block('B4:D6'))).refused).toBeUndefined();
    expect(b.layout(M).tables).toBeUndefined();
  });
});

describe('sheets and names', () => {
  const two = () => new Book({ v: 1, names: { tax_rate: 'Inputs!$C$4' }, sheets: [{ name: 'Inputs', cells: { C4: [0.25], C5: [100] } }, { name: M, cells: { A1: ['=Inputs!C5*(1-tax_rate)'], A2: ['=SUM(Inputs!C4:C5)'] } }] });
  it('follows a new sheet name, quotes and all', () => {
    const b = two();
    b.edit('Rename', (e) => e.renameSheet('Inputs', "Bob's case"));
    expect([typed(b, 'A1'), typed(b, 'A2'), b.names().tax_rate, value(b, 'A1'), b.sheets()]).toEqual(["='Bob''s case'!C5*(1-tax_rate)", "=SUM('Bob''s case'!C4:C5)", "'Bob''s case'!$C$4", 75, ["Bob's case", M]]);
    b.undo();
    expect([typed(b, 'A1'), b.sheets()]).toEqual(['=Inputs!C5*(1-tax_rate)', ['Inputs', M]]);
  });
  it('leaves #REF! behind when a sheet goes, and undo brings it back', () => {
    const b = two();
    b.edit('Remove', (e) => e.removeSheet('Inputs'));
    expect([typed(b, 'A2'), value(b, 'A1'), b.sheets(), b.names().tax_rate]).toEqual(['=SUM(#REF!)', '#REF!', [M], '#REF!']);
    b.undo();
    expect([typed(b, 'A2'), value(b, 'A1'), b.value(ref('Inputs!C5'))]).toEqual(['=SUM(Inputs!C4:C5)', 75, 100]);
  });
  it('adds, orders and copies sheets', () => {
    const b = two();
    b.edit('Add', (e) => { expect(e.addSheet()).toBe('Sheet3'); e.moveSheet('Sheet3', 0); expect(e.copySheet(M)).toBe('Model (2)'); });
    expect(b.sheets()).toEqual(['Sheet3', 'Inputs', M, 'Model (2)']);
    expect(b.value(ref('A1', 'Model (2)'))).toBe(75);
    b.undo();
    expect(b.sheets()).toEqual(['Inputs', M]);
  });
  it('names a cell, and says why a name cannot be used', () => {
    const b = two();
    b.edit('Name', (e) => { e.name('sales', 'inputs!$c$5'); e.set(at('A3'), '=SALES*2'); });
    expect([b.names().sales, typed(b, 'A3'), value(b, 'A3')]).toEqual(['Inputs!$C$5', '=sales*2', 200]);
    b.edit('Name', (e) => e.name('sales', null));
    expect(value(b, 'A3')).toBe('#NAME?');
    for (const bad of ['B4', 'tax rate', '1st', 'R1C1', 'true']) expect(b.edit('Name', (e) => e.name(bad, 'Inputs!C5')).refused).toBeTruthy();
    for (const bad of ['', 'a/b', 'inputs', 'x'.repeat(32), "'x"]) expect(b.edit('Rename', (e) => e.renameSheet(M, bad)).refused).toBeTruthy();
    expect(b.edit('Remove', (e) => { e.removeSheet('Inputs'); e.removeSheet(M); }).refused).toBe('A book needs at least one sheet.');
    expect(b.sheets()).toEqual(['Inputs', M]);
  });
});

describe('locked cells', () => {
  const b = bookOf({ A1: 1, B1: 2, A2: '=A1' }, {}, { locked: ['A1:A3'] });
  it('refuses every edit that touches them, and does none of it', () => {
    const before = b.toData();
    for (const work of [(e: Parameters<Parameters<Book['edit']>[1]>[0]) => { e.set(at('B1'), 9); e.type(at('A1'), '5'); }, (e: Parameters<Parameters<Book['edit']>[1]>[0]) => e.fill(block('B1'), block('A1:B1')), (e: Parameters<Parameters<Book['edit']>[1]>[0]) => e.move(block('A1'), at('D1')), (e: Parameters<Parameters<Book['edit']>[1]>[0]) => e.move(block('B1'), at('A2')), (e: Parameters<Parameters<Book['edit']>[1]>[0]) => e.style(block('A:A'), { bold: true }), (e: Parameters<Parameters<Book['edit']>[1]>[0]) => e.insertRows(M, 1, 1), (e: Parameters<Parameters<Book['edit']>[1]>[0]) => e.clear(block('A1:B2'))]) expect(b.edit('No', work).refused).toBeTruthy();
    expect(b.toData()).toEqual(before);
    expect([b.isLocked(at('A3')), b.isLocked(at('A4'))]).toEqual([true, false]);
    // Inserting rows below the locked range is allowed (sheet-10).
    expect(b.edit('Below', (e) => e.insertRows(M, 9, 1)).refused).toBeUndefined();
    b.undo();
    expect(b.toData()).toEqual(before);
  });
  it('lets code through that says so', () => {
    expect(b.edit('Flex', (e) => e.set(at('A1'), 50), { force: true }).refused).toBeUndefined();
    expect(value(b, 'A2')).toBe(50);
  });
});

it('gives back the same data it was given', () => {
  const data: BookData = {
    v: 1, names: { rate: 'Inputs!$B$1' }, iterate: { max: 100, change: 0.001 },
    sheets: [
      { name: 'Inputs', cells: { A1: ['Rate'], B1: [0.1, 0], B2: [null, 1], C3: ['=B1*2', 1], D4: [true], E5: ["'=text"] }, looks: [{ num: '0.0%', ink: 'blue' }, { bold: true, top: 'thin' }], widths: { A: 28 }, freeze: 'B2', notes: { B1: 'From the deck.' }, locked: ['B1:B2', 'D:D'] },
      { name: 'Out', cells: { A1: ['=rate'], A2: [0.1], B1: ['=Inputs!C3'], B2: [null] }, groups: { rows: [[3, 5], [7, 9, true]] }, tables: [{ at: 'E1:G3', rowInput: 'A2' }] },
    ],
  };
  const { B2: _, ...cells } = data.sheets[1].cells;
  expect(new Book(data).toData()).toEqual({ ...data, sheets: [data.sheets[0], { ...data.sheets[1], cells }] });
});
