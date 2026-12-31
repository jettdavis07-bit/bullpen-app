/** How a model and a page look, and how you catch what is wrong with them: colors, totals that don't add up, numbers that don't fit together, rounding, a balance sheet that is off, and what each rule of layout is there to prevent. */
import { a as an, companyName, drill, options, pct, roundTo, solution, step, sum, trap, type Drill, type Rng } from '~/drills/kit';
import type { Rich, SortTask } from '~/core/exercise';
import { fmt } from '~/core/fmt';
import { blank, cardSteps, deal, draw, mx, usd, whole, type Card } from './_kit';

const n0 = (x: number): string => fmt(x, 'num', { decimals: 0 });

// ------------------------------------------------------------------------------------------------ blue, black and green

const col = (r: Rng): string => r.pick(['B', 'C', 'D', 'E', 'F']);
const after = (c: string): string => String.fromCharCode(c.charCodeAt(0) + 1);
const INK: Card[] = [
  [(r) => `Last year’s sales, ${usd(r.pick([84.2, 126.5, 57.3, 212.8]))}, typed from the annual report`, 'blue', 'A person typed it. The page of the report goes beside it.'],
  [(r) => `Growth of ${r.int(3, 9)}% next year, which is Renata’s guess`, 'blue', 'A guess is typed in, where everybody can see it and change it.'],
  ['The tax rate, typed in once for the whole model', 'blue', 'It is typed, so it is blue. The formulas that use it are black.'],
  ['The number of shares, typed from the cover of the 10-Q', 'blue', 'It was typed in, and it comes with a source.'],
  ['The share price, typed in this morning', 'blue', 'It was typed in. Write the date beside it.'],
  [(r) => { const c = col(r); return `\`=SUM(${c}5:${c}9)\``; }, 'black', 'It is a formula that reads this sheet.'],
  [(r) => { const c = col(r); return `Next year’s sales, \`=${c}5*(1+${after(c)}4)\``; }, 'black', 'It is about the future, and a formula works it out.'],
  [(r) => { const c = col(r); return `Last year’s growth, \`=${after(c)}5/${c}5-1\``; }, 'black', 'It is about the past, and a formula works it out all the same.'],
  [(r) => { const c = col(r); return `EBITDA, \`=${c}9-${c}15\``; }, 'black', 'One line less another line, on the same sheet.'],
  [(r) => { const c = col(r); return `A check that should be zero, \`=${c}20-${c}40\``; }, 'black', 'A check is a formula like any other.'],
  [(r) => `\`=Debt!${col(r)}12\``, 'green', 'It brings a number over from the sheet called Debt.'],
  [(r) => `The share price, \`=Inputs!${col(r)}4\``, 'green', 'Whoever wants to change it has to go to the sheet called Inputs.'],
  [(r) => `Interest, \`=Debt!${col(r)}21\``, 'green', 'It is worked out on the sheet called Debt, and only shown here.'],
  [(r) => `Net income, \`=Income!${col(r)}30\``, 'green', 'It comes from the sheet called Income.'],
];
/** Formulas with a number in them. Some of those numbers will never change, and the others are somebody's opinion. */
const INSIDE: Card[] = [
  [(r) => `\`=${col(r)}5*1.0${r.int(3, 9)}\``, 'split', 'The growth rate is hidden in it. It needs a cell of its own, in blue.'],
  [(r) => `The tax, \`=${col(r)}18*25%\``, 'split', 'The tax rate is hidden in it. Put it in one cell, and let every formula read that one.'],
  [(r) => { const c = col(r); return `\`=SUM(${c}5:${c}9)+${r.int(2, 6)}\``; }, 'split', 'Somebody has added a number at the end, and nobody will remember what it was for.'],
  [(r) => `The value of the business, \`=${col(r)}12*${r.pick(['7.5', '8.5', '9.5'])}\``, 'split', 'The multiple is an opinion, so it belongs where everybody can see it.'],
  [(r) => { const c = col(r); return `\`=${c}7-${c}8-${r.pick(['1.4', '2.6', '0.8'])}\``; }, 'split', 'What is the last number? It needs a cell, a label and a source.'],
  [(r) => `The rent for one month, \`=${col(r)}14/12\``, 'black', 'A year will always have 12 months, so the 12 may stay where it is.'],
  [(r) => `From thousands to millions, \`=${col(r)}6/1000\``, 'black', 'Nobody will ever want to try another number than 1,000 there.'],
];

