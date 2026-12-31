/** A merger over three years against the clock, and the same page after somebody was careless with it. */
import type { ModelRun, ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { broken, cellIn, firstToShow, laidOut, reading, type Mistake } from '../kit';
import { build, draw, YEARS } from './_page';

export const FILL = ['offer', 'price', 'stock', 'debt', 'loan_cost', 'cash', 'issued', 'dtl', 'goodwill', 'ours', 'theirs', 'saved', 'lost', 'interest', 'fee_part', 'names_cost', 'together', 'shares', 'alone', 'eps', 'change', 'before', 'change_before', 'needed', 'owned', 'leverage'] as const;
/** "4.1% lower", "2.0% higher" or "unchanged". */
const moved = (x: number): string => (Math.abs(x) < 0.0005 ? 'unchanged' : `${(Math.abs(x) * 100).toFixed(1)}% ${x < 0 ? 'lower' : 'higher'}`);

function test(rng: Rng): ModelRun {
  const w = build(draw(rng), 'Halyard Rope', 'Copperline Winches'), { n, $, x } = reading(w), turn = YEARS.find((y) => n('change', y) >= 0);
  return laidOut(w, FILL, `Halyard pays ${$('price')}, and ${$('goodwill')} of it is goodwill. Earnings per share are ${moved(n('change', 2027))} in 2027 and ${moved(n('change', 2029))} in 2029${n('change', 2027) < 0 ? (turn ? `, so the deal starts out dilutive and turns in ${turn}` : ', so the deal stays dilutive for all three years') : ''}. Together they owe ${x('leverage')} EBITDA.`,
    { issued: 2, goodwill: 3, lost: 2, names_cost: 2, eps: 2, needed: 3 });
}

/** What people really do to a merger model. Each spoils one cell. */
function careless(rng: Rng): ModelRun {
  const w = build(draw(rng), 'Halyard Rope', 'Copperline Winches'), { n } = reading(w), at = cellIn(w, 'Model');
  const day: Mistake[] = [
    {
      at: ['issued'], typed: `=${at('stock')}/${at('t_price')}`,
      say: 'The new shares were counted at the target’s share price. The buyer hands out its own shares, so what they are worth is the buyer’s price.',
      hint: 'Multiply the new shares by the price of the share that is handed out. Do you get the stock part of the price?',
    },
    {
      at: ['price'], typed: `=${at('t_price')}*${at('t_shares')}`,
      say: 'The premium was left out of the total, although the offer for each share had it. The target’s owners would have been paid what they had already.',
      hint: 'Divide the price for all shares by the number of shares. Is it the offer?',
    },
    {
      at: ['goodwill'], typed: `=${at('price')}-(${at('t_book')}+${at('names')}+${at('dtl')})`,
      say: 'Deferred tax was added to what the buyer gets. It is something the company owes, so it makes the net assets smaller and goodwill larger.',
      hint: 'Is deferred tax on a write-up something the company owns, or something it owes?',
    },
  ];
  // One year of a row that no longer does what its neighbors do.
  const rows: ((y: number) => Mistake)[] = [
    (y) => ({
      at: ['interest', y], typed: `=-${at('debt')}*${at('debt_rate')}`,
      say: `Interest in ${y} came off before tax. Everything around it is after tax, because net income is, and interest saves tax.`,
      hint: 'The debt and the rate are the same in every year. So the interest should be, too.',
    }),
    (y) => ({
      at: ['saved', y], typed: `=${at('synergies')}*(1-${at('tax')})`,
      say: `All the synergies were counted in ${y}, although only a part of them is there by then. It makes the early years look better than they will be.`,
      hint: 'The Inputs sheet says how much of the synergies is there in each year. Does the row follow it?',
    }),
    (y) => ({
      at: ['eps', y], typed: `=${at('together', y)}/${at('b_shares')}`,
      say: `Earnings per share in ${y} were divided by the buyer’s old number of shares. The new shares want their part of the profit as well.`,
      hint: 'Divide the profit of each year by its earnings per share. You should get the same number of shares three times.',
    }),
    (y) => ({
      at: ['alone', y], typed: `=${at('b_income', y === 2027 ? 2028 : 2027)}/${at('b_shares')}`,
      say: `The line without the deal used the net income of ${y === 2027 ? 2028 : 2027} in ${y}. Accretion compares two versions of the same year, so the comparison was wrong although both numbers were real.`,
      hint: 'Divide what the buyer earns by its earnings per share without the deal. You should get its old number of shares three times.',
    }),
  ];
  function* tries(): Generator<ModelRun> {
    for (let i = 0; i < 12; i++) {
      // In 2029 all the synergies are there, so that mistake needs an earlier year.
      const [y1, y2, y3] = rng.shuffle(YEARS), [a, b, c] = rng.some(rows, 3), years = [y1, y2, y3], late = [a, b, c].findIndex((r, j) => r === rows[1] && years[j] === 2029);
      if (late >= 0) { const other = (late + 1) % 3; [years[late], years[other]] = [years[other], years[late]]; }
      const run = broken(w, [rng.pick(day), a(years[0]), b(years[1]), c(years[2])], ''), bad = reading({ ...w, data: run.start }), right = n('change', 2029), said = bad.n('change', 2029);
      yield { ...run, answer: `With all four put right, earnings per share are ${moved(n('change', 2027))} in 2027 and ${moved(right)} in 2029. The page you were given said ${moved(bad.n('change', 2027))} and ${moved(said)}.` };
    }
  }
  return firstToShow(tries());
}

export const models: ModelTask[] = [
  {
    id: 'ma.three-years', kind: 'test', title: 'A merger in 45 minutes', blurb: 'Cash, debt and new shares, goodwill, synergies that take time, and three years of earnings per share with and without the deal.',
    skills: ['ma.accretion', 'ma.ppa', 'ma.synergy'], level: 3, minutes: 45, from: 'renata',
    note: 'Halyard makes rope for ships and wants to buy Copperline, which makes winches. The board meets tomorrow. The Inputs sheet has everything, and the Model sheet has the lines. Fill them in.\n\n- Work as if the deal closes on the last day of 2026, so that 2027 is its first full year.\n- The buyer pays from its cash, with new debt, and with new shares at today’s price. Both fees come out of its cash.\n- The fee on the debt is spread over its years. The fee for bankers and lawyers is left out of net income, because it comes only once.\n- It is a purchase of shares, so the tax return keeps the old values and the write-up brings deferred tax.\n- Everything that changes net income is after tax, and costs are minuses.\n- The target’s debt stays in place at its old rate.',
    make: test,
    say: 'I work out the offer and split it into cash, debt and stock. Then I find goodwill: the price less the target’s net assets at what they are worth, after deferred tax. For each year I add both net incomes and the synergies that are there by then, and take off lost interest, new interest, the financing fee and the amortization of intangibles, all after tax. I divide by the old shares plus the new ones. I also show it before amortization, and how much in synergies it takes to break even.',
  },
  {
    id: 'ma.careless', kind: 'fix', title: 'A merger with four mistakes', blurb: 'The page does not show the deal as it is. Find the four wrong cells before the board sees them.',
    skills: ['ma.accretion', 'ma.rules', 'desk.format'], level: 2, minutes: 12, from: 'theo',
    note: 'Somebody updated the Halyard model on a phone, in a taxi. I do not want to talk about it. Four cells on the Model sheet are wrong now, and the Inputs sheet is fine.\n\nOne of them is in the first two parts, above the net income, and the checks at the bottom will tell you where to look. The other three sit in rows where the other years are right, one mistake in each year. No check sees those. Read across, and ask of every line whether it is after tax, whose shares it counts, and which year it compares.',
    make: careless,
    say: 'I look at the checks first. Then I check what no check sees, by reading across the rows. Interest should be the same every year if nothing is repaid, synergies should build up, and every adjustment has to be after tax. At the bottom I divide net income by earnings per share to see that the share count includes the new shares. Last I ask whether the answer fits the two P/Es.',
  },
];
