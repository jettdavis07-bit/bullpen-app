import { describe, expect, it } from 'vitest';
import { a1, cellsOf, colIndex, colName, LAST_COL, LAST_ROW, quoteSheet, range, ref, within } from '~/sheet/engine/refs';

describe('columns', () => {
  it('counts the way Excel does', () => {
    for (const [name, n] of [['A', 0], ['Z', 25], ['AA', 26], ['AZ', 51], ['BA', 52], ['ZZ', 701], ['AAA', 702], ['XFD', LAST_COL]] as const) {
      expect(colName(n)).toBe(name);
      expect(colIndex(name)).toBe(n);
      expect(colIndex(name.toLowerCase())).toBe(n);
    }
  });
  it('comes back to the same column for all 16,384 of them', () => {
    for (let c = 0; c <= LAST_COL; c++) expect(colIndex(colName(c))).toBe(c);
  });
  it('knows what is not a column', () => {
    for (const bad of ['', 'XFE', 'ZZZ', 'A1', '1', 'É']) expect(colIndex(bad)).toBe(-1);
  });
});

describe('ref and range', () => {
  it('reads cells', () => {
    expect(ref('Inputs!B4')).toEqual({ sheet: 'Inputs', row: 3, col: 1 });
    expect(ref('b4', 'Inputs')).toEqual({ sheet: 'Inputs', row: 3, col: 1 });
    expect(ref('$B$4', 'Inputs')).toEqual({ sheet: 'Inputs', row: 3, col: 1 });
    expect(ref("'Debt schedule'!C4")).toEqual({ sheet: 'Debt schedule', row: 3, col: 2 });
    expect(ref("'Bob''s case'!XFD1048576")).toEqual({ sheet: "Bob's case", row: LAST_ROW, col: LAST_COL });
    // The sheet written in the text wins over the one handed in.
    expect(ref('Debt!A1', 'Inputs').sheet).toBe('Debt');
  });
  it('reads ranges, whichever corner comes first', () => {
    expect(range('B4:F9', 'S')).toEqual({ sheet: 'S', top: 3, left: 1, bottom: 8, right: 5 });
    expect(range('F4:B9', 'S')).toEqual({ sheet: 'S', top: 3, left: 1, bottom: 8, right: 5 });
    expect(range('B4', 'S')).toEqual({ sheet: 'S', top: 3, left: 1, bottom: 3, right: 1 });
    expect(range('C:C', 'S')).toEqual({ sheet: 'S', top: 0, left: 2, bottom: LAST_ROW, right: 2 });
    expect(range('$3:4', 'S')).toEqual({ sheet: 'S', top: 2, left: 0, bottom: 3, right: LAST_COL });
  });
  it('says what is wrong with anything else', () => {
    expect(() => ref('B0', 'S')).toThrow('is not a cell');
    expect(() => ref('B4')).toThrow('Say which sheet');
    expect(() => ref('XFE1', 'S')).toThrow('is not a cell');
    expect(() => ref('B1048577', 'S')).toThrow('is not a cell');
    for (const bad of ['B4:F', 'C', '3', 'A1:B2:C3', 'hello']) expect(() => range(bad, 'S')).toThrow('is not a range');
  });
  it('writes them back', () => {
    for (const text of ['B4', 'B4:F9', 'C:C', 'C:E', '3:3', '3:8']) expect(a1(range(text, 'S'))).toBe(text);
    expect(a1(ref('Inputs!B4'), { sheet: true })).toBe('Inputs!B4');
    expect(a1(range("'Debt schedule'!B4:C5"), { sheet: true })).toBe("'Debt schedule'!B4:C5");
  });
  it('puts quotes around a sheet name when a formula needs them', () => {
    for (const plain of ['Inputs', 'IS', 'Debt_1', 'Q1.model', 'Résumé']) expect(quoteSheet(plain)).toBe(plain);
    // LBO1 is also a cell, R1C1 is one in Excel's other style, and 2027 would read as a number.
    for (const odd of ['Debt schedule', 'LBO1', 'R1C1', 'RC', '2027', 'P&L', 'TRUE']) expect(quoteSheet(odd)).toBe(`'${odd}'`);
    expect(quoteSheet("Bob's case")).toBe("'Bob''s case'");
  });
});

it('knows which cells a range holds', () => {
  const r = range('B2:C4', 'S');
  expect(cellsOf(r).map((c) => a1(c))).toEqual(['B2', 'C2', 'B3', 'C3', 'B4', 'C4']);
  expect(within(r, ref('C4', 's'))).toBe(true);
  expect(within(r, ref('D4', 'S'))).toBe(false);
  expect(within(r, ref('C4', 'Other'))).toBe(false);
});
