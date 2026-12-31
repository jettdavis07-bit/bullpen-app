/** A pipeline that pays 10% a year. What breaks its payout and what does not, four ways to be paid from the safest to the riskiest, and the cut that a high yield expects. */
import { many } from '~/core/fmt';
import { same } from '~/core/num';
import { cashToOwners, feeLine, plantMove, valuePipeline } from '~/finance/energy/midstream';
import { $, ask, dial, each, field, keep, MADE_UP, n, options, out, pct, play, scene, solution, step, text, trap, until, whole, x, type Lesson } from './_kit';

/** The pipe: barrels a day, dollars for each, and in millions a year what it costs to run, its interest, its upkeep and what it pays its owners. */
const BARRELS = 500_000, FEE = 2, OIL = 70, RUNNING = 65, INTEREST = 70, UPKEEP = 30, PAYS = 160;
function pipe(barrels: number) {
  const fees = feeLine({ daily: barrels, fee: FEE }).revenue, c = cashToOwners({ ebitda: fees - RUNNING, interest: INTEREST, upkeep: UPKEEP, paidOut: PAYS });
  return { fees, cash: c.distributable, coverage: c.coverage, kept: c.retained };
}
const NOW = pipe(BARRELS), BREAKS = 440_000, THEN = pipe(BREAKS);

/** Sixteen million units at $100. Other pipeline companies yield 8%. */
const UNITS = 16, COSTS = 100, OTHERS = 0.08, UNIT = PAYS / UNITS;
/** What a unit is worth once the payout is cut and it yields as much as the others. */
const unitAfter = (cut: number): number => valuePipeline({ ebitda: NOW.fees - RUNNING, multiple: 9, netDebt: 1100, paidOut: PAYS * (1 - cut), wanted: OTHERS }).byYield / UNITS;

/** A gas plant that earns $10m under each contract today, and what a drop of 30% in the price of liquids does to it. */
const FALL = 0.3, PLANT = plantMove({ inlet: 20, gas: 50, liquids: 50, replaced: 40 }, { fee: 0.5, keeps: 0.1 }, { liquids: -FALL });

