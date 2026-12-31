/** A DCF from an empty page against the clock, and one that somebody was careless with. */
import type { ModelRun, ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { broken, cellIn, emptyPage, firstToShow, reading, type Mistake } from '../kit';
import { build, draw, YEARS } from './_page';

function test(rng: Rng): ModelRun {
  const w = build(draw(rng), 'Merriweather Valve'), { n, pct, x } = reading(w), d = (key: string): string => `$${n(key).toFixed(2)}`;
  return emptyPage(w, 'Model', [['a_wacc', 2], ['a_near', 3], ['a_far', 2], ['a_ev', 3], ['a_after', 1], ['a_price', 3], ['a_upside', 1], ['a_sold', 2], ['a_bump', 3]],
    `At a WACC of ${pct('a_wacc', undefined, 1)} a share is worth ${d('a_price')} if the cash grows ${pct('g', undefined, 1)} forever, and ${d('a_sold')} if the company is sold at ${x('multiple')} EBITDA. One more point of WACC takes $${(n('a_price') - n('a_bump')).toFixed(2)} off the first number.`);
}

/** What people really do to a DCF. Each spoils one cell. */
function careless(rng: Rng): ModelRun {
  const c = draw(rng), w = build(c, 'Hobnail Safety Gear'), { n } = reading(w), at = cellIn(w, 'Model'), before = (y: number): number => y - 1;
  // One year of a row that no longer does what its neighbors do.
  const rows: ((y: number) => Mistake)[] = [
    (y) => ({
      at: ['tied', y], typed: `=${at('nwc', y)}-${at('nwc', before(y))}`,
      say: `The sign of working capital was the wrong way around in ${y}. The balance grows with revenue, and that takes cash. Here it brought some in.`,
      hint: 'Working capital grows every year in this forecast. So what should the cash from it look like, one year after another?',
    }),
    (y) => ({
      at: ['taxes', y], typed: `=-${at('ebitda', y)}*${at('tax')}`,
      say: `Taxes in ${y} were worked out on EBITDA. Depreciation can be deducted, so the tax is on EBIT, and this year paid too much of it.`,
      hint: 'Divide the taxes of each year by EBIT. The rate should be the same in all five.',
    }),
    (y) => ({
      at: ['fcf', y], typed: `=${at('ebit', y)}+${at('taxes', y)}+${at('back', y)}+${at('tied', y)}`,
      say: `Free cash flow in ${y} left out capital spending. It is a real check that somebody has to write, whatever EBITDA says.`,
      hint: 'Add up the lines above free cash flow yourself, for each year. One year has more cash than its parts.',
    }),
    (y) => ({
      at: ['factor', y], typed: Math.round(1000 / (1 + n('wacc') + 0.02) ** (y - 2026)) / 1000,
      say: `The discount factor of ${y} was typed in, left over from an earlier version with a higher WACC. It would have stayed the same whatever you did to the WACC.`,
      hint: 'There is a check in the model, and it does not come to zero. It compares the discounting with another way of doing it.',
    }),
    (y) => ({
      at: ['revenue', y], typed: `=${at('revenue', before(y))}*(1+${cellIn(w, 'Model')('growth', before(y))})`,
      say: `Revenue in ${y} grew at the rate of the year before. The formula had slipped one column to the left, and every later year stands on it.`,
      hint: 'Work out the growth of revenue from the revenue line and hold it against the Inputs sheet.',
    }),
  ];
  const rate: Mistake[] = [
    {
      at: ['equity_cost'], typed: `=${at('risk_free')}+${at('beta')}*(${at('premium')}-${at('risk_free')})`,
      say: 'The Treasury yield was taken off the premium. The premium is what stocks pay on top of Treasuries, so it has been taken off already. The cost of equity was far too low.',
      hint: 'Do CAPM by hand. The label of the premium on the Inputs sheet says what it is measured from.',
    },
    {
      at: ['wacc'], typed: `=(1-${at('weight')})*${at('equity_cost')}+${at('weight')}*${at('debt_cost')}`,
      say: 'The WACC took the interest rate before tax, although the cost after tax stood right above it. Interest can be deducted, so debt is cheaper than its rate.',
      hint: 'Three lines make the discount rate. Is each of them used by somebody?',
    },
    {
      at: ['wacc'], typed: `=${at('weight')}*${at('equity_cost')}+(1-${at('weight')})*${at('after_tax')}`,
      say: 'The two weights were swapped, so the cheap debt counted for most of the capital. The WACC was much too low.',
      hint: 'A blend lies closer to the part there is more of. Which part is there more of here?',
    },
  ];
  const terminal: Mistake[] = [
    {
      at: ['tv', 'forever'], typed: `=${at('fcf', 2031).replace(/\$/g, '')}/(${at('wacc')}-${at('g')})`,
      say: 'The growth formula started from the cash of 2031. It wants the cash of the year after, so 2031 has to grow once.',
      hint: 'Write the growth formula on paper. Which year does the cash on top belong to?',
    },
    {
      at: ['tv_pv', 'forever'], typed: `=${at('tv', 'forever')}*${at('factor', 2030)}`,
      say: 'The terminal value of the first method was brought back four years. It stands at the end of 2031, and that is five years away.',
      hint: 'Both terminal values stand at the end of the same year. Do both use the same factor?',
    },
  ];
  const cash: Mistake = {
    at: ['equity', 'forever'], typed: `=${at('ev', 'forever')}-${at('debt')}`,
    say: 'The cash was forgotten in the first column. The owners could pay part of the debt with it tomorrow, so it comes back on.',
    hint: 'Compare the two columns at the bottom, line by line. They should do the same thing from enterprise value on.',
  };
  function* tries(): Generator<ModelRun> {
    for (let i = 0; i < 12; i++) {
      const [a, b] = rng.some(rows, 2), [y1, y2] = rng.shuffle(YEARS.slice(1, 4)), run = broken(w, [a(y1), b(y2), rng.pick(rate), rng.pick(terminal), cash], ''), bad = reading({ ...w, data: run.start });
      const right = n('a_price'), said = bad.n('a_price'), luck = Math.abs(said / right - 1) < 0.05;
      yield { ...run, answer: `With all five put right, a share is worth $${right.toFixed(2)} if the cash grows forever. The page you were given said $${said.toFixed(2)}${luck ? ', which is close only because the mistakes cancel each other out' : ''}.` };
    }
  }
  return firstToShow(tries());
}

export const models: ModelTask[] = [
  {
    id: 'dcf.empty-page', kind: 'test', title: 'A DCF from an empty page', blurb: 'An input sheet, nine labels and nothing else. Build the whole valuation yourself.',
    skills: ['dcf.fcf', 'dcf.tv', 'dcf.wacc'], level: 3, minutes: 45, from: 'renata',
    note: 'Merriweather makes valves and hydrants for city water pipes. Everything you need is on the Inputs sheet, and the Model sheet has nine labels. Build the model underneath them any way you like, and link the answers to it. I mark the answers, and then I change the inputs to see whether your model is alive.\n\n- We stand at the end of 2026, and cash counts at the end of each year.\n- The cost of equity is CAPM. Interest saves tax.\n- Tax is on EBIT, and EBITDA less depreciation is EBIT.\n- Working capital is a share of revenue, in 2026 as well.\n- After 2031 the cash grows forever at the rate given, starting from the cash of 2031. For the second price, somebody buys the company at the end of 2031 at the multiple.\n- For the last answer only the WACC moves.',
    make: test,
    say: 'I lay the page out before I type a formula: inputs in one place, then free cash flow, discounting, terminal value, and the bridge to a price. I build the first year, check it by hand, and copy it across. Every number that I might want to change sits in one cell with a label. At the end I move the WACC and the growth rate to see whether the price goes the right way, and I check how much of the value is in the terminal value.',
  },
  {
    id: 'dcf.careless', kind: 'fix', title: 'A DCF with five mistakes', blurb: 'Somebody left in a hurry. Find the five wrong cells before the price goes into a pitch.',
    skills: ['dcf.discount', 'dcf.fcf', 'dcf.wacc'], level: 3, minutes: 15, from: 'theo',
    note: 'Somebody built this for Hobnail, which makes helmets and harnesses for building sites, and then left for another bank. Dana asked me to sign off on it. I have found five mistakes, and I want to see whether you find the same five.\n\nThe Inputs sheet is right. I checked it against the filings. All five are on the Model sheet, and each one is a single cell. Two of them sit in a row where the other years are fine. The other three you find by asking what each line should do.',
    make: careless,
    say: 'I read a DCF from the top. For the discount rate I ask whether debt is after tax and whether the weights make sense. In the cash flow I read across each row for a formula that differs, and I check the signs of capital spending and working capital. Then the terminal value: does the cash grow once, and is it discounted from the last year? Last comes the bridge, with debt off and cash back on. A check with NPV catches slips in the discounting.',
  },
];
