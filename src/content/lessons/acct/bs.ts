/** A balance sheet that is off by $30m: why the two sides have to match, and how to find the line that broke it. */
import { totalBs, totalCf } from '~/finance/statements';
import { cr, dr, settle } from '~/finance/walk';
import { $, ask, dial, keep, options, out, play, scene, solution, step, text, until, type Block, type Draft, type Lesson, type Rng } from './_kit';

/** A company on its first day: money from owners and a bank, some of it spent on trucks. */
function firstDay(v: Record<string, number>) {
  const trucks = (v.owners + v.bank) * v.spent;
  const m = settle({ postings: [dr('cash', v.owners + v.bank - trucks), dr('ppe', trucks, 'capex'), cr('debt', v.bank, 'debtIssued'), cr('commonStock', v.owners, 'stockIssued')] }).moves, of = (id: string) => m[id] ?? 0;
  return { cash: of('bs.cash'), trucks: of('bs.ppe'), bank: of('bs.debt'), owners: of('bs.commonStock'), assets: of('bs.assets'), claims: of('bs.claims') };
}

/** What changed in the year. All of it goes through cash except the depreciation. */
interface Moves { profit: number; depreciation: number; owed: number; trucks: number; loan: number; dividend: number }
interface Slip { says: string; why: string; gap: number; cash?: number; receivables?: number; ppe?: number; debt?: number; retained?: number }
/** One change that never reached its own line. */
const FORGOTTEN: ((m: Moves) => Slip)[] = [
  (m) => ({ says: 'The new loan never reached the bank loan line', why: `The cash flow statement brings in ${$(m.loan)}. The bank loan is the same as last year.`, gap: m.loan, debt: -m.loan }),
  (m) => ({ says: 'The new trucks never reached the trucks line', why: `The cash flow statement spends ${$(m.trucks)} on trucks. The trucks line only shows the depreciation.`, gap: -m.trucks, ppe: -m.trucks }),
  (m) => ({ says: 'The dividend never came off the owners’ line', why: `The cash flow statement pays out ${$(m.dividend)}. The owners’ line went up by the whole profit.`, gap: -m.dividend, retained: m.dividend }),
];
/** One change that went into cash the wrong way round. */
const BACKWARDS: ((m: Moves) => Slip)[] = [
  (m) => ({ says: 'The change in what customers owe was added to cash', why: `Customers owe ${$(m.owed)} more, so that cash has not come in and should come off. Here it is added.`, gap: 2 * m.owed, cash: 2 * m.owed, receivables: 2 * m.owed }),
  (m) => ({ says: 'The new loan was taken off cash', why: `A new loan of ${$(m.loan)} brings cash in. Here it is taken off.`, gap: -2 * m.loan, cash: -2 * m.loan, debt: -2 * m.loan }),
];
const ALL = [...FORGOTTEN, ...BACKWARDS];

