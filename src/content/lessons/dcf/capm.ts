/** Two companies with the same car washes and different betas: what a loan does to a share, and how to use somebody else's beta. */
import { capm, relever, unlever } from '~/finance/wacc';
import { $, apart, ask, dial, fact, facts, field, keep, n, out, pct, play, scale, scene, solution, step, text, trap, until, whole, type Lesson } from './_kit';

const TAX = 0.25, SAFE = 0.04, PREMIUM = 0.05, MAKES = 40, LOAN = 250, INTEREST = 0.08;
/** The company with the loan owes as much as its shares are worth. */
const THEIRS = 1, SEEN = 1.4, OURS = 0.2;
const without = (beta: number, debt: number): number => unlever(beta, { debt, equity: 1, tax: TAX });
const withDebt = (beta: number, debt: number): number => relever(beta, { debt, equity: 1, tax: TAX });
const wanted = (beta: number): number => capm({ riskFree: SAFE, beta, premium: PREMIUM }).value;
const BUSINESS = without(SEEN, THEIRS), CLIENT = withDebt(BUSINESS, OURS), b = (x: number): string => x.toFixed(2);
/** One year at the car washes, better or worse than normal, and what the lender leaves for shareholders. */
function year(debt: number, change: number) {
  const interest = debt * INTEREST, makes = MAKES * (1 + change), left = makes - interest;
  return { interest, makes, left, moved: left / (MAKES - interest) - 1 };
}
const BAD = year(LOAN, -0.1), swing = (x: number): string => `${pct(Math.abs(x), 1)} ${x < 0 ? 'less' : 'more'}`;

