/** A column of 2,000 numbers without the mouse, the empty cell that spoils the total, and one formula that has to fit sixteen cells. Windows keys. */
import { many } from '~/drills/kit';
import { ask, dial, field, keep, options, out, play, scene, solution, step, text, trap, type Lesson } from '~/learn/kit';

/** Row 1 has the heading, and 2,000 numbers start in row 2. One cell further down may be empty. */
const FIRST = 2, COUNT = 2000, EACH = 50, WHOLE = COUNT * EACH;
const stop = (empty: number) => ({ row: empty - 1, count: empty - FIRST, total: (empty - FIRST) * EACH });
/** What Theo got, and the row of the empty cell that explains it. */
const GOT = 65_000, HOLE = GOT / EACH + FIRST;

/** A price list: order sizes in A2 to A5, prices in B1 to E1, and one formula in B2, copied over the sixteen cells between them. */
const SIZES = [10, 20, 30, 40], PRICES = [2, 3, 5, 7];
type Cell = [col: number, row: number];
const SIZE: Cell = [0, 1], PRICE: Cell = [1, 0];
/** What is held after so many presses of F4, first the letter and then the number: nothing, both, the number, the letter. The test presses the real key in the app's own spreadsheet. */
const HELD = [[false, false], [true, true], [false, true], [true, false]];
const written = ([col, row]: Cell, presses: number): string => `${HELD[presses][0] ? '$' : ''}${'ABCDE'[col]}${HELD[presses][1] ? '$' : ''}${row + 1}`;
/** The cell that a copy reads, when it stands so many columns to the right of B2 and so many rows below it. */
const moved = ([col, row]: Cell, presses: number, right: number, down: number): Cell => [HELD[presses][0] ? col : col + right, HELD[presses][1] ? row : row + down];
/** What one cell shows. A copy that has lost its way reads other copies, so this goes back until it finds a size or a price. A1 is empty. */
function shown([col, row]: Cell, first: number, second: number): number {
  if (!col) return SIZES[row - 1] ?? 0;
  if (!row) return PRICES[col - 1];
  return shown(moved(SIZE, first, col - 1, row - 1), first, second) * shown(moved(PRICE, second, col - 1, row - 1), first, second);
}
const copied = (first: number, second: number) => ({
  right: SIZES.flatMap((size, r) => PRICES.filter((price, c) => shown([c + 1, r + 1], first, second) === size * price)).length,
  c3: shown([2, 2], first, second),
  wrote: `=${written(SIZE, first)}*${written(PRICE, second)}`,
  reads: `=${written(moved(SIZE, first, 1, 1), first)}*${written(moved(PRICE, second, 1, 1), second)}`,
});