// ------------------------------------------------------------------------------------------------ rules, and what happens without them

const RULES: { rule: string; without: string; story: (r: Rng) => string }[] = [
  { rule: 'Keep all the inputs in one place', without: 'Somebody changes one input and never sees the other', story: (r) => `There are two tax rates in the model, and Theo has changed one of them to ${r.int(22, 24)}%` },
  { rule: 'Keep each year in the same column on every sheet', without: 'A link picks up the wrong year', story: () => 'Column E is 2027 on one sheet and 2028 on the next, and the interest is a year off' },
  { rule: 'Use one formula for the whole row', without: 'A strange cell in the fourth year goes unnoticed', story: (r) => `You checked the first year. In year ${r.int(3, 5)}, somebody had typed a number over the formula` },
  { rule: 'Write the units at the top of every sheet', without: 'Somebody is off by a factor of a thousand', story: (r) => `The lender took ${r.int(12, 48)},000 for dollars, and it was in thousands` },
  { rule: 'Put a source beside every input', without: 'In the spring nobody knows where the number came from', story: (r) => `The client asks why you used ${r.int(4, 9)}% inflation, and whoever typed it has left the bank` },
  { rule: 'Put the checks at the top of the first sheet', without: 'The model is off, and nobody scrolls down far enough to see it', story: (r) => `The balance sheet has been off by ${usd(r.int(2, 9))} for a week, and the only sign of it is in row ${r.int(180, 420)}` },
  { rule: 'Save a new version before a big change', without: 'You want to go back, and there is nothing to go back to', story: () => 'The idea with the second loan didn’t work, and you can’t get the old model back' },
  { rule: 'Give every guess a cell of its own', without: 'You are asked for 4%, and one of the five formulas stays at 5%', story: (r) => `Renata wants ${r.int(3, 6)}% growth. Five formulas have the old rate inside them, and you find four` },
  { rule: 'Put negative numbers in parentheses', without: 'A reader misses the small minus sign in front of a loss', story: (r) => `On the printed page a loss of ${usd(r.int(3, 9))} looks like a profit, because the minus sign is so thin` },
  { rule: 'Add a line only where it changes the answer', without: 'There are three hundred lines, and most of them do nothing', story: (r) => `Dana has to check ${r.step(180, 320, 20)} lines tonight, and one of them is for coffee` },
];

// ------------------------------------------------------------------------------------------------ numbers that belong together

const PRODUCTS = [['Pumps', 'Valves', 'Repairs'], ['Trailers', 'Parts', 'Rentals'], ['Doors', 'Locks', 'Service'], ['Seats', 'Tables', 'Lamps']], PLACES = ['North', 'South', 'West'];
const YEARS = ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5'], COUNT = ['', 'One', 'Two', 'Three', 'Four', 'Five'];

