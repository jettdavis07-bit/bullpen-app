import { describe, expect, it } from 'vitest';
import { Book, isErr, ref } from '~/sheet/engine';
import { commands } from '~/sheet/ui/commands';

const cases: [string, string | number][] = [
  ['IRR(A1:A2)', 0.1], ['IRR(A2:A3)', '#NUM!'],
  ['XIRR(A1:A2,B1:B2)', 0.1], ['XIRR(A1:A2,C1:C2)', '#NUM!'],
  ['NPV(0.1,A1:A2)', 0], ['NPV(0,A1:A5)', 10],
  ['XNPV(0.1,A1:A2,B1:B2)', 0], ['XNPV(0.1,A1:A2,C1:C2)', '#NUM!'],
  ['XNPV(0.1,A1:A2,B1:B3)', '#NUM!'],
  ['PMT(0,5,100)', -20], ['PMT(0.1,1,100)', -110],
  ['IPMT(0.1,1,3,100)', -10], ['IPMT(0.1,0,3,100)', '#NUM!'],
  ['INDEX(A1:A2,MATCH(110,A1:A2,0))', 110], ['MATCH(0,A1:A2,0)', '#N/A'],
  ['XLOOKUP(110,A1:A2,B1:B2)', 42365], ['XLOOKUP(99,A1:A2,B1:B2,"absent")', 'absent'],
  ['SUMIFS(A1:A2,A1:A2,">0")', 110], ['SUMIFS(A1:A2,A1:A3,">0")', '#VALUE!'],
  ['SUMPRODUCT(A1:A5)', 10], ['SUMPRODUCT(A1:A2,A1:A3)', '#VALUE!'],
  ['SUMPRODUCT(A1:A6)', '#DIV/0!'], ['CHOOSE(1.9,11,12)', 11], ['CHOOSE(-1,11,12)', '#VALUE!'],
  ['OFFSET(A1,1,0)', 110], ['OFFSET(A1,-1,0)', '#REF!'],
  ['EOMONTH(DATE(2024,3,1),-1)', 45351], ['EOMONTH(1,0)', 31],
  ['YEARFRAC(B1,B2,3)', 1], ['YEARFRAC(B1,B2,5)', '#NUM!'],
  ['ROUND(-2.5,0)', -3], ['ROUND(145,-1)', 150],
  ['IFERROR(A6,42)', 42], ['IFERROR(A3,42)', 0],
];

function evaluate(formula: string) {
  const b = new Book({ v: 1, sheets: [{ name: 'S', cells: {
    A1: [-100], A2: [110], A4: ["'3"], A5: [true], A6: ['=1/0'],
    B1: [42000], B2: [42365], B3: [42367], C1: [42365], C2: [42000],
    D1: [42000], D2: ['bad date'], Z1: ['=' + formula],
  } }] });
  const v = b.value(ref('Z1', 'S'));
  return isErr(v) ? v.err : v;
}
describe('R14 spreadsheet edge cases', () => {
  for (const [formula, want] of cases) it(formula, () => {
    const result = evaluate(formula);
    if (typeof want === 'number') expect(result).toBeCloseTo(want, 6);
    else expect(result).toBe(want);
  });
});

// Both functions must report an invalid date before converting or counting the date range.
for (const formula of ['XNPV(0.1,A1:A2,D1:D2)', 'XIRR(A1:A2,D1:D2)']) {
  it(formula, () => expect(evaluate(formula)).toBe('#VALUE!'));
}
// A number that is no date at all, before 1900 or after 9999, is #VALUE! as well. A date before the first one is #NUM!.
for (const formula of ['XNPV(0.1,A1:A2,A1:A2)', 'XIRR(A1:A2,A1:A2)']) {
  it(formula, () => expect(evaluate(formula)).toBe('#VALUE!'));
}

const windows: Record<string, string> = {
  'sheet-start': 'Ctrl+Home', 'sheet-end': 'Ctrl+End', 'next-sheet': 'Ctrl+PageDown', 'previous-sheet': 'Ctrl+PageUp',
  'select-column': 'Ctrl+Space', 'select-row': 'Shift+Space', 'select-all': 'Ctrl+A', 'go-to': 'F5',
  edit: 'F2', dollars: 'F4', repeat: 'F4', sum: 'Alt+=', 'fill-down': 'Ctrl+D', 'fill-right': 'Ctrl+R',
  'fill-selection': 'Ctrl+Enter', 'new-line': 'Alt+Enter', 'format-cells': 'Ctrl+1', recalculate: 'F9',
  'new-sheet': 'Shift+F11', 'paste-special': 'Ctrl+Alt+V', 'clear': 'Delete', undo: 'Ctrl+Z', redo: 'Ctrl+Y',
  copy: 'Ctrl+C', paste: 'Ctrl+V', cut: 'Ctrl+X', bold: 'Ctrl+B', italic: 'Ctrl+I', underline: 'Ctrl+U',
};
for (const [id, key] of Object.entries(windows)) it(`Windows ${id}`, () => {
  expect(commands.find(c => c.id === id)?.win).toContain(key);
});
