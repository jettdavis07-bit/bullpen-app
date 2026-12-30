/** Number formats by their everyday names, and one more or one fewer decimal in any of them. */
import { NUM } from '~/sheet/engine';

/** What the format button offers. The samples show what each one does to 1234.5, or to a number that suits it. */
export const FORMATS: readonly { id: string; name: string; num: string | undefined; sample: number }[] = [
  { id: 'general', name: 'General', num: undefined, sample: 1234.5 },
  { id: 'number', name: 'Number', num: NUM.number, sample: 1234.5 },
  { id: 'money', name: 'Dollars', num: '$#,##0.0_);($#,##0.0)', sample: 1234.5 },
  { id: 'percent', name: 'Percent', num: NUM.percent, sample: 0.125 },
  { id: 'multiple', name: 'Multiple', num: NUM.multiple, sample: 8.5 },
  { id: 'price', name: 'Per share', num: NUM.price, sample: 42.5 },
  { id: 'whole', name: 'Whole number', num: NUM.whole, sample: 1234 },
  { id: 'year', name: 'Year', num: '0', sample: 2027 },
  { id: 'date', name: 'Date', num: NUM.date, sample: 46418 },
  { id: 'text', name: 'Text', num: '@', sample: 1234.5 },
];

/** What Ctrl and Shift with a number key give in Excel. */
export const QUICK = {
  number: '#,##0.00', time: 'h:mm AM/PM', date: 'd-mmm-yy', currency: '$#,##0.00_);[Red]($#,##0.00)', percent: '0%', scientific: '0.00E+00',
  comma: '_(* #,##0.00_);_(* (#,##0.00);_(* "-"??_);_(@_)',
} as const;

const QUICK_NAMES: Record<keyof typeof QUICK, string> = { number: 'Number', time: 'Time', date: 'Date', currency: 'Dollars', percent: 'Percent', scientific: 'Scientific', comma: 'Commas' };
/** What a format is called on the button. */
export const formatName = (num: string | undefined): string => FORMATS.find((f) => f.num === num)?.name ?? (Object.keys(QUICK) as (keyof typeof QUICK)[]).filter((k) => QUICK[k] === num).map((k) => QUICK_NAMES[k])[0] ?? 'Custom';

/** The parts of a format that are shown as they are: words in quotes, a character after a backslash, _ or *, and colors in square brackets. */
const FIXED = /"[^"]*"|\\.|_.|\*.|\[[^\]]*\]/g;
const DIGITS = /[0#?](?:[0#?,]*[0#?])?(\.[0#?]*)?/;

/**
 * A format with one decimal more or fewer in each of its parts. Dates and text come back as they are. For General, `shown` is the number as the cell shows it,
 * because Excel counts on from there: 1.25 becomes 1.250.
 */
export function withDecimals(num: string | undefined, by: 1 | -1, shown = ''): string | undefined {
  if (!num || /^general$/i.test(num)) {
    const places = /\.(\d+)/.exec(shown)?.[1].length ?? 0, next = Math.max(0, places + by);
    return next ? `0.${'0'.repeat(next)}` : '0';
  }
  // Swaps what is fixed for characters no format uses, so that a 0 inside quotes stays out of it.
  const kept: string[] = [], bare = num.replace(FIXED, (m) => { kept.push(m); return '\u0001'; });
  if (/[dmyhs@]/i.test(bare)) return num;
  let i = 0;
  return bare.split(';').map((part) => part.replace(DIGITS, (run, point: string | undefined) => {
    if (by > 0) return point === undefined ? `${run}.0` : `${run}0`;
    if (point === undefined) return run;
    return point.length <= 2 ? run.slice(0, run.length - point.length) : run.slice(0, -1);
  })).join(';').replace(/\u0001/g, () => kept[i++]);
}
