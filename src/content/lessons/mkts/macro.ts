/** The Fed raises its rate between a handshake and a signature. Follow the move into the price of a chain of car washes, then find out which rates it does not reach. */
import { same } from '~/core/num';
import { buyerPrice, readCurve } from '~/finance/credit/rates';
import { $, ask, dial, fact, facts, field, keep, out, pct, play, scale, options, scene, solution, step, text, times, trap, type Lesson } from './_kit';

/** The base rate was 4% in the spring and the loan costs 4% more than that. The fund has $150m of its own. */
const EBITDA = 30, COVER = 2.5, OWN = 150, SPRING = 0.08, LOWEST = 255;
const deal = (rate: number) => buyerPrice({ ebitda: EBITDA, coverage: COVER, equity: OWN, rates: [rate] }).rows[0];
const spring = deal(SPRING), autumn = deal(SPRING + 0.02);

/** Invented numbers. The Fed’s rate holds for a year, then it is what investors expect. Lending for ten years pays half a point extra. */
const FED = 0.05, LATER = 0.03, EXTRA = 0.005, SPANS = [0.25, 2, 5, 10] as const;
function curve(fed: number, later: number) {
  const points = SPANS.map((years) => ({ years, yield: (Math.min(years, 1) * fed + Math.max(0, years - 1) * later) / years + EXTRA * Math.max(0, (years - 1) / 9) }));
  return { short: points[0].yield, long: points[3].yield, values: points.map((p) => p.yield), ...readCurve(points) };
}
const today = curve(FED, LATER);

