/**
 * The missions of the keyboard trainer: a small sheet, something to do on it, and the shortest way there.
 *
 * `goal` looks at the grid after every key. `way` is written in commands, so that Windows and a Mac each get their own keys, and `{fill-right}` in a text turns
 * into the keys of that command. test/keys walks every one of them.
 */
import type { Rich } from '~/core/exercise';
import { Rng } from '~/core/rng';
import { now } from '~/core/time';
import { a1, Book, cellAt, LAST_COL, LAST_ROW, ref, type BookData, type Look, type Ref, type SheetData, type Value } from '~/sheet/engine';
import { NUM } from '~/sheet/engine/write';
import type { CommandId } from '~/sheet/ui/commands';
import type { SheetState } from '~/sheet/ui/state';

/** A command, some typing, a letter from a short list and Enter, or what is typed into a window and Enter. */
export type Step = CommandId | { type: string } | { pick: string } | { window: string };
export interface Slip { when(s: SheetState): boolean; say: Rich }
export interface Chapter { id: string; name: string; about: string }
export interface Mission {
  id: string;
  chapter: string;
  title: string;
  say: Rich;
  /** What it teaches, shown beside the sheet from the start. */
  keys: readonly CommandId[];
  /** For a way of working that is no single key. */
  tip?: Rich;
  /** Mistakes worth a sentence. The first one that fits is shown. */
  slips?: readonly Slip[];
  /** The cell they start in. */
  from: string;
  book(): BookData;
  /** The blocks whose contents may change. Everything else that was there at the start has to stay, unless this says "anything". */
  changes?: string;
  goal(s: SheetState): boolean;
  way: readonly Step[];
  /** What to remember, once it is done. */
  after: Rich;
}

// ------------------------------------------------------------------------------------------------ writing a page

const LOOKS = {
  title: { bold: true }, sub: { italic: true, ink: 'grey' }, head: { bold: true, ink: 'white', fill: 'navy', align: 'right' }, headLeft: { bold: true, ink: 'white', fill: 'navy' }, section: { bold: true, fill: 'blue' }, bold: { bold: true },
  num: { num: NUM.number }, typed: { num: NUM.number, ink: 'blue' }, total: { num: NUM.number, bold: true, top: 'thin' }, pct: { num: NUM.percent }, typedPct: { num: NUM.percent, ink: 'blue' }, x: { num: NUM.multiple }, price: { num: '#,##0.00' }, typedPrice: { num: '#,##0.00', ink: 'blue' },
  whole: { num: '#,##0' }, typedWhole: { num: '#,##0', ink: 'blue' }, date: { num: 'm/d/yyyy' }, right: { align: 'right' }, input: { ink: 'blue' },
} as const satisfies Record<string, Look>;
type LookName = keyof typeof LOOKS;
type Typed = string | number | null;
/** What is in a cell, alone or with its look. */
type Put = Typed | readonly [Typed, LookName];
const NAMES = Object.keys(LOOKS) as LookName[];

function page(name: string, rows: readonly (readonly Put[])[], o: Omit<SheetData, 'name' | 'cells' | 'looks'> = {}, change: Readonly<Record<string, Put>> = {}): SheetData {
  const cells: SheetData['cells'] = {}, put = (at: string, x: Put) => { const [typed, look] = Array.isArray(x) ? (x as readonly [Typed, LookName]) : [x as Typed, undefined]; if (typed === null && !look) delete cells[at]; else cells[at] = look ? [typed, NAMES.indexOf(look)] : [typed]; };
  rows.forEach((row, r) => row.forEach((x, c) => { if (x !== null) put(a1({ sheet: '', row: r, col: c }), x); }));
  for (const [at, x] of Object.entries(change)) put(at, x);
  return { name, cells, looks: NAMES.map((n) => ({ ...LOOKS[n] })), ...o };
}
const book = (...sheets: SheetData[]): BookData => ({ v: 1, sheets });

// ------------------------------------------------------------------------------------------------ the pages

const YEARS = ['2026A', '2027E', '2028E', '2029E', '2030E', '2031E'], COLS = ['B', 'C', 'D', 'E', 'F', 'G'];
/** Five years of a made-up kayak maker, in B to G. Rows 5 to 16 are the income statement and rows 19 to 24 what it assumes. */
function income(change: Readonly<Record<string, Put>> = {}): SheetData {
  const across = (look: LookName, first: Typed, ahead: (c: string, before: string) => Typed, firstLook = look): Put[] => COLS.map((c, i) => (i ? [ahead(c, COLS[i - 1]), look] : [first, firstLook]));
  const assumed = (xs: readonly number[]): Put[] => [null, ...xs.map((x): Put => [x, 'typedPct'])];
  return page('Model', [
    [['Reedhollow Kayaks: income statement', 'title']],
    [['$ in millions', 'sub']],
    [],
    [['Year ending in', 'headLeft'], ...YEARS.map((y): Put => [y, 'head'])],
    ['Revenue', ...across('num', 84, (c, b) => `=${b}5*(1+${c}19)`, 'typed')],
    ['Cost of goods sold', ...across('num', 46.2, (c) => `=${c}5*${c}20`, 'typed')],
    [['Gross profit', 'bold'], ...across('total', '=B5-B6', (c) => `=${c}5-${c}6`)],
    ['Selling costs', ...across('num', 11.8, (c) => `=${c}5*${c}21`, 'typed')],
    ['Office and staff', ...across('num', 7.5, (c) => `=${c}5*${c}22`, 'typed')],
    [['EBITDA', 'bold'], ...across('total', '=B7-B8-B9', (c) => `=${c}7-${c}8-${c}9`)],
    ['Depreciation', ...across('num', 2.9, (c) => `=${c}5*${c}23`, 'typed')],
    [['EBIT', 'bold'], ...across('total', '=B10-B11', (c) => `=${c}10-${c}11`)],
    ['Interest', ...COLS.map((): Put => [1.2, 'typed'])],
    ['Income before tax', ...across('num', '=B12-B13', (c) => `=${c}12-${c}13`)],
    ['Taxes', ...across('num', '=B14*$B$24', (c) => `=${c}14*$B$24`)],
    [['Net income', 'bold'], ...across('total', '=B14-B15', (c) => `=${c}14-${c}15`)],
    [],
    [['What we assume', 'section'], ...COLS.map((): Put => [null, 'section'])],
    ['Revenue growth', ...assumed([0.06, 0.06, 0.05, 0.05, 0.04])],
    ['Cost of goods sold, share of revenue', ...assumed([0.55, 0.545, 0.545, 0.54, 0.54])],
    ['Selling costs, share of revenue', ...assumed([0.14, 0.14, 0.14, 0.135, 0.135])],
    ['Office and staff, share of revenue', ...assumed([0.09, 0.09, 0.085, 0.085, 0.085])],
    ['Depreciation, share of revenue', ...assumed([0.035, 0.035, 0.035, 0.035, 0.035])],
    ['Tax rate', [0.25, 'typedPct']],
  ], { widths: { A: 34 }, freeze: 'B5' }, change);
}

