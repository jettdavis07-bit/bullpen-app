import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Rng } from '~/core/rng';
import { setClock } from '~/core/time';
import { clockOf, dateOf, dayNumber, daysInMonth, isLeap, LAST_DAY, weekdayOf } from '~/sheet/engine/dates';
import { isTrouble, readFormula } from '~/sheet/engine/formula';
import { entryText, isDate, isPercent, numberFrom, numberText, readEntry, readPlain } from '~/sheet/engine/typed';

const reads = (f: string): boolean => !isTrouble(readFormula(f));
const type = (text: string, num?: string) => readEntry(text, num, reads);

beforeEach(() => setClock(new Date(2027, 5, 15, 12).getTime()));
afterEach(() => setClock(null));

describe('typing into an empty cell', () => {
  it.each<[text: string, value: string | number | boolean | null, num?: string]>([
    ['', null],
    ['1200', 1200],
    ['-5', -5],
    ['+5', 5],
    ['(5)', -5],
    ['( 5 )', -5],
    ['.5', 0.5],
    ['5.', 5],
    ['007', 7],
    ["'007", '007'],
    ["'=B4", '=B4'],
    ['12%', 0.12, '0%'],
    ['12.5%', 0.125, '0.00%'],
    ['-3%', -0.03, '0%'],
    ['(3%)', -0.03, '0%'],
    ['%12', 0.12, '0%'],
    ['1,250', 1250, '#,##0'],
    ['1,250.5', 1250.5, '#,##0.00'],
    ['$1,250', 1250, '$#,##0_);[Red]($#,##0)'],
    ['$1,250.50', 1250.5, '$#,##0.00_);[Red]($#,##0.00)'],
    ['-$5', -5, '$#,##0_);[Red]($#,##0)'],
    ['($5)', -5, '$#,##0_);[Red]($#,##0)'],
    ['1e3', 1000, '0.00E+00'],
    ['1/31/2027', 46418, 'm/d/yyyy'],
    ['1-31-2027', 46418, 'm/d/yyyy'],
    ['1/31/27', 46418, 'm/d/yyyy'],
    ['1/31/45', 16468, 'm/d/yyyy'],
    ['2027-01-31', 46418, 'm/d/yyyy'],
    ['31-Jan-2027', 46418, 'd-mmm-yy'],
    ['Jan 31, 2027', 46418, 'd-mmm-yy'],
    ['Jan 2027', 46388, 'mmm-yy'],
    // The clock in this test says June 2027.
    ['3/4', 46450, 'd-mmm'],
    ['Jan-27', 46414, 'd-mmm'],
    ['0 3/4', 0.75, '# ?/?'],
    ['2 1/16', 2.0625, '# ??/??'],
    ['5:30 PM', 0.7291666666666666, 'h:mm AM/PM'],
    ['17:30', 0.7291666666666666, 'h:mm'],
    ['1/31/2027 12:00', 46418.5, 'm/d/yyyy h:mm'],
    ['true', true],
    ['FALSE', false],
    // None of these are numbers to Excel.
    ['8.5x', '8.5x'],
    ['2027E', '2027E'],
    ['$', '$'],
    ['2/30/2027', '2/30/2027'],
    ['13/1/2027', '13/1/2027'],
    ['1.2.3', '1.2.3'],
    ['Net debt', 'Net debt'],
    [' padded ', ' padded '],
    ['25:00 PM', '25:00 PM'],
    ['1234567890123456', 1234567890123450],
  ])('%s', (text, value, num) => { const e = type(text); expect(e.value).toBe(value); expect(e.num).toBe(num); expect(e.formula).toBeUndefined(); });
  it('takes formulas', () => {
    for (const [text, formula] of [['=b4+1', '=b4+1'], [' =b4', '=b4'], ['+B4*2', '=+B4*2'], ['-B4', '=-B4'], ['--5', '=--5'], ['#N/A', '=#N/A'], ['=B4+', '=B4+']]) expect(type(text)).toEqual({ value: formula, formula: true });
    // A lone sign is text, and so is a dash in front of words that make no formula.
    for (const text of ['=', '-', '- not yet', '+++']) expect(type(text).formula).toBeUndefined();
  });
});

describe('typing into a cell that already has a format', () => {
  it('reads 12 as 12% where percentages are shown, and 0.12 the same way', () => {
    // Microsoft: "Typing 10 or 0.1 both result in 10.00%."
    expect(type('10', '0.00%').value).toBe(0.1);
    expect(type('0.1', '0.00%').value).toBe(0.1);
    expect(type('12.5', '0.0%').value).toBe(0.125);
    expect(type('12%', '0.0%').value).toBe(0.12);
    expect(type('-8', '0.0%_);(0.0%)').value).toBe(-0.08);
    expect(type('1', '0%').value).toBe(0.01);
    expect(type('=B4', '0%')).toEqual({ value: '=B4', formula: true });
  });
  it('keeps everything as text in a text cell', () => {
    expect(type('=B4', '@')).toEqual({ value: '=B4' });
    expect(type('12', '@')).toEqual({ value: '12' });
  });
  it('knows percentages and dates from other formats', () => {
    for (const p of ['0%', '0.0%_);(0.0%)', '[Red]0%']) expect(isPercent(p)).toBe(true);
    for (const p of ['0.0"%"', '0.0\\%', 'General', undefined, '0.0x']) expect(isPercent(p)).toBe(false);
    for (const d of ['m/d/yyyy', 'mmm-yy', 'h:mm', '[h]:mm', '"FY"yyyy']) expect(isDate(d)).toBe(true);
    for (const d of ['0.0', 'General', '0"yd"', '[Red]0', '#,##0_);(#,##0)', '@', undefined, '0.0"x"']) expect(isDate(d)).toBe(false);
  });
});

