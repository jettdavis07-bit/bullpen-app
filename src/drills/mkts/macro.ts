/** Rates and the economy: what the yield curve says, who sets which rate, what news does to the ten-year yield, who gains from higher rates, what a buyer can pay, costs that go up, and reading the screen. */
import { buyerPrice, readCurve } from '~/finance/credit/rates';
import { companyName, drill, n, options, pct, roundTo, solution, step, trap, type Drill, type Rich, type Rng } from '~/drills/kit';
import { ask, blank, cardSteps, deal, draw, fine, maker, mx, usd, whole, type Card } from './_kit';

/** Rates, and who decides on them. */
const RATES: Card[] = [
  ['The range for overnight loans between banks', 'fed', 'This is the one people mean when they say that the Fed raised rates.'],
  ['What the Fed pays banks on the money they keep with it', 'fed', 'No bank lends to others for less than it gets from the Fed, so this holds the overnight rate up.'],
  ['What banks pay when they borrow from the Fed itself', 'fed', 'The Fed charges it, so the Fed sets it.'],
  ['The overnight rate that most company loans are based on, called SOFR', 'near', 'It is the price of overnight loans against Treasury bonds. It moves with the Fed within a day.'],
  ['The prime rate, which banks charge good small customers', 'near', 'Banks move it by the same amount as the Fed, usually on the same day.'],
  ['What a money market fund pays', 'near', 'It holds loans that run for days or weeks, so its yield follows the Fed’s rate quickly.'],
  ['The yield on a three-month Treasury bill', 'near', 'Three months is a short time, so it stays close to where the Fed’s rate is and is about to be.'],
  ['The interest on a company’s floating-rate loan', 'near', 'It is an overnight rate plus a fixed margin, so it goes up and down with the Fed.'],
  ['The yield on a ten-year Treasury bond', 'market', 'Investors set it with every trade. It depends on what they expect for ten years, and it can go up on the day the Fed cuts.'],
  ['The rate on a new thirty-year mortgage', 'market', 'Lenders look at long Treasury yields, because most people repay or move within about ten years.'],
  ['The yield on a high-yield bond', 'market', 'It is a Treasury yield plus what investors want for the risk of this company.'],
  ['The extra yield on the bonds of a BBB company', 'market', 'It is wide when investors are nervous and narrow when they are not.'],
  ['The coupon on a new ten-year bond of a strong company', 'market', 'It is set on the day of the sale by what investors are willing to accept.'],
];

/** News, and what it does to the ten-year Treasury yield. Only surprises move it. */
const NEWS: Card[] = [
  ['Inflation comes in higher than anybody expected', 'up', 'Investors expect the Fed to keep rates high, and want more for lending long.'],
  ['Companies hired twice as many people as expected', 'up', 'A strong economy makes cuts less likely, so lending for ten years has to pay more.'],
  ['The government will borrow far more next year than people thought', 'up', 'More bonds have to find a buyer, so they have to pay more.'],
  ['The head of the Fed says that rates will stay high for longer than people think', 'up', 'The ten-year yield is close to the average of the short rates that people expect.'],
  ['A large foreign buyer starts to sell its Treasury bonds', 'up', 'More sellers bring the price down, and a lower price is a higher yield.'],
  ['Companies hired far fewer people than expected', 'down', 'A weaker economy makes cuts more likely.'],
  ['Inflation comes in lower than anybody expected', 'down', 'The Fed can cut sooner, and lenders need less to make up for rising prices.'],
  ['A large bank is in trouble, and investors look for somewhere safe', 'down', 'They buy Treasury bonds. The price goes up, so the yield goes down.'],
  ['Orders at factories drop, and people start to talk about a recession', 'down', 'The Fed cuts in a recession, and investors want safe bonds.'],
  ['The Fed cuts by a quarter of a point, as everybody expected', 'flat', 'It was in the price weeks ago. Only a surprise moves it.'],
  ['Inflation comes in exactly where people thought it would', 'flat', 'Nobody has learned anything new.'],
  ['The government sells new ten-year bonds, as planned, and as many people bid as usual', 'flat', 'The date and the size were known for weeks.'],
  ['One company sells $2 billion of its own ten-year bonds', 'flat', 'Next to the trillions of Treasury bonds that is a drop in a lake.'],
];

