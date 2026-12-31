/** Paying people in stock: what it costs, who pays for it, and what it does to a multiple. */
import { $, companyName, drill, fact, facts, fmt, many, n, pct, solution, step, trap, x as times, type Drill } from '~/drills/kit';
import { ask, blank, cardSteps, deal, draw, whole, type Card } from './_kit';

/** Dollars and cents: "$4.20". */
const ps = (v: number): string => fmt(v, 'ps');
const TAX_NOTE = 'Suppose the tax deduction is the same either way.';
/** Paying in new shares, compared with paying the same amount in cash. */
const INSTEAD: Card[] = [
  ['Net income', 'same', 'Work was done and paid for, so it is a cost either way.'],
  ['Operating income', 'same', 'Pay is an operating cost, whatever it is paid in.'],
  ['Cash at the end of the year', 'up', 'No cash went to staff.'],
  ['Cash from operations', 'up', 'The cost is in net income, and it is added back because no cash left.'],
  ['Shares outstanding', 'up', 'Staff now hold new shares.'],
  ['Earnings per share', 'down', 'The profit is the same, and it is spread over more shares.'],
  ['Each old shareholder’s slice of the company', 'down', 'The same shares are now a smaller part of a bigger number.'],
  ['Adjusted EBITDA, with stock pay added back', 'up', 'The add-back leaves out a cost that cash pay would show.'],
  ['Total equity', 'up', 'Net income is the same, and the new shares add to equity. Paying in cash would not.'],
  ['Free cash flow, as companies report it', 'up', 'It starts from cash from operations, which adds stock pay back. In a valuation, take stock pay off again.'],
  ['Retained earnings', 'same', 'They move with net income, which is the same.'],
  ['Debt', 'same', 'Nobody lent anything.'],
];
const INSTEAD_EASY = new Set([0, 1, 2, 4, 5, 6]);