export const lesson: Lesson = {
  id: 'dcf.capm',
  title: `Same car washes. Why is one beta ${n(BUSINESS)} and the other ${n(SEEN)}?`,
  blurb: 'What a loan does to a share, and how to take it out of one company’s beta and put your own in.',
  minutes: 7,
  steps: [
    text(`Two companies run car washes in the same towns, at the same prices. Each of them makes ${$(MAKES)} in a normal year. One has no debt. The other owes ${$(LOAN)} and pays ${pct(INTEREST)} interest on it.\n\n[[beta|Beta]] says how much a share tends to move when the whole stock market moves. For the company with no debt it is ${n(BUSINESS)}. For the one with the loan it is ${n(SEEN)}: when the market falls 10%, its shares have tended to fall about 14%.`),
    ask({
      kind: 'choice', fixed: true, seconds: 35,
      prompt: `The economy slows down, and both companies make 10% less. How much less is left for the shareholders of the company with the loan? They come after ${$(BAD.interest)} of interest.`,
      options: scale(['5% less', '10% less', '20% less', '40% less'], 2, [
        'The lender does not share in a bad year. The interest is the same.',
        'That is right for the company with no debt. Here the interest has to be paid first.',
        `The $4m that is missing comes out of the ${$(MAKES - BAD.interest)} left for shareholders.`,
        `${$(MAKES - BAD.interest)} was left in a normal year, and ${$(BAD.left)} is left now.`,
      ]),
      solution: solution('20% less. All of the bad news lands on the shareholders.', [
        step('A normal year leaves this after the interest.', `${MAKES} - ${n(BAD.interest)} = ${n(MAKES - BAD.interest)}`),
        step('The bad year leaves this.', `${n(BAD.makes)} - ${n(BAD.interest)} = ${n(BAD.left)}`),
        step('That is a fifth less. At the company with no debt, it was a tenth. Tax takes a quarter of both, so it does not change the picture.'),
      ]),
    }),
    play({
      title: 'Good years and bad ones',
      text: 'You choose how much the company owes, and what kind of year the car washes have. Everything here is before tax.',
      dials: [dial('debt', 'The loan', 'usdm', 0, [0, 400, 50], 0), dial('change', 'Better or worse than normal', 'pct', 0, [-0.2, 0.2, 0.05], 0)],
      work: (v) => {
        const y = year(v.debt, v.change), level = Math.abs(v.change) < 1e-9;
        return {
          out: [out('The car washes make', y.makes), out('Interest', y.interest), out('Left for shareholders', y.left, { strong: true }), out('Against a normal year', level ? 0 : y.moved, { unit: 'pct' })],
          say: level ? (v.debt ? `A normal year. After ${$(y.interest)} of interest, ${$(y.left)} is left for shareholders.` : `A normal year and no loan, so all ${$(y.left)} is left for shareholders.`) : `The car washes make ${swing(v.change)}, and ${Math.abs(y.left) < 1e-9 ? 'nothing' : swing(y.moved)} is left for shareholders.`,
        };
      },
      goal: {
        text: 'Have a year that is 10% worse than normal, and leave shareholders a quarter less.',
        done: (v) => Math.abs(v.change + 0.1) < 1e-9 && Math.abs(year(v.debt, v.change).moved + 0.25) < 1e-6,
        hint: 'Set the year first. Then raise the loan until the last line says 25%.',
        after: 'The car washes never got riskier. The loan made every change in their profit bigger for the shareholders, in good years too. That is why the share with a loan behind it has the higher beta.',
      },
    }),
    {
      type: 'walk', title: 'What shareholders want for that',
      lines: [
        { say: `**Start with something safe.** A long US government bond pays, say, ${pct(SAFE)}. That is the [[risk-free rate]]. Look it up on the day, because it moves. At the end of 2026 a ten-year one paid about 5%.` },
        { say: `**Add pay for the risk.** People who own shares want more than that, say ${n(PREMIUM * 100)} points more a year for the market as a whole. That is the [[equity risk premium]]. Beta says how much of it a share has to pay. This is [[CAPM]].` },
        { say: 'With no debt, shareholders want 8% a year.', math: `4% + ${n(BUSINESS)} * 5% = ${pct(wanted(BUSINESS))}` },
        { say: 'With the loan, they want 11%.', math: `4% + ${n(SEEN)} * 5% = ${pct(wanted(SEEN))}` },
      ],
    },
    play({
      title: 'Use somebody else’s beta',
      text: `Your client runs car washes too. It is private, so nobody can measure its beta. The only match is the company with the loan, which owes as much as its shares are worth.\n\nDebt counts for 75%, because a quarter of the interest comes back as lower tax.`,
      dials: [dial('theirs', 'Their debt to equity', 'pct', THEIRS, [0, 2, 0.2], 0), dial('ours', 'Client’s debt to equity', 'pct', OURS, [0, 2, 0.2], 0)],
      work: (v) => {
        const business = without(SEEN, v.theirs), client = withDebt(business, v.ours);
        return {
          out: [out('Their beta', SEEN, { unit: 'num', decimals: 2, linked: true }), out('Beta of the business alone', business, { unit: 'num', decimals: 2 }), out('Your client’s beta', client, { unit: 'num', decimals: 2, strong: true }), out('Its cost of equity', wanted(client), { unit: 'pct' })],
          say: `${v.theirs ? `Take their debt out, and ${b(SEEN)} becomes ${b(business)}.` : `They owe nothing, so ${b(SEEN)} is already the beta of the business.`} ${v.ours ? `Put your client’s debt in, and it is ${b(client)}.` : 'Your client owes nothing, so it stays there.'}`,
          table: { type: 'table', head: ['How it is done', 'Sum', 'Beta'], rows: [['Their beta', '', b(SEEN)], ['Take their debt out', `divide by (1 + 75% × ${pct(v.theirs, 0)})`, b(business)], ['Put yours in', `times (1 + 75% × ${pct(v.ours, 0)})`, b(client)]], totals: [2] },
        };
      },
      goal: {
        text: `Leave their debt alone. With how much debt could your client use their ${n(SEEN)} as it is?`,
        done: (v) => Math.abs(v.theirs - THEIRS) < 1e-9 && Math.abs(v.ours - THEIRS) < 1e-9,
        hint: 'You take one amount of debt out and put another one in. When does that change nothing?',
        after: `Only when both owe the same. Your client’s debt is really 20% of its equity, so its beta is ${n(CLIENT)} and its shareholders want ${pct(wanted(CLIENT))}. Copy the ${n(SEEN)}, and you charge it for somebody else’s loan.`,
      },
    }),
    ask((rng) => {
      const c = until(rng, (r) => ({ alone: r.pick([0.7, 0.8, 0.9, 1, 1.1, 1.2]), theirs: r.pick([0.4, 0.6, 0.8, 1]), ours: r.pick([0.2, 0.4, 0.6]), safe: r.pick([0.04, 0.045]), premium: r.pick([0.05, 0.06]) }), (d) => d.theirs !== d.ours && whole(withDebt(d.alone, d.theirs) * 100, withDebt(d.alone, d.ours) * 100) && !(d.alone === 0.8 && d.theirs === 1) && apart(0.005, withDebt(d.alone, d.theirs), withDebt(d.alone, d.ours), d.alone, d.alone * (1 + d.ours)) && apart(0.002, d.safe + withDebt(d.alone, d.theirs) * d.premium, withDebt(d.alone, d.ours) * (d.safe + d.premium)));
      const seen = withDebt(c.alone, c.theirs), beta = withDebt(c.alone, c.ours), ke = capm({ riskFree: c.safe, beta, premium: c.premium }).value;
      return {
        kind: 'number', seconds: 90,
        prompt: 'Another private client, and one listed competitor in the same business. Use Hamada’s formula, the one you just worked with.',
        show: [facts([fact('The competitor’s beta', seen, 'num', 2), fact('Its debt to equity', c.theirs, 'pct', 0), fact('Your client’s debt to equity', c.ours, 'pct', 0), fact('Tax rate', TAX, 'pct', 0), fact('Risk-free rate', c.safe, 'pct', 1), fact('Equity risk premium', c.premium, 'pct', 0)])],
        fields: [
          field('alone', 'Beta of the business alone', c.alone, 'num', { decimals: 2, traps: [trap(seen / (1 + c.theirs), 'You counted the debt in full. It counts after tax, so take 75% of it.')] }),
          field('beta', 'Your client’s beta', beta, 'num', { decimals: 2, traps: [trap(seen, 'That is the competitor’s beta, with its own debt still in it.'), trap(c.alone, 'That is the business alone. Now put your client’s debt in.'), trap(c.alone * (1 + c.ours), 'You put the debt in at full size. It counts after tax, so take 75% of it.')] }),
          field('cost', 'Your client’s cost of equity', ke, 'pct', { decimals: 2, traps: [trap(c.safe + seen * c.premium, 'That uses the competitor’s beta as it stands.'), trap(beta * (c.safe + c.premium), 'Beta goes on the premium only. The risk-free rate is added once, as it is.')] }),
        ],
        hints: ['Divide the competitor’s beta by one plus 75% of its debt to equity.', 'Multiply by one plus 75% of your client’s debt to equity. Then add beta times the premium to the risk-free rate.'],
        solution: solution(`${n(c.alone)} for the business, ${b(beta)} for your client, and ${pct(ke, 2)} for its equity.`, [
          step('Take the competitor’s debt out.', `${n(seen)} / (1 + 75% * ${pct(c.theirs, 0)}) = ${n(c.alone)}`),
          step('Put your client’s in.', `${n(c.alone)} * (1 + 75% * ${pct(c.ours, 0)}) = ${n(beta)}`),
          step('Then CAPM.', `${pct(c.safe)} + ${n(beta)} * ${pct(c.premium)} = ${pct(ke, 2)}`),
        ]),
      };
    }),
    scene(
      ['renata', 'A three-month government bill is safer than a ten-year bond. Why not use that?'],
      ['dana', 'The cash you are valuing comes in for decades, so the safe rate has to be a long one too.'],
      ['renata', 'And this client has never paid a dividend. So its equity costs nothing, right?'],
      ['theo', 'No. The owners could sell and put their money into something just as risky. What they would earn there is what it costs to keep them.'],
    ),
    ask({
      kind: 'recall', talk: 35, seconds: 70,
      prompt: 'Out loud. “Why do you unlever a beta, and then lever it back up?”',
      points: [
        { id: 'two', must: true, text: 'A share’s beta holds two things: the risk of the business and the effect of the company’s own debt.' },
        { id: 'out', must: true, text: 'Unlevering takes the debt out and leaves the business, so companies can be compared.' },
        { id: 'in', must: true, text: 'Then you put in the debt of the company you are valuing, and use that beta.' },
        { id: 'example', text: `An example: ${n(SEEN)} with debt equal to equity is ${n(BUSINESS)} for the business, and ${n(CLIENT)} with debt at 20% of equity.` },
      ],
      solution: solution(`Because a share’s beta mixes two things: how risky the business is, and how much the company owes. I only want the first one from a competitor. Say its beta is ${n(SEEN)} and its debt equals its equity. At a 25% tax rate, taking the debt out gives ${n(BUSINESS)}. That’s the business. My client’s debt is 20% of its equity, so I put that in and get ${n(CLIENT)}. If I used the ${n(SEEN)}, I’d be charging my client for somebody else’s loans.`, [step('Two things in one number, take one out, put your own in.')]),
      follow: [
        { ask: 'How do you get from there to the cost of equity?', answer: `With CAPM: the risk-free rate plus beta times the equity risk premium. Here that is ${pct(SAFE)} plus ${n(CLIENT)} times ${pct(PREMIUM)}, or ${pct(wanted(CLIENT))}.` },
        { ask: 'You have six competitors. Which beta do you use?', answer: 'I take the debt out of each one with its own numbers, and then use the middle one, so that one odd company cannot decide it.' },
      ],
    }),
    keep('A share’s beta is the risk of the business plus the effect of its loans. Before you use somebody else’s, take their debt out and put your own in.'),
  ],
};
