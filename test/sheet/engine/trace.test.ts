import { describe, expect, it } from 'vitest';
import { a1, Book, dependents, labelOf, precedents, range, readsOf, ref, seek, stepsOf, type BookData, type SheetData } from '~/sheet/engine';

const M = 'Model';
type Cells = Record<string, string | number | boolean | null>;
const bookOf = (cells: Cells, more: Partial<BookData> = {}, sheet: Partial<SheetData> = {}): Book =>
  new Book({ v: 1, sheets: [{ name: M, cells: Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, [v]])), ...sheet }, { name: 'Inputs', cells: { B2: [0.25] } }], ...more });
const at = (s: string) => ref(s, M);

describe('what reads what', () => {
  const b = bookOf({ A1: 1, A2: 2, A3: '=SUM(A1:A2)', B3: '=A3*Inputs!B2', C3: '=B3+A3', D3: '=IF(C3>0,rate,A9)' }, { names: { rate: 'Inputs!$B$2' } });
  it('lists the blocks a formula mentions, names included', () => {
    expect(readsOf(b, at('A3')).map((r) => a1(r))).toEqual(['A1:A2']);
    expect(readsOf(b, at('D3')).map((r) => a1(r, { sheet: true }))).toEqual(['Model!C3', 'Inputs!B2', 'Model!A9']);
  });
  it('goes one step, or all the way, nearest first', () => {
    expect(precedents(b, at('C3')).map((r) => a1(r))).toEqual(['B3', 'A3']);
    expect(precedents(b, at('C3'), true).map((r) => a1(r, { sheet: true }))).toEqual(['Model!B3', 'Model!A3', 'Inputs!B2', 'Model!A1', 'Model!A2']);
    expect(dependents(b, at('A1')).map((r) => a1(r))).toEqual(['A3']);
    expect(dependents(b, at('A1'), true).map((r) => a1(r))).toEqual(['A3', 'B3', 'C3', 'D3']);
    expect(dependents(b, ref('Inputs!B2')).map((r) => a1(r)).sort()).toEqual(['B3', 'D3']);
    // An empty cell can be read too.
    expect(dependents(b, at('A9')).map((r) => a1(r))).toEqual(['D3']);
    expect([precedents(b, at('A1')), dependents(b, at('D3'), true)]).toEqual([[], []]);
  });
  it('keeps up with a change', () => {
    const c = bookOf({ A1: 1, B1: '=A1', C1: 5 });
    c.edit('Point elsewhere', (e) => e.set(at('B1'), '=C1'));
    expect([dependents(c, at('A1')), dependents(c, at('C1')).map((r) => a1(r))]).toEqual([[], ['B1']]);
  });
});

