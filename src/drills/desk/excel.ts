/**
 * Excel, the way an analyst uses it: which key does it, what a total shows after somebody has moved a row, what a copied formula says, and what the size of a gap tells you.
 * Whatever a sheet shows is worked out by the sheet engine that the trainer uses. The keys are Excel's on Windows, from Microsoft's own list.
 */
import { companyName, companyNames, drill, fact, facts, options, pct, spare, solution, step, trap, type Block, type Drill, type Rng } from '~/drills/kit';
import type { Rich } from '~/core/exercise';
import { fmt, many } from '~/core/fmt';
import { Book, range, ref, sumFor, turnDollars } from '~/sheet/engine';
import { blank, draw, ended, usd, whole } from './_kit';

const S = 'S';
type Cells = Record<string, string | number | null>;
const sheet = (cells: Cells): Book => new Book({ v: 1, sheets: [{ name: S, cells: Object.fromEntries(Object.entries(cells).map(([at, typed]) => [at, [typed]])) }] });
/** What a cell shows. A sheet in a drill never shows an error where a number is asked for. */
function shows(book: Book, at: string): number { const v = book.value(ref(at, S)); if (typeof v !== 'number') throw new Error(`${at} shows ${JSON.stringify(v)}`); return v; }
const typed = (book: Book, at: string): string => book.typed(ref(at, S));
const code = (formula: string): Rich => `\`${formula}\``;
const plain = (v: number): string => fmt(v, 'num', { decimals: 0 });
/** A corner of a sheet as it looks on the screen, with its letters and row numbers. */
const corner = (rows: (string | number)[][], from = 1, title?: string): Block => ({ type: 'table', title, head: ['', ...rows[0].map((_, i) => String.fromCharCode(65 + i))], rows: rows.map((r, i) => [String(from + i), ...r]), unit: 'num', decimals: 0 });

// ------------------------------------------------------------------------------------------------ keys

const KEYS: { level: 1 | 2; job: string; key: string; note: string }[] = [
  { level: 1, job: 'Jump to the last number in this column', key: 'Ctrl+Down', note: 'It stops in front of the first empty cell.' },
  { level: 1, job: 'Select everything to the right, as far as the numbers go', key: 'Ctrl+Shift+Right', note: 'Ctrl jumps, and Shift selects what is on the way.' },
  { level: 1, job: 'Write the sum of the numbers above', key: 'Alt+=', note: 'Read the range that it picked before you press Enter.' },
  { level: 1, job: 'Copy the formula in the top cell down through the selection', key: 'Ctrl+D', note: 'D for down.' },
  { level: 1, job: 'Copy the first formula to the rest of the row', key: 'Ctrl+R', note: 'R for right.' },
  { level: 1, job: 'Open a cell, to change what is in it', key: 'F2', note: 'It also colors the cells that the formula reads.' },
  { level: 1, job: 'Put dollar signs into an address', key: 'F4', note: 'Each press puts them in another place.' },
  { level: 1, job: 'Take back what you have just done', key: 'Ctrl+Z', note: 'Ctrl+Y does it again.' },
  { level: 1, job: 'Show a number as a percentage', key: 'Ctrl+Shift+%', note: 'The percent sign is on the 5.' },
  { level: 1, job: 'Go to the next sheet', key: 'Ctrl+Page Down', note: 'Page Up goes back.' },
  { level: 1, job: 'Open the window for number formats, borders and colors', key: 'Ctrl+1', note: 'It is the 1 above the letters.' },
  { level: 2, job: 'Choose what to paste, such as the values alone', key: 'Ctrl+Alt+V', note: 'Then V for values, and Enter.' },
  { level: 2, job: 'Show the formulas in place of the numbers', key: 'Ctrl and the key left of the 1', note: 'A typed number between two formulas stands out at once. The same keys bring the numbers back.' },
  { level: 2, job: 'Select the whole row', key: 'Shift+Space', note: 'The column is the other one, Ctrl+Space.' },
  { level: 2, job: 'Select the whole column', key: 'Ctrl+Space', note: 'Ctrl and column both begin with a C.' },
  { level: 2, job: 'Delete the rows that are selected', key: 'Ctrl+Minus', note: 'First Shift+Space, to select the whole row.' },
  { level: 2, job: 'Insert as many rows as are selected', key: 'Ctrl+Shift+Plus', note: 'They go in above the selection.' },
  { level: 2, job: 'Go to the first cell of the sheet', key: 'Ctrl+Home', note: 'Leave every sheet there before you send a file.' },
  { level: 2, job: 'Go to the lowest row and the last column in use', key: 'Ctrl+End', note: 'It shows how large a sheet really is.' },
  { level: 2, job: 'Make Excel work everything out again', key: 'F9', note: 'Some people set Excel to skip the sensitivity tables, and then F9 runs them.' },
  { level: 2, job: 'Go to a cell by typing its address', key: 'F5', note: 'After you have followed a formula, F5 and Enter take you back.' },
  { level: 2, job: 'Put what you have typed into every selected cell', key: 'Ctrl+Enter', note: 'Enter alone fills only one.' },
  { level: 2, job: 'Start a new line inside a cell', key: 'Alt+Enter', note: 'Enter alone would leave the cell.' },
];

// ------------------------------------------------------------------------------------------------ what a total shows