export const lesson: Lesson = {
  id: 'mkts.macro',
  title: 'The Fed raised rates. Why did the price of a car wash fall?',
  blurb: 'Follow one move by the Fed into a deal, and find out which rates it does not reach.',
  minutes: 7,
  steps: [
    text(`In the spring a fund and an owner shook hands. The fund would buy her chain of car washes for ${$(spring.price)}. The lawyers took until the autumn, and by then the Federal Reserve had raised its interest rate by two points.\n\nNow the fund has called. It can no longer pay ${$(spring.price)}. “Nothing about my car washes has changed,” says the owner. She is right.`),
    ask({
      kind: 'choice', fixed: true, seconds: 40,
      prompt: 'What is the most the fund can pay now?',
      show: [facts([fact('EBITDA of the car washes', EBITDA, 'usdm', 0), fact('It has to cover the interest', times(COVER)), fact('Rate on the loan, in the spring', SPRING, 'pct', 0), fact('Rate on the loan, now', SPRING + 0.02, 'pct', 0), fact('The fund’s own money, both times', OWN, 'usdm', 0)], 'What you know')],
      options: scale([$(spring.price), '$294m', $(autumn.price), '$240m'], 2, [
        'The car washes earn the same. The fund can borrow less, because each dollar of debt costs more.',
        'That takes 2% off the price. But the rate went from 8% to 10%, and then the same interest pays for a fifth less debt.',
        `The debt it can carry falls from ${$(spring.debt)} to ${$(autumn.debt)}, and the fund has no more money of its own.`,
        `That takes a fifth off the whole price. Only the debt shrinks. The fund still has its own ${$(OWN)}.`,
      ]),
      solution: solution(`${$(autumn.price)}.`, [
        step('Lenders look at how much interest the company can pay.', `${$(EBITDA)} / ${COVER} = ${$(spring.interest)}`),
        step('In the spring that paid for this much debt.', `${$(spring.interest)} / 8% = ${$(spring.debt)}`),
        step('Now it pays for less.', `${$(autumn.interest)} / 10% = ${$(autumn.debt)}`),
        step('Add the fund’s own money.', `${$(autumn.debt)} + ${$(OWN)} = ${$(autumn.price)}`),
      ]),
    }),
    play({
      title: 'Follow it into the price',
      text: `The loan costs a base rate plus 4%. The base rate is [[SOFR]], which stays close to the Fed’s own rate, so a move by the Fed shows up here in full. Whatever the Fed does, lenders let the company pay ${$(spring.interest)} of interest a year, and no more.`,
      dials: [dial('move', 'The Fed moves by', 'pct', 0, [-0.02, 0.05, 0.005], 1)],
      work: ({ move }) => {
        const r = deal(SPRING + move);
        return {
          out: [out('Rate on the loan', r.rate, { unit: 'pct' }), out('Most it can borrow', r.debt), out('Most it can pay', r.price, { strong: true }), out('Price to EBITDA', r.multiple, { unit: 'x' })],
          say: same(move, 0) ? `At ${pct(r.rate)}, ${$(r.interest)} of interest pays for ${$(r.debt)} of debt. With its own ${$(OWN)}, the fund can pay ${$(r.price)}.` : `At ${pct(r.rate)}, the same ${$(r.interest)} of interest pays for ${$(r.debt)} of debt. The price ${move > 0 ? 'drops' : 'rises'} by ${$(Math.abs(r.price - spring.price))}, all of it debt.`,
        };
      },
      goal: {
        text: `The owner will not go below ${$(LOWEST)}. Find the furthest the Fed can raise and still leave a deal.`,
        done: ({ move }) => same(move, 0.03),
        hint: `The fund brings ${$(OWN)}, so it has to be able to borrow at least ${$(LOWEST - OWN)}.`,
        after: `Three points. The car washes earn the same ${$(EBITDA)} all the way. At ${pct(SPRING)} the ${$(spring.interest)} of interest paid for ${$(spring.debt)} of debt, and at ${pct(SPRING + 0.03)} it pays for ${$(deal(SPRING + 0.03).debt, 0)}. The whole difference comes off the price.`,
      },
    }),
    scene(
      ['renata', `So the owner takes ${$(autumn.price)}, and we all go home.`],
      ['hollis', `Not that year. She remembers ${$(spring.price)}. So does every other owner who was thinking of selling, and for a while hardly anything gets sold. Then people get used to the new prices, and the deals come back, even if rates have not.`],
      ['dana', 'And not every buyer needs a lender. A company that pays with its own cash can still pay. It has fewer people bidding against it.'],
    ),
    ask((rng) => {
      const [interest, from, to] = rng.pick([[24, 0.06, 0.08], [48, 0.06, 0.08], [24, 0.08, 0.12], [48, 0.08, 0.12], [36, 0.06, 0.09], [40, 0.08, 0.1], [80, 0.08, 0.1], [42, 0.07, 0.1]]), cover = rng.pick([2.5, 3]), ebitda = interest * cover, [a, b] = buyerPrice({ ebitda, coverage: cover, equity: 0, rates: [from, to] }).rows;
      return {
        kind: 'number', seconds: 60,
        prompt: `Another buyout. The company has EBITDA of ${$(ebitda)}, and lenders want it to cover the interest ${times(cover)}. The rate on the loan goes from ${pct(from)} to ${pct(to)}. How much can the buyer borrow before and after?`,
        fields: [
          field('before', `Debt at ${pct(from)}`, a.debt, 'usdm', { decimals: 0, traps: [trap(ebitda / from, 'That spends all of EBITDA on interest. Lenders want more room than that.')] }),
          field('after', `Debt at ${pct(to)}`, b.debt, 'usdm', { decimals: 0, traps: [trap(ebitda / to, 'That spends all of EBITDA on interest. Lenders want more room than that.'), trap(a.debt * (1 - (to - from)), 'That takes the change in the rate off the debt. Divide the interest by the new rate instead.')] }),
        ],
        hints: ['First find the most interest the company can pay. Then ask how much debt that pays for.'],
        solution: solution(`${$(a.debt)} before and ${$(b.debt)} after.`, [
          step('The most interest it can pay does not change.', `${$(ebitda)} / ${cover} = ${$(interest)}`),
          step('Divide it by each rate.', `${$(interest)} / ${pct(from)} = ${$(a.debt)}`),
          step('The higher rate leaves less.', `${$(interest)} / ${pct(to)} = ${$(b.debt)}`),
          step(`The buyer finds ${$(a.debt - b.debt)} more of its own, or the price comes down.`),
        ]),
      };
    }),
    text('Which rate did the Fed raise, though? Only the one for a single night. It sets a range for what banks charge each other for one night, the [[federal funds rate]]. Loans with a [[floating rate]] follow it within months.\n\nA ten-year government bond is different. Its yield is close to the average of the short rates that investors expect over those ten years, plus a little extra for waiting so long. Draw the yields from the shortest loan to the longest, and you have the [[yield curve]].'),
    play({
      title: 'Move the Fed, then move the future',
      text: 'Invented numbers. The Fed’s rate is 5%, and investors expect it to be 3% from next year on. So lending for ten years pays less than lending for three months, and people say that the curve is upside down.',
      dials: [dial('fed', 'The Fed’s rate this year', 'pct', FED, [0.01, 0.07, 0.005], 1), dial('later', 'What investors expect after that', 'pct', LATER, [0.01, 0.07, 0.005], 1)],
      work: ({ fed, later }) => {
        const c = curve(fed, later);
        return {
          out: [out('Yield for three months', c.short, { unit: 'pct', decimals: 2 }), out('Yield for ten years', c.long, { unit: 'pct', decimals: 2, strong: true })],
          say: c.shape === 'flat' ? 'The curve is flat. Ten years pays about the same as three months.' : c.shape === 'normal' ? 'The curve slopes up. Ten years pays more than three months.' : 'The curve is upside down. Ten years pays less than three months, because investors expect short rates to fall.',
          chart: { kind: 'line', title: 'The curve', x: ['3 months', '2 years', '5 years', '10 years'], unit: 'pct', series: [{ name: 'At the start', values: today.values }, { name: 'Now', values: c.values }] },
        };
      },
      goal: {
        text: 'Cut the Fed’s rate, and make the ten-year yield go up all the same.',
        done: ({ fed, later }) => fed < FED - 1e-9 && curve(fed, later).long > today.long + 1e-9,
        hint: 'A cut of one point moves the ten-year yield by a tenth of a point. What moves it more?',
        after: 'You had to raise what investors expect. Nine of the ten years in this yield have not begun, and the Fed does not decide what people think of them. It really happened in late 2024: the Fed cut by a full point, and the ten-year yield went up.',
      },
    }),
    ask({
      kind: 'choice', seconds: 35,
      prompt: 'The Fed has just cut by one point. The ten-year yield has gone up by half a point. Which client will pay less interest next year?',
      options: options('The one with a buyout loan at a floating rate.', 'Its rate follows the Fed’s, so the cut reaches it within months.', [
        ['The one about to sell a new ten-year bond.', 'It pays more. Its rate starts from the ten-year yield, and that went up.'],
        ['The one that sold a fixed-rate bond last year.', 'A fixed rate stays where it is until the bond is due.'],
        ['All of them, because interest rates went down.', 'There is no single interest rate. The one-night rate went down and the ten-year one went up.'],
      ]),
      solution: solution('The one with the floating loan.', [step('When somebody says “interest rates”, ask which one: for one night, for ten years, or what this company pays.')]),
    }),
    ask({
      kind: 'match', seconds: 45,
      prompt: 'The evening before an interview, look up five numbers. What does each of them tell you?',
      pairs: [
        { left: 'S&P 500', right: 'How investors feel about company profits' },
        { left: 'Ten-year Treasury yield', right: 'What it costs to borrow for long' },
        { left: 'High-yield spread', right: 'How worried lenders are' },
        { left: 'VIX', right: 'How much stocks are expected to swing' },
        { left: 'Oil price', right: 'Where costs are going, and energy companies' },
      ],
      solution: solution('One each for stocks, long rates, lenders, nerves and costs.', [
        step('All five are free on FRED, the data site of the St. Louis Fed. For each one write down the level, how it moved in the last month, and one reason.'),
        step('Then read them together. If stocks fall while lenders ask for more, people are worried about companies. If stocks fall because yields rise, it is about rates.'),
      ]),
    }),
    ask({
      kind: 'recall', talk: 40, seconds: 75,
      prompt: 'Your turn, out loud. “Interest rates go up. What happens to deals?”',
      points: [
        { id: 'less', must: true, text: 'Fewer deals, at lower prices.' },
        { id: 'why', must: true, text: 'Why: many buyers borrow, and the same earnings carry less debt at a higher rate.' },
        { id: 'sum', must: true, text: `A sum: ${$(spring.interest)} of interest pays for ${$(spring.debt)} of debt at 8% and ${$(autumn.debt)} at 10%.` },
        { id: 'wait', text: 'Sellers remember the old prices, so many wait.' },
        { id: 'cash', text: 'Buyers with their own cash suffer less.' },
      ],
      solution: solution(`There are fewer of them, at lower prices. Many buyers pay with borrowed money, and the same earnings carry less debt when the rate goes up. If a company can pay ${$(spring.interest)} of interest, that is ${$(spring.debt)} of debt at 8% and only ${$(autumn.debt)} at 10%. The buyer has to find the rest or offer less. Sellers remember the old price, so many of them wait, and deals stall until both sides get used to the new one. Buyers with their own cash suffer less.`, [step('Say what happens, then why, then the sum. Then who waits and who does not.')]),
      follow: [
        { ask: 'The Fed cut last week. Will mortgages get cheaper?', answer: 'Not always. The Fed sets the rate for one night. Mortgages follow the ten-year yield, and that depends on what investors expect for years ahead. It can go up while the Fed cuts.' },
        { ask: 'Why do people worry when the curve is upside down?', answer: 'It means investors expect the Fed to cut, and it mostly cuts when the economy is weak. It came before every US recession since 1969. But the wait can be a year or two, and it has been wrong, so it is a warning with no date on it.' },
        { ask: 'Is inflation good or bad for a company?', answer: 'Usually bad, and it depends on whether the company can raise its prices. Say it sells $50m and spends $40m, so it makes $10m. If costs go up by 10% and prices stay, it makes $6m. If both go up by 10%, it makes $11m. Interest rates tend to rise with inflation, and then each dollar of profit is worth less.' },
      ],
    }),
    keep('When rates go up, the same earnings carry less debt, so buyers who borrow can pay less. The Fed sets the rate for one night, and investors set the long ones.'),
  ],
};
