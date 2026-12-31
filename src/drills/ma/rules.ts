/** The quick rules, for when somebody asks without a model at hand: compare the P/Es, turn a price into what it earns, rank the kinds of money, find the highest premium, and say what the rule left out. */
import { highestPremium, yields, type MergerInput } from '~/finance/merger';
import { a as an, companyName, companyNames, drill, fact, facts, list, options, pct, ps, roundTo, solution, step, trap, type Drill, type Rich, type Rng } from '~/drills/kit';
import { blank, cardSteps, draw, each, fine, mx, run, sh, TAX, usd, verdict, way, whole } from './_kit';

const KEEP = 1 - TAX;
const COST = 'The target has to earn more on the price than the money costs after tax. For new shares, that cost is one divided by the buyer’s P/E.';

/** "$4.80", and "$5.106" where cents would hide something. */
const exact = (x: number): string => (whole(x * 100) ? each(x) : ps(x, 3));

/** A buyer that earns $100m, and a target at so many times its earnings. A rule about multiples does not care about the size. */
const deal = (own: number, paid: number, mix: MergerInput['mix'], rate = 0): MergerInput => ({ buyer: { netIncome: 100, shares: 100, price: own }, target: { netIncome: paid > 0 ? 50 : -20, shares: 10 }, offer: { total: paid > 0 ? paid * 50 : 400 }, mix, cashRate: rate, debtRate: rate });
const change = (input: MergerInput): number => run(input).y.percent!;
const bin = (x: number): string => (Math.abs(x) < 1e-9 ? 'same' : x > 0 ? 'up' : 'down');

/** The kinds of money in the ranking, each with what it costs after tax and how somebody works that out. */
interface Money { text: string; cost: number; why: Rich; math: string }
const cash = (rate: number): Money => ({ text: `Cash that was earning ${pct(rate)}`, cost: rate * KEEP, why: 'The interest stops, and so does the tax on it.', math: `${pct(rate)} * (1 - 25%) = ${fine(rate * KEEP)}` });
const loan = (rate: number, what = 'A bank loan'): Money => ({ text: `${what} at ${pct(rate)}`, cost: rate * KEEP, why: 'Interest lowers the tax bill, so a quarter of it comes back.', math: `${pct(rate)} * (1 - 25%) = ${fine(rate * KEEP)}` });
const stock = (pe: number): Money => ({ text: `New shares, when the buyer trades at ${mx(pe)} earnings`, cost: 1 / pe, why: 'A new share takes as much profit as an old one earns. That is after tax already.', math: `1 // ${pe} = ${fine(1 / pe)}` });

/** What a quick rule can leave out. Each has its own reason for being right, and one for being wrong when something else did it. */
const LEFT_OUT = {
  list: 'The customer list that has to be written off',
  savings: 'The savings the two expect from working together',
  growth: 'The target’s profit grows faster than the buyer’s',
  phase: 'Savings take time, and the first year has only a part of them',
  loan: 'Most of the price is a loan, and the loan costs less than new shares',
  loss: 'The target loses money, so its P/E says nothing',
  goodwill: 'The goodwill that the deal puts on the books',
  tax: 'The buyer’s tax rate',
  premium: 'The premium on top of the target’s share price',
} as const;
type Left = keyof typeof LEFT_OUT;