describe('what a cell is called', () => {
  const b = bookOf({
    A1: 'Alder Foods', A3: '($m)', C3: 2025, D3: 2026, E3: '2027E', A4: 'Revenue', B4: '$m', C4: 100, D4: 110, E4: '=D4*1.1', A5: '  Growth', C5: 'n/a', D5: '=D4/C4-1', E5: '=E4/D4-1',
    A7: 'Tax rate:', B7: 0.25, A8: 'Net debt', C8: '=C4-C5', D8: 5, E8: 6, H4: 'WACC', I4: 0.1, F9: 3, A10: 'Cost of debt', C10: 0.06,
  });
  it('is the label of its row and the heading of its column', () => {
    expect(['C4', 'D4', 'E4', 'D5', 'C8', 'E8'].map((c) => labelOf(b, at(c)))).toEqual(['Revenue, 2025', 'Revenue, 2026', 'Revenue, 2027E', 'Growth, 2026', 'Net debt, 2025', 'Net debt, 2027E']);
  });
  it('leaves the year off a single input, passes over units, and stays in its own block', () => {
    expect(['B7', 'I4', 'C10'].map((c) => labelOf(b, at(c)))).toEqual(['Tax rate', 'WACC', 'Cost of debt']);
  });
  it('is its own words, or its address where there is nothing to go by', () => { expect(['A4', 'E3', 'F9', 'Z99'].map((c) => labelOf(b, at(c)))).toEqual(['Revenue', '2027E', 'cell F9', 'cell Z99']); });
  it('keeps the year in a row that is still to be filled in, and does not take a number typed as text for a heading', () => {
    // Row 3 is blank but for one number, and its cells have a format waiting. Row 5 is one input by itself.
    const c = new Book({ v: 1, sheets: [{ name: M, cells: { B1: [2026], C1: [2027], D1: [2028], A2: ['Revenue'], B2: ["'150"], C2: ["'(1,200)"], D2: [3], A3: ['Cash left'], B3: [null, 0], C3: [null, 0], D3: [7, 0], A5: ['Tax rate'], C5: [0.25, 0] }, looks: [{ num: '#,##0.0' }] }] });
    expect(['B3', 'C3', 'D3', 'C5'].map((s) => labelOf(c, at(s)))).toEqual(['Cash left, 2026', 'Cash left, 2027', 'Cash left, 2028', 'Tax rate']);
    expect(['B2', 'C2', 'D2'].map((s) => labelOf(c, at(s)))).toEqual(['Revenue, 2026', 'Revenue, 2027', 'Revenue, 2028']);
    const n = bookOf({ B1: 2026, C1: 2027, A2: 'EV / EBITDA', B2: 'NM', C2: 8.5 });
    expect(labelOf(n, at('C2'))).toBe('EV / EBITDA, 2027');
    // A year typed as text is still a heading, and so is a date.
    const d = bookOf({ B1: "'2026", C1: "'12/31/2027", A2: 'Revenue', B2: 1, C2: 2 });
    expect(['B2', 'C2'].map((s) => labelOf(d, at(s)))).toEqual(['Revenue, 2026', 'Revenue, 12/31/2027']);
  });
  it('reads dates and headings made by formulas', () => {
    const c = new Book({ v: 1, sheets: [{ name: M, cells: { A2: ['Debt'], B1: [46387, 0], C1: ['=EDATE(B1,12)', 0], B2: [5], C2: ['=B2*2'] }, looks: [{ num: 'mmm-yy' }] }] });
    expect([labelOf(c, at('B2')), labelOf(c, at('C2'))]).toEqual(['Debt, Dec-26', 'Debt, Dec-27']);
  });
});

describe('one step at a time', () => {
  const steps = (formula: string, cells: Cells = {}) => { const b = bookOf({ A1: 100, A2: 0.05, A3: 3, A4: -20, B1: 'yes', ...cells, F9: formula }); return [...stepsOf(b, at('F9')).map((s) => `${s.text}  ${s.text.slice(s.from, s.to)} -> ${s.becomes}`)]; };
  it('goes from the inside to the outside', () => {
    expect(steps('=A1*(1+A2)^A3')).toEqual([
      '=A1*(1+A2)^A3  A1 -> 100', '=100*(1+A2)^A3  A2 -> 0.05', '=100*(1+0.05)^A3  1+0.05 -> 1.05', '=100*1.05^A3  A3 -> 3', '=100*1.05^3  1.05^3 -> 1.157625', '=100*1.157625  100*1.157625 -> 115.7625',
    ]);
  });
  it('takes only the side of an IF that counts', () => {
    expect(steps('=IF(A1>50,A1*2,1/0)')).toEqual(['=IF(A1>50,A1*2,1/0)  A1 -> 100', '=IF(100>50,A1*2,1/0)  100>50 -> TRUE', '=IF(TRUE,A1*2,1/0)  A1 -> 100', '=IF(TRUE,100*2,1/0)  100*2 -> 200', '=IF(TRUE,200,1/0)  IF(TRUE,200,1/0) -> 200']);
  });
  it('leaves ranges as they are written, and keeps brackets around a negative number', () => {
    expect(steps('=SUM(A1:A4)-(A4+0)')).toEqual(['=SUM(A1:A4)-(A4+0)  SUM(A1:A4) -> 83.05', '=83.05-(A4+0)  A4 -> -20', '=83.05-(-20+0)  -20+0 -> -20', '=83.05-(-20)  83.05-(-20) -> 103.05']);
  });
  it('shows text, errors and names', () => {
    expect(steps('=B1&"!"')).toEqual(['=B1&"!"  B1 -> "yes"', '="yes"&"!"  "yes"&"!" -> "yes!"']);
    expect(steps('=IFERROR(A1/A9,0)')).toEqual(['=IFERROR(A1/A9,0)  A1 -> 100', '=IFERROR(100/A9,0)  A9 -> 0', '=IFERROR(100/0,0)  100/0 -> #DIV/0!', '=IFERROR(#DIV/0!,0)  IFERROR(#DIV/0!,0) -> 0']);
  });
  it('ends on the value of the cell for every kind of formula, and gives nothing for a typed number', () => {
    const formulas = ['=A1', '=5', '=-A1', '=SUM(A1:A4)', '=SUMPRODUCT((A1:A4>0)*A1:A4)', '=MAX(A1,A4)*2+MIN(A1:A3)', '=INDEX(A1:A4,A3)', '=ROUND(A1/A3,2)', '=(A1)', '=A1%', '=NPV(A2,A1:A4)', '=IF(B1="yes",MAX(A1,1),0)', '=VLOOKUP(100,A1:B4,2,FALSE)', '={1,2}', '=1/0', '=SUM(A1:A4*2)', '=-(A1+A2)', '=PMT(A2/12,A3*12,-A1)', '=TEXT(A2,"0.0%")&" margin"', '=A1:A4', '=OFFSET(A1,1,0)', '=AND(A1>1,OR(A2>1,A3=3))'];
    const b = bookOf({ A1: 100, A2: 0.05, A3: 3, A4: -20, B1: 'yes', ...Object.fromEntries(formulas.map((f, i) => [`F${i + 1}`, f])) });
    formulas.forEach((f, i) => { const s = stepsOf(b, at(`F${i + 1}`)); expect([f, s.at(-1)?.value]).toEqual([f, b.value(at(`F${i + 1}`))]); for (const x of s) expect(x.to).toBeGreaterThan(x.from); });
    expect(stepsOf(b, at('A1'))).toEqual([]);
  });
});