const STATES = ['Texas', 'Ohio', 'Utah', 'Iowa', 'Maine', 'Kansas', 'Georgia', 'Nevada', 'Idaho', 'Oregon'];
/** Five states with their sales in rows 2 to 6, and one that is new. `k` is the row number of the one that something happens to. */
interface Column { names: string[]; sales: number[]; extra: string; more: number; k: number; next: number }
const at = (c: Column): { name: string; sales: number } => ({ name: c.names[c.k - 2], sales: c.sales[c.k - 2] });
const total = (c: Column): number => c.sales.reduce((a, b) => a + b, 0);
const column = (c: Column): Cells => ({ B1: 'Sales', ...Object.fromEntries(c.sales.map((v, i) => [`B${i + 2}`, v])), B7: '=SUM(B2:B6)' });
interface Move { level: 1 | 2; tell: (c: Column) => string; shown: (c: Column) => number; real: (c: Column) => number; why: (c: Column) => string; after: string; trap?: (c: Column) => number }
const done = (c: Column, act: (book: Book) => void, where: string): Book & { shown: number } => { const book = sheet(column(c)); act(book); return Object.assign(book, { shown: shows(book, where) }); };
const MOVES: Move[] = [
  { level: 1, tell: (c) => `You insert a row between ${c.names[c.k - 3]} and ${at(c).name}, and type ${c.extra} with ${c.more}.`, shown: (c) => done(c, (b) => b.edit('Row', (e) => { e.insertRows(S, c.k - 1, 1); e.type(ref(`B${c.k}`, S), String(c.more)); }), 'B8').shown, real: (c) => total(c) + c.more, why: () => 'The new row is inside the range, so the range grows with it, to B2:B7.', after: 'Rows inserted inside a range are safe.', trap: total },
  { level: 1, tell: (c) => `You insert a row above ${c.names[0]}, the first line, and type ${c.extra} with ${c.more}.`, shown: (c) => done(c, (b) => b.edit('Row', (e) => { e.insertRows(S, 1, 1); e.type(ref('B2', S), String(c.more)); }), 'B8').shown, real: (c) => total(c) + c.more, why: () => 'The range began at the old first line. It moved down with it, to B3:B7, and the new number sits above it.', after: 'After you insert a row at the edge of a range, read the range.' },
  { level: 1, tell: (c) => `The business in ${at(c).name} has been sold, so you delete its row.`, shown: (c) => done(c, (b) => b.edit('Row', (e) => { e.deleteRows(S, c.k - 1, 1); }), 'B6').shown, real: (c) => total(c) - at(c).sales, why: () => 'The range gets one row shorter, to B2:B5, and the total goes down with it.', after: 'Rows deleted inside a range are safe, as long as no other formula was reading them.', trap: total },
  { level: 1, tell: (c) => `The page is too long, so you hide the row of ${at(c).name}. Nothing has been sold.`, shown: total, real: total, why: (c) => `SUM adds hidden rows as well. A reader who adds up what is on the page gets ${plain(total(c) - at(c).sales)}, and will ask you why.`, after: 'A hidden row still counts, so say on the page that something is hidden.', trap: (c) => total(c) - at(c).sales },
  { level: 1, tell: (c) => `Somebody has pasted the total over itself as a value. After that, ${at(c).name} is corrected from ${at(c).sales} to ${c.next}.`, shown: (c) => done(c, (b) => { b.edit('Values', (e) => { e.paste(b.clip(range('B7', S)), ref('B7', S), 'values'); }); b.edit('Type', (e) => { e.type(ref(`B${c.k}`, S), String(c.next)); }); }, 'B7').shown, real: (c) => total(c) - at(c).sales + c.next, why: () => 'Pasting a value leaves the number and takes the formula away. That number never changes again.', after: 'If a total doesn’t move when a line does, it isn’t a formula any more.' },
  { level: 2, tell: (c) => `The ${at(c).sales} for ${at(c).name} was copied from a website, and Excel has stored it as text.`, shown: (c) => done(c, (b) => b.edit('Text', (e) => { e.type(ref(`B${c.k}`, S), `'${at(c).sales}`); }), 'B7').shown, real: total, why: () => 'It looks like a number, and SUM skips text without a word. COUNT says 4 where there are 5 lines.', after: 'Compare COUNT, which counts numbers, with COUNTA, which counts everything that isn’t empty.' },
  { level: 2, tell: (c) => `You cut the ${at(c).sales} for ${at(c).name} and paste it into D${c.k}, to look at it later.`, shown: (c) => done(c, (b) => b.edit('Move', (e) => { e.move(range(`B${c.k}`, S), ref(`D${c.k}`, S)); }), 'B7').shown, real: total, why: () => 'The range is still B2:B6, and the number isn’t in it any more.', after: 'Copy when you want to look at something. Cut takes it out of every range it was in.' },
  { level: 2, tell: (c) => `The total has been deleted, and the cell for ${at(c).name} has been emptied by mistake: its ${at(c).sales} is missing. You go to B7 and press Alt+= and Enter.`, shown: (c) => { const book = sheet(column(c)); book.edit('Empty', (e) => { e.set(ref(`B${c.k}`, S), null); e.set(ref('B7', S), null); }); const r = sumFor(book, ref('B7', S))!; book.edit('Sum', (e) => { e.set(ref('B7', S), `=SUM(B${r.top + 1}:B${r.bottom + 1})`); }); return shows(book, 'B7'); }, real: total, why: (c) => `Alt+= goes up to the first empty cell and stops there, so it adds up ${c.k === 5 ? 'B6 alone' : `B${c.k + 1}:B6`}, and nothing above.`, after: 'Read the range that Alt+= has picked before you press Enter.', trap: (c) => total(c) - at(c).sales },
  { level: 2, tell: (c) => `Somebody inserts a row under ${at(c).name} for a subtotal, and the subtotal adds up everything from ${c.names[0]} to ${at(c).name}.`, shown: (c) => done(c, (b) => b.edit('Row', (e) => { e.insertRows(S, c.k, 1); e.set(ref(`B${c.k + 1}`, S), `=SUM(B2:B${c.k})`); }), 'B8').shown, real: total, why: (c) => `The total now runs from B2 to B7, over the subtotal as well, so everything from ${c.names[0]} to ${at(c).name} is in it twice.`, after: 'With subtotals on the page, the grand total should add up the subtotals or the lines, and never both.' },
];

// ------------------------------------------------------------------------------------------------ dollar signs

interface Address { col: number; row: number; holdCol: boolean; holdRow: boolean }
const letter = (c: number): string => String.fromCharCode(64 + c);
const write = (p: Address): string => `${p.holdCol ? '$' : ''}${letter(p.col)}${p.holdRow ? '$' : ''}${p.row}`;
const shift = (p: Address, right: number, down: number): Address => ({ ...p, col: p.col + right, row: p.row + down });
const span = (count: number, right: boolean): string => many(count, right ? 'column' : 'row');

