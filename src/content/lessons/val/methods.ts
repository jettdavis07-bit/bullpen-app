/** One company valued four ways: why the answers differ, when their order changes, and what to do with the one that stands apart. */
import { footballField, type Method } from '~/finance/field';
import { multipleFrom } from '~/finance/returns';
import { perpetuity } from '~/finance/tvm';
import { $, ask, dial, fact, facts, field, keep, out, play, ps, same, scene, solution, step, text, trap, until, x, type Lesson, type Rng } from './_kit';

/** It makes garage doors and has no debt, so the business and the shares are worth the same. */
const EBITDA = 60, PEERS = 8, DEALS = 10;
/** What it should pay out next year, and what the first DCF believes. */
const CASH = 30, BELIEF = { growth: 0.05, rate: 0.09 };
/** A fund’s plan: what it borrows, what it owes when it sells in year five, and the EBITDA it sells. It sells at what the market pays then, which is taken to be what it pays now. */
const FUND = { borrows: 240, owes: 140, ebitda: 80, years: 5 };
const fund = (multiple: number, wants: number) => FUND.borrows + (FUND.ebitda * multiple - FUND.owes) / multipleFrom(wants, FUND.years);
const dcf = (v: { growth: number; rate: number }) => perpetuity(CASH, v.rate, { growth: v.growth });

const around = (label: string, multiple: number): Method => ({ label: `${label}, ${x(multiple - 1)} to ${x(multiple + 1)}`, low: (multiple - 1) * EBITDA, mid: multiple * EBITDA, high: (multiple + 1) * EBITDA, of: 'ev' });
const deals = around('Past deals', DEALS), comps = (m: number) => around('Comps', m);
const buyout = (m: number): Method => ({ label: 'Buyout model, 20% to 25% a year', low: fund(m, 0.25), high: fund(m, 0.2), of: 'ev' });
const cash = (v: { growth: number; rate: number }): Method => ({ label: 'DCF, rate one point either way', low: dcf({ ...v, rate: v.rate + 0.01 }), mid: dcf(v), high: dcf({ ...v, rate: v.rate - 0.01 }), of: 'ev' });
const middle = (m: Method) => m.mid ?? (m.low + m.high) / 2;
const page = (...methods: Method[]) => footballField(methods, { of: 'ev' }).chart;

/** Another company, where the DCF and the peers are far apart and the numbers come out whole. */
const another = (rng: Rng) => until(rng, (r) => {
  const ebitda = r.step(40, 100, 10), multiple = r.pick([11, 11.5, 12, 12.5, 13]), netDebt = r.step(60, 200, 20), shares = r.pick([20, 25, 40, 50]);
  return { ebitda, multiple, netDebt, shares, peers: multiple - r.pick([3, 3.5, 4]), price: (multiple * ebitda - netDebt) / shares };
}, (d) => Number.isInteger(d.price) && Number.isInteger(d.multiple * d.ebitda) && d.price > 8);