describe('goal seek', () => {
  const b = bookOf({ A1: 0.1, A2: 0.03, A3: 100, A4: '=A3*(1+A2)/(A1-A2)', B1: 5, B2: '=B1^2+4', B3: '=B1*2', C1: '=LN(B1)', D1: '=ROUND(B1,0)' }, {}, { cells: { A1: [0.1, 0], A2: [0.03, 0], A3: [100], A4: ['=A3*(1+A2)/(A1-A2)'], B1: [5], B2: ['=B1^2+4'], B3: ['=B1*2'], C1: ['=LN(B1)'], D1: ['=ROUND(B1,0)'] }, looks: [{ num: '0.0%' }] });
  it('finds the input, and leaves the book alone', () => {
    // 100 * 1.03 / (r - 3%) = 2060 when r is 8%.
    const s = seek(b, at('A4'), 2060, at('A1'));
    expect(s).toMatchObject({ found: true, input: 0.08, say: 'A1 has to be 8.0%.' });
    expect(s.off).toBeCloseTo(0, 8);
    expect(b.value(at('A1'))).toBe(0.1);
    expect(seek(b, at('B2'), 53, at('B1'))).toMatchObject({ found: true, input: 7 });
    expect(seek(b, at('C1'), 0, at('B1')).input).toBeCloseTo(1, 9);
    expect(seek(b, at('A4'), 5000, at('A2')).input).toBeCloseTo((5000 * 0.1 - 100) / 5100, 9);
  });
  it('says so when there is no answer, and how close it came', () => {
    const s = seek(b, at('B2'), 1, at('B1'));
    expect([s.found, s.say]).toEqual([false, 'No input gets B2 to 1. The closest is 4, with B1 at 0.']);
    expect(s.gives).toBeCloseTo(4, 6);
  });
  it('says what is wrong with the question', () => {
    expect(seek(b, at('A3'), 1, at('A1')).say).toBe('A3 has to be a formula, because goal seek changes its answer.');
    expect(seek(b, at('A4'), 1, at('B3')).say).toBe('B3 is a formula. Pick a typed number for goal seek to change.');
    expect(seek(b, at('A4'), 1, at('B1')).say).toBe('A4 does not depend on B1, so changing it makes no difference.');
  });
  it('finds the return that makes a net present value zero, and a price through a model that goes round in circles', () => {
    const irr = bookOf({ A1: 0.05, B1: -100, B2: 30, B3: 40, B4: 60, C1: '=B1+NPV(A1,B2:B4)', C2: '=IRR(B1:B4)' });
    expect(seek(irr, at('C1'), 0, at('A1')).input).toBeCloseTo(irr.value(at('C2')) as number, 8);
    const loop = bookOf({ A1: 100, B1: '=(A1+C1)*0.05', C1: '=B1*0.5', D1: '=B1+C1' }, { iterate: { max: 500, change: 1e-12 } });
    // B1 = 0.05 A1 / 0.975, and D1 is one and a half times that.
    expect(seek(loop, at('D1'), 15, at('A1')).input).toBeCloseTo((10 * 0.975) / 0.05, 5);
  });
});
