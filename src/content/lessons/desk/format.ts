/** A model that works and that nobody can check. How long the checker needs, the cell that breaks its row, and what a number typed into a formula costs. */
import { $, ask, dial, field, keep, options, out, pct, play, scene, solution, step, text, trap, type Lesson, type Rng } from '~/learn/kit';

/** Thirty rows, ten years. Dana reads a formula in ten seconds, and a row that is one formula all the way across only once. It is 6:40, and the page is due at seven. */
const ROWS = 30, YEARS = 10, A_MINUTE = 6, HAVE = 20;
const reading = (clean: number) => { const formulas = clean + (ROWS - clean) * YEARS; return { formulas, minutes: formulas / A_MINUTE }; };
const clock = (minutes: number): string => { const m = 40 + minutes; return m < 60 ? `6:${m}` : `7:${String(m - 60).padStart(2, '0')}`; };

/** One cell of a row that is not like the others. `at` is its column, and `b1` and `b2` are the ones before it. */
const ODD: { cell(at: string, b1: string, b2: string): string; why: string }[] = [
  { cell: (_, b1) => `=${b1}5*1.05`, why: 'The growth rate is typed into it. Change row 4, and this year stays where it is.' },
  { cell: (_, b1) => `=${b1}5*(1+${b1}4)`, why: 'It uses the growth rate of the year before.' },
  { cell: (at, _, b2) => `=${b2}5*(1+${at}4)`, why: 'It starts from the year before last, so one year of growth is missing.' },
  { cell: () => '243.1', why: 'Somebody typed over the formula. The number may be right today, and it will never move again.' },
];
const COLS = ['B', 'C', 'D', 'E', 'F'];
function salesRow(rng: Rng) {
  const at = rng.int(2, 4), odd = rng.pick(ODD);
  return { at: at - 1, why: odd.why, cells: COLS.slice(1).map((c, i) => ({ name: `${c}5`, says: i + 1 === at ? odd.cell(c, COLS[i], COLS[i - 1]) : `=${COLS[i]}5*(1+${c}4)` })) };
}