const WEEKS = 104, FIRST = 4, LAST = FIRST + WEEKS - 1;
/** The day of a date as a spreadsheet counts it. */
const serial = (y: number, m: number, d: number): number => Date.UTC(y, m - 1, d) / 86_400_000 + 25_569;
/** Two years of weekly prices in rows 4 to 107: the date, the price and the shares traded. */
function prices(o: { freeze?: string; value?: boolean } = {}): SheetData {
  const rng = new Rng('weekly prices'), rows: Put[][] = [];
  let p = 24.1;
  for (let i = 0; i < WEEKS; i++) {
    p = Math.max(9, p * (1 + rng.normal(0.002, 0.03)));
    rows.push([[serial(2025, 1, 3) + 7 * i, 'date'], [Math.round(p * 100) / 100, 'typedPrice'], [rng.int(90, 460) * 1000, 'typedWhole'], ...(o.value && !i ? [[`=B${FIRST}*C${FIRST}`, 'whole'] as Put] : [])]);
  }
  return page('Prices', [[['Reedhollow Kayaks: weekly closing prices', 'title']], [], [['Week ending', 'headLeft'], ['Price', 'head'], ['Shares traded', 'head'], ...(o.value ? [['Value traded', 'head'] as Put] : [])], ...rows, ...(o.value ? [[], [['Shares traded on all exchanges.', 'sub'] as Put]] : [])], { widths: { A: 14, B: 12, C: 15, ...(o.value ? { D: 15 } : {}) }, ...(o.freeze ? { freeze: o.freeze } : {}) });
}

const PEERS: readonly (readonly [name: string, price: number, shares: number, debt: number, ebitda: number])[] = [
  ['Alder Bay Paddles', 31.4, 42, 210, 148], ['Cinder Trail Boots', 18.25, 95, 340, 221], ['Dunlin Tents', 44.1, 27, -60, 119], ['Fernwake Canoes', 12.8, 61, 155, 96], ['Glimmer Lake Oars', 27.35, 38, 90, 131],
  ['Hazelrow Packs', 52.6, 74, 480, 398], ['Kittiwake Rope', 9.9, 110, 265, 142], ['Longshore Life Vests', 36.75, 33, -25, 127], ['Millrace Cycles', 21.5, 88, 410, 236],
];
/** Nine made-up companies in rows 4 to 12, A to G, and the median in row 14. */
const comps = (change: Readonly<Record<string, Put>> = {}): SheetData => page('Comps', [
  [['Outdoor companies', 'title']],
  [],
  [['Company', 'headLeft'], ...['Share price', 'Shares', 'Net debt', 'Enterprise value', 'EBITDA', 'EV / EBITDA'].map((h): Put => [h, 'head'])],
  ...PEERS.map(([name, price, shares, debt, ebitda], i): Put[] => { const r = i + 4; return [name, [price, 'typedPrice'], [shares, 'typed'], [debt, 'typed'], [`=B${r}*C${r}+D${r}`, 'num'], [ebitda, 'typed'], [`=E${r}/F${r}`, 'x']]; }),
  [],
  [['Median', 'bold'], null, null, null, null, null, ['=MEDIAN(G4:G12)', 'x']],
], { widths: { A: 24, B: 12, C: 10, D: 11, E: 17, F: 10, G: 13 } }, change);

const COSTS: readonly (readonly [string, number])[] = [['Resin and foam', 14.2], ['Paddles and hardware', 6.8], ['Wages in the plant', 12.9], ['Power and heat', 2.1], ['Freight in', 3.7], ['Rent of the plant', 4.4]];
/** Six costs in rows 4 to 9 and their total in row 10. */
const costs = (change: Readonly<Record<string, Put>> = {}, o: Parameters<typeof page>[2] = {}): SheetData => page('Costs', [
  [['Reedhollow Kayaks: cost of goods sold, 2026', 'title']],
  [],
  [['$ in millions', 'headLeft'], ['2026A', 'head']],
  ...COSTS.map(([name, x]): Put[] => [name, [x, 'typed']]),
  [['Cost of goods sold', 'bold'], ['=SUM(B4:B9)', 'total']],
], { widths: { A: 30, B: 12 }, ...o }, change);

// ------------------------------------------------------------------------------------------------ what a goal can ask

const cellOf = (s: SheetState, at: string): Ref => ref(at, s.book.sheets()[0]);
const val = (s: SheetState, at: string): Value => s.book.value(cellOf(s, at));
const near = (v: Value, x: number): boolean => typeof v === 'number' && Math.abs(v - x) < 1e-9 * Math.max(1, Math.abs(x));
const worked = (s: SheetState, at: string): boolean => !!s.book.formula(cellOf(s, at));
const empty = (s: SheetState, at: string): boolean => s.book.typed(cellOf(s, at)) === '';
const look = (s: SheetState, at: string): Look => s.book.look(cellOf(s, at));
const stands = (s: SheetState, at: string): boolean => a1(s.at, { sheet: true }) === a1(cellOf(s, at), { sheet: true });
const chosen = (s: SheetState, block: string): boolean => a1(s.range) === block && !s.typing;
/** "B5:D6" as every address in it. */
function cells(block: string): string[] {
  const [from, to = from] = block.split(':').map((x) => cellAt(x)!), out: string[] = [];
  for (let row = from.row; row <= to.row; row++) for (let col = from.col; col <= to.col; col++) out.push(a1({ sheet: '', row, col }));
  return out;
}
const all = (block: string, f: (at: string) => boolean): boolean => cells(block).every(f);
const times = (id: CommandId, n: number): CommandId[] => new Array<CommandId>(n).fill(id);
const type = (text: string): Step => ({ type: text });

/** The selection runs to the end of the sheet. This page fills only what is in use, but Excel fills all of it. */
const ranOff = (s: SheetState): boolean => s.block.span === 'cells' && (s.range.right === LAST_COL || s.range.bottom === LAST_ROW);
const typedIn = (at: string, right: number): Slip => ({ when: (s) => !worked(s, at) && near(val(s, at), right), say: 'The number is right, but it is typed in. When something above it changes, it will not. Write a formula.' });
const tooFar = (at: string): Slip => ({ when: (s) => ranOff(s) && !empty(s, at), say: 'This ran to the last column of the sheet, because the cells beside it were empty. In Excel that fills sixteen thousand cells. Undo it with {undo} and select only as far as the page goes.' });