/** Who is better off when rates go up by two points? */
const WHO: Card[] = [
  ['A retired couple with their savings in a money market fund', 'gains', 'The fund pays them more within weeks.'],
  ['An insurer that puts new premiums into bonds every month', 'gains', 'Each new bond it buys pays more. The old ones are worth less, and it holds them to the end.'],
  ['A software company with $3 billion in the bank and no debt', 'gains', 'Its cash earns more. Its stock may fall all the same, because profits that are far away are worth less today.'],
  ['A bank whose customers leave their money in accounts that pay nothing', 'gains', 'It earns more on new loans, and what its customers leave with it still costs next to nothing. The bonds it already owns are worth less, and that hurts when many customers leave at once.'],
  ['A banker who helps companies that cannot pay their debts', 'gains', 'More companies struggle with the interest, so there is more to do.'],
  ['A company whose $400m bond pays a fixed 4% and runs for eight more years', 'gains', 'Everybody else now borrows for more, and it has eight years of cheap money.'],
  ['A buyout fund that wants to buy its next company this year', 'loses', 'The same earnings carry less debt, so it needs more of its own money or has to pay less.'],
  ['A company with a $500m loan whose interest follows the market', 'loses', 'Two points more is $10m a year.'],
  ['A family that wants to buy its first house', 'loses', 'The same payment a month buys a smaller loan.'],
  ['A company that builds houses', 'loses', 'Its customers can borrow less, and it borrows itself to buy the land.'],
  ['A banker who sells companies to buyout funds', 'loses', 'Buyers can pay less, sellers want last year’s price, and deals wait.'],
  ['A young company that will not make a profit for six years', 'loses', 'Profits that are far away are worth less today, and it has to raise money again before then.'],
  ['The owner of an office tower whose loan falls due next year', 'loses', 'The new loan costs more, and the bank lends less against the same rent.'],
];

type Sign = -1 | 0 | 1;
/** What a day looks like on the screen when one story drives it: the direction of stocks, the ten-year yield, the high-yield spread and oil. */
interface Story { text: string; why: Rich; signs: { stocks: Sign; ten: Sign; spread: Sign; oil: Sign }; make: (r: Rng) => { stocks: number; ten: number; spread: number; vix: number; oil: number } }
const STORIES: Story[] = [
  { text: 'People are afraid of a recession', why: 'Stocks fall and lenders want more for risky bonds, while everybody buys safe ones. So the ten-year yield falls.', signs: { stocks: -1, ten: -1, spread: 1, oil: -1 }, make: (r) => ({ stocks: -r.step(1.6, 3.8, 0.1), ten: -r.step(0.12, 0.28, 0.01), spread: r.step(0.3, 0.8, 0.05), vix: r.int(6, 14), oil: -r.step(2.5, 6, 0.1) }) },
  { text: 'Inflation came in higher than expected', why: 'Investors expect higher rates for longer. That lifts the ten-year yield, and stocks fall because profits are worth less today.', signs: { stocks: -1, ten: 1, spread: 0, oil: 0 }, make: (r) => ({ stocks: -r.step(1, 2.4, 0.1), ten: r.step(0.12, 0.26, 0.01), spread: r.step(0.02, 0.08, 0.01), vix: r.int(2, 5), oil: r.step(0.1, 0.6, 0.1) }) },
  { text: 'The economy is growing faster than people thought', why: 'Profits should be higher, so stocks go up. Cuts are less likely, so the ten-year yield goes up as well, and lenders worry less about weak companies.', signs: { stocks: 1, ten: 1, spread: -1, oil: 1 }, make: (r) => ({ stocks: r.step(0.8, 2.2, 0.1), ten: r.step(0.07, 0.18, 0.01), spread: -r.step(0.12, 0.35, 0.01), vix: -r.int(2, 4), oil: r.step(1.5, 3.5, 0.1) }) },
  { text: 'The Fed will cut soon, and the economy looks fine', why: 'Cheaper money and steady profits are good for stocks. The ten-year yield falls, and lenders are calm.', signs: { stocks: 1, ten: -1, spread: -1, oil: 0 }, make: (r) => ({ stocks: r.step(1, 2.6, 0.1), ten: -r.step(0.1, 0.22, 0.01), spread: -r.step(0.1, 0.3, 0.01), vix: -r.int(2, 5), oil: r.step(0.1, 0.6, 0.1) }) },
  { text: 'Something has cut off a part of the world’s oil', why: 'Oil jumps and everything else moves little. Stocks slip, because most companies buy energy, and nobody knows yet how long it will last.', signs: { stocks: -1, ten: 0, spread: 0, oil: 1 }, make: (r) => ({ stocks: -r.step(0.7, 1.5, 0.1), ten: r.pick([-0.02, -0.01, 0.01, 0.02]), spread: r.step(0.02, 0.08, 0.01), vix: r.int(2, 5), oil: r.step(6, 12, 0.1) }) },
];
const LINES = { stocks: 'stocks', ten: 'the ten-year yield', spread: 'the high-yield spread', oil: 'oil' } as const;
/** The first line on the screen that does not fit a story, in words. */
function misfit(day: Story, other: Story): string {
  const at = (['stocks', 'ten', 'oil', 'spread'] as const).find((k) => day.signs[k] * other.signs[k] === -1) ?? (['oil', 'ten', 'spread', 'stocks'] as const).find((k) => day.signs[k] !== other.signs[k])!, sign = other.signs[at];
  return sign === 0 ? `Then ${LINES[at]} would hardly have moved.` : at === 'oil' && sign > 0 ? 'Then oil would have jumped.' : `Then ${LINES[at]} would have gone ${sign > 0 ? 'up' : 'down'}.`;
}