export const lesson: Lesson = {
  id: 'energy.midstream',
  title: 'This pipeline pays 10% a year. What’s the catch?',
  blurb: 'Try to break a payout, and find out what a high yield is telling you.',
  minutes: 8,
  steps: [
    text(`Your uncle has found a partnership that owns an oil pipeline in West Texas. A unit of it costs ${each(COSTS)} and pays ${each(UNIT)} a year. “Ten percent,” he says. “What’s the catch?”\n\nThe pipe carries other people’s oil to the coast, and it charges a fee for each barrel.\n\n> note: ${MADE_UP}`),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'Say oil drops by a third next month and stays there. What does that do to what the pipeline takes in this year?',
      options: options('Almost nothing, if the barrels keep coming.', 'It gets the same fee for each barrel, whatever the barrel is worth. The oil belongs to its customers.', [
        ['It falls by about a third, like the oil price.', 'That happens to the producers, who own the oil. The pipeline is paid to move it.'],
        ['It falls by more than a third, because its costs stay.', 'That is right for the profit of a producer. The pipeline sells no oil.'],
        ['It goes up, because people use more oil when it is cheap.', 'They do drive a little more. But the pipe can only carry what the wells at its other end make.'],
      ]),
      solution: solution('Almost nothing, if the barrels keep coming.', [step(`The fee is ${each(FEE)} for each barrel, at any oil price. So if the payout breaks, it breaks some other way. Try to find it.`)]),
    }),
    play({
      title: 'Break the payout',
      text: `The pipe moves ${n(BARRELS, 0)} barrels a day at ${each(FEE)} each. It costs ${$(RUNNING)} a year to run, whatever comes through. Interest is ${$(INTEREST)}, upkeep is ${$(UPKEEP)}, and the owners are paid ${$(PAYS)}.`,
      dials: [dial('price', 'Price of a barrel of oil', 'ps', OIL, [30, 110, 5], 0), dial('barrels', 'Barrels a day', 'int', BARRELS, [300_000, 600_000, 10_000])],
      work: ({ price, barrels }) => {
        const p = pipe(barrels), moved = p.fees - NOW.fees;
        return {
          out: [out('A day’s oil is worth', (price * barrels) / 1e6), out('Fees in a year', p.fees), out('Left for the owners', p.cash), out('Covers the payout', p.coverage, { unit: 'x', decimals: 2, strong: true })],
          say: barrels === BARRELS ? (price === OIL ? `The pipe gets ${$(p.fees / 365)} a day for moving ${$((price * barrels) / 1e6)} of oil.` : `Oil costs ${each(price)}, and the pipe takes in the same ${$(NOW.fees)}.`)
            : moved > 0 ? `The fees go up by ${$(moved)}. The costs stay, so the owners get all of it.`
              : p.coverage >= 1 ? `The fees drop by ${$(-moved)}. The costs stay, so all of it comes out of the owners’ cash. That covers the payout, with ${$(p.kept)} to spare.`
                : `The fees drop by ${$(-moved)}, and the costs stay. The owners’ cash is now ${$(-p.kept)} less than the payout.`,
        };
      },
      goal: {
        text: 'Make the payout more than the company can pay. Bring the last number below 1.',
        done: ({ barrels }) => pipe(barrels).coverage < 1,
        hint: 'Watch the fees. One of the two dials does nothing to them.',
        after: `The oil price did nothing. At ${n(BREAKS, 0)} barrels a day, which is ${pct(1 - BREAKS / BARRELS, 0)} fewer, the payout is not covered. The costs stay, so the owners’ cash fell ${pct(1 - THEN.cash / NOW.cash, 0)}. That cash is called [[distributable cash flow]], or DCF, and it has nothing to do with discounting. Divided by the payout, it is the [[coverage ratio]].`,
      },
    }),
    scene(
      ['renata', 'So this company does not care about the oil price at all.'],
      ['theo', 'Not this year. But if oil stays low, producers stop drilling, and a new shale well can lose two thirds of its flow within a year. So a year later fewer barrels come into the pipe.'],
      ['dana', 'Unless somebody has to pay anyway. Many customers sign a [[minimum volume commitment]]: they promise a number of barrels and owe the fee whether they send them or not. Ask how many are promised, until when, and by whom.'],
    ),
    ask({
      kind: 'order', seconds: 50,
      prompt: 'Here are four ways to be paid for moving oil or cleaning gas. Put them in order, from the safest for the company to the riskiest.',
      items: ['The customer pays for space, used or not.', 'It gets a set fee for each barrel or mcf that comes in.', 'It sells the customer’s gas and liquids and keeps a tenth of the money.', 'It keeps the liquids, such as propane, and buys gas to give back for them.'],
      first: 'Safest', last: 'Riskiest',
      hints: ['What does each one need to go right: the volume, the price, or a gap between two prices?'],
      solution: solution('Paid for space, paid for volume, paid a share of the price, and last the gap between two prices.', [
        step(`Say a gas plant earns ${$(PLANT.before.fee)} under each of them today. Then the price of liquids drops ${pct(FALL)}.`, undefined, { type: 'table', head: ['', 'Today', 'After'], rows: [['Take-or-pay', $(PLANT.before.fee), $(PLANT.after.fee)], ['Fixed fee', $(PLANT.before.fee), $(PLANT.after.fee)], ['Percent of proceeds', $(PLANT.before.proceeds), $(PLANT.after.proceeds)], ['Keep-whole', $(PLANT.before.keepWhole), $(PLANT.after.keepWhole)]] }),
        step('[[Take-or-pay]] only needs a customer that can pay. A [[fee-based contract|fixed fee]] needs the volume too.'),
        step(`With [[percent-of-proceeds]] the plant earns less when prices fall. With [[keep-whole]] it can lose money: the liquids bring in $35m, and the gas it has to buy still costs $40m.`),
      ]),
    }),
    play({
      title: 'What the 10% is telling you',
      text: `Other pipeline companies yield ${pct(OTHERS)}. If this one did too, a unit that pays ${each(UNIT)} would cost ${each(unitAfter(0))}. It costs ${each(COSTS)}. Investors seem to expect something. Cut the payout, and see what a unit is worth to people who want ${pct(OTHERS)}.`,
      dials: [dial('cut', 'The payout is cut by', 'pct', 0, [0, 0.6, 0.05], 0)],
      work: ({ cut }) => {
        const worth = unitAfter(cut), gain = worth - COSTS;
        return {
          out: [out('A unit then pays', UNIT * (1 - cut), { unit: 'ps' }), out('And is worth', worth, { unit: 'ps', strong: true }), out('Against its price of $100', gain, { unit: 'ps' })],
          say: cut === 0 ? `With no cut, your uncle would get ${each(UNIT)} a year and a unit worth ${each(worth)}. That would be a bargain.`
            : same(worth, COSTS) ? 'With this cut a unit is worth what it costs today.'
              : gain > 0 ? `Even after this cut a unit is worth more than ${each(COSTS)}.` : `After this cut a unit is worth ${each(-gain)} less than it costs. That is as much as ${many(-gain / UNIT, 'year')} of the payout he was hoping for.`,
        };
      },
      goal: {
        text: `Find the cut at which a unit is worth just the ${each(COSTS)} it costs.`,
        done: ({ cut }) => same(unitAfter(cut), COSTS),
        hint: `What does a unit have to pay so that ${each(COSTS)} yields ${pct(OTHERS)}?`,
        after: `A cut of a fifth. So at ${each(COSTS)} investors act as if the ${each(UNIT)} will turn into ${each(UNIT * 0.8)}. That is the catch: a high yield means a low price, and the price is usually low because people doubt the payout. They may be wrong. The coverage and the contracts tell you more.`,
      },
    }),
    ask((rng) => {
      const d = until(rng, (r) => {
        const ebitda = r.step(200, 900, 50), multiple = r.pick([7, 8, 9, 10, 11]), netDebt = ebitda * r.pick([3, 3.5, 4]), wanted = r.pick([0.07, 0.08, 0.09, 0.1]), paidOut = r.step(80, 560, 10);
        return { ebitda, multiple, netDebt, wanted, paidOut, ...valuePipeline({ ebitda, multiple, netDebt, wanted, paidOut }) };
      }, (v) => v.paidOut > 0.4 * v.ebitda && v.paidOut < 0.62 * v.ebitda && whole(v.netDebt, v.byYield) && Math.abs(v.byYield / v.equity - 1) > 0.08 && Math.abs(v.byYield / v.equity - 1) < 0.35), more = d.byYield > d.equity;
      return {
        kind: 'number', seconds: 60,
        prompt: `Another pipeline company has ${$(d.ebitda)} of EBITDA and ${$(d.netDebt)} of net debt, and pays its owners ${$(d.paidOut)} a year. Companies like it sell for ${x(d.multiple)} EBITDA and yield ${pct(d.wanted)}. What is it worth to its owners, by the multiple and by the payout?`,
        fields: [
          field('multiple', 'By the multiple', d.equity, 'usdm', { decimals: 0, traps: [trap(d.ev, 'That is the whole company. The lenders get their part first.')] }),
          field('payout', 'By the payout', d.byYield, 'usdm', { decimals: 0, traps: [trap(d.paidOut * d.multiple, 'The multiple goes with EBITDA. Divide the payout by the yield.'), trap(d.byYield - d.netDebt, 'The payout already comes after interest, so the debt has been counted.')] }),
        ],
        hints: ['A multiple of EBITDA gives the value of the whole company. A payout goes to the owners alone.'],
        solution: solution(`${$(d.equity)} by the multiple, and ${$(d.byYield)} by the payout.`, [
          step('Take the debt off the value of the whole company.', `${d.multiple} * ${$(d.ebitda)} - ${$(d.netDebt)} = ${$(d.equity)}`),
          step(`Investors want ${pct(d.wanted)}, so turn the yield around.`, `${$(d.paidOut)} / ${pct(d.wanted)} = ${$(d.byYield)}`),
          step(more ? 'The payout points higher. Either the multiple is too low for these contracts, or the payout is more than the company can keep up.' : 'The payout points lower. Either the multiple is too high for these contracts, or the company pays out little and keeps cash for new pipes.'),
        ]),
      };
    }),
    ask((rng) => {
      const d = until(rng, (r) => { const paidOut = r.step(120, 400, 20), interest = r.step(40, 160, 10), upkeep = r.step(20, 80, 10), ebitda = paidOut * r.pick([1.1, 1.2, 1.25, 1.4, 1.5]) + interest + upkeep; return { ebitda, interest, upkeep, paidOut }; }, (v) => whole(v.ebitda / 10) && v.interest > 0.15 * v.ebitda && v.interest < 0.25 * v.ebitda && v.upkeep > 0.06 * v.ebitda && v.upkeep < 0.14 * v.ebitda), c = cashToOwners(d);
      const times = `${n(c.coverage, 2)} times`, room = pct(c.retained / d.ebitda, 0);
      return {
        kind: 'recall', talk: 40, seconds: 75,
        prompt: `Your turn, out loud. “A pipeline partnership has ${$(d.ebitda)} of EBITDA. It pays ${$(d.interest)} of interest, spends ${$(d.upkeep)} on upkeep and pays out ${$(d.paidOut)}. Is the payout safe?”`,
        points: [
          { id: 'cash', must: true, text: `After interest and upkeep, ${$(c.distributable)} is left. That is the distributable cash flow.` },
          { id: 'covered', must: true, text: `It covers the payout ${times}.` },
          { id: 'room', text: `EBITDA could fall by ${$(c.retained)}, or about ${room}, before it is not covered.` },
          { id: 'contracts', must: true, text: 'Asks what the EBITDA rests on: promised volumes, for how long, and from which customers.' },
          { id: 'upkeep', text: 'Asks whether the upkeep is enough, because the company decides what counts as upkeep and what as growth.' },
        ],
        solution: solution(`${c.coverage < 1.15 ? 'It is covered, but only just.' : 'It looks fine for now.'} ${$(d.ebitda)} less ${$(d.interest)} of interest and ${$(d.upkeep)} of upkeep leaves ${$(c.distributable)}. That is called distributable cash flow. The payout is ${$(d.paidOut)}, so it is covered ${times}, and EBITDA could fall by about ${room} before it is not. Then I would ask two things. How much of the EBITDA is promised under contracts, and for how long? And is ${$(d.upkeep)} really enough to keep the pipes in shape? The company decides what it calls upkeep.`, [step('The cash that is left, how often it covers the payout, and what could change it.')]),
        follow: [
          { ask: 'How would you value it? Would you build a NAV?', answer: 'No. A well runs dry, and a pipe does not, because the next well can fill it. The cash is steady, so I would use a multiple of EBITDA and check it against the payout and a DCF. A long pipe with fifteen years of take-or-pay deserves a high multiple. Small pipes in a field where drilling has stopped deserve a low one.' },
          { ask: 'What is an MLP, and why did so many of them become corporations?', answer: 'It is a partnership whose units trade like shares. It pays no corporate income tax, and its owners pay tax on their part. At least 90% of its income has to come from sources such as moving oil and gas. Many funds cannot or will not own partnerships, so a corporation has more buyers and can raise money for less. Then the corporate rate fell from 35% to 21% in 2018, and the tax saving shrank.' },
          { ask: 'Its biggest customer files for bankruptcy. How worried are you?', answer: 'It depends on the wells. A bankrupt producer usually keeps pumping, because it needs the cash, and it needs the pipe. The danger is the contract. The court may let the producer drop it, so the two sides often settle on a lower fee. I would ask whether the wells make money at today’s price, and whether there is another pipe nearby.' },
        ],
      };
    }),
    keep('A pipeline lives on barrels, and a low oil price reaches it later, when producers have stopped drilling. Before you trust a payout, see how many times the cash covers it and what that cash rests on.'),
  ],
};
