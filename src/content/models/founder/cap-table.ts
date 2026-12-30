/** Who owns a young company, from the first day to the first big round, and a cap table that somebody got wrong. */
import { say } from '~/core/fmt';
import type { ModelRun, ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { broken, cellIn, firstToShow, lab, reading, type Mistake } from '../kit';
import { build, draw, HOLDERS } from './_table';

const col = (column: string, ...keys: string[]) => keys.map((k) => [k, column] as const);

function guided(rng: Rng): ModelRun {
  const c = draw(rng), w = build(c, 'Pocket Orchard'), { n, $, x } = reading(w), pc = (v: number): string => say(v, 'pct', 1), usd = (v: number): string => `$${v.toFixed(3)}`, before = n('one', 'day_part') + n('two', 'day_part'), pool = n('pool', 'after') - n('pool', 'day_one');
  return lab(w, [
    {
      say: 'Add up the shares of the first day and see who owns what. The pool counts, although nobody holds those shares yet.',
      fill: col('day_part', ...HOLDERS).concat([['everybody', 'day_one'], ['everybody', 'day_part']]),
      hints: ['Each part is the shares of one holder over the shares of everybody. Hold the total still with a $ sign and fill down.'],
      after: `The founders own ${pc(before)} on the first day, and ${pc(n('pool', 'day_part'))} waits for people they still have to hire.`,
    },
    {
      say: 'Now the three numbers that were agreed. What part does the SAFE turn into, what is the company worth after the new money, and what part does the new investor buy?',
      fill: ['safe_part', 'post', 'lead_part'],
      hints: ['The cap counts the SAFE itself, so the part is the money over the cap.', 'After the money the company holds that money too, so add it. The investor owns what they put in over that sum.'],
      after: `${$('raise')} buys ${pc(n('lead_part'))}, because it goes into a company that is then worth ${$('post')}. Dividing by the ${$('pre')} from before the money is a common mistake.`,
    },
    {
      say: 'Turn the SAFE into shares. You know the part it has to own at the end, and the others together own the rest. That tells you how many shares there have to be.',
      fill: ['all_turned', ...col('turned', 'one', 'two', 'pool', 'safe'), ...col('turned_part', ...HOLDERS), ['everybody', 'turned'], ['everybody', 'turned_part']],
      hints: [`The old shares are what is left for everybody else. If the SAFE takes ${pc(n('safe_part'))}, they are ${pc(1 - n('safe_part'))} of the new total.`, 'So divide the old shares by one less the part of the SAFE. The others keep the shares they had.'],
      after: `The company makes ${say(n('safe', 'turned') * 1e6, 'num', 0)} new shares, and nobody gives any away. Yet the founders go from ${pc(before)} to ${pc(n('one', 'turned_part') + n('two', 'turned_part'))}. That is dilution.`,
    },
    {
      say: 'The round works the same way, with two parts that are fixed at once: the new investor’s and the pool’s. Everybody else shares what is left.',
      fill: ['all_after', ...col('after', ...HOLDERS), ...col('after_part', ...HOLDERS), ['everybody', 'after'], ['everybody', 'after_part']],
      hints: ['Founders and SAFE holder keep their shares. Together they are one less the two fixed parts.', 'The new investor and the pool get their part of all the shares there are after the round.'],
      after: `The pool grows by ${say(pool * 1e6, 'num', 0)} shares, and the new investor gives up nothing for it. It comes out of the founders and the SAFE holder. A bigger pool is a lower price with another name.`,
    },
    {
      say: 'Find the price of a share, and what everybody’s shares are worth at it. Then look at how the SAFE holder did for coming early.',
      fill: ['price', ...col('worth', ...HOLDERS, 'everybody'), 'safe_price', 'safe_gain', 'founders'],
      hints: ['The value after the money, over all the shares after the round.', 'The SAFE holder paid the amount of the SAFE for the shares it turned into.'],
      after: `The SAFE holder paid ${usd(n('safe_price'))} a share, and the new investor pays ${usd(n('price'))}. The early money is worth ${x('safe_gain')} what it was. The founders own ${pc(n('founders'))} of something worth ${$('post')}.`,
    },
  ], `The founders end up with ${pc(n('founders'))}, the SAFE holder with ${pc(n('safe', 'after_part'))}, the new investor with ${pc(n('lead', 'after_part'))}, and ${pc(n('pool', 'after_part'))} is set aside. A share costs ${usd(n('price'))}.`);
}

function careless(rng: Rng): ModelRun {
  const c = draw(rng), w = build(c, 'Night Heron Apps'), at = cellIn(w, 'Model'), { n } = reading(w), pc = (v: number): string => say(v, 'pct', 1);
  const parts: Mistake[] = [
    {
      at: ['safe_part'], typed: `=${at('amount')}/(${at('cap')}+${at('amount')})`,
      say: 'The amount was added to the cap. This cap is after the money, so the SAFE is in it already, and the part is simply the amount over the cap.',
      hint: 'Read what the cap says about the money. Does it count the SAFE, or not?',
    },
    {
      at: ['lead_part'], typed: `=${at('raise')}/${at('pre')}`,
      say: 'The new investor’s part was worked out on the value before the money. The investor buys into a company that has the money in the bank, so it is the value after it.',
      hint: 'Work out the new investor’s part yourself from the money and the two values. Which of the two values belongs underneath?',
    },
  ];
  const counts: Mistake[] = [
    {
      at: ['all_after'], typed: `=(${at('one', 'turned')}+${at('two', 'turned')}+${at('pool', 'turned')}+${at('safe', 'turned')})/(1-${at('target')}-${at('lead_part')})`,
      say: 'The old pool was counted among those who keep their shares, and again in the pool the investor asked for. So there were more shares on paper than anybody holds.',
      hint: 'A check at the bottom does not come to zero. Who keeps the shares they had, and who gets a fixed part?',
    },
    {
      at: ['everybody', 'after'], typed: `=SUM(${at('one', 'after')}:${at('safe', 'after')})`,
      say: 'The total stopped one line too early and left out the new investor. Every part was measured against too few shares, and so the parts came to more than 100%.',
      hint: 'Add up the parts after the round. They should come to 100%.',
    },
    {
      at: ['pool', 'after'], typed: `=${at('target')}*${at('everybody', 'turned')}`,
      say: 'The pool was sized on the shares from before the round. The investor asked for a part of the company after it, so the pool came out too small.',
      hint: 'What part of the company is the pool after the round? Compare it with what was agreed.',
    },
  ];
  const rows: Mistake[] = [
    {
      at: ['two', 'after_part'], typed: `=${at('two', 'after')}/${at('everybody', 'turned')}`,
      say: 'The second founder’s shares after the round were divided by the shares from before it. The top and the bottom of a part have to come from the same day.',
      hint: 'Fill the first founder’s formula down and see whether the second one changes.',
    },
    {
      at: ['one', 'worth'], typed: `=${at('one', 'after')}*${at('safe_price')}`,
      say: 'The first founder’s shares were valued at the price the SAFE holder paid. After the round every share is worth the price of the round.',
      hint: 'Divide what each holding is worth by its shares. Everybody should have the same price.',
    },
  ];
  // One mistake that anybody finds by clicking through the page.
  const typed: Mistake = {
    at: ['safe', 'after'], typed: Math.round(n('safe', 'turned') * 1.1 * 1000) / 1000,
    say: 'Somebody typed the SAFE holder’s shares after the round. They keep what they had when the SAFE turned, and a formula would have said so.',
    hint: 'Click through the shares after the round. One of them is a number that somebody typed.',
  };
  function* tries(): Generator<ModelRun> {
    for (let i = 0; i < 12; i++) {
      const run = broken(w, [rng.pick(parts), rng.pick(counts), typed, rng.pick(rows)], ''), bad = reading({ ...w, data: run.start });
      yield { ...run, answer: `With all four put right, the parts add up to 100%, and the founders own ${pc(n('founders'))}. The page you were given said ${pc(bad.n('founders'))}, and its parts came to ${pc(bad.n('everybody', 'after_part'))}.` };
    }
  }
  return firstToShow(tries());
}

export const models: ModelTask[] = [
  {
    id: 'founder.cap-table', kind: 'lab', title: 'Who owns it after the round', blurb: 'Two founders, an option pool, a SAFE and a first big round. Work out who owns what, and what a share costs.',
    skills: ['founder.captable', 'founder.safe'], level: 2, minutes: 15, from: 'theo',
    note: 'Pocket Orchard sells dried fruit to schools. Two founders split the shares on the first day and set some aside for people they would hire. A friend put in money through a SAFE: no shares yet, only a promise of shares when a real round comes. Now an investor wants in, and asks for a bigger option pool on the way.\n\nHere is the trick that makes this easy. Everybody agrees on parts: the SAFE is this much, the investor gets that much. So work out the parts first, and let the number of shares follow. If you start with shares, you go around in circles.',
    make: guided,
    say: 'I work in percentages first. The new investor owns the money raised over the post-money value. A post-money SAFE owns its amount over its cap, before the round dilutes it. The pool is whatever was agreed after the round. The founders and the SAFE holder share the rest, in proportion to the shares they had. From that I get the total number of shares, and the price is the post-money value over that total. The pool increase comes out of the old holders, so it lowers the price they are really getting.',
  },
  {
    id: 'founder.careless', kind: 'fix', title: 'A cap table that does not add up', blurb: 'The parts come to more or less than 100%, and the lawyers want the page today. Find the four wrong cells.',
    skills: ['founder.captable', 'founder.safe', 'desk.format'], level: 2, minutes: 12, from: 'dana',
    note: 'A founder sent this over for Night Heron Apps, and the lawyers need it today. The parts do not come to 100%, so something is wrong. I count four mistakes, each in one cell. The five numbers that were agreed at the top are right, and so are the shares of the first day.\n\nThe SAFE has a cap after the money. The new investor wants a pool that is a part of the company after the round, and the old holders pay for it. Start with the parts, then the number of shares, then the table.',
    make: careless,
    say: 'I check a cap table from the top. Do the parts come from the right values: the round over post-money, the SAFE over its cap? Is the pool a part of the company after the round? Then I look at the total: does it count every holder once, and does each part use the total of its own column? The parts have to come to 100 percent, and the money the investor paid over their shares has to give the price of a share. If those two hold, the rest usually does.',
  },
];
