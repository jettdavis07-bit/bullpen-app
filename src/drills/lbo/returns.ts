/** IRR and the multiple of money: the pairs worth knowing by heart, what waiting costs, money that comes back early, and working backwards from the return a fund wants. */
import { estimateIrr, irrFrom, multipleFrom, returnsOf, RULES } from '~/finance/returns';
import { many } from '~/core/fmt';
import { asked, round, type Maker, type Quick } from '~/drills/math/_kit';
import { companyName, companyNames, drill, fact, facts, options, plain, pct, roundTo, solution, step, trap, type Drill, type Level } from '~/drills/kit';
import { blank, draw, mx, POINT, POINTS, toIrr, usd, whole } from './_kit';

const RULE = 'Over five years: twice your money is about 15% a year, 2.5 times is 20%, three times is 25%, and four times is 32%.';
const FLAT = (years: number): string => `You divided the gain by ${years} years. Each year earns on top of the years before it, so the yearly rate is lower.`;
/** What a multiple is over so many years, with the pairs on either side of it as the way there. */
const known = (m: number, years: number): string => {
  const e = estimateIrr(m, years), rule = RULES.find((x) => x.multiple === m);
  if (e.steps.length > 2) return e.steps.slice(0, -1).map((s) => s.say).join(' ');
  if (m === 4 && years % 2 === 0) return `That is twice the money every ${years / 2} years, so ${pct(irrFrom(2, years / 2), 0)}.`;
  const by = rule ? roundTo(rule.number / years, 1) : 0, low = irrFrom(m, years) * 100 - by > 1;
  return `One to know by heart.${rule ? ` ${rule.number} divided by ${years} is ${by}${low ? ', which is too low at a return this high' : ', so that fits'}.` : ''}`;
};
/** The multiple somebody would say: the nearest half when that is close, and one decimal otherwise. 2.49x is "2.5x", 3.05x is "3x". */
const spoken = (m: number): string => mx(Math.abs(m - Math.round(m * 2) / 2) < 0.06 ? Math.round(m * 2) / 2 : roundTo(m, 1));
const rate = (ask: string, m: number, years: number, trick = known(m, years)): Quick => ({ ask, answer: irrFrom(m, years), unit: 'pct', within: POINT, trick });
const grown = (r: number, years: number): Quick => ({ ask: `${pct(r)} a year for ${years} years, as a multiple`, answer: multipleFrom(r, years), unit: 'x', within: { abs: 0.1 }, trick: `The other way round: ${spoken(multipleFrom(r, years))} in ${years} years is about ${pct(r)}.` });
const ROUNDS: Record<Level, Maker[]> = {
  1: [
    ['money back over five years', (r) => { const m = r.pick([1.5, 2, 2.5, 3, 4]); return rate(`${mx(m)} in 5 years, as an IRR`, m, 5); }],
    ['money back over three years', (r) => { const m = r.pick([1.5, 2, 2.5, 3]); return rate(`${mx(m)} in 3 years, as an IRR`, m, 3); }],
    ['from a yearly rate to a multiple', (r) => grown(r.pick([0.15, 0.2, 0.25]), 5)],
    ['dollars into a multiple', (r) => { const put = r.step(20, 200, 20), m = r.pick([1.5, 2, 2.5, 3, 3.5]); return { ask: `${usd(put)} in, ${usd(put * m)} out, as a multiple`, answer: m, unit: 'x', within: { abs: 0.1 }, trick: `How many times does ${usd(put)} go into ${usd(put * m)}?` }; }],
    ['a multiple into dollars', (r) => { const put = r.step(20, 160, 20), m = r.pick([1.5, 2, 2.5, 3]); return { ask: `${mx(m)} on ${usd(put)}`, answer: put * m, unit: 'usdm', trick: m === 1.5 ? `${usd(put)} and half of it, ${usd(put / 2)}.` : m % 1 ? `Twice is ${usd(put * 2)}, and half of ${usd(put)} is ${usd(put / 2)}.` : `${usd(put)} times ${m}.` }; }],
  ],
  2: [
    ['doubling in other years', (r) => { const n = r.pick([4, 6, 7, 8, 9]); return rate(`2x in ${n} years, as an IRR`, 2, n, `72 divided by ${n} is ${roundTo(72 / n, 1)}.`); }],
    ['tripling in other years', (r) => { const n = r.pick([6, 7, 8, 9]); return { ...rate(`3x in ${n} years, as an IRR`, 3, n, `114 divided by ${n} is ${roundTo(114 / n, 1)}. The exact answer is a little higher.`), within: { abs: 0.0125 } }; }],
    ['dollars into an IRR', (r) => { const put = r.step(40, 240, 20), m = r.pick([2, 2.5, 3, 4]); return rate(`${usd(put)} in, ${usd(put * m)} out after 5 years, as an IRR`, m, 5, `That is ${mx(m)}. ${known(m, 5)}`); }],
    ['from a yearly rate to a multiple', (r) => { const [g, n] = r.pick([[0.2, 3], [0.25, 3], [0.2, 4], [0.15, 4], [0.3, 3], [0.25, 4]] as const); return { ...grown(g, n), trick: `Grow $1 by ${pct(g)}, ${n} times: ${Array.from({ length: n }, (_, i) => roundTo((1 + g) ** (i + 1), 2)).join(', ')}.` }; }],
    ['years to double', (r) => { const g = r.pick([0.1, 0.12, 0.15, 0.18, 0.24]); return { ask: `Years to double at ${pct(g)} a year`, answer: Math.log(2) / Math.log(1 + g), unit: 'years', within: { abs: 0.35 }, trick: `72 divided by ${pct(g).replace('%', '')} is ${roundTo(0.72 / g, 1)}.` }; }],
  ],
  3: [
    ['multiples between the ones you know', (r) => { const m = r.pick([1.8, 2.2, 2.3, 2.7, 2.8, 3.5]); return rate(`${mx(m)} in 5 years, as an IRR`, m, 5); }],
    ['a sale with debt left', (r) => { const put = r.step(100, 300, 50), m = r.pick([2, 2.5, 3]), debt = r.step(100, 300, 50); return rate(`${usd(put)} in. Sold after 5 years for ${usd(put * m + debt)}, with ${usd(debt)} still owed. IRR`, m, 5, `${usd(put * m)} is left after the lenders, which is ${mx(m)}. ${known(m, 5)}`); }],
    ['what has to come back', (r) => { const put = r.step(80, 240, 20), g = r.pick([0.2, 0.25]); return { ask: `You put in ${usd(put)} and want ${pct(g)} a year for 5 years. It has to come back as`, answer: put * multipleFrom(g, 5), unit: 'usdm', within: { rel: 0.025 }, trick: `${pct(g)} for five years is about ${g === 0.2 ? '2.5 times' : 'three times'}, and exactly ${mx(multipleFrom(g, 5))}.` }; }],
    ['what to pay today', (r) => { const back = r.step(200, 600, 50), g = r.pick([0.2, 0.25]); return { ask: `${usd(back)} comes back in 5 years and you want ${pct(g)} a year. The most to put in`, answer: back / multipleFrom(g, 5), unit: 'usdm', within: { rel: 0.025 }, trick: `Divide by ${g === 0.2 ? '2.5' : 'three'}, or exactly by ${roundTo(multipleFrom(g, 5), 2)}.` }; }],
    ['large multiples and long waits', (r) => { const [m, n] = r.pick([[4, 7], [4, 4], [5, 7], [2.5, 7], [2.5, 3], [5, 5]] as const); return rate(`${mx(m)} in ${n} years, as an IRR`, m, n); }],
  ],
};
const shown = (q: Quick): string => (q.unit === 'pct' ? pct(q.answer) : q.unit === 'x' ? mx(q.answer) : q.unit === 'years' ? `${roundTo(q.answer, 1)} years` : usd(roundTo(q.answer, 1)));