export const drills: Drill[] = [
  drill('desk.format/ink', 'What color is it?', [1, 2], (rng, level) => {
    const cards = level === 1 ? deal(rng, INK, { blue: 2, black: 2, green: 2 }) : deal(rng, [...INK.filter((c) => c[1] !== 'black'), ...INSIDE, INK[6], INK[9]], { blue: 1, black: 2, green: 1, split: 2 });
    return {
      kind: 'sort', prompt: `Your bank’s colors: blue for what was typed in, black for a formula, and green for a link to another sheet. ${level === 1 ? 'What color does each of these cells get?' : 'Some formulas have a number inside that somebody may want to change. Those have to be split into two cells before they get a color. Where does each of these go?'}`,
      bins: [{ id: 'blue', label: 'Blue' }, { id: 'black', label: 'Black' }, { id: 'green', label: 'Green' }, ...(level === 1 ? [] : [{ id: 'split', label: 'Split it' }])], cards,
      hints: ['Ask where the number comes from. Whether it is about the past or the future makes no difference.', level === 1 ? 'An exclamation mark in a formula means another sheet.' : 'Could anybody ask, “What if it were lower?” Then it needs a cell of its own.'],
      solution: solution(level === 1 ? 'Typed is blue, worked out is black, and brought over from another sheet is green.' : 'A number that anybody could want to change doesn’t belong inside a formula.', cardSteps(cards), level === 1 ? 'The color tells you what you may do with a cell: change the blue ones, and leave the black ones alone.' : 'No cell is half and half. Either somebody typed it, or a formula works it out.', level === 1 ? 'Blue is something a person typed in, like last year’s sales or a growth rate. Black is worked out by a formula. Green comes from another sheet. So whoever opens the model sees at once what they are free to change, and what breaks if they type over it.' : 'The trouble with a rate inside a formula is that nobody can see it. And if somebody asks for another one, I have to find every cell that has it. So it gets a cell of its own, in blue, with a label and a source. Twelve months in a year can stay, because nobody will ever change that.'),
      seconds: level === 1 ? 45 : 55,
    };
  }),

  drill('desk.format/adds', 'One number on this page is wrong', [1, 2], (rng, level) => {
    const names = rng.pick(PRODUCTS), company = companyName(rng, 'industrial');
    const v = draw(rng, (r) => {
      const cells = [0, 1, 2].map(() => [0, 1, 2].map(() => (level === 1 ? r.int(12, 78) : r.int(104, 389)))), full = [...cells.map((x) => [...x, sum(x)])], all = [...full, [0, 1, 2, 3].map((c) => sum(full.map((x) => x[c])))];
      const row = level === 1 ? r.int(0, 2) : r.int(0, 3), at = level === 1 ? r.int(0, 2) : r.int(0, 3), right = all[row][at], tens = Math.floor((right % 100) / 10), ones = right % 10, wrong = r.pick([true, false]) ? right - (right % 100) + ones * 10 + tens : right + r.pick([-20, -10, -6, 4, 10, 30]);
      return { all, row, at, right, wrong };
    }, (v) => v.wrong !== v.right && v.wrong > 9 && String(v.wrong).length === String(v.right).length && !(level === 2 && v.row < 3 && v.at < 3));
    const shown = v.all.map((x, i) => x.map((y, j) => (i === v.row && j === v.at ? v.wrong : y))), rows = [...names, 'Total'], cols = [...PLACES, 'Total'], gap = v.wrong - v.right;
    const parts = (xs: number[], skip: number): number[] => xs.filter((_, i) => i !== skip), line = shown[v.row], tower = shown.map((x) => x[v.at]);
    // A total is the sum of the other three, and any other number is the total less the other two
    const plus = (xs: number[]): string => `${xs.slice(0, 3).map(n0).join(' + ')} = ${n0(sum(xs.slice(0, 3)))}`, want = (xs: number[], i: number): string => (i === 3 ? plus(xs) : `${n0(xs[3])} - ${parts(xs.slice(0, 3), i).map(n0).join(' - ')} = ${n0(v.right)}`);
    const inRow = v.row === 3 ? 'the row of totals' : names[v.row], inCol = v.at === 3 ? 'the column of totals' : cols[v.at], where = v.row === 3 && v.at === 3 ? 'The total of everything' : v.row === 3 ? `The total for ${cols[v.at]}` : v.at === 3 ? `The total for ${names[v.row]}` : `${names[v.row]} in the ${cols[v.at]}`;
    return {
      kind: 'number', prompt: `Sales of ${company} by product and region. Every row and every column should add up to its total, and exactly one number on the page is wrong. What does it say, and what should it say?`,
      show: [{ type: 'table', title: 'Sales, in $m', head: ['', ...cols], rows: shown.map((x, i) => [rows[i], ...x]), unit: 'num', decimals: 0, totals: [3] }],
      fields: [
        blank('says', 'The wrong number says', v.wrong, 'num', { decimals: 0, traps: [trap(v.right, 'That is what it should say. The first question is what the page says now.')] }),
        blank('should', 'It should say', v.right, 'num', { decimals: 0, traps: [trap(v.wrong, 'That is what it says now.'), trap(Math.abs(gap), 'That is how far it is off.'), trap(v.wrong + gap, `You have gone the wrong way. The number on the page is too ${gap > 0 ? 'high, so take the difference off' : 'low, so add the difference'}.`)] }),
      ],
      hints: ['Add up each row, and compare it with its total. Then do the same with the columns.', `The row that is off is ${v.row === 3 ? 'the one with the totals' : names[v.row]}. Now find the column.`],
      solution: solution(`${where} says ${n0(v.wrong)}, and it should say ${n0(v.right)}.`, [
        step(`The row that doesn’t add up is ${v.row === 3 ? 'the one with the totals' : names[v.row]}. It says ${n0(line[3])} at the end.`, plus(line)),
        step(`The column that doesn’t add up is ${v.at === 3 ? 'the one with the totals' : cols[v.at]}. It says ${n0(tower[3])} at the bottom.`, plus(tower)),
        step('Both are off by the same amount, and one number stands in both of them. The other numbers in its row give you the right one.', want(line, v.at)),
        ...(gap % 9 === 0 ? [step(`It is off by ${Math.abs(gap)}, which divides by 9. Two digits have been swapped.`)] : []),
      ], 'One row and one column are off by the same amount. The mistake is where they cross.', `I add up the rows and then the columns. ${inRow[0].toUpperCase()}${inRow.slice(1)} is off by ${Math.abs(gap)}, and so is ${inCol}, so the mistake is where those two cross. It says ${n0(v.wrong)}, and it should be ${n0(v.right)}. Then I go back to the source, because I want to see that number there.`),
      seconds: level === 1 ? 75 : 95,
    };
  }),

  drill('desk.format/rules', 'What is the rule for?', [1, 2], (rng, level) => {
    const picks = rng.some(RULES, 6), used = picks.slice(0, 5), told = used.map((x) => (level === 1 ? x.without : x.story(rng))), name = companyName(rng);
    return {
      kind: 'match', prompt: level === 1 ? `You build a model of ${name} that somebody else has to use. Each rule is there because of something that has gone wrong before. Which rule prevents what?` : `Five things that went wrong with the model of ${name}. Which rule would have prevented each of them?`,
      pairs: used.map((x, i) => (level === 1 ? { left: x.rule, right: x.without } : { left: told[i], right: x.rule })), extra: picks.slice(5).map((x) => (level === 1 ? x.without : x.rule)),
      hints: ['Think of somebody who opens the file for the first time, in a hurry.', 'Which rule would have made the mistake impossible, or easy to see?'],
      solution: solution('Each rule saves the next person from one mistake.', used.map((x, i) => step(level === 1 ? `**${x.rule}.** Otherwise ${x.without[0].toLowerCase()}${x.without.slice(1)}.` : `**${told[i]}.** ${x.rule}.`)), 'It is laid out well when somebody else can change one number and find the answer without calling you.', 'Inputs in one place, the working in the middle, and the answers where people see them first. Each year sits in the same column on every sheet, and each row has one formula. The units are at the top, every input has a source, and a line of checks says whether it is all right.'),
      seconds: level === 1 ? 60 : 65,
    };
  }),

  drill('desk.format/fit', 'Which number doesn’t fit?', [1, 2], (rng, level) => {
    const name = companyName(rng), v = draw(rng, (r) => ({ sales: r.step(40, 240, 4), margin: r.pick([0.1, 0.125, 0.15, 0.2, 0.25]), times: r.int(6, 12), which: r.int(0, 2), by: r.pick([0.75, 0.8, 0.9, 1.1, 1.2, 1.25]) }), (v) => { const e = v.sales * v.margin, right = level === 1 ? [v.margin * 100, v.times, v.margin * v.times][v.which] : [v.sales, e, e * v.times][v.which], wrong = right * v.by; return whole(e, v.margin * v.times * 10) && v.margin * v.times !== 1 && whole(level === 1 ? wrong * (v.which === 2 ? 10 : 2) : wrong); });
    const ebitda = v.sales * v.margin, price = ebitda * v.times, toSales = roundTo(v.margin * v.times, 2);
    const good = [v.sales, ebitda, price, v.margin, v.times, toSales], at = (level === 1 ? 3 : 0) + v.which, page = good.map((g, i) => (i === at ? roundTo(g * v.by, 4) : g));
    const LABELS = ['Sales', 'EBITDA', 'Price', 'EBITDA margin', 'Price to EBITDA', 'Price to sales'], text = page.map((x, i) => (i < 3 ? usd(x) : i === 3 ? pct(x) : mx(x))), says = LABELS.map((l, i) => `${l}, ${text[i]}`);
    // The three ratios, each with the two amounts it is made of
    const made = [[3, 1, 0], [4, 2, 1], [5, 2, 0]] as const, value = (i: number): string => { const [, a, b] = made[i], q = page[a] / page[b]; return i === 0 ? pct(q) : mx(roundTo(q, 2)); }, holds = made.map(([r, a, b]) => Math.abs(page[a] / page[b] / page[r] - 1) < 0.001);
    const words = (i: number): string => `${usd(page[made[i][1]])} over ${usd(page[made[i][2]])} is ${value(i)}`, fixed = at < 3 ? usd(good[at]) : at === 3 ? pct(good[at]) : mx(good[at]);
    const why = (i: number): string => {
      if (i >= 3) return holds[i - 3] ? `It fits: ${words(i - 3)}.` : `It is off, and so is another ratio. What the two have in common is ${['sales', 'EBITDA', 'the price'][at]}.`;
      const ok = made.findIndex(([, a, b], k) => holds[k] && (a === i || b === i));
      return `It fits: ${words(ok)}, as the page says.`;
    };
    const others = rng.some([0, 1, 2, 3, 4, 5].filter((i) => i !== at), 3).sort((x, y) => x - y), failing = holds.flatMap((h, i) => (h ? [] : [i])), fine = holds.flatMap((h, i) => (h ? [i] : []));
    return {
      kind: 'choice', prompt: `The page on ${name} goes to the client in ten minutes, and exactly one of these six numbers is wrong. You can work most of them out again. Which one is it?`,
      show: [{ type: 'table', rows: LABELS.map((l, i) => [l, text[i]]) }],
      options: options(says[at], level === 1 ? `Yes: ${words(at - 3)}, and the page says ${text[at]}.` : `Yes: both of the ratios that use it are off, and the third one fits.`, others.map((i) => [says[i], why(i)] as [Rich, Rich])),
      hints: ['Work out the three ratios from the three amounts. Which of them are off?', level === 1 ? 'If only one of the three is off, the amounts are right and that ratio is wrong.' : 'If two of the three are off, look for the amount that is in both.'],
      solution: solution(`${LABELS[at]}: the page says ${text[at]}, and it should say ${fixed}.`, [
        ...made.map(([r], i) => step(`${LABELS[r]}. The page says ${text[r]}${holds[i] ? ', so that fits' : ', so something is off'}.`, `${usd(page[made[i][1]])} // ${usd(page[made[i][2]])} = ${value(i)}`)),
        step(level === 1 ? 'Only one of the three is off, so the three amounts are right and that ratio is wrong.' : `Two of them are off, and ${LABELS[made[fine[0]][0]].toLowerCase().replace('ebitda', 'EBITDA')} fits. The amount that is in both of the others is ${['sales', 'EBITDA', 'the price'][at]}.`),
      ], 'Work out again what you can. Reading alone doesn’t find a number that looks normal.', level === 1 ? `I’d divide. ${words(at - 3)}, and the page says ${text[at]}. The other two ratios fit, so the amounts are right, and it’s that one.` : `I’d divide. ${failing.map((i) => words(i)).join(', and ')}, and neither is what the page says. Both use ${['sales', 'EBITDA', 'the price'][at]}, and the third ratio fits, so it’s ${['sales', 'EBITDA', 'the price'][at]}. I’d look it up again before I change it.`),
      seconds: level === 1 ? 50 : 70,
    };
  }),

  drill('desk.format/check', 'Since when is it off?', [1, 2], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const from = rng.int(1, 4), off = 2 * rng.int(2, 24), sign = rng.pick([1, -1]), row = YEARS.map((_, i) => (i + 1 >= from ? sign * off : 0));
      return {
        kind: 'number', prompt: `The balance sheet of ${name} doesn’t balance. The last line shows assets less liabilities and equity, and it should be zero in every year. Somebody has made one mistake. In which year do you look, and for a line of what size?`,
        show: [{ type: 'table', head: ['In $m', ...YEARS], rows: [['Difference', ...row]], unit: 'usdm', decimals: 0 }],
        fields: [
          blank('year', 'Look in year', from, 'num', { decimals: 0, traps: [trap(5, 'The last year only carries it along. When does it show up for the first time?')] }),
          blank('missing', 'If a line is missing, it is', off, 'usdm', { decimals: 0, traps: [trap(off / 2, 'That is for a wrong sign. A missing line is off by itself, once.')] }),
          blank('sign', 'If a line has the wrong sign, it is', off / 2, 'usdm', { decimals: 0, traps: [trap(off, 'A wrong sign counts twice: once for what isn’t taken off, and once for what is added.'), trap(off * 2, 'Halve it. A wrong sign counts twice.')] }),
        ],
        hints: ['A balance sheet carries everything along. A mistake that was made once shows up again in every year after it.', `${usd(off)} added in place of taken off would move the total by ${usd(2 * off)}.`],
        solution: solution(`Year ${from}. Look for ${usd(off)} that is missing, and then for ${usd(off / 2)} with the wrong sign.`, [
          step(from === 1 ? 'It is off from the first year on, by the same amount. So it happened once, in year 1, and has been carried along.' : `Year ${from - 1} still balances, and from year ${from} on it is off by the same amount. So it happened once, in year ${from}, and has been carried along.`),
          step(`A line that is missing leaves a gap of its own size, so look for ${usd(off)}.`), step('A line with the wrong sign counts twice.', `${usd(off / 2)} * 2 = ${usd(off)}`),
        ], 'Start in the first year that is off. Then look for the whole gap, and for half of it.', `I’d start in year ${from}, because it happened once and has been carried along since. I’d look for ${an(usd(off))} line that is in one statement and missing from another. Then for ${usd(off / 2)} with the wrong sign, because that counts twice. And I’d never type the difference into “other.”`),
        seconds: 45,
      };
    }
    const v = draw(rng, (r) => ({ a: r.int(1, 3), b: r.int(2, 5), first: r.int(-18, 18), second: r.int(-18, 18) }), (v) => v.b > v.a && Math.abs(v.first) >= 3 && Math.abs(v.second) >= 3 && v.first + v.second !== 0 && Math.abs(v.first) !== Math.abs(v.second) && Math.abs(v.first + v.second) !== Math.abs(v.first));
    const row = YEARS.map((_, i) => (i + 1 >= v.a ? v.first : 0) + (i + 1 >= v.b ? v.second : 0)), later = v.first + v.second, x = Math.abs(v.first), y = Math.abs(v.second), show = (n: number): string => (n < 0 ? `-${usd(-n)}` : usd(n));
    return {
      kind: 'number', prompt: `The balance sheet of ${name} is off, and there are two mistakes in it. The last line shows assets less liabilities and equity. When was each of them made, and how large is it? Leave out the minus signs.`,
      show: [{ type: 'table', head: ['In $m', ...YEARS], rows: [['Difference', ...row]], unit: 'usdm', decimals: 0 }],
      fields: [
        blank('a', 'The first one, in year', v.a, 'num', { decimals: 0 }), blank('x', 'Its size', x, 'usdm', { decimals: 0 }),
        blank('b', 'The second one, in year', v.b, 'num', { decimals: 0 }), blank('y', 'Its size', y, 'usdm', { decimals: 0, traps: [trap(Math.abs(later), `The first mistake is still in there. What has changed since year ${v.b - 1}?`)] }),
      ],
      hints: ['A mistake shows up in its own year and stays there in every year after it.', 'Go from left to right, and look at where the difference changes, and by how much.'],
      solution: solution(`${usd(x)} in year ${v.a}, and another ${usd(y)} in year ${v.b}.`, [
        step(`The difference changes for the first time in year ${v.a}, to ${show(v.first)}.`), step(`It stays there until it changes again in year ${v.b}, from ${show(v.first)} to ${show(later)}. That change is the second mistake.`, `${show(later)} - ${v.first < 0 ? `(${show(v.first)})` : show(v.first)} = ${show(v.second)}`),
        step(`Find the one in year ${v.a} first. Then the second one stands alone, and it is easier to see.`),
      ], 'Each change in the difference is a new mistake. Its size is the change, not the total.', `There are two, because the difference changes twice. In year ${v.a} it goes to ${show(v.first)}, and in year ${v.b} it moves by another ${usd(y)}. I’d fix year ${v.a} first, and then the rest of the line shows only the second one.`),
      seconds: 70,
    };
  }),

  drill('desk.format/rounding', 'Rounding, or a mistake?', [1, 2], (rng, level) => {
    // The largest gap that rounding can leave is half of the last digit for each part, and for the total too when it was rounded as well
    const card = (r: Rng, bad: boolean): SortTask['cards'][number] => {
      if (level === 1) {
        const n = r.int(3, 5), v = draw(r, (q) => ({ parts: Array.from({ length: n }, () => q.int(8, 62)), off: bad ? q.pick([-6, -5, -4, 4, 5, 6, 9, -9]) : q.pick([-1, 1]) }), (v) => sum(v.parts) === 100 + v.off), top = n / 2;
        return { text: `${v.parts.map((p) => `${p}%`).join(', ')}. Total: 100%`, bin: bad ? 'mistake' : 'round', why: bad ? `They add up to ${sum(v.parts)}%. ${COUNT[n]} parts can be off by ${pct(top / 100)} at most, and this is ${pct(Math.abs(v.off) / 100)}.` : `They add up to ${sum(v.parts)}%. ${COUNT[n]} rounded parts can easily be off by 1%.` };
      }
      const n = r.int(3, 4), v = draw(r, (q) => ({ parts: Array.from({ length: n }, () => q.int(21, 489)), off: bad ? q.pick([-18, -9, 9, 18, 10, -10, 27]) : q.pick([-1, 1]) }), (v) => new Set(v.parts).size === n), one = (x: number): string => (x / 10).toFixed(1), total = sum(v.parts) - v.off;
      return { text: `${v.parts.map((p) => `$${one(p)}m`).join(', ')}. Total: $${one(total)}m`, bin: bad ? 'mistake' : 'round', why: bad ? `They add up to $${one(sum(v.parts))}m, which is off by $${one(Math.abs(v.off))}0m`.replace(/(\.\d)0m$/, '$1m') + `. Rounding can explain $${((n + 1) * 0.05).toFixed(2)}m at most.` : `They add up to $${one(sum(v.parts))}m, which is off by $0.1m. Each number was rounded to the nearest $0.1m, so that can happen.` };
    };
    const cards = rng.shuffle([card(rng, false), card(rng, false), card(rng, true), card(rng, true)]), name = companyName(rng);
    return {
      kind: 'sort', prompt: level === 1 ? `Four lines from a book about ${name}. Every percentage was rounded to a whole number, and none of these totals fits exactly. Which gaps could be rounding, and which have to be a mistake?` : `Four totals from the accounts of ${name}. Every number, the total as well, was rounded to the nearest $0.1m, and none of them fits exactly. Which gaps could be rounding, and which have to be a mistake?`,
      bins: [{ id: 'round', label: 'Could be rounding' }, { id: 'mistake', label: 'Has to be a mistake' }], cards,
      hints: ['Rounding moves a number by half of its last digit at most.', level === 1 ? 'Four parts can be off by 2% together, if all of them were rounded the same way.' : 'With three parts and a total there are four rounded numbers, and each can be off by $0.05m. Together that is $0.2m.'],
      solution: solution('A gap of one in the last digit is usually rounding. A larger one needs a reason.', cardSteps(cards), 'Rounding can explain half of the last digit for each number that was rounded, and no more.', 'If it’s off by one in the last digit, that’s probably rounding: each line was rounded, and I’m adding the rounded ones. I’d use the exact figures if I can get them, or add a note that totals may not add up because of rounding. If it’s off by more than that, I’d look for a wrong number.'),
      seconds: level === 1 ? 60 : 75,
    };
  }),
];