export const lesson: Lesson = {
  id: 'desk.excel',
  title: 'Dana took your mouse. How do you add up 2,000 rows?',
  blurb: 'The few keys to learn first, what the dollar signs do, and the one thing to look at before you press Enter.',
  minutes: 7,
  steps: [
    text('Dana unplugs your mouse and puts it in her drawer. On your screen there is a column with 2,000 sales in it, and you are at the top.\n\n“Get me the total,” she says. “You can have this back at five.”'),
    ask({
      kind: 'choice', seconds: 25,
      prompt: 'First you have to get to the last number. How?',
      options: options('Hold `Ctrl` and press the down arrow once.', 'It jumps to the last number before an empty cell. Remember that part.', [
        ['Hold the down arrow until you are there.', 'That works, one row at a time, and there are 2,000 of them.'],
        ['Press `Page Down` until the numbers stop.', 'That works, one screen at a time. With 40 rows on a screen it takes 50 presses.'],
        ['Press `Ctrl+End`, which goes to the end.', 'It goes to the end of the whole sheet: the lowest row in use, in the last column in use. That can be another column.'],
      ]),
      solution: solution('`Ctrl+Down`.', [step('With `Shift` held as well, it also selects everything on the way: `Ctrl+Shift+Down`.')]),
    }),
    play({
      title: 'Three keys, and one empty cell',
      text: `To keep it simple, every sale is $${EACH}, so the total has to be $100,000. \`Ctrl+Down\` takes you to the last number, \`Down\` to the empty cell under it, and \`Alt+=\` writes the sum.\n\nNow suppose there is also an empty cell somewhere in the middle. Move it, and see what the same three keys give you.`,
      dials: [dial('empty', 'Row of the empty cell', 'int', COUNT + FIRST, [102, COUNT + FIRST, 100])],
      work: ({ empty }) => {
        const s = stop(empty), left = COUNT - s.count;
        return {
          out: [out('Ctrl+Down stops in row', s.row, { unit: 'int' }), out('Numbers in the sum', s.count, { unit: 'int' }), out('Your total', s.total, { unit: 'usd', decimals: 0, strong: true }), out('The real total', WHOLE, { unit: 'usd', decimals: 0, linked: true })],
          say: left ? `The sum stops at the empty cell. The other ${left.toLocaleString('en-US')} numbers are not in it.` : 'The empty cell is the one under the last number, so nothing is missing.',
        };
      },
      goal: {
        text: `Theo pressed exactly these keys and got $${GOT.toLocaleString('en-US')}. Which row had the empty cell in it?`,
        done: ({ empty }) => empty === HOLE,
        hint: `Every number is $${EACH}. How many of them are in $${GOT.toLocaleString('en-US')}?`,
        after: `Row ${HOLE.toLocaleString('en-US')}. $${GOT.toLocaleString('en-US')} looks like a total as much as $100,000 does. What gives it away is the row in which you stopped. So look at it before you press \`Enter\`: 2,000 numbers that start in row 2 end in row 2,001.`,
      },
    }),
    scene(
      ['renata', 'Does anybody hire people for their shortcuts?'],
      ['dana', 'No. But I can see in a minute whether somebody has spent hours in a spreadsheet, and whether they check where they landed.'],
      ['theo', 'And your eyes stay on the numbers. With the mouse, you keep leaving them to look for a button.'],
    ),
    play({
      title: 'One formula, sixteen cells',
      text: 'The next page is a price list. Four order sizes stand in `A2` to `A5`, and four prices in `B1` to `E1`. You write size times price once, in `B2`, and copy it over all sixteen cells.\n\nWhen a formula is copied, its addresses move along with it. A dollar sign holds a letter or a number still. Each press of `F4` puts the dollar signs in another place.',
      dials: [dial('first', 'F4 presses on A2', 'int', 0, [0, 3, 1]), dial('second', 'F4 presses on B1', 'int', 0, [0, 3, 1])],
      work: ({ first, second }) => {
        const c = copied(first, second), all = SIZES.length * PRICES.length;
        return {
          out: [out('Right answers, out of 16', c.right, { unit: 'int', strong: true }), out('Cell C3 shows', c.c3, { unit: 'int' }), out('Cell C3 should show', SIZES[1] * PRICES[1], { unit: 'int', linked: true })],
          say: `You wrote \`${c.wrote}\`. In C3 the copy says \`${c.reads}\`. ${c.right === all ? 'That is the size in column A times the price in row 1.' : 'It should read the size in A3 and the price in C1.'}`,
        };
      },
      goal: {
        text: 'Get all sixteen answers right with one formula.',
        done: ({ first, second }) => copied(first, second).right === SIZES.length * PRICES.length,
        hint: 'All the sizes are in column A, and all the prices are in row 1. Which letter and which number have to stay?',
        after: '`=$A2*B$1`. The sizes are all in column A, so the letter A is held. The prices are all in row 1, so the number 1 is held. Hold both parts, as in `$A$2`, only when every copy needs that one cell, such as a tax rate.',
      },
    }),
    ask({
      kind: 'match', seconds: 45,
      prompt: 'Six keys to learn first, for Excel on Windows. Which one does what?',
      pairs: [
        { left: 'Jump to the last number in the column', right: '`Ctrl+Down`' },
        { left: 'Write the sum of the numbers above', right: '`Alt+=`' },
        { left: 'Copy the first formula to the rest of the row', right: '`Ctrl+R`' },
        { left: 'Hold an address still', right: '`F4`' },
        { left: 'Open a formula and see which cells it uses', right: '`F2`' },
        { left: 'Choose how a number is shown', right: '`Ctrl+1`' },
      ],
      hints: ['One of the letters stands for “right.”'],
      solution: solution('Jump, sum, copy, hold, open, format.', [
        step('`Ctrl+D` does the same as `Ctrl+R`, but down the column. On many laptops you also hold `Fn` for `F2` and `F4`. On a Mac some of the six are different.'),
        step('The page called “The keyboard” has a real sheet to practice on. Ten minutes there do more than any list.'),
      ]),
    }),
    ask((rng) => {
      const often = rng.pick([120, 160, 200, 240]), short = 3, [rare, long] = rng.pick([[2, 60], [3, 60], [4, 60], [4, 30], [6, 30], [8, 30]]);
      const a = (often * short) / 60, b = (rare * long) / 60;
      return {
        kind: 'number', seconds: 50,
        prompt: `There are many more. Which one do you learn next? The first saves you ${short} seconds, and you would use it ${often} times a day. The second saves you ${long === 60 ? 'a whole minute' : 'half a minute'}, and you would use it ${rare} times a day. How many minutes does each one save you in a day?`,
        fields: [
          field('often', 'The first one, in minutes a day', a, 'num', { decimals: 0, traps: [trap(often * short, 'Those are seconds. Divide by 60.')] }),
          field('rare', 'The second one, in minutes a day', b, 'num', { decimals: 0, traps: [trap(rare * long, 'Those are seconds. Divide by 60.')] }),
        ],
        hints: ['Times a day, times the seconds each time, divided by 60.'],
        solution: solution(`${many(a, 'minute')} and ${many(b, 'minute')}. Learn the first one.`, [
          step('The first one saves little each time, and you use it all day.', `${often} * ${short} / 60 = ${a}`),
          step('The second one is the better trick, and you hardly need it.', `${rare} * ${long} / 60 = ${b}`),
          step('So notice what your hand keeps going to the mouse for. That is the next key to learn.'),
        ]),
      };
    }),
    ask({
      kind: 'recall', talk: 35, seconds: 75,
      prompt: 'Your turn, out loud. “Put the mouse down. You’re at the top of a column with 2,000 numbers in it. Get me the total.”',
      points: [
        { id: 'down', must: true, text: 'Ctrl and the down arrow, to jump to the last number.' },
        { id: 'sum', must: true, text: 'Down once more, then Alt and equals.' },
        { id: 'check', must: true, text: 'You check the range before you press Enter.' },
        { id: 'gap', text: 'An empty cell in the middle stops the jump, and the sum with it.' },
      ],
      solution: solution('Control and the down arrow take me to the last number. I go one cell further down and press Alt and equals, which writes the sum. Before I press Enter, I read the range. If the numbers start in row 2, 2,000 of them end in row 2,001. If the range stops earlier, there’s an empty cell somewhere in the column, and I’d be adding up only part of it.', [step('Jump, one down, sum, and look at where you landed.')]),
      follow: [
        { ask: 'What do the dollar signs in a formula do?', answer: 'They hold part of the address still when the formula is copied. If the growth rate is in C1 and sales run down column B, I write `=B5*$C$1`. Copied down, B5 becomes B6, and every row still reads C1.' },
        { ask: 'This total looks wrong to me. How would you find out why?', answer: 'I read the range first, because a row may have been added below it. Then I add it up another way and look at the gap. If the gap is twice one of the numbers, that one may have the wrong sign. Then I follow it back to a number somebody typed.' },
        { ask: 'Why do people tell you to use INDEX and MATCH instead of VLOOKUP?', answer: 'VLOOKUP counts columns. If somebody inserts one, it brings back the wrong column without any warning. INDEX and MATCH points at the column itself, so it moves along. In a recent Excel, XLOOKUP does the same thing more simply.' },
      ],
    }),
    keep('Learn the keys that you would use all day, a few at a time. And look at where you landed, because half a column has a total, too.'),
  ],
};