/** One formula in the first cell, meant to be copied over a whole table. `right` is where the dollar signs go. */
interface Layout { tell: string; first: string; last: string; right: string; wrong: [formula: string, why: string][]; why: string }
const LAYOUTS: ((r: Rng) => Layout)[] = [
  (r) => { const row = r.int(3, 8), end = row + r.int(3, 6), col = r.int(3, 6), a = `A${row}`, top = `B${row - 1}`; return { tell: `Order sizes stand in A${row} to A${end}, and prices in B${row - 1} to ${letter(col)}${row - 1}. Each cell of the table is size times price.`, first: `B${row}`, last: `${letter(col)}${end}`, right: `=$A${row}*B$${row - 1}`, wrong: [[`=${a}*${top}`, 'One column to the right, it would take the size from column B, where there are results.'], [`=A$${row}*$B${row - 1}`, 'It holds the wrong halves. The second row would still use the first size.'], [`=$A$${row}*$B$${row - 1}`, 'Every cell would show the same number: the first size times the first price.']], why: 'All the sizes are in column A, so the A stays. All the prices are in one row, so that number stays.' }; },
  (r) => { const row = r.int(4, 9), end = row + r.int(2, 5), col = r.int(3, 6), gap = end + 3, rate = r.pick(['C1', 'D1', 'B1', 'E1']); return { tell: `Profits stand in B${row} to ${letter(col)}${end}, and the one tax rate is in ${rate}. A second table below shows the tax on each of them.`, first: `B${gap}`, last: `${letter(col)}${gap + end - row}`, right: `=B${row}*$${rate[0]}$1`, wrong: [[`=B${row}*${rate}`, 'One row further down, it would read the cell under the tax rate.'], [`=$B$${row}*$${rate[0]}$1`, 'Every cell would show the tax on the first profit.'], [`=B${row}*$${rate}`, `That holds the letter alone. One row further down, it would read ${rate[0]}2.`]], why: 'Every copy needs a new profit and the same tax rate, so the profit is free and the rate is held on both sides.' }; },
  (r) => { const row = r.int(4, 9), end = row + r.int(2, 5), col = r.int(3, 6), gap = end + 3; return { tell: `Sales stand in B${row} to ${letter(col)}${end}, with one year in each column. The margin of each year is in row 2, above its sales. A second table below shows the profit.`, first: `B${gap}`, last: `${letter(col)}${gap + end - row}`, right: `=B${row}*B$2`, wrong: [[`=B${row}*B2`, 'One row further down, it would read B3 in place of the margin.'], [`=B${row}*$B$2`, 'Every year would use the margin of the first year.'], [`=B${row}*$B2`, 'It holds the wrong half. Every year would use column B, and the next row would read row 3.']], why: 'A copy to the right needs the next year’s margin, so the letter is free. A copy further down needs the same margin, so the 2 is held.' }; },
  (r) => { const row = r.int(4, 9), end = row + r.int(2, 5), col = r.int(4, 7), gap = end + 3; return { tell: `Each product has its price in column B, and the units sold in C${row} to ${letter(col)}${end}, with one year in each column. A second table below, whose first line is the same product, shows sales.`, first: `C${gap}`, last: `${letter(col)}${gap + end - row}`, right: `=C${row}*$B${row}`, wrong: [[`=C${row}*B${row}`, 'One column to the right, it would take the units of the first year for a price.'], [`=C${row}*$B$${row}`, 'Every product would be sold at the price of the first one.'], [`=C${row}*B$${row}`, 'It holds the wrong half. The next product would use the first price, and the next year would read the units.']], why: 'Each product keeps its price in all the years, so the B is held. The next product has its own price, so the row number is free.' }; },
];

// ------------------------------------------------------------------------------------------------ a total that is off

const COSTS = ['Production', 'Research', 'Marketing', 'Shipping', 'Service', 'Administration', 'Support', 'Warehousing', 'Engineering', 'Design'];
interface Slip { say: string; off: number; how: string }