/** Two short statements with one mistake in them. The gap points at one line only. */
function hunt(rng: Rng, from: ((m: Moves) => Slip)[]): Draft {
  const { m, was, make } = until(rng, (r) => ({
    m: { profit: r.step(30, 60, 2), depreciation: r.step(6, 20, 2), owed: r.step(6, 24, 2), trucks: r.step(24, 60, 2), loan: r.step(12, 40, 2), dividend: r.step(6, 24, 2) },
    was: { cash: r.step(60, 120, 10), receivables: r.step(40, 90, 10), ppe: r.step(150, 300, 10), debt: r.step(60, 140, 10) }, make: r.pick(from),
  }), ({ m, make }) => {
    const gap = Math.abs(make(m).gap), sizes = Object.values(m);
    return new Set([...sizes, ...sizes.map((x) => 2 * x)]).size === 12 && sizes.filter((x) => x === gap || 2 * x === gap).length === 1;
  });
  const slip = make(m), before = totalBs({ ...was, retained: was.cash + was.receivables + was.ppe - was.debt });
  const cf = totalCf({ netIncome: m.profit, da: m.depreciation, receivables: -m.owed + (slip.receivables ?? 0), capex: -m.trucks, debtIssued: m.loan + (slip.cash ? slip.debt ?? 0 : 0), dividends: -m.dividend });
  const bs = totalBs({ cash: before.cash + cf.change, receivables: before.receivables + m.owed, ppe: before.ppe + m.trucks - m.depreciation + (slip.ppe ?? 0), debt: before.debt + m.loan + (slip.cash ? 0 : slip.debt ?? 0), retained: before.retained + m.profit - m.dividend + (slip.retained ?? 0) });
  const off = bs.assets - bs.claims, wrong = rng.shuffle(ALL.filter((f) => f !== make)).slice(0, 3).map((f) => f(m)), size = $(Math.abs(off)), half = $(Math.abs(off) / 2), backwards = BACKWARDS.includes(make);
  const show: Block[] = [
    { type: 'table', title: 'Balance sheet', head: ['$ in millions', 'Last year', 'This year'], decimals: 0, totals: [3, 6, 7], rows: [['Cash', before.cash, bs.cash], ['Customers owe', before.receivables, bs.receivables], ['Trucks', before.ppe, bs.ppe], ['Total assets', before.assets, bs.assets], ['Bank loan', before.debt, bs.debt], ['Owners', before.retained, bs.retained], ['Total claims', before.claims, bs.claims], ['Check', 0, off]] },
    { type: 'table', title: 'Cash flow statement, this year', head: ['$ in millions', ''], decimals: 0, totals: [6], rows: [['Profit', cf.netIncome], ['Depreciation', cf.da], ['Customers owe more', cf.receivables], ['New trucks', cf.capex], ['New loan', cf.debtIssued], ['Dividend', cf.dividends], ['Change in cash', cf.change]] },
  ];
  return {
    kind: 'choice', show, seconds: 60,
    prompt: `The sheet is off by ${size}. Which of these happened?`,
    options: options(slip.says, slip.why, wrong.map((w) => [w.says, `That would leave a gap of ${$(Math.abs(w.gap))}. This one is ${size}.`])),
    hints: [`Look for ${size} on the cash flow statement, then for ${half}.`, `Take the line you found and compare its change with the same line on the balance sheet.`],
    solution: solution(`${slip.says}.`, [
      backwards ? step(`Nothing on the cash flow statement is ${size}. Half of it is ${half}, and that is there. So something went the wrong way.`, `2 * ${Math.abs(off) / 2} = ${Math.abs(off)}`) : step(`The cash flow statement has a line of exactly ${size}. So that change reached cash and never reached its own line.`),
      step(slip.why),
    ]),
  };
}