/** A shape of the yield curve: how far each point lies above the one for three months. */
type Shape = 'normal' | 'steep' | 'flat' | 'upside down';
const SHAPES: Record<Shape, { rise: (r: Rng) => number; path: number[]; reads: string; why: Rich }> = {
  normal: { rise: (r) => r.step(0.6, 1.1, 0.1), path: [0, 0.35, 0.65, 0.9, 1], reads: 'Nothing unusual. Lending for longer pays somewhat more', why: 'Lenders want something extra for waiting, and nobody expects a large change.' },
  steep: { rise: (r) => r.step(2, 2.9, 0.1), path: [0, 0.3, 0.65, 0.9, 1], reads: 'Investors expect higher rates later, from more growth or more inflation', why: 'Long loans pay far more than short ones. People see this most often when a recession has ended and the Fed’s rate is still low.' },
  flat: { rise: (r) => r.pick([-0.1, 0, 0.1]), path: [0, 0.3, 0.2, 0.8, 1], reads: 'Lending for longer pays nothing extra, so investors expect rates to stay or to fall a little', why: 'Without any change ahead, long loans would pay somewhat more. They do not, so people see rates drifting down.' },
  'upside down': { rise: (r) => -r.step(0.8, 1.8, 0.1), path: [0, 0.5, 0.85, 1, 0.9], reads: 'Investors expect the Fed to cut, and it mostly cuts when the economy is weak', why: 'Short loans pay more than long ones. Nobody would lend long for less unless rates were about to fall.' },
};
const TIMES = [0.25, 2, 5, 10, 30];

