/**
 * "One of these numbers is wrong." A table that adds up across and down, except for one number. Whoever checks a page at a bank does this by hand:
 * the wrong number is the only one whose row and column are both off.
 */
import type { Rich } from '~/core/exercise';
import { many, plain } from '~/core/fmt';
import { range, sum } from '~/core/num';
import { Rng } from '~/core/rng';
import { companyName, type Sector } from '~/drills/kit';

/** How the number went wrong: two digits the wrong way round, a finger on the next key, the line above copied down, or a total that misses a row. */
export type SlipId = 'swapped' | 'next-key' | 'line-above' | 'one-short';
export type Spot = readonly [row: number, col: number];
export interface Foot {
  seed: number;
  title: string;
  /** "in thousands of dollars" */
  unit: string;
  /** With the totals: the last row and the last column. */
  rows: string[];
  cols: string[];
  cells: number[][];
  at: Spot;
  /** What the wrong number should be. */
  right: number;
  slip: SlipId;
}

/** What the table is about. The rows of each are listed from large to small. */
const PAGES: readonly { title(name: string): string; unit: string; rows: readonly string[]; cols: readonly string[]; from: number; /** What kind of company would have this table. */ of?: Sector }[] = [
  { title: (n) => `${n}, sales by region`, unit: 'in millions of dollars', rows: ['South', 'West', 'Midwest', 'East', 'Abroad'], cols: ['Q1', 'Q2', 'Q3', 'Q4'], from: 90 },
  { title: (n) => `${n}, sales by product`, unit: 'in millions of dollars', rows: ['Pumps', 'Valves', 'Fittings', 'Meters', 'Repairs'], cols: ['Q1', 'Q2', 'Q3', 'Q4'], from: 120, of: 'industrial' },
  { title: () => 'Wells drilled, by county', unit: 'number of wells', rows: ['Midland', 'Martin', 'Howard', 'Reeves', 'Ward'], cols: ['Q1', 'Q2', 'Q3', 'Q4'], from: 60 },
  { title: (n) => `${n}, people by office`, unit: 'at the end of the year', rows: ['Houston', 'Dallas', 'Tulsa', 'Denver', 'Midland'], cols: ['Sales', 'Shop', 'Drivers', 'Admin'], from: 70, of: 'industrial' },
  { title: (n) => `${n}, capital spending`, unit: 'in thousands of dollars', rows: ['Machines', 'Trucks', 'Roofs', 'Software', 'Other'], cols: ['Q1', 'Q2', 'Q3', 'Q4'], from: 240, of: 'industrial' },
  { title: () => 'Fees by group', unit: 'in millions of dollars', rows: ['Energy', 'Industry', 'Health', 'Consumer', 'Software'], cols: ['Q1', 'Q2', 'Q3', 'Q4'], from: 80 },
  { title: (n) => `${n}, cost of the new plant`, unit: 'in thousands of dollars', rows: ['Building', 'Machines', 'Wiring', 'Permits', 'Repairs'], cols: ['Q1', 'Q2', 'Q3', 'Q4'], from: 300, of: 'industrial' },
];

const digits = (x: number): string[] => [...String(x)];
/** Keys that touch on a number pad, so a finger can land on the wrong one. */
const NEXT: Record<string, string> = { 0: '12', 1: '024', 2: '0135', 3: '26', 4: '157', 5: '2468', 6: '359', 7: '48', 8: '579', 9: '68' };

/** Every way a number can come out wrong by one kind of slip. */
function slips(x: number, how: SlipId, above: number | null, lastRow: number | null): number[] {
  const d = digits(x);
  if (how === 'swapped') return range(d.length - 1).filter((i) => d[i] !== d[i + 1] && !(i === 0 && d[1] === '0')).map((i) => Number([...d.slice(0, i), d[i + 1], d[i], ...d.slice(i + 2)].join('')));
  if (how === 'next-key') return d.flatMap((c, i) => [...NEXT[c]].filter((k) => !(i === 0 && k === '0')).map((k) => Number([...d.slice(0, i), k, ...d.slice(i + 1)].join(''))));
  if (how === 'line-above') return above == null || above === x ? [] : [above];
  return lastRow == null ? [] : [x - lastRow];
}

