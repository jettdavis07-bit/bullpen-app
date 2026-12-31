/** One change through all three statements: guess, watch it move, do it, say it. */
import { $, ask, dial, keep, moved, out, play, run, scale, scene, solution, statements, step, text, type Lesson } from './_kit';

const START = { amount: 10, tax: 0.25 }, one = run('depreciation-up', START), of = one.of;

export const lesson: Lesson = {
  id: 'acct.link',
  title: 'Depreciation goes up by $10m. Then what?',
  blurb: 'The question almost every interviewer asks, taken through all three statements.',
  minutes: 7,
  steps: [
    text('You are ten minutes into a first interview. The associate puts your resume down and says: “Depreciation goes up by $10m. Walk me through the three statements.”\n\n[[Depreciation]] is how a company spreads the cost of a machine or a building over the years it is used. Two things to know here: the tax rate is 25%, and the machine was paid for years ago.'),
    ask({
      kind: 'choice', fixed: true, seconds: 25,
      prompt: 'Make a guess before any working. Depreciation is $10m higher and everything else is the same. What happens to the company’s cash?',
      options: scale(['It falls by $10m.', 'It falls by $7.5m.', 'It stays the same.', 'It rises by $2.5m.'], 3, [
        'Nobody was paid $10m. The machine was paid for years ago.',
        'That is what happens to net income. Cash goes a different way.',
        'Depreciation uses no cash, so this is close. It does lower the tax bill, and tax is paid in cash.',
        'Nothing is paid for depreciation, and the company pays $2.5m less tax.',
      ]),
      solution: solution('Cash rises by $2.5m.', [step('Depreciation is an expense, so profit is lower, and so is the tax on it.', '$10m * 25% = $2.5m'), step('No cash is paid for the depreciation itself, so the tax saved is all that is left.')]),
    }),
    play({
      title: 'See it move',
      text: 'Every number here is a change, so brackets mean it went down. The dials are yours. Move them and watch net income and cash.',
      dials: [dial('amount', 'Extra depreciation', 'usdm', START.amount, [2, 50, 2], 0), dial('tax', 'Tax rate', 'pct', START.tax, [0, 0.4, 0.05], 0)],
      work: (v) => {
        const x = moved('depreciation-up', v);
        return {
          out: [out('Pre-tax income', x('is.preTax')), out('Tax bill', x('is.taxCurrent')), out('Net income', x('is.netIncome')), out('Depreciation added back', x('cf.da')), out('Cash', x('bs.cash'), { strong: true })],
          say: x('bs.cash') ? `The company pays ${$(-x('is.taxCurrent'))} less tax, and cash is up by the same ${$(x('bs.cash'))}.` : 'The tax bill does not change, and neither does cash.',
        };
      },
      goal: {
        text: 'Find a setting where the extra depreciation leaves cash exactly where it was.',
        done: (v) => moved('depreciation-up', v)('bs.cash') === 0,
        hint: 'Nobody is ever paid for depreciation. Which line in this list is paid in cash?',
        after: 'With no tax, cash does not move at all. Depreciation itself never touches cash. All of the extra cash is tax the company did not have to pay.',
      },
    }),
    {
      type: 'walk', title: 'Now in order, the way you would say it',
      lines: [
        { say: `**Income statement.** Depreciation is an expense, so pre-tax income is down $10m. At a 25% tax rate the tax bill is down ${$(-of('is.taxCurrent'))}. That leaves net income down ${$(-of('is.netIncome'))}.`, math: '10 * (1 - 25%) = 7.5' },
        { say: `**Cash flow statement.** It starts with net income, so it starts ${$(-of('is.netIncome'))} down. No cash left the company for this expense, so the whole $10m goes back. Cash is up ${$(of('bs.cash'))}.`, math: '10 - 7.5 = 2.5' },
        { say: `**Balance sheet, what the company owns.** Cash is up ${$(of('bs.cash'))}. The machine, which sits in [[PP&E]], is down $10m, because another $10m of it has been used up. Total assets are down ${$(-of('bs.assets'))}.`, math: '10 - 2.5 = 7.5' },
        { say: `**Balance sheet, who has a claim on it.** Net income ends up in [[retained earnings]], the profits the company has kept. They are down ${$(-of('bs.retained'))}. Both sides are down ${$(-of('bs.assets'))}, so it balances.` },
      ],
    },
    ask((rng) => statements(rng, 'depreciation-up', { v: { amount: rng.pick([20, 30, 40, 50]), tax: rng.pick([0.2, 0.25, 0.3]) } })),
    scene(
      ['renata', 'An expense went up and the company has more cash. Why?'],
      ['theo', 'The cash for the machine left on the day it was bought. This year’s depreciation is that old cost showing up in the profit, so nobody is paid now. The tax bill counts it, though, so the company pays less tax.'],
      ['renata', 'So the company is better off?'],
      ['dana', 'It has $2.5m more cash than it would have had. But depreciation usually goes up because the company bought something, and that cost a lot more than $2.5m. Say so before she has to ask.'],
    ),
    ask((rng) => {
      const w = run('depreciation-up', { amount: rng.pick([20, 40]), tax: 0.25 }), a = w.of('cf.da');
      return {
        kind: 'recall', talk: 40, seconds: 80,
        prompt: `Your turn, out loud. “Depreciation goes up by ${$(a)}. The tax rate is 25%. Walk me through the three statements.”`,
        points: [
          { id: 'is', must: true, text: `Income statement: pre-tax income is down ${$(a)} and net income is down ${$(-w.of('is.netIncome'))}.` },
          { id: 'cf', must: true, text: `Cash flow statement: starts from net income and adds back the full ${$(a)}, so cash is up ${$(w.of('bs.cash'))}.` },
          { id: 'bs', must: true, text: `Balance sheet: cash is up ${$(w.of('bs.cash'))} and PP&E is down ${$(a)}, so assets are down ${$(-w.of('bs.assets'))}.` },
          { id: 'ties', text: `Retained earnings are down ${$(-w.of('bs.retained'))}, so both sides match.` },
        ],
        solution: solution(w.say, [step(w.summary)]),
        follow: [
          { ask: 'What does it do to EBITDA?', answer: 'Nothing. EBITDA is measured before depreciation, so it stays where it was. EBIT is the first profit line that falls.' },
          { ask: 'What if the tax rate were zero?', answer: 'Cash would not move. PP&E and retained earnings would both fall by the full amount.' },
        ],
      };
    }),
    keep('Go in order: income statement, cash flow statement, balance sheet. Net income carries over twice, to the top of the cash flow statement and into retained earnings.'),
  ],
};
