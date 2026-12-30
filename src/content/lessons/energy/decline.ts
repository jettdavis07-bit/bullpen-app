/** A shareholder wants all of the EBITDAX. One new well as it runs down, a company that has to replace what its old wells lose, and a decline rate that looks better because nobody drills any more. */
import { many, millions } from '~/core/fmt';
import { afterDrillingStops, cumulative, curveFrom, rateAt } from '~/finance/energy/decline';
import { capitalEfficiency, standStill } from '~/finance/energy/metrics';
import { $, ask, daily, dial, each, field, keep, MADE_UP, n, options, out, pct, play, scene, solution, step, text, trap, until, whole, type Lesson } from './_kit';

/** The average new well. It makes 1,000 barrels on its first day and 350 a day a year later. */
const WELL = curveFrom({ initial: 1000, firstYear: 0.65, b: 1 }), LAST = 7;
const RATES = Array.from({ length: LAST + 1 }, (_, year) => rateAt(WELL, year));
/** The share of its output that a well loses in one year of its life. */
const lost = (year: number): number => (year ? 1 - RATES[year] / RATES[year - 1] : 0);

/** The company: boe a day, EBITDAX in millions, dollars of drilling for each new daily barrel, and what its wells of every age lose in a year. */
const MADE = 100_000, EARNS = 1000, EACH = 20_000, FADES = 0.3, WANTED = 700;
function year(spent: number, fades: number) {
  const { lost: gone } = standStill({ production: MADE, decline: fades, perFlowing: EACH, ebitdax: EARNS }), added = (spent * 1e6) / EACH;
  return { gone, added, next: MADE - gone + added, left: EARNS - spent };
}
const STILL = standStill({ production: MADE, decline: FADES, perFlowing: EACH, ebitdax: EARNS });

/** Fourteen years of drilling at one pace leave wells of every age, which lose 30% together in the first year without new ones. */
const STOP = afterDrillingStops({ curve: WELL, years: 14, watch: 3 }), after = (k: number): string => n(Math.round((MADE * STOP.left[k]) / 1000) * 1000, 0);