export const lesson: Lesson = {
  id: 'acct.bs',
  title: 'Why won’t this balance sheet balance?',
  blurb: 'What the two sides are, why they have to match, and how to find the line that broke them.',
  minutes: 6,
  steps: [
    text('It is late, and the model is due in the morning. At the bottom of the [[balance sheet]] there is a row called Check. It should say zero. Yours says 30.\n\nSo the company owns $30m more than anyone has a claim on, and that cannot be. Some line is wrong. Before you go looking, find out why the two sides have to match at all.'),
    play({
      title: 'Try to pull the two sides apart',
      text: 'This company is one day old. You decide where its money comes from and how much of it goes on trucks. Watch the two totals.',
      dials: [dial('owners', 'The owners put in', 'usdm', 40, [20, 60, 5], 0), dial('bank', 'The bank lends', 'usdm', 10, [0, 80, 5], 0), dial('spent', 'Share of it spent on trucks', 'pct', 0.5, [0, 1, 0.1], 0)],
      work: (v) => {
        const d = firstDay(v);
        return {
          out: [out('Everything it owns', d.assets, { strong: true }), out('Every claim on it', d.claims)],
          table: { type: 'table', head: ['It owns', '', 'Claims on it', ''], rows: [['Cash', d.cash, 'The bank', d.bank], ['Trucks', d.trucks, 'The owners', d.owners], ['Total', d.assets, 'Total', d.claims]], totals: [2] },
          say: d.trucks ? `Buying trucks turned ${$(d.trucks)} of cash into ${$(d.trucks)} of trucks. That moves things around on one side and leaves the total alone.` : 'All of the money is still in the bank account.',
        };
      },
      goal: {
        text: 'Own $100m of things with no more than $25m from the owners.',
        done: (v) => firstDay(v).assets >= 99.999 && v.owners <= 25,
        hint: 'Somebody has to pay for the rest.',
        after: 'The bank paid for the rest, so the bank has a claim on the rest. The totals never came apart, because they count the same money twice: once as what it was spent on, and once as who it came from.',
      },
    }),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'Next, $15m of tires arrive. The supplier will be paid in a month. What happens to the two totals today?',
      options: options('Both go up by $15m', 'The tires are something it owns, and the supplier has a claim until it is paid.', [
        ['Only what it owns goes up', 'Then nobody would be waiting for the money. The supplier is owed $15m.'],
        ['Neither one moves until it pays', 'The tires are in the yard and the bill is real, so both count from today.'],
        ['Tires go up, cash goes down, and the totals stay', 'That is what paying on the spot would do. No cash has moved yet.'],
      ]),
      solution: solution('Both totals go up by $15m.', [step('The tires go under what the company owns, as [[inventory]].'), step('The unpaid bill goes on the other side, as [[accounts payable]]. Suppliers can pay for things too, for a while.')]),
    }),
    {
      type: 'walk', title: 'Back to the gap of $30m',
      lines: [
        { say: 'Every line on the [[cash flow statement]] is also a change on the balance sheet. Cash takes one side of it, and some other line has to take the other.' },
        { say: '**Look for the gap itself.** Say a new loan of $30m reached cash and never reached the loan line. The sheet is off by exactly $30m.' },
        { say: '**Then look for half of it.** Say $15m was added to cash and should have been taken off. Cash is wrong twice: the $15m that never came off, and the $15m that was put on.', math: '2 * 15 = 30' },
        { say: '**Then check last year.** If last year was off by the same amount, the mistake is in last year and this one only carried it along.' },
      ],
    },
    ask((rng) => hunt(rng, FORGOTTEN)),
    scene(
      ['theo', 'I could type the difference into “Other liabilities” and go home.'],
      ['dana', 'Then the check says zero and the sheet is still wrong. You had one mistake. Now you have two, and one of them is hidden.'],
      ['hollis', 'A sheet can balance and still be wrong. Forget a loan completely, the cash and the debt, and both sides are short by the same amount. The check will never tell you.'],
    ),
    ask((rng) => hunt(rng, BACKWARDS)),
    ask({
      kind: 'recall', talk: 25, seconds: 50,
      prompt: 'Say it out loud, as if to an interviewer. “Why does a balance sheet have to balance?”',
      points: [
        { id: 'paid', must: true, text: 'Everything the company owns was paid for by someone.' },
        { id: 'who', must: true, text: 'That was either people it owes, such as lenders and suppliers, or its owners.' },
        { id: 'same', text: 'So the two sides are the same money, seen as what was bought and who paid.' },
        { id: 'profit', text: 'Profit that is kept belongs to the owners, so it adds to both sides.' },
      ],
      solution: solution('Everything a company owns was paid for with money from somewhere: lenders, suppliers, or its owners, whose part includes the profit the company kept. One side lists what the money bought. The other lists who it came from. It is the same money, so the totals match.', [step('Assets are what the money was spent on. Liabilities and equity are where it came from.')]),
      follow: [{ ask: 'If it balances, is it right?', answer: 'No. It only shows that the two sides agree. If something was left off both sides, it still balances.' }],
    }),
    keep('Both sides of a balance sheet count the same money: what it bought, and who it came from. When they differ, look for the gap on the cash flow statement, then for half of it.'),
  ],
};
