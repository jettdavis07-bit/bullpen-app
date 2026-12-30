import { describe, expect, it } from 'vitest';
import { isTrouble, readFormula, writeFormula } from '~/sheet/engine/formula';
import type { Pointer } from '~/sheet/engine/pieces';
import { pointerAfter, pointerCopied, pointerMoved, pointerTurned } from '~/sheet/engine/shift';

/** Runs every reference of a formula through something and writes it back. */
const through = (text: string, point: (p: Pointer) => Pointer | null): string => { const f = readFormula(text); if (isTrouble(f)) throw new Error(f.say); return writeFormula(f, { point }); };
const box = (top: number, left: number, bottom = top, right = left) => ({ top, left, bottom, right });

describe('rows put in and taken out', () => {
  const put = (text: string, before: number, count = 1) => through(text, (p) => pointerAfter(p, { axis: 'rows', at: before - 1, count }));
  const out = (text: string, from: number, count = 1) => through(text, (p) => pointerAfter(p, { axis: 'rows', at: from - 1, count: -count }));
  it('widens a sum when the row goes inside it, and only then', () => {
    expect(put('=SUM(B2:B5)', 3)).toBe('=SUM(B2:B6)');
    expect(put('=SUM(B2:B5)', 5)).toBe('=SUM(B2:B6)');
    expect(put('=SUM(B2:B5)', 2)).toBe('=SUM(B3:B6)');
    expect(put('=SUM(B2:B5)', 6)).toBe('=SUM(B2:B5)');
    expect(put('=SUM(B2:B5)', 1, 3)).toBe('=SUM(B5:B8)');
    expect(put('=$B$4+C4', 4)).toBe('=$B$5+C5');
  });
  it('narrows it when rows go, and leaves #REF! when all of it went', () => {
    expect(out('=SUM(B2:B5)', 3)).toBe('=SUM(B2:B4)');
    expect(out('=SUM(B2:B5)', 2)).toBe('=SUM(B2:B4)');
    expect(out('=SUM(B2:B5)', 5)).toBe('=SUM(B2:B4)');
    expect(out('=SUM(B2:B5)', 4, 5)).toBe('=SUM(B2:B3)');
    expect(out('=SUM(B2:B5)', 1, 2)).toBe('=SUM(B1:B3)');
    expect(out('=SUM(B2:B5)', 2, 4)).toBe('=SUM(#REF!)');
    expect(out('=B4*C9', 4)).toBe('=#REF!*C8');
    expect(out('=B4', 5)).toBe('=B4');
  });
  it('leaves whole columns alone, and moves whole rows', () => {
    expect(put('=SUM(C:C)+SUM(3:3)', 2)).toBe('=SUM(C:C)+SUM(4:4)');
    expect(out('=SUM(C:C)+SUM(3:3)', 3)).toBe('=SUM(C:C)+SUM(#REF!)');
    expect(through('=SUM(C:C)+SUM(3:3)', (p) => pointerAfter(p, { axis: 'cols', at: 0, count: 2 }))).toBe('=SUM(E:E)+SUM(3:3)');
  });
});

describe('cut and paste', () => {
  const cut = (text: string, from: ReturnType<typeof box>, down: number, across: number) => through(text, (p) => pointerMoved(p, from, down, across));
  it('takes references inside the block along', () => {
    expect(cut('=B4*2+SUM(B2:B5)', box(1, 1, 4, 1), 10, 2)).toBe('=D14*2+SUM(D12:D15)');
    expect(cut('=$B$4', box(3, 1), 1, 1)).toBe('=$C$5');
  });
  it('stretches a range when its end moves along it', () => {
    expect(cut('=SUM(B2:B5)', box(4, 1), 2, 0)).toBe('=SUM(B2:B7)');
    expect(cut('=SUM(B2:F2)', box(1, 5), 0, 1)).toBe('=SUM(B2:G2)');
    expect(cut('=SUM(B2:B5)', box(1, 1), 1, 0)).toBe('=SUM(B3:B5)');
  });
  it('leaves a range alone when a cell from its middle moves, or an end leaves the column', () => {
    expect(cut('=SUM(B2:B5)', box(2, 1), 5, 0)).toBe('=SUM(B2:B5)');
    expect(cut('=SUM(B2:B5)', box(4, 1), 0, 3)).toBe('=SUM(B2:B5)');
  });
});

describe('copying a formula', () => {
  const copy = (text: string, down: number, across: number) => through(text, (p) => pointerCopied(p, down, across));
  it('moves the sides without a dollar sign', () => {
    expect(copy('=B4+$B4+B$4+$B$4', 1, 1)).toBe('=C5+$B5+C$4+$B$4');
    expect(copy('=SUM(B$2:B2)', 3, 0)).toBe('=SUM(B$2:B5)');
    expect(copy("=Inputs!B4*'Debt schedule'!$C$1", 0, 2)).toBe("=Inputs!D4*'Debt schedule'!$C$1");
    expect(copy('=SUM(C:C)+SUM(3:3)', 1, 1)).toBe('=SUM(D:D)+SUM(4:4)');
  });
  it('keeps a range in order when its ends cross', () => { expect(copy('=SUM(B$4:B6)', -4, 0)).toBe('=SUM(B2:B$4)'); });
  it('gives #REF! past the edge of the sheet', () => {
    expect(copy('=A4', 0, -1)).toBe('=#REF!');
    expect(copy('=B1', -1, 0)).toBe('=#REF!');
  });
});

it('swaps rows and columns', () => {
  const turn = (text: string, from: [number, number], to: [number, number]) => through(text, (p) => pointerTurned(p, { row: from[0], col: from[1] }, { row: to[0], col: to[1] }));
  // D5 looks two to the left. Pasted into F8 it looks two up.
  expect(turn('=B5', [4, 3], [7, 5])).toBe('=F6');
  expect(turn('=SUM(D2:D4)', [4, 3], [7, 5])).toBe('=SUM(C8:E8)');
  expect(turn('=$B$5*D4', [4, 3], [7, 5])).toBe('=$B$5*E8');
  expect(turn('=$A5', [4, 3], [7, 5])).toBe('=F$1');
});
