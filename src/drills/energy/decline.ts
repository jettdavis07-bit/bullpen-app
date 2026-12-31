/** How wells fade and what that costs: a new well year by year, standing still, whether to trust a type curve, whether to drill a well and which ones first, young wells against old ones, a first year in round numbers, and the day a well stops paying. */
import { cumulative, curveFrom, economicLimit, rateAt, timeToRate } from '~/finance/energy/decline';
import { capitalEfficiency, standStill } from '~/finance/energy/metrics';
import { presentValue } from '~/finance/tvm';
import { drill, fact, facts, many, pct, plain, roundTo, solution, step, sum, trap, type Drill } from '~/drills/kit';
import { addsUp, ask, blank, cardSteps, daily, DAYS, deal, draw, each, mx, producer, usd, whole, type Card } from './_kit';

const RATE = 0.1;
const lower = (s: string): string => s[0].toLowerCase() + s.slice(1);
const field = (s: string): string => s.split(' in ')[1];
/** "$20,000" */
const cash = (x: number): string => `${x < 0 ? '-' : ''}$${plain(Math.abs(x), 0)}`;

const CURVES: Card[] = [
  ['It leaves out three wells whose pipe got stuck', 'high', 'The next wells will have trouble too. Count every well.'],
  ['It is drawn from the twenty best wells of the past three years', 'high', 'The next well will be an average one, and some will be poor.'],
  ['Its wells are two miles long, and the next ones will be one mile long', 'high', 'A longer well makes more oil. Compare barrels for each 1,000 feet.'],
  ['Its wells stood far apart, and the next ones will stand close together', 'high', 'Wells that stand close share the same oil, so each one makes less.'],
  ['Its wells are all in the best corner of the field, which is full now', 'high', 'The next wells go into rock that is not as good.'],
  ['It stops counting the wells that were shut because they made so little', 'high', 'What is left in the average are the good ones.'],
  ['It has every well that was drilled there in the past three years', 'fair', 'Nobody picked them, so the bad ones are in it too.'],
  ['It lines the wells up by month, so that everybody’s sixth month is averaged together', 'fair', 'Wells start on different dates. That is how you compare them at the same age.'],
  ['It counts barrels for each 1,000 feet of well', 'fair', 'Then long wells and short ones can be compared.'],
  ['Its wells have as much room between them as the next ones will have', 'fair', 'The next wells will share the oil in the same way.'],
  ['It says how many wells stand behind each month of the curve', 'fair', 'The late months often rest on a few old wells, and now you can see that.'],
];

/** A well that loses less and less each year, with whole barrels at the end of each one. */
const shale = (rng: Parameters<typeof producer>[0]) => draw(rng, (r) => { const start = r.step(600, 2000, 100), loses = [r.pick([0.6, 0.65, 0.7, 0.75]), r.pick([0.3, 0.35, 0.4]), r.pick([0.2, 0.25, 0.3])]; let at = start; return { start, loses, makes: loses.map((d) => (at = roundTo(at * (1 - d), 4))) }; }, (v) => v.loses[2] < v.loses[1] && whole(...v.makes));

