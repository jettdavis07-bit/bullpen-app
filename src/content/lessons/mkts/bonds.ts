/** A rowing club owns one safe bond that has lost 7%. From the price alone, work out which bond it is, and what the next move in yields would do to it. */
import { moveOf, priceAt, riskOf, type Bond } from '~/finance/credit/bond';
import { annuity } from '~/finance/tvm';
import { $, ask, cents, dial, field, keep, options, out, pct, play, ps, scene, solution, step, text, trap, type Lesson } from './_kit';

/** For each $100. The club bought at 4%, and new bonds now pay 5%. */
const BEFORE = 0.04, NOW = 0.05, LEFT = 9;
const bond = (years: number, coupon = BEFORE): Bond => ({ coupon, years });
const worth = priceAt(bond(LEFT), NOW), { modified, macaulay } = riskOf(bond(LEFT), BEFORE);
/** How far one falls when yields go from 4% to 5%. */
const fall = (b: Bond) => 1 - priceAt(b, NOW) / priceAt(b, BEFORE);
const FOUR: [name: string, bond: Bond][] = [['Two years left, pays $4 a year', bond(2)], ['Nine years left, pays $4 a year', bond(9)], ['Thirty years left, pays $4 a year', bond(30)], ['Thirty years left, pays nothing until the end', bond(30, 0)]];