export const lesson: Lesson = {
  id: 'val.methods',
  title: 'Four methods, four answers. What do you tell the board?',
  blurb: 'Why each way of valuing a company says something else, and what to do about it.',
  minutes: 7,
  steps: [
    text(`A listed company that makes garage doors got a letter this morning. A competitor wants to buy it. The board meets at five, and it will ask your bank one question: what is this company worth?\n\nIt makes ${$(EBITDA)} of [[EBITDA]] and has no debt. Four people on your team have valued it, each in a different way. Their answers are about $420m, ${$(PEERS * EBITDA)}, ${$(DEALS * EBITDA)} and ${$(dcf(BELIEF))}, and all four of them know what they are doing.`),
    ask({
      kind: 'match', seconds: 50,
      prompt: 'They got four answers because they asked four questions. Which question goes with which method?',
      pairs: [
        { left: `**Comparable companies**, ${$(PEERS * EBITDA)}`, right: 'What do investors pay for a few shares of companies like it?' },
        { left: `**Past deals**, ${$(DEALS * EBITDA)}`, right: 'What did buyers pay to own companies like it?' },
        { left: `**Discounted cash flow**, ${$(dcf(BELIEF))}`, right: 'What is all of its own future cash worth today?' },
        { left: '**Buyout model**, about $420m', right: 'What could a fund pay and still earn 20% a year or more?' },
      ],
      extra: ['What would everything sell for if it closed?'],
      solution: solution('Two look at prices, one at cash, and one at what a fund needs.', [
        step('[[Comparable companies]] and [[precedent transactions]] both use prices that somebody paid for similar companies. The first is for a few shares today. The second is for a whole company on the day it was sold.'),
        step('A [[discounted cash flow]], or DCF, looks only at this company. It needs a forecast.'),
        step('A buyout model starts from the return a fund wants and works back to the most it can pay.'),
        step('What a company would fetch if it closed and sold everything is called [[liquidation value]]. It matters for one that is failing.'),
      ]),
    }),
    play({
      title: 'Three bars and a moving market',
      text: 'Start with the three that depend on what other people pay. Each one is a range, so it is drawn as a bar, with a mark in the middle. Bankers call this page a [[football field]]. You decide what the stock market pays for similar companies today. The buyout bar moves along, because one day the fund has to sell at what the market pays.',
      dials: [dial('peers', 'What similar companies trade at', 'x', PEERS, [7, 13, 0.5], 1)],
      work: (v) => {
        const c = comps(v.peers), b = buyout(v.peers), gap = middle(c) - middle(deals);
        return {
          out: [out('Past deals, middle', middle(deals), { decimals: 0, linked: true }), out('Comps, middle', middle(c), { decimals: 0, strong: true }), out('Buyout model, middle', middle(b), { decimals: 0 })],
          say: gap > 0 ? 'The comps are on top. The past deals still show what buyers paid back then.' : gap === 0 ? 'The comps are level with the past deals.' : 'Past deals are on top, and the buyout model is at the bottom.',
          chart: page(deals, c, b),
        };
      },
      goal: {
        text: 'Find a market in which the comps come out on top.',
        done: (v) => middle(comps(v.peers)) > middle(deals),
        hint: `Buyers paid about ${x(DEALS)} in the past deals. What would the market have to pay for a few shares?`,
        after: 'Past deals usually come out highest, because a buyer pays extra to be in charge. But they carry the prices of the day they were signed. If the market has gone up a lot since then, the comps can pass them. So look at the dates.',
      },
    }),
    scene(
      ['renata', 'Which method comes out lowest?'],
      ['theo', 'Often the buyout model. A fund has to earn around 20% a year, so there is a limit to what it can pay. That makes it useful as a floor.'],
      ['renata', 'And the DCF?'],
      ['dana', 'It can land anywhere. It depends on what you put into it. Ours is at $750m, so go and find out what somebody put into it.'],
    ),
    play({
      title: 'The bar that stands apart',
      text: `This is a DCF in its shortest form. It takes the ${$(CASH)} of cash the company should make next year and lets it grow by the same rate every year, with no end. Then it asks what all of that is worth today. The bar shows the [[discount rate]] one point higher and one point lower.`,
      dials: [dial('growth', 'Growth, every year for good', 'pct', BELIEF.growth, [0.01, 0.05, 0.005], 1), dial('rate', 'Discount rate', 'pct', BELIEF.rate, [0.08, 0.12, 0.005], 1)],
      work: (v) => {
        const d = cash({ growth: v.growth, rate: v.rate }), c = comps(PEERS);
        return {
          out: [out('DCF, middle', middle(d), { decimals: 0, strong: true }), out('As a multiple of EBITDA', middle(d) / EBITDA, { unit: 'x', decimals: 1 }), out('DCF, low end', d.low, { decimals: 0 }), out('Comps, high end', c.high, { decimals: 0, linked: true })],
          say: d.low > c.high ? 'The DCF and the comps do not share a single price.' : d.high < c.low ? 'Now the DCF is too low to share a price with the comps.' : d.high < deals.low ? 'The DCF shares some prices with the comps and none with the past deals.' : 'The DCF shares some prices with the comps and some with the past deals.',
          chart: page(d, deals, c, buyout(PEERS)),
        };
      },
      goal: {
        text: 'Change one dial, and only one, until the DCF and the comps share a price.',
        done: (v) => { const d = cash({ growth: v.growth, rate: v.rate }), c = comps(PEERS); return (same(v.growth, BELIEF.growth) || same(v.rate, BELIEF.rate)) && d.low <= c.high && d.high >= c.low; },
        hint: 'The low end of the DCF has to come down to the high end of the comps. Which of the two dials do you believe in less?',
        after: `One point on either dial is enough. At 5% growth the DCF was at ${x(dcf(BELIEF) / EBITDA)} EBITDA, and no buyer had paid more than ${x(DEALS + 1)}. It was saying that this company will do better than every other one on the page. 5% a year for good is also more than the whole economy grows, so check that before five o’clock.`,
      },
    }),
    ask((rng) => {
      const d = another(rng), ev = d.multiple * d.ebitda, equity = ev - d.netDebt;
      return {
        kind: 'number', seconds: 80,
        prompt: `Another company, the same trouble. Your DCF says ${ps(d.price)} a share, and the peers trade at ${x(d.peers)} EBITDA. To compare the two, turn the DCF into a multiple.`,
        show: [facts([fact('DCF, per share', d.price, 'ps', 0), fact('Shares', d.shares, 'shares', 0), fact('Net debt', d.netDebt, 'usdm', 0), fact('EBITDA', d.ebitda, 'usdm', 0)])],
        fields: [
          field('ev', 'Enterprise value in the DCF', ev, 'usdm', { decimals: 0, traps: [trap(equity, 'That is the value of the shares. Lenders have a claim on the business too, so add the net debt.'), trap(equity - d.netDebt, 'Going from the shares to the whole business, net debt goes on.')] }),
          field('multiple', 'As a multiple of EBITDA', d.multiple, 'x', { decimals: 1, within: { abs: 0.051 }, traps: [trap(equity / d.ebitda, 'That puts the value of the shares over EBITDA. Use the whole business.')] }),
        ],
        hints: ['Price times shares gives you the value of the shares.', 'Add net debt to get to the whole business. Then divide by EBITDA.'],
        solution: solution(`The DCF stands for ${x(d.multiple)} EBITDA, and the peers are at ${x(d.peers)}.`, [
          step('The value of the shares.', `${d.price} * ${d.shares} = ${equity}`),
          step('Add net debt for the whole business.', `${equity} + ${d.netDebt} = ${ev}`),
          step('Divide by EBITDA.', `${ev} / ${d.ebitda} = ${d.multiple}`),
          step(`Now the question is a clear one. Why would this company be worth ${x(d.multiple)} when others like it get ${x(d.peers)}?`),
        ]),
      };
    }),
    ask({
      kind: 'sort',
      prompt: 'No method is the best one for every company. Use the one where you have to guess the least. Which would you lean on here?',
      bins: [{ id: 'comps', label: 'Comps' }, { id: 'deals', label: 'Past deals' }, { id: 'dcf', label: 'DCF' }],
      cards: [
        { text: 'A snack maker with six close rivals on the stock market', bin: 'comps', why: 'Six close matches, with a new price every day.' },
        { text: '5% of a shoe maker', bin: 'comps', why: 'Nobody runs a company with 5% of it, so compare it with prices for a few shares.' },
        { text: 'One of four rivals, after the other three were sold', bin: 'deals', why: 'Three buyers have just shown what they pay for a company like this.' },
        { text: 'A lawn care firm, in a year when ten like it were sold', bin: 'deals', why: 'Ten recent sales of whole companies are hard to argue with.' },
        { text: 'A toll road with a 40-year contract', bin: 'dcf', why: 'You can forecast its cash well, and no two roads are alike.' },
        { text: 'A mine with ten years of ore left', bin: 'dcf', why: 'You can work out the cash for each of the ten years, and then stop.' },
      ],
      solution: solution('Lean on what you know best.', [
        step('If there are close rivals with share prices, use comps.'),
        step('If whole companies like it have just been sold, use those sales.'),
        step('If nothing is like it and its cash is easy to forecast, use a DCF.'),
        step('You would still show the others. The one you trust most gets the most weight, and you say why.'),
      ]),
    }),
    ask({
      kind: 'recall', talk: 45, seconds: 75,
      prompt: 'It is five o’clock. The board asks: “Why do your methods give different answers, and which one should we believe?” Say what you would tell them.',
      points: [
        { id: 'name', must: true, text: 'Name them: comparable companies, past deals and a DCF. Give each one a short line.' },
        { id: 'high', must: true, text: 'Past deals are often highest, because buyers pay for control. A buyout model is often lowest, because a fund needs its return.' },
        { id: 'dcf', must: true, text: 'The DCF can land anywhere, because it depends on what you put into it.' },
        { id: 'overlap', text: 'Start where the bars overlap, and explain the one that stands apart.' },
        { id: 'order', text: 'Say that the order can change, for example when the market has gone up since the deals were done.' },
      ],
      solution: solution('Each method answers its own question. Comps show what investors pay for a few shares today. Past deals show what buyers paid for whole companies, and they often come out highest, because a buyer pays for control. A buyout model is often lowest, because a fund has to earn its return. A DCF uses our own forecast, so it can land anywhere. I would start where the ranges overlap. If one stands apart, I want to know what it believes before I ask you to believe it.', [step('Say what each one is for, say which way it leans, and finish with what you would do.')]),
      follow: [
        { ask: 'Why not just take the average of the four?', answer: 'Because it hides the problem. If one of them rests on a bad input, the average has some of that in it. I would show the range and give the most weight to the method I trust most here.' },
        { ask: 'This company is listed. What else goes on the page?', answer: 'Its share price before the letter, the range it traded in over the last 52 weeks, and the premium in the offer. They are no way to value a company, but the board looks at them first, because every shareholder will.' },
        { ask: 'What if none of the bars overlap?', answer: 'I would find out why before anyone else sees the page. It is often one hopeful forecast, or peers that do not fit. If the gap is real, the page has to explain it.' },
      ],
    }),
    keep('Every method answers a question of its own, so different answers are normal. Start where they overlap, and find out what the one that stands apart believes.'),
  ],
};