export const chapters: readonly Chapter[] = [
  { id: 'move', name: 'Get around', about: 'A model is mostly a place to walk through. Long walks take one key.' },
  { id: 'select', name: 'Select', about: 'Whatever you do to cells, you select them first.' },
  { id: 'type', name: 'Write formulas', about: 'Point with the arrows, hold a cell still, and write a row once.' },
  { id: 'copy', name: 'Copy a part of a cell', about: 'A cell has a formula, a number and a look. Each can travel alone.' },
  { id: 'look', name: 'Make it look right', about: 'The keys behind Alt walk through the ribbon one letter at a time.' },
  { id: 'rows', name: 'Rows and columns', about: 'Make room, take it away, fold it up.' },
  { id: 'check', name: 'Check somebody’s work', about: 'Find where a number comes from, and the one that does not belong.' },
  { id: 'whole', name: 'All of it at once', about: 'Longer ones, the way they come up at a desk.' },
];

export const missions: readonly Mission[] = [
  // ------------------------------------------------------------------------------------------------ get around
  {
    id: 'edge', chapter: 'move', title: 'The last price', say: 'Two years of weekly prices. Go to the last one in the Price column.', keys: ['edge-down'], from: 'B4', book: () => book(prices({ freeze: 'B4' })),
    goal: (s) => stands(s, `B${LAST}`), way: ['edge-down'],
    slips: [{ when: (s) => s.at.row === LAST - 1 && s.at.col !== 1, say: 'This is the last week. The price is in column B.' }],
    after: 'Ctrl with an arrow runs to the edge of the numbers. It stops in front of an empty cell, so it also finds the gap in a column that should have none.',
  },
  {
    id: 'corner', chapter: 'move', title: 'The far corner', say: 'Go to net income in 2031.', keys: ['edge-down', 'edge-right'], from: 'A5', book: () => book(income()),
    goal: (s) => stands(s, 'G16'), way: ['edge-down', 'edge-right'],
    after: 'Down the names and then across is the usual way to any total. It takes two keys however long the page is.',
  },
  {
    id: 'home', chapter: 'move', title: 'Back to the top', say: 'You are ninety rows down. Go back to the first price.', keys: ['sheet-start'], from: 'C95', book: () => book(prices({ freeze: 'B4' })),
    goal: (s) => stands(s, 'B4'), way: ['sheet-start'],
    after: 'The headings on this page are frozen, so {sheet-start} goes to the first cell under them. On a page without frozen headings it goes to A1. People leave every sheet there before they send a file.',
  },
  {
    id: 'address', chapter: 'move', title: 'Straight to a cell', say: 'Dana asks what is in C61. Go there without counting rows.', keys: ['go-to'], from: 'B4', book: () => book(prices({ freeze: 'B4' })),
    goal: (s) => stands(s, 'C61'), way: ['go-to', { window: 'C61' }],
    after: 'The box also takes a block, such as `B4:C107`, or the name of a cell. Pressing {go-to} and Enter after that brings you back to where you were.',
  },
  {
    id: 'source', chapter: 'move', title: 'Where it comes from', say: 'This cell gets its tax rate from another sheet. Go to the cell it reads.', keys: ['go-to-sources'], from: 'B5',
    book: () => book(
      page('Model', [[['Reedhollow Kayaks: taxes', 'title']], [], [['Year ending in', 'headLeft'], ['2026A', 'head']], ['Income before tax', [14.4, 'typed']], ['Tax rate', ['=Inputs!B9', 'pct']], ['Taxes', ['=B4*B5', 'num']]], { widths: { A: 26, B: 12 } }),
      page('Inputs', [[['What we assume', 'title']], [], [['', 'headLeft'], ['2026A', 'head']], ['Revenue growth', [0.06, 'typedPct']], ['Gross margin', [0.45, 'typedPct']], ['Selling costs, share of revenue', [0.14, 'typedPct']], ['Office and staff, share of revenue', [0.09, 'typedPct']], ['Interest rate', [0.07, 'typedPct']], ['Tax rate', [0.25, 'typedPct']]], { widths: { A: 34, B: 12 } }),
    ),
    goal: (s) => s.sheet === 'Inputs' && a1(s.at) === 'B9', way: ['go-to-sources'],
    after: '{go-to-sources} follows a formula to what it reads, even on another sheet. {go-to} and Enter brings you back. This pair is how people read a model they have never seen.',
  },

  // ------------------------------------------------------------------------------------------------ select
  {
    id: 'line', chapter: 'select', title: 'One line of numbers', say: 'Select revenue for all six years.', keys: ['select-edge-right'], from: 'B5', book: () => book(income()),
    goal: (s) => chosen(s, 'B5:G5'), way: ['select-edge-right'],
    slips: [{ when: (s) => s.block.span === 'rows', say: 'That is the whole row, to the last column of the sheet. You want the six years.' }, { when: (s) => chosen(s, 'A5:G5'), say: 'The name of the line is in there too. Start at the first number.' }],
    after: 'Shift means select. Whatever a key does by itself, it does the same with Shift and takes the cells along.',
  },
  {
    id: 'numbers', chapter: 'select', title: 'Only the numbers', say: 'Select the numbers of all nine companies, from the first share price to the last multiple. Leave out the names, the headings and the median.', keys: ['select-edge-down', 'select-edge-right'], from: 'B4', book: () => book(comps()),
    goal: (s) => chosen(s, 'B4:G12'), way: ['select-edge-down', 'select-edge-right'],
    slips: [{ when: (s) => chosen(s, 'A3:G12'), say: 'That is the whole table, with its names and headings. Go back to B4 and run to the edges from there.' }, { when: (s) => s.block.span === 'cells' && s.range.bottom >= 13 && s.range.right > 1, say: 'The median came along. Go back to B4, and go down first and then across.' }],
    after: 'Two presses for fifty-four cells. The bar at the bottom of the grid now shows their average, count and sum, which is a quick check of any column.',
  },
  {
    id: 'block', chapter: 'select', title: 'The whole table', say: 'Select the table of companies with its names and headings.', keys: ['select-all'], from: 'D8', book: () => book(comps()),
    goal: (s) => chosen(s, 'A3:G12'), way: ['select-all'],
    slips: [{ when: (s) => s.block.span === 'all', say: 'That is the whole sheet. Press an arrow to let go, go back into the table, and press {select-all} once.' }],
    after: '{select-all} takes the block of filled cells around you. An empty row ends a block, which is why the median stayed out. Press it twice and you have the whole sheet.',
  },
  {
    id: 'columns', chapter: 'select', title: 'Whole columns', say: 'Select all of columns E and F, from the top of the sheet to the bottom.', keys: ['select-column', 'select-right'], from: 'E6', book: () => book(comps()),
    goal: (s) => s.block.span === 'cols' && s.range.left === 4 && s.range.right === 5, way: ['select-column', 'select-right'],
    after: '{select-column} takes the column and {select-row} takes the row. Rows and columns are selected like this before they are inserted, deleted or folded.',
  },

  // ------------------------------------------------------------------------------------------------ write formulas
  {
    id: 'point', chapter: 'type', title: 'Point at the cells', say: 'Gross profit is revenue less cost of goods sold. Write it for 2026 in the cell you are in.', keys: ['up', 'enter'], tip: 'Type `=` and walk to a cell with the arrows. Its address appears in the formula. Type `-` and walk to the next one.', from: 'B7', book: () => book(income({ B7: [null, 'total'] })),
    changes: 'B7', goal: (s) => worked(s, 'B7') && near(val(s, 'B7'), 37.8), way: [type('='), 'up', 'up', type('-'), 'up', 'enter'],
    slips: [typedIn('B7', 37.8), { when: (s) => near(val(s, 'B7'), -37.8), say: 'That is the cost less the revenue. It has to be the other way round.' }],
    after: 'Pointing is safer than typing addresses, because you see the cell you are taking. Everything under it on the page came back to life when the formula went in.',
  },
  {
    id: 'sum', chapter: 'type', title: 'Add it up', say: 'Add up the six costs.', keys: ['sum'], from: 'B10', book: () => book(costs({ B10: [null, 'total'] })),
    changes: 'B10', goal: (s) => worked(s, 'B10') && near(val(s, 'B10'), 44.1), way: ['sum', 'enter'],
    slips: [typedIn('B10', 44.1), { when: (s) => worked(s, 'B10'), say: 'This leaves something out. The sum should reach from B4 to B9.' }],
    after: 'Look at the range before you press Enter. The guess stops at the first gap, and a sum that is one row short is the most common mistake in any model.',
  },
  {
    id: 'part', chapter: 'type', title: 'Change a part of a formula', say: 'Revenue grows by 4% in this formula. It should be 4.5%. Change it without typing it all again.', keys: ['edit'], from: 'C5', book: () => book(income({ C5: ['=B5*1.04', 'num'] })),
    changes: 'C5', goal: (s) => worked(s, 'C5') && near(val(s, 'C5'), 84 * 1.045), way: ['edit', type('5'), 'enter'],
    slips: [typedIn('C5', 84 * 1.045)],
    after: '{edit} puts you at the end of what is in the cell. A growth rate does not belong inside a formula, though. On a real page it sits in a blue cell of its own, where somebody can find it.',
  },
  {
    id: 'hold', chapter: 'type', title: 'Hold a cell still', say: 'Work out the tax for 2026 so that the formula can be copied to the other years. The tax rate in B2 has to stay B2 when the formula moves.', keys: ['dollars'], tip: 'Press {dollars} right after the address you want to hold.', from: 'B6',
    book: () => book(page('Model', [[['Reedhollow Kayaks: taxes', 'title']], ['Tax rate', [0.25, 'typedPct']], [], [['Year ending in', 'headLeft'], ...YEARS.map((y): Put => [y, 'head'])], ['Income before tax', ...[14.4, 15.6, 17.1, 18.8, 20.2, 21.6].map((x): Put => [x, 'typed'])], ['Taxes', ...COLS.map((): Put => [null, 'num'])]], { widths: { A: 26 } })),
    changes: 'B6', goal: (s) => { const f = s.book.formula(cellOf(s, 'B6'))?.text ?? ''; return near(val(s, 'B6'), 3.6) && /\$B\$?2(?!\d)/i.test(f) && !/B\$?5.*\$B\$?5|\$B\$?5/i.test(f); },
    way: [type('='), 'up', type('*b2'), 'dollars', 'enter'],
    slips: [
      typedIn('B6', 3.6),
      { when: (s) => worked(s, 'B6') && near(val(s, 'B6'), 3.6) && !/\$B\$?2/i.test(s.book.formula(cellOf(s, 'B6'))!.text), say: 'The tax is right, but one cell further this formula would read C2, and that is empty. Open it with {edit}, go to B2 and press {dollars}.' },
      { when: (s) => worked(s, 'B6') && near(val(s, 'B6'), 3.6), say: 'Now both cells are held. Income before tax has to move along with the years.' },
    ],
    after: '{dollars} goes round four kinds: `$B$2` holds both, `B$2` only the row, `$B2` only the column, and then nothing. Most mistakes in a copied row are a dollar sign that is missing.',
  },
  {
    id: 'across', chapter: 'type', title: 'Copy a formula across', say: 'The gross profit formula for 2026 is right. Copy it to the five years beside it.', keys: ['select-right', 'fill-right'], from: 'B7', book: () => book(income({ C7: [null, 'total'], D7: [null, 'total'], E7: [null, 'total'], F7: [null, 'total'], G7: [null, 'total'] })),
    changes: 'C7:G7', goal: (s) => all('C7:G7', (at) => worked(s, at) && near(val(s, at), Number(val(s, at.replace('7', '5'))) - Number(val(s, at.replace('7', '6'))))) && empty(s, 'H7') && !ranOff(s), way: [...times('select-right', 5), 'fill-right'],
    slips: [tooFar('C7')],
    after: '{fill-right} copies the first cell of the selection into the rest, to the right. One formula per row is a rule at every bank: whoever checks it reads one cell and knows the line.',
  },
  {
    id: 'down', chapter: 'type', title: 'A hundred rows down', say: 'The value traded in D4 is right. Copy it down to the last week without holding an arrow key.', keys: ['edge-down', 'select-edge-up', 'fill-down'], tip: 'The column beside it knows how long the page is. Run down there, step back, and select upward.', from: 'D4', book: () => book(prices({ freeze: 'B4', value: true })),
    changes: 'D5:D107', goal: (s) => worked(s, `D${LAST}`) && empty(s, `D${LAST + 1}`) && all(`D${FIRST}:D${LAST}`, (at) => near(val(s, at), Number(val(s, at.replace('D', 'B'))) * Number(val(s, at.replace('D', 'C'))))) && !ranOff(s), way: ['left', 'edge-down', 'right', 'select-edge-up', 'fill-down'],
    slips: [{ when: (s) => ranOff(s) && !empty(s, `D${FIRST + 1}`), say: 'This ran to the bottom of the sheet, because the cells below were empty. In Excel that fills a million rows. Undo it with {undo} and borrow the edge of column C.' }, { when: (s) => !empty(s, `D${LAST + 1}`), say: 'This went on past the last week. Undo it with {undo} and stop where column C stops.' }],
    after: 'Five keys, and it would be five for ten thousand rows. Remember the trick more than the keys: an empty column has no edge, so you borrow the edge of its neighbor.',
  },
  {
    id: 'everywhere', chapter: 'type', title: 'The same in every cell', say: 'Growth is 6% in all five years. Type it once.', keys: ['select-right', 'fill-selection'], from: 'C19', book: () => book(income({ C19: [null, 'typedPct'], D19: [null, 'typedPct'], E19: [null, 'typedPct'], F19: [null, 'typedPct'], G19: [null, 'typedPct'] })),
    changes: 'C19:G19', goal: (s) => all('C19:G19', (at) => near(val(s, at), 0.06)) && empty(s, 'H19') && !ranOff(s), way: [...times('select-right', 4), type('6'), 'fill-selection'],
    slips: [tooFar('C19'), { when: (s) => near(val(s, 'C19'), 0.06) && empty(s, 'D19'), say: 'Only the first year has it. Select all five before you type, and finish with {fill-selection} in place of Enter.' }],
    after: 'Select first, type once, and {fill-selection} puts it in all of them. It works for formulas too, and their addresses move along. The cells were percentages already, which is why a 6 was enough.',
  },
  {
    id: 'again', chapter: 'type', title: 'Do that again', say: 'There are three totals on this page: Texas, Colorado and all shops. Each needs a line above its number. You are on the first.', keys: ['line-above', 'repeat'], from: 'B7',
    book: () => book(page('Shops', [[['Reedhollow Kayaks: sales by shop', 'title']], [], [['$ in millions', 'headLeft'], ['2026A', 'head']], ['Houston', [21.4, 'typed']], ['Austin', [17.9, 'typed']], ['Galveston', [8.8, 'typed']], [['Texas', 'bold'], ['=SUM(B4:B6)', 'num']], [], ['Denver', [19.6, 'typed']], ['Salida', [16.3, 'typed']], [['Colorado', 'bold'], ['=SUM(B9:B10)', 'num']], [], [['All shops', 'bold'], ['=B7+B11', 'num']]], { widths: { A: 26, B: 12 } })),
    goal: (s) => ['B7', 'B11', 'B13'].every((at) => look(s, at).top === 'thin') && !look(s, 'B9').top, way: ['line-above', ...times('edge-down', 2), 'repeat', 'edge-down', 'repeat'],
    slips: [{ when: (s) => !!look(s, 'B7').bottom && !look(s, 'B7').top, say: 'This line is below the number. A total has it above, because it closes what was added up.' }, { when: (s) => !!look(s, 'B9').top, say: 'Denver is a shop and no total. Undo that one with {undo}.' }],
    after: '{repeat} does the last thing once more. After a long walk through the ribbon it saves the whole walk. While you are typing a formula the same key sets dollar signs.',
  },
  {
    id: 'date', chapter: 'type', title: 'As of today', say: 'Put today’s date beside “Prices as of”.', keys: ['today'], from: 'B2', book: () => book(comps({ A2: 'Prices as of', B2: [null, 'date'] })),
    changes: 'B2', goal: (s) => { const d = new Date(now()); return !worked(s, 'B2') && near(val(s, 'B2'), serial(d.getFullYear(), d.getMonth() + 1, d.getDate())); }, way: ['today', 'enter'],
    slips: [{ when: (s) => worked(s, 'B2'), say: 'This is a formula, and tomorrow it shows another day. Put in the date itself with {today}.' }],
    after: 'This is a typed date, and it stays what it is. `=TODAY()` would move on tomorrow, and then nobody knows which day the prices are from.',
  },

  // ------------------------------------------------------------------------------------------------ copy a part
  {
    id: 'values', chapter: 'copy', title: 'The number without the formula', say: 'This average moves whenever a price changes. Dana wants it to stay as it is now. Turn the formula into its number, in the same cell.', keys: ['copy', 'paste-values'], from: 'B9',
    book: () => book(page('Prices', [[['Reedhollow Kayaks: last five closes', 'title']], [], [['Day', 'headLeft'], ['Price', 'head']], ['Monday', [26.1, 'typedPrice']], ['Tuesday', [26.4, 'typedPrice']], ['Wednesday', [25.9, 'typedPrice']], ['Thursday', [26.8, 'typedPrice']], ['Friday', [27.3, 'typedPrice']], [['Average', 'bold'], ['=AVERAGE(B4:B8)', 'price']]], { widths: { A: 26, B: 12 } })),
    changes: 'B9', goal: (s) => !worked(s, 'B9') && near(val(s, 'B9'), 26.5), way: ['copy', 'paste-values'],
    after: 'Newer versions of Excel have Ctrl+Shift+V for this. Older ones do not, and there you press Alt, H, V, V. Learn both, because you do not choose the version at work.',
  },
  {
    id: 'looks', chapter: 'copy', title: 'Make it look like the other one', say: 'The two tables should look the same, and the lower one is bare. Give it the looks of the upper one and leave its numbers alone.', keys: ['select-all', 'copy', 'paste-formats'], from: 'A3',
    book: () => book(page('Shops', [[['Reedhollow Kayaks: sales by shop, $ in millions', 'title']], [], [['Texas', 'headLeft'], ['2025A', 'head'], ['2026A', 'head']], ['Houston', [20.2, 'typed'], [21.4, 'typed']], ['Austin', [15.7, 'typed'], [17.9, 'typed']], [['Total', 'bold'], ['=B4+B5', 'total'], ['=C4+C5', 'total']], [], [], ['Colorado', '2025A', '2026A'], ['Denver', 18.1, 19.6], ['Salida', 15.05, 16.3], ['Total', '=B10+B11', '=C10+C11']], { widths: { A: 26, B: 12, C: 12 } })),
    goal: (s) => all('A9:C12', (at) => { const up = at.replace(/\d+/, (n) => String(Number(n) - 6)); return JSON.stringify(look(s, at)) === JSON.stringify(look(s, up)); }) && near(val(s, 'B10'), 18.1) && worked(s, 'C12') && val(s, 'A9') === 'Colorado', way: ['select-all', 'copy', ...times('edge-down', 2), 'paste-formats'],
    slips: [{ when: (s) => val(s, 'A9') === 'Texas', say: 'The shops of Texas came along. Undo it with {undo} and paste only the looks.' }],
    after: 'Looks travel on their own, and so do numbers and formulas. Paste looks last. Pasting everything would have brought the wrong shops along.',
  },
  {
    id: 'swap', chapter: 'copy', title: 'Turn it on its side', say: 'The years run down this page and should run across. Paste a copy with rows and columns swapped, starting in D3.', keys: ['select-all', 'copy', 'paste-swapped'], from: 'A3',
    book: () => book(page('Revenue', [[['Reedhollow Kayaks: revenue, $ in millions', 'title']], [], ...YEARS.map((y, i): Put[] => [y, [[84, 89, 94.4, 99.1, 104.1, 108.2][i], 'typed']])], { widths: { A: 14, B: 12 } })),
    goal: (s) => cells('D3:I3').every((at, i) => val(s, at) === YEARS[i]) && cells('D4:I4').every((at, i) => near(val(s, at), [84, 89, 94.4, 99.1, 104.1, 108.2][i])), way: ['select-all', 'copy', ...times('right', 3), 'paste-swapped'],
    slips: [{ when: (s) => val(s, 'D3') === '2026A' && val(s, 'D4') === '2027E', say: 'This is a copy the same way round. Undo it with {undo} and paste it swapped.' }],
    after: 'Years go across in every bank model. Numbers from a filing or an old file often come the other way round, and this saves typing them again.',
  },

  // ------------------------------------------------------------------------------------------------ looks
  {
    id: 'percent', chapter: 'look', title: 'Shares of a hundred', say: 'Show the five growth rates as percentages with one decimal.', keys: ['percent', 'more-decimals'], from: 'C19', book: () => book(income({ C19: [0.06, 'input'], D19: [0.06, 'input'], E19: [0.055, 'input'], F19: [0.05, 'input'], G19: [0.04, 'input'] })),
    goal: (s) => all('C19:G19', (at) => /^\d+\.\d%$/.test(s.book.text(cellOf(s, at)).trim())), way: ['select-edge-right', 'percent', 'more-decimals'],
    slips: [{ when: (s) => /\.\d\d+%$/.test(s.book.text(cellOf(s, 'C19')).trim()), say: 'That is one decimal too many. {fewer-decimals} takes one off.' }],
    after: 'The 5 is the key with the percent sign on it, the 4 has the dollar and the 1 the exclamation mark. Percentages get one decimal on almost every page a bank prints.',
  },
  {
    id: 'commas', chapter: 'look', title: 'Numbers people can read', say: 'Show the shares traded with commas and without decimals.', keys: ['number', 'fewer-decimals', 'repeat'], from: 'B4',
    book: () => book(page('Trading', [[['Reedhollow Kayaks: shares traded', 'title']], [], [['Day', 'headLeft'], ['Shares', 'head']], ...([['Monday', 1284300], ['Tuesday', 962450], ['Wednesday', 1750900], ['Thursday', 1103775], ['Friday', 2418060]] as const).map(([d, n]): Put[] => [d, [n, 'input']])], { widths: { A: 22, B: 16 } })),
    goal: (s) => all('B4:B8', (at) => /^\d{1,3}(,\d{3})+$/.test(s.book.text(cellOf(s, at)).trim())), way: ['select-edge-down', 'number', 'fewer-decimals', 'repeat'],
    after: '{number} always brings two decimals, and {fewer-decimals} takes one off. {repeat} took the second. The number in the cell has not changed, only how much of it you see.',
  },
  {
    id: 'blue', chapter: 'look', title: 'Blue for what was typed', say: 'The six costs were typed in, and typed numbers are blue. Color them, and leave the total black.', keys: ['ink'], from: 'B4', book: () => book(costs(Object.fromEntries([4, 5, 6, 7, 8, 9].map((r, i) => [`B${r}`, [COSTS[i][1], 'num'] as Put])))),
    goal: (s) => all('B4:B9', (at) => look(s, at).ink === 'blue') && look(s, 'B10').ink !== 'blue', way: ['select-edge-down', 'select-up', 'ink', { pick: 'B' }],
    slips: [{ when: (s) => look(s, 'B10').ink === 'blue', say: 'The total is blue as well. It is worked out, so it stays black. Undo it with {undo} and leave the last row out.' }],
    after: 'Blue means somebody typed it, black means it is worked out, green comes from another sheet. In Excel the same letters open a grid of colors, and the arrows pick one.',
  },
  {
    id: 'total', chapter: 'look', title: 'A total that looks like one', say: 'Make the Texas line bold, with a line above it, from its name to the last year.', keys: ['bold', 'line-above'], from: 'A7',
    book: () => book(page('Shops', [[['Reedhollow Kayaks: sales by shop', 'title']], [], [['$ in millions', 'headLeft'], ['2024A', 'head'], ['2025A', 'head'], ['2026A', 'head']], ['Houston', [18.8, 'typed'], [20.2, 'typed'], [21.4, 'typed']], ['Austin', [13.1, 'typed'], [15.7, 'typed'], [17.9, 'typed']], ['Galveston', [8.1, 'typed'], [8.5, 'typed'], [8.8, 'typed']], ['Texas', ['=SUM(B4:B6)', 'num'], ['=SUM(C4:C6)', 'num'], ['=SUM(D4:D6)', 'num']]], { widths: { A: 26 } })),
    goal: (s) => all('A7:D7', (at) => !!look(s, at).bold && look(s, at).top === 'thin') && !look(s, 'A6').bold && !look(s, 'E7').bold, way: ['select-edge-right', 'bold', 'line-above'],
    slips: [{ when: (s) => !!look(s, 'E7').bold || !!look(s, 'E7').top, say: 'This went on past 2026, across the whole sheet. Undo it with {undo} and take only the cells of the table.' }, { when: (s) => !!look(s, 'B7').bold && !look(s, 'A7').bold, say: 'The name belongs to the line too. Start in column A.' }],
    after: 'A thin line means the numbers above it were added up. A reader looks for the lines before they read a single number.',
  },
  {
    id: 'fit', chapter: 'look', title: 'Names that are cut off', say: 'The names of the costs do not fit. Make the column as wide as the longest one.', keys: ['fit-column'], from: 'A5', book: () => book(costs({}, { widths: { A: 9, B: 12 } })),
    goal: (s) => { const w = s.book.layout(s.sheet).widths?.A ?? 0; return w >= 18 && w <= 60; }, way: ['fit-column'],
    after: '{fit-column} is the first ribbon walk most analysts know by heart. A number that does not fit shows as ####, and this cures that too.',
  },

  // ------------------------------------------------------------------------------------------------ rows and columns
  {
    id: 'room', chapter: 'rows', title: 'Make room for a line', say: 'Rent is missing between office costs and EBITDA. Put an empty row above EBITDA for it.', keys: ['select-row', 'insert'], from: 'B10', book: () => book(income()),
    changes: 'anything', goal: (s) => val(s, 'A11') === 'EBITDA' && val(s, 'A9') === 'Office and staff' && empty(s, 'A10') && empty(s, 'C10'), way: ['select-row', 'insert'],
    slips: [{ when: (s) => val(s, 'A12') === 'EBITDA', say: 'That is one row too many. {undo} takes the last one back.' }, { when: (s) => val(s, 'A11') === 'EBITDA' && !empty(s, 'A10'), say: 'The empty row is in another place. It belongs right above EBITDA. Undo it with {undo}.' }],
    after: 'Every formula that pointed below the new row has moved with it. EBITDA does not know about the new line yet, though: a cost on it still has to be taken off.',
  },
  {
    id: 'away', chapter: 'rows', title: 'Two columns too many', say: 'Columns D and E are left over from an old version. Take them out of the sheet.', keys: ['select-column', 'select-right', 'delete'], from: 'D5',
    book: () => book(page('Shops', [[['Reedhollow Kayaks: sales by shop', 'title']], [], [['$ in millions', 'headLeft'], ['2025A', 'head'], ['2026A', 'head'], ['old', 'head'], ['old 2', 'head'], ['2027E', 'head']], ['Houston', [20.2, 'typed'], [21.4, 'typed'], [21.1, 'typed'], [20.9, 'typed'], [22.6, 'typed']], ['Austin', [15.7, 'typed'], [17.9, 'typed'], [17.2, 'typed'], [17.6, 'typed'], [19.8, 'typed']], ['Galveston', [8.5, 'typed'], [8.8, 'typed'], [8.9, 'typed'], [8.7, 'typed'], [9.1, 'typed']]], { widths: { A: 26 } })),
    changes: 'anything', goal: (s) => val(s, 'C3') === '2026A' && val(s, 'D3') === '2027E' && empty(s, 'E3') && near(val(s, 'D4'), 22.6), way: ['select-column', 'select-right', 'delete'],
    slips: [{ when: (s) => empty(s, 'D3') && empty(s, 'E3') && val(s, 'F3') === '2027E', say: 'The numbers are gone and the columns are still there. Undo it with {undo}, select both columns whole and delete them.' }, { when: (s) => val(s, 'C3') !== '2026A', say: 'A column that you need went too. Undo it with {undo}.' }],
    after: 'Deleting a column that a formula still reads turns that formula into `#REF!`. Check who reads it first, with {go-to-readers}.',
  },
  {
    id: 'fold', chapter: 'rows', title: 'Fold the quarters away', say: 'Only the full year should show. Group the four quarters and fold them away.', keys: ['select-column', 'group', 'hide-group'], from: 'B4',
    book: () => book(page('Quarters', [[['Reedhollow Kayaks: 2026 by quarter', 'title']], [], [['$ in millions', 'headLeft'], ['Q1', 'head'], ['Q2', 'head'], ['Q3', 'head'], ['Q4', 'head'], ['2026A', 'head']], ['Revenue', [11.2, 'typed'], [31.5, 'typed'], [28.4, 'typed'], [12.9, 'typed'], ['=SUM(B4:E4)', 'total']], ['Cost of goods sold', [6.9, 'typed'], [16.8, 'typed'], [15.1, 'typed'], [7.4, 'typed'], ['=SUM(B5:E5)', 'total']], ['Gross profit', ['=B4-B5', 'num'], ['=C4-C5', 'num'], ['=D4-D5', 'num'], ['=E4-E5', 'num'], ['=F4-F5', 'total']]], { widths: { A: 26 } })),
    goal: (s) => (s.book.layout(s.sheet).groups?.cols ?? []).some(([from, to, shut]) => from === 1 && to === 4 && !!shut), way: ['select-column', ...times('select-right', 3), 'group', 'hide-group'],
    slips: [{ when: (s) => (s.book.layout(s.sheet).groups?.cols ?? []).some(([from, to]) => from <= 5 && to >= 5), say: 'The full year is in the group too, and it would fold away with the quarters. Undo it with {undo}.' }],
    after: 'A folded group leaves a small plus above the column, so everybody can see that something is there. Hidden columns leave nothing, and that is how numbers get lost.',
  },
  {
    id: 'freeze', chapter: 'rows', title: 'Headings that stay', say: 'Once you scroll down here, the headings are gone. Keep the rows above and the dates to the left in place.', keys: ['freeze'], from: 'B4', book: () => book(prices()),
    goal: (s) => s.book.layout(s.sheet).freeze === 'B4', way: ['freeze'],
    slips: [{ when: (s) => !!s.book.layout(s.sheet).freeze, say: 'That holds another part of the page. The headings are in row 3 and the dates in column A, so do it from B4. The same keys let go again.' }],
    after: 'It holds what is above and to the left of the cell you are in. So go to the first real number of the page before you press it.',
  },

  // ------------------------------------------------------------------------------------------------ check
  {
    id: 'typed-over', chapter: 'check', title: 'The number that does not move', say: 'Somebody typed a number over one of the EBITDA formulas. Show the formulas and go to that cell.', keys: ['formulas'], from: 'B10', book: () => book(income({ E10: [22.4, 'total'] })),
    goal: (s) => s.showsFormulas && stands(s, 'E10') && !s.typing, way: ['formulas', ...times('right', 3)],
    slips: [{ when: (s) => stands(s, 'E10') && !s.showsFormulas, say: 'That is the one. Now show the formulas with {formulas}, so that you can see it.' }],
    after: 'With the formulas showing, a typed number stands out in its row. The same key brings the numbers back. People press it on any model they are handed, before they trust it.',
  },
  {
    id: 'readers', chapter: 'check', title: 'Who uses this?', say: 'Before you change the tax rate, find out where it goes. Jump to the formula that reads this cell.', keys: ['go-to-readers'], from: 'B2',
    book: () => book(page('Model', [[['Reedhollow Kayaks: taxes', 'title']], ['Tax rate', [0.25, 'typedPct']], [], [['$ in millions', 'headLeft'], ['2026A', 'head']], ['EBIT', [15.6, 'typed']], ['Interest', [1.2, 'typed']], ['Income before tax', ['=B5-B6', 'num']], ['Taxes', ['=B7*B2', 'num']], [['Net income', 'bold'], ['=B7-B8', 'total']]], { widths: { A: 26, B: 12 } })),
    goal: (s) => stands(s, 'B8'), way: ['go-to-readers'],
    after: 'The left bracket goes to what a formula reads, the right bracket to who reads it. If nobody does, the cell can go.',
  },
  {
    id: 'short-sum', chapter: 'check', title: 'One row short', say: 'The total leaves out the last cost, because somebody added a row at the end. Put it right.', keys: ['sum'], from: 'B10', book: () => book(costs({ B10: ['=SUM(B4:B8)', 'total'] })),
    changes: 'B10', goal: (s) => worked(s, 'B10') && near(val(s, 'B10'), 44.1), way: ['sum', 'enter'],
    slips: [typedIn('B10', 44.1)],
    after: 'Writing the sum again is quicker than mending it. It happens whenever a row is added under the last one, so people insert above the last row, or leave a thin empty row inside the sum.',
  },

  // ------------------------------------------------------------------------------------------------ all of it
  {
    id: 'ebitda', chapter: 'whole', title: 'A line from nothing', say: 'The EBITDA line is empty. Fill it for all six years: gross profit less selling costs less office and staff.', keys: ['select-right', 'fill-selection', 'fill-right'], tip: 'Two good ways: select the row and write it once with {fill-selection}, or write 2026 and copy it with {fill-right}.', from: 'B10', book: () => book(income(Object.fromEntries(COLS.map((c) => [`${c}10`, [null, 'total'] as Put])))),
    changes: 'B10:G10', goal: (s) => all('B10:G10', (at) => { const c = at[0]; return worked(s, at) && near(val(s, at), Number(val(s, `${c}7`)) - Number(val(s, `${c}8`)) - Number(val(s, `${c}9`))); }) && empty(s, 'H10') && !ranOff(s), way: [...times('select-right', 5), type('=b7-b8-b9'), 'fill-selection'],
    slips: [tooFar('C10'), typedIn('B10', 18.5)],
    after: 'Six formulas from one. Look down the page: EBIT, taxes and net income were waiting for this line and have filled in by themselves.',
  },
  {
    id: 'multiples', chapter: 'whole', title: 'Finish the comps', say: 'The first multiple is right. Copy it down to all nine companies, and put the median of the nine in G14.', keys: ['edge-down', 'select-edge-up', 'fill-down'], from: 'G4', book: () => book(comps(Object.fromEntries([...[5, 6, 7, 8, 9, 10, 11, 12].map((r) => [`G${r}`, [null, 'x'] as Put]), ['G14', [null, 'x'] as Put]]))),
    changes: 'G4:G14', goal: (s) => all('G4:G12', (at) => worked(s, at) && near(val(s, at), Number(val(s, at.replace('G', 'E'))) / Number(val(s, at.replace('G', 'F'))))) && empty(s, 'G13') && worked(s, 'G14') && near(val(s, 'G14'), cells('G4:G12').map((at) => Number(val(s, at))).sort((x, y) => x - y)[4]),
    way: ['left', 'edge-down', 'right', 'select-edge-up', 'fill-down', 'down', 'down', type('=median('), 'up', 'up', 'select-edge-up', type(')'), 'enter'],
    slips: [{ when: (s) => near(val(s, 'G14'), cells('G4:G12').reduce((n, at) => n + Number(val(s, at)), 0) / 9), say: 'That is the average, and one expensive company pulls it up. Use `MEDIAN`.' }, { when: (s) => !empty(s, 'G13'), say: 'There is something in the empty row between the table and the median. Undo it with {undo}.' }],
    after: 'The median ignores the one company that trades far away from the rest, which is why comps pages show it before the average.',
  },
  {
    id: 'page', chapter: 'whole', title: 'Ready to print', say: 'This page goes out in five minutes. The sales need one decimal, the growth rates need to be percentages with one decimal, and the total needs to be bold with a line above it.', keys: ['number', 'fewer-decimals', 'percent', 'more-decimals', 'bold', 'line-above'], from: 'B4',
    book: () => book(page('Shops', [[['Reedhollow Kayaks: sales by shop, $ in millions', 'title']], [], [['Shop', 'headLeft'], ['2025A', 'head'], ['2026A', 'head'], ['Growth', 'head']], ['Houston', [20.234, 'input'], [21.418, 'input'], '=C4/B4-1'], ['Austin', [15.71, 'input'], [17.922, 'input'], '=C5/B5-1'], ['Denver', [18.1, 'input'], [19.605, 'input'], '=C6/B6-1'], ['Salida', [15.0461, 'input'], [16.3, 'input'], '=C7/B7-1'], ['All shops', '=SUM(B4:B7)', '=SUM(C4:C7)', '=C8/B8-1']], { widths: { A: 26, B: 12, C: 12, D: 12 } })),
    goal: (s) => all('B4:C8', (at) => /^\d+\.\d$/.test(s.book.text(cellOf(s, at)).trim())) && all('D4:D8', (at) => /^\d+\.\d%$/.test(s.book.text(cellOf(s, at)).trim())) && all('A8:D8', (at) => !!look(s, at).bold && look(s, at).top === 'thin'),
    way: ['select-edge-down', 'select-right', 'number', 'fewer-decimals', 'right', 'right', 'select-edge-down', 'percent', 'more-decimals', 'edge-down', 'select-row-start', 'bold', 'line-above'],
    after: 'One look for each kind of number, a line where things were added up, and nothing else. That is most of what people mean by a clean page.',
  },
];

