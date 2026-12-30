import { describe, expect, it, vi } from 'vitest';
import { range, ref } from '~/sheet/engine';
import type { SheetState } from '~/sheet/ui/state';
import { play, shown, stateOf, typed, type Cells } from './hands';

const DOLLARS = '$#,##0', TENTHS = '#,##0.0', PCT = '0.0%';
/** A sheet with these values, shown through the formats given. */
function sheetWith(cells: Cells, formats: Record<string, string>, start: string): SheetState {
  const s = stateOf(cells, { start });
  s.book.edit('Formats', (e) => { for (const [where, num] of Object.entries(formats)) e.style(range(where, 'Model'), { num }); });
  s.book.forgetSteps();
  return s;
}
const formats = (s: SheetState, ...at: string[]) => at.map((a) => s.book.look(ref(a, 'Model')).num);

describe('Ctrl+Enter gives each formula the format it adds up', () => {
  const rows: Cells = { A1: 1, A2: 2, A3: 3 };
  it('gives every cell the format of the cells its own formula reads', () => {
    const s = play(sheetWith(rows, { A1: DOLLARS, A2: TENTHS }, 'B1'), 'Shift+Down Shift+Down =A1 Ctrl+Enter');
    expect([typed(s, 'B3'), ...formats(s, 'B1', 'B2', 'B3')]).toEqual(['=A3', DOLLARS, TENTHS, undefined]);
    expect(shown(s, 'B2')).toBe('2.0');
  });
  it('leaves a format that is there, and takes nothing from other shapes', () => {
    const s = play(sheetWith(rows, { 'A1:A3': DOLLARS, B2: PCT }, 'B1'), 'Shift+Down =A1 Ctrl+Enter');
    expect(formats(s, 'B1', 'B2')).toEqual([DOLLARS, PCT]);
    const times = play(sheetWith(rows, { 'A1:A3': DOLLARS }, 'B1'), 'Shift+Down =A1*2 Ctrl+Enter');
    expect(formats(times, 'B1', 'B2')).toEqual([undefined, undefined]);
  });
  it('lets a cell read the one filled above it', () => {
    const s = play(sheetWith(rows, { 'A1:A3': DOLLARS }, 'B2'), 'Shift+Down =A2+B1 Ctrl+Enter');
    expect(formats(s, 'B2', 'B3')).toEqual([DOLLARS, DOLLARS]);
  });
  it('also formats the first cell when its formula was there already', () => {
    const s = play(sheetWith({ ...rows, B1: '=A1' }, { 'A1:A3': DOLLARS }, 'B1'), 'Shift+Down F2 Ctrl+Enter');
    expect(formats(s, 'B1', 'B2')).toEqual([DOLLARS, DOLLARS]);
  });
  it('takes back formulas and formats in one undo step', () => {
    const s = play(sheetWith(rows, { 'A1:A3': DOLLARS }, 'B1'), 'Shift+Down =A1 Ctrl+Enter Ctrl+Z');
    expect([typed(s, 'B2'), ...formats(s, 'B2')]).toEqual(['', undefined]);
  });
});

describe('Alt and = over several cells gives each total the format it adds up', () => {
  const block: Cells = { A1: 1, B1: 2, A2: 3, B2: 4 };
  const given = { 'A1:A2': DOLLARS, 'B1:B2': TENTHS };
  const both = (start: string, keys: string, at: [string, string], sums: [string, string]) => {
    const s = play(sheetWith(block, given, start), keys);
    expect([typed(s, at[0]), typed(s, at[1])]).toEqual(sums);
    expect(formats(s, ...at)).toEqual([DOLLARS, TENTHS]);
    play(s, 'Ctrl+Z');
    expect([typed(s, at[0]), typed(s, at[1]), ...formats(s, ...at), s.book.canUndo]).toEqual(['', '', undefined, undefined, null]);
  };
  it('under a block of numbers', () => both('A1', 'Shift+Down Shift+Right Alt+=', ['A3', 'B3'], ['=SUM(A1:A2)', '=SUM(B1:B2)']));
  it('with an empty row taken into the selection', () => both('A1', 'Shift+Down Shift+Down Shift+Right Alt+=', ['A3', 'B3'], ['=SUM(A1:A2)', '=SUM(B1:B2)']));
  it('with only the empty cells selected', () => both('A3', 'Shift+Right Alt+=', ['A3', 'B3'], ['=SUM(A1:A2)', '=SUM(B1:B2)']));
  it('leaves a total that has a format', () => {
    const s = play(sheetWith(block, { ...given, A3: PCT }, 'A3'), 'Shift+Right Alt+=');
    expect(formats(s, 'A3', 'B3')).toEqual([PCT, TENTHS]);
  });
});

describe('filling a long block stays quick', () => {
  /** Ctrl+Enter of =A1 down column B, beside `rows` values in column A. */
  const block = (rows: number, value: (row: number) => string | number) => {
    const s = sheetWith(Object.fromEntries(Array.from({ length: rows }, (_, i) => [`A${i + 1}`, value(i)])), { [`A1:A${rows}`]: DOLLARS }, 'B1');
    s.select(range(`B1:B${rows}`, 'Model'));
    return play(s, '=A1');
  };
  it('looks only at the cells a formula reads, and not down the whole column for each one', () => {
    const rows = 300, s = block(rows, (i) => i), sheet = s.book.calc.sheetNamed('Model')!;
    let looked = 0;
    sheet.columns[0] = new Proxy(sheet.columns[0], { get: (column, key) => { if (typeof key === 'string' && /^\d+$/.test(key)) looked++; return Reflect.get(column, key); } });
    play(s, 'Ctrl+Enter');
    expect(formats(s, `B${rows}`)).toEqual([DOLLARS]);
    expect(looked).toBeLessThan(rows * 20);
  });
  it('works the book out as often for a long block as for a short one', () => {
    const times = (rows: number) => {
      const s = block(rows, () => '=TODAY()'), run = vi.spyOn(s.book.calc, 'run');
      play(s, 'Ctrl+Enter');
      expect(formats(s, `B${rows}`)).toEqual([DOLLARS]);
      return run.mock.calls.length;
    };
    expect(times(60)).toBe(times(3));
  });
});

describe('filling and pasting stay as they were', () => {
  it('gives no format on Ctrl+D or on a paste', () => {
    const s = play(sheetWith({ A1: 1, A2: 2, B1: '=A1', C1: '=A1' }, { 'A1:A2': DOLLARS }, 'B1'), 'Shift+Down Ctrl+D');
    s.book.edit('Paste', (e) => e.paste(s.book.clip(range('C1', 'Model')), ref('C2', 'Model'), 'formulas'));
    expect([typed(s, 'B2'), typed(s, 'C2'), ...formats(s, 'B2', 'C2')]).toEqual(['=A2', '=A2', undefined, undefined]);
  });
});