export const lesson: Lesson = {
  id: 'mkts.bonds',
  title: 'Every payment arrived. Why did the safe bond lose 7%?',
  blurb: 'Which way a bond’s price goes when rates move, and how to say by how much.',
  minutes: 8,
  steps: [
    text(`A rowing club is saving for a new boat. Last year its treasurer put the savings into one government bond, because it was the safest thing they could find. For each $100 it pays $4 every year, and the $100 comes back at the end.\n\nToday the statement says that each $100 is worth ${ps(worth)}. The treasurer has checked twice. Every payment has arrived. The only news is that new government bonds now pay $5 a year for each $100.`),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'What do you think happened to the club’s bond?',
      options: options('A new bond pays $5, so nobody gives $100 for one that pays $4.', 'The bond still pays what it promised. What changed is what a buyer can get elsewhere for the same $100.', [
        ['The government paid the club less than it had promised it would.', 'Every payment came in full. The $4 a year and the $100 at the end are fixed.'],
        ['The government is now more likely to stop paying what it owes.', 'That would bring a price down too. Here nobody is worried. Rates went up for everyone.'],
        ['The bank that holds the bond has taken its fees out of the price.', 'A fee would be on the statement as a fee. This is what other people would pay for the bond today.'],
      ]),
      solution: solution('New bonds pay more, so the old one has to get cheaper.', [step('The payments of a [[bond]] are fixed on the day it is sold. When people can earn more elsewhere, the price is the only thing about it that can move.')]),
    }),
    play({
      title: 'Which bond does the club own?',
      text: `The statement gives the price, ${ps(worth)}, and forgets to say when the bond ends. You can work that out.\n\nA buyer of the club’s bond gets $1 a year less than from a new one, for as long as it runs. The price has to drop by what those missing dollars are worth today.\n\nCount one payment a year. Real government bonds pay half of it every six months, which changes the price by a few cents.`,
      dials: [dial('years', 'Years left', 'int', 3, [1, 30, 1])],
      work: ({ years }) => {
        const missing = annuity(1, NOW, years), price = priceAt(bond(years), NOW);
        return {
          out: [out('Dollars missing by the end', years, { unit: 'usd', decimals: 0 }), out('What they are worth today', missing, cents), out('Price for each $100', price, { ...cents, strong: true })],
          say: years === 1 ? `A buyer misses $1 once, a year from now. That is worth ${ps(missing)} today, so the price hardly moves.` : `A buyer misses $1 a year for ${years} years. Today that is worth ${ps(missing)}, and it comes off the $100.`,
        };
      },
      goal: {
        text: `Find the bond that is worth ${ps(worth)} today.`,
        done: ({ years }) => years === LEFT,
        hint: 'The longer the bond runs, the more dollars a buyer is missing.',
        after: `Nine years. A buyer misses $1 nine times, and today those nine dollars are worth ${ps(100 - worth)}. That is the 7% the club lost. A bond with one year left would have lost less than 1%.`,
      },
    }),
    scene(
      ['renata', 'Then the club keeps it for nine years and gets the full $100. So it lost nothing.'],
      ['theo', 'It will get every payment. But it earns 4% for nine years while everyone who buys today earns 5%. It is the same loss, spread over time.'],
      ['dana', `And choose the right word. The [[coupon]] is still 4%. What went up is the **yield**: what a buyer earns a year at today’s price. Here that is the $4 a year plus the way up from ${ps(worth)} to $100, and together they make 5%.`],
    ),
    ask({
      kind: 'order', seconds: 50, first: 'Falls least', last: 'Falls most',
      prompt: 'Yields go from 4% to 5%. Put these four government bonds in order, from the one that falls least to the one that falls most.',
      items: FOUR.map(([name]) => name),
      hints: ['Ask of each one: how long does its owner wait for the money?'],
      solution: solution('The longer you wait for your money, the further the price falls.', [
        step('A new rate matters for every year you still have to wait.', undefined, { type: 'table', head: ['Bond', 'Change in price'], rows: FOUR.map(([name, b]) => [name, pct(-fall(b), 1)]) }),
        step('The last bond pays nothing on the way. Its owner waits thirty years for every dollar, so it falls furthest.'),
      ]),
    }),
    text(`So what counts is how long you wait for your money, on average. Each year the club gets $4, and in the ninth it gets $104. Give each payment the weight of what it is worth today, and the average wait was ${macaulay.toFixed(1)} years when the yield was 4%.\n\nDivide that by one plus the yield, 1.04, and you get **${modified.toFixed(1)}**. This is the bond’s [[duration]]. It is about how many percent the price moves when the yield moves by one point, from 4% to 5% for example.`),
    play({
      title: 'How good is the quick sum?',
      text: `Go back to the day before yields moved. The bond had nine years left, a yield of 4% and a price of $100. The quick sum is ${modified.toFixed(1)} times the change in yield, with the price going the other way.`,
      dials: [dial('move', 'Yields move by', 'pct', 0.01, [-0.03, 0.03, 0.005], 1)],
      work: ({ move }) => {
        const m = moveOf(bond(LEFT), BEFORE, move), quick = 100 * (1 + m.estimate);
        return {
          out: [out('The quick sum says', m.estimate, { unit: 'pct' }), out('Price by the quick sum', quick, cents), out('Real price', m.after, { ...cents, strong: true }), out('Off by', m.missed, cents)],
          say: Math.abs(move) < 1e-9 ? 'Yields have not moved, so the price is still $100.' : `Yields go ${move > 0 ? 'up' : 'down'}, so the price goes ${move > 0 ? 'down' : 'up'}. The real price is ${ps(m.missed)} higher than the quick sum says.`,
        };
      },
      goal: {
        text: 'Find a move where the quick sum is wrong by more than $1.',
        done: ({ move }) => Math.abs(moveOf(bond(LEFT), BEFORE, move).missed) > 1,
        hint: 'It is off by cents at one point. Go further, in either direction.',
        after: 'It takes a move of two points. For half a point or one point the quick sum is close enough to say out loud. When it is off, the real price is the higher one, both ways. People on a bond desk call that convexity.',
      },
    }),
    ask((rng) => {
      const duration = rng.step(3, 9, 1), size = rng.pick([0.0025, 0.005, 0.015]), up = rng.chance(0.6), amount = rng.pick([200, 400, 800]), sign = up ? -1 : 1, change = sign * duration * size;
      const word = size === 0.0025 ? 'a quarter of a point' : size === 0.005 ? 'half a point' : 'one and a half points';
      return {
        kind: 'number', seconds: 60,
        prompt: `A fund owns ${$(amount)} of bonds with a duration of ${duration}. Yields ${up ? 'rise' : 'fall'} by ${word}. About what does that do to the fund? Put a minus sign in front of a loss.`,
        fields: [
          field('change', 'Change in price', change, 'pct', { decimals: 2, traps: [trap(-change, 'Right size, wrong way. Price and yield go in opposite directions.'), trap(sign * duration * 0.01, 'That is for a full point. Multiply by the change you were given.')] }),
          field('dollars', `Change on ${$(amount)}`, change * amount, 'usdm', { traps: [trap(-change * amount, 'Right size, wrong way. Price and yield go in opposite directions.'), trap(sign * duration * 0.01 * amount, 'That is for a full point.')] }),
        ],
        hints: ['Duration times the change in yield. The price goes the other way.'],
        solution: solution(`${up ? 'It loses' : 'It gains'} about ${pct(Math.abs(change), 2)}, or ${$(Math.abs(change * amount))}.`, [
          step(`Yields ${up ? 'rise' : 'fall'}, so the price ${up ? 'falls' : 'rises'}. Multiply the duration by the change.`, `${duration} * ${pct(size, 2)} = ${pct(Math.abs(change), 2)}`),
          step('Take that part of what the fund owns.', `${$(amount)} * ${pct(Math.abs(change), 2)} = ${$(Math.abs(change * amount))}`),
        ]),
      };
    }),
    ask((rng) => {
      const duration = rng.pick([4, 5, 6, 8]);
      return {
        kind: 'recall', talk: 35, seconds: 75,
        prompt: `Say it out loud. “Interest rates go up by half a point. You own a bond with a duration of ${duration}. What happens to it, and why?”`,
        points: [
          { id: 'way', must: true, text: 'The price goes down.' },
          { id: 'why', must: true, text: 'The reason: its payments are fixed and new bonds pay more, so a buyer wants it cheaper.' },
          { id: 'size', must: true, text: `The size: about ${pct(duration * 0.005)}, which is ${duration} times half a point.` },
          { id: 'long', text: 'Bonds that run longer fall further.' },
        ],
        solution: solution(`It falls by about ${pct(duration * 0.005)}. The payments on my bond are fixed, and new bonds now pay more, so nobody gives me the old price for mine. It has to get cheaper until a buyer earns as much as on a new one. Duration tells me how much: ${duration}% for a full point, so ${pct(duration * 0.005)} for half of one. A longer bond would fall further.`, [step('Say which way first, then why, then how much.')]),
        follow: [
          { ask: 'What if you hold it to the end?', answer: 'I get every payment and the full $100, if the borrower can pay. I still earn less than somebody who buys today, so I have lost the same amount, spread over the years.' },
          { ask: 'And if you were sure that rates would fall?', answer: 'I would want long bonds with low coupons, because their prices rise the most. If I am wrong, they also fall the most.' },
          { ask: 'A company’s bond yields 7% and a government bond of the same length 5%. What is the extra 2% for?', answer: 'That is the [[credit spread]]. Part of it covers what lenders expect to lose. If 2% of companies like this one default in a year, and lenders lose half of their money when it happens, that is 1% a year. The other 1% pays for taking the risk, and for owning something that is harder to sell.' },
        ],
      };
    }),
    keep('When yields go up, the price of a bond goes down, because its payments are fixed and new bonds pay more. Duration times the change in yield says by about how many percent.'),
  ],
};