/** Both measures at once, for the drills about money that comes back at different times. */
const both = (flows: number[]): { moic: number; irr: number } => { const r = returnsOf(flows); return { moic: r.moic!, irr: r.irr! }; };
/** Money in today, some of it back early, the rest at the end. */
const early = (put: number, dividend: number, at: number, end: number, years = 5): number[] => [-put, ...Array.from({ length: years }, (_, i) => (i + 1 === at ? dividend : 0) + (i + 1 === years ? end : 0))];

export const drills: Drill[] = [
  drill('lbo.returns/in-your-head', 'Quick round: multiples and IRRs', [1, 2, 3], (rng, level) => {
    const r = round(rng, ROUNDS[level], [6, 7, 6][level - 1]);
    return {
      kind: 'rapid', prompt: `In your head. This round: ${r.about}.${level === 1 ? ' An IRR counts within one point, and a multiple within 0.1x.' : ` ${POINTS}${level === 3 ? ' Dollars count within 2%.' : ''}`}`, items: asked(r),
      hints: [level === 2 ? 'To double, divide 72 by the years. To triple in six years or more, divide 114. Over five years, use the pairs: 2.5 times is 20%, three times is 25%, four times is 32%.' : RULE],
      solution: solution('Here is a short way for each one.', r.items.map((q) => step(`**${q.ask}: ${shown(q)}.** ${q.trick}`)), RULE),
      seconds: [60, 75, 90][level - 1],
    };
  }),

  drill('lbo.returns/from-dollars', 'From dollars to a return', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ put: r.step(20, 300, 10), m: r.pick([1.5, 2, 2.5, 3, 4]), years: r.pick([3, 4, 5, 5, 5, 6, 7]) }), (v) => whole(v.put * v.m) && irrFrom(v.m, v.years) < 0.45 && irrFrom(v.m, v.years) > 0.055), back = v.put * v.m, { moic, irr } = both(early(v.put, 0, 1, back, v.years));
      return {
        kind: 'number', prompt: `${rng.pick([`A fund puts ${usd(v.put)} into ${name}. After ${v.years} years it sells and gets ${usd(back)} back.`, `${name} cost a fund ${usd(v.put)} of its own money. It got ${usd(back)} when it sold, ${v.years} years later.`])} What are the multiple of money and the IRR? ${POINTS}`,
        fields: [
          blank('moic', 'Multiple of money', moic, 'x', { traps: [trap(moic - 1, 'That is the gain for each dollar. The multiple counts everything that comes back.'), trap(1 / moic, 'You turned it upside down. What comes back goes on top.')] }),
          blank('irr', 'IRR', irr, 'pct', { within: POINT, traps: [trap((moic - 1) / v.years, FLAT(v.years)), trap(moic - 1, 'That is the gain over all the years. An IRR is for one year.')] }),
        ],
        hints: ['The multiple says how many times the money came back. The IRR says what it earned in each year.', `It is ${mx(moic)}. What yearly rate gets you there in ${v.years} years?`],
        solution: solution(`${mx(moic)} and ${pct(irr)} a year.`, [step('What came back over what went in.', `${usd(back)} / ${usd(v.put)} = ${mx(moic)}`), ...toIrr(moic, v.years)], v.years === 5 ? RULE : 'The multiple says how much. The IRR says how fast.', `I put in ${usd(v.put)} and got back ${usd(back)}, so ${mx(moic)}. Over ${v.years} years that is about ${pct(irr, 0)} a year.`),
        seconds: 40,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ e: r.step(30, 120, 5), m: r.pick([7, 8, 9, 10, 11, 12]), debt: r.step(50, 400, 10), put: r.step(50, 400, 10) }), (v) => { const k = (v.e * v.m - v.debt) / v.put; return whole(k * 10) && k >= 1.5 && k <= 4.5; }), sale = v.e * v.m, back = sale - v.debt, { moic, irr } = both(early(v.put, 0, 1, back));
      return {
        kind: 'number', prompt: `A fund put ${usd(v.put)} into ${name}. Five years later EBITDA is ${usd(v.e)}, and a buyer pays ${mx(v.m)} for the company. The company still owes ${usd(v.debt)}. What did the fund make? ${POINTS}`,
        fields: [
          blank('back', 'What reaches the fund', back, 'usdm', { decimals: 0, traps: [trap(sale, 'Lenders are paid first. Take off what the company still owes.'), trap(sale - v.debt - v.put, 'That is the gain. The question is everything that comes back.')] }),
          blank('moic', 'Multiple of money', moic, 'x', { traps: [trap(sale / v.put, 'You used the sale price. The lenders take their part of it first.'), trap(moic - 1, 'That is the gain for each dollar. The multiple counts everything that comes back.')] }),
          blank('irr', 'IRR', irr, 'pct', { within: POINT, traps: [trap((moic - 1) / 5, FLAT(5)), trap(irrFrom(sale / v.put, 5), 'That is the return on the whole sale price. Lenders are paid out of it first.')] }),
        ],
        hints: ['What does the company sell for, and who is paid first?', `It sells for ${usd(sale)}, and ${usd(back)} is left for the fund.`],
        solution: solution(`${usd(back)}, which is ${mx(moic)} and ${pct(irr)} a year.`, [step('The sale price.', `${v.m} * ${usd(v.e)} = ${usd(sale)}`), step('Lenders are paid first.', `${usd(sale)} - ${usd(v.debt)} = ${usd(back)}`), step('Compare it with what went in.', `${usd(back)} / ${usd(v.put)} = ${mx(moic)}`), ...toIrr(moic, 5)], RULE, `It sells for ${usd(sale)} and owes ${usd(v.debt)}, so I get ${usd(back)}. On ${usd(v.put)} that is ${mx(moic)}, or about ${pct(irr, 0)} a year.`),
        seconds: 60,
      };
    }
    const v = draw(rng, (r) => ({ sale: r.step(300, 1200, 20), debt: r.step(80, 400, 10), cash: r.step(10, 40, 5), cost: r.step(5, 25, 5), share: r.pick([0.05, 0.1, 0.15, 0.2]), put: r.step(60, 400, 10) }), (v) => { const k = ((v.sale - v.debt + v.cash - v.cost) * (1 - v.share)) / v.put; return v.cash !== v.cost && whole((v.sale - v.debt + v.cash - v.cost) * v.share, k * 20) && k >= 1.5 && k <= 4; });
    const equity = v.sale - v.debt + v.cash - v.cost, theirs = equity * v.share, back = equity - theirs, { moic, irr } = both(early(v.put, 0, 1, back));
    return {
      kind: 'number', prompt: `A fund put ${usd(v.put)} into ${name} and sells it after five years for ${usd(v.sale)}. The managers own ${pct(v.share)} of the equity. What reaches the fund, and what did it make? ${POINTS}`,
      show: [facts([fact('Debt at the sale', v.debt, 'usdm', 0), fact('Cash in the company', v.cash, 'usdm', 0), fact('Bankers and lawyers for the sale', v.cost, 'usdm', 0)])],
      fields: [
        blank('back', 'What reaches the fund', back, 'usdm', { traps: [trap(equity, 'That is all of the equity. The managers own a part of it.'), trap(equity - v.share * v.sale, `You took the managers’ ${pct(v.share)} off the sale price. They own part of the equity, so they get their part of what is left after the lenders.`), trap((v.sale - v.debt - v.cost) * (1 - v.share), 'You left out the cash. It belongs to the owners.'), trap((v.sale - v.debt + v.cash) * (1 - v.share), 'You left out what it costs to sell.'), trap((v.sale - v.debt - v.cash - v.cost) * (1 - v.share), 'The cash belongs to the owners, so add it.')] }),
        blank('moic', 'Multiple of money', moic, 'x', { decimals: 2, within: { abs: 0.05 }, traps: [trap(equity / v.put, 'That gives the fund the managers’ part too.'), trap(v.sale / v.put, 'You used the sale price. Lenders, costs and managers come first.')] }),
        blank('irr', 'IRR', irr, 'pct', { within: POINT, traps: [trap((moic - 1) / 5, FLAT(5)), trap(irrFrom(equity / v.put, 5), 'That gives the fund the managers’ part too.')] }),
      ],
      hints: ['Start with the price. Take off everyone who is paid before the owners, and add what belongs to the owners.', `The equity is ${usd(equity)}. The managers get ${pct(v.share)} of that.`],
      solution: solution(`${usd(back)}, which is ${mx(moic)} and ${pct(irr)} a year.`, [step('The debt and the costs of the sale come off. The cash belongs to the owners, so it is added.', `${usd(v.sale)} - ${usd(v.debt)} + ${usd(v.cash)} - ${usd(v.cost)} = ${usd(equity)}`), step('The managers own part of the equity.', `${pct(v.share)} * ${usd(equity)} = ${usd(theirs)}`), step('The rest is the fund’s.', `${usd(equity)} - ${usd(theirs)} = ${usd(back)}`), step('Compare it with what went in.', `${usd(back)} / ${usd(v.put)} = ${mx(moic)}`), ...toIrr(moic, 5)], 'Price, less debt, plus cash, less costs. Only then do the owners divide it.', `From ${usd(v.sale)} I take off ${usd(v.debt)} of debt and ${usd(v.cost)} of costs, and add ${usd(v.cash)} of cash. That is ${usd(equity)}. The managers get ${pct(v.share)}, so ${usd(back)} is ours. On ${usd(v.put)} that is ${mx(moic)}, about ${pct(irr, 0)} a year.`),
      seconds: 110,
    };
  }),

  drill('lbo.returns/late', 'When the sale comes later', [1, 2], (rng, level) => {
    const name = companyName(rng), v = draw(rng, (r) => ({ put: r.step(80, 300, 20), m: r.pick([2, 2.5, 3]), plan: r.pick([3, 4, 5, 5]), wait: r.pick([1, 2, 2, 3]) }), (v) => whole(v.put * v.m) && irrFrom(v.m, v.plan) < 0.36), back = v.put * v.m, late = v.plan + v.wait, plan = both(early(v.put, 0, 1, back, v.plan)), then = both(early(v.put, 0, 1, back, late)), need = back * multipleFrom(plan.irr, v.wait);
    const story = `A fund put ${usd(v.put)} into ${name} and expected ${usd(back)} back in year ${v.plan}. The sale slips to year ${late}`, more = many(v.wait, 'more year');
    const planned = blank('plan', 'IRR in the plan', plan.irr, 'pct', { within: POINT, traps: [trap((v.m - 1) / v.plan, FLAT(v.plan))] });
    if (level === 1) return {
      kind: 'number', prompt: `${story}, at the same price. What happens to the IRR? ${POINTS}`,
      fields: [planned, blank('late', `IRR in year ${late}`, then.irr, 'pct', { within: POINT, traps: [trap(plan.irr, 'The multiple is the same, but the money took longer to come back. The IRR falls.'), trap((v.m - 1) / late, FLAT(late)), trap((plan.irr * v.plan) / late, 'You shared the old IRR out over more years. Start again from the multiple and the new number of years.')] })],
      hints: ['The multiple does not change. Only the years do.', `It is ${mx(v.m)} either way. What is that over ${v.plan} years, and over ${late}?`],
      solution: solution(`It falls from ${pct(plan.irr)} to ${pct(then.irr)}.`, [step('The multiple is the same in both cases.', `${usd(back)} / ${usd(v.put)} = ${mx(v.m)}`), step(`Over ${v.plan} years.`, `${plain(v.m, 2, true)}^(1//${v.plan}) - 1 = ${pct(plan.irr)}`), step(`Over ${late} years.`, `${plain(v.m, 2, true)}^(1//${late}) - 1 = ${pct(then.irr)}`)], 'Waiting for the same money lowers the IRR and leaves the multiple alone.', `It is still ${mx(v.m)}, but over ${late} years instead of ${v.plan}. That takes the IRR from about ${pct(plan.irr, 0)} to about ${pct(then.irr, 0)}.`),
      seconds: 50,
    };
    return {
      kind: 'number', prompt: `${story}. How much would it have to get back then to make the same IRR as in the plan? And how much more is that than planned? ${POINTS} Dollars count within 2%.`,
      fields: [
        planned,
        blank('need', `Money back in year ${late}`, need, 'usdm', { decimals: 0, within: { rel: 0.025 }, traps: [trap(back, `At that price the IRR falls to ${pct(then.irr)}. Money that waits has to grow.`), trap(back * (1 + plan.irr * v.wait), 'You added the yearly rate up. The second year earns on the first one too.'), trap((back * late) / v.plan, 'You scaled it by the years. It has to grow by the IRR in every extra year.')] }),
        blank('more', 'More than planned', need - back, 'usdm', { decimals: 0, within: { rel: 0.08 }, traps: [trap(need - v.put, 'That is the whole gain. Compare with the plan.')] }),
      ],
      hints: [`The plan makes ${mx(v.m)} in ${v.plan} years.`, `Grow the ${usd(back)} by that rate for ${more}.`],
      solution: solution(`About ${usd(roundTo(need))}, which is ${usd(roundTo(need) - back)} more.`, [step(`The plan: ${mx(v.m)} in ${v.plan} years.`, `${plain(v.m, 2, true)}^(1//${v.plan}) - 1 = ${pct(plan.irr)}`), step(`The money has to keep earning that for ${more}.`, `${usd(back)} * (1 + ${pct(plan.irr)})^${v.wait} = ${usd(roundTo(need))}`), step('Less what the plan had.', `${usd(roundTo(need))} - ${usd(back)} = ${usd(roundTo(need) - back)}`)], 'To keep the same IRR, the money you wait for has to grow by the IRR in every extra year.', `The plan makes about ${pct(plan.irr, 0)} a year. To hold that for ${more}, ${usd(back)} has to become about ${usd(roundTo(need))}. If I do not think it will grow that fast, I would rather sell in year ${v.plan}.`),
      seconds: 80,
    };
  }),

  drill('lbo.returns/dividend', 'Some of the money comes early', [2, 3], (rng, level) => {
    const name = companyName(rng);
    const story = level === 2 ? rng.weighted(['cash', 'loan', 'division'] as const, (x) => ({ cash: 3, loan: 4, division: 3 })[x]) : rng.pick(['cash', 'loan'] as const);
    const v = draw(rng, (r) => {
      const put = r.step(100, 300, 20), total = put * r.pick([2, 2.5, 3]), dividend = r.step(0.3, 0.7, 0.1) * put, at = r.pick([1, 2, 3]);
      // A loan for the dividend at 10% costs 7.5% a year after tax, until the sale
      return { put, total, dividend, at, cut: story === 'cash' ? 0 : story === 'loan' ? Math.round((dividend * (multipleFrom(0.075, 5 - at) - 1)) / 5) * 5 : r.step(0.15, 0.3, 0.05) * total };
    }, (v) => { const gap = returnsOf(early(v.put, v.dividend, v.at, v.total - v.cut - v.dividend)).irr! - irrFrom((v.total - (level === 2 ? 0 : v.cut)) / v.put, 5); return whole(v.total / 10, v.cut, v.dividend / 5) && (story === 'division' ? gap < -0.012 : gap > 0.012); });
    const end = v.total - v.cut - v.dividend, plain_ = both(early(v.put, 0, 1, v.total)), with_ = both(early(v.put, v.dividend, v.at, end));
    const show = [{ type: 'table' as const, title: 'What the fund puts in and gets', head: ['$ in millions', ...(level === 2 ? ['All at the end', 'Some of it early'] : [name])], rows: early(v.put, v.dividend, v.at, end).map((x, y) => [y ? `Year ${y}` : 'Today', ...(level === 2 ? [early(v.put, 0, 1, v.total)[y]] : []), x]), decimals: 0 }];
    if (level === 2) {
      type Way = 'same' | 'lower' | 'higher';
      const truth: [Way, Way] = [v.cut ? 'lower' : 'same', with_.irr > plain_.irr ? 'higher' : 'lower'], says = ([m, i]: [Way, Way]) => `The multiple is ${m === 'same' ? 'the same' : m}, and the IRR is ${i === 'same' ? 'the same' : i}`;
      const onM = v.cut ? `Only ${usd(v.total - v.cut)} comes back in all, against ${usd(v.total)}. That takes the multiple from ${mx(plain_.moic)} to ${mx(with_.moic)}.` : `${usd(v.total)} comes back either way, so the multiple is ${mx(plain_.moic)} both times.`;
      const onI = truth[1] === 'higher' ? `The ${usd(v.dividend)} comes ${many(5 - v.at, 'year')} sooner, and early money counts for more. The IRR goes from ${pct(plain_.irr)} to ${pct(with_.irr)}.` : `The early money helps, but it does not make up for what is lost at the sale. The IRR goes from ${pct(plain_.irr)} to ${pct(with_.irr)}.`;
      const wrong: [Way, Way][] = ([['same', 'higher'], ['lower', 'higher'], ['higher', 'higher'], v.cut ? ['lower', 'lower'] : ['same', 'same']] as [Way, Way][]).filter((p) => says(p) !== says(truth));
      return {
        kind: 'choice',
        prompt: `${story === 'cash' ? `${name} has cash it does not need. It can pay the fund a dividend of ${usd(v.dividend)} in year ${v.at}, or hold on to the money until the sale.` : story === 'loan' ? `${name} can borrow in year ${v.at} to pay the fund a dividend of ${usd(v.dividend)}. The loan and its interest then come out of the sale.` : `${name} can sell a division in year ${v.at} and pay the fund a dividend of ${usd(v.dividend)}. What is left of the company then brings in much less at the sale.`} What does the dividend do to the fund’s multiple and to its IRR?`, show,
        options: options(says(truth), `${onM} ${onI}`, wrong.map((p): [string, string] => [says(p), [p[0] !== truth[0] && onM, p[1] !== truth[1] && onI].filter(Boolean).join(' ')])),
        hints: ['Take one measure at a time. The multiple only counts dollars. The IRR also counts when they come.', `Add up what comes back in each column. Then look at the ${usd(v.dividend)} in year ${v.at}.`],
        solution: solution(`${says(truth)}.`, [step('The multiple counts dollars and does not look at the date.', `(${usd(v.dividend)} + ${usd(end)}) / ${usd(v.put)} = ${mx(with_.moic)}`), step('Without the dividend.', `${usd(v.total)} / ${usd(v.put)} = ${mx(plain_.moic)}`), step(onI)], 'The multiple counts dollars. The IRR counts dollars and the time they took.', `${onM} ${onI}`),
        seconds: 45,
      };
    }
    return {
      kind: 'number', prompt: `A fund got a dividend from ${name} in year ${v.at}, and the rest when it sold in year five. What are the multiple of money and the IRR? You may use a calculator or a spreadsheet. ${POINTS}`, show,
      fields: [
        blank('moic', 'Multiple of money', with_.moic, 'x', { decimals: 2, within: { abs: 0.05 }, traps: [trap(end / v.put, 'You left out the dividend. It is money back too.'), trap(with_.moic - 1, 'That is the gain for each dollar. The multiple counts everything that comes back.')] }),
        blank('irr', 'IRR', with_.irr, 'pct', { within: POINT, traps: [trap(irrFrom(with_.moic, 5), `You treated all of it as if it came in year five. ${usd(v.dividend)} came ${many(5 - v.at, 'year')} sooner, so the IRR is higher.`), trap(irrFrom(end / v.put, 5), 'You left out the dividend. It is money back too.'), trap((with_.moic - 1) / 5, FLAT(5))] }),
      ],
      hints: ['The multiple is everything that came back over what went in.', `As if it all came in year five, the IRR would be ${pct(irrFrom(with_.moic, 5))}. It has to be higher than that. Try a rate, discount both payments with it, and see if you get ${usd(v.put)}.`],
      solution: solution(`${mx(with_.moic)} and ${pct(with_.irr)} a year.`, [step('Everything that came back, over what went in.', `(${usd(v.dividend)} + ${usd(end)}) / ${usd(v.put)} = ${mx(with_.moic)}`), step('The IRR is the rate at which both payments together are worth what the fund put in. A spreadsheet finds it with =IRR().', `${usd(v.dividend)} / (1 + ${pct(with_.irr, 2)})^${v.at} + ${usd(end)} / (1 + ${pct(with_.irr, 2)})^5 = ${usd(v.put)}`), step(`If all of it had come in year five, ${mx(with_.moic)} would be ${pct(irrFrom(with_.moic, 5))} a year. The early ${usd(v.dividend)} adds the rest.`)], 'Money that comes back early lifts the IRR and does nothing for the multiple.', `We put in ${usd(v.put)} and got ${usd(v.dividend + end)} in all, so ${mx(with_.moic)}. Part of it came in year ${v.at}, so the IRR is ${pct(with_.irr)}, above the ${pct(irrFrom(with_.moic, 5))} it would be if we had waited for all of it.`),
      seconds: 120,
    };
  }, ['lbo.exit']),

  drill('lbo.returns/need', 'What a target return takes', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = { put: rng.step(40, 300, 20), r: rng.pick([0.15, 0.2, 0.2, 0.25]), years: rng.pick([3, 5, 5]) }, m = multipleFrom(v.r, v.years), back = v.put * m;
      return {
        kind: 'number', prompt: `A fund puts ${usd(v.put)} into ${name} and wants ${pct(v.r)} a year for ${v.years} years. What multiple is that, and how much has to come back? Close is good enough: within 0.1x, and within 3% on the dollars.`,
        fields: [
          blank('m', 'Multiple of money', m, 'x', { within: { abs: 0.1 }, traps: [trap(1 + v.r * v.years, `You added ${pct(v.r)} up ${v.years} times. Each year also earns on the years before it, so it takes more.`), trap(m - 1, 'That is the gain for each dollar. Count the dollar itself too.')] }),
          blank('back', 'Money back', back, 'usdm', { decimals: 0, within: { rel: 0.03 }, traps: [trap(v.put * (1 + v.r * v.years), 'You added the yearly percent up. Each year also earns on the years before it.'), trap(v.put * (m - 1), 'That is the gain. The money put in has to come back as well.')] }),
        ],
        hints: [v.years === 5 ? RULE : 'Twice your money in three years is 26% a year, and one and a half times is about 14%.', `Grow $1 by ${pct(v.r)}, ${v.years} times.`],
        solution: solution(`${mx(m)}, so ${usd(roundTo(back))}.`, [step(`Grow a dollar by ${pct(v.r)} for ${v.years} years.`, `(1 + ${pct(v.r)})^${v.years} = ${mx(m)}`), step('Times what the fund puts in.', `${mx(m)} * ${usd(v.put)} = ${usd(roundTo(back))}`)], v.years === 5 ? RULE : 'A target return and a number of years make a multiple. Know a few of them by heart.', `${pct(v.r)} a year for ${v.years} years is about ${spoken(m)}. On ${usd(v.put)} that is about ${usd(roundTo(back))}.`),
        seconds: 40,
      };
    }
    const r = rng.pick([0.2, 0.25]), m = multipleFrom(r, 5);
    if (level === 2) {
      const v = draw(rng, (q) => ({ put: q.step(80, 300, 10), debt: q.step(60, 400, 10), e: q.step(40, 130, 5), in_: q.int(7, 12) }), (v) => { const x = (v.put * m + v.debt) / v.e; return x > 6 && x < 14 && Math.abs(x - v.in_) > 0.4 && Math.abs(x - v.in_) < 2 && v.debt / v.e > 1 && v.debt / v.e < 5; }), back = v.put * m, sale = back + v.debt, x = sale / v.e;
      return {
        kind: 'number', prompt: `A fund put ${usd(v.put)} into ${name} at ${mx(v.in_)} EBITDA. In year five it expects ${usd(v.e)} of EBITDA and ${usd(v.debt)} of debt. What multiple does it have to sell at to make ${pct(r)} a year? Within 3% counts.`,
        fields: [
          blank('back', 'Money back to the fund', back, 'usdm', { decimals: 0, within: { rel: 0.03 }, traps: [trap(v.put * (1 + 5 * r), 'You added the yearly percent up five times. Each year also earns on the years before it.')] }),
          blank('sale', 'Sale price', sale, 'usdm', { decimals: 0, within: { rel: 0.03 }, traps: [trap(back, 'Lenders have to be paid out of the sale as well. Add what is still owed.'), trap(back - v.debt, 'The buyer pays for the whole company, debt included. Add it.')] }),
          blank('x', 'Multiple of EBITDA', x, 'x', { within: { rel: 0.03 }, traps: [trap(back / v.e, 'You left out the debt. The sale has to pay the lenders too.')] }),
        ],
        hints: [`${pct(r)} a year for five years is about ${r === 0.2 ? '2.5 times' : 'three times'} the money.`, 'The buyer’s price has to pay the lenders first and then the fund.'],
        solution: solution(`About ${mx(roundTo(x, 1))}.`, [step(`What ${pct(r)} a year for five years takes.`, `(1 + ${pct(r)})^5 = ${mx(m)}`), step('That much has to come back to the fund.', `${mx(m)} * ${usd(v.put)} = ${usd(roundTo(back))}`), step('The sale has to pay the lenders as well.', `${usd(roundTo(back))} + ${usd(v.debt)} = ${usd(roundTo(sale))}`), step('Divide by EBITDA in that year.', `${usd(roundTo(sale))} / ${usd(v.e)} = ${mx(x)}`), step(x < v.in_ ? `The fund paid ${mx(v.in_)}, so it can sell at a lower multiple and still get there.` : `The fund paid ${mx(v.in_)}, so it needs a buyer who pays a higher multiple than it did. That is a guess about the market.`)], 'Work back from the return: money back, plus debt, over EBITDA is the multiple you need.', `For ${pct(r)} I need about ${spoken(m)}, so ${usd(roundTo(back))} back. Add ${usd(v.debt)} for the lenders, and the company has to sell for ${usd(roundTo(sale))}. On ${usd(v.e)} that is about ${mx(roundTo(x, 1))}. We paid ${mx(v.in_)}, so ${x < v.in_ ? 'there is some room' : 'the plan needs a better multiple, and I would not count on that'}.`),
        seconds: 90,
      };
    }
    const v = draw(rng, (q) => ({ sale: q.step(400, 1200, 50), debt: q.step(100, 400, 20), loan: q.step(150, 600, 25) }), (v) => { const c = (v.sale - v.debt) / m; return v.loan > v.debt + 20 && c / (c + v.loan) > 0.3 && c / (c + v.loan) < 0.6 && c + v.loan < v.sale; }), back = v.sale - v.debt, check = back / m, pay = check + v.loan;
    return {
      kind: 'number', prompt: `A fund expects to sell ${name} in five years for ${usd(v.sale)}, with ${usd(v.debt)} of debt left. Lenders offer ${usd(v.loan)} today. The fund wants ${pct(r)} a year. What is the most it can pay? Leave out fees. Within 3% counts.`,
      fields: [
        blank('back', 'What reaches the fund in year five', back, 'usdm', { decimals: 0, traps: [trap(v.sale, 'Lenders are paid first. Take off what is still owed.')] }),
        blank('check', 'The most it can put in', check, 'usdm', { decimals: 0, within: { rel: 0.03 }, traps: [trap(v.sale / m, 'You discounted the whole sale price. Only the fund’s part has to earn that much.'), trap(back / (1 + 5 * r), 'You added the yearly percent up five times. Each year also earns on the years before it.')] }),
        blank('pay', 'The most it can pay', pay, 'usdm', { decimals: 0, within: { rel: 0.03 }, traps: [trap(check, 'That is the fund’s own money. Lenders pay for the rest.'), trap(v.sale / m, `That asks the lenders’ money to earn ${pct(r)} too. Discount only what the fund gets, and then add the loan.`), trap(back + v.loan, 'You added money from year five to money from today. Bring it back to today first.')] }),
      ],
      hints: ['Start at the end. What reaches the fund in year five?', `${usd(back)} in year five has to be ${r === 0.2 ? 'about 2.5' : 'about three'} times what the fund puts in.`],
      solution: solution(`About ${usd(roundTo(pay))}.`, [step('In year five the lenders are paid first.', `${usd(v.sale)} - ${usd(v.debt)} = ${usd(back)}`), step(`${pct(r)} a year for five years is ${mx(m)}, so divide by that.`, `${usd(back)} / ${mx(m)} = ${usd(roundTo(check))}`), step('Add what the lenders put in today.', `${usd(roundTo(check))} + ${usd(v.loan)} = ${usd(roundTo(pay))}`)], 'Work backward: money at the end, divided by the multiple you need, plus the debt you can raise.', `In five years I get ${usd(v.sale)} less ${usd(v.debt)}, so ${usd(back)}. ${pct(r)} a year means I need about ${spoken(m)}, so I can put in ${usd(roundTo(check))}. With ${usd(v.loan)} from lenders, the most I can pay is about ${usd(roundTo(pay))}.`),
      seconds: 90,
    };
  }),

  drill('lbo.returns/two-deals', 'Two deals side by side', [1, 2, 3], (rng, level) => {
    const [A, B] = companyNames(rng, 2);
    if (level === 1) {
      const v = draw(rng, (r) => ({ p: [r.step(50, 300, 10), r.step(50, 300, 10)], m: [r.pick([1.5, 2, 2.5]), r.pick([2, 2.5, 3, 4])], y: [r.pick([2, 3, 4]), r.pick([4, 5, 6, 7])] }), (v) => v.m[1] > v.m[0] && v.y[1] > v.y[0] && whole(v.p[0] * v.m[0], v.p[1] * v.m[1]) && Math.abs(irrFrom(v.m[0], v.y[0]) - irrFrom(v.m[1], v.y[1])) >= 0.035 && Math.max(irrFrom(v.m[0], v.y[0]), irrFrom(v.m[1], v.y[1])) < 0.45);
      const deals = [A, B].map((name, i) => ({ name, put: v.p[i], m: v.m[i], back: v.p[i] * v.m[i], years: v.y[i], irr: irrFrom(v.m[i], v.y[i]) })), [win, lose] = [...deals].sort((x, y) => y.irr - x.irr), fast = win.years < lose.years;
      return {
        kind: 'choice', prompt: 'A fund sold two companies. Which one earned the higher IRR?', show: [{ type: 'table', head: ['', 'Put in', 'Got back', 'Years'], rows: rng.shuffle(deals).map((d) => [d.name, usd(d.put), usd(d.back), String(d.years)]) }],
        options: options(win.name, `${mx(win.m)} in ${win.years} years is ${pct(win.irr)} a year.`, [[lose.name, `${mx(lose.m)} in ${lose.years} years is ${pct(lose.irr)} a year. ${fast ? 'It made more for each dollar, but it took longer.' : 'It was faster, but it made too little for each dollar.'}`], ['Both the same', `${win.name} made ${pct(win.irr)} a year and ${lose.name} made ${pct(lose.irr)}.`]]),
        hints: ['Turn each one into a multiple first. Then ask what that is over its years.', `${A} made ${mx(v.m[0])} in ${v.y[0]} years, and ${B} made ${mx(v.m[1])} in ${v.y[1]}.`],
        solution: solution(`${win.name}, at ${pct(win.irr)} a year.`, deals.flatMap((d) => [step(`${d.name}: ${mx(d.m)} in ${d.years} years.`, `${plain(d.m, 2, true)}^(1//${d.years}) - 1 = ${pct(d.irr)}`)]), 'A bigger multiple can come with a lower IRR, because the IRR also counts the years.', `${win.name} made ${mx(win.m)} in ${win.years} years, about ${pct(win.irr, 0)} a year. ${lose.name} made ${mx(lose.m)} in ${lose.years}, about ${pct(lose.irr, 0)}. ${fast ? `But ${lose.name} made more for each dollar, so I would also ask what the fund did with the money it got back early.` : 'Here the longer deal wins on both measures.'}`),
        seconds: 45,
      };
    }
    if (level === 2) {
      const [m1, y1, m2, y2] = rng.pick([[2, 3, 3, 6], [2, 3, 3, 5], [2, 4, 3, 7], [1.5, 2, 2.5, 5], [2, 3, 2.5, 5], [2, 3, 4, 7], [3, 4, 4, 7], [2.5, 4, 4, 7], [2, 4, 2.5, 6], [1.5, 2, 2, 4], [2.5, 3, 4, 6]] as const), put = rng.step(50, 300, 10), i1 = irrFrom(m1, y1), i2 = irrFrom(m2, y2), after = irrFrom(m2 / m1, y2 - y1), gap = many(y2 - y1, 'year');
      return {
        kind: 'number', prompt: `You have ${usd(put)} to put into one of two deals. ${A} gives you ${mx(m1)} after ${y1} years. ${B} gives you ${mx(m2)} after ${y2} years. If you take ${A}, what does the money have to earn in the ${gap} after that, to end up level with ${B}? ${POINTS}`,
        fields: [
          blank('a', `IRR of ${A}`, i1, 'pct', { within: POINT, traps: [trap((m1 - 1) / y1, FLAT(y1))] }), blank('b', `IRR of ${B}`, i2, 'pct', { within: POINT, traps: [trap((m2 - 1) / y2, FLAT(y2))] }),
          blank('after', 'What it has to earn a year after that', after, 'pct', { within: POINT, traps: [trap(i2, `That is what ${B} earns over all its years. ${A} is already ahead, so the money can earn less from here.`), trap(i1 - i2, `That is the difference between the two IRRs. Look at the dollars: ${mx(m1)} has to become ${mx(m2)}.`), trap((m2 / m1 - 1) / (y2 - y1), FLAT(y2 - y1))] }),
        ],
        hints: ['Turn each deal into a yearly rate first.', `After ${y1} years you have ${mx(m1)}. It has to become ${mx(m2)} in ${gap}.`],
        solution: solution(`${pct(after)} a year.`, [step(`${A}.`, `${plain(m1, 2, true)}^(1//${y1}) - 1 = ${pct(i1)}`), step(`${B}.`, `${plain(m2, 2, true)}^(1//${y2}) - 1 = ${pct(i2)}`), step(`From ${mx(m1)} to ${mx(m2)} is this much growth.`, `${m2} / ${m1} = ${roundTo(m2 / m1, 2)}`), step(`Spread over ${gap}.`, `(${m2} / ${m1})^(1//${y2 - y1}) - 1 = ${pct(after)}`)], 'A high IRR over a short time is only worth more if the money finds something good to do afterwards.', `${A} is ${pct(i1, 0)} a year and ${B} is ${pct(i2, 0)}. If I take ${A}, I have to earn about ${pct(after, 0)} a year on the money for ${gap} to end up level. If I am sure of that, I take ${A}. If the money would sit in the bank, I take ${B}.`),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => { const one = () => { const price = r.step(300, 900, 50); return { price, loan: r.step(0.3, 0.65, 0.05) * price, sale: r.step(1.05, 1.7, 0.05) * price, owed: 0, years: r.pick([3, 4, 5, 6]) }; }; return [one(), one()].map((d) => ({ ...d, owed: Math.round((d.loan * r.step(0.4, 0.95, 0.05)) / 10) * 10 })); },
      (ds) => { const f = ds.map((d) => ({ put: d.price - d.loan, k: (d.sale - d.owed) / (d.price - d.loan) })), i = f.map((x, j) => (x.k > 0 ? irrFrom(x.k, ds[j].years) : 0)); return whole(...ds.flatMap((d) => [d.loan / 5, d.sale / 5])) && f.every((x) => x.k >= 1.4 && x.k <= 4 && Math.abs(x.k * 10 - Math.round(x.k * 10)) < 0.3) && ds[0].years !== ds[1].years && Math.abs(i[0] - i[1]) >= 0.05 && Math.max(...i) < 0.42 && Math.min(...i) > 0.08 && (ds[0].sale / ds[0].price - ds[1].sale / ds[1].price) * (i[0] - i[1]) < 0; });
    const deals = [A, B].map((name, j) => { const d = v[j], put = d.price - d.loan, back = d.sale - d.owed, moic = back / put; return { name, ...d, put, back, moic, irr: irrFrom(moic, d.years) }; }), [win, lose] = [...deals].sort((x, y) => y.irr - x.irr);
    return {
      kind: 'choice', prompt: 'Two buyouts, each bought partly with debt. Which one made the higher IRR for the fund? Round as you like: they are far apart.', show: [{ type: 'table', head: ['', A, B], rows: ([['Price', 'price'], ['Borrowed', 'loan'], ['Sold for', 'sale'], ['Debt left at the sale', 'owed']] as const).map(([label, k]) => [label, usd(deals[0][k]), usd(deals[1][k])]).concat([['Years', String(deals[0].years), String(deals[1].years)]]) }],
      options: options(win.name, `It turned ${usd(win.put)} into ${usd(win.back)}. ${mx(win.moic)} in ${win.years} years is ${pct(win.irr)} a year.`, [[lose.name, `Its price rose more, by ${pct(lose.sale / lose.price - 1, 0)} against ${pct(win.sale / win.price - 1, 0)}, but the fund’s own ${usd(lose.put)} became ${usd(lose.back)}. ${mx(lose.moic)} in ${lose.years} years is ${pct(lose.irr)} a year.`], ['Both about the same', `${win.name} made ${pct(win.irr)} a year, and ${lose.name} made ${pct(lose.irr)}.`]]),
      hints: ['Leave the price of the company alone. What did the fund put in, and what did it get?', `${A}: ${usd(deals[0].put)} in and ${usd(deals[0].back)} out. Now do the same for ${B}.`],
      solution: solution(`${win.name}, at ${pct(win.irr)} a year.`, deals.flatMap((d) => [step(`${d.name}: what the fund put in.`, `${usd(d.price)} - ${usd(d.loan)} = ${usd(d.put)}`), step('What it got.', `${usd(d.sale)} - ${usd(d.owed)} = ${usd(d.back)}`), step(`${mx(d.moic)} in ${d.years} years.`, `(${usd(d.back)} / ${usd(d.put)})^(1//${d.years}) - 1 = ${pct(d.irr)}`)]), 'Judge a buyout by what the fund put in and got back. The price of the whole company says little about that.', `${lose.name} rose more in price, by ${pct(lose.sale / lose.price - 1, 0)} against ${pct(win.sale / win.price - 1, 0)}. But the fund’s return is about its own money. ${win.name} made ${mx(win.moic)} in ${win.years} years, about ${pct(win.irr, 0)} a year, and ${lose.name} made ${mx(lose.moic)} in ${lose.years}, about ${pct(lose.irr, 0)}.`),
      seconds: 120,
    };
  }),
];