export const drills: Drill[] = [
  drill('acct.sbc/instead-of-cash', 'Shares or cash?', [1, 2], (rng, level) => {
    const name = companyName(rng, 'software'), amount = rng.step(10, 90, 5), cards = deal(rng, level === 1 ? INSTEAD.filter((_, i) => INSTEAD_EASY.has(i)) : INSTEAD, level === 1 ? { up: 2, same: 1, down: rng.int(1, 2) } : { up: 4, same: 2, down: 2 });
    return {
      kind: 'sort', prompt: `${name} pays its engineers ${$(amount)} in new shares. Compare that with paying them ${$(amount)} in cash. ${TAX_NOTE} What is higher, what is lower, and what is the same?`,
      bins: [{ id: 'up', label: 'Higher with shares' }, { id: 'down', label: 'Lower with shares' }, { id: 'same', label: 'The same' }], cards,
      hints: ['The work was done either way, so the cost is there either way. What differs is what was handed over.', 'Cash stays in the company, and there are more shares.'],
      solution: solution('The cost is the same. The company keeps the cash, and there are more shares.', cardSteps(cards), 'Stock pay is a real cost. Shareholders pay it by owning a smaller slice, and the company keeps its cash.', `Either way it costs ${$(amount)}, so net income is the same. With shares, no cash goes out, so cash flow is higher. But there are more shares, so earnings per share are lower and everyone else owns a smaller part.`),
      seconds: level === 1 ? 45 : 70,
    };
  }),

  drill('acct.sbc/vesting', 'What does the grant cost this year?', [1, 2, 3], (rng, level) => {
    const name = companyName(rng, 'software');
    if (level === 1) {
      const v = draw(rng, (r) => ({ shares: r.pick([0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6]), price: r.step(10, 120, 5), years: r.pick([3, 4]), at: r.pick([0, 0, 3, 6, 9]), now: r.pick([0.6, 0.8, 1.2, 1.5]) }), (v) => whole(((v.shares * v.price) / v.years) * ((12 - v.at) / 12) * 2) && v.shares * v.price >= 20 && whole(v.price * v.now)), all = v.shares * v.price, yearly = all / v.years, share = (12 - v.at) / 12, cost = yearly * share, start = ['January', 'April', 'July', 'October'][v.at / 3], end = v.price * v.now;
      return {
        kind: 'number', prompt: `On ${start} 1, ${name} promises staff ${n(v.shares)}m shares if they stay ${v.years} years. A share costs $${v.price} that day. By December 31 it costs $${n(end)}. What does the income statement show for this grant in this calendar year, and how much cash goes to staff?`,
        fields: [
          blank('cost', 'Cost this year', cost, 'usdm', { traps: [trap(all, `That is the whole grant. Staff earn it over ${v.years} years.`), v.at > 0 && trap(yearly, `That is a full year. The grant was made in ${start}.`), trap((v.shares * end * share) / v.years, 'You used the price at year end. The cost is set by the price on the day of the grant.'), trap(0, 'No cash is paid, but staff did work for it. That is a cost.')] }),
          blank('cash', 'Cash paid to staff', 0, 'usdm', { decimals: 0, traps: [trap(cost, 'They are paid in shares. No cash leaves the company.'), trap(all, 'They are paid in shares. No cash leaves the company.')] }),
        ],
        hints: ['The cost is fixed on the day of the grant. Over what time do staff earn it?', `The grant is worth ${$(all)}, earned over ${v.years} years.`],
        solution: solution(`${$(cost)} of cost, and no cash.`, [step('Value the grant on the day it is made.', `${n(v.shares)}m * $${v.price} = ${$(all)}`), step(`Spread it over the ${v.years} years staff have to stay.`, `${$(all)} / ${v.years} = ${$(yearly)}`), ...(v.at ? [step(`Only ${many(12 - v.at, 'month')} of the first year fall in this calendar year.`, `${$(yearly)} * ${12 - v.at} / 12 = ${$(cost)}`)] : [])], 'Shares times the price on the day of the grant, spread over the years staff have to stay. Later prices do not change it.', `The grant is worth ${$(all)} on day one, and staff earn it over ${v.years} years, so the cost is ${$(cost)} this year. The price moved to $${n(end)}, and that does not change the cost. No cash goes out.`),
        seconds: 60,
      };
    }
    if (level === 2) {
      const span = rng.pick([3, 4]), v = draw(rng, (r) => { const first = r.step(20, 60, 5); return { grants: [0, 1, 2].map(() => ({ shares: r.pick([1, 1.5, 2, 2.5, 3, 4]), price: first + r.step(-10, 30, 5) })) }; }, (v) => v.grants.every((g) => whole((g.shares * g.price) / span) && g.price >= 10) && new Set(v.grants.map((g) => g.price)).size === 3), values = v.grants.map((g) => g.shares * g.price), at = (g: number, y: number) => (y >= g && y < g + span ? values[g] / span : 0), years = [0, 1, 2, 3], cost = years.map((y) => [0, 1, 2].reduce((s, g) => s + at(g, y), 0)), left = years.map((y) => [0, 1, 2].reduce((s, g) => s + (y >= g ? values[g] - (values[g] / span) * Math.min(span, y - g + 1) : 0), 0));
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} gives staff shares at the start of years 1, 2 and 3, and then stops. Each grant is earned evenly over ${span} years. What does the income statement show each year, and how much is still to come?`,
        show: [{ type: 'table', head: ['Grant', 'Shares', 'Price that day'], rows: v.grants.map((g, i) => [`Year ${i + 1}`, `${n(g.shares)}m`, `$${g.price}`]) }], head: ['$ in millions', 'Year 1', 'Year 2', 'Year 3', 'Year 4'],
        rows: [
          { label: 'Stock pay on the income statement', cells: cost.map((c, y) => ask(c, 'usdm', { decimals: 0, traps: [y < 3 && trap(values[y], `That is this year’s whole grant. It is earned over ${span} years.`), y > 0 && y < 3 && trap(values[y] / span, 'You left out the earlier grants. Staff are still earning those.'), y === 3 && trap(0, 'Nothing new was given, but staff are still earning the old grants.')] })), total: true },
          { label: 'Still to be charged, end of year', cells: left.map((l, y) => ask(l, 'usdm', { decimals: 0, traps: [y > 0 && y < 3 && trap(values[y] - values[y] / span, 'That is only the newest grant. Add what is left of the older ones.'), y === 3 && trap(0, 'The last grants are not fully earned yet.')] })) },
        ],
        hints: [`Each grant is shares times price on that day, spread over ${span} years.`, `The first grant is worth ${$(values[0])}, so ${$(values[0] / span)} a year.`],
        solution: solution(`The cost is ${cost.map((c) => $(c)).join(', ')}.`, [
          step('Value each grant and spread it.', v.grants.map((g, i) => `${n(g.shares)}m * $${g.price} / ${span} = ${$(values[i] / span)}`).join(', ')), step('Add up the grants staff are earning. In year 2:', `${$(at(0, 1))} + ${$(at(1, 1))} = ${$(cost[1])}`), step(span === 3 ? 'By year 4 the first grant is fully earned, so only two are left.' : 'In year 4 nothing new is given, and three grants are still running.', `${[0, 1, 2].filter((g) => at(g, 3)).map((g) => $(at(g, 3))).join(' + ')} = ${$(cost[3])}`),
          step('What is still to come: everything promised so far, less everything charged so far. In year 2:', `${$(values[0] + values[1])} - ${$(cost[0] + cost[1])} = ${$(left[1])}`),
        ], 'Each grant is a layer of cost over the years staff earn it. The layers add up.', `Every grant is spread over ${span} years, so the cost builds up in layers. When the company stops giving shares in year 4, the cost is still ${$(cost[3])}, because staff are still earning the old grants. The annual report shows what is still to come, and that is a good guide to next year.`),
        seconds: 150,
      };
    }
    const v = draw(rng, (r) => ({ shares: r.pick([1, 2, 2.5, 3, 4, 5, 6]), price: r.step(20, 100, 5), gone: r.pick([0.1, 0.2, 0.25, 0.3]), move: r.pick([0.6, 0.8, 1.4, 2]) }), (v) => { const all = v.shares * v.price; return whole(all / 4, (all * (1 - v.gone)) / 4, all * v.gone, v.price * v.move) && all >= 40; }), all = v.shares * v.price, first = all / 4, keep = all * (1 - v.gone), soFar = keep / 2, cost = soFar - first, now = v.price * v.move;
    return {
      kind: 'number', prompt: `On January 1 of last year, ${name} promised staff ${n(v.shares)}m shares if they stayed four years. A share cost $${v.price} then and costs $${n(now)} now. Nobody left last year. On the last day of this year, people holding ${pct(v.gone)} of those shares quit and lose them. What is the cost this year, and what is still to be charged?`,
      fields: [
        blank('cost', 'Cost this year', cost, 'usdm', { traps: [trap(first, 'That is the cost if nobody had left.'), trap(keep / 4, 'You used the smaller number for this year only. Last year’s charge for the people who left also comes back.'), trap((v.shares * now * (1 - v.gone)) / 4, 'You used today’s price. The cost is set on the day of the grant.'), trap(first - all * v.gone, 'You took off their whole grant. Take off two of its four years: last year’s charge comes back, and this year’s falls away.')] }),
        blank('left', 'Still to be charged', keep - soFar, 'usdm', { traps: [trap(all / 2, 'The people who left will never earn theirs, so take them out.'), trap(keep, 'Two years have been charged already.')] }),
      ],
      hints: ['How many shares will staff still earn? What should have been charged for those after two years?', `The shares that are left were worth ${$(keep)}, and half of the four years have gone by.`],
      solution: solution(`${$(cost)} this year, and ${$(keep - soFar)} still to come.`, [step('Value the grant at the price on day one.', `${n(v.shares)}m * $${v.price} = ${$(all)}`), step('Last year charged a quarter of it.', `${$(all)} / 4 = ${$(first)}`), step(`Now only ${pct(1 - v.gone)} will be earned, and two of the four years are over.`, `${$(all)} * ${pct(1 - v.gone)} * 2 / 4 = ${$(soFar)}`), step('This year makes up the difference.', `${$(soFar)} - ${$(first)} = ${$(cost)}`), step('Two more years of the smaller grant are still to come.', `${$(keep)} - ${$(soFar)} = ${$(keep - soFar)}`)], 'People who leave early never earn their shares, so what was charged for them comes back. Some companies guess ahead how many will leave and charge less from the start.', `After two years, the books should have charged half of what will really be earned, which is ${$(soFar)}. Last year charged ${$(first)}, so this year is ${$(cost)}. The share price has moved to $${n(now)}, and that changes nothing in the cost.`),
      seconds: 110,
    };
  }),

  drill('acct.sbc/dilution', 'A smaller slice', [1, 2, 3], (rng, level) => {
    const name = companyName(rng, 'software');
    if (level === 1) {
      const v = draw(rng, (r) => { const after = r.pick([50, 80, 100, 125, 200, 250, 400, 500]); return { after, given: after * r.pick([0.02, 0.04, 0.05, 0.06, 0.08, 0.1]), mine: after * r.pick([0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.08, 0.1]), price: r.step(10, 90, 5) }; }, (v) => whole(v.given * 2, v.mine * 2)), before = v.after - v.given, value = v.after * v.price, stake = v.mine / v.after;
      return {
        kind: 'number', prompt: `${name} is worth ${$(value)} and has ${n(before)}m shares. A fund owns ${n(v.mine)}m of them. The company gives its staff ${n(v.given)}m new shares, and its total value does not change. What part of the company does the fund own now, and what is its stake worth?`,
        fields: [
          blank('stake', 'What the fund owns now', stake, 'pct', { traps: [trap(v.mine / before, 'That is before the new shares. Divide by all the shares there are now.'), v.mine > v.given && trap((v.mine - v.given) / before, 'The fund still has all of its shares. There are just more of them in total.')] }),
          blank('worth', 'What its stake is worth now', stake * value, 'usdm', { traps: [trap((v.mine / before) * value, 'That is what it was worth before. The same value is now split over more shares.')] }),
        ],
        hints: ['How many shares are there now?', `There are ${n(v.after)}m shares now.`],
        solution: solution(`${pct(stake)}, worth ${$(stake * value)}.`, [step('Count all the shares.', `${n(before)}m + ${n(v.given)}m = ${n(v.after)}m`), step('The fund’s part.', `${n(v.mine)}m / ${n(v.after)}m = ${pct(stake)}`), step('Its part of the value.', `${$(value)} * ${pct(stake)} = ${$(stake * value)}`)], 'New shares given to staff take a slice from everyone who already holds some.', `There are now ${n(v.after)}m shares, so the fund’s ${n(v.mine)}m is ${pct(stake)}, down from ${pct(v.mine / before, 2)}. It lost ${$((v.mine / before - stake) * value)} of value, and no cash moved. That is how shareholders pay for stock pay.`),
        seconds: 55,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const shares = r.pick([100, 200, 250, 300, 400, 500]), years = r.pick([4, 5]), more = r.pick([0.1, 0.2, 0.25]), perShare = r.pick([0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6]), eps = r.pick([0.5, 1, 1.5, 2, 2.5, 3, 4]); return { shares, years, more, perShare, eps, back: r.int(1, 6), ni: shares * eps }; }, (v) => { const net = (v.shares * v.more) / v.years; return whole(net, v.ni, v.ni * (1 + v.more) * (1 + v.perShare), v.eps * (1 + v.perShare) * 100) && net >= 2; }), net = (v.shares * v.more) / v.years, end = v.shares * (1 + v.more), later = v.ni * (1 + v.more) * (1 + v.perShare), eps2 = later / end, growth = later / v.ni - 1;
      return {
        kind: 'number', prompt: `${name} has ${n(v.shares)}m shares. Every year it gives staff ${n(net + v.back)}m new ones and buys back ${n(v.back)}m. Over ${v.years} years net income goes from ${$(v.ni)} to ${$(later)}, which is ${pct(growth)} more. How much more does each share earn?`,
        fields: [
          blank('shares', `Shares after ${v.years} years`, end, 'shares', { decimals: 0, traps: [trap(v.shares + net, 'That is after one year.'), trap(v.shares + (net + v.back) * v.years, 'Take off the shares it bought back.'), trap(v.shares - net * v.years, 'It gives out more than it buys back, so the count goes up.')] }),
          blank('eps', `Earnings per share after ${v.years} years`, eps2, 'ps', { traps: [trap(later / v.shares, 'You used the old share count.'), trap(v.eps, 'That is today.')] }),
          blank('growth', 'Growth in earnings per share', v.perShare, 'pct', { traps: [trap(growth, 'That is the growth in net income. There are more shares now.'), trap(growth - v.more, 'You took one growth rate off the other. Work out earnings per share at both dates.')] }),
        ],
        hints: ['How many shares does it add each year, after the buyback?', `It adds ${n(net)}m a year. Earnings per share today are ${ps(v.eps)}.`],
        solution: solution(`Each share earns ${pct(v.perShare)} more, against ${pct(growth)} more for the company.`, [step('Shares it adds each year.', `${n(net + v.back)}m - ${n(v.back)}m = ${n(net)}m`), step(`After ${v.years} years.`, `${n(v.shares)}m + ${v.years} * ${n(net)}m = ${n(end)}m`), step('Earnings per share then and now.', `${$(later)} / ${n(end)}m = ${ps(eps2)}, ${$(v.ni)} / ${n(v.shares)}m = ${ps(v.eps)}`), step('Growth per share.', `${ps(eps2)} / ${ps(v.eps)} - 1 = ${pct(v.perShare)}`)], 'Shareholders own shares, so look at growth per share. New shares take some of it away.', `Profit is up ${pct(growth)}, but the share count is up ${pct(v.more)}, so earnings per share are up only ${pct(v.perShare)}. The gap went to staff. The buyback only covered part of what was given out.`),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => ({ given: r.int(2, 12), price: r.step(20, 120, 5), grant: r.pick([0.5, 0.6, 0.75, 0.8]), reported: r.step(150, 900, 10), shares: r.step(100, 500, 20) }), (v) => { const cost = v.given * v.price, pay = cost * v.grant, value = v.shares * v.price; return whole(pay) && cost >= 0.25 * v.reported && cost <= 0.75 * v.reported && v.given <= 0.04 * v.shares && whole((v.reported / value) * 1000, ((v.reported - cost) / value) * 1000) && v.reported / value <= 0.08 && v.reported / value >= 0.02; }), buy = v.given * v.price, pay = buy * v.grant, value = v.shares * v.price, left = v.reported - buy;
    return {
      kind: 'number', prompt: `${name} reports ${$(v.reported)} of free cash flow. That adds back ${$(pay)} of stock pay. Each year staff get ${v.given}m shares, and the company buys ${v.given}m shares in the market at $${v.price} to keep the count at ${n(v.shares)}m. How much cash is really left for shareholders, and what yield is that on the market value?`,
      fields: [
        blank('buy', 'Spent on buybacks to stand still', buy, 'usdm', { decimals: 0, traps: [trap(pay, 'That is what the shares were worth when they were promised. Buying them back costs today’s price.')] }),
        blank('left', 'Cash left for shareholders', left, 'usdm', { decimals: 0, traps: [trap(v.reported, 'Part of that goes to buy back the shares given to staff.'), trap(v.reported - pay, 'You took off the cost in the books. The cash that goes out is what the buyback costs.'), trap(v.reported - pay - buy, 'You counted it twice. The buyback is how the stock pay is paid for.')] }),
        blank('yield', 'Yield on market value', left / value, 'pct', { traps: [trap(v.reported / value, 'That is on the reported number.')] }),
      ],
      hints: ['What does it cost to buy back as many shares as staff received?', `${v.given}m shares at $${v.price} cost ${$(buy)}. The company is worth ${$(value)}.`],
      solution: solution(`${$(left)} is left, a yield of ${pct(left / value)}.`, [step('Standing still costs the price of the shares given out.', `${v.given}m * $${v.price} = ${$(buy)}`), step('Take that off free cash flow.', `${$(v.reported)} - ${$(buy)} = ${$(left)}`), step('Market value.', `${n(v.shares)}m * $${v.price} = ${$(value)}`), step('Yield.', `${$(left)} / ${$(value)} = ${pct(left / value)}`)], 'A buyback that only offsets stock pay returns nothing to shareholders. It is pay.', `On the reported number the yield is ${pct(v.reported / value)}. But ${$(buy)} of that cash goes to buy back shares given to staff, only to keep the count flat. What is left is ${$(left)}, a yield of ${pct(left / value)}. The books show ${$(pay)} of stock pay because the shares were cheaper when they were promised.`),
      seconds: 110,
    };
  }),

  drill('acct.sbc/true-cost', 'When stock pay is left out', [2, 3], (rng, level) => {
    if (level === 2) {
      const [a, b] = rng.pick([['Aldermere Cloud', 'Medbourne Cloud'], ['Dunreath Systems', 'Ibis Systems'], ['Quarry Data', 'Yarrow Data'], ['Juneberry Software', 'Wexcombe Software']]), v = draw(rng, (r) => ({ revenue: r.step(200, 900, 50), margin: r.pick([0.2, 0.25, 0.3, 0.35, 0.4]), stock: r.pick([0.08, 0.1, 0.12, 0.15, 0.2]), multiple: r.step(8, 16, 1), rival: r.step(200, 900, 50), rivalMargin: r.pick([0.2, 0.25, 0.3]), rivalMultiple: r.step(9, 20, 0.5) }), (v) => { const adj = v.revenue * v.margin, real = adj - v.revenue * v.stock, ev = adj * v.multiple; return whole(adj, real, v.rival * v.rivalMargin, v.rival * v.rivalMargin * v.rivalMultiple, (ev / real) * 2) && real >= 0.5 * adj && v.rivalMultiple > v.multiple + 0.9 && v.rivalMultiple < ev / real - 0.9; });
      const adj = v.revenue * v.margin, pay = v.revenue * v.stock, real = adj - pay, ev = adj * v.multiple, other = v.revenue - adj, rivalE = v.rival * v.rivalMargin;
      return {
        kind: 'number', prompt: `${a} pays part of its salaries in stock. ${b} pays everything in cash. Bankers quote “adjusted EBITDA”, which leaves stock pay out. Work out both multiples for ${a}. Which company is really cheaper?`,
        show: [{ type: 'table', head: ['$ in millions', a, b], rows: [['Revenue', v.revenue, v.rival], ['Cash costs, before D&A', other, v.rival - rivalE], ['Stock pay', pay, 0], ['Enterprise value', ev, rivalE * v.rivalMultiple]], decimals: 0 }],
        fields: [
          blank('adj', `${a}: multiple of adjusted EBITDA`, v.multiple, 'x', { traps: [trap(ev / real, 'That counts stock pay as a cost. Adjusted EBITDA leaves it out.')] }), blank('real', `${a}: multiple with stock pay as a cost`, ev / real, 'x', { traps: [trap(v.multiple, 'That leaves stock pay out.'), trap(ev / (adj + pay), 'Stock pay is a cost, so it comes off.')] }),
          blank('b', `${b}: multiple`, v.rivalMultiple, 'x'),
        ],
        hints: ['Find EBITDA before and after stock pay for the first company.', `Before stock pay it is ${$(adj)}. After, it is ${$(real)}.`],
        solution: solution(`${times(v.multiple)} without stock pay and ${times(ev / real)} with it, against ${times(v.rivalMultiple)}. So ${b} is cheaper.`, [step('Adjusted EBITDA and its multiple.', `${$(v.revenue)} - ${$(other)} = ${$(adj)}, ${$(ev)} / ${$(adj)} = ${times(v.multiple)}`), step('Take off stock pay.', `${$(adj)} - ${$(pay)} = ${$(real)}, ${$(ev)} / ${$(real)} = ${times(ev / real)}`), step(`${b} pays all its people in cash, so its costs are all there already.`, `${$(rivalE * v.rivalMultiple)} / ${$(rivalE)} = ${times(v.rivalMultiple)}`)], 'Compare companies with stock pay counted as a cost. Otherwise the one that pays in shares looks cheap.', `On adjusted EBITDA ${a} looks cheaper, at ${times(v.multiple)} against ${times(v.rivalMultiple)}. But it pays ${$(pay)} of salaries in stock. Count that and it trades at ${times(ev / real)}. ${b} has all of its pay in the number already, so it is the cheaper one.`),
        seconds: 120,
      };
    }
    const name = companyName(rng, 'software'), v = draw(rng, (r) => ({ fcf: r.step(40, 300, 5), share: r.pick([0.2, 0.25, 0.3, 0.4]), rate: r.pick([0.09, 0.1, 0.11, 0.12]), growth: r.pick([0.02, 0.03, 0.04]) }), (v) => whole(v.fcf * v.share, v.fcf / (v.rate - v.growth), (v.fcf * (1 - v.share)) / (v.rate - v.growth)) && v.rate - v.growth >= 0.05 - 1e-9), gap = v.rate - v.growth, pay = v.fcf * v.share, seen = v.fcf / gap, real = (v.fcf - pay) / gap;
    return {
      kind: 'number', prompt: `An analyst values ${name} with a DCF. Next year’s free cash flow is ${$(v.fcf)}, and it grows ${pct(v.growth)} a year forever. The discount rate is ${pct(v.rate)}. Then Renata finds that the cash flow adds back ${$(pay)} of stock pay, and that the share count in the model never grows. What did the analyst get, and what is it with stock pay as a cost?`,
      show: [facts([fact('Free cash flow next year', v.fcf, 'usdm', 0), fact('Of that, stock pay added back', pay, 'usdm', 0), fact('Growth', v.growth, 'pct'), fact('Discount rate', v.rate, 'pct')])],
      fields: [
        blank('seen', 'Value in the analyst’s model', seen, 'usdm', { decimals: 0, traps: [trap(v.fcf / v.rate, 'You left out growth. Divide by the discount rate less the growth rate.')] }),
        blank('real', 'Value with stock pay as a cost', real, 'usdm', { decimals: 0, traps: [trap(seen - pay, 'You took off one year of stock pay. It is a cost every year.'), trap(seen, 'Take the stock pay off the cash flow first.')] }),
        blank('over', 'How much too high the first value is', seen / real - 1, 'pct', { within: { abs: 0.005 }, traps: [trap(1 - real / seen, 'That is a share of the wrong value. Compare the gap with the right one.')] }),
      ],
      hints: ['A cash flow that grows forever is worth next year’s amount over the discount rate less growth.', `The gap between the two rates is ${pct(gap)}. Without the add-back, cash flow is ${$(v.fcf - pay)}.`],
      solution: solution(`${$(seen)} against ${$(real)}, so ${pct(seen / real - 1, 0)} too high.`, [step('The analyst’s value.', `${$(v.fcf)} / (${pct(v.rate)} - ${pct(v.growth)}) = ${$(seen)}`), step('Take off stock pay.', `${$(v.fcf)} - ${$(pay)} = ${$(v.fcf - pay)}`), step('Value that.', `${$(v.fcf - pay)} / ${pct(gap)} = ${$(real)}`), step('Compare.', `${$(seen)} / ${$(real)} - 1 = ${pct(seen / real - 1, 0)}`)], 'In a DCF, count stock pay as a cost, or count all the shares it will create. Leaving out both makes the value too high.', `No cash goes out, so the add-back looks right. But someone pays: every year there are more shares, and the model does not count them. The simple fix is to treat stock pay as a cost, which takes the value from ${$(seen)} to ${$(real)}.`),
      seconds: 110,
    };
  }),
];
