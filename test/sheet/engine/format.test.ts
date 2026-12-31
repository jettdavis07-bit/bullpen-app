import { describe, expect, it } from 'vitest';
import { formatTrouble, generalText, show } from '~/sheet/engine';
import { FORMATS, QUICK } from '~/sheet/ui/formats';
import { problems } from '../../helpers/text';

/** What a cell shows, as opposed to what TEXT gives, which answers.ts compares with LibreOffice: the width of the column, colors, and where an accounting format stretches. */
const BANKER = '#,##0.0_);(#,##0.0);"-"_)', ACCOUNTING = '_($* #,##0.00_);_($* (#,##0.00);_($* "-"??_);_(@_)';
const text = (value: number, num: string, width?: number) => show(value, num, width).text;

describe('General', () => {
  // Excel's rule: at most 11 characters, decimals are rounded away to fit, and 12 digits or more go into E notation.
  it('shows up to 11 characters in a wide cell', () => {
    expect([1 / 3, 1234.5678901234, 12345678901, 123456789012, -1 / 3, 0.1 + 0.2, 100, 0].map((x) => generalText(x))).toEqual([
      '0.333333333', '1234.56789', '12345678901', '1.23457E+11', '-0.333333333', '0.3', '100', '0']);
  });
  it('gives up decimals first in a column of the usual width, then goes to E notation, then to # signs', () => {
    expect([1 / 3, 1234.5678, 99999.996, 123456789, -1234.5678].map((x) => text(x, 'General', 8.43))).toEqual(['0.333333', '1234.568', '100000', '1.23E+08', '-1234.57']);
    expect([1234.5678, 123456].map((x) => text(x, 'General', 4))).toEqual(['1235', '####']);
  });
});

describe('a number in a cell', () => {
  it('turns into # signs when the column is too narrow, and never loses a digit quietly', () => {
    expect([text(1234.5, BANKER, 7), text(1234.5, BANKER, 5), text(1234.5, BANKER, 4)]).toEqual(['1,234.5 ', '#####', '####']);
    // The space that _) leaves for a bracket may hang over the edge, so a positive number needs no more room than its digits.
    expect(text(12.5, BANKER, 4)).toBe('12.5 ');
    expect(text(46418, 'm/d/yyyy', 6)).toBe('######');
  });
  it('uses the section for its sign', () => {
    expect([1234.56, -1234.56, 0].map((x) => text(x, BANKER))).toEqual(['1,234.6 ', '(1,234.6)', '- ']);
    expect([0.125, -0.125].map((x) => text(x, '0.0%_);(0.0%)'))).toEqual(['12.5% ', '(12.5%)']);
    expect([8.25, 1234567, 2500000].map((x, i) => text(x, ['0.0x', '#,##0,', '$0.0,,"m"'][i]))).toEqual(['8.3x', '1,235', '$2.5m']);
  });
  it('takes a color from the format, and only in the section that names one', () => {
    expect(show(-5, '0.0_);[Red](0.0)')).toEqual({ text: '(5.0)', ink: 'red' });
    expect(show(5, '0.0_);[Red](0.0)')).toEqual({ text: '5.0 ' });
  });
  it('says where an accounting format stretches, so the dollar sign can sit at the left edge', () => {
    const shown = show(1234.5, ACCOUNTING);
    expect([shown.text.slice(0, shown.split), shown.text.slice(shown.split)]).toEqual([' $', '1,234.50 ']);
    const minus = show(-1234.5, ACCOUNTING);
    expect([minus.text.slice(0, minus.split), minus.text.slice(minus.split)]).toEqual([' $', '(1,234.50)']);
  });
});

it('shows words, TRUE, errors and empty cells whatever the number format is', () => {
  expect([show('Revenue', BANKER).text, show('n/a', ACCOUNTING).text, show(true, BANKER).text, show({ err: '#N/A' }, BANKER).text, show(null, BANKER).text]).toEqual(['Revenue', ' n/a ', 'TRUE', '#N/A', '']);
});

it('says in words why a number format cannot be used', () => {
  expect([BANKER, ACCOUNTING, 'General', '0.0"x"', 'mmm-yy', '# ?/?', '[Red]0;[Blue]0'].map(formatTrouble)).toEqual([null, null, null, null, null, null, null]);
  for (const bad of ['0.0"x', '0;0;0;0;0']) { const say = formatTrouble(bad); expect(say, bad).toMatch(/\.$/); expect(problems(say!), bad).toEqual([]); }
});

describe('square brackets in a number format', () => {
  const unknown = (bracket: string) => `Excel does not know ${bracket}. Square brackets in a number format hold a color such as [Red], a test such as [>=1000], or hours that run past 24 as in [h]:mm.`;

  it('takes every color, test, running time, currency and digit shape that Excel does, in any mix of capitals', () => {
    const colors = ['Black', 'Blue', 'Cyan', 'Green', 'Magenta', 'Red', 'White', 'Yellow', 'Color1', 'Color9', 'Color10', 'Color49', 'Color50', 'Color56', 'Color 3', 'Color 56', 'rED', 'COLOR 12'];
    const tests = ['<100', '<=100', '>100', '>=1000', '=0', '<>0', '<-5', '>=-2.5', '>0.001'];
    const codes = [
      ...[...colors, ...tests, 'DBNum1', 'DBNum2', 'DBNum3', 'dbnum4'].map((inside) => `[${inside}]0`),
      '[h]:mm', '[HH]:mm:ss', '[hhh]:mm', '[m]:ss', '[Mm]:ss', '[s]', '[SS].00',
      '[$$-409]#,##0.00', '[$-409]d-mmm-yy', '[$EUR] 0', '[$]0',
    ];
    expect(codes.filter((code) => formatTrouble(code) !== null)).toEqual([]);
  });

  it('says so about anything else, showing the bracket as it was typed', () => {
    const brackets = ['[Weird]', '[]', '[Color0]', '[Color57]', '[Color01]', '[Color  3]', '[Red ]', '[=<5]', '[>1.2.3]', '[>]', '[>-]', '[>abc]', '[DBNum0]', '[DBNum5]', '[d]', '[hm]', '[y]'];
    for (const bracket of brackets) expect(formatTrouble(`${bracket}0`), bracket).toBe(unknown(bracket));
    expect(formatTrouble('0;[Weird]0')).toBe(unknown('[Weird]'));
    expect(problems(unknown('[Weird]'))).toEqual([]);
  });

  it('leaves a bracket in quotes or after a backslash alone, as text', () => {
    expect(['"[Weird]"0', '\\[0'].map(formatTrouble)).toEqual([null, null]);
  });

  it('still shows the number of a saved book that has such a format', () => {
    expect(show(5, '[Weird]0').text).toBe('5');
  });

  it('keeps its own sentence for a bracket that is never closed', () => {
    expect(formatTrouble('[Red 0')).toBe('There is a square bracket missing in this number format.');
  });

  it('accepts every format the app itself puts on a cell', () => {
    const shipped = [...FORMATS.flatMap((f) => f.num ?? []), ...Object.values(QUICK)];
    expect(shipped.filter((code) => formatTrouble(code) !== null)).toEqual([]);
  });
});