export const drills: Drill[] = [
  drill('mkts.macro/curve', 'What does the curve say?', [1, 2], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const shape = rng.pick(['normal', 'steep', 'flat', 'upside down'] as const), s = SHAPES[shape], short = (shape === 'steep' ? rng.step(0.5, 2, 0.1) : shape === 'upside down' ? rng.step(4.4, 5.6, 0.1) : rng.step(2.5, 4.5, 0.1)) / 100, rise = s.rise(rng) / 100;
      const curve = TIMES.map((years, i) => ({ years, yield: roundTo(short + rise * s.path[i], 4) })), read = readCurve(curve), ten = curve[3].yield;
      return {
        kind: 'choice', prompt: `The finance chief of ${name} wants to sell a bond and asks how the market looks. This is what the government pays to borrow, from three months to thirty years. What does the curve say?`,
        show: [{ type: 'chart', chart: read.chart }],
        options: options(s.reads, s.why, (Object.keys(SHAPES) as Shape[]).filter((k) => k !== shape).map((k) => [SHAPES[k].reads, k === 'normal' ? 'Then the line would go up, and gently.' : k === 'steep' ? 'Then the line would climb a lot, by two points or more.' : k === 'flat' ? 'Then both ends would be at about the same height.' : 'Then the short end would be the high one.'])),
        hints: ['Compare the two ends. Which pays more, lending for three months or for ten years?', `Three months pays ${pct(short)}, and ten years pays ${pct(ten)}.`],
        solution: solution(s.reads + '.', [
          step('Compare the ten-year yield with the one for three months.', `${fine(ten)} - ${fine(short)} = ${fine(roundTo(ten - short, 4))}`), step('The ten-year yield is close to the average of the short rates that people expect over ten years, plus a bit for waiting.'), step(s.why),
        ], 'Up is normal. Very steep: higher rates ahead. Upside down: cuts ahead, and often a weak economy.', shape === 'upside down'
          ? `The curve is upside down. Three months pays ${pct(short)} and ten years only ${pct(ten)}, so investors expect the Fed to cut a lot, and it mostly does that when the economy is weak. Every US recession since 1969 came after a curve like this. But it can take a year or two, and it has been wrong.`
          : shape === 'steep' ? `The curve is steep. Three months pays ${pct(short)} and ten years ${pct(ten)}, so investors expect higher rates later. That is common early in a recovery. For the client it means that borrowing long costs a lot more than borrowing short.`
          : shape === 'flat' ? `The curve is flat. Three months pays ${pct(short)} and ten years ${pct(ten)}. Lenders usually want more for waiting, so a flat curve says that people see rates drifting down. For the client, borrowing long costs hardly more than borrowing short.`
          : `The curve is normal. Three months pays ${pct(short)} and ten years ${pct(ten)}, and the difference is about what lenders want for waiting. It does not warn of anything.`),
        seconds: 45,
      };
    }
    const v = draw(rng, (r) => { const one = r.step(3, 6, 0.1) / 100, two = one + r.pick([-0.9, -0.7, -0.6, -0.5, -0.4, -0.3, 0.3, 0.4, 0.5, 0.6, 0.7]) / 100; return { one, two: roundTo(two, 4), cash: r.pick([10, 20, 40, 50, 100]) }; }, (v) => v.two >= 0.025 && v.two <= 0.065);
    const next = readCurve([{ years: 1, yield: v.one }, { years: 2, yield: v.two }]).forwards[0]!.rate, end = v.cash * (1 + v.two) ** 2, falls = next < v.one;
    return {
      kind: 'number', prompt: `${name} has ${usd(v.cash)} that it will not need for two years. A two-year Treasury bond pays ${pct(v.two)} a year, and a one-year bond pays ${pct(v.one)}. With the second one it would have to buy another one-year bond a year from now. Interest is added at the end of each year. What does that second bond have to pay for the two ways to come out the same?`,
      fields: [
        blank('end', 'After two years, with the two-year bond', end, 'usdm', { decimals: 2, within: { abs: 0.011 * (v.cash / 10) }, traps: [trap(v.cash * (1 + v.two), 'That is after one year.')] }),
        blank('next', 'What the one-year bond has to pay a year from now', next, 'pct', { decimals: 1, within: { abs: 0.0008 }, traps: [trap(v.two, `The first year already pays ${pct(v.one)}, which is ${falls ? 'more' : 'less'} than that. The second has to make up for it.`), trap(2 * v.one - v.two, 'The other way around. Two years at the two-year rate, less the first year.'), trap((v.one + v.two) / 2, 'The two-year rate is already the average. Find the second year that goes with it.')] }),
      ],
      hints: ['The two-year rate is close to the average of the two single years. One of them is known.', `Two years at ${pct(v.two)} make ${pct(2 * v.two)}. The first year brings ${pct(v.one)} of that.`],
      solution: solution(`About ${pct(next)}. So investors expect short rates to ${falls ? 'fall' : 'rise'}.`, [
        step('Two years with the two-year bond.', `${usd(v.cash)} * (1 + ${pct(v.two)})^2 = ${usd(roundTo(end, 2))}`), step('The quick way: both years together, less the first one.', `2 * ${pct(v.two)} - ${pct(v.one)} = ${pct(2 * v.two - v.one)}`),
        step('Exactly.', `(1 + ${pct(v.two)})^2 // (1 + ${pct(v.one)}) - 1 = ${pct(next)}`), step('If everybody expected less than that, they would all buy the two-year bond, and its yield would come down.'),
      ], 'A long yield is about the average of the short ones that people expect. Double the two-year rate and take off the first year.', `Two years at ${pct(v.two)} is about ${pct(2 * v.two)} in all, and the first year brings ${pct(v.one)}, so the second has to bring about ${pct(next)}. That is ${falls ? 'lower' : 'higher'} than today’s ${pct(v.one)}, so the market expects short rates to ${falls ? 'fall' : 'rise'}. If the company has no view of its own, the two are about the same, and the two-year bond is less work.`),
      seconds: 95,
    };
  }),

  drill('mkts.macro/who-sets', 'Who sets this rate?', [1], (rng) => {
    const name = companyName(rng), cards = deal(rng, RATES, { fed: 2, near: 2, market: 2 });
    return {
      kind: 'sort', prompt: `The owner of ${name} says: “The Fed sets interest rates.” Which of these does it really set?`,
      bins: [{ id: 'fed', label: 'The Fed sets it' }, { id: 'near', label: 'It follows the Fed closely' }, { id: 'market', label: 'Investors set it' }], cards,
      hints: ['The Fed decides on money that is lent overnight. The longer the loan, the less it has to say.', 'A rate for days or weeks stays close to the Fed’s. A rate for ten years depends on what investors expect for ten years.'],
      solution: solution('The Fed sets the overnight rate. Short rates follow it, and investors set the long ones.', cardSteps(cards), 'Overnight: the Fed. Short or floating: it follows. Long, or risky: investors decide.', 'The Fed sets what banks pay each other overnight. Anything short follows within days, such as SOFR, the prime rate and floating loans. The ten-year yield, mortgages and company bonds are set by investors. They look at what they expect the Fed to do, so the two are connected, but long yields can go up on the day the Fed cuts.'),
      seconds: 50,
    };
  }),

  drill('mkts.macro/news', 'What does the ten-year yield do?', [1], (rng) => {
    const name = companyName(rng), cards = deal(rng, NEWS, { up: 2, down: 2, flat: 2 });
    return {
      kind: 'sort', prompt: `${name} will sell a bond this month, and its coupon depends on the ten-year Treasury yield. What does each piece of news usually do to that yield?`,
      bins: [{ id: 'up', label: 'It goes up' }, { id: 'down', label: 'It goes down' }, { id: 'flat', label: 'It hardly moves' }], cards,
      hints: ['Ask what the news does to the rates people expect over the next ten years. Then ask whether they knew it already.', 'Strong economy or more inflation: up. Weak economy or fear: down. No surprise: no move.'],
      solution: solution('Strong news and inflation lift the ten-year yield. Weak news and fear bring it down. What everybody expected does nothing.', cardSteps(cards), 'The ten-year yield moves on surprises about growth, inflation and how much the government borrows.', 'I ask two things. Does the news make people expect higher short rates over the next years? And did they know it already? A strong jobs report lifts the ten-year yield, a scare brings it down, and a cut that everybody expected does nothing.'),
      seconds: 50,
    };
  }),

  drill('mkts.macro/gain-or-lose', 'Who gains from higher rates?', [2], (rng) => {
    const name = companyName(rng), cards = deal(rng, WHO, { gains: 3, loses: 3 });
    return {
      kind: 'sort', prompt: `At lunch, the treasurer of ${name} says that higher rates are bad for everybody. Say rates of all lengths go up by two points. Who is better off, and who is worse off?`,
      bins: [{ id: 'gains', label: 'Better off' }, { id: 'loses', label: 'Worse off' }], cards,
      hints: ['Who lends, and who borrows? And does the rate change now, or only when the loan is renewed?', 'Savers and lenders gain. People who have to borrow soon lose. Whoever has borrowed at a fixed rate has already won.'],
      solution: solution('Lenders and savers gain. Whoever needs new money loses.', cardSteps(cards), 'Higher rates move money from people who borrow to people who lend. A fixed rate keeps you out of it until it ends.', 'I ask who lends, who borrows, and when their rate changes. Savers, insurers and many banks earn more. Homebuyers, buyout funds and companies with floating loans pay more. A company with a cheap fixed bond is fine until it has to be repaid. For a bank, deals slow down and restructuring picks up.'),
      seconds: 65,
    };
  }),

  drill('mkts.macro/buyer', 'Rates go up. What can a buyer pay?', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const v = draw(rng, (r) => { const low = r.pick([0.05, 0.06, 0.07, 0.075, 0.08]); return { ebitda: r.step(20, 150, 5), covers: r.pick([2, 2.5, 3]), own: r.step(50, 600, 10), low, high: roundTo(low + r.pick([0.02, 0.025, 0.03, 0.04]), 4) }; }, (v) => { const i = v.ebitda / v.covers; return whole(i, i / v.low, i / v.high) && v.own / (v.own + i / v.low) >= 0.3 && v.own / (v.own + i / v.low) <= 0.55 && (v.own + i / v.low) / v.ebitda <= 13.5; });
      const b = buyerPrice({ ebitda: v.ebitda, coverage: v.covers, equity: v.own, rates: [v.low, v.high] }), [p, q] = b.rows;
      return {
        kind: 'grid', unit: 'usdm', prompt: `A fund wants to buy ${name}, which makes ${usd(v.ebitda)} of EBITDA. Lenders want EBITDA to cover the interest ${mx(v.covers)}. The fund puts in ${usd(v.own)} of its own money. What is the most it can pay when loans cost ${fine(v.low)}, and when they cost ${fine(v.high)}?`,
        head: ['$ in millions', `Loans at ${fine(v.low)}`, `Loans at ${fine(v.high)}`],
        rows: [
          { label: 'Most interest a year', cells: [ask(p!.interest, 'usdm', { traps: [trap(v.ebitda, `EBITDA has to be ${mx(v.covers)} the interest.`)] }), ask(q!.interest, 'usdm', { traps: [trap(v.ebitda, `EBITDA has to be ${mx(v.covers)} the interest.`)] })] },
          { label: 'It can borrow', cells: [ask(p!.debt, 'usdm'), ask(q!.debt, 'usdm', { traps: [trap(p!.debt, 'Each dollar costs more now, so the same interest pays for less debt.')] })] },
          { label: 'Its own money', cells: [v.own, v.own] },
          { label: 'Most it can pay', total: true, cells: [ask(p!.price, 'usdm', { traps: [trap(p!.debt, 'Add its own money.')] }), ask(q!.price, 'usdm', { traps: [trap(q!.debt, 'Add its own money.')] })] },
          { label: 'Times EBITDA', cells: [ask(p!.multiple, 'x', { decimals: 1 }), ask(q!.multiple, 'x', { decimals: 1 })] },
        ],
        hints: ['Lenders limit the interest. How much debt costs that much a year at each rate?', `The most interest is ${usd(p!.interest)} a year. At ${fine(v.low)} that pays for ${usd(p!.debt)}.`],
        solution: solution(`${usd(p!.price)} at ${fine(v.low)}, and ${usd(q!.price)} at ${fine(v.high)}.`, [
          step('The most interest a year. It is the same in both cases.', `${usd(v.ebitda)} // ${v.covers} = ${usd(p!.interest)}`), step(`The debt it pays for at ${fine(v.low)}.`, `${usd(p!.interest)} // ${fine(v.low)} = ${usd(p!.debt)}`), step(`And at ${fine(v.high)}.`, `${usd(q!.interest)} // ${fine(v.high)} = ${usd(q!.debt)}`),
          step('Add the fund’s own money.', `${usd(p!.debt)} + ${usd(v.own)} = ${usd(p!.price)}, ${usd(q!.debt)} + ${usd(v.own)} = ${usd(q!.price)}`), step('Compared with EBITDA.', `${usd(p!.price)} // ${usd(v.ebitda)} = ${mx(p!.multiple)}, ${usd(q!.price)} // ${usd(v.ebitda)} = ${mx(q!.multiple)}`),
        ], 'The interest a company can carry stays the same, so higher rates mean less debt, and a lower price.', `Lenders accept ${usd(p!.interest)} of interest either way. At ${fine(v.low)} that is ${usd(p!.debt)} of debt, and at ${fine(v.high)} it is ${usd(q!.debt)}. With ${usd(v.own)} of its own money, the fund goes from ${usd(p!.price)} to ${usd(q!.price)}, or from ${mx(roundTo(p!.multiple, 1))} to ${mx(roundTo(q!.multiple, 1))} EBITDA. The company has not changed at all. Lenders also stop at a number of times EBITDA, often 4 to 6, and when rates are low that limit comes first.`),
        seconds: 110,
      };
    }
    const v = draw(rng, (r) => { const low = r.pick([0.05, 0.06, 0.07, 0.075, 0.08]); return { ebitda: r.step(20, 150, 5), covers: r.pick([2, 2.5, 3]), part: r.pick([0.4, 0.45, 0.5]), low, high: roundTo(low + r.pick([0.02, 0.025, 0.03, 0.04]), 4) }; },
      (v) => { const i = v.ebitda / v.covers, price = i / v.low / (1 - v.part), now = i / v.high; return whole(i * 2, i / v.low, now, price, now / (1 - v.part), ((price - now) / price) * 200) && price / v.ebitda <= 14.5 && Math.abs(price - now - now / (1 - v.part)) >= 0.04 * price; });
    const interest = v.ebitda / v.covers, before = interest / v.low, price = before / (1 - v.part), now = interest / v.high, cash = price - now, same = now / (1 - v.part);
    return {
      kind: 'number', prompt: `A year ago loans cost ${fine(v.low)}. A fund would have paid ${usd(price)} for ${name}, with ${pct(v.part)} of it from its own money and the rest borrowed. The company makes ${usd(v.ebitda)} of EBITDA, and lenders want that to cover the interest ${mx(v.covers)}. Now loans cost ${fine(v.high)}, and the seller still wants the old price. What would that take?`,
      fields: [
        blank('debt', 'The fund can borrow now', now, 'usdm', { traps: [trap(before, `That was at ${fine(v.low)}.`), trap(before * (1 - (v.high - v.low)), 'The debt does not fall by as many percent as the rate has points. Divide the interest by the new rate.')] }),
        blank('own', 'Its own money at the old price', cash, 'usdm', { traps: [trap(price * v.part, 'That was a year ago. It can borrow less now, so more has to come from the fund.')] }),
        blank('part', 'That is this part of the price', cash / price, 'pct', { decimals: 1 }),
        blank('same', `Price at which its part would stay at ${pct(v.part)}`, same, 'usdm', { traps: [trap(now + price * v.part, 'That keeps its dollars the same. The question is about its part of the price.')] }),
      ],
      hints: ['The interest that lenders accept has not changed. What is it, and how much debt does it pay for now?', `The most interest is ${usd(interest)}. At ${fine(v.high)} that is ${usd(now)} of debt.`],
      solution: solution(`${usd(cash)} of its own money, or ${pct(cash / price)} of the price. To stay at ${pct(v.part)} it can pay ${usd(same)}.`, [
        step('The most interest a year.', `${usd(v.ebitda)} // ${v.covers} = ${usd(interest)}`), step('The debt that costs that much now.', `${usd(interest)} // ${fine(v.high)} = ${usd(now)}`), step('The rest of the old price comes from the fund.', `${usd(price)} - ${usd(now)} = ${usd(cash)}`),
        step('As a part of the price.', `${usd(cash)} // ${usd(price)} = ${pct(cash / price)}`), step(`If the debt is to be ${pct(1 - v.part)} of the price again.`, `${usd(now)} // (1 - ${pct(v.part)}) = ${usd(same)}`),
      ], 'When rates go up, the buyer needs more of its own money or a lower price. Its return falls with the first, and the seller has to agree to the second.', `The same ${usd(interest)} of interest now pays for ${usd(now)} of debt instead of ${usd(before)}. At the old price the fund would put in ${usd(cash)}, which is ${pct(cash / price)}, and its return would be much lower. To be where it was, it can pay ${usd(same)}. That gap between buyer and seller is why deals stall when rates rise. Lenders also stop at a number of times EBITDA, often 4 to 6, and when rates are low that limit comes first.`),
      seconds: 170,
    };
  }),

  drill('mkts.macro/inflation', 'Costs go up. Then what?', [2, 3], (rng, level) => {
    const name = maker(rng);
    if (level === 2) {
      const v = draw(rng, (r) => ({ sales: r.step(50, 500, 10), part: r.pick([0.6, 0.7, 0.75, 0.8, 0.85, 0.9]), rise: r.pick([0.04, 0.05, 0.06, 0.08, 0.1]) }), (v) => whole(v.sales * v.part, v.sales * v.part * v.rise * 2, v.sales * (1 - v.part) * v.rise * 10) && v.sales * (1 - v.part) > v.sales * v.part * v.rise * 1.15);
      const costs = v.sales * v.part, profit = v.sales - costs, up = costs * v.rise, low = profit - up, all = v.sales * (1 + v.rise) - costs - up;
      return {
        kind: 'number', prompt: `${name} sells ${usd(v.sales)} a year and has costs of ${usd(costs)}. Everything it buys gets ${pct(v.rise)} more expensive, and it sells as much as before. What is its profit if it cannot raise its prices, how far does it have to raise them to make as many dollars as before, and what does it make if it raises them by the full ${pct(v.rise)}?`,
        fields: [
          blank('low', 'Profit if its prices stay', low, 'usdm', { decimals: 1, traps: [trap(profit * (1 - v.rise), `All of its costs go up by ${pct(v.rise)}, and that comes off the profit in full.`), trap(profit - v.sales * v.rise, 'The costs go up, so take the percentage of those.')] }),
          blank('rise', 'Price rise that keeps the profit in dollars', up / v.sales, 'pct', { decimals: 1, within: { abs: 0.0006 }, traps: [trap(v.rise, `That is more than it takes. It needs ${usd(up)}, spread over ${usd(v.sales)} of sales.`), trap(up / profit, 'That is against the profit. Prices are on all of its sales.')] }),
          blank('all', `Profit if prices rise by ${pct(v.rise)} too`, all, 'usdm', { decimals: 1, traps: [trap(profit, `Sales are larger than costs, so ${pct(v.rise)} on both adds a little.`)] }),
        ],
        hints: ['By how many dollars do its costs go up? That is what is missing if nothing else changes.', `${pct(v.rise)} of ${usd(costs)} is ${usd(up)}. How much is that against ${usd(v.sales)} of sales?`],
        solution: solution(`${usd(low)} if its prices stay. ${pct(up / v.sales)} keeps the dollars, and ${pct(v.rise)} brings ${usd(all)}.`, [
          step('What it costs more.', `${usd(costs)} * ${pct(v.rise)} = ${usd(up)}`), step('If its prices stay, all of that comes off the profit.', `${usd(profit)} - ${usd(up)} = ${usd(low)}`), step('Spread over its sales, that is the price rise it needs.', `${usd(up)} // ${usd(v.sales)} = ${pct(up / v.sales)}`),
          step(`If prices rise by ${pct(v.rise)} as well.`, `${usd(v.sales)} * (1 + ${pct(v.rise)}) - ${usd(costs)} * (1 + ${pct(v.rise)}) = ${usd(all)}`),
        ], 'Who sets the price decides what inflation does to a company.', `Costs go up by ${usd(up)}. If it cannot raise prices, profit falls from ${usd(profit)} to ${usd(low)}, which is ${pct(up / profit, 0)} less. A rise of ${pct(up / v.sales)} keeps the dollars the same. If it raises prices as much as its costs, profit grows by ${pct(v.rise)} too, and it has only kept up. So I ask who sets the price: the company, or the market.`),
        seconds: 100,
      };
    }
    const v = draw(rng, (r) => { const before = r.pick([0.08, 0.1, 0.125]); return { sales: r.step(50, 500, 10), part: r.pick([0.7, 0.75, 0.8, 0.85, 0.9]), rise: r.pick([0.04, 0.05, 0.06, 0.08, 0.1]), before, after: roundTo(before + r.pick([0.01, 0.015, 0.02, 0.025]), 4) }; },
      (v) => { const costs = v.sales * v.part, profit = v.sales - costs; return whole(costs, profit / v.before, profit * (1 + v.rise) * 10, (profit / v.before) * v.after * 10, costs * v.rise * 10) && v.after / v.before - 1 > v.rise + 0.02; });
    const costs = v.sales * v.part, profit = v.sales - costs, worth = profit / v.before, up = profit * (1 + v.rise), later = up / v.after, need = worth * v.after, rise = (costs * (1 + v.rise) + need) / v.sales - 1;
    return {
      kind: 'number', prompt: `${name} sells ${usd(v.sales)} a year and has costs of ${usd(costs)}. Investors want ${fine(v.before)} a year, so they value it at its profit divided by ${fine(v.before)}. Then inflation comes: its costs go up by ${pct(v.rise)}, and investors now want ${fine(v.after)}. It sells as much as before. What is it worth if it raises its prices by ${pct(v.rise)} too, and how far would it have to raise them to be worth what it was? You may need a calculator.`,
      fields: [
        blank('worth', 'Worth before', worth, 'usdm'),
        blank('later', `Worth after, with prices up ${pct(v.rise)}`, later, 'usdm', { decimals: 1, traps: [trap(up / v.before, `Investors want ${fine(v.after)} now.`), trap(profit / v.after, `Its profit goes up by ${pct(v.rise)} as well.`)] }),
        blank('need', 'Profit it needs to be worth as much as before', need, 'usdm', { decimals: 1 }),
        blank('rise', 'Price rise that gets it there', rise, 'pct', { decimals: 1, within: { abs: 0.0011 }, traps: [trap(need / profit - 1, 'That is how far profit has to grow. Prices are on all of its sales, so they rise by less.')] }),
      ],
      hints: ['Two things happen at once: profit in dollars grows a little, and each dollar of it is worth less.', `With prices up ${pct(v.rise)} the profit is ${usd(up)}. Divide by ${fine(v.after)}. Then go backward: what profit is worth ${usd(worth)} at ${fine(v.after)}?`],
      solution: solution(`It goes from ${usd(worth)} to ${usd(roundTo(later, 1))}. It would have to raise its prices by ${pct(rise)}.`, [
        step('Before.', `(${usd(v.sales)} - ${usd(costs)}) // ${fine(v.before)} = ${usd(worth)}`), step(`After, with prices and costs both up ${pct(v.rise)}.`, `${usd(profit)} * (1 + ${pct(v.rise)}) // ${fine(v.after)} = ${usd(roundTo(later, 1))}`), step('The profit that is worth as much as before.', `${usd(worth)} * ${fine(v.after)} = ${usd(need)}`),
        step('Sales have to bring that and the higher costs.', `(${usd(costs)} * (1 + ${pct(v.rise)}) + ${usd(need)}) // ${usd(v.sales)} - 1 = ${pct(rise)}`),
      ], 'Raising prices keeps up with costs. It does not make up for investors who want a higher return.', `Before, ${usd(profit)} at ${fine(v.before)} was worth ${usd(worth)}. If it raises prices as much as its costs, it makes ${usd(up)}, but at ${fine(v.after)} that is worth only ${usd(roundTo(later, 1))}. To be back where it was, it needs ${usd(need)} of profit, which takes a price rise of ${pct(rise)}. Few companies can do that. If it can go on raising prices every year, the profit grows and the picture is better.`),
      seconds: 180,
    };
  }),

  drill('mkts.macro/story', 'Read the screen', [2], (rng) => {
    const name = companyName(rng), at = rng.int(0, STORIES.length - 1), day = STORIES[at], m = day.make(rng), level = { stocks: rng.step(5200, 7900, 10), ten: rng.step(3.6, 4.9, 0.01), spread: rng.step(2.9, 4.6, 0.01), vix: rng.int(m.vix < 0 ? 19 : 14, m.vix < 0 ? 24 : 19), oil: rng.int(58, 88) };
    const others = rng.some(STORIES.filter((_, i) => i !== at), 3), sgn = (x: number, d: number, tail = ''): string => `${x > 0 ? '+' : '-'}${Math.abs(roundTo(x, d)).toFixed(d)}${tail}`, up = (x: number) => (x > 0 ? 'up' : 'down');
    return {
      kind: 'choice', prompt: `It is four in the afternoon on a made-up day, and the board of ${name} meets in ten minutes. Somebody will ask what happened in the markets. What is the story behind these numbers?`,
      show: [{ type: 'table', head: ['', 'Now', 'Today'], rows: [
        ['S&P 500', n(roundTo(level.stocks * (1 + m.stocks / 100), 0), 0), sgn(m.stocks, 1, '%')], ['Ten-year Treasury yield', `${(level.ten + m.ten).toFixed(2)}%`, sgn(m.ten, 2)], ['High-yield spread', `${(level.spread + m.spread).toFixed(2)}%`, sgn(m.spread, 2)],
        ['VIX', String(level.vix + m.vix), sgn(m.vix, 0)], ['Oil, a barrel', `$${n(roundTo(level.oil * (1 + m.oil / 100), 0), 0)}`, sgn(m.oil, 1, '%')],
      ], note: 'Yields and the spread changed by so many points.' }],
      options: options(day.text, day.why, others.map((s) => [s.text, misfit(day, s)])),
      hints: ['Start with stocks and the ten-year yield. Did they move the same way?', `Stocks are ${up(m.stocks)}, ${Math.abs(m.ten) < 0.05 ? 'the ten-year yield has hardly moved, so look at what moved most' : `and the ten-year yield is ${up(m.ten)}`}.`],
      solution: solution(`${day.text}.`, [
        step(`Stocks are ${up(m.stocks)} ${n(Math.abs(m.stocks), 1)}%, and the ten-year yield ${Math.abs(m.ten) < 0.05 ? 'has hardly moved' : `is ${up(m.ten)} by ${n(Math.abs(m.ten), 2)} points`}.`), step(day.why),
        step('What the pairs usually mean.', undefined, { type: 'table', head: ['Stocks', 'Ten-year yield', 'Often it is'], rows: [['Down', 'Down', 'Fear'], ['Down', 'Up', 'Inflation, or higher rates'], ['Up', 'Up', 'Growth'], ['Up', 'Down', 'Hope for cuts']] }),
      ], 'Read stocks and the ten-year yield together. Then check the story against the high-yield spread and oil.', `${day.text}. The S&P is ${up(m.stocks)} ${n(Math.abs(m.stocks), 1)}%. ${day.why} I would say it as my reading of the day, because nobody can prove why a market moved.`),
      seconds: 60,
    };
  }),
];