describe('the formula bar', () => {
  it.each<[value: string | number | boolean | null, num: string | undefined, text: string]>([
    [null, undefined, ''],
    [1200, undefined, '1200'],
    [0.125, '0%', '12.5%'],
    [0.07, '0.0%', '7%'],
    [0.12345678, '0%', '12.345678%'],
    [46418, 'mmm-yy', '1/31/2027'],
    [46418.75, 'm/d/yyyy', '1/31/2027 6:00:00 PM'],
    [0.75, 'h:mm', '6:00:00 PM'],
    [-5, 'm/d/yyyy', '-5'],
    [true, undefined, 'TRUE'],
    ['Revenue', undefined, 'Revenue'],
    ['007', undefined, "'007"],
    ['=B4', undefined, "'=B4"],
    ['12%', undefined, "'12%"],
    ['TRUE', undefined, "'TRUE"],
    ['007', '@', '007'],
    ["'quoted", undefined, "''quoted"],
    [0.1 + 0.2, undefined, '0.3'],
    [1e21, undefined, '1E+21'],
  ])('%s in %s shows %s', (value, num, text) => expect(entryText(value, num, reads)).toBe(text));

  it('typing what it shows gives the same value back', () => {
    const rng = new Rng(11);
    const formats = [undefined, '0.0%', 'm/d/yyyy', '#,##0.0_);(#,##0.0)', '@', '0.0"x"'];
    for (let i = 0; i < 4000; i++) {
      const num = formats[rng.int(0, formats.length - 1)];
      const value = isDate(num) ? rng.int(1, LAST_DAY) : num === '@' ? rng.pick(['007', '=B4', 'x', '12%']) : rng.pick<string | number | boolean>([Number(rng.float(-1e4, 1e4).toPrecision(9)), rng.int(-9, 9), Number(rng.float(-1, 1).toPrecision(6)), '1/2', "'a", '=B4', '+B4', 'x y', true, '5%', ' ', '#N/A']);
      if (value === '' || (typeof value === 'number' && isDate(num) && value < 0)) continue;
      const again = readEntry(entryText(value, num, reads), num, reads);
      expect(again.value, `${String(value)} in ${num}`).toBe(value);
      expect(again.formula).toBeUndefined();
    }
  });
});

describe('numbers as text', () => {
  it.each([[0.1 + 0.2, '0.3'], [1 / 3, '0.333333333333333'], [1e20, '100000000000000000000'], [1e21, '1E+21'], [0.00001, '0.00001'], [1.5e-10, '0.00000000015'], [1.23456789e-15, '1.23456789E-15'], [-0, '0'], [123456.789, '123456.789'], [-2.5, '-2.5']])('%s is %s', (x, s) => expect(numberText(x)).toBe(s));
  it('keeps the first 15 digits', () => {
    expect(numberFrom('0.1234567890123456789')).toBe(0.123456789012345);
    expect(numberFrom('9999999999999999')).toBe(9999999999999990);
    expect(numberFrom('0.05')).toBe(0.05);
    expect(numberFrom('1e-7')).toBe(1e-7);
  });
  it('reads numbers, percentages and dates inside text, as Excel does in the middle of a sum', () => {
    expect(readPlain('5')).toBe(5);
    expect(readPlain(' 5 ')).toBe(5);
    expect(readPlain('12%')).toBe(0.12);
    expect(readPlain('1/31/2027')).toBe(46418);
    expect(readPlain('$1,200')).toBe(1200);
    for (const no of ['', ' ', 'x', '5x', '1,2,3']) expect(readPlain(no)).toBeNull();
  });
});

describe('dates', () => {
  // Day numbers from Python: (date - date(1899, 12, 30)).days, right for every day after February 1900.
  it.each([[1900, 3, 1, 61], [1970, 1, 1, 25569], [2000, 2, 29, 36585], [2024, 2, 29, 45351], [2027, 1, 31, 46418], [2027, 12, 31, 46752], [2100, 3, 1, 73110], [9999, 12, 31, 2958465]])('%i-%i-%i is day %i', (y, m, d, n) => {
    expect(dayNumber(y, m, d)).toBe(n);
    expect(dateOf(n)).toEqual({ year: y, month: m, day: d });
  });
  it('has the day that never was, February 29, 1900, because Excel has it', () => {
    expect(dateOf(1)).toEqual({ year: 1900, month: 1, day: 1 });
    expect(dateOf(59)).toEqual({ year: 1900, month: 2, day: 28 });
    expect(dateOf(60)).toEqual({ year: 1900, month: 2, day: 29 });
    expect(dayNumber(1900, 2, 28)).toBe(59);
  });
  it('steps one day at a time through 60 years, agreeing with the calendar JavaScript has', () => {
    for (let n = 36526; n < 36526 + 366 * 60; n++) {
      const { year, month, day } = dateOf(n), js = new Date(Date.UTC(1899, 11, 30) + n * 86_400_000);
      if (js.getUTCFullYear() !== year || js.getUTCMonth() + 1 !== month || js.getUTCDate() !== day || dayNumber(year, month, day) !== n || weekdayOf(n) !== js.getUTCDay()) throw new Error(`day ${n}`);
    }
    expect([1900, 2000, 2023, 2024].map(isLeap)).toEqual([false, true, false, true]);
    expect([1, 2, 4].map((m) => daysInMonth(2027, m))).toEqual([31, 28, 30]);
  });
  it('tells the time to the second', () => {
    expect(clockOf(46418.75)).toEqual({ hour: 18, minute: 0, second: 0 });
    expect(clockOf(0.7534)).toEqual({ hour: 18, minute: 4, second: 54 });
  });
});
