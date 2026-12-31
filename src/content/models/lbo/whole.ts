/** A whole buyout against the clock, laid out or from an empty page, and one that somebody was careless with. */
import type { ModelRun, ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { broken, cellIn, emptyPage, firstToShow, laidOut, reading, type Mistake, type Where } from '../kit';
import { build, draw, YEARS } from './_page';

const USES = ['buy', 'advice', 'loan_fees', 'till', 'uses_total'], SOURCES = ['term_in', 'notes_in', 'managers', 'sponsor', 'sources_total'];
/** The rows that are filled in for 2027 to 2031. What stands in 2026 is a link, and it stays. */
export const LINES = ['revenue', 'ebitda', 'da', 'fee_cost', 'int_term', 'int_notes', 'pretax', 'taxes', 'profit', 'back', 'capex', 'nwc', 'free', 'required', 'swept', 'term', 'notes', 'cash', 'net_debt', 'leverage', 'cover', 'sale', 'owners', 'moic', 'irr', 'over'] as const;
export const FILL: readonly Where[] = ['ev', ...USES.map((k) => [k, 'cost'] as const), ...SOURCES.map((k) => [k, 'money'] as const), ...LINES.flatMap((key) => YEARS.map((y) => [key, y] as const))];

function hour(rng: Rng): ModelRun {
  const w = build(draw(rng), 'Brindlewick Filters'), { n, $, pct } = reading(w), best = YEARS.reduce((a, y) => (n('irr', y) > n('irr', a) ? y : a));
  return laidOut(w, FILL,
    `The sponsor puts in ${$('sponsor', 'money')} and makes ${pct('irr', 2031, 1)} a year if it sells in 2031, which is ${n('moic', 2031).toFixed(2)} times the money. The term loan falls from ${$('term', 2026)} to ${$('term', 2031)}. ${best === 2031 ? 'Waiting pays: no earlier year has a higher IRR.' : `The best IRR is in ${best}, at ${pct('irr', best, 1)}, although the multiple of money is lower then.`} On the real books, part of the price is written off each year. After a purchase of shares that saves no tax, so only net income is lower.`,
    { sponsor: 3, swept: 2, free: 2, irr: 2 });
}

function empty(rng: Rng): ModelRun {
  const w = build(draw(rng), 'Quillhaven Labels', true), { $, pct, n } = reading(w);
  return emptyPage(w, 'Model', [['a_total', 2], ['a_check', 3], ['a_free', 3], ['a_term', 3], ['a_cover', 1], ['a_leverage', 1], ['a_moic', 2], ['a_irr', 2], ['a_over', 1], ['a_early', 1], ['a_lower', 2]],
    `The sponsor puts in ${$('a_check')} of the ${$('a_total')} and gets ${n('a_moic').toFixed(2)} times its money back in five years, which is ${pct('a_irr', undefined, 1)} a year. The fund wants ${pct('target', undefined, 0)}. If the next buyer pays one turn less, the return is ${pct('a_lower', undefined, 1)}.`);
}

/** What people really do to a buyout model. Each spoils one cell. */
function careless(rng: Rng): ModelRun {
  const w = build(draw(rng), 'Cobblewick Doors'), { n, $, pct } = reading(w), at = cellIn(w, 'Model'), before = (y: number): number => y - 1;
  const twice = (y: number): Mistake => ({
    at: ['swept', y], typed: `=-MIN(MAX(0,${at('cash', before(y))}+${at('free', y)}-${at('min_cash')}),${at('term', before(y))}+${at('required', y)})`,
    say: `The sweep of ${y} forgot that the required payment comes out of the same cash. The money was spent twice, and the company ended the year below its minimum.`,
    hint: 'The company needs the same amount of cash in every year. Look for the year that ends with less.',
  });
  const allRevenue = (y: number): Mistake => ({
    at: ['nwc', y], typed: `=-${at('revenue', y)}*${at('nwc_pct')}`,
    say: `Working capital in ${y} was a share of all revenue. Only the increase has to be paid for, because the rest was paid for in earlier years.`,
    hint: 'One year ties up far more working capital than its neighbors, and revenue did nothing special.',
  });
  // One year of a row that no longer does what its neighbors do.
  const rows: ((y: number) => Mistake)[] = [
    twice,
    allRevenue,
    (y) => ({
      at: ['back', y], typed: `=${at('da', y)}`,
      say: `The loan fees were taken off profit in ${y} and never put back. They were paid on the first day, so no cash left for them this year, and free cash flow was too low.`,
      hint: 'Two costs in the profit part take no cash. Are both of them put back in every year?',
    }),
    (y) => ({
      at: ['taxes', y], typed: `=(${at('ebitda', y)}-${at('da', y)})*${at('tax')}`,
      say: `The tax of ${y} was worked out before interest. Interest can be deducted, and that is one of the reasons for using so much debt.`,
      hint: 'Divide taxes by profit before tax in each year. The rate should never change.',
    }),
    (y) => ({
      at: ['int_term', y], typed: `=${at('term', 2026).replace(/([A-Z]+)(\d+)/, '$$$1$$$2')}*(${at('sofr', y)}+${at('spread')})`,
      say: `Interest in ${y} was charged on the loan of the first day, because somebody had put dollar signs where none belong. By then part of it was repaid.`,
      hint: 'Divide the interest of each year by what was owed as the year began, and compare it with SOFR plus the spread.',
    }),
    (y) => ({
      at: ['capex', y], typed: `=${at('revenue', y)}*${at('capex_pct')}`,
      say: `Capital spending came in as a plus in ${y}. Buying machines brought in money, and all of it went to the lenders.`,
      hint: 'Read the signs across the cash lines. Everything that costs money should be in brackets.',
    }),
  ];
  const day: Mistake[] = [
    {
      at: ['sponsor', 'money'], typed: `=${at('uses_total', 'cost')}-SUM(${at('term_in', 'money')}:${at('notes_in', 'money')})`,
      say: `The sponsor’s check ignored the ${$('stays')} from the managers, so the sources came to more than the uses. Every return after it was measured against too much money.`,
      hint: 'There are two checks at the bottom. One of them does not come to zero.',
    },
    {
      at: ['loan_fees', 'cost'], typed: `=${at('term_in', 'money')}*${at('loan_fee')}`,
      say: 'The fee was charged on the term loan alone. The notes cost the same fee, and the sponsor has to pay for it.',
      hint: 'Work out the fee on the loans yourself. The Inputs sheet says what it is charged on.',
    },
    {
      at: ['ev'], typed: `=${at('ebitda', 2027)}*${at('multiple')}`,
      say: 'The price was worked out on the EBITDA of 2027. The multiple on the Inputs sheet is paid on the EBITDA of 2026, so the price was too high by a year of growth.',
      hint: 'Divide enterprise value by the EBITDA of 2026. Do you get the multiple from the Inputs sheet?',
    },
  ];
  /** Not for 2031, where it is right. */
  const fiveYears = (y: number): Mistake => ({
    at: ['irr', y], typed: `=${at('moic', y)}^(1/${at('t', 2031)})-1`,
    say: `The IRR of ${y} spread the gain over five years, although the company was sold after ${['two', 'three', 'four'][y - 2028]}. The return looked much worse than it was.`,
    hint: 'Let one dollar grow at the IRR for the number of years. It should come to the multiple of money in every column.',
  });
  const sale: ((y: number) => Mistake)[] = [
    (y) => ({
      at: ['owners', y], typed: `=${at('sale', y)}-${at('term', y)}+${at('cash', y)}`,
      say: `The notes were forgotten in ${y}. They were never repaid on the way, so all of them comes out of the price before the owners get a dollar.`,
      hint: 'Take what the owners get away from the price, year by year, and compare the difference with net debt.',
    }),
    (y) => ({
      at: ['moic', y], typed: `=${at('owners', y)}/${at('sponsor', 'money')}`,
      say: `In ${y} the money of all owners was divided by what the sponsor alone put in. The managers own a part of it too.`,
      hint: 'Money back for each dollar: whose money is on top, and whose is underneath?',
    }),
    (y) => ({
      at: ['irr', y], typed: `=(${at('moic', y)}-1)/${at('t', y)}`,
      say: `The IRR of ${y} was the gain divided by the number of years. A return earns a return on itself, so the true yearly rate is lower than that average.`,
      hint: 'Let one dollar grow at the IRR for the number of years. It should come to the multiple of money in every column.',
    }),
    fiveYears,
  ];
  function* tries(): Generator<ModelRun> {
    for (let i = 0; i < 12; i++) {
      // A year each, so that no two mistakes stand in one column. The first two never come together: both leave a year short of cash, and the hint for one would point at the other.
      const [y1, y2, y3, y4] = rng.shuffle(YEARS.slice(1)), [a, b] = rng.some(rng.chance(0.5) ? rows.slice(1) : [twice, ...rows.slice(2)], 2), [c, d] = rng.some(sale, 2), swap = (c === fiveYears && y3 === 2031) || (d === fiveYears && y4 === 2031);
      const run = broken(w, [a(y1), b(y2), rng.pick(day), c(swap ? y4 : y3), d(swap ? y3 : y4)], ''), bad = reading({ ...w, data: run.start }), right = n('irr', 2031), said = bad.n('irr', 2031);
      yield { ...run, answer: `With all five put right, the sponsor makes ${pct('irr', 2031, 1)} a year if it sells in 2031. The page you were given said ${bad.pct('irr', 2031, 1)}${Math.abs(right - said) < 0.005 ? ', which is close, although the return of another year was far off' : ''}.` };
    }
  }
  return firstToShow(tries());
}

export const models: ModelTask[] = [
  {
    id: 'lbo.hour', kind: 'test', title: 'A buyout in an hour', blurb: 'Sources and uses, five years of cash, two loans and a sale in any year. The rows are there, and the formulas are yours.',
    skills: ['lbo.returns', 'lbo.su', 'lbo.debt'], level: 3, minutes: 60, from: 'dana',
    note: 'Brindlewick makes filters for factory air, and a fund buys it at the end of 2026. The Inputs sheet has everything you need, and the Model sheet has the rows. Fill them in.\n\n- Interest runs on what was owed as the year began. The term loan costs SOFR plus its spread.\n- The fees on the loans are paid on the first day and spread over seven years. That part lowers profit and tax, and no cash leaves for it later.\n- All interest can be deducted. In life there is a limit, and you can ignore it here.\n- The term loan gets its required payment first, and then every spare dollar above the minimum cash. The notes are repaid at the sale.\n- Sponsor and managers own the company in proportion to what they put in.\n- Payments on the loan, capital spending and working capital are minuses.\n\nDo the day of the deal first. Then build 2027 from top to bottom and fill right.',
    make: hour,
    say: 'I start with the price and the uses, and the sponsor’s equity is whatever the other sources leave open. Then I take operations down to EBITDA, interest on opening balances, tax and free cash flow. That cash makes the required payment and sweeps the term loan, and the closing balance sets next year’s interest. At the exit I take the multiple times EBITDA, take off net debt, and compare the rest with what went in. I show several exit years, because nobody knows today when the sale will be.',
  },
  {
    id: 'lbo.empty-page', kind: 'test', title: 'A buyout from an empty page', blurb: 'An input sheet, eleven labels, ninety minutes. This is the kind of modeling test that private equity funds give.',
    skills: ['lbo.returns', 'lbo.debt', 'lbo.exit'], level: 3, minutes: 90, from: 'renata',
    note: 'Quillhaven prints labels for medicine bottles. The Inputs sheet has all you need, and the Model sheet has eleven labels. Build the model underneath them any way you like, and link the answers to it. I mark the answers, and then I change the inputs to see whether your model is alive.\n\n- The deal closes at the end of 2026, free of cash and debt. Working capital is a share of extra revenue.\n- Interest runs on opening balances. Deduct all of it, although the law has a limit.\n- Loan fees are paid on the first day. For profit and tax they are spread over their years.\n- Spare cash above the minimum repays the term loan. The notes stay until the sale.\n- Free cash flow is after interest and tax, before any repayment.\n- Debt to EBITDA counts both loans and ignores cash. Interest is without the fees.\n- Sponsor and managers share the sale price less net debt in proportion to what they put in.',
    make: empty,
    say: 'I put sources and uses first, because the equity check depends on it. Then I build one year from revenue to free cash flow, with interest on opening balances so that nothing runs in a circle. I add the debt schedule, check that net debt falls by exactly the free cash flow, and copy across. Returns come last: the exit price less net debt over the equity that went in. Then I move the exit multiple and the leverage and look at what the return does.',
  },
  {
    id: 'lbo.careless', kind: 'fix', title: 'A buyout with five mistakes', blurb: 'The return looks odd, and the committee meets in the morning. Find the five wrong cells.',
    skills: ['lbo.returns', 'lbo.debt', 'desk.format'], level: 3, minutes: 15, from: 'theo',
    note: 'The committee sees this one tomorrow. A fund wants to buy Cobblewick, which makes doors, and somebody changed the model after I had checked it. I count five mistakes, all on the Model sheet, each in one cell. The Inputs sheet is right, and all the interest is deducted on purpose.\n\nThere are two checks at the bottom, and they do not catch everything. Four of the mistakes sit in a row where the other years are fine, so read across. The fifth is on the day of the deal, where there is nothing to compare it with. For that one you have to know what the line should say.',
    make: careless,
    say: 'I start with the day of the deal: do sources equal uses, and does the price divide back into the multiple? Then I read across every row for the year that differs. I look at signs in the cash lines, at whether interest follows the balance, and at whether cash ever falls below the minimum. At the exit I check that all the debt comes off, that the money back is divided by all the money that went in, and that the IRR over the years gives the multiple again.',
  },
];