export const drills: Drill[] = [
  drill('energy.decline/path', 'Down the curve', [1, 2], (rng, level) => {
    const place = field(producer(rng)), v = shale(rng), at = [v.start, ...v.makes], NTH = ['first', 'second', 'third'];
    if (level === 1) return {
      kind: 'grid', prompt: `A new shale well in ${place} starts at ${daily(v.start)}. It loses ${pct(v.loses[0])} of that in its first year. In the second year it loses ${pct(v.loses[1])} of what is left by then, and in the third ${pct(v.loses[2])}. What does it make after each year, and how much of its starting rate is that?`,
      head: ['', 'Barrels a day', 'Of the start'],
      rows: [
        { label: 'Day one', cells: [{ given: v.start, unit: 'int' }, { given: 1, unit: 'pct', decimals: 0 }] },
        ...v.makes.map((x, i) => ({ label: `After ${many(i + 1, 'year')}`, cells: [
          ask(x, 'int', { traps: [trap(at[i] * v.loses[i], 'That is what it loses. How much is left?'), i > 0 && at[i] - v.start * v.loses[i] > 0 && trap(at[i] - v.start * v.loses[i], 'Take the percentage from what was left at the start of that year, and not from day one.')] }),
          ask(x / v.start, 'pct', { decimals: 0, traps: [i > 0 && trap(1 - v.loses[i], 'That is what is left of the year before. Compare with day one.'), trap(1 - x / v.start, 'That is what has gone. How much is left?')] }),
        ] })),
      ],
      hints: ['Each year takes its part from what is left, so go one year at a time.', `After one year ${pct(1 - v.loses[0])} is left, which is ${plain(at[1], 0)} barrels a day. The second year takes ${pct(v.loses[1])} of that.`],
      solution: solution(`${plain(at[1], 0)}, then ${plain(at[2], 0)}, then ${plain(at[3], 0)} barrels a day. After three years ${pct(roundTo(at[3] / v.start, 2))} of the starting rate is left.`, [
        ...v.makes.map((x, i) => step(`The ${NTH[i]} year takes ${pct(v.loses[i])}.`, `${plain(at[i], 0)} * (1 - ${pct(v.loses[i])}) = ${plain(x, 0)}`)), step('Over the rate of day one.', `${plain(at[3], 0)} / ${plain(v.start, 0)} = ${pct(roundTo(at[3] / v.start, 2))}`),
      ], 'A shale well loses most of its starting rate in the first year. After that it keeps falling, by a smaller part each year.', `It starts at ${plain(v.start, 0)} barrels a day and makes ${plain(at[1], 0)} a year later. The cracks from fracking drain fast, and the tight rock around them gives up the rest slowly. So the second year takes ${pct(v.loses[1])} and the third ${pct(v.loses[2])}. That is why a shale company has to keep drilling just to hold its output.`),
      seconds: 90,
    };
    const slow = rng.pick([0.05, 0.06, 0.08, 0.1]), old = [0, 1, 2, 3].map((i) => roundTo(rateAt(curveFrom({ initial: v.start, firstYear: slow, b: 0 }), i), 0)), lost = (xs: number[]): number[] => [0, 1, 2].map((i) => 1 - xs[i + 1] / xs[i]), A = lost(at), B = lost(old);
    const cell = (xs: number[], d: number, i: number) => ask(d, 'pct', { decimals: 0, traps: [i > 0 && trap((xs[i] - xs[i + 1]) / xs[0], 'Measure each year against the rate at the start of that year. You used day one.'), trap(1 - d, 'That is what is left. How much was lost?'), trap(xs[i] / xs[i + 1] - 1, 'Divide by the rate at the start of the year.')] });
    return {
      kind: 'grid', prompt: `Two wells in ${place} both started at ${daily(v.start)}. One is a new shale well. The other stands in an old field, where the rock is looser. This is what they made at the end of each year. What part of its output did each one lose, year by year?`,
      show: [{ type: 'table', head: ['Barrels a day', 'Shale well', 'Old field'], unit: 'int', rows: at.map((x, i) => [i ? `After ${many(i, 'year')}` : 'Day one', x, old[i]]) }],
      head: ['Lost', 'Shale well', 'Old field'], rows: NTH.map((n, i) => ({ label: `In the ${n} year`, cells: [cell(at, A[i], i), cell(old, B[i], i)] })),
      hints: ['Compare the end of each year with its start.', `In its second year the shale well went from ${plain(at[1], 0)} to ${plain(at[2], 0)}.`],
      solution: solution(`The shale well lost ${pct(A[0])}, then ${pct(A[1])}, then ${pct(A[2])}. The old field lost about ${pct(slow)} every year.`, [
        ...NTH.map((n, i) => step(`The shale well in its ${n} year.`, `1 - ${plain(at[i + 1], 0)} / ${plain(at[i], 0)} = ${pct(roundTo(A[i], 2))}`)), step('The old field in its first year. The other two years come out the same.', `1 - ${plain(old[1], 0)} / ${plain(old[0], 0)} = ${pct(roundTo(B[0], 2))}`),
      ], 'In a shale well the decline itself slows down. An old field loses about the same small part every year.', `The shale well lost ${pct(A[0])} of its rate in the first year, ${pct(A[1])} in the second and ${pct(A[2])} in the third. The curve is steep and then flattens. The old field loses about ${pct(slow)} a year, because the oil moves through loose rock more easily. So when somebody tells me a decline rate, I ask how old the wells are.`),
      seconds: 100,
    };
  }),

  drill('energy.decline/still', 'What it takes to stand still', [1, 2, 3], (rng, level) => {
    const who = producer(rng), money = (v: { made: number; fall: number; per: number; x: number }): boolean => { const margin = (v.x * 1e6) / (v.made * DAYS), s = standStill({ production: v.made, decline: v.fall, perFlowing: v.per, ebitdax: v.x }); return margin >= 20 && margin <= 42 && whole(s.capital / 5) && s.part! >= 0.3 && s.part! <= 0.75; };
    if (level === 1) {
      const v = draw(rng, (r) => ({ made: 10_000 * r.int(2, 20), fall: r.pick([0.25, 0.3, 0.35, 0.4]), per: 2000 * r.int(7, 14), x: r.step(200, 2400, 50) }), money), s = standStill({ production: v.made, decline: v.fall, perFlowing: v.per, ebitdax: v.x });
      return {
        kind: 'number', prompt: `${who} makes ${daily(v.made, 'boe')}, and in a year its wells lose ${pct(v.fall)} of that. New wells cost it ${cash(v.per)} for each boe a day that they add. It earns ${usd(v.x)} of EBITDAX. What does it take to make as much a year from now? And how much of the EBITDAX is left after that?`,
        fields: [
          blank('lost', 'To replace, boe a day', s.lost, 'int', { traps: [trap(v.made * (1 - v.fall), 'That is what it still makes after a year. How much is missing?')] }),
          blank('capital', 'Drilling to stand still', s.capital, 'usdm', { traps: [trap((v.made * v.per) / 1e6, 'That would replace all of its production. It only has to replace what fades.'), trap((s.lost * v.per * DAYS) / 1e6, 'The cost is for one boe a day, once. Do not multiply by the days.')] }),
          blank('left', 'EBITDAX left after that', s.left!, 'usdm', { traps: [trap(v.x, 'Take off the drilling.'), trap(v.x * (1 - v.fall), `The ${pct(v.fall)} is about barrels. Take off what the drilling costs.`)] }),
        ],
        hints: ['How many barrels a day are gone after a year if nobody drills?', `${plain(s.lost, 0)} boe a day have to be replaced, at ${cash(v.per)} each.`],
        solution: solution(`${plain(s.lost, 0)} new boe a day, for ${usd(s.capital)}. That leaves ${usd(s.left!)}.`, [step('What fades in a year.', `${pct(v.fall)} * ${plain(v.made, 0)} = ${plain(s.lost, 0)}`), step('What it costs to replace it.', `${plain(s.lost, 0)} * ${cash(v.per)} = ${usd(s.capital)}`), step('Take that off EBITDAX.', `${usd(v.x)} - ${usd(s.capital)} = ${usd(s.left!)}`)],
          'The drilling that keeps production flat is called maintenance capital. Take it off EBITDAX before you call anything free.', `It loses ${plain(s.lost, 0)} boe a day in a year, and at ${cash(v.per)} each that is ${usd(s.capital)} of drilling just to end where it began. That is its maintenance capital. So of ${usd(v.x)} of EBITDAX only ${usd(s.left!)} is there for interest, tax, dividends or growth.`),
        seconds: 60,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const fast = r.pick([0.3, 0.35, 0.4]); return { made: 10_000 * r.int(4, 20), fast, slow: r.pick([0.1, 0.12, 0.15, 0.2]), per: 2000 * r.int(7, 13), x: r.step(400, 2400, 50) }; }, (v) => money({ made: v.made, fall: v.fast, per: v.per, x: v.x }) && whole((v.made * v.slow * v.per) / 5e6) && v.fast - v.slow >= 0.15), run = [v.fast, v.slow].map((d) => standStill({ production: v.made, decline: d, perFlowing: v.per, ebitdax: v.x })), [A, B] = run, D = [v.fast, v.slow];
      return {
        kind: 'grid', prompt: `Two producers in ${field(who)} make the same and earn the same. The first drilled most of its wells in the past two years. The second owns old wells. For both of them, new wells cost ${cash(v.per)} for each boe a day that they add. How much of its EBITDAX does each one keep if it only wants to stay the same size?`,
        head: ['', 'Young wells', 'Old wells'],
        rows: [
          { label: 'Makes in a day, boe', cells: D.map(() => ({ given: v.made, unit: 'int' as const })) }, { label: 'Loses in a year', cells: D.map((d) => ({ given: d, unit: 'pct' as const, decimals: 0 })) }, { label: 'EBITDAX, $ in millions', cells: D.map(() => ({ given: v.x, unit: 'usdm' as const })) },
          { label: 'To replace, boe a day', cells: run.map((s, i) => ask(s.lost, 'int', { traps: [trap(v.made * (1 - D[i]), 'That is what it still makes after a year. How much is missing?')] })) },
          { label: 'Drilling, $ in millions', cells: run.map((s) => ask(s.capital, 'usdm', { traps: [trap((v.made * v.per) / 1e6, 'That would replace all of its production.')] })) }, { label: 'Kept, $ in millions', cells: run.map((s) => ask(s.left!, 'usdm', { traps: [trap(v.x, 'Take off the drilling.')] })) },
        ],
        hints: ['Work out what fades in a year for each of them.', `The first has to replace ${plain(A.lost, 0)} boe a day, and the second ${plain(B.lost, 0)}.`],
        solution: solution(`The one with young wells keeps ${usd(A.left!)}, and the one with old wells ${usd(B.left!)}.`, [
          step('Young wells: what fades, times what it costs to replace.', `${pct(v.fast)} * ${plain(v.made, 0)} * ${cash(v.per)} = ${usd(A.capital)}`), step('What it keeps.', `${usd(v.x)} - ${usd(A.capital)} = ${usd(A.left!)}`), step('Old wells, the same way.', `${pct(v.slow)} * ${plain(v.made, 0)} * ${cash(v.per)} = ${usd(B.capital)}`), step('What it keeps.', `${usd(v.x)} - ${usd(B.capital)} = ${usd(B.left!)}`),
        ], 'Two producers with the same EBITDAX can have very different free cash. Ask for the decline rate.', `On EBITDAX they look the same. But young wells fade ${pct(v.fast)} a year and old ones ${pct(v.slow)}, so the first has to drill for ${usd(A.capital)} a year just to stand still, and the second for ${usd(B.capital)}. That leaves ${usd(A.left!)} against ${usd(B.left!)}. Nothing in EBITDAX tells you that, so I ask for the decline rate.`),
        seconds: 100,
      };
    }
    const v = draw(rng, (r) => ({ start: 10_000 * r.int(4, 20), more: 1000 * r.int(2, 20), fall: r.pick([0.25, 0.3, 0.35, 0.4]), per: 1000 * r.int(14, 28) }), (v) => v.more >= 0.04 * v.start && v.more <= 0.15 * v.start && whole(((v.more + v.start * v.fall) * v.per) / 5e6, ((v.start + v.more) * v.fall * v.per) / 1e5)), end = v.start + v.more, spent = roundTo(((v.more + v.start * v.fall) * v.per) / 1e6, 4), c = capitalEfficiency({ spent, start: v.start, end, decline: v.fall }), flat = standStill({ production: end, decline: v.fall, perFlowing: c.perFlowing });
    return {
      kind: 'number', prompt: `Last year ${lower(who)} spent ${usd(spent)} on new wells. It began the year at ${daily(v.start, 'boe')} and ended it at ${plain(end, 0)}. The wells it had at the start lost ${pct(v.fall)} of their output on the way. How much did the new wells add, and what did each new boe a day cost? If its wells fade ${pct(v.fall)} again this year and costs stay the same, what does it have to spend to stay at ${plain(end, 0)}? You may need a calculator.`,
      fields: [
        blank('added', 'Added by new wells, boe a day', c.added, 'int', { traps: [trap(v.more, 'That is only the growth. The new wells also made up for what the old ones lost.'), trap(c.replaced, 'That is only what the old wells lost. It grew as well.')] }),
        blank('per', 'Cost of each new boe a day', c.perFlowing, 'usd', { decimals: 0, traps: [trap((spent * 1e6) / v.more, 'Divide by everything the new wells added, and not only by the growth.'), trap((spent * 1e6) / end, 'Divide by what the new wells added, not by all of its production.')] }),
        blank('flat', 'To stay flat this year', flat.capital, 'usdm', { decimals: 0, traps: [trap(spent, 'Last year’s money paid for growth as well.'), trap((v.start * v.fall * c.perFlowing) / 1e6, `It is larger now. ${pct(v.fall)} of ${plain(end, 0)} fades this year.`)] }),
      ],
      hints: ['The new wells did two things: they made up for what faded, and they made the company grow.', `${plain(c.replaced, 0)} boe a day faded, and it still ended ${plain(v.more, 0)} higher.`],
      solution: solution(`The new wells added ${plain(c.added, 0)} boe a day, at ${cash(c.perFlowing)} each. Staying flat takes ${usd(flat.capital)} this year.`, [
        step('What the old wells lost, and the growth on top.', `${pct(v.fall)} * ${plain(v.start, 0)} + ${plain(v.more, 0)} = ${plain(c.added, 0)}`), step('What each of them cost.', `${usd(spent)} / ${plain(c.added, 0)} = ${cash(c.perFlowing)}`), step('What fades this year.', `${pct(v.fall)} * ${plain(end, 0)} = ${plain(flat.lost, 0)}`), step('At the same cost.', `${plain(flat.lost, 0)} * ${cash(c.perFlowing)} = ${usd(flat.capital)}`),
      ], 'Take last year’s spending on wells and divide it by all the production that new wells added, including what only replaced the decline.', `Production grew by ${plain(v.more, 0)} boe a day, but the old wells lost ${plain(c.replaced, 0)}, so the new ones added ${plain(c.added, 0)}. For ${usd(spent)} that is ${cash(c.perFlowing)} each. This year ${pct(v.fall)} of ${plain(end, 0)} fades, so it takes about ${usd(flat.capital)} just to stay flat. Anything it spends above that is for growth.`),
      seconds: 140,
    };
  }),

  drill('energy.decline/curve', 'Would you trust this curve?', [1, 2, 3], (rng, level) => {
    const who = producer(rng);
    if (level === 1) {
      const next = rng.step(80, 400, 20), cards = deal(rng, CURVES, { high: 3, fair: 3 });
      return {
        kind: 'sort', prompt: `${who} shows you a type curve, which is the path it expects of its next ${next} wells. You ask how the curve was made. Which of these make it look better than the next wells will be?`,
        bins: [{ id: 'high', label: 'Makes it look too good' }, { id: 'fair', label: 'A fair way to do it' }], cards,
        hints: ['Ask whether the wells in the curve are like the wells that come next.', 'Three things flatter a curve: picked wells, longer wells, and wells that had more room.'],
        solution: solution('Picked wells, longer wells, better rock and more room make a curve look too good.', cardSteps(cards), 'A type curve should be the average of every well like the ones that come next: the same length, the same rock, the same room.', 'I would not take it as it is. I want every well drilled there in the past few years, lined up by month, in barrels for each 1,000 feet. Then I look at whether the average sits on the curve. The usual problems are wells that were left out, long wells next to short ones, and old wells that had more room around them.'),
        seconds: 50,
      };
    }
    const v = draw(rng, (r) => ({ says: r.step(120, 300, 10), miss: r.pick([0.1, 0.125, 0.15, 0.2]), wells: r.int(18, 45), worth: r.step(8, 18, 1), cost: r.step(6, 12, 0.5) }), (v) => { const real = v.worth * (1 - v.miss); return whole(v.says * (1 - v.miss), real * 10) && real - v.cost >= 0.4 && v.worth - v.cost >= 2 && v.worth <= 1.6 * v.cost && v.cost >= 0.035 * v.says; }), real = roundTo(v.says * (1 - v.miss), 4), worth = roundTo(v.worth * (1 - v.miss), 4), a = v.worth - v.cost, b = roundTo(worth - v.cost, 4), fall = 1 - b / a, K = (x: number): string => `${plain(x, 0)},000`;
    const steps = [
      step('How far the real wells fall short.', `1 - ${K(real)} / ${K(v.says)} = ${pct(v.miss)}`), step('The cash falls with the barrels.', `${usd(v.worth)} * (1 - ${pct(v.miss)}) = ${usd(worth)}`), step('On the curve, a well adds what is left after its cost.', `${usd(v.worth)} - ${usd(v.cost)} = ${usd(a)}`), step('With the real wells. The cost stays the same.', `${usd(worth)} - ${usd(v.cost)} = ${usd(b)}`), step('What the miss takes away.', `1 - ${usd(b)} / ${usd(a)} = ${pct(roundTo(fall, 2))}`),
    ], rule = 'A well costs the same however much oil comes up. So a small miss on the barrels takes away a large part of the value.';
    if (level === 2) return {
      kind: 'grid', prompt: `${who} says that a new well makes ${K(v.says)} barrels in its first year. You look up its last ${v.wells} wells, and they made ${K(real)} on average. On the company’s curve, the cash from one well is worth ${usd(v.worth)} today, before the cost of drilling it. A well costs ${usd(v.cost)} to drill either way. Say that the cash moves with the barrels. What does a well add?`,
      head: ['', 'The curve', 'Real wells'],
      rows: [
        { label: 'First year, barrels', cells: [{ given: v.says * 1000, unit: 'int' }, { given: real * 1000, unit: 'int' }] }, { label: 'Below the curve', cells: ['', ask(v.miss, 'pct', { decimals: 1, traps: [trap(roundTo(v.says / real - 1, 3), 'Measure it against the curve.')] })] },
        { label: 'Cash, worth today, $ in millions', cells: [{ given: v.worth, unit: 'usdm' }, ask(worth, 'usdm', { decimals: 1, traps: [trap(v.worth, 'Fewer barrels bring in less cash.')] })] },
        { label: 'A well adds, $ in millions', cells: [ask(a, 'usdm', { decimals: 1, traps: [trap(v.worth, 'Take off what the well costs.')] }), ask(b, 'usdm', { decimals: 1, traps: [trap(a * (1 - v.miss), 'The cost of the well does not shrink with the barrels.'), trap(worth, 'Take off what the well costs.')] })] },
        { label: 'Less value than on the curve', cells: ['', ask(fall, 'pct', { decimals: 0, traps: [trap(v.miss, 'That is the miss on barrels. The cost stays, so the value falls by more.'), trap(b / a, 'That is how much is left.')] })] },
      ],
      hints: ['The cash shrinks with the barrels. The cost of the well does not.', `The real wells fall ${pct(v.miss)} short. Take that off the ${usd(v.worth)}, and then take off the ${usd(v.cost)}.`],
      solution: solution(`${usd(a)} on the curve and ${usd(b)} with the real wells. A miss of ${pct(v.miss)} takes away ${pct(roundTo(fall, 2))} of the value.`, steps, rule, `The curve says ${K(v.says)} barrels, and the last ${v.wells} wells made ${K(real)}, so they fall ${pct(v.miss)} short. The cash from a well is worth ${usd(worth)} and not ${usd(v.worth)}, and the well still costs ${usd(v.cost)}. So it adds ${usd(b)} where the company says ${usd(a)}. All of the land is valued on that curve, so I would check it first.`),
      seconds: 100,
    };
    return {
      kind: 'recall', prompt: `The CFO of ${lower(who)} shows you a type curve with ${K(v.says)} barrels in a well’s first year. On that curve, the cash from a well is worth ${usd(v.worth)} today, and a well costs ${usd(v.cost)}. You have looked up the last ${v.wells} wells: ${K(real)} barrels on average. In the taxi your VP asks: “Would you take their word for it?” Answer out loud, in under a minute.`,
      points: [
        { id: 'what', text: 'Say what a type curve is: the average path a company expects of its new wells in one area.', must: true }, { id: 'real', text: `Hold it against the real wells, lined up by month: ${K(real)} against ${K(v.says)} barrels, so ${pct(v.miss)} short.`, must: true },
        { id: 'money', text: `Turn that into money: a well adds about ${usd(b)}, where the company says ${usd(a)}.`, must: true }, { id: 'cost', text: `Say why it hurts so much: the well costs ${usd(v.cost)} either way.` }, { id: 'why', text: 'Give a reason why a curve can be too high: picked wells, longer wells, better rock, or more room between them.', must: true },
      ],
      talk: 45,
      follow: [
        { ask: 'How do you compare wells of different lengths?', answer: 'For each 1,000 feet of the sideways part. A two-mile well should make close to twice what a one-mile well does, so more oil from a longer well does not mean better rock.' },
        { ask: 'Why not go by the first month?', answer: 'Because a big start says little about the total. Some wells start strong and fade fast. I would compare the barrels after 12 or 24 months.' },
      ],
      hints: ['What it is, what the real wells did, what that is in dollars, and why the two differ.', `The wells fall ${pct(v.miss)} short, so the cash is worth ${usd(worth)}. The cost stays at ${usd(v.cost)}.`],
      solution: solution(`No. The real wells fall ${pct(v.miss)} short, and that takes away ${pct(roundTo(fall, 2))} of what a well adds.`, steps, rule, `No, I would check it. A type curve is the average path they expect of new wells, and all of their undrilled land is valued on it. They show ${K(v.says)} barrels in the first year. Their last ${v.wells} wells made ${K(real)}, so ${pct(v.miss)} less. That sounds small, but the well costs ${usd(v.cost)} either way, so it adds ${usd(b)} and not ${usd(a)}. I would ask whether they left out bad wells, or mixed in longer ones, or ones with more room around them.`),
      seconds: 100,
    };
  }),

  drill('energy.decline/well', 'Drill it?', [1, 2, 3], (rng, level) => {
    const place = field(producer(rng));
    if (level === 1) {
      const v = draw(rng, (r) => { const cost = r.step(6, 12, 0.5), first = r.step(2.5, 7, 0.5), second = r.step(1.5, 4, 0.5); return { cost, in: [first, second, r.step(1, 3, 0.5), r.step(0.5, 2, 0.5), r.step(0.5, 1.5, 0.5)] }; }, (v) => { const [a, b, c, d, e] = v.in, two = a + b, back = two >= v.cost ? 1 + (v.cost - a) / b : 2 + (v.cost - two) / c, all = sum(v.in); return a < v.cost && b <= 0.6 * a && b > c && c >= d && d >= e && [c / b, d / c, e / d].every((x) => x >= b / a - 1e-9) && two + c >= v.cost && whole(back * 4, (all / v.cost) * 100) && all >= 1.2 * v.cost && all <= 1.8 * v.cost; });
      const far = v.in.map((_, i) => sum(v.in.slice(0, i + 1))), full = far.findIndex((x) => x >= v.cost), before = full ? far[full - 1] : 0, back = full + (v.cost - before) / v.in[full], all = far[4], part = (v.cost - before) / v.in[full];
      return {
        kind: 'grid', unit: 'usdm', prompt: `A well in ${place} costs ${usd(v.cost)} to drill. This is the cash it brings in after royalty, taxes and running costs. The cash comes in evenly over each year, and you count only these five years. When is the money back? And how many times does the well return its cost?`,
        head: ['$ in millions', 'In the year', 'So far'],
        rows: [
          ...v.in.map((x, i) => ({ label: `Year ${i + 1}`, cells: [{ given: x }, ask(far[i], 'usdm', { traps: [trap(far[i] - v.cost, 'Leave the cost out here. Only add up what came in.')] })] })),
          { label: 'Money is back after, in years', cells: ['', ask(back, 'num', { decimals: 2, within: { abs: 0.06 }, traps: [part < 0.999 && trap(full + 1, 'It comes in evenly, so the money is back before that year is over.'), trap(full, `After ${many(full, 'year')} it has brought in ${usd(before)}. A little is still missing.`)] })] },
          { label: 'All of the cash / the cost', cells: ['', ask(all / v.cost, 'x', { decimals: 2, traps: [trap((all - v.cost) / v.cost, 'That is the gain over the cost. The money itself comes back first.')] })] },
        ],
        hints: [`Add up the years until you reach ${usd(v.cost)}.`, part < 0.999 ? `After ${many(full, 'year')} it is ${usd(before)}. The next year brings ${usd(v.in[full])}, and ${usd(v.cost - before)} is missing.` : `After ${many(full + 1, 'year')} it is exactly ${usd(v.cost)}.`],
        solution: solution(`After ${plain(back, 2, true)} years. In all it returns ${mx(all / v.cost)} its cost.`, [
          ...(part < 0.999 ? [step(`After ${many(full, 'year')} it has brought in ${usd(before)}, so this much is missing.`, `${usd(v.cost)} - ${usd(before)} = ${usd(v.cost - before)}`), step(`Year ${full + 1} brings that in after a part of the year.`, `${full} + ${usd(v.cost - before)} / ${usd(v.in[full])} = ${plain(back, 2, true)}`)] : [step(`After ${many(full + 1, 'year')} it has brought in exactly what it cost.`, `${v.in.slice(0, full + 1).map(usd).join(' + ')} = ${usd(v.cost)}`)]),
          step('Everything it brings in, over what it cost.', `${usd(all)} / ${usd(v.cost)} = ${mx(all / v.cost)}`),
        ], 'Payback says how soon the money is back. It says nothing about what comes after that, so never use it alone.', `The money is back after ${plain(back, 2, true)} years. A shale well makes most of its oil early, so most of the money comes back early, too. Over five years it returns ${mx(all / v.cost)} its cost. But neither number counts what waiting costs. So next I would discount the cash at 10% and look at what is left after the ${usd(v.cost)}.`),
        seconds: 80,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const a = r.step(3.5, 8, 0.5), b = r.step(2, 4.5, 0.5), c = r.step(1, 3, 0.5), d = r.step(0.5, 2, 0.5); return { cost: r.step(6, 12, 0.5), in: [a, b, c, d] }; }, (v) => { const [a, b, c, d] = v.in, now = sum(v.in.map((x, i) => presentValue(x, RATE, i + 1))) - v.cost; return b <= 0.6 * a && b > c && c > d && [c / b, d / c].every((x) => x >= b / a - 1e-9) && Math.abs(now) >= 0.5 && now <= 0.35 * v.cost && now >= -0.15 * v.cost && sum(v.in) > v.cost + 0.4 && addsUp(2, now + v.cost, ...v.in.map((x, i) => presentValue(x, RATE, i + 1))) && addsUp(2, now, now + v.cost, -v.cost); }), pv = v.in.map((x, i) => presentValue(x, RATE, i + 1)), worth = sum(pv), adds = worth - v.cost, all = sum(v.in), good = adds > 0, CENTS = [91, 83, 75, 68], near = { abs: 0.06 };
      return {
        kind: 'grid', prompt: `A well in ${place} costs ${usd(v.cost)} to drill. This is the cash it brings in after royalty, taxes and running costs. To keep it short, say that nothing comes in after the fourth year. You want 10% a year, and each year’s cash comes at its end. What does the well add, after its cost? Use two decimals, and write a loss as a negative number.`,
        head: ['$ in millions', 'Cash', 'Worth today'],
        rows: [
          ...v.in.map((x, i) => ({ label: `Year ${i + 1}`, cells: [{ given: x, unit: 'usdm' as const }, ask(pv[i], 'usdm', { decimals: 2, within: { abs: 0.04 }, traps: [i > 0 && trap(x / 1.1, 'That brings it back one year only.'), trap(x, 'It comes later, so it is worth less today.')] })] })),
          { label: 'Together', cells: [ask(all, 'usdm', { decimals: 1 }), ask(worth, 'usdm', { decimals: 2, within: near, traps: [trap(all, 'Add what each year is worth today.')] })] },
          { label: 'After the cost of the well', cells: ['', ask(adds, 'usdm', { decimals: 2, within: near, traps: [trap(all - v.cost, 'That treats cash in year four like cash today.'), trap(-adds, good ? 'It is worth more than it costs, so this is a gain.' : 'It costs more than it is worth, so this is a loss.')] })] },
        ],
        hints: ['Bring each year back to today first. Then take off the cost.', 'At 10%, a dollar is worth 91 cents after one year, 83 after two, 75 after three and 68 after four.'],
        solution: solution(good ? `Its cash is worth ${usd(roundTo(worth, 2))} today, so it adds ${usd(roundTo(adds, 2))}. Drill it.` : `Its cash is worth ${usd(roundTo(worth, 2))} today, which is ${usd(roundTo(-adds, 2))} less than the well costs. Do not drill it.`, [
          ...v.in.map((x, i) => step(`Year ${i + 1}, at ${CENTS[i]} cents on the dollar.`, `${usd(x)} / 1.1^${i + 1} = ${usd(roundTo(pv[i], 2))}`)), step('Add them up.', `${pv.map((x) => usd(roundTo(x, 2))).join(' + ')} = ${usd(roundTo(worth, 2))}`), step('Take off the cost.', `${usd(roundTo(worth, 2))} - ${usd(v.cost)} = ${good ? '' : '-'}${usd(roundTo(Math.abs(adds), 2))}`),
        ], 'Drill a well if its future cash, discounted, is worth more than it costs.', `The cash adds up to ${usd(all)} against a cost of ${usd(v.cost)}, but some of it is years away. At 10% it is worth ${usd(roundTo(worth, 1))} today. ${good ? `So the well adds about ${usd(roundTo(adds, 1))}, and I would drill it if I have no better one.` : `So the well loses about ${usd(roundTo(-adds, 1))}, although it brings back more dollars than it costs.`} All of it rests on the type curve, the oil price and the cost, so those are the three things I would check.`),
        seconds: 130,
      };
    }
    const v = draw(rng, (r) => ({ at: r.step(60, 84, 2), keep: r.pick([0.7, 0.75, 0.8]), run: r.step(8, 16, 0.5), cost: r.step(6, 12, 0.5), part: r.pick([0.7, 0.75, 0.8, 0.85, 0.9]) }), (v) => { const left = v.at * v.keep - v.run, need = left * v.part; return whole(left * 2, need * 4, (v.cost / v.part) * 10, ((need + v.run) / v.keep) * 2); }), left = v.at * v.keep - v.run, worth = roundTo(v.cost / v.part, 4), need = left * v.part, even = (need + v.run) / v.keep;
    return {
      kind: 'number', prompt: `With oil at ${each(v.at)}, the cash from a well in ${place} is worth ${usd(worth)} today at 10%. Drilling the well costs ${usd(v.cost)}. The company keeps ${pct(v.keep)} of the oil price after royalty and production tax, and pays ${each(v.run)} a barrel to run the well. Say that the value of the cash moves with what a barrel leaves. How low can oil go before the well only just earns its 10%?`,
      fields: [
        blank('left', `A barrel leaves, at ${each(v.at)}`, left, 'ps', { traps: [trap(v.at - v.run, `The company keeps only ${pct(v.keep)} of the price.`), trap(v.at * v.keep, 'Take off the cost of running the well.')] }),
        blank('part', 'Of that it needs, in percent', v.part, 'pct', { decimals: 0, traps: [trap(1 - v.part, 'That is how much it can lose.'), trap(roundTo(worth / v.cost, 3), 'Put the cost of the well on top.')] }),
        blank('need', 'A barrel has to leave at least', need, 'ps'),
        blank('even', 'Oil price at which it breaks even', even, 'ps', { traps: [trap(roundTo(v.at * v.part, 2), 'The cost of running the well does not fall with the price. So the price cannot fall as far as the value can.'), trap(need + v.run, `The company keeps only ${pct(v.keep)} of the price, so divide by that.`), trap(roundTo(need / v.keep, 2), 'Add the cost of running the well before you divide.')] }),
      ],
      hints: ['How much of its value can the well lose before the gain is gone?', `The well needs ${usd(v.cost)} of the ${usd(worth)}, so ${pct(v.part)} of what a barrel leaves now. Then work back to the oil price.`],
      solution: solution(`At ${each(even)} the well earns 10% and nothing more.`, [
        step('What a barrel leaves today.', `${each(v.at)} * ${pct(v.keep)} - ${each(v.run)} = ${each(left)}`), step('How much of its value the well needs.', `${usd(v.cost)} / ${usd(worth)} = ${pct(v.part)}`), step('So a barrel has to leave this much.', `${each(left)} * ${pct(v.part)} = ${each(need)}`), step('Back to a price: add the running cost, and divide by the part that the company keeps.', `(${each(need)} + ${each(v.run)}) / ${pct(v.keep)} = ${each(even)}`),
      ], 'The breakeven price is the oil price at which the well earns the return you want and nothing more.', `At ${each(v.at)} a barrel leaves ${each(left)}. The well costs ${usd(v.cost)}, and its cash is worth ${usd(worth)}, so it can lose ${pct(1 - v.part)} of its value. Then a barrel leaves ${each(need)}, and that is an oil price of ${each(even)}. So there is ${each(v.at - even)} of room. I would say what the ${each(even)} covers, because most companies leave out land and head office.`),
      seconds: 130,
    };
  }),

  drill('energy.decline/rank', 'Money for only some of them', [2], (rng) => {
    const COSTS = [5, 6, 7, 8, 9, 10, 11, 12], count = 5;
    const v = draw(rng, (r) => { const parts = r.some([0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.6], count), costs = r.some(COSTS, count); return parts.map((part, i) => ({ part, cost: costs[i], worth: roundTo(costs[i] * (1 + part), 4) })).sort((a, b) => b.part - a.part); }, (v) => { const adds = v.map((w) => roundTo(w.worth - w.cost, 4)); return v.every((w) => whole(w.worth * 10)) && new Set(adds).size === count && Math.max(...adds) !== adds[0] && v[0].part - v[count - 1].part >= 0.25 && v.every((w, i) => i === 0 || v[i - 1].part - w.part >= 0.0499); });
    const text = (w: { cost: number; worth: number }): string => `Costs ${usd(w.cost)}, and its cash is worth ${usd(w.worth)} today`, most = v.reduce((a, b) => (b.worth - b.cost > a.worth - a.cost ? b : a)), gain = (w: { cost: number; worth: number }): number => roundTo(w.worth - w.cost, 4);
    return {
      kind: 'order', prompt: `${producer(rng)} has many places for each of these five kinds of well, and not enough money for all of them this year. The cash of each well has been discounted at 10%. In which order should it drill them?`,
      first: 'Drill first', last: 'Drill last', items: v.map(text),
      hints: ['Money is what is short. What does each kind add for every dollar it takes?', `Take off the cost, and divide by the cost. The one that costs ${usd(v[0].cost)} adds ${usd(gain(v[0]))}.`],
      solution: solution(`By what each one adds for a dollar: ${v.map((w) => pct(w.part)).join(', ')}.`, v.map((w) => step(`**The ${usd(w.cost)} well** adds ${usd(gain(w))}.`, `${usd(gain(w))} / ${usd(w.cost)} = ${pct(w.part)}`)),
        'When money is short, rank wells by what they add for each dollar, and not by what they add in all.', `I take what each well adds after its cost and divide it by the cost. The best one adds ${Math.round(v[0].part * 100)} cents for each dollar. The ${usd(most.cost)} well adds the most in all, ${usd(gain(most))}, but only ${Math.round(most.part * 100)} cents on the dollar, so it comes later. I would move up a well whose lease runs out if we wait.`),
      seconds: 100,
    };
  }),

  drill('energy.decline/ages', 'Young wells and old wells', [1, 2, 3], (rng, level) => {
    const who = producer(rng), AGE = ['Under a year old', 'One to three years', 'Older than that'];
    if (level === 1) {
      const v = draw(rng, (r) => ({ made: [5000 * r.int(1, 8), 5000 * r.int(1, 8), 5000 * r.int(1, 8)], falls: [r.pick([0.55, 0.6, 0.65]), r.pick([0.25, 0.3, 0.35]), r.pick([0.08, 0.1, 0.12, 0.15])] }), (v) => { const all = sum(v.made), lost = sum(v.made.map((m, i) => m * v.falls[i])); return whole((lost / all) * 100) && lost / all >= 0.22 && lost / all <= 0.42 && Math.abs(lost / all - sum(v.falls) / 3) >= 0.02; }), all = sum(v.made), lost = v.made.map((m, i) => roundTo(m * v.falls[i], 4)), gone = sum(lost), rate = gone / all;
      return {
        kind: 'grid', prompt: `${who} makes ${daily(all, 'boe')} from wells of very different ages. In the next year each group fades at its own pace. How much does each group lose, and how fast does the company as a whole fade if it drills nothing?`,
        head: ['', 'Makes now, boe a day', 'Loses in a year'],
        rows: [
          ...v.made.map((m, i) => ({ label: `${AGE[i]}, fades ${pct(v.falls[i])}`, cells: [{ given: m, unit: 'int' as const }, ask(lost[i], 'int', { traps: [trap(m - lost[i], 'That is what is left. How much does it lose?')] })] })),
          { label: 'All wells', cells: [{ given: all, unit: 'int' }, ask(gone, 'int')], total: true }, { label: 'The company fades by', cells: ['', ask(rate, 'pct', { decimals: 0, traps: [trap(sum(v.falls) / 3, 'The groups are not the same size. Add up the barrels, and divide by all of them.')] })] },
        ],
        hints: ['Work out the barrels that each group loses, and add them up.', `Together the wells lose ${plain(gone, 0)} of ${plain(all, 0)} boe a day.`],
        solution: solution(`It loses ${plain(gone, 0)} boe a day, which is ${pct(rate)}.`, [...v.made.map((m, i) => step(`${AGE[i]}.`, `${plain(m, 0)} * ${pct(v.falls[i])} = ${plain(lost[i], 0)}`)), step('All of them, over what the company makes.', `(${lost.map((x) => plain(x, 0)).join(' + ')}) / ${plain(all, 0)} = ${pct(rate)}`)],
          'A company’s decline rate depends on how old its wells are. The more it drilled lately, the faster it fades.', `Its young wells lose ${pct(v.falls[0])} in a year and the old ones only ${pct(v.falls[2])}. Weighed by what each group makes, the company fades ${pct(rate)} a year. The wells under a year old make ${pct(roundTo(v.made[0] / all, 2))} of its barrels and ${pct(roundTo(lost[0] / gone, 2))} of what it loses. So a company that has just grown fast has a steep decline ahead of it.`),
        seconds: 80,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ made: 10_000 * r.int(3, 12), fall: r.pick([0.3, 0.35, 0.4]), buys: 10_000 * r.int(1, 8), slow: r.pick([0.08, 0.1, 0.12]), per: 2000 * r.int(7, 13) }), (v) => { const all = v.made + v.buys, lost = v.made * v.fall + v.buys * v.slow; return v.buys >= 0.3 * v.made && v.buys <= v.made && whole((lost / all) * 100, (v.made * v.fall * v.per) / 1e6, (lost * v.per) / 1e6); }), all = v.made + v.buys, lost = v.made * v.fall + v.buys * v.slow, A = standStill({ production: v.made, decline: v.fall, perFlowing: v.per }), B = { lost, rate: lost / all, capital: (lost * v.per) / 1e6 };
      return {
        kind: 'grid', prompt: `${who} makes ${daily(v.made, 'boe')}, and its wells fade ${pct(v.fall)} a year. It buys an old field that makes ${plain(v.buys, 0)} and fades ${pct(v.slow)} a year. New wells cost it ${cash(v.per)} for each boe a day that they add. What does the purchase do to its decline, and to what it has to drill just to stand still?`,
        head: ['', 'Before', 'After'],
        rows: [
          { label: 'Makes in a day, boe', cells: [{ given: v.made, unit: 'int' }, ask(all, 'int')] }, { label: 'Loses in a year, boe a day', cells: [ask(A.lost, 'int', { traps: [trap(v.made * (1 - v.fall), 'That is what is left.')] }), ask(lost, 'int', { traps: [trap(all * v.fall, `The wells it bought fade only ${pct(v.slow)}.`), trap(all * (v.fall + v.slow), 'Work out the two fields one at a time.')] })] },
          { label: 'Fades by', cells: [{ given: v.fall, unit: 'pct', decimals: 0 }, ask(B.rate, 'pct', { decimals: 0, traps: [trap((v.fall + v.slow) / 2, 'The two are not the same size. Divide the barrels that fade by all of them.')] })] },
          { label: 'To stand still, $ in millions', cells: [ask(A.capital, 'usdm'), ask(B.capital, 'usdm', { traps: [trap((all * v.fall * v.per) / 1e6, `The wells it bought fade only ${pct(v.slow)}.`)] })] },
        ],
        hints: ['Work out what each of the two fields loses in a year.', `Its own wells lose ${plain(A.lost, 0)} boe a day, and the ones it buys ${plain(v.buys * v.slow, 0)}.`],
        solution: solution(`The decline goes from ${pct(v.fall)} to ${pct(B.rate)}. Standing still takes ${usd(B.capital)} in place of ${usd(A.capital)}, for ${pct(roundTo(v.buys / v.made, 2))} more production.`, [
          step('What its own wells lose, and what that costs to replace.', `${pct(v.fall)} * ${plain(v.made, 0)} * ${cash(v.per)} = ${usd(A.capital)}`), step('With the wells it buys, this much fades in a year.', `${plain(A.lost, 0)} + ${pct(v.slow)} * ${plain(v.buys, 0)} = ${plain(lost, 0)}`), step('Over everything it makes now.', `${plain(lost, 0)} / ${plain(all, 0)} = ${pct(B.rate)}`), step('What that costs to replace.', `${plain(lost, 0)} * ${cash(v.per)} = ${usd(B.capital)}`),
        ], 'A company can lower its decline in two ways: drill less, or buy older wells.', `Its production goes up ${pct(roundTo(v.buys / v.made, 2))}, and the bill for standing still only ${pct(roundTo(B.capital / A.capital - 1, 2))}. That is because the old wells fade ${pct(v.slow)} a year and its own ${pct(v.fall)}. The blend is ${pct(B.rate)}. Buyers pay for that, so I would still ask what the field cost, and what it costs to run, because old wells are often dearer to run.`),
        seconds: 110,
      };
    }
    const v = draw(rng, (r) => ({ made: [10_000 * r.int(1, 6), 10_000 * r.int(1, 6), 10_000 * r.int(1, 6)], falls: [r.pick([0.6, 0.65, 0.7]), r.pick([0.3, 0.35, 0.4]), r.pick([0.1, 0.15])] }), (v) => { const all = sum(v.made), one = v.made.map((m, i) => m * (1 - v.falls[i])), lost = 1 - sum(one) / all; return lost >= 0.33 && lost <= 0.42 && v.made[0] >= 0.35 * all; });
    const one = v.made.map((m, i) => roundTo(m * (1 - v.falls[i]), 4)), next = [v.falls[1], v.falls[2], v.falls[2]], two = one.map((m, i) => roundTo(m * (1 - next[i]), 4)), all = [v.made, one, two].map(sum), lost = [1 - all[1] / all[0], 1 - all[2] / all[1]], NAMES = ['Drilled this year', 'Drilled the year before', 'Older than that'];
    return {
      kind: 'grid', prompt: `Oil crashes, and ${lower(who)} stops drilling from one day to the next. A well there loses ${pct(v.falls[0])} in its first year, ${pct(v.falls[1])} in its second, and ${pct(v.falls[2])} in every year after that. This is what its wells make today, by age. Count the wells drilled this year as brand new, and the ones drilled the year before as one year old. What does it make after one year and after two, and how much does it lose in each? You may need a calculator.`,
      show: [facts(NAMES.map((n, i) => fact(`${n}, boe a day`, v.made[i], 'int')))],
      head: ['Boe a day', 'After 1 year', 'After 2 years'],
      rows: [
        ...NAMES.map((n, i) => ({ label: n, cells: [ask(one[i], 'int', { traps: [trap(v.made[i] * v.falls[i], 'That is what it loses. How much is left?')] }), ask(two[i], 'int', { traps: [i < 2 && trap(one[i] * (1 - v.falls[i]), 'The wells are a year older now, so they fade more slowly.'), trap(one[i] * next[i], 'That is what it loses. How much is left?')] })] })),
        { label: 'All wells', cells: [ask(all[1], 'int'), ask(all[2], 'int')], total: true },
        { label: 'Lost in that year', cells: [ask(lost[0], 'pct', { decimals: 0, traps: [trap(1 - lost[0], 'That is what is left.')] }), ask(lost[1], 'pct', { decimals: 0, within: { abs: 0.006 }, traps: [trap(1 - all[2] / all[0], 'That is over both years. Compare with the end of the first year.'), trap(1 - lost[1], 'That is what is left.')] })] },
      ],
      hints: ['Every group gets a year older. The wells of this year lose the most now, and less next year.', `After one year the newest wells make ${plain(one[0], 0)}. In their second year they lose ${pct(v.falls[1])} of that.`],
      solution: solution(`${plain(all[1], 0)} boe a day after one year and ${plain(all[2], 0)} after two. It loses ${pct(roundTo(lost[0], 2))} in the first year and ${pct(roundTo(lost[1], 2))} in the second.`, [
        step('The first year: each group at its own pace.', `${v.made.map((m, i) => `${plain(m, 0)} * ${plain(1 - v.falls[i], 2)}`).join(' + ')} = ${plain(all[1], 0)}`), step(`It made ${plain(all[0], 0)} on the day it stopped.`, `1 - ${plain(all[1], 0)} / ${plain(all[0], 0)} = ${pct(roundTo(lost[0], 2))}`), step('The second year: everybody is a year older.', `${one.map((m, i) => `${plain(m, 0)} * ${plain(1 - next[i], 2)}`).join(' + ')} = ${plain(all[2], 0)}`), step('Over what was left after the first year.', `1 - ${plain(all[2], 0)} / ${plain(all[1], 0)} = ${pct(roundTo(lost[1], 2))}`),
      ], 'When drilling stops, output falls fast at first and then more slowly, because the wells that are left are older.', `In the first year it loses ${pct(roundTo(lost[0], 2))}, because so much comes from young wells, and in the second ${pct(roundTo(lost[1], 2))}. The decline rate looks better every year. All that means is that the young wells have faded. After two years it makes ${pct(roundTo(all[2] / all[0], 2))} of what it did. In real life the first month or two look calm, because wells that were nearly finished still come on.`),
      seconds: 190,
    };
  }),

  drill('energy.decline/early', 'The first year, roughly', [2], (rng) => {
    const start = rng.step(600, 1800, 100), falls = rng.pick([0.6, 0.65, 0.7]), at = rng.step(55, 85, 5), c = curveFrom({ initial: start, firstYear: falls, b: 1 }), made = cumulative(c, 1), later = rateAt(c, 1), sold = (made * at) / 1e6, line = (((start + later) / 2) * DAYS * at) / 1e6, mean = made / DAYS;
    return {
      kind: 'estimate', prompt: `A new shale well in ${field(producer(rng))} starts at ${daily(start)}. A year later it makes ${plain(later, 0)}. Oil sells for ${each(at)}. You have no calculator. About how much oil does the well sell in its first year, in dollars, before anybody takes a share?`, label: 'Sold in the first year, in millions of dollars', unit: 'usdm', answer: sold, factor: 1.3,
      hints: ['You need an average rate for the year. Then multiply by 365 days and by the price.', `Halfway between the two rates is ${plain((start + later) / 2, 0)}. A shale well falls fastest at the start, so the real average is lower than that.`],
      solution: solution(`About ${usd(roundTo(sold, 0))}.`, [
        step('Halfway between the first day and the last.', `(${plain(start, 0)} + ${plain(later, 0)}) / 2 = ${plain((start + later) / 2, 0)}`), step(`The well falls fastest at the start, so it spends most of the year below that. A curve through both points comes to about ${plain(roundTo(mean, -1), 0)} a day.`), step('Over a year.', `${plain(roundTo(mean, -1), 0)} * ${DAYS} = ${plain(roundTo(mean, -1) * DAYS, 0)}`), step('At the oil price.', `${plain(roundTo(mean, -1) * DAYS, 0)} * ${each(at)} = ${usd(roundTo((roundTo(mean, -1) * DAYS * at) / 1e6, 1))}`),
      ], 'For a well that fades, take a little less than the middle between the first day and the last.', `It starts at ${plain(start, 0)} and ends the year at ${plain(later, 0)}, so the middle is ${plain((start + later) / 2, 0)}. It falls fastest at the start, so I take about ${plain(roundTo(mean, -1), 0)} a day. Times 365 that is about ${plain(roundTo(made, -4), 0)} barrels, and at ${each(at)} it is about ${usd(roundTo(sold, 0))}. A straight line would give ${usd(roundTo(line, 0))}, which is too much. Royalty, taxes and running costs still come off.`),
      seconds: 80,
    };
  }),

  drill('energy.decline/last', 'The day an old well stops paying', [2, 3], (rng, level) => {
    const place = field(producer(rng));
    if (level === 2) {
      const v = draw(rng, (r) => ({ fixed: 1000 * r.int(6, 24), high: r.step(40, 60, 2), low: r.step(20, 38, 2), made: r.step(200, 900, 10) }), (v) => { const a = v.fixed / v.high, b = v.fixed / v.low; return v.high - v.low >= 12 && whole(a / 5, b / 5) && v.made >= a + 20 && v.made <= b - 20; }), a = economicLimit({ fixed: v.fixed, margin: v.high }).aMonth, b = economicLimit({ fixed: v.fixed, margin: v.low }).aMonth, now = v.made * v.high - v.fixed, then = v.made * v.low - v.fixed;
      return {
        kind: 'number', prompt: `An old well in ${place} costs ${cash(v.fixed)} a month to keep running, however little it makes: power for the pump, somebody to check it, a truck for the water. A barrel leaves ${each(v.high)} after royalty and production tax. The well makes ${v.made} barrels a month and fades a little every month. Then oil falls, and a barrel leaves only ${each(v.low)}. Below how many barrels a month does the well lose money, before and after? And what does it earn in a month now, in dollars? Write a loss as a negative number.`,
        fields: [
          blank('before', 'Loses money below, before the fall, barrels a month', a, 'int', { traps: [trap(b, 'That is after the fall.')] }), blank('after', 'Loses money below, after the fall, barrels a month', b, 'int', { traps: [trap(a, 'That is before the fall.')] }),
          blank('now', 'It earns in a month now, in dollars', then, 'usd', { decimals: 0, traps: [trap(now, 'That is before oil fell.'), trap(-then, 'It costs more than it brings in, so this is a loss.'), trap(v.made * v.low, `Take off the ${cash(v.fixed)} it costs to keep it running.`)] }),
        ],
        hints: ['When do the barrels of a month just pay for the pump?', `Divide ${cash(v.fixed)} by what a barrel leaves.`],
        solution: solution(`Below ${plain(a, 0)} barrels a month before, and below ${plain(b, 0)} after. It makes ${v.made}, so it now loses ${cash(-then)} a month.`, [
          step('Before the fall.', `${cash(v.fixed)} / ${each(v.high)} = ${plain(a, 0)}`), step('After it.', `${cash(v.fixed)} / ${each(v.low)} = ${plain(b, 0)}`), step(`It makes ${v.made} barrels, which used to be enough.`, `${v.made} * ${each(v.low)} - ${cash(v.fixed)} = ${cash(then)}`),
        ], 'A well stops paying when its barrels no longer cover what it costs to keep it running. A lower price brings that day closer.', `It costs ${cash(v.fixed)} a month whatever it makes. When a barrel leaves ${each(v.high)}, the well pays its way down to ${plain(a, 0)} barrels a month. At ${each(v.low)} it needs ${plain(b, 0)}, and it makes ${v.made}, so it loses ${cash(-then)} a month. That is why proved reserves shrink when oil falls: the last years of old wells no longer pay, although the oil is still there.`),
        seconds: 80,
      };
    }
    const v = draw(rng, (r) => ({ fixed: 1000 * r.int(6, 24), high: r.step(40, 60, 2), low: r.step(20, 38, 2), made: r.step(600, 2000, 50), fall: r.pick([0.08, 0.1, 0.12, 0.15]) }), (v) => { const a = v.fixed / v.high, b = v.fixed / v.low, c = curveFrom({ initial: v.made, firstYear: v.fall, b: 0 }); return v.high - v.low >= 10 && whole(a / 10, b / 10) && b <= 0.7 * v.made && timeToRate(c, a)! <= 16 && timeToRate(c, b)! >= 2.5; });
    const c = curveFrom({ initial: v.made, firstYear: v.fall, b: 0 }), lim = [v.high, v.low].map((m) => economicLimit({ fixed: v.fixed, margin: m }).aMonth), T = lim.map((l) => timeToRate(c, l)!);
    return {
      kind: 'number', prompt: `An old well in ${place} makes ${plain(v.made, 0)} barrels a month and loses ${pct(v.fall)} of that every year. It costs ${cash(v.fixed)} a month to keep running, however little it makes. A barrel leaves ${each(v.high)} after royalty and production tax. If oil falls and stays low, a barrel leaves ${each(v.low)}. For how many years does the well pay, with the higher price and with the lower one? You may need a calculator. Within a quarter of a year counts.`,
      fields: [
        blank('a', 'It has to make at least, at the higher price, barrels a month', lim[0], 'int', { traps: [trap(lim[1], 'That is at the lower price.')] }), blank('ta', 'It pays for, at the higher price', T[0], 'years', { within: { abs: 0.25 }, traps: [trap(roundTo((1 - lim[0] / v.made) / v.fall, 2), 'That is as if it lost the same number of barrels every year. Each year takes its part from what is left.')] }),
        blank('b', 'It has to make at least, at the lower price, barrels a month', lim[1], 'int', { traps: [trap(lim[0], 'That is at the higher price.')] }), blank('tb', 'It pays for, at the lower price', T[1], 'years', { within: { abs: 0.25 }, traps: [trap(roundTo((1 - lim[1] / v.made) / v.fall, 2), 'That is as if it lost the same number of barrels every year. Each year takes its part from what is left.')] }),
      ],
      hints: [`Divide ${cash(v.fixed)} by what a barrel leaves, once for each price.`, `Then count the years. ${pct(1 - v.fall)} is left after one, so it is ${plain(v.made, 0)}, then ${plain(v.made * (1 - v.fall), 0)}, then ${plain(v.made * (1 - v.fall) ** 2, 0)}, and so on until you reach ${plain(lim[1], 0)} and ${plain(lim[0], 0)}.`],
      solution: solution(`About ${plain(T[0], 1)} years at the higher price, and ${plain(T[1], 1)} at the lower one.`, [
        step('What it has to make at the higher price.', `${cash(v.fixed)} / ${each(v.high)} = ${plain(lim[0], 0)}`), step(`It is down to that after ${plain(T[0], 1)} years.`, `${plain(v.made, 0)} * ${plain(1 - v.fall, 2)}^${plain(T[0], 1)} = ${plain(v.made * (1 - v.fall) ** roundTo(T[0], 1), 0)}`), step('What it has to make at the lower price.', `${cash(v.fixed)} / ${each(v.low)} = ${plain(lim[1], 0)}`), step(`It is down to that after ${plain(T[1], 1)} years.`, `${plain(v.made, 0)} * ${plain(1 - v.fall, 2)}^${plain(T[1], 1)} = ${plain(v.made * (1 - v.fall) ** roundTo(T[1], 1), 0)}`),
      ], 'A lower price takes the last years off an old well. Those barrels leave the reserves, although the rock has not changed.', `At ${each(v.high)} a barrel the well pays until it is down to ${plain(lim[0], 0)} barrels a month, which takes about ${plain(T[0], 1)} years. At ${each(v.low)} it stops at ${plain(lim[1], 0)}, after about ${plain(T[1], 1)} years. So the lower price takes ${plain(roundTo(T[0], 1) - roundTo(T[1], 1), 1)} years off this well. Add that up over thousands of old wells, and a company’s proved reserves shrink although nobody made a mistake.`),
      seconds: 160,
    };
  }),
];
