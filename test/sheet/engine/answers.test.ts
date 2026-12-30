import { describe, expect, it } from 'vitest';
import { Book, isErr, type BookData } from '~/sheet/engine';
import { DATA, LIBREOFFICE, type Case } from './answers';
import { BY_HAND, EXCEL, MICROSOFT } from './excel';

/** The little sheet with the formulas in column Z, far below the data, worked out in one go. */
const FIRST = 200;
function answers(cases: readonly (readonly [formula: string, ...rest: unknown[]])[]): (number | string | boolean | null)[] {
  const cells: BookData['sheets'][0]['cells'] = Object.fromEntries(Object.entries(DATA).map(([k, v]) => [k, [v]]));
  cases.forEach(([formula], i) => { cells[`Z${FIRST + i + 1}`] = [formula]; });
  const book = new Book({ v: 1, sheets: [{ name: 'Data', cells }] });
  return cases.map((_, i) => { const v = book.value({ sheet: 'Data', row: FIRST + i, col: 25 }); return isErr(v) ? v.err : v; });
}
function check(cases: readonly (readonly [formula: string, answer: unknown, ...rest: unknown[]])[], near: (want: number, formula: string) => number): void {
  const wrong = answers(cases).flatMap((got, i) => {
    const [formula, want] = cases[i];
    return typeof want === 'number' && typeof got === 'number' ? (Math.abs(want - got) <= near(want, formula) ? [] : [`${formula} is ${got}, and it should be ${want}`]) : got === want ? [] : [`${formula} is ${got}, and it should be ${want}`];
  });
  expect(wrong).toEqual([]);
}

describe('formulas LibreOffice worked out', () => {
  for (const [name, cases] of Object.entries(LIBREOFFICE)) it(`${name} (${cases.length})`, () => check(cases, (want) => Math.max(1e-9, Math.abs(want) * 1e-11)));
});
// Excel's XIRR stops looking once it is within 0.000001%, as its help page says, so its last digits are not the exact ones.
it(`bond and depreciation formulas Excel worked out (${EXCEL.length})`, () => check(EXCEL, (want, formula) => Math.max(formula.startsWith('=XIRR') ? 1e-8 : 1e-9, Math.abs(want) * 1e-9)));
it(`the examples on Microsoft's help pages, to the digits they show (${MICROSOFT.length})`, () => check(MICROSOFT, (want) => 0.5000001 * 10 ** -(String(want).split('.')[1]?.length ?? 0)));
it(`places where Excel and LibreOffice part ways, and answers by hand (${BY_HAND.length})`, () => check(BY_HAND, (want) => Math.max(1e-12, Math.abs(want) * 1e-12)));
it('has at least 400 of them', () => {
  const all: Case[] = [...Object.values(LIBREOFFICE).flat(), ...EXCEL, ...MICROSOFT.map(([f, a]): Case => [f, a]), ...BY_HAND.map(([f, a]): Case => [f, a])];
  expect(new Set(all.map(([f]) => f)).size).toBeGreaterThan(400);
});