export const mission = (id: string | undefined): Mission | undefined => missions.find((m) => m.id === id);

const firsts = new Map<string, Book>();
/** Whether everything that was there at the start, and that nobody asked to change, still is. */
function kept(m: Mission, s: SheetState): boolean {
  if (m.changes === 'anything') return true;
  let first = firsts.get(m.id);
  if (!first) firsts.set(m.id, (first = new Book(m.book())));
  const free = new Set((m.changes ?? '').split(' ').filter(Boolean).flatMap(cells));
  return first.sheets().every((name) => {
    const now = new Map(s.book.cells(name).map((c) => [a1(c.at), c.typed]));
    return first.cells(name).every(({ at, typed }) => free.has(a1(at)) || now.get(a1(at)) === typed);
  });
}
/** Done: the goal is reached and the rest of the page is as it was. */
export const reached = (m: Mission, s: SheetState): boolean => m.goal(s) && kept(m, s);
const SPILLED = 'That worked, but it also changed cells that were right. Undo it with {undo} and select only what you need.';
/** What there is to say about the sheet as it stands. Nothing while somebody is typing or halfway through some keys. */
export function slipOf(m: Mission, s: SheetState): Rich | null {
  if (s.typing || s.ask || s.ribbon) return null;
  return m.goal(s) ? (kept(m, s) ? null : SPILLED) : (m.slips?.find((x) => x.when(s))?.say ?? null);
}