export const drills: Drill[] = [
  drill('desk.excel/key', 'Which key does it?', [1, 2], (rng, level) => {
    const picks = rng.some(KEYS.filter((k) => k.level === level), 6), used = picks.slice(0, 5), name = companyName(rng), rows = rng.step(400, 2400, 50);
    return {
      kind: 'match', prompt: `You are in the sales model of ${name}, on a sheet with ${plain(rows)} rows, and your mouse is in Dana’s drawer. Which keys do these jobs, in Excel on Windows?`,
      pairs: used.map((k) => ({ left: k.job, right: k.key })), extra: picks.slice(5).map((k) => k.key),
      hints: [level === 1 ? 'Ctrl with an arrow jumps. Add Shift, and it selects on the way.' : 'With the space bar, Ctrl takes the column and Shift takes the row.', level === 1 ? 'D is for down and R is for right.' : 'Ctrl with Home and End goes to the two corners of the sheet. The two function keys are for going somewhere and for calculating.'],
      solution: solution('Five jobs without the mouse.', used.map((k) => step(`**${k.job}.** ${ended(k.key)} ${k.note}`)), 'Learn the keys that you would use fifty times a day. The page “The keyboard” has a real sheet to practice on.', 'Control and an arrow jump to the edge of the numbers, and with Shift they select on the way. Alt and equals writes a sum. F2 opens a cell, and F4 puts in the dollar signs. Control D fills down, and Control R fills to the right. I look at where I’ve landed before I press Enter.'),
      seconds: 45,
    };
  }),

  drill('desk.excel/total', 'What does the total say now?', [1, 2], (rng, level) => {
    const move = rng.pick(MOVES.filter((m) => m.level === level)), c = draw(rng, (r): Column => { const names = r.some(STATES, 6), sales = [0, 0, 0, 0, 0].map(() => r.step(20, 180, 5)), k = r.int(4, 5); return { names: names.slice(0, 5), sales, extra: names[5], more: r.step(25, 95, 5), k, next: sales[k - 2] + r.pick([15, 25, 30]) }; }, (c) => new Set([...c.sales, c.more, c.next]).size === 7);
    const shown = move.shown(c), real = move.real(c), fine = shown === real, first = total(c);
    return {
      kind: 'number', prompt: `${move.tell(c)} What does the total show then, and what is the real total of all the states?`,
      show: [corner([['Sales, in $m', ''], ...c.names.map((n, i) => [n, c.sales[i]]), ['Total', code('=SUM(B2:B6)')]], 1, 'Before')],
      fields: [
        blank('shown', 'The total shows', shown, 'num', { decimals: 0, traps: [trap(real, 'That is what it should say. Which numbers are in the sum now, and how often?'), spare(first, `${plain(first)} is the total before anything happened.`), move.trap && spare(move.trap(c), 'Look at which cells the range covers after that.')] }),
        blank('real', 'The real total', real, 'num', { decimals: 0, traps: [trap(shown, 'That is what the cell shows. Add up the states yourself.'), spare(first, `${plain(first)} is the total before anything happened.`)] }),
      ],
      hints: ['Before anything happens, the total adds up five numbers. Which numbers does it add up afterwards?', `At the start the total is ${plain(first)}.`],
      solution: solution(fine ? `Both are ${plain(real)}. Nothing is wrong here.` : `It shows ${plain(shown)}, and the real total is ${plain(real)}.`, [
        step('Before.', `${c.sales.join(' + ')} = ${plain(first)}`), step(move.why(c)), ...(fine ? [] : [step(`So the total is off by ${plain(Math.abs(real - shown))}. At best, Excel puts a small green triangle in the corner of a cell.`, `${plain(Math.max(real, shown))} - ${plain(Math.min(real, shown))} = ${plain(Math.abs(real - shown))}`)]), step(move.after),
      ], 'After a change, press F2 on the total and read its range. Then use COUNT to see how many numbers are in it.', `I’d expect ${plain(shown)}${fine ? ', and that is right' : `, and it should be ${plain(real)}`}. ${move.why(c)} ${fine ? 'I’d still read the range, because it costs a second.' : 'I’d press F2 on the total to read its range, and use COUNT to see how many numbers are in it.'}`),
      seconds: level === 1 ? 55 : 65,
    };
  }),

  drill('desk.excel/dollars', 'What do the dollar signs hold?', [1, 2, 3], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => { const side = r.pick([true, false]); return { side, by: r.int(1, 4), a: { col: r.int(1, 3), row: r.int(4, 9), holdCol: r.pick([true, false]), holdRow: r.pick([true, false]) }, b: { col: r.int(2, 6), row: r.int(1, 3), holdCol: r.pick([true, false]), holdRow: r.pick([true, false]) }, col: r.int(4, 6) }; }, (v) => {
        const right = v.side ? v.by : 0, down = v.side ? 0 : v.by, moves = (p: Address) => (v.side ? !p.holdCol : !p.holdRow);
        return moves(v.a) !== moves(v.b) && [v.a, v.b].some((p) => p.holdCol || p.holdRow) && !(v.a.col === v.b.col) && right + down > 0 && v.col > v.a.col && v.col !== v.b.col;
      });
      const right = v.side ? v.by : 0, down = v.side ? 0 : v.by, from = `${letter(v.col)}${v.a.row}`, to = `${letter(v.col + right)}${v.a.row + down}`, first = `=${write(v.a)}*${write(v.b)}`;
      const book = sheet({ [from]: first });
      book.edit('Copy', (e) => { e.paste(book.clip(range(from, S)), ref(to, S), 'formulas'); });
      const copy = typed(book, to), free = (p: Address) => write(shift(p, right, down)), kept = (p: Address) => write(p), holds = (p: Address): boolean => (v.side ? p.holdCol : p.holdRow);
      return {
        kind: 'choice', prompt: `${from} holds ${code(first)}. You copy it ${span(v.by, v.side)} ${v.side ? 'to the right' : 'down'}, to ${to}. What does the formula say there?`,
        options: options(code(copy), 'What has no dollar sign in front of it moves along, and the rest stays.', [
          [code(`=${free(v.a)}*${free(v.b)}`), 'That moves both. One of them has a dollar sign in front of the part that would change.'], [code(first), 'That moves nothing. One of the two is free to move.'], [code(`=${holds(v.a) ? free(v.a) : kept(v.a)}*${holds(v.b) ? free(v.b) : kept(v.b)}`), 'That is the wrong way around: it moves the one with the dollar sign, and holds the other.'],
        ]),
        hints: [`Copying ${v.side ? 'to the right changes letters, and never row numbers' : 'down changes row numbers, and never letters'}.`, 'A dollar sign holds only what comes right after it.'],
        solution: solution(code(copy), [
          step(v.side ? `To the right, only letters can change. Each letter without a dollar sign moves on by ${span(v.by, true)}.` : `Down, only row numbers can change. Each number without a dollar sign goes up by ${v.by}.`),
          step(`${code(write(v.a))} ${holds(v.a) ? 'stays as it is' : `becomes ${code(free(v.a))}`}, and ${code(write(v.b))} ${holds(v.b) ? 'stays as it is' : `becomes ${code(free(v.b))}`}.`),
        ], 'A dollar sign holds the letter or the number right after it.', `The dollar signs hold part of the address still. Copied ${v.side ? 'to the right' : 'down'}, only the ${v.side ? 'letters' : 'row numbers'} can change, and only those without a dollar sign in front. So it says ${copy.slice(1).replace('*', ' times ')}.`),
        seconds: 40,
      };
    }
    if (level === 2) {
      const L = rng.pick(LAYOUTS)(rng);
      return {
        kind: 'choice', prompt: `${L.tell} You write one formula in ${L.first} and copy it as far as ${L.last}. Which one is right in every cell?`,
        options: options(code(L.right), L.why, L.wrong.map(([f, why]) => [code(f), why] as [Rich, Rich])),
        hints: ['Take each address by itself. What has to change when you go one column to the right? And one row down?', 'Put the dollar sign in front of the part that has to stay the same.'],
        solution: solution(code(L.right), [step(L.why), ...L.wrong.map(([f, why]) => step(`${code(f)} goes wrong. ${why}`)), step('To check, press F2 on the last cell of the table, because that is where a missing dollar sign shows.')], 'Hold what every copy shares, and leave the rest free.', `I’d write ${L.right.slice(1).replace('*', ' times ')} in the first cell. ${L.why} Then I’d look at the last cell of the table, because a missing dollar sign shows up there.`),
        seconds: 55,
      };
    }
    const v = draw(rng, (r) => ({ sales: [r.step(100, 900, 20), r.step(100, 900, 20), r.step(100, 900, 20)], growth: r.pick([0.05, 0.1, 0.15]), tax: r.pick([0.2, 0.25]), margin: r.pick([0.3, 0.35, 0.4]) }), (v) => new Set(v.sales).size === 3 && whole(...v.sales.flatMap((s) => [s * v.growth, s * v.tax, s * v.margin])));
    const labels = rng.pick([['Stores', 'Website', 'Catalog'], ['Parts', 'Repairs', 'Rentals'], ['North', 'South', 'West'], ['Hotels', 'Schools', 'Hospitals']]), book = sheet({ C1: v.growth, C2: v.tax, C3: v.margin, B5: v.sales[0], B6: v.sales[1], B7: v.sales[2], C5: '=B5*(1+C1)' });
    book.edit('Copy', (e) => { e.fill(range('C5', S), range('C5:C7', S), 'copy'); });
    const wrong = ['C6', 'C7'].map((cell) => shows(book, cell));
    book.edit('Hold', (e) => { e.set(ref('C5', S), '=B5*(1+$C$1)'); e.fill(range('C5', S), range('C5:C7', S), 'copy'); });
    const good = ['C6', 'C7'].map((cell) => shows(book, cell));
    return {
      kind: 'number', prompt: `Everything grows ${pct(v.growth)} next year. Theo has written ${code('=B5*(1+C1)')} in C5 and copied it down to C7. The numbers look fine. What do C6 and C7 show, and what should they show?`,
      show: [corner([['Growth', '', pct(v.growth)], ['Tax rate', '', pct(v.tax)], ['Margin', '', pct(v.margin)], ['', 'This year', 'Next year'], [labels[0], v.sales[0], code('=B5*(1+C1)')], [labels[1], v.sales[1], '?'], [labels[2], v.sales[2], '?']])],
      fields: [
        blank('s6', 'C6 shows', wrong[0], 'num', { decimals: 0, traps: [trap(good[0], 'That is what it should show. Which cell does the copy read for growth?')] }), blank('r6', 'C6 should show', good[0], 'num', { decimals: 0, traps: [trap(wrong[0], 'That is with the tax rate. The growth rate is in C1.')] }),
        blank('s7', 'C7 shows', wrong[1], 'num', { decimals: 0, traps: [trap(good[1], 'That is what it should show. Which cell does the copy read for growth?')] }), blank('r7', 'C7 should show', good[1], 'num', { decimals: 0, traps: [trap(wrong[1], 'That is with the margin. The growth rate is in C1.')] }),
      ],
      hints: ['Copied down by one row, C1 becomes C2.', `C6 reads ${code('=B6*(1+C2)')}, and C2 is the tax rate.`],
      solution: solution(`C6 shows ${plain(wrong[0])} and should show ${plain(good[0])}. C7 shows ${plain(wrong[1])} and should show ${plain(good[1])}.`, [
        step('One row down, the formula reads C2, the tax rate.', `${v.sales[1]} * (1 + ${pct(v.tax)}) = ${plain(wrong[0])}`), step('Two rows down, it reads C3, the margin.', `${v.sales[2]} * (1 + ${pct(v.margin)}) = ${plain(wrong[1])}`),
        step('With the growth rate, as it should be.', `${v.sales[1]} * (1 + ${pct(v.growth)}) = ${plain(good[0])}, ${v.sales[2]} * (1 + ${pct(v.growth)}) = ${plain(good[1])}`), step(`The first cell should say ${code('=B5*(1+$C$1)')}. Then every copy reads C1.`),
      ], 'A missing dollar sign rarely gives an error. It gives a number that looks fine.', `The growth rate has no dollar signs, so the copies read the cells below it. C6 grows by the tax rate and C7 by the margin. I’d put $C$1 into the first cell, copy it down again, and read the last cell.`),
      seconds: 110,
    };
  }),

  drill('desk.excel/lookup', 'What does the lookup bring back?', [1, 2, 3], (rng, level) => {
    const names = companyNames(rng, 5).sort((x, y) => x.localeCompare(y, 'en')), v = draw(rng, (r) => { const sales = [0, 0, 0, 0].map(() => r.step(80, 960, 10)), ebitda = sales.map((s) => Math.round((s * r.int(8, 20)) / 100)), debt = ebitda.map((e) => 5 * Math.round((e * r.int(15, 45)) / 50)), people = sales.map((s, i) => 50 * Math.round((s * 20) / (/Health|Services|Staffing|Security/.test(names[i]) ? r.int(60, 130) : r.int(180, 400)))); return { sales, ebitda, debt, people, k: r.int(0, 3), out: r.int(1, 4), col: r.pick([3, 4]) }; }, (v) => new Set([...v.sales, ...v.ebitda, ...v.debt, ...v.people]).size === 16);
    const heads = ['Sales', 'EBITDA', 'Debt'], values = [v.sales, v.ebitda, v.debt];
    // Four companies on the page. At level 3 the fifth is looked up, and it isn't there.
    const listed = level === 3 ? names.filter((_, i) => i !== v.out) : names.slice(0, 4), wanted = level === 3 ? names[v.out] : listed[v.k], row = level === 3 ? v.out - 1 : v.k;
    const cells: Cells = { A1: 'Company', B1: heads[0], C1: heads[1], D1: heads[2], ...Object.fromEntries(listed.flatMap((n, i) => [[`A${i + 2}`, n], [`B${i + 2}`, v.sales[i]], [`C${i + 2}`, v.ebitda[i]], [`D${i + 2}`, v.debt[i]]])) };
    const table = corner([['Company', ...heads], ...listed.map((n, i) => [n, v.sales[i], v.ebitda[i], v.debt[i]])], 1, 'In $m'), what = heads[v.col - 2], said = what === 'EBITDA' ? what : 'debt';
    if (level === 1) {
      const other = v.col === 3 ? 'D' : 'C', one = `=VLOOKUP("${wanted}",A2:D5,${v.col},FALSE)`, two = `=INDEX(${other}2:${other}5,MATCH("${listed[(v.k + 1) % 4]}",A2:A5,0))`, book = sheet({ ...cells, F1: one, F2: two }), first = shows(book, 'F1'), second = shows(book, 'F2'), otherHead = other === 'D' ? 'Debt' : 'EBITDA', twin = values[heads.indexOf(otherHead)];
      return {
        kind: 'number', prompt: `Two formulas below this list look something up in it. The first is ${code(one)}. The second is ${code(two)}. What does each of them bring back?`, show: [table],
        fields: [
          blank('one', 'The VLOOKUP', first, 'num', { decimals: 0, traps: [trap(values[v.col - 3][v.k], `Count the company’s own column as 1. Column ${v.col} is ${said}.`), trap(v.col < 4 ? values[v.col - 1][v.k] : NaN, `Count the company’s own column as 1. Column ${v.col} is ${said}.`)] }),
          blank('two', 'The INDEX and MATCH', second, 'num', { decimals: 0, traps: [trap(twin[v.k], 'That is the right column and the wrong company.'), ...twin.map((x) => spare(x, 'That is the right column. MATCH says which row.'))] }),
        ],
        hints: ['VLOOKUP looks for the name in the first column, and then counts columns from there. The first one is 1.', 'MATCH says on which line the name is. INDEX takes that line from the column it is given.'],
        solution: solution(`${plain(first)} and ${plain(second)}.`, [
          step(`VLOOKUP finds ${wanted} and goes to column ${v.col} of the list, which is ${said}: ${plain(first)}.`), step(`MATCH says that ${listed[(v.k + 1) % 4]} is on line ${((v.k + 1) % 4) + 1} of the names.`), step(`INDEX takes line ${((v.k + 1) % 4) + 1} of column ${other}, which is ${otherHead === 'EBITDA' ? otherHead : 'debt'}: ${plain(second)}.`),
        ], 'VLOOKUP counts columns. INDEX and MATCH points at one.', `The VLOOKUP looks for the name in the first column and takes the number from column ${v.col}, so it’s ${said}, ${plain(first)}. The other one reads from the inside: MATCH finds the row, and INDEX takes that row from the ${otherHead === 'EBITDA' ? otherHead : 'debt'} column. That’s ${plain(second)}.`),
        seconds: 60,
      };
    }
    if (level === 2) {
      const one = `=VLOOKUP("${wanted}",A2:D5,${v.col},FALSE)`, two = `=INDEX(${letter(v.col)}2:${letter(v.col)}5,MATCH("${wanted}",A2:A5,0))`, book = sheet({ ...cells, G1: one, G2: two });
      book.edit('Column', (e) => { e.insertCols(S, 2, 1); listed.forEach((_, i) => { e.type(ref(`C${i + 2}`, S), String(v.people[i])); }); });
      const vl = shows(book, 'H1'), im = shows(book, 'H2'), became = v.col === 3 ? 'People' : 'EBITDA';
      return {
        kind: 'number', prompt: `Two formulas below this list bring back the ${said} of ${wanted}: ${code(one)} and ${code(two)}. Then somebody inserts a new column C between Sales and EBITDA, for the number of people. ${wanted} has ${plain(v.people[v.k])}. What does each formula bring back now?`, show: [table],
        fields: [
          blank('vl', 'The VLOOKUP', vl, 'num', { decimals: 0, traps: [trap(im, `It still brings back column ${v.col} of the list. Which column is that now?`)] }),
          blank('im', 'The INDEX and MATCH', im, 'num', { decimals: 0, traps: [trap(vl, 'It points at the column itself, so it moves along when the column does.')] }),
        ],
        hints: ['One of them counts columns, and the other points at a column.', `With the new column, column ${v.col} of the list is ${became}.`],
        solution: solution(`The VLOOKUP brings back ${plain(vl)}, which is ${became === 'People' ? 'the number of people' : 'EBITDA'}. The other still brings back ${plain(im)}.`, [
          step('After that the list runs: company, sales, people, EBITDA, debt.'), step(`VLOOKUP asks for column ${v.col}, and that is ${became} now. It gives no warning.`), step(`The other formula has changed by itself, to ${code(typed(book, 'H2'))}. ${what} is still what it reads.`),
        ], 'VLOOKUP counts columns, so a new column breaks it without a warning.', `The VLOOKUP still asks for column ${v.col}, and after the insert that’s ${became === 'People' ? 'the number of people' : 'EBITDA'}, so it gives ${plain(vl)}. INDEX and MATCH points at the column itself and moves along, so it still gives ${plain(im)}. That’s why people prefer it. In a recent Excel, XLOOKUP does the same.`),
        seconds: 70,
      };
    }
    const loose = `=VLOOKUP("${wanted}",A2:D5,${v.col})`, book = sheet({ ...cells, G1: loose, G2: `=MATCH("${wanted}",A2:A5)` }), got = shows(book, 'G1'), line = shows(book, 'G2');
    return {
      kind: 'number', prompt: `You look up the ${said} of ${wanted} with ${code(loose)}. There is no error. But look at the list: the names are in alphabetical order, and ${wanted} isn’t one of them. What does the formula bring back, and from which row of the sheet?`, show: [table],
      fields: [
        blank('row', 'It reads row', line + 1, 'num', { decimals: 0, traps: [trap(line, 'That is the line within the list. The list starts in row 2.'), trap(line + 2, 'It takes the last name before the one you want, not the next one after it.')] }),
        blank('got', 'It brings back', got, 'num', { decimals: 0, traps: [trap(values[v.col - 2][row + 1] ?? NaN, 'That is the next name after it. It takes the last one before.'), trap(values[v.col - 3][row], `Column ${v.col} of the list is ${said}.`)] }),
      ],
      hints: ['The last part is missing. Without FALSE, VLOOKUP is content with something near.', `Where would ${wanted} stand in this list? It takes the name just above that place.`],
      solution: solution(`It brings back ${plain(got)}, which belongs to ${listed[row]}, in row ${line + 1}.`, [
        step(`Without FALSE at the end, VLOOKUP takes the list to be in order. It goes as far as it can without passing ${wanted}.`), step(`The last name before it is ${listed[row]}, in row ${line + 1}. Its ${said} is ${plain(got)}.`), step(`With ${code(loose.replace(')', ',FALSE)'))} you would get #N/A, which is the right answer: the company isn’t there.`),
      ], 'End every VLOOKUP with FALSE. An error is better than another company’s number.', `The FALSE is missing at the end, so it settles for a near match. The list is in order, so it stops at the last name before ${wanted}, which is ${listed[row]}, and gives me its ${said}, ${plain(got)}. With FALSE I’d get #N/A, and I’d know that the company isn’t in the list.`),
      seconds: 80,
    };
  }),

  drill('desk.excel/gap', 'What does the gap tell you?', [1, 2], (rng, level) => {
    const v = draw(rng, (r) => ({ costs: r.some(COSTS, 5), at: [0, 0, 0, 0, 0].map(() => r.int(12, 89)), back: r.int(4, 24), kind: r.pick(['missing', 'twice', 'sign', 'swap'] as const), which: r.int(0, 4) }), (v) => new Set([...v.at, v.back, 2 * v.back]).size === 7 && v.at.every((x) => x % 10 !== 0 && x % 11 !== 0));
    const swap = (x: number): number => (x % 10) * 10 + Math.floor(x / 10), right = v.at.reduce((x, y) => x + y, 0) - v.back;
    const slip: Record<'missing' | 'twice' | 'swap', (i: number) => Slip> = {
      missing: (i) => ({ say: `${v.costs[i]}, ${usd(v.at[i])}, is missing`, off: -v.at[i], how: `a missing line makes the total too low by that line, ${usd(v.at[i])}` }), twice: (i) => ({ say: `${v.costs[i]}, ${usd(v.at[i])}, is in there twice`, off: v.at[i], how: `a line that is in there twice makes the total too high by that line, ${usd(v.at[i])}` }),
      swap: (i) => ({ say: `${v.costs[i]} was typed as ${usd(swap(v.at[i]))}`, off: swap(v.at[i]) - v.at[i], how: `that would make the total too ${swap(v.at[i]) > v.at[i] ? 'high' : 'low'} by ${usd(Math.abs(swap(v.at[i]) - v.at[i]))}` }),
    };
    const sign: Slip = { say: `The refund, ${usd(v.back)}, was added instead of taken off`, off: 2 * v.back, how: `a wrong sign makes the total too high by twice the line, ${usd(2 * v.back)}` };
    const all: Slip[] = [...v.costs.flatMap((_, i) => [slip.missing(i), slip.twice(i), slip.swap(i)]), sign], alone = (s: Slip): boolean => all.filter((o) => o.off === s.off).length === 1;
    // The mistake has to be the only single one that explains the gap
    let it = v.kind === 'sign' ? sign : slip[v.kind](v.which);
    if (!alone(it)) it = all.find(alone)!;
    const off = it.off, others = rng.shuffle(all.filter((s) => s.say !== it.say)), near = level === 2 ? others.filter((s) => s.off === -off || Math.abs(Math.abs(s.off) - Math.abs(off)) <= 4 || Math.abs(s.off) === 2 * Math.abs(off) || 2 * Math.abs(s.off) === Math.abs(off)) : [], kinds = (s: Slip): string => (s === sign ? 'sign' : /missing/.test(s.say) ? 'missing' : /twice/.test(s.say) ? 'twice' : 'swap');
    const wrong: Slip[] = [];
    for (const s of [...near, ...others]) if (wrong.length < 3 && [it, ...wrong].filter((o) => kinds(o) === kinds(s)).length < 2 && !wrong.some((o) => o.off === s.off)) wrong.push(s);
    const name = companyName(rng), high = off > 0, gap = Math.abs(off);
    return {
      kind: 'choice', prompt: `Your total of what ${name} spent is ${usd(right + off)}. The company says ${usd(right)}, and this is what its departments spent. The refund is taken off the rest. You made one mistake. Which one?`,
      show: [facts([...v.costs.map((c, i) => fact(c, v.at[i], 'usdm', 0)), fact('Refund from a supplier', -v.back, 'usdm', 0)])],
      options: options(it.say, `Yes: ${it.how}.`, wrong.map((s) => [s.say, `No: ${s.how}.`] as [Rich, Rich])),
      hints: [`You are ${usd(gap)} too ${high ? 'high' : 'low'}. Look for a line of that size first.`, 'A wrong sign counts twice. Two swapped digits are off by something that divides by 9.'],
      solution: solution(ended(it.say), [
        step('The gap first, and its direction.', `${usd(Math.max(right, right + off))} - ${usd(Math.min(right, right + off))} = ${usd(gap)}`), step(`You are too ${high ? 'high' : 'low'}, and ${it.how}.`),
        step(kinds(it) === 'swap' ? `${gap} divides by 9, as it does whenever two digits next to each other have been swapped.` : kinds(it) === 'sign' ? 'Half of the gap is a line on the page. That is how a wrong sign looks.' : 'The gap is a line on the page. So it is missing, or in there twice, and the direction tells you which.'),
      ], 'Before you check every line, look at the size of the gap.', `I’m ${usd(gap)} too ${high ? 'high' : 'low'}. First I look for a line of ${usd(gap)}, which would be missing or in there twice. Then for a line of half that, which would have the wrong sign. If the gap divides by nine, two digits may be swapped. Here, ${it.say[0].toLowerCase()}${ended(it.say).slice(1)}`),
      seconds: level === 1 ? 50 : 60,
    };
  }),

  drill('desk.excel/sides', 'The two inputs of a data table', [3], (rng) => {
    const v = draw(rng, (r) => ({ low: r.step(16, 40, 2), by: r.pick([2, 4]), first: r.int(6, 9), lever: r.pick([3, 4, 5]), i: r.int(1, 2), j: r.int(1, 3) }), (v) => v.first - v.lever >= 2 && v.low - v.lever >= 6);
    const side = [0, 1, 2].map((i) => v.low + i * v.by), top = [0, 1, 2, 3].map((j) => v.first + j), name = companyName(rng);
    const run = (swapped: boolean): number => {
      const book = sheet({ B1: side[0], B2: top[0], B3: v.lever, B4: '=B1*B2-B3*B1', B7: '=B4', ...Object.fromEntries(top.map((m, j) => [`${'CDEF'[j]}7`, m])), ...Object.fromEntries(side.map((e, i) => [`B${8 + i}`, e])) });
      book.edit('Table', (e) => { e.table(range('B7:F10', S), ref(swapped ? 'B1' : 'B2', S), ref(swapped ? 'B2' : 'B1', S)); });
      return shows(book, `${'CDEF'[v.j]}${v.i + 8}`);
    };
    const e = side[v.i], m = top[v.j], good = run(false), bad = run(true);
    return {
      kind: 'number', prompt: `A small model values ${name}: EBITDA in B1, the multiple in B2, and debt of ${v.lever} times EBITDA. What is left for the owners is in B4. You build a data table from it, with EBITDA down the side and multiples across the top. Dana says, “You’ve got the two inputs the wrong way around.” Look at the cell for ${usd(e)} and ${m}x.`,
      show: [{ type: 'table', title: 'Left for the owners', head: ['EBITDA', ...top.map((x) => `${x}x`)], rows: side.map((x, i) => [usd(x), ...top.map((_, j) => (i === v.i && j === v.j ? '?' : ''))]) }],
      fields: [
        blank('good', 'It should show', good, 'usdm', { decimals: 0, traps: [trap(e * m, `Take off the debt, ${v.lever} times EBITDA.`), trap(bad, 'That is with the two inputs swapped.')] }),
        blank('bad', 'It shows', bad, 'usdm', { decimals: 0, traps: [trap(good, `That is the right answer. In the wrong table, the ${m} goes into the cell for EBITDA, and the ${e} into the cell for the multiple.`)] }),
      ],
      hints: ['“Row input” is the cell that the numbers across the top go into. “Column input” is for the numbers down the side.', `The wrong way around, EBITDA becomes ${m} and the multiple becomes ${e}.`],
      solution: solution(`It should show ${usd(good)}, and it shows ${usd(bad)}.`, [
        step('The right way around: EBITDA times the multiple, less the debt.', `${usd(e)} * ${m} - ${v.lever} * ${usd(e)} = ${usd(good)}`), step(`The wrong way around, the model gets ${usd(m)} of EBITDA and a multiple of ${e}.`, `${usd(m)} * ${e} - ${v.lever} * ${usd(m)} = ${usd(bad)}`),
        step('Without the debt you would never see it, because both ways give the same product.', `${e} * ${m} = ${e * m}, ${m} * ${e} = ${e * m}`),
      ], 'The row input takes the numbers across the top. Then check one cell of the table against the model.', `The row input is the cell that the numbers across the top go into, so here that’s the multiple. I had them swapped, and the table put ${m} in for EBITDA. I’d fix it, then type ${usd(e)} and ${m} times into the model and check that it says ${usd(good)} too.`),
      seconds: 90,
    };
  }),

  drill('desk.excel/f4', 'How many times F4?', [1, 2], (rng, level) => {
    const forms = (c: string): string[] => { const all = [c]; for (let i = 0; i < 3; i++) all.push(turnDollars(`=${all[i]}`, 1, 1)!.text.slice(1)); return all; }, cells = rng.some(['B4', 'C7', 'D12', 'A9', 'F3', 'E15', 'G6', 'B21', 'C10', 'H8', 'D5', 'A16'], 6);
    const items = cells.map((c, i) => { const all = forms(c), from = level === 1 ? 0 : (i + rng.int(0, 1)) % 4, by = level === 1 ? [1, 2, 3, 3, 2, 1][i] : rng.int(1, 3); return { from: all[from], to: all[(from + by) % 4], by }; }), order = rng.shuffle(items);
    return {
      kind: 'rapid', prompt: `You are typing formulas into the ${rng.pick(['sales', 'debt', 'staff', 'tax'])} sheet of ${companyName(rng)}, with the cursor on an address. Each time you press F4, the dollar signs go to another place. How many times do you press it?`,
      items: order.map((q) => ({ ask: `It says ${q.from}, and you want ${q.to}`, answer: q.by, unit: 'num' as const })),
      hints: ['One press holds both parts. The next one holds the number, and the one after that holds the letter.', 'After four presses you are back where you began.'],
      solution: solution('Both, then the number, then the letter, then none.', [step(`It goes around in this order: ${forms(cells[0]).join(', ')}, and then ${cells[0]} again.`), ...order.map((q) => step(`From ${q.from} to ${q.to}: ${many(q.by, 'press', 'presses')}.`))], 'One press holds everything. Two hold the row number, and three the letter.', 'One press for a single cell that every copy needs, like a tax rate. Two when a formula reads a heading across the top, three when it reads a label down the side. A fourth press takes the dollar signs off again.'),
      seconds: level === 1 ? 45 : 55,
    };
  }),
];