export const lesson: Lesson = {
  id: 'energy.decline',
  title: 'It makes $1bn a year. Why can it pay out only $400m?',
  blurb: 'Watch one oil well run down, and find out what it costs a company to stay the same size.',
  minutes: 7,
  steps: [
    text(`A shareholder has written to an oil producer in the Eagle Ford. “You had $1bn of [[EBITDAX]] last year. You spent ${$(STILL.capital)} of it on new wells and paid us ${$(STILL.left!)}. Stop drilling, and pay us the whole $1bn every year.”\n\nThe company makes ${daily(MADE, '[[boe]]')}, and nothing is wrong with its wells. You have to write the answer.\n\n> note: ${MADE_UP}`),
    ask({
      kind: 'choice', seconds: 35,
      prompt: 'What would happen if the company did what the shareholder asks?',
      options: options('The payout would get smaller every year.', 'Every well makes less each year. With no new ones, there is less oil to sell and less to pay out.', [
        ['It could pay $1bn a year for as long as oil holds its price.', 'That would work if a well went on as it started. Each of them makes less every year, whatever the price is.'],
        ['It could pay $1bn a year until the oil runs out, and then nothing.', 'A field does not empty like a gas tank. The flow gets weaker from the first day on.'],
        ['It would have nothing left to pay after a few months.', 'Wells that are flowing keep flowing for years. They only make less and less.'],
      ]),
      solution: solution('The payout would get smaller every year.', [step('The rock is very tight, so oil gets out only through cracks made by pumping in water and sand. What sits next to the cracks comes out first, and the rest follows slowly. How fast a well fades decides how much of the $1bn is really free.')]),
    }),
    play({
      title: 'One new well',
      text: 'This is what the company expects of an average new well from its first day on. A path like this one is called a [[type curve]].',
      dials: [dial('years', 'Years since the first day', 'int', 0, [0, LAST, 1])],
      work: (v) => {
        const years = Math.round(v.years);
        return {
          out: [out('Barrels a day', RATES[years], { unit: 'int', strong: true }), out('Lost in the last year', lost(years), { unit: 'pct', decimals: 0 }), out('Barrels made so far', cumulative(WELL, years), { unit: 'int' })],
          say: years === 0 ? 'The first day. The well makes more than it ever will again.'
            : years === 1 ? `In one year it has lost ${n(RATES[0] - RATES[1], 0)} of its 1,000 barrels a day.`
              : `In year ${years} it lost ${n(RATES[years - 1] - RATES[years], 0)} barrels a day. In the year before that it lost ${n(RATES[years - 2] - RATES[years - 1], 0)}.`,
          chart: { kind: 'bar', title: 'Barrels a day', labels: RATES.map((_, i) => (i ? `${i}` : 'Start')), values: RATES, unit: 'int', highlight: years },
        };
      },
      goal: {
        text: 'Find the first year in which the well loses less than a fifth of what it had.',
        done: ({ years }) => Math.round(years) === RATES.findIndex((_, i) => i > 0 && lost(i) < 0.2),
        hint: 'Watch the share it lost in the last year. A fifth is 20%.',
        after: `That is year five, with ${pct(lost(5), 0)}. In its first year the well lost ${pct(lost(1), 0)}. So young wells make a lot and fade fast, and old wells make little and fade slowly. Of all the oil of its first five years, ${pct(cumulative(WELL, 1) / cumulative(WELL, 5), 0)} came out in the first one.`,
      },
    }),
    scene(
      ['renata', `A new well loses ${pct(lost(1), 0)} in a year. Why does this company lose only ${pct(FADES)}?`],
      ['theo', 'Because it has wells of every age. The old ones fade slowly, and most of its oil comes from wells that are past their first year.'],
      ['dana', `And ${pct(FADES)} is still a lot. Of the ${n(MADE, 0)} boe a day, ${n(STILL.lost, 0)} are gone a year from now. New wells have to bring those back before the company grows by a single barrel.`],
    ),
    play({
      title: 'The shareholder asks for less',
      text: `“Fine,” the shareholder writes. “Then pay us ${$(WANTED)}.” EBITDAX is $1bn, and it costs ${each(EACH)} of drilling to add one barrel a day. Leave out interest and tax.`,
      dials: [dial('spent', 'Spent on new wells', 'usdm', STILL.capital, [0, 1000, 50], 0), dial('fades', 'Old wells lose in a year', 'pct', FADES, [0.1, 0.4, 0.05], 0)],
      work: ({ spent, fades }) => {
        const y = year(spent, fades), change = y.next / MADE - 1, paid = y.left ? `The owners get ${millions(y.left)}` : 'The owners get nothing';
        return {
          out: [out('Lost by old wells', y.gone, { unit: 'int' }), out('Added by new wells', y.added, { unit: 'int' }), out('Boe a day in a year', y.next, { unit: 'int', strong: true }), out('Left for the owners', y.left, { decimals: 0 })],
          say: Math.abs(change) < 1e-9 ? `New wells bring back exactly what the old ones lose. ${paid}, and the company is the same size a year from now.`
            : change < 0 ? `${paid}, and the company is ${pct(-change)} smaller a year from now.` : `The company grows by ${pct(change)}. ${paid}.`,
        };
      },
      goal: {
        text: `Pay the owners at least ${$(WANTED)} without making the company smaller.`,
        done: ({ spent, fades }) => { const y = year(spent, fades); return y.left >= WANTED && y.next >= MADE - 1e-6; },
        hint: 'Spending less is not enough. What else would have to be different about this company?',
        after: `That takes older wells, which lose 15% a year at the most. With wells that lose ${pct(FADES)}, standing still costs ${$(STILL.capital)}, and only ${$(STILL.left!)} is free. This spending is called maintenance capital. EBITDAX is $1bn in both cases, so it cannot tell you which company you are looking at. The [[decline rate]] can.`,
      },
    }),
    ask({
      kind: 'choice', seconds: 40,
      prompt: `The company stopped drilling after all. Three years later it writes: “Our decline rate has fallen from ${pct(STOP.lost[0], 0)} a year to ${pct(STOP.lost[2], 0)}.” Is that good news?`,
      options: options('No. Only old wells are left, and they make half as much oil.', `Of ${n(MADE, 0)} boe a day, about ${after(2)} are left. Old wells fade slowly, so the rate looks better every year.`, [
        ['Yes. The last wells it drilled were better than the ones before.', 'It has drilled none for three years. These are the same wells, only older.'],
        ['Yes. It has learned to take better care of its wells.', 'Good care helps a little. This happens to every company that stops drilling, because its wells get older.'],
        ['No. The rate has only fallen because oil got cheaper.', 'The price decides whether a new well pays. It does not change how fast an old one runs down.'],
      ]),
      solution: solution('No. The rate looks better, and there is half as much oil.', [
        step('Young wells make the most and fade fastest. When no new ones come on, only old wells are left.', undefined, { type: 'table', head: ['', 'Boe a day', 'Lost that year'], rows: [['The day it stops', n(MADE, 0), ''], ...STOP.left.map((_, i) => [`After ${many(i + 1, 'year')}`, after(i), pct(STOP.lost[i], 0)])] }),
        step('Cash looks good at first, because the spending stops before the oil does. A year later there is far less to sell.'),
      ]),
    }),
    ask((rng) => {
      const d = until(rng, (r) => {
        const start = r.step(40_000, 120_000, 10_000), end = start + r.step(2000, 10_000, 1000), fades = r.pick([0.2, 0.25, 0.3, 0.35, 0.4]), cost = r.pick([15_000, 18_000, 20_000, 22_000, 25_000]);
        return { start, end, fades, spent: ((end - start + start * fades) * cost) / 1e6 };
      }, (x) => x.end - x.start < x.start * x.fades && whole(x.spent, (x.end * x.fades) / 100, (x.start * x.fades) / 1000) && whole(standStill({ production: x.end, decline: x.fades, perFlowing: capitalEfficiency({ ...x, decline: x.fades }).perFlowing }).capital));
      const c = capitalEfficiency({ ...d, decline: d.fades }), hold = standStill({ production: d.end, decline: d.fades, perFlowing: c.perFlowing });
      return {
        kind: 'number', seconds: 75,
        prompt: `Another producer made ${daily(d.start, 'boe')} when last year began, and ${n(d.end, 0)} when it ended. On the way its old wells lost ${pct(d.fades)} of the ${n(d.start, 0)}. It spent ${$(d.spent)} on new wells. What did it pay to add one barrel a day? And what does it take to stand still this year, if the wells lose ${pct(d.fades)} again?`,
        fields: [
          field('added', 'Added by new wells, a day', c.added, 'int', { traps: [trap(d.end - d.start, 'That is the growth. New wells also had to make up for what the old ones lost.'), trap(c.replaced, 'That only makes up for what the old wells lost. The company grew as well.')] }),
          field('each', 'Cost of one barrel a day', c.perFlowing, 'usd', { decimals: 0, traps: [trap((d.spent * 1e6) / (d.end - d.start), 'That spreads the money over the growth alone. Most of the new oil went into replacing what the old wells lost.')] }),
          field('hold', 'To stand still this year', hold.capital, 'usdm', { decimals: 0, traps: [trap(d.spent, 'That paid for growth as well.'), trap((c.replaced * c.perFlowing) / 1e6, `The company makes ${n(d.end, 0)} a day now, so there is more to replace.`)] }),
        ],
        hints: [`The old wells lost ${n(c.replaced, 0)} a day, and the company still grew.`, 'Divide what it spent by everything the new wells added. Then ask what the wells will lose this year.'],
        solution: solution(`${each(c.perFlowing)} for each daily barrel, and ${$(hold.capital)} to stand still.`, [
          step('New wells made up for the loss and brought the growth.', `${n(d.end, 0)} - ${n(d.start, 0)} + ${n(c.replaced, 0)} = ${n(c.added, 0)}`),
          step('Spread what it spent over all of that.', `${$(d.spent)} / ${n(c.added, 0)} = ${each(c.perFlowing)}`),
          step(`This year ${pct(d.fades)} of ${n(d.end, 0)} has to be replaced.`, `${n(hold.lost, 0)} * ${each(c.perFlowing)} = ${$(hold.capital)}`),
        ]),
      };
    }),
    ask((rng) => {
      const d = until(rng, (r) => { const made = r.pick([50_000, 60_000, 80_000, 100_000, 120_000, 150_000]), fades = r.pick([0.2, 0.25, 0.3, 0.35, 0.4]), cost = r.pick([20_000, 25_000]), earns = r.step(400, 1600, 100), each = (earns * 1e6) / made / 365; return { made, fades, cost, earns, each, ...standStill({ production: made, decline: fades, perFlowing: cost, ebitdax: earns }) }; }, (x) => x.part! >= 0.4 && x.part! <= 0.7 && x.each >= 18 && x.each <= 38 && whole(x.capital / 10, x.lost / 1000)), left = millions(d.left!), earns = millions(d.earns);
      return {
        kind: 'recall', talk: 40, seconds: 75,
        prompt: `Your turn, out loud. “A producer has ${earns} of EBITDAX. It makes ${daily(d.made, 'boe')}, its wells decline ${pct(d.fades)} a year, and a new daily barrel costs ${each(d.cost)}. How much could it pay out?”`,
        points: [
          { id: 'lost', must: true, text: `It has to bring back ${daily(d.lost, 'boe')} every year, just to stay the same size.` },
          { id: 'cost', must: true, text: `That costs ${millions(d.capital)} a year. It is called maintenance capital.` },
          { id: 'free', must: true, text: `So only ${left} of the ${earns} is really free, before interest and tax.` },
          { id: 'age', text: 'Young wells fade fastest, so the rate depends on how old the wells are.' },
          { id: 'ask', text: 'EBITDAX shows none of this, so ask for the decline rate.' },
        ],
        solution: solution(`At most ${left}, before interest and tax. Its wells lose ${pct(d.fades)} a year, so ${daily(d.lost, 'boe')} have to come from new wells just to stand still. At ${each(d.cost)} each, that is ${millions(d.capital)} of drilling a year, which is called maintenance capital. Take it off the ${earns}, and ${left} is left for lenders, tax and the owners. If it paid out all ${earns} and drilled nothing, it would be ${pct(d.fades)} smaller a year later. EBITDAX shows none of that, so I would ask for the decline rate first.`, [step('What the wells lose, what it costs to bring that back, and what is left.')]),
        follow: [
          { ask: 'What is a type curve, and would you take the company’s word for it?', answer: 'It is the path a company expects its average new well to follow in one area: how fast it starts, how quickly it fades and how much it makes in all. I would line up every well it drilled there in the last few years by month, and see whether their average sits on the curve. A small miss does a lot. Say a well costs $9m and the oil on the curve is worth $12m today. If real wells make a sixth less, that is $10m, and the gain has gone from $3m to $1m.' },
          { ask: 'A well costs $9m. How would you decide whether to drill it?', answer: 'I lay out the cash it brings in. Say $6m in the first year, $3m in the second, $2m in the third and $1m for three more. The $9m is back after two years. At 10% all of it is worth $11.3m today, so the well adds $2.3m. Then I ask how low oil can go before that is gone, and whether another well adds more for each dollar.' },
          { ask: 'How can a company bring its decline rate down?', answer: 'It can grow more slowly, or buy older wells. New wells fall fastest, so with fewer of them the average gets gentler. That is good news only if the company stays the same size while it happens.' },
        ],
      };
    }),
    keep('Wells run down, and young ones run down fastest. Take what it costs to stand still off EBITDAX before you call any of it free.'),
  ],
};