export function makeFoot(seed: number): Foot {
  const rng = new Rng(seed), page = rng.pick(PAGES), nr = page.rows.length, nc = page.cols.length;
  const shares = range(nr).map((i) => (1 - i * 0.16) * rng.float(0.85, 1.15)), season = range(nc).map(() => rng.float(0.8, 1.25));
  const body = shares.map((s) => season.map((q) => Math.max(11, Math.round(page.from * s * q * rng.float(0.85, 1.15)))));
  const withAcross = body.map((r) => [...r, sum(r)]), cells = [...withAcross, range(nc + 1).map((c) => sum(withAcross.map((r) => r[c])))];
  for (let turn = 0; ; turn++) {
    const at = rng.fork(`slip${turn}`), slip = at.weighted(['swapped', 'next-key', 'line-above', 'one-short'] as const, (k) => ({ swapped: 4, 'next-key': 3, 'line-above': 1.5, 'one-short': 1.5 })[k]);
    // A total that misses a row is a column total. Copying down happens inside the table. Fingers slip anywhere but in the corner.
    const row = slip === 'one-short' ? nr : at.int(slip === 'line-above' ? 1 : 0, slip === 'line-above' ? nr - 1 : nr), col = at.int(0, row === nr || slip === 'line-above' ? nc - 1 : nc);
    const right = cells[row][col], options = slips(right, slip, row > 0 && row < nr ? cells[row - 1][col] : null, row === nr ? cells[nr - 1][col] : null).filter((w) => w > 0 && w !== right);
    // Nine is the sign of two swapped digits, so nothing else may leave a gap that divides by nine.
    const wrong = options.filter((w) => slip === 'swapped' || (w - right) % 9 !== 0);
    if (!wrong.length) continue;
    const it = at.pick(wrong);
    return { seed, title: page.title(companyName(at, page.of)), unit: page.unit, rows: [...page.rows, 'Total'], cols: [...page.cols, nc === 4 && page.cols[0] === 'Q1' ? 'Year' : 'Total'], cells: cells.map((r, i) => r.map((x, j) => (i === row && j === col ? it : x))), at: [row, col], right, slip };
  }
}

const across = (f: Foot, r: number): number[] => f.cells[r].slice(0, -1);
const down = (f: Foot, c: number): number[] => f.cells.slice(0, -1).map((r) => r[c]);
/** What the parts add up to, less the total on the page. Zero when it ties. */
export const gapAcross = (f: Foot, r: number): number => sum(across(f, r)) - f.cells[r][f.cols.length - 1];
export const gapDown = (f: Foot, c: number): number => sum(down(f, c)) - f.cells[f.rows.length - 1][c];

const added = (xs: readonly number[], total: number): string => `${xs.map((x) => plain(x, 0)).join(' + ')} = ${plain(sum(xs), 0)}${sum(xs) === total ? '' : `, and the page says ${plain(total, 0)}`}`;

/** What to say when somebody picks a number that is fine. It says what they can now leave out, and no more. */
export function replyFoot(f: Foot, [r, c]: Spot): Rich {
  const row = gapAcross(f, r), col = gapDown(f, c), end = f.rows.length - 1, side = f.cols.length - 1;
  if (!row && !col) return `This one ties. Across: ${added(across(f, r), f.cells[r][side])}. The wrong number throws off its row and its column.`;
  return row ? `You have the right row: it is off by ${plain(Math.abs(row), 0)}. But this column adds up: ${added(down(f, c), f.cells[end][c])}.` : `You have the right column: it is off by ${plain(Math.abs(col), 0)}. But this row adds up: ${added(across(f, r), f.cells[r][side])}.`;
}

/** What happened, once it is found. */
export function afterFoot(f: Foot): { sums: Rich[]; how: Rich; trick: Rich } {
  const [r, c] = f.at, side = f.cols.length - 1, end = f.rows.length - 1, wrong = f.cells[r][c], off = Math.abs(wrong - f.right), w = plain(wrong, 0), n = plain(f.right, 0);
  const last = sum(across(f, r).map((x) => x % 10)) % 10 !== f.cells[r][side] % 10;
  const how: Record<SlipId, Rich> = {
    swapped: `The gap is ${plain(off, 0)}, which divides by nine. That is what two swapped digits leave behind, always: ${n} was typed as ${w}.`,
    'next-key': `The gap is ${plain(off, 0)}. It does not divide by nine, so no digits were swapped. ${n} became ${w} because a finger landed on the key next door.`,
    'line-above': `${w} is the number on the line above, in ${f.rows[r - 1]}. Somebody copied it down one line too far.`,
    'one-short': `The gap is ${plain(off, 0)}, and that is a number in the same column: the line for ${f.rows[end - 1]}. The total stops one row too early. In a spreadsheet, that is a sum whose range was not stretched when a line was added.`,
  };
  return {
    sums: [`Across: ${added(across(f, r), f.cells[r][side])}.`, `Down: ${added(down(f, c), f.cells[end][c])}.`],
    how: how[f.slip],
    trick: last ? 'A quick way to look: add only the last digits. When the last digit of that sum is not the last digit of the total, the line is wrong, and you never had to add the rest.' : 'Adding only the last digits is quick, and here it would have missed it: the last digit still fits. When every line passes that test and something is still off, add the tens as well.',
  };
}

/** 1 for finding it at once. A number that was fine costs a quarter, and a wrong correction a tenth. */
export const scoreFoot = (wrong: number, tries: number): number => Math.max(0.2, 1 - 0.25 * wrong - 0.1 * tries);
/** "2 numbers that were fine" for the line at the end. */
export const missesFoot = (wrong: number): string => (wrong ? `after ${many(wrong, 'number')} that ${wrong === 1 ? 'was' : 'were'} fine` : 'at the first try');
