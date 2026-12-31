/** A company that sells swimming pool chemicals and ends its year in March: building the last twelve months, and putting every company on the same ones. */
import { calendarize, ltm } from '~/finance/multiples';
import { $, ask, dial, fact, facts, field, keep, options, out, play, roundTo, scene, solution, step, sum, text, trap, until, x, type Lesson, type Rng } from './_kit';

/** EBITDA by quarter: April to June, July to September, October to December, January to March. Then April to June again. */
const YEAR = [36, 30, 2, 12], OLD = YEAR[0], NEW = 48, FULL = sum(YEAR), LATEST = ltm({ fiscalYear: FULL, thisYear: NEW, lastYear: OLD }).value;
const months = (v: Record<string, number>) => 12 * v.year + 3 * v.now + 3 * v.then;

/** A peer: EBITDA in this report and in the next one, and its enterprise value. */
const PEER = { first: 90, second: 108, ev: 990 }, PRINTED = PEER.ev / PEER.first;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const peer = (yearEnd: number) => calendarize({ yearEnd, first: PEER.first, second: PEER.second });
const count = (n: number) => (n === 1 ? '1 month' : `${n} months`);

const PART = [{ n: 3, words: 'three', end: 'March' }, { n: 6, words: 'six', end: 'June' }, { n: 9, words: 'nine', end: 'September' }];
const another = (rng: Rng) => until(rng, (r) => {
  const part = r.pick(PART), year = r.pick([100, 120, 140, 160, 200, 240]), then = 5 * Math.round((year * part.n) / 60) + r.pick([-5, 0, 5]), now = then + r.pick([-30, -20, -10, 10, 20, 30]);
  const value = ltm({ fiscalYear: year, thisYear: now, lastYear: then }).value;
  return { part, year, then, now, value, ev: roundTo(value * r.pick([6, 6.5, 7, 7.5, 8, 8.5, 9, 10, 11, 12]), 6) };
}, (d) => d.now >= 0.7 * d.then && d.now <= 1.5 * d.then && d.year !== 120);