export const drills: Drill[] = [
  drill('ma.rules/two-pes', 'Up or down? Compare the P/Es', [1, 2], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      // One draw for all of them, so that no two companies on the page share a name
      const v = draw(rng, (r) => { const own = r.pick([12, 14, 15, 16, 18, 20]), eps = r.pick([1.5, 2, 2.5, 3, 4]), paid = [...r.some([8, 9, 10, 11, 12, 13, 14, 15, 16].filter((p) => p <= own - 2), 2), ...r.some([14, 16, 18, 20, 22, 24, 25, 28, 30].filter((p) => p >= own + 2), 2), ...(r.pick([true, false]) ? [own] : [])]; return { own, eps, deals: r.shuffle(paid).map((p) => ({ paid: p, earns: r.step(10, 80, 5) })) }; }, (v) => new Set(v.deals.map((d) => d.earns)).size === v.deals.length && whole(v.own * v.eps));
      const [buyer, ...names] = companyNames(rng, v.deals.length + 1), cards = v.deals.map((d, i) => { const where = bin(change(deal(v.own, d.paid, { stock: 1 }))); return { text: `${names[i]} costs ${usd(d.paid * d.earns)} and earns ${usd(d.earns)}`, bin: where, why: `It pays ${mx(d.paid)} earnings with stock at ${mx(v.own)}. ${where === 'same' ? 'It gives as much profit as it gets.' : `It gets ${where === 'up' ? 'more' : 'less'} profit for each dollar of stock than it gives.`}` }; });
      return {
        kind: 'sort', prompt: `${buyer} earns ${each(v.eps)} a share and trades at ${ps(v.own * v.eps)}. It looks at ${v.deals.length === 5 ? 'five' : 'four'} companies and would pay for each one in new shares. What would each deal do to its earnings per share?`,
        bins: [{ id: 'up', label: 'EPS goes up' }, { id: 'same', label: 'EPS stays the same' }, { id: 'down', label: 'EPS goes down' }], cards,
        hints: ['Work out the buyer’s P/E, and then the P/E that it would pay for each company.', `The buyer trades at ${mx(v.own)} earnings. Which of the companies cost more than that?`],
        solution: solution(`The line is at ${mx(v.own)} earnings, which is the buyer’s own P/E.`, [step('The buyer’s P/E.', `${ps(v.own * v.eps)} // ${each(v.eps)} = ${mx(v.own)}`), ...cardSteps(cards)], 'A deal paid in new shares adds to EPS when the buyer’s P/E is higher than the P/E it pays.', `We trade at ${mx(v.own)} earnings. Before savings and write-offs, anything we can buy with stock for less than that adds to earnings per share, and anything above it takes away.`),
        seconds: 60,
      };
    }
    interface Way { kind: 'stock' | 'loan' | 'cash' | 'loss'; text: string; at: number; why: Rich; /** Comparing P/Es would get this one wrong. */ odd: boolean }
    const ways = (own: number, r: Rng): Way[] => [
      ...[10, 12, 14, 15, 16, 18, 20, 22, 25].filter((p) => Math.abs(1 / p - 1 / own) > 0.004).map((p): Way => ({ kind: 'stock', text: `It pays ${mx(p)} earnings in new shares`, at: change(deal(own, p, { stock: 1 })), why: `Its own stock trades at ${mx(own)}, and that is ${p < own ? 'higher' : 'lower'} than what it pays.`, odd: false })),
      ...[0.06, 0.08, 0.1].flatMap((rate) => [12, 14, 15, 18, 20, 25].filter((p) => Math.abs(1 / p - rate * KEEP) > 0.004).map((p): Way => { const at = change(deal(own, p, { debt: 1 }, rate)); return { kind: 'loan', text: `It pays ${mx(p)} earnings with a loan at ${pct(rate)}`, at, why: `The target earns ${fine(1 / p)} on the price, and the loan costs ${fine(rate * KEEP)} after tax.`, odd: at > 0 !== p < own }; })),
      ...[0.03, 0.04].flatMap((rate) => [18, 20, 25, 30, 40].filter((p) => Math.abs(1 / p - rate * KEEP) > 0.004).map((p): Way => { const at = change(deal(own, p, { cash: 1 }, rate)); return { kind: 'cash', text: `It pays ${mx(p)} earnings with cash that was earning ${pct(rate)}`, at, why: `The target earns ${fine(1 / p)} on the price, and the cash was earning ${fine(rate * KEEP)} after tax.`, odd: at > 0 !== p < own }; })),
      { kind: 'loss', text: r.pick(['It pays in new shares for a company that loses money', 'It gives new shares for a company that makes a loss']), at: change(deal(own, -1, { stock: 1 })), why: 'There are more shares and there is less profit. A company with a loss has no P/E to compare.', odd: true },
    ];
    const v = draw(rng, (r) => { const own = r.pick([12, 14, 15, 16, 18, 20]); const all = ways(own, r), of = (kind: Way['kind'], n: number) => r.some(all.filter((w) => w.kind === kind), n); return { own, ways: r.shuffle([...of('stock', 2), ...of('loan', r.pick([1, 2])), ...of('cash', 1), ...of('loss', 1), ...of('loan', 1)].filter((w, i, xs) => xs.findIndex((k) => k.text === w.text) === i).slice(0, 5)) }; }, (v) => { const ups = v.ways.filter((w) => w.at > 0).length; return (ups === 2 || ups === 3) && v.ways.filter((w) => w.odd).length >= 2 && v.ways.length === 5 && v.ways.some((w) => w.kind === 'stock' && w.at > 0) && v.ways.some((w) => w.kind === 'stock' && w.at < 0); });
    const cards = v.ways.map((w) => ({ text: w.text, bin: bin(w.at), why: w.why }));
    return {
      kind: 'sort', prompt: `${name} trades at ${mx(v.own)} earnings and pays tax at 25%. Here are five deals it could do. Which of them would raise its earnings per share?`,
      bins: [{ id: 'up', label: 'EPS goes up' }, { id: 'down', label: 'EPS goes down' }], cards,
      hints: ['The buyer’s own P/E only matters when it pays in shares. What does a loan cost, or cash?', `New shares cost it ${fine(1 / v.own)}. A loan costs three quarters of its rate.`],
      solution: solution('Compare what the target earns on the price with what that kind of money costs.', cardSteps(cards), COST, 'I ask what each kind of money costs after tax. Shares cost one over our P/E, a loan costs three quarters of its rate, and cash costs the interest it was earning. If the target earns more than that on the price, earnings per share go up.'),
      seconds: 80,
    };
  }),

  drill('ma.rules/yield', 'What does the price earn?', [1, 2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2);
    if (level === 1) {
      const v = draw(rng, (r) => ({ pe: r.pick([8, 10, 12.5, 16, 20, 25]), cost: r.step(200, 1600, 50), rate: r.pick([0.06, 0.07, 0.08, 0.09, 0.1]) }), (v) => whole(v.cost / v.pe, v.cost * v.rate * KEEP * 2) && Math.abs(1 / v.pe - v.rate * KEEP) > 0.002);
      const input: MergerInput = { buyer: { netIncome: 1000, shares: 100, price: 150 }, target: { netIncome: v.cost / v.pe, shares: 10 }, offer: { total: v.cost }, mix: { debt: 1 }, debtRate: v.rate }, y = yields(input), r = run(input), left = r.y.netIncome - 1000, paid = -r.cost('debt');
      return {
        kind: 'number', prompt: `${a} pays ${usd(v.cost)} for ${b}, which is ${mx(v.pe)} earnings. ${rng.pick([`It borrows the whole price at ${pct(v.rate)}.`, `All of it is a loan at ${pct(v.rate)}.`])} The tax rate is 25%. What does the target earn on the price, what does the loan cost after tax, and what is left for the buyer’s shareholders every year? Write a shortfall with a minus.`,
        fields: [
          blank('yield', 'What the target earns on the price', y.target, 'pct', { decimals: 2, traps: [trap(v.pe / 100, 'That is the P/E with a percent sign. Turn it upside down: one divided by the P/E.')] }),
          blank('cost', 'What the loan costs after tax', y.debt, 'pct', { decimals: 2, traps: [trap(v.rate, 'That is before tax. Interest lowers the tax bill, so a quarter of it comes back.'), trap(v.rate * TAX, 'That is the tax. What it costs is the other 75%.')] }),
          blank('left', 'Left over a year', left, 'usdm', { traps: [trap(v.cost / v.pe, 'That is all of the target’s profit. Take off what the loan costs.'), trap(v.cost / v.pe - v.cost * v.rate, 'You took off the interest before tax.'), trap(-left, 'The amount is right and the sign is the other way.')] }),
        ],
        hints: ['A P/E says how many dollars you pay for one dollar of profit. Turn it upside down.', `One divided by ${v.pe}. And three quarters of ${pct(v.rate)}.`],
        solution: solution(`${fine(y.target)} against ${fine(y.debt)}, so ${left > 0 ? `${usd(left)} a year is left over` : `the buyer is ${usd(-left)} a year short`}.`, [
          step('One dollar of the price buys this much profit.', `1 // ${v.pe} = ${fine(y.target)}`), step('One dollar of the loan costs this much after tax.', `${pct(v.rate)} * (1 - 25%) = ${fine(y.debt)}`),
          step('In dollars, the target earns this.', `${usd(v.cost)} // ${v.pe} = ${usd(v.cost / v.pe)}`), step('The loan costs this.', `${usd(v.cost)} * ${fine(y.debt)} = ${usd(paid)}`), step('And this is the difference.', `${usd(v.cost / v.pe)} - ${usd(paid)} = ${usd(left)}`),
        ], COST, `At ${mx(v.pe)} earnings the target earns ${fine(y.target)} on the price. The loan costs ${fine(y.debt)} after tax. So the deal ${left > 0 ? `adds ${usd(left)}` : `takes away ${usd(-left)}`} a year, and with no new shares EPS goes ${left > 0 ? 'up' : 'down'}.`),
        seconds: 75,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const [one, two] = r.some([0.05, 0.06, 0.08, 0.1, 0.12], 2); return { one, two, earns: r.step(9, 90, 9) }; }, (v) => Math.abs(v.one - v.two) < 0.05);
      const most = (rate: number) => highestPremium({ buyer: { netIncome: 1000, shares: 100, price: 150 }, target: { netIncome: v.earns, shares: 10 }, offer: { total: v.earns * 10 }, mix: { debt: 1 }, debtRate: rate })!, p = most(v.one), q = most(v.two), up = v.two > v.one;
      return {
        kind: 'number', prompt: `${a} wants to buy ${b} with borrowed money, and the deal must not lower its EPS. ${rng.pick([`The bank offered a loan at ${pct(v.one)}. Now rates have moved, and it wants ${pct(v.two)}.`, `Last month the bank asked for ${pct(v.one)}. Today it asks for ${pct(v.two)}.`])} The tax rate is 25%, and ${b} earns ${usd(v.earns)}. What is the highest P/E it can pay at each rate, and by how much does the highest price for this target change? Write a fall with a minus.`,
        fields: [
          blank('one', `Highest P/E at ${pct(v.one)}`, p.pe!, 'x', { decimals: 1, traps: [trap(1 / v.one, 'You used the rate before tax. Interest lowers the tax bill, so the loan costs only 75% of its rate.')] }),
          blank('two', `Highest P/E at ${pct(v.two)}`, q.pe!, 'x', { decimals: 1, traps: [trap(1 / v.two, 'You used the rate before tax. Interest lowers the tax bill, so the loan costs only 75% of its rate.')] }),
          blank('change', 'Change in the highest price', q.total - p.total, 'usdm', { decimals: 0, traps: [trap(p.total - q.total, `The amount is right and the sign is the other way. A ${up ? 'dearer loan lets it pay less' : 'cheaper loan lets it pay more'}.`), trap(v.earns / v.two - v.earns / v.one, 'You used the rates before tax.'), trap(q.total, 'That is the highest price at the new rate. How far is it from the old one?')] }),
        ],
        hints: ['At the highest price, the target’s profit pays the interest after tax and nothing is left.', `After tax the loan costs ${fine(v.one * KEEP)} and ${fine(v.two * KEEP)}. The P/E is one divided by that.`],
        solution: solution(`${mx(roundTo(p.pe!, 1))} and ${mx(roundTo(q.pe!, 1))}, so ${usd(Math.abs(q.total - p.total))} ${up ? 'less' : 'more'} for this target.`, [
          step(`The loan at ${pct(v.one)}, after tax and as a P/E.`, `${pct(v.one)} * (1 - 25%) = ${fine(v.one * KEEP)}, 1 // ${fine(v.one * KEEP)} = ${mx(roundTo(p.pe!, 1))}`), step(`The loan at ${pct(v.two)}, the same way.`, `${pct(v.two)} * (1 - 25%) = ${fine(v.two * KEEP)}, 1 // ${fine(v.two * KEEP)} = ${mx(roundTo(q.pe!, 1))}`),
          step('The highest price for this target, at each rate.', `${usd(v.earns)} // ${fine(v.one * KEEP)} = ${usd(p.total)}, ${usd(v.earns)} // ${fine(v.two * KEEP)} = ${usd(q.total)}`), step('The difference.', `${usd(q.total)} - ${usd(p.total)} = ${usd(q.total - p.total)}`),
        ], 'The highest P/E you can pay with a loan is one divided by its rate after tax. When rates rise, buyers can pay less.', `At ${pct(v.one)} it can pay up to ${mx(roundTo(p.pe!, 1))} earnings, and at ${pct(v.two)} only ${mx(roundTo(q.pe!, 1))} counts. For a target that earns ${usd(v.earns)} that is ${usd(Math.abs(q.total - p.total))} ${up ? 'less' : 'more'}. This is one reason why deals follow interest rates.`.replace(' only ', up ? ' only ' : ' ').replace(' counts.', '.')),
        seconds: 100,
      };
    }
    const v = draw(rng, (r) => { const pe = r.pick([8, 10, 12.5, 16, 20, 25]), rate = r.pick([0.06, 0.08, 0.1]), part = r.pick([0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.75, 0.8]), cost = r.step(200, 2000, 50), own = 1 / pe, y = rate * KEEP + part * (own - rate * KEEP); return { pe, rate, part, cost, own, y, earns: cost * y }; }, (v) => Math.abs(v.own - v.rate * KEEP) > 0.012 && whole(v.earns, v.y * 10_000));
    const input: MergerInput = { buyer: { netIncome: 1000, shares: 100, price: v.pe * 10 }, target: { netIncome: v.earns, shares: 10 }, offer: { total: v.cost }, mix: { debt: 1 - v.part, stock: v.part }, debtRate: v.rate }, y = yields(input), dear = y.stock > y.debt, part = (y.target - y.debt) / (y.stock - y.debt);
    return {
      kind: 'number', prompt: `${a} trades at ${mx(v.pe)} earnings and can borrow at ${pct(v.rate)}. It wants to pay ${usd(v.cost)} for ${b}, which earns ${usd(v.earns)}, partly with a loan and partly in new shares. The tax rate is 25%. ${dear ? 'At most' : 'At least'} how much of the price ${dear ? 'can be paid in new shares before EPS falls' : 'has to be paid in new shares so that EPS does not fall'}? You may need a calculator.`,
      fields: [
        blank('yield', 'What the target earns on the price', y.target, 'pct', { decimals: 2, traps: [trap(v.cost / v.earns / 100, 'That is the P/E with a percent sign. Turn it upside down.')] }),
        blank('part', 'Part paid in new shares', part, 'pct', { decimals: 0, within: { abs: 0.01 }, traps: [trap(1 - part, 'That is the part for the loan.'), trap((y.target - v.rate) / (y.stock - v.rate), 'You used the loan’s rate before tax.')] }),
      ],
      hints: ['Work out what a dollar of the loan costs, and what a dollar of new shares costs. The mix may cost as much as the target earns.', `The loan costs ${fine(y.debt)} and the shares cost ${fine(y.stock)}. Which mix comes to ${fine(y.target)}?`],
      solution: solution(`${pct(roundTo(part, 4))} in new shares.`, [
        step('What the target earns on the price.', `${usd(v.earns)} // ${usd(v.cost)} = ${fine(y.target)}`), step('A dollar of the loan, after tax.', `${pct(v.rate)} * (1 - 25%) = ${fine(y.debt)}`), step('A dollar of new shares.', `1 // ${v.pe} = ${fine(y.stock)}`),
        step(`Going from the loan to the shares moves the cost by ${fine(Math.abs(y.stock - y.debt))}. The target allows this much of it.`, `(${fine(y.target)} - ${fine(y.debt)}) // (${fine(y.stock)} - ${fine(y.debt)}) = ${pct(roundTo(part, 4))}`),
        step('Check the mix.', `${pct(roundTo(part, 4))} * ${fine(y.stock)} + ${pct(roundTo(1 - part, 4))} * ${fine(y.debt)} = ${fine(y.blend)}`),
      ], 'Every mix costs something between its two kinds of money. EPS holds as long as the target earns that much on the price.', `The target earns ${fine(y.target)} on the price. Debt costs us ${fine(y.debt)} after tax and stock ${fine(y.stock)}, so the stock is the ${dear ? 'dearer' : 'cheaper'} one here. EPS holds with ${dear ? 'up to' : 'at least'} ${pct(roundTo(part, 4))} of the price in stock.`),
      seconds: 150,
    };
  }),

  drill('ma.rules/cheapest', 'Which money costs least?', [1, 2], (rng, level) => {
    const v = draw(rng, (r) => {
      const low = r.pick([0.02, 0.03, 0.04, 0.05]), mid = r.pick([0.06, 0.07, 0.08, 0.09]), high = mid + r.pick([0.02, 0.03]), pe = r.pick([10, 12, 12.5, 14, 15, 16, 18, 20, 25, 30, 40]), old = r.pick([0.07, 0.08, 0.09, 0.1, 0.11]), half = { cash: low, debt: mid };
      const mixed: Money = { text: `Half cash that was earning ${pct(low)}, half a loan at ${pct(mid)}`, cost: ((low + mid) / 2) * KEEP, why: 'Each half costs what it costs, so take the average.', math: `(${pct(low)} + ${pct(mid)}) // 2 * (1 - 25%) = ${fine(((low + mid) / 2) * KEEP)}` };
      const back: Money = { text: `Cash that was going to pay back a loan at ${pct(old)}`, cost: old * KEEP, why: 'That loan now stays, and so does its interest. Money costs what it would have done otherwise.', math: `${pct(old)} * (1 - 25%) = ${fine(old * KEEP)}` };
      return { half, list: level === 1 ? [cash(low), loan(mid), loan(high, 'New bonds'), stock(pe)] : [r.pick([cash(low), mixed]), loan(mid), stock(pe), back, loan(high, 'New bonds')] };
    }, (v) => v.list.every((m, i) => v.list.every((k, j) => i === j || Math.abs(m.cost - k.cost) > 0.0035)));
    const ranked = [...v.list].sort((x, y) => x.cost - y.cost), name = companyName(rng), at = ranked.findIndex((m) => m.text.startsWith('New shares'));
    return {
      kind: 'order', prompt: `${name} needs money for a deal and ${rng.pick(['can get it in', 'its bankers have written down'])} ${ranked.length === 4 ? 'four' : 'five'} ways${rng.pick(['.', ' to pay.'])} The tax rate is 25%. Put them in order by what a dollar costs in earnings, the cheapest first.`.replace('can get it in four ways to pay', 'can get it in four ways').replace('can get it in five ways to pay', 'can get it in five ways'),
      items: ranked.map((m) => m.text), first: 'Costs least', last: 'Costs most',
      hints: ['Put all of them on one scale: how many cents of yearly profit does a dollar cost, after tax?', `Take a quarter off each interest rate. For the shares, divide one by the P/E, which gives ${fine(ranked[at].cost)}.`],
      solution: solution(`From ${fine(ranked[0].cost)} up to ${fine(ranked[ranked.length - 1].cost)} after tax.`, ranked.map((m) => step(`**${m.text}.** ${m.why}`, m.math)), 'Interest is before tax, so take the tax off. What shares cost is one divided by the P/E, and that is after tax already.', `After tax, ${list(ranked.map((m) => fine(m.cost)))}. ${at === 0 ? 'The stock is the cheapest here, because the buyer’s P/E is so high.' : at === ranked.length - 1 ? 'The stock is the dearest here, because the buyer’s P/E is low.' : 'The stock ends up in the middle. With a higher P/E it would be cheaper.'} This only ranks them by EPS. How much debt the company can carry is a separate question.`),
      seconds: level === 1 ? 60 : 85,
    };
  }),

  drill('ma.rules/premium', 'The premium moves the P/E', [2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2);
    if (level === 2) {
      const v = draw(rng, (r) => ({ own: r.pick([12, 14, 15, 16, 18, 20, 21, 24, 25, 28, 30]), was: r.pick([8, 10, 12, 12.5, 14, 15, 16, 20]), prem: r.pick([0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.5]) }), (v) => v.own > v.was && whole((v.own / v.was) * 100, v.was * (1 + v.prem) * 10) && v.own / v.was <= 1.8 && Math.abs(v.own / v.was - 1 - v.prem) > 0.03);
      const target = { netIncome: 50, shares: 10, price: v.was * 5 }, buyerSide = { netIncome: 1000, shares: 100, price: v.own * 10 }, r = run({ buyer: buyerSide, target, offer: { premium: v.prem }, mix: { stock: 1 } }), best = highestPremium({ buyer: buyerSide, target, offer: { premium: v.prem }, mix: { stock: 1 } })!, fits = v.prem < best.premium!;
      return {
        kind: 'number', prompt: `${a} trades at ${mx(v.own)} earnings and wants to buy ${b} with new shares. On the market ${b} trades at ${mx(v.was)}. The offer is ${pct(v.prem)} above that. Which P/E does ${a} really pay, and how high could the premium go before its EPS falls?`,
        fields: [
          blank('paid', 'P/E it really pays', r.price.pe!, 'x', { decimals: 1, traps: [trap(v.was, 'That is the P/E on the screen. The holders get a premium on top.'), trap(v.own * (1 + v.prem), 'The premium is on the target’s price, so start from the target’s P/E.')] }),
          blank('most', 'Highest premium', best.premium!, 'pct', { traps: [trap(1 - v.was / v.own, 'You divided by the buyer’s P/E. A premium is measured from the target’s price.'), trap(v.own / v.was, 'That is one P/E over the other. Take off the 100% you started with.')] }),
        ],
        hints: ['Profit does not change with the price, so the P/E goes up by the same percentage as the price.', `The target’s P/E can rise from ${mx(v.was)} to ${mx(v.own)} before the deal stops adding to EPS.`],
        solution: solution(`${mx(r.price.pe!)} earnings. The premium could go up to ${pct(best.premium!)}.`, [
          step('The premium raises the P/E by the same percentage.', `${mx(v.was)} * (1 + ${pct(v.prem)}) = ${mx(r.price.pe!)}`), step('EPS holds as long as the P/E paid is no higher than the buyer’s own.', `${mx(v.own)} // ${mx(v.was)} - 1 = ${pct(best.premium!)}`),
          step(`At ${pct(v.prem)} the deal is ${fits ? 'accretive, because it pays a lower P/E than its own' : 'dilutive, because it pays a higher P/E than its own'}.`),
        ], 'In a deal paid in shares, the highest premium that keeps EPS is the buyer’s P/E over the target’s, less one.', `With the premium we pay ${mx(r.price.pe!)} earnings, and our own stock trades at ${mx(v.own)}. So the deal is ${fits ? 'accretive' : 'dilutive'}. The line is ${an(pct(best.premium!))} premium, because that is where the two P/Es meet.`),
        seconds: 60,
      };
    }
    const v = draw(rng, (r) => { const own = r.pick([10, 12, 15, 16, 18, 20, 24]), was = r.pick([10, 12, 15, 16, 18, 20]), prem = r.pick([0.2, 0.25, 0.3, 0.4, 0.5]), size = r.pick([1, 2, 3, 4, 5]), paid = was * (1 + prem); return { own, was, prem, size, paid, fresh: (paid * 100) / (size * own) }; }, (v) => whole(v.paid * 10, v.fresh * 2) && Math.abs((v.size + 1) / (v.size + v.paid / v.own) - 1) > 0.015);
    const r = run({ buyer: { netIncome: v.size * 100, shares: 100, price: v.size * v.own }, target: { netIncome: 100, shares: 100, price: v.was }, offer: { premium: v.prem }, mix: { stock: 1 } }), { eps, alone, percent } = r.y, times = v.size === 1 ? 'as much as' : `${['', '', 'twice', 'three times', 'four times', 'five times'][v.size]} as much as`;
    return {
      kind: 'number', prompt: `${a} trades at ${mx(v.own)} earnings and ${b} at ${mx(v.was)}. ${a} earns ${times} ${b}. It pays a ${pct(v.prem)} premium, all in new shares, and there are no savings. What happens to its EPS? Nobody gives you any dollar amounts. The nearest percent is close enough, and a fall gets a minus.`,
      fields: [
        blank('paid', 'P/E it really pays', r.price.pe!, 'x', { decimals: 1, traps: [trap(v.was, 'That is the P/E on the screen. The holders get a premium on top.')] }),
        blank('own', 'Part of the company that goes to the target’s holders', r.ownership.target, 'pct', { decimals: 1, within: { abs: 0.006 }, traps: [trap(1 / (v.size + 1), 'That is their part of the profit. They get more or less of the company than they bring.'), trap(v.fresh / 100, 'That is the new shares against the old ones. Divide by all of them.')] }),
        blank('change', 'Change in EPS', percent!, 'pct', { decimals: 1, within: { abs: 0.006 }, traps: [trap(1 - v.paid / v.own, 'That compares the two P/Es. The effect is smaller, because the buyer’s own profit does not change.')] }),
      ],
      hints: ['Make up easy numbers. The answer is the same whatever you choose.', `Say the target earns $100m and the buyer ${usd(v.size * 100)} on 100m shares. Then one buyer share is worth ${ps(v.size * v.own)}.`],
      solution: solution(`EPS goes ${way(roundTo(percent!, 3), 1)}.`, [
        step('The P/E it pays, premium included.', `${mx(v.was)} * (1 + ${pct(v.prem)}) = ${mx(v.paid)}`), step(`Make up numbers. The target earns $100m, and the buyer earns ${usd(v.size * 100)} on 100m shares. So one share earns ${each(alone)} and costs this.`, `${v.own} * ${each(alone)} = ${ps(v.size * v.own)}`),
        step('The price, and the new shares it takes.', `${roundTo(v.paid, 1)} * $100m = ${usd(v.paid * 100)}, ${usd(v.paid * 100)} // ${ps(v.size * v.own)} = ${sh(v.fresh)}`), step('What the target’s holders own afterward.', `${sh(v.fresh)} // ${sh(100 + v.fresh)} = ${pct(r.ownership.target, 1)}`),
        step('EPS with the deal, and against the buyer alone.', `${usd((v.size + 1) * 100)} // ${sh(100 + v.fresh)} = ${exact(eps)}, ${exact(eps)} // ${each(alone)} - 1 = ${pct(percent!, 1)}`),
      ], 'When nobody gives you numbers, make up easy ones. Only the P/Es, the premium and the relative size matter.', `With the premium it pays ${mx(v.paid)}, against its own ${mx(v.own)}, so the deal is ${verdict(percent!)}. If the target earns $100m and we earn ${usd(v.size * 100)}, EPS goes from ${each(alone)} to about ${ps(eps)}, ${way(roundTo(percent!, 3), 1)}.`),
      seconds: 150,
    };
  }),

  drill('ma.rules/breaker', 'What did the rule leave out?', [2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2), what = rng.pick<Left>(level === 2 ? ['list', 'savings', 'loan'] : ['growth', 'loss', 'phase']);
    const v = draw(rng, (r) => {
      const own = r.pick([12, 14, 15, 16, 18, 20]), paid = what === 'list' ? own - r.pick([1, 2, 3]) : own + r.pick([1, 2, 3, 4, 6]), earns = r.step(20, 80, 5), size = r.pick(what === 'loss' ? [4, 5, 6, 8] : [1.5, 2, 3, 4]), rate = r.pick([0.06, 0.07, 0.08]), save = r.step(10, 60, 5), list = r.step(40, 300, 20), grows = r.pick([0.2, 0.25, 0.3, 0.4]);
      const buyer = { netIncome: size * earns, shares: 100, price: (size * earns * own) / 100 }, input: MergerInput = {
        buyer, target: { netIncome: what === 'loss' ? -earns : what === 'growth' ? [earns, earns * (1 + grows), earns * (1 + grows) ** 2] : earns, shares: 10 }, offer: { total: what === 'loss' ? earns * paid : earns * paid }, mix: what === 'loan' ? { debt: 0.75, stock: 0.25 } : { stock: 1 }, debtRate: rate,
        synergies: what === 'savings' ? { yearly: save } : what === 'phase' ? { yearly: save, reached: [0.25, 0.75, 1] } : undefined, writeUps: what === 'list' ? { intangibles: list, years: 8 } : undefined, years: 3,
      };
      const res = run(input, 1), late = run(input, 3);
      return { own, paid, earns, size, rate, save, list, grows, input, one: res.y.percent!, three: late.y.percent!, cost: earns * paid };
    }, (v) => (what === 'phase' ? v.one < -0.01 && v.three > 0.012 : what === 'list' ? v.one < -0.012 && v.list < 0.45 * v.cost : what === 'savings' || what === 'loan' ? v.one > 0.012 : what === 'growth' ? v.one < -0.01 && v.three > 0.015 : v.one < -0.05) && Math.abs(v.one) < (what === 'loss' ? 0.45 : 0.35) && Math.abs(v.three) < 0.3 && v.save < v.earns);
    const up = (x: number) => `${pct(roundTo(Math.abs(x), 3), 1)} ${verdict(x)}`, says = v.paid < v.own ? 'accretive' : 'dilutive';
    const setup: Partial<Record<Left, string>> = {
      list: `${a} trades at ${mx(v.own)} earnings and pays ${mx(v.paid)} for ${b}, all in new shares. A colleague calls it accretive. The model says that the first year is ${up(v.one)}. The deal puts a customer list worth ${usd(v.list)} on the books, with a life of 8 years.`,
      savings: `${a} trades at ${mx(v.own)} earnings and pays ${mx(v.paid)} for ${b}, all in new shares. A colleague calls it dilutive. The model says that the first year is ${up(v.one)}. The plan has the two companies saving ${usd(v.save)} a year.`,
      loan: `${a} trades at ${mx(v.own)} earnings and pays ${mx(v.paid)} for ${b}. Three quarters of the price is a loan at ${pct(v.rate)}, and the rest is new shares. A colleague looks at the two P/Es and calls it dilutive. The model says that the first year is ${up(v.one)}. The tax rate is 25%.`,
      growth: `${a} trades at ${mx(v.own)} earnings and pays ${mx(v.paid)} for ${b}, all in new shares. A colleague calls it dilutive. The model agrees for the first year, with ${up(v.one)}. By the third year it says ${up(v.three)}. The buyer’s profit stays where it is, the target’s grows ${pct(v.grows)} a year, and there are no savings in the model.`,
      phase: `${a} trades at ${mx(v.own)} earnings and pays ${mx(v.paid)} for ${b}, all in new shares. The plan has the two saving ${usd(v.save)} a year. A colleague adds that to the two profits, after tax, and says ${up(v.three)}. The model gives the same answer for the third year. For the first year it says ${up(v.one)}. Neither company grows by itself.`,
      loss: `${a} trades at ${mx(v.own)} earnings. It pays ${usd(v.cost)} in new shares for ${b}, which lost ${usd(v.earns)} last year. A colleague divides the two, gets -${v.paid}x, and says: “That is lower than ${mx(v.own)}, so it is accretive.” The model says that the first year is ${up(v.one)}.`,
    };
    const right: Partial<Record<Left, Rich>> = {
      list: `Writing off ${usd(v.list)} over 8 years takes ${usd(v.list / 8)} a year from profit before tax. The P/Es know nothing about that.`, savings: `${usd(v.save)} a year is extra profit that neither P/E has in it. It more than makes up for the high price.`,
      loan: `After tax the loan costs ${fine(v.rate * KEEP)}, and new shares cost ${fine(1 / v.own)}. The rule about the P/Es is for deals paid in shares.`, growth: `The price is paid once. After two years the target earns ${usd(v.earns * (1 + v.grows) ** 2)}, so the same price is only ${mx(roundTo(v.cost / (v.earns * (1 + v.grows) ** 2), 1))} earnings.`,
      phase: `Only a quarter of the ${usd(v.save)} is there in the first year. By the third year all of it is, and there the colleague and the model agree.`,
      loss: 'The rule compares what a dollar of price brings in. A loss brings in nothing, and it comes with new shares, so EPS can only fall.',
    };
    const not: Partial<Record<Left, Rich>> = {
      goodwill: 'Goodwill is not written off little by little, so it takes nothing from EPS in a normal year.', tax: 'P/Es use profit after tax on both sides, so the tax rate is in there already.',
      premium: what === 'loss' ? 'It makes the price higher. The mistake here is in the profit.' : `It is part of the ${mx(v.paid)} already.`,
      list: 'Nothing here says that there is one. It would also lower EPS.', savings: what === 'list' ? 'They would raise EPS, and the model came out lower than the rule.' : 'Nothing here says that there are any.',
      loan: 'No loan is used in this deal.', growth: what === 'phase' ? 'Neither company grows here.' : 'It would show in later years. In the first year nothing has grown yet.',
    };
    const wrong: Record<string, Left[]> = { list: ['goodwill', 'savings', 'tax', 'premium'], savings: ['premium', 'goodwill', 'tax', 'growth'], loan: ['premium', 'tax', 'goodwill', 'savings'], growth: ['goodwill', 'tax', 'premium', 'loan'], phase: ['goodwill', 'tax', 'growth', 'premium'], loss: ['premium', 'goodwill', 'tax', 'loan'] };
    return {
      kind: 'choice', prompt: `${setup[what]!} ${rng.pick(['What did the colleague leave out?', 'What explains the difference?'])}`.replace('leave out?', what === 'loss' ? 'miss?' : 'leave out?').replace('What explains the difference?', what === 'loss' ? 'What went wrong?' : 'What explains the difference?'),
      options: options(LEFT_OUT[what], right[what], wrong[what].map((w) => [LEFT_OUT[w], not[w]!])),
      hints: [what === 'phase' ? 'The colleague and the model agree about one year and not about the other. What is different between the two years?' : 'The quick rule knows two numbers: the P/E of the buyer and the P/E it pays. What else is in this deal?', what === 'loss' ? 'What does a P/E below zero mean?' : what === 'phase' ? 'How long does it take until two offices are one?' : `Look for something that ${what === 'list' ? 'takes profit away' : 'adds profit, or makes the money cheaper'}.`],
      solution: solution(`${LEFT_OUT[what]}.`, [step(what === 'loss' ? 'The rule needs two companies that make money.' : what === 'phase' ? 'With all of the savings in it, the colleague’s number is right for a later year.' : `The rule compares ${mx(v.own)} with ${mx(v.paid)}, so it says ${says}.`), step(right[what]!), step(what === 'growth' || what === 'phase' ? `So the model starts at ${up(v.one)} and gets to ${up(v.three)}.` : what === 'loss' ? `So there are more shares and less profit, and the first year is ${up(v.one)}.` : `With that in it, the first year is ${up(v.one)}.`)],
        what === 'phase' ? 'Always say which year you mean, and how much of the savings is in it.' : 'The P/E rule is exact when the whole price is paid in shares, both companies make money, and nothing else changes. Say that when you use it.', what === 'phase' ? `It is ${up(v.three)} once all the savings are there, and ${up(v.one)} in the first year. I would show both years, because people always ask which year I mean.` : what === 'loss' ? 'A company that loses money has no P/E to speak of. We add shares and a loss, so the deal is dilutive until savings cover both.' : `On the P/Es alone I would say ${says}. ${right[what]}`),
      seconds: 60,
    };
  }),

  drill('ma.rules/no-value', 'EPS went up. Who gained?', [2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2);
    const v = draw(rng, (r) => { const own = r.pick([20, 24, 25, 30, 32, 40]), eps = r.pick([1, 2, 2.5, 3, 4]), shares = r.pick([40, 50, 60, 80, 100]), was = r.pick([8, 10, 12, 15]), prem = level === 2 ? 0 : r.pick([0.2, 0.25, 0.5]), fresh = r.pick([5, 6, 8, 10, 12, 15, 20, 25, 30]), price = own * eps, cost = fresh * price, worth = cost / (1 + prem), earns = worth / was, all = shares + fresh; return { own, eps, shares, was, prem, fresh, price, cost, worth, earns, all, mine: shares * eps, value: shares * price, after: (shares * price + worth) / all }; },
      (v) => whole(v.price, v.worth, v.earns, v.after * 100, ((v.mine + v.earns) / v.all) * 100, ((v.value + v.worth) / (v.mine + v.earns)) * 10) && v.fresh / v.shares <= 0.5 && (v.after / v.price - 1 < -0.01 || level === 2) && whole((v.after / v.price) * 1000, ((v.mine + v.earns) / v.all / v.eps) * 1000));
    const r = run({ buyer: { netIncome: v.mine, shares: v.shares, price: v.price }, target: { netIncome: v.earns, shares: 10, price: v.worth / 10 }, offer: { premium: v.prem }, mix: { stock: 1 } }), { eps, percent } = r.y, both = v.value + v.worth, pe = both / r.y.netIncome;
    return {
      kind: 'number', prompt: `${a} earns ${usd(v.mine)} on ${sh(v.shares)} shares, which trade at ${ps(v.price)}. It buys ${b}, which earns ${usd(v.earns)} and is worth ${usd(v.worth)} on the market. ${level === 2 ? 'It pays exactly that' : `It pays ${pct(v.prem)} more than that`}, all in new shares. There are no savings, so the market values the two together at what they were worth apart. ${level === 2 ? 'What happens to EPS, and which P/E does the company trade at afterward?' : 'What happens to EPS, and what happens to the price of a share?'} Write a fall with a minus.`,
      fields: [
        blank('eps', 'Change in EPS', percent!, 'pct', { decimals: 1, traps: [trap(v.earns / v.mine, 'That is how much profit grows. It is shared by more shares now.'), trap((eps - v.eps) / eps, 'You divided by the new number. A change is measured from where it started.')] }),
        ...(level === 2 ? [blank('pe', 'P/E afterward', pe, 'x', { decimals: 1, traps: [trap(v.own, 'That was the buyer alone. The profit it bought trades at a lower P/E.'), trap((v.own + v.was) / 2, 'That is the plain average of the two. Weight them, or divide the whole value by the whole profit.')] })]
          : [blank('price', 'Change in the share price', v.after / v.price - 1, 'pct', { decimals: 1, traps: [trap(percent!, 'That would need the market to pay the buyer’s P/E for the target’s profit as well. It pays what the two were worth.'), trap(0, 'It would stay the same without a premium. Somebody has to pay for that.')] })]),
      ],
      hints: [`The buyer prints ${sh(v.fresh)} new shares. Work out EPS first.`, `Together the two are worth ${usd(both)} and earn ${usd(r.y.netIncome)}, on ${sh(v.all)} shares.`],
      solution: solution(level === 2 ? `EPS is ${way(percent!, 1)}, and the P/E goes from ${mx(v.own)} to ${mx(pe)}. The share price does not move.` : `EPS is ${way(percent!, 1)}, and the share is ${way(v.after / v.price - 1, 1)}.`, [
        step('The new shares.', `${usd(v.cost)} // ${ps(v.price)} = ${sh(v.fresh)}`), step('EPS with the deal, and against the buyer alone.', `(${usd(v.mine)} + ${usd(v.earns)}) // ${sh(v.all)} = ${each(eps)}, ${each(eps)} // ${each(v.eps)} - 1 = ${pct(percent!, 1)}`),
        step('What the two are worth together.', `${usd(v.value)} + ${usd(v.worth)} = ${usd(both)}`), step('For each share.', `${usd(both)} // ${sh(v.all)} = ${ps(v.after)}`),
        level === 2 ? step('The higher EPS and the lower P/E cancel out, so the price is where it was.', `${ps(v.after)} // ${each(eps)} = ${mx(pe)}`) : step(`It was ${ps(v.price)}. The premium went to the target’s holders, and nothing new was made to pay for it.`, `${ps(v.after)} // ${ps(v.price)} - 1 = ${pct(v.after / v.price - 1, 1)}`),
      ], 'EPS can go up in a deal that makes nobody richer. Value comes from savings, or from paying less than something is worth.', level === 2 ? `EPS goes ${way(percent!, 1)}, but only because we bought profit at a lower P/E. The two together trade at ${mx(pe)}, so a share is still worth ${ps(v.price)}. Accretive is a word about earnings per share. It does not say that anybody gained.` : `EPS goes ${way(percent!, 1)}, and each of our shares is worth ${ps(v.after)} instead of ${ps(v.price)}. We gave the target’s holders a premium of ${usd(v.cost - v.worth)} and got no savings for it. So a deal can be accretive and still cost our shareholders money.`),
      seconds: level === 2 ? 110 : 130,
    };
  }),
];