export const lesson: Lesson = {
  id: 'desk.format',
  title: 'The model works. So why can nobody check it?',
  blurb: 'Read a page the way Dana reads it, twenty minutes before it goes out, and take away what slows her down.',
  minutes: 7,
  steps: [
    text('It is 6:40 in the evening. Your model goes to the client at seven, and Dana has to check it before that. She scrolls through it once and puts her pen down.\n\n“I can’t check this in twenty minutes,” she says. And yet you have been through every number in it yourself.'),
    ask({
      kind: 'choice', seconds: 25,
      prompt: 'What is her problem?',
      options: options('In most rows, the formula changes somewhere on the way.', 'So she cannot read one cell and trust the rest of the row. She has to read them all.', [
        ['There are too many numbers on the page.', `It has ${ROWS} rows and ten years, which is not a big page. Laid out well, it takes her five minutes.`],
        ['It has no logo, no borders and no colors.', 'The colors would help her, and we will get to them. They do not tell her whether a formula is right.'],
        ['She thinks that you have made a mistake.', 'She always does. That is her job, and the page has to let her find it.'],
      ]),
      solution: solution('She cannot trust a row after one look.', [step('When a row is one formula, written once and copied across, she reads the first cell, sees that the others match, and goes on. When it changes on the way, she has to read them all.')]),
    }),
    play({
      title: 'How long does she need?',
      text: `The page has ${ROWS} rows and ten years, so it has 300 formulas. Say she reads one in ten seconds. In a row that is one formula all the way across, she only has to read it once.`,
      dials: [dial('clean', 'Rows with one formula', 'int', 4, [0, ROWS, 2])],
      work: ({ clean }) => {
        const { formulas, minutes } = reading(clean), late = minutes - HAVE;
        return {
          out: [out('Formulas she has to read', formulas, { unit: 'int' }), out('Minutes she needs', minutes, { unit: 'int', strong: true }), out('Minutes she has', HAVE, { unit: 'int', linked: true })],
          say: late > 0 ? `She is done at ${clock(minutes)}. The client has been waiting for ${late} minutes.` : late === 0 ? 'She is done at seven, with no time left to fix anything.' : `She is done at ${clock(minutes)}, with ${-late} minutes left to fix what she found.`,
        };
      },
      goal: {
        text: 'Get her done by seven.',
        done: ({ clean }) => reading(clean).minutes <= HAVE,
        hint: 'Each row that is one formula saves her nine others.',
        after: 'Twenty rows of the thirty have to be one formula, and not a single number came off the page. That is what a good layout does: the next person has less to read. Keep each year in the same column on every sheet, too, and all the inputs in one place.',
      },
    }),
    ask((rng) => {
      const { at, why, cells } = salesRow(rng);
      return {
        kind: 'choice', fixed: true, seconds: 40,
        prompt: 'Dana holds `Ctrl` and presses the key to the left of the 1. Now the page shows its formulas. This is the row for sales, and the growth rates are in row 4. Which cell does she circle?',
        options: cells.map((c, i) => ({ text: `${c.name}: \`${c.says}\``, correct: i === at || undefined, why: i === at ? why : 'Last year’s sales, times one plus this year’s growth.' })),
        solution: solution(`${cells[at].name}. The others are one formula, moved along.`, [step(`It should be \`=${COLS[at]}5*(1+${COLS[at + 1]}4)\`, like its neighbors.`), step('Read along the row. They should all have the same shape, and the one that is different stands out.')]),
      };
    }),
    ask((rng) => {
      const sales = rng.pick([100, 200, 300, 500]), [was, now] = rng.pick([[0.1, 0.2], [0.2, 0.1]]), page = sales * (1 + now) * (1 + was), right = sales * (1 + now) ** 2, within = { abs: 0.5, rel: 0 };
      return {
        kind: 'number', seconds: 60,
        prompt: `Sales are ${$(sales)}. Somebody typed ${pct(was)} growth into the formula of each of the next two years. At 6:50 the client asks for ${pct(now)}. You change the first year and miss the second. What does the page say for the second year, and what should it say?`,
        fields: [
          field('page', 'The page says', page, 'usdm', { decimals: 0, within, traps: [trap(right, 'That is what it should say. The second year still has the old rate in it.'), trap(sales * (1 + was) ** 2, 'That was before you changed anything. The first year has the new rate now.')] }),
          field('right', 'It should say', right, 'usdm', { decimals: 0, within, traps: [trap(sales * (1 + 2 * now), 'The second year grows from the first one, which is already bigger.')] }),
        ],
        hints: ['Take one year at a time. The second year starts from the answer of the first.'],
        solution: solution(`${$(page)}, and it should be ${$(right)}.`, [
          step('The first year has the new rate, and the second one still has the old one.', `${$(sales)} * ${1 + now} * ${1 + was} = ${$(page)}`),
          step('With the new rate in both:', `${$(sales)} * ${1 + now} * ${1 + now} = ${$(right)}`),
          step('Nothing on the page looks broken. That is the trouble with a [[hard-code]]. Give the growth rate a cell of its own, with a label, and let the formulas read it: `=B5*(1+C4)`.'),
        ]),
      };
    }),
    ask({
      kind: 'sort', seconds: 50,
      prompt: 'Now the colors. Blue is a number that somebody typed. Black is worked out by a formula. Green comes from another sheet. Which color is each of these?',
      bins: [{ id: 'blue', label: 'Blue' }, { id: 'black', label: 'Black' }, { id: 'green', label: 'Green' }],
      cards: [
        { text: 'Last year’s sales, copied by hand from the annual report', bin: 'blue', why: 'Somebody typed it. Write the page it came from next to it.' },
        { text: 'Last year’s growth, from two years of sales', bin: 'black', why: 'A formula works it out. That it is in the past makes no difference.' },
        { text: 'Next year’s growth, the way Renata sees it', bin: 'blue', why: 'It is a guess, and somebody typed it. This is the one people will want to change.' },
        { text: 'Next year’s sales', bin: 'black', why: 'Worked out from the two above.' },
        { text: 'The tax rate, read from the sheet called Inputs', bin: 'green', why: 'To change it, you go to that sheet.' },
      ],
      hints: ['Past or future does not matter. Ask how the number got into the cell.'],
      solution: solution('Blue is typed, black is worked out, and green comes from another sheet.', [step('So anybody can see in a second what they may change, and what will break if they type over it. Look at the last thing you moved in this lesson: the number on the dial was blue, because it was yours to change.')]),
    }),
    scene(
      ['renata', 'This morning the balance sheet was out by $2m. What did you do, type two into “other”?'],
      ['theo', 'We looked for it. It was out by $2m in the first year and in every year after that. So one thing was missing in the first year, and the rest just carried it along.'],
      ['dana', 'If you type it into “other,” the check says OK for as long as the model lives, and the mistake is still in there.'],
    ),
    ask({
      kind: 'choice', seconds: 35,
      prompt: 'It is five to seven. The line of checks at the top says OK: the balance sheet balances, and the cash agrees. Dana still stops at one line. Which one?',
      options: options('EBITDA margin: about 15% in the past, and 28% by the end of the forecast', 'It balances perfectly well, and the client will ask how that is supposed to happen. No check can see that. Somebody has to look.', [
        ['Sales: up 4% a year in the past, and up 5% a year from now on', 'That is close to what the company has been doing.'],
        ['Capital spending: 3% of sales in the past, and 3% from now on', 'It goes on the way it was. That can be wrong, too, but nothing about it is strange.'],
        ['The tax rate: 25% in every year of the forecast, typed in blue', 'It is an ordinary assumption, in the right color.'],
      ]),
      solution: solution('The margin.', [step('A balanced model can still be wrong. Put the forecast next to the past, and ask what would have to happen for it to come true.')]),
    }),
    ask({
      kind: 'recall', talk: 40, seconds: 75,
      prompt: 'Your turn, out loud. “You’re building a model that somebody else has to use. How do you lay it out?”',
      points: [
        { id: 'apart', must: true, text: 'Inputs together in one place, apart from the working and the answers.' },
        { id: 'row', must: true, text: 'One formula for a whole row, and each year in the same column on every sheet.' },
        { id: 'labels', text: 'Colors, units, and a source next to each input.' },
        { id: 'checks', text: 'Checks at the top, where nobody can miss them.' },
        { id: 'test', text: 'Somebody can change one input and find the answer without calling you.' },
      ],
      solution: solution('I keep the inputs in one place, the working in the middle, and the answers where people see them first. Each year is in the same column on every sheet, and each row is one formula copied across, so you can read the first cell and trust the rest. Inputs are blue, with a source next to them. The units are at the top, and so is a line of checks. I know that it works when somebody can change one input and find the answer without calling me.', [step('Inputs apart, one formula for each row, colors and sources, checks at the top.')]),
      follow: [
        { ask: 'Why are some of the numbers blue and others black?', answer: 'Blue was typed by a person, and black is worked out by a formula. So you can see what you may change, and where the opinions are. Many banks use green for a number that comes from another sheet.' },
        { ask: 'What’s wrong with `=B4*1.05`?', answer: 'The 5% is hidden in it. Nobody can see what growth you assumed, and to change it you have to find every cell where somebody typed it. Miss one, and the model still runs and is wrong. The 5% needs a cell of its own.' },
        { ask: 'This page goes to the client in ten minutes. What do you check?', answer: 'Names first. Then every number that is on it twice, because they have to agree. Then the ones I can work out in my head. Then units, dates and footnotes. Last, I open the file that is really going out and go through it to the end.' },
      ],
    }),
    keep('Lay a page out for the person who has to check it: one formula for each row, and every assumption in a cell of its own. Then there is time left to ask whether the numbers make sense.'),
  ],
};