export const lesson: Lesson = {
  id: 'val.ltm',
  title: 'Their year ended in March and it is September. What did they earn?',
  blurb: 'How to get twelve fresh months out of old reports, and why every company on a page needs the same twelve.',
  minutes: 8,
  steps: [
    text('This company sells chemicals for swimming pools. It makes most of its money from April to September, and its accounting year ends in March.\n\nIt is September now, and somebody wants to buy it. The first thing they ask is what the company earns in a year.'),
    play({
      title: 'Build the latest twelve months',
      text: `Three numbers have been reported. [[EBITDA]] was ${$(FULL)} in the year to March, ${$(NEW)} from April to June of this year, and ${$(OLD)} from April to June of last year. Slide one to the right to add it, to the left to take it away, or to the middle to leave it out.`,
      dials: [dial('year', 'The year to March', 'num', 1, [-1, 1, 1], 0), dial('now', 'April to June, this year', 'num', 0, [-1, 1, 1], 0), dial('then', 'April to June, last year', 'num', 0, [-1, 1, 1], 0)],
      work: (v) => {
        const n = months(v);
        return {
          out: [out('Months in total', n, { unit: 'num', decimals: 0 }), out('EBITDA in total', v.year * FULL + v.now * NEW + v.then * OLD, { decimals: 0, strong: true })],
          say: v.year === 1 && v.now === 1 && v.then === -1 ? 'Twelve months, and they are the latest twelve.'
            : v.year === 1 && v.now === 0 && v.then === 0 ? 'Twelve months, but they stop in March. The newest quarter is missing.'
            : v.year === 1 && v.now === 1 && v.then === 0 ? 'Fifteen months. There are two springs in it, one from each year.'
            : v.year === 1 && v.now === -1 && v.then === 1 ? 'It adds up to twelve, but last spring is in there twice and this spring is taken away.'
            : n > 12 ? `${n} months. That is more than a year.`
            : n > 0 ? `${count(n)}. That is less than a year.`
            : 'You have taken away as much time as you put in, or more.',
          chart: { kind: 'bar', title: 'How often each quarter is counted', labels: ['Last spring', 'Summer', 'Fall', 'Winter', 'This spring'], values: [v.year + v.then, v.year, v.year, v.year, v.now], unit: 'num' },
        };
      },
      goal: {
        text: 'Build the latest twelve months, with no month missing and none counted twice.',
        done: (v) => v.year === 1 && v.now === 1 && v.then === -1,
        hint: 'Add the new quarter first. Then count the months you have, and ask which of them are in there twice.',
        after: `The full year already has a spring in it, and it is the old one. So the new spring goes in and the old one comes out. ${$(FULL)} plus ${$(NEW)} less ${$(OLD)} is ${$(LATEST)}.`,
      },
    }),
    scene(
      ['theo', `Why go to this trouble? The annual report says ${$(FULL)}, and an auditor has checked it.`],
      ['dana', 'It stops in March. This spring was a third better than the last one, and the buyer is paying for the company as it is now.'],
      ['theo', 'So it is the full year, plus this year so far, less the same months of last year.'],
      ['dana', 'Yes. That is the [[last twelve months]], or LTM. It works whenever a company’s year ends, so you can do it for every company on the page.'],
    ),
    ask((rng) => {
      const d = another(rng), { words, end, n } = d.part;
      return {
        kind: 'number', seconds: 75,
        prompt: `Another company ends its year in December, and it has now reported the ${words} months to ${end}. What is its LTM EBITDA, and what multiple of that is it worth?`,
        show: [facts([fact('EBITDA, last full year', d.year, 'usdm', 0), fact(`EBITDA, ${words} months to ${end} this year`, d.now, 'usdm', 0), fact(`EBITDA, ${words} months to ${end} last year`, d.then, 'usdm', 0), fact('Enterprise value', d.ev, 'usdm', 0)])],
        fields: [
          field('ltm', 'LTM EBITDA', d.value, 'usdm', { decimals: 0, traps: [
            trap(d.year + d.now, `That is ${12 + n} months. The ${words} months of last year are too old now, so take them off.`),
            trap(d.year + d.then - d.now, 'The new months go in and the old ones come out. You did it the other way around.'),
            trap((d.now * 12) / n, `You stretched ${words} months over a whole year. The rest of the twelve months has been reported, so use it.`),
          ] }),
          field('multiple', 'EV / LTM EBITDA', d.ev / d.value, 'x', { decimals: 1, within: { abs: 0.051 }, traps: [trap(d.ev / d.year, 'That is the multiple of the last full year.'), trap(d.ev / (d.year + d.now), `You divided by ${12 + n} months of EBITDA.`)] }),
        ],
        hints: [`Which ${words} months are in the full year, and are more than twelve months old?`, 'Full year, plus this year so far, less the same months of last year.'],
        solution: solution(`LTM EBITDA is ${$(d.value)}, so it is worth ${x(d.ev / d.value)}.`, [
          step(`Start with the full year and add the new ${words} months.`, `${d.year} + ${d.now} = ${d.year + d.now}`),
          step(`That is ${12 + n} months. Take off the oldest ${words}.`, `${d.year + d.now} - ${d.then} = ${d.value}`),
          step('Divide enterprise value by it.', `${d.ev} / ${d.value} = ${roundTo(d.ev / d.value, 2)}`),
        ]),
      };
    }),
    scene(
      ['renata', 'Our company is at 9x the last twelve months. You have put it next to a peer at 8x. Eight times what?'],
      ['theo', 'Eight times what it should make next year.'],
      ['renata', 'So which of the two is cheaper?'],
      ['dana', 'Nobody can tell from this page. Use the same twelve months for both. The last twelve have happened, so there is less to argue about. Next year is fairer to a company that is growing, if you trust the forecast.'],
    ),
    play({
      title: 'This year, but whose?',
      text: `Even “this year” can mean two things. The other companies on the page end their year in December. This peer reports ${$(PEER.first)} of EBITDA for its year, and analysts expect ${$(PEER.second)} for its next one. Its [[enterprise value]] is ${$(PEER.ev)}, so the page says ${x(PRINTED, 1)}. You choose the month in which its year ends.`,
      dials: [dial('end', 'Month its year ends', 'num', 12, [1, 12, 1], 0)],
      work: ({ end }) => {
        const c = peer(end), [a, b] = c.months;
        return {
          out: [out('From this report', (PEER.first * a) / 12), out('From the next one', (PEER.second * b) / 12), out('January to December', c.value), out('EV / EBITDA', PEER.ev / c.value, { unit: 'x', strong: true })],
          say: end === 12 ? 'Its year ends in December, like the others. The page is right.' : `Its year ends in ${MONTHS[end - 1]}. For January to December you need ${count(a)} from this report and ${b} from the next.`,
        };
      },
      goal: {
        text: `The page says ${x(PRINTED, 1)}. Find a year end that makes that too high by 1x or more.`,
        done: ({ end }) => PRINTED - PEER.ev / peer(end).value >= 1 - 1e-9,
        hint: 'Move it to the left. The earlier its year ends, the more of January to December is missing from its report.',
        after: `If its year ends in June, half of the months in this report are from last year. The company is growing, so those months make it look too small, and ${x(PRINTED, 1)} should be ${x(PEER.ev / peer(6).value, 1)}. Putting every company on the same twelve months is called [[calendarization]]. It counts every month as equal, so for a pool company you would add up quarters instead.`,
      },
    }),
    ask({
      kind: 'choice', seconds: 35,
      prompt: `Back to the pool company. Its owner says, “We made ${$(NEW)} last quarter, so we make ${$(4 * NEW)} a year.” When is it fair to take one quarter times four?`,
      options: options('When the quarters are alike, as with a monthly fee that few customers cancel', 'Then one quarter tells you about the other three. Spring at a pool company tells you nothing about its fall.', [
        ['When it is the newest quarter that the company has reported', 'The newest quarter here is the spring, and there is only one spring in a year.'],
        ['When the company has grown a lot since the last annual report', 'The last twelve months have the new quarter in them already. Growth does not make a fall quarter as good as a spring one.'],
        ['When an auditor has checked the numbers for that quarter', 'Then the quarter is right. It still says nothing about the other three.'],
      ]),
      solution: solution('When the quarters are alike.', [
        step(`The pool company made ${$(YEAR[2])} from October to December and ${$(YEAR[3])} from January to March, so this much in fall and winter together.`, `${YEAR[2]} + ${YEAR[3]} = ${YEAR[2] + YEAR[3]}`),
        step(`So ${$(4 * NEW)} is a year with four springs in it. One period stretched over a whole year is called a run rate. Ask which period it was before you use it.`),
      ]),
    }),
    ask({
      kind: 'recall', talk: 40, seconds: 65,
      prompt: 'Say it out loud. “What is LTM EBITDA, how do you get to it, and why would you use it?”',
      points: [
        { id: 'build', must: true, text: 'The last full year, plus this year so far, less the same months of last year.' },
        { id: 'old', must: true, text: 'Why you take those months off: the full year has a set of them already, and it is the old set.' },
        { id: 'number', text: `An example, such as ${$(FULL)} plus ${$(NEW)} less ${$(OLD)}, which is ${$(LATEST)}.` },
        { id: 'why', text: 'What it is for: the latest twelve months for every company, whenever its year ends.' },
        { id: 'mix', text: 'Never put a multiple of next year’s EBITDA on the last twelve months.' },
      ],
      solution: solution(`LTM means the last twelve months. The number in an annual report gets old. So I take the last full year, add this year so far, and take off the same months of last year, because the full year has those in it already. If the year was ${$(FULL)}, the new quarter ${$(NEW)} and the same quarter a year ago ${$(OLD)}, that is ${$(LATEST)}. It gives me the latest twelve months for every company, whenever its year ends. And if the peers are on next year’s EBITDA, then ours has to be as well.`, [step('Say how you build it, give an example, and then say what it is for.')]),
      follow: [
        { ask: 'Would you do the same with its debt?', answer: 'No. Debt and cash are amounts on one day, so I take the newest balance sheet. I only do this for things that add up over the months, such as sales and EBITDA.' },
        { ask: 'What would make LTM the wrong number to use?', answer: 'A company that has changed. Say it borrowed money and bought another company three months ago. All of the new debt is there, but only three months of the new profit. So I would add the nine months that are missing.' },
      ],
    }),
    keep('LTM is the last full year, plus this year so far, less the same months of last year. Before you compare two multiples, check that they cover the same twelve months.'),
  ],
};
