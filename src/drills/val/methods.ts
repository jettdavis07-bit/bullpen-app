/** The ways to value a company: which one fits, how they sit side by side, and what to do when they disagree. */
import { cap } from '~/core/fmt';
import { footballField } from '~/finance/field';
import { applyMultiple } from '~/finance/multiples';
import { multipleFrom, SHORTCUTS } from '~/finance/returns';
import { annuity, perpetuity } from '~/finance/tvm';
import { a, companyName, drill, fact, facts, options, ps, solution, step, trap, type Draft, type Drill, type Rich, type Rng } from '~/drills/kit';
import { $, ask, blank, clean, draw, num, pct, places, times, whole } from './_kit';

const WAYS = { comps: 'Comparable companies', deals: 'Past deals', dcf: 'DCF', fund: 'Buyout model, worked backward', parts: 'Sum of the parts', assets: 'What the assets would sell for' } as const;
type Way = keyof typeof WAYS;
/** Short cases that point to one method each. */
const CALLS: Record<Way, [call: Rich, why: Rich][]> = {
  comps: [
    ['A fund wants 1% of a listed grocer. Five other grocers are listed.', 'It buys a few shares at the market price, and the market puts a price on five companies like it every day.'],
    ['A restaurant chain plans to list its shares. Eight chains are listed already.', 'New shareholders will hold it next to those eight and compare the multiples.'],
    ['A soap maker needs a first number by noon. Ten soap makers are listed.', 'Ten share prices and ten sets of accounts are public, so this one is quick.'],
  ],
  deals: [
    ['A buyer wants all of a funeral home chain. Three chains like it were sold in the last two years.', 'Those three prices show what it took to get a whole company.'],
    ['An owner asks what a buyer would pay for all of his bottling plants. Four bottlers changed hands last year.', 'He is selling everything, and four buyers have just shown what they pay for that.'],
    ['A board asks if a bid for the whole bakery group is fair. Two rival groups were bought this spring.', 'The board will hold the bid against what the owners of those two groups got.'],
  ],
  dcf: [
    ['A toll road earns money for 30 more years under a contract, and then the state takes it back.', 'The contract says when the cash starts and when it stops, and a DCF can follow it year by year.'],
    ['A wind farm has sold all its power at a fixed price for the next 20 years.', 'The price is fixed, and people have measured how much the wind blows in an average year. So each year can be written down.'],
    ['A water pipeline has 25 years of signed contracts. No pipeline like it is listed or has been sold.', 'There is nobody to compare it with, and its cash is known. That is the best case for a DCF.'],
  ],
  fund: [
    ['A fund needs 20% a year and asks how much it can pay.', 'Start from what it can sell for in five years, and divide by what its money has to grow to.'],
    ['You want to know up to what price a buyer that borrows half the money still earns its return.', 'Only a buyout model has the debt and the wanted return in it.'],
  ],
  parts: [
    ['One company owns a candy maker and a chain of hospitals.', 'No peer does both. Candy makers and hospitals each have peers of their own.'],
    ['A group makes half its profit by insuring homes and half by selling cement.', 'The two need different measures, so value each one apart and add them.'],
  ],
  assets: [
    ['A shipyard is closing for good, and its docks and cranes will be sold.', 'It has no future cash to count. What is left is what people pay for the things it owns.'],
    ['A bankrupt chain of shoe stores has found nobody who wants to keep it open.', 'Without a business to run, the stock, the leases and the shelves are all there is.'],
  ],
};

interface Case { ask: Rich; right: [Rich, Rich]; wrong: [Rich, Rich][]; steps: { say: Rich; math?: string }[]; rule: Rich; say: Rich }
/** Cases with enough in them to choose a method and say why the others do not fit. */
const CASES: ((rng: Rng, name: string) => Case)[] = [
  (rng) => {
    const sales = rng.step(40, 120, 10), loss = rng.step(10, 30, 5), m = rng.pick([8, 10, 12]), margin = rng.pick([0.2, 0.25]);
    return {
      ask: `A company sells software by subscription. Sales grew ${pct(rng.step(0.4, 0.8, 0.1))} last year to ${$(sales)}, and it lost ${$(loss)}, because it spends so much to win customers. Where do you start?`,
      right: ['A multiple of revenue, from listed software companies that grow about as fast', 'Revenue is the only line that says something yet. Then ask what margin it could reach one day.'],
      wrong: [['A P/E from the same companies', 'There are no earnings to put it on. A multiple of a loss means nothing.'], ['Book value, because that number is above zero', 'What it has is customers and code, and most of that is not on the balance sheet.'], ['Say it is worth nothing until it makes a profit', 'Companies like this are bought and sold all the same. Buyers pay for the profit they expect.']],
      steps: [{ say: `Put the peers’ multiple on its revenue. Say it is ${times(m)}.`, math: `${times(m)} * ${$(sales)} = ${$(m * sales)}` }, { say: `Then test it. Suppose the margin reaches ${pct(margin)} one day. On today’s sales, that price would be ${times(m / margin)} EBITDA, so the buyer is counting on a lot of growth.`, math: `${$(m * sales)} / (${pct(margin)} * ${$(sales)}) = ${times(m / margin)}` }],
      rule: 'With no profit, value the revenue, and say out loud which margin you are counting on.', say: 'First I would ask why it loses money. If it spends to grow, I would use a multiple of revenue from peers that grow about as fast, and check what margin that price needs.',
    };
  },
  (rng) => {
    const years = rng.int(6, 12), cash = rng.step(30, 80, 10), m = rng.pick([6, 7, 8]), v = annuity(cash, 0.1, years), forever = perpetuity(cash, 0.1);
    return {
      ask: `A gold mine has ore for ${years} more years and then closes. It brings in about ${$(cash)} of cash a year. Listed miners have ore for 20 to 30 years and trade at ${times(m)} EBITDA. How do you value it?`,
      right: [`A DCF over ${years} years, with nothing after that`, 'The cash stops when the ore does, and a DCF can stop with it.'],
      wrong: [[`The ${times(m)} of the listed miners`, `That price pays for 20 years of digging or more. This mine has ${years}.`], ['A DCF with a terminal value, like any other', 'A terminal value says that the cash goes on forever. This mine closes.'], ['What it stands at on the balance sheet', 'The books show what it cost to dig the shafts. They do not know the price of gold.']],
      steps: [{ say: `At a rate of 10%, ${$(cash)} a year for ${years} years is worth about ${$(Math.round(v))} today.` }, { say: 'The same cash forever would be worth much more, and that is the mistake a terminal value makes here.', math: `${$(cash)} / 10% = ${$(forever)}` }],
      rule: 'When a business has an end date, the valuation needs one too.', say: `I would run a DCF for the ${years} years of ore and stop there, with the cost of closing the mine in the last year. A multiple from miners with far more ore would be too high.`,
    };
  },
  (rng) => {
    const book = rng.step(400, 1600, 100), [roe, pb] = rng.pick([[0.08, 0.8], [0.1, 1], [0.12, 1.2], [0.14, 1.5]] as const);
    return {
      ask: `A regional bank has ${$(book)} of equity on its balance sheet and earns ${pct(roe)} on it. Listed banks that earn about the same trade at ${times(pb)} book value. Which measure do you use?`,
      right: ['Price to book, next to its return on equity', 'A bank’s equity is the money its shareholders have at work, and the return says how well it works.'],
      wrong: [['EV/EBITDA, like any other company', 'Interest is what a bank sells and what it pays. EBITDA leaves it out, so it says nothing about a bank.'], ['EV/revenue', 'A bank has no useful enterprise value. Its deposits are debt, and they are also what it works with.'], ['A DCF of its cash flow before interest', 'For a bank, interest is the business. Cash flow before interest leaves out what it does.']],
      steps: [{ say: 'Price to book gives the value of the shares straight away.', math: `${times(pb)} * ${$(book)} = ${$(pb * book)}` }, { say: 'There is no net debt to take off. Borrowing is how a bank does its work.' }],
      rule: 'For a bank, look at price to book and return on equity together.', say: `I would use price to book. Banks that earn ${pct(roe)} on equity trade at ${times(pb)}, so about ${$(pb * book)}, and then I would look at the quality of its loans.`,
    };
  },
  (rng, name) => {
    const price = rng.step(20, 60, 5), premium = rng.pick([0.2, 0.3, 0.4]);
    return {
      ask: `Your client wants to buy all of ${name}, which is listed at ${ps(price)} a share. You have the listed peers on the page. What has to go next to them?`,
      right: ['What buyers paid for whole companies like it', 'Those prices show what it takes to get every share, and that is what your client has to do.'],
      wrong: [['Analysts’ price targets', 'They say where the shares might trade in a year. They do not say what all of them would cost.'], ['The highest price of the last 52 weeks, and nothing else', 'Show it, because sellers remember it. But it was the price of a few shares on one day.'], ['Nothing, the peers are enough', 'Peers show what a few shares cost. Owners want more than that before they give up the whole company.']],
      steps: [{ say: `Suppose buyers in past deals paid ${pct(premium)} more than the last share price. Here that would be:`, math: `${ps(price)} * (1 + ${pct(premium)}) = ${ps(price * (1 + premium))}` }, { say: 'The peers alone would leave that out, and your client would go in with an offer that the board turns down.' }],
      rule: 'Peers price a few shares. Past deals price the whole company.', say: 'I would add past deals, because they include the premium it takes to get a whole company. I would show the 52-week range too, as background.',
    };
  },
  (rng) => {
    const v = draw(rng, (r) => ({ one: r.step(40, 120, 10), two: r.step(40, 120, 10), m1: r.pick([7, 8, 9]), m2: r.pick([13, 14, 15]) }), (v) => Math.abs(v.one - v.two) >= 30), right = v.one * v.m1 + v.two * v.m2, avg = ((v.m1 + v.m2) / 2) * (v.one + v.two);
    return {
      ask: `A listed group makes ${$(v.one)} of EBITDA from funeral homes, where peers trade at ${times(v.m1)}, and ${$(v.two)} from video games, where peers trade at ${times(v.m2)}. How do you value the group?`,
      right: ['Each business on its own peers, then add the two', 'Each half has companies just like it. The group has none.'],
      wrong: [['The average of the two multiples, on all of its EBITDA', `That treats the two as if they were the same size. It gives ${$(avg)}, and the parts add up to ${$(right)}.`], [`The multiple of the ${v.one > v.two ? 'funeral homes' : 'video games'}, because that is the larger half`, `The other half is then valued on companies it has nothing in common with. That is ${$(Math.min(v.one, v.two))} of EBITDA.`], ['A DCF only, because no peer does both', 'You are not stuck. Each half has peers of its own.']],
      steps: [{ say: 'Value each one on its own peers and add them.', math: `${times(v.m1)} * ${$(v.one)} + ${times(v.m2)} * ${$(v.two)} = ${$(right)}` }, { say: 'Then take off what the head office costs, on some multiple, and take off net debt.' }],
      rule: 'Two different businesses need two sets of peers.', say: `Funeral homes at ${times(v.m1)} and video games at ${times(v.m2)} give ${$(right)} together, before head office costs and net debt.`,
    };
  },
  (rng, name) => {
    const [rate, about] = rng.pick([[0.2, 2.5], [0.25, 3]] as const), exact = multipleFrom(rate, 5);
    return {
      ask: `A buyout fund wants to earn ${pct(rate)} a year for five years. It asks how much it can pay for ${name}. What do you build?`,
      right: ['A buyout model, worked backward from the sale in five years', 'What the shares fetch at the sale, divided by what the fund’s money has to grow to, is the most it can put in.'],
      wrong: [['A DCF at the company’s WACC', `That gives the value to investors who are happy with the WACC. This fund wants ${pct(rate)}.`], ['The peers’ median plus 30%', 'That is what a seller may ask for. It does not say what the fund earns at that price.'], ['Past deals, and pay as much as the highest', 'Somebody paid that once, with other debt and other plans. It does not say what this fund earns.']],
      steps: [{ say: `At ${pct(rate)} a year, money has to grow to about ${times(about)} in five years.`, math: `(1 + ${pct(rate)})^5 = ${num(exact)}` }, { say: `So take what the shares would fetch at the sale, divide by about ${num(about)}, and add the debt it can borrow today. That is the most it can pay.` }],
      rule: 'A fund’s price starts from its return and works backward.', say: `I would start from the sale in year five, take off the debt, and divide by about ${num(about)}, because that is ${pct(rate)} a year. Adding today’s debt gives the most it can pay.`,
    };
  },
  (rng) => {
    const v = draw(rng, (r) => ({ noi: r.step(20, 90, 2), cap: r.pick([0.045, 0.05, 0.055, 0.06, 0.065]) }), (v) => clean(10, v.noi / v.cap)), value = v.noi / v.cap;
    return {
      ask: `A company owns apartment buildings and rents them out. They bring in ${$(v.noi)} a year after running costs, and buildings like them sell at a cap rate of ${pct(v.cap)}. How do you value it?`,
      right: ['Rent after running costs, divided by the cap rate, less its debt', 'That is what the buildings would sell for, and they are nearly all it has.'],
      wrong: [['A P/E', 'Depreciation on the buildings pulls net income far down, while many buildings keep their value.'], ['What the buildings stand at on the balance sheet', 'That is what they cost, less depreciation. What they would sell for can be far from it.'], ['Rent after running costs, times the cap rate', `A cap rate is a year of income as a share of the price, so you divide by it. Times ${pct(v.cap)} would make the buildings worth ${$(v.noi * v.cap)}.`]],
      steps: [{ say: 'Divide the income of the buildings by the cap rate.', math: `${$(v.noi)} / ${pct(v.cap)} = ${$(value)}` }, { say: 'Take off its debt to get to the shares.' }],
      rule: 'For a company that owns buildings, value the buildings.', say: `${$(v.noi)} at ${a(pct(v.cap))} cap rate is ${$(value)} of buildings. Less debt, that is the net asset value, and I would check it against a multiple of FFO.`,
    };
  },
  (rng) => {
    const stock = rng.step(100, 400, 50), cents = rng.pick([0.7, 0.8, 0.9]);
    return {
      ask: `A chain of department stores is closing for good. Its shelves hold goods that cost ${$(stock)}. The lenders ask what they will get back. How do you value it?`,
      right: ['What each thing it owns would fetch in a quick sale, less the cost of closing', 'There is no business left to value, only things to sell.'],
      wrong: [['EV/EBITDA from other store chains', 'Those will be open next year. This one will not.'], ['A DCF', 'A DCF counts the cash a business earns over the years. This one stops now.'], ['What it all stands at on the balance sheet', 'The books assume a store that stays open. In a closing sale the goods bring in less, and shelves and computers next to nothing.']],
      steps: [{ say: `Go through what it owns, line by line, and ask what it brings in a hurry. Goods might fetch ${num(cents * 100)} cents for each dollar they cost.`, math: `${$(stock)} * ${pct(cents)} = ${$(stock * cents)}` }, { say: 'Take off wages, rent and advisers for the months of the sale. Then the lenders are paid in order, the ones with collateral first.' }],
      rule: 'A company that is closing is worth what its things sell for.', say: `I would go down the balance sheet and mark each line at what it brings in a quick sale. Goods that cost ${$(stock)} might bring ${$(stock * cents)}. Then I take off the cost of closing.`,
    };
  },
];

/** Three methods that share a stretch, and what the shares did over the last year. All per share. */
interface Bars { peers: [number, number]; deals: [number, number]; dcf: [number, number]; year: [number, number]; price: number }
const KEYS = ['peers', 'deals', 'dcf'] as const, SAYS = { peers: 'the peers', deals: 'the past deals', dcf: 'the DCF' } as const;
const barsOf = (rng: Rng, ok: (b: Bars) => boolean = () => true): Bars => draw(rng, (r) => {
  const at = r.int(24, 48), deal = at + r.int(2, 7), dcf = at + r.int(-2, 6), price = Math.round(at * r.float(0.8, 0.98));
  return { peers: [at, at + r.int(7, 11)], deals: [deal, deal + r.int(7, 13)], dcf: [dcf, dcf + r.int(8, 14)], price, year: [Math.round(price * r.float(0.7, 0.85)), Math.round(price * r.float(1.05, 1.25))] } satisfies Bars;
}, (b) => { const low = Math.max(...KEYS.map((k) => b[k][0])), high = Math.min(...KEYS.map((k) => b[k][1])); return high - low >= 2 && high - low <= 7 && new Set(KEYS.map((k) => b[k][0])).size === 3 && new Set(KEYS.map((k) => b[k][1])).size === 3 && b.year[1] < high && b.price < low && ok(b); });
const fieldOf = (b: Bars, weights: Record<(typeof KEYS)[number], number> = { peers: 1, deals: 1, dcf: 1 }) => footballField([
  { label: 'Last 52 weeks', name: 'the last 52 weeks', low: b.year[0], high: b.year[1], weight: 0 }, { label: 'Peers', name: 'the peers', low: b.peers[0], high: b.peers[1], weight: weights.peers },
  { label: 'Past deals', name: 'the past deals', low: b.deals[0], high: b.deals[1], weight: weights.deals }, { label: 'DCF', name: 'the DCF', low: b.dcf[0], high: b.dcf[1], weight: weights.dcf },
], { against: { value: b.price, label: 'Today’s price' } });
const NOT_A_METHOD = 'You counted the 52-week range. It shows what the shares traded at, and it is not a way to value the company.';

/** The lines of a DCF next to something to hold them against. One of them is out of line. */
interface Check { line: string; /** The odd one, in a spoken sentence. */ said: string; yours: string; next: string; fine: Rich; off: { yours: string; why: Rich; steps: { say: Rich; math?: string }[]; fix: Rich } }
const checksOf = (rng: Rng): Check[] => {
  const wacc = rng.pick([0.085, 0.09, 0.095, 0.1]), g = rng.pick([0.02, 0.025, 0.03]), low = wacc - 0.03, high = rng.pick([0.045, 0.05, 0.055]), margin = rng.step(0.12, 0.2, 0.01), up = Math.round(margin * rng.float(1.6, 1.9) * 100) / 100, grow = rng.pick([0.03, 0.04, 0.05]), fast = rng.pick([0.12, 0.14, 0.15]), capex = rng.pick([1, 1.05, 1.1]), thin = rng.pick([0.4, 0.5, 0.6]);
  const forever = (k: number, x: number): string => `1 / (${pct(k)} - ${pct(x)}) = ${times(1 / (k - x))}`;
  return [
    { line: 'WACC', said: `the WACC, which is ${pct(low)}`, yours: pct(wacc), next: `The peers use ${pct(wacc)}`, fine: `${pct(wacc)} is what the peers use too, so it cannot explain a gap to the peers.`, off: { yours: pct(low), why: `A company in the same business carries about the same risk. ${pct(low)} makes every future dollar worth more than the market thinks.`, steps: [{ say: 'In the terminal value, each $1 of cash flow in the year after the forecast counts for:', math: forever(low, g) }, { say: `At the ${pct(wacc)} the peers use, it would be:`, math: forever(wacc, g) }], fix: `use a WACC near ${pct(wacc)}` } },
    { line: 'Growth after the last year, forever', said: `the growth after the last year, which is ${pct(high)} forever`, yours: pct(g), next: 'The economy grows about 4% a year, with inflation', fine: `${pct(g)} is slower than the economy, and a company can keep that up.`, off: { yours: pct(high), why: `Nobody outgrows the economy forever. At ${pct(high)} a year this company would one day be larger than the whole economy.`, steps: [{ say: 'In the terminal value, each $1 of cash flow in the year after the forecast counts for:', math: forever(wacc, high) }, { say: `At a growth rate of ${pct(g)}, it would be:`, math: forever(wacc, g) }], fix: `bring the long-run growth down to ${pct(g)} or so` } },
    { line: 'EBITDA margin in year five', said: `the EBITDA margin in year five, which is ${pct(up)}`, yours: pct(margin + 0.01), next: `${pct(margin)} today`, fine: `One point more in five years is a modest plan. It does not explain a gap this wide.`, off: { yours: pct(up), why: `The plan goes from ${pct(margin)} to ${pct(up)} in five years. Ask what would have to change, and whether any peer has ever done it.`, steps: [{ say: 'On the same sales, the plan makes this many times the EBITDA of today:', math: `${pct(up)} / ${pct(margin)} = ${times(up / margin)}` }, { say: 'The peers are priced on the margins they have now, so this one line can open the whole gap.' }], fix: `hold the margin near ${pct(margin)} until somebody can explain the rest` } },
    { line: 'Sales growth, next five years', said: `the sales growth, which is ${pct(fast)} a year`, yours: `${pct(grow)} a year`, next: `${pct(grow)} a year, last five years`, fine: `It goes on as it did for the last five years. That is a careful guess.`, off: { yours: `${pct(fast)} a year`, why: `It grew ${pct(grow)} a year until now, and the plan says ${pct(fast)}. Somebody has to say which customers that comes from.`, steps: [{ say: `Five years at ${pct(fast)} makes sales this many times as large:`, math: `(1 + ${pct(fast)})^5 = ${num((1 + fast) ** 5)}` }, { say: `At the old pace of ${pct(grow)} it would be:`, math: `(1 + ${pct(grow)})^5 = ${num((1 + grow) ** 5)}` }], fix: `start from the ${pct(grow)} it has shown, and ask for proof of anything above that` } },
    { line: 'Capex in the last year, against D&A', said: `the capex in the last year, which is ${pct(thin)} of D&A`, yours: pct(capex), next: `${pct(capex)} today`, fine: 'It replaces what wears out, this year and in the last year of the plan.', off: { yours: pct(thin), why: `The last year stands for every year after it. At ${pct(thin)} of D&A, what it owns wears out faster than it is replaced, and the plan still has it growing.`, steps: [{ say: `For each $100 of D&A it spends ${ps(thin * 100)} on new equipment, forever. Today it spends ${ps(capex * 100)}.`, math: `${ps(capex * 100)} - ${ps(thin * 100)} = ${ps((capex - thin) * 100)}` }, { say: 'That difference counts as free cash flow in the last year, and the terminal value multiplies it.' }], fix: 'set capex in the last year to at least D&A' } },
  ];
};

export const drills: Drill[] = [
  drill('val.methods/which', 'Choose the right method', [1, 2], (rng, level): Draft => {
    if (level === 1) {
      const keys = rng.some(Object.keys(WAYS) as Way[], 4), rest = (Object.keys(WAYS) as Way[]).filter((k) => !keys.includes(k)), picked = keys.map((k) => ({ k, call: rng.pick(CALLS[k]) }));
      return {
        kind: 'match', prompt: `${rng.pick(['On Monday', 'On Tuesday', 'On Wednesday', 'On Thursday', 'On Friday'])} ${rng.pick(['four questions land on your desk', 'four clients call', 'your boss hands you four cases'])}. Which method would you lean on first for each?`,
        pairs: picked.map(({ k, call }) => ({ left: call[0], right: WAYS[k] })), extra: [WAYS[rest[0]]],
        hints: ['Ask what each case has that the others do not: listed rivals, whole companies that were sold, a contract with an end date, a wanted return.', 'A few shares point to listed companies. All of the shares point to past deals.'],
        solution: solution('Start from what you know about each case.', picked.map(({ k, call }) => step(`**${WAYS[k]}.** ${call[0]} ${call[1]}`)), 'Use the method that has the best facts behind it, and check it with a second one.', 'I start with whatever has the best evidence. Listed rivals point to comps, sold rivals to past deals, and a long contract to a DCF. Then I check it with a second method.'),
        seconds: 60,
      };
    }
    const c = rng.pick(CASES)(rng, companyName(rng));
    return { kind: 'choice', prompt: c.ask, options: options(c.right[0], c.right[1], c.wrong), hints: ['What does this company have that you can measure? And what would the others need that is missing here?', 'Go through the four one at a time and ask what number it would start from.'], solution: solution(`${cap(c.right[0])}.`, c.steps.map((s) => step(s.say, s.math)), c.rule, c.say), seconds: 50 };
  }),

  drill('val.methods/read-field', 'Read a football field', [1, 2, 3], (rng, level): Draft => {
    const name = companyName(rng);
    if (level === 1) {
      const b = barsOf(rng), f = fieldOf(b), o = f.overlap!, with52 = Math.min(o.high, b.year[1]), lows = KEYS.map((k) => b[k][0]), highs = KEYS.map((k) => b[k][1]), last = KEYS.find((k) => b[k][0] === o.low)!, first = KEYS.find((k) => b[k][1] === o.high)!;
      return {
        kind: 'number', prompt: `${rng.pick([`This is the football field for ${name}, per share.`, `Your team has valued ${name} in three ways, per share.`])} Where do all three methods agree?`, show: [{ type: 'chart', chart: f.chart }],
        fields: [
          blank('low', 'From', o.low, 'ps', { traps: [trap(Math.min(...lows), 'That is where the first bar starts. The other two are not there yet.'), trap(b.year[0], NOT_A_METHOD), trap([...lows].sort((p, q) => p - q)[1], 'Two of the three cover that price. The third starts higher.'), trap((lows[0] + lows[1] + lows[2]) / 3, 'That is the average of the low ends. Look for the stretch that all three bars cover.')] }),
          blank('high', 'To', o.high, 'ps', { traps: [trap(Math.max(...highs), 'That is where the last bar ends. The other two have stopped before that.'), trap(with52, NOT_A_METHOD), trap([...highs].sort((p, q) => p - q)[1], 'Two of the three cover that price. The third has stopped already.'), trap((highs[0] + highs[1] + highs[2]) / 3, 'That is the average of the high ends. Look for the stretch that all three bars cover.')] }),
        ],
        hints: ['Slide a ruler from left to right. Where does it start to touch all three bars, and where does it stop?', 'The start is the highest of the three low ends. The end is the lowest of the three high ends.'],
        solution: solution(`From ${ps(o.low)} to ${ps(o.high)}.`, [
          step(`The last of the three to start is ${SAYS[last]}, at ${ps(o.low)}. Below that, at least one method says the price is too low.`), step(`The first to stop is ${SAYS[first]}, at ${ps(o.high)}. Above that, at least one method says it is too high.`),
          step(`The 52-week range shows what the shares traded at, ${ps(b.year[0])} to ${ps(b.year[1])}. It is there to compare with, so it does not count.`),
        ], 'The methods agree between the highest low end and the lowest high end.', `All three methods cover ${ps(o.low)} to ${ps(o.high)}, so I would start there. The shares are at ${ps(b.price)}, below all of that, and I would want to know why.`),
        seconds: 40,
      };
    }
    if (level === 2) {
      const top = rng.pick(KEYS), weights = { peers: 1, deals: 1, dcf: 1, [top]: 2 } as Record<(typeof KEYS)[number], number>, b = barsOf(rng, (b) => { const f = fieldOf(b, weights); return clean(0.25, f.point) && Math.abs(f.point - fieldOf(b).point) >= 0.25 && f.premium! < 0.6; }), f = fieldOf(b, weights), mids = KEYS.map((k) => (b[k][0] + b[k][1]) / 2), even = fieldOf(b).point, others = KEYS.filter((k) => k !== top);
      const why = { peers: 'Nine companies just like it are listed, so you count the peers twice as much as each of the other two.', deals: 'Your client wants to buy all of it, so you count the past deals twice as much as each of the other two.', dcf: 'Most of its sales are under contract for ten years, so you count the DCF twice as much as each of the other two.' }[top];
      return {
        kind: 'number', prompt: `This is the football field for ${name}, per share. ${why} What one price does that give, and how far is it above today’s ${ps(b.price)}?`, show: [{ type: 'chart', chart: f.chart }],
        fields: [
          blank('point', 'One price, from the middles of the bars', f.point, 'ps', { traps: [trap(even, 'That counts all three the same. One of them counts double here.'), trap((f.overlap!.low + f.overlap!.high) / 2, 'That is the middle of the stretch where they agree. Weigh the three middles instead.'), trap((mids[0] + mids[1] + mids[2] + (b.year[0] + b.year[1]) / 2) / 4, NOT_A_METHOD)] }),
          blank('premium', 'Above today’s price', f.premium!, 'pct', { decimals: 1, traps: [trap(1 - b.price / f.point, 'You divided by the new price. A premium is measured on today’s price.'), trap(even / b.price - 1, 'That is with all three counted the same.')] }),
        ],
        hints: ['Take the middle of each bar first. One of them counts for a half, the other two for a quarter each.', `The middles are ${KEYS.map((k, i) => `${ps(mids[i])} for ${SAYS[k]}`).join(', ')}.`],
        solution: solution(`${ps(f.point)} a share, which is ${pct(Math.round(f.premium! * 1000) / 1000)} above today.`, [
          step(`The middles are ${KEYS.map((k, i) => `${ps(mids[i])} for ${SAYS[k]}`).join(', ')}.`),
          step(`Twice as much as each of the others means a half, and a quarter for the other two.`, `50% * ${ps(mids[KEYS.indexOf(top)])} + 25% * ${ps(mids[KEYS.indexOf(others[0])])} + 25% * ${ps(mids[KEYS.indexOf(others[1])])} = ${ps(f.point)}`),
          step('Hold it against today’s price.', `${ps(f.point)} / ${ps(b.price)} - 1 = ${pct(Math.round(f.premium! * 1000) / 1000)}`),
        ], 'Weights are an opinion. Say why you chose them, and show the range next to the number.', `I give ${SAYS[top]} half of the weight, and that gives ${ps(f.point)}. With equal weights it would be ${ps(even)}, ${Math.abs(f.point / even - 1) < 0.02 ? 'so the weights hardly change the answer' : 'so I would have to defend the weights'}. I would show the range as well.`),
        seconds: 80,
      };
    }
    const v = draw(rng, (r) => ({ b: barsOf(r), shares: r.step(20, 100, 5), debt: r.step(100, 900, 50), e: r.step(60, 400, 10) }), (v) => { const o = fieldOf(v.b).overlap!, m = (o.high * v.shares + v.debt) / v.e; return clean(0.5, m) && m >= 7 && m <= 14 && v.debt / v.e <= 4 && v.b.price <= o.low * 0.92; }), { b } = v, f = fieldOf(b), o = f.overlap!, ev = o.high * v.shares + v.debt;
    return {
      kind: 'number', prompt: `The board of ${name} has this football field in front of it, per share. The shares are at ${ps(b.price)}. Take the stretch where all three methods agree. What premium does it stand for at each end, and what multiple of EBITDA is the high end?`,
      show: [{ type: 'chart', chart: f.chart }, facts([fact('Diluted shares', v.shares, 'shares', 0), fact('Net debt', v.debt, 'usdm', 0), fact('EBITDA, last twelve months', v.e, 'usdm', 0)])],
      fields: [
        blank('low', 'Premium at the low end', o.low / b.price - 1, 'pct', { decimals: 1, traps: [trap(1 - b.price / o.low, 'You divided by the new price. A premium is measured on today’s price.'), trap(Math.min(b.peers[0], b.deals[0], b.dcf[0]) / b.price - 1, 'You started from the lowest bar. All three agree only from the highest of the low ends.')] }),
        blank('high', 'Premium at the high end', o.high / b.price - 1, 'pct', { decimals: 1, traps: [trap(1 - b.price / o.high, 'You divided by the new price. A premium is measured on today’s price.'), trap(Math.max(b.peers[1], b.deals[1], b.dcf[1]) / b.price - 1, 'You went to the end of the highest bar. All three agree only up to the lowest of the high ends.'), trap(b.year[1] / b.price - 1, NOT_A_METHOD)] }),
        blank('m', 'EV/EBITDA at the high end', ev / v.e, 'x', { traps: [trap((o.high * v.shares) / v.e, 'That is only the shares over EBITDA. A buyer of the whole company takes on the net debt too.'), trap((o.high * v.shares - v.debt) / v.e, 'Going up from the shares to the business, net debt goes on.')] }),
      ],
      hints: ['First find the stretch: the highest of the three low ends, and the lowest of the three high ends.', `All three agree from ${ps(o.low)} to ${ps(o.high)}.`],
      solution: solution(`${pct(Math.round((o.low / b.price - 1) * 1000) / 1000)} to ${pct(Math.round((o.high / b.price - 1) * 1000) / 1000)} above today, and ${times(ev / v.e)} at the top.`, [
        step(`All three agree from ${ps(o.low)} to ${ps(o.high)}. The 52-week range is not a method, so it does not count.`),
        step('Low end, against today’s price.', `${ps(o.low)} / ${ps(b.price)} - 1 = ${pct(Math.round((o.low / b.price - 1) * 1000) / 1000)}`), step('High end, the same way.', `${ps(o.high)} / ${ps(b.price)} - 1 = ${pct(Math.round((o.high / b.price - 1) * 1000) / 1000)}`),
        step('From the high end up to the whole business, over EBITDA.', `(${ps(o.high)} * ${v.shares}m + ${$(v.debt)}) / ${$(v.e)} = ${times(ev / v.e)}`),
      ], 'A price per share means more to a board as a premium and as a multiple.', `The three methods agree on ${ps(o.low)} to ${ps(o.high)}. That is ${pct(Math.round((o.low / b.price - 1) * 100) / 100)} to ${pct(Math.round((o.high / b.price - 1) * 100) / 100)} above today, and the top end is ${times(ev / v.e)} EBITDA.`),
      seconds: 130,
    };
  }),

  drill('val.methods/build-field', 'Build a football field', [2, 3], (rng, level): Draft => {
    const hard = level === 3, name = companyName(rng);
    const v = draw(rng, (r) => { const e = r.step(80, 300, 10), m = r.step(7, 11, 0.5); return { e, next: hard ? Math.round((e * (1 + r.pick([0.05, 0.08, 0.1]))) / 10) * 10 : e, peers: [m, m + r.pick([1.5, 2])], deals: [m + r.pick([1, 1.5]), m + r.pick([3, 3.5, 4])], dcf: [Math.round((e * (m + r.float(0.2, 1.4))) / 50) * 50, Math.round((e * (m + r.float(2, 3.4))) / 50) * 50], debt: r.step(100, 900, 50), shares: r.pick([20, 25, 40, 50, 80, 100]) }; }, (v) => {
      const each = (ev: number): number => (ev - v.debt) / v.shares, bars = [v.peers.map((m) => m * v.next), ...(hard ? [v.deals.map((m) => m * v.e)] : []), v.dcf].map((b) => b.map(each)), low = Math.max(...bars.map((b) => b[0])), high = Math.min(...bars.map((b) => b[1]));
      return (!hard || v.next > v.e) && whole(...v.peers.map((m) => m * v.next), ...v.deals.map((m) => m * v.e)) && clean(0.25, ...bars.flat()) && bars.every((b) => b[0] >= 8 && b[1] <= 120 && b[1] - b[0] >= 2) && high - low >= 1.5 && v.debt <= v.e * 4;
    });
    const claims = { debt: v.debt }, stack = { basicShares: v.shares }, peers = applyMultiple('ebitda', v.next, { low: v.peers[0], high: v.peers[1] }, { claims, stack }), deals = applyMultiple('ebitda', v.e, { low: v.deals[0], high: v.deals[1] }, { claims, stack }), dcf = v.dcf.map((ev) => (ev - v.debt) / v.shares);
    const f = footballField([{ label: 'Peers', low: peers.low.price!, high: peers.high.price! }, ...(hard ? [{ label: 'Past deals', low: deals.low.price!, high: deals.high.price! }] : []), { label: 'DCF', low: dcf[0], high: dcf[1] }]), o = f.overlap!, n = hard ? 'three' : 'two';
    const per = (ev: number, price: number) => ask(price, 'ps', { traps: [trap(ev / v.shares, 'You divided the whole business by the shares. Net debt comes off first.'), trap((ev + v.debt) / v.shares, 'Coming down from the business to the shares, net debt comes off.')] });
    const evs = (r: typeof peers, wrong: number, note: string) => [r.low, r.high].map((x) => ask(x.ev, 'usdm', { decimals: 0, traps: [trap(x.multiple * wrong, note)] }));
    const lows = f.rows.map((r) => r.low), highs = f.rows.map((r) => r.high);
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, head: ['', 'Low', 'High'],
      prompt: hard ? `Turn three valuations of ${name} into prices per share, and find where they agree. The peers’ multiples are on next year’s EBITDA. The past deals are on the last twelve months.` : `Turn two valuations of ${name} into prices per share, and find where they agree.`,
      show: [facts([fact(hard ? 'EBITDA, last twelve months' : 'EBITDA', v.e, 'usdm', 0), ...(hard ? [fact('EBITDA, next year', v.next, 'usdm', 0)] : []), fact('Net debt', v.debt, 'usdm', 0), fact('Diluted shares', v.shares, 'shares', 0)])],
      rows: [
        { label: 'Peers, EV/EBITDA', cells: v.peers.map((m) => ({ given: m, unit: 'x' as const, decimals: 1 })) },
        { label: 'Peers, whole business', cells: evs(peers, v.e, 'The peers’ multiples are on next year’s EBITDA, so use next year’s here too.') },
        { label: 'Peers, per share', cells: [per(peers.low.ev, peers.low.price!), per(peers.high.ev, peers.high.price!)] },
        ...(hard ? [
          { label: 'Past deals, EV/EBITDA', cells: v.deals.map((m) => ({ given: m, unit: 'x' as const, decimals: 1 })) },
          { label: 'Past deals, whole business', cells: evs(deals, v.next, 'The past deals are on the last twelve months, so use the last twelve months here too.') },
          { label: 'Past deals, per share', cells: [per(deals.low.ev, deals.low.price!), per(deals.high.ev, deals.high.price!)] },
        ] : []),
        { label: 'DCF, whole business', cells: [...v.dcf] },
        { label: 'DCF, per share', cells: v.dcf.map((ev, i) => per(ev, dcf[i])) },
        { label: hard ? 'All three agree' : 'Both agree', total: true, cells: [
          ask(o.low, 'ps', { traps: [trap(Math.min(...lows), 'That is where the first bar starts. They agree only from where the last one starts.'), trap(lows.reduce((s, x) => s + x, 0) / lows.length, 'That is an average. They agree only from where the last bar starts.')] }),
          ask(o.high, 'ps', { traps: [trap(Math.max(...highs), 'That is where the last bar ends. They agree only up to where the first one ends.'), trap(highs.reduce((s, x) => s + x, 0) / highs.length, 'That is an average. They agree only up to where the first bar ends.')] }),
        ] },
      ],
      hints: ['An EBITDA multiple and a DCF both give the whole business. Take off net debt, then divide by the shares.', `The peers give ${ps(peers.low.price!)} to ${ps(peers.high.price!)} a share.`],
      solution: solution(`The ${n} agree from ${ps(o.low)} to ${ps(o.high)} a share.`, [
        step(`Peers${hard ? ', on next year’s EBITDA' : ''}. Low end: multiple times EBITDA, less net debt, over the shares.`, `(${times(v.peers[0])} * ${$(v.next)} - ${$(v.debt)}) / ${v.shares}m = ${ps(peers.low.price!)}`), step('High end.', `(${times(v.peers[1])} * ${$(v.next)} - ${$(v.debt)}) / ${v.shares}m = ${ps(peers.high.price!)}`),
        ...(hard ? [step('Past deals, on the last twelve months. Low end.', `(${times(v.deals[0])} * ${$(v.e)} - ${$(v.debt)}) / ${v.shares}m = ${ps(deals.low.price!)}`), step('High end.', `(${times(v.deals[1])} * ${$(v.e)} - ${$(v.debt)}) / ${v.shares}m = ${ps(deals.high.price!)}`)] : []),
        step('The DCF gives the whole business too, so it needs the same two steps. Low end.', `(${$(v.dcf[0])} - ${$(v.debt)}) / ${v.shares}m = ${ps(dcf[0])}`), step('High end.', `(${$(v.dcf[1])} - ${$(v.debt)}) / ${v.shares}m = ${ps(dcf[1])}`),
        step(`They agree from the highest of the low ends, ${ps(o.low)}, to the lowest of the high ends, ${ps(o.high)}.`, undefined, { type: 'chart', chart: f.chart }),
      ], 'Bring every method to the same place, dollars per share, before you put them side by side.', `Per share, the peers give ${ps(peers.low.price!)} to ${ps(peers.high.price!)}${hard ? `, the past deals ${ps(deals.low.price!)} to ${ps(deals.high.price!)},` : ''} and the DCF ${ps(dcf[0])} to ${ps(dcf[1])}. They agree on ${ps(o.low)} to ${ps(o.high)}.`),
      seconds: hard ? 220 : 140,
    };
  }, ['ev.bridge']),

  drill('val.methods/check-dcf', 'Test a DCF against the peers', [1, 2, 3], (rng, level): Draft => {
    const name = companyName(rng), v = draw(rng, (r) => ({ price: r.step(30, 80, 1), shares: r.step(20, 100, 5), debt: r.step(50, 800, 50), e: r.step(40, 300, 10), m: r.step(7, 10, 0.5) }), (v) => { const own = (v.price * v.shares + v.debt) / v.e, peers = (v.m * v.e - v.debt) / v.shares; return clean(0.5, own) && own >= v.m + 2.5 && own <= v.m + 6 && v.debt <= v.e * 4 && clean(level === 3 ? 1 : 0.25, peers) && peers >= 10 && peers <= v.price * 0.75; });
    const ev = v.price * v.shares + v.debt, own = ev / v.e, peers = applyMultiple('ebitda', v.e, { low: v.m, high: v.m }, { claims: { debt: v.debt }, stack: { basicShares: v.shares } }).mid, sheet = facts([fact('Diluted shares', v.shares, 'shares', 0), fact('Net debt', v.debt, 'usdm', 0), fact('EBITDA, last twelve months', v.e, 'usdm', 0)]);
    if (level === 3) {
      const checks = checksOf(rng), four = rng.some(checks, 4), bad = rng.pick(four), rows = checks.filter((c) => four.includes(c)).map((c) => [c.line, c === bad ? c.off.yours : c.yours, c.next]);
      return {
        kind: 'choice', prompt: `Your DCF says ${name} is worth ${ps(v.price)} a share. The peers say ${ps(peers.price!)}. Before you show either one, you go through the DCF. Which line would you question first?`,
        show: [{ type: 'table', head: ['', 'Your DCF', 'Next to it'], rows }],
        options: options(`${bad.line}: ${bad.off.yours}`, bad.off.why, four.filter((c) => c !== bad).map((c): [Rich, Rich] => [`${c.line}: ${c.yours}`, c.fine])),
        hints: ['Read the table across. Which line leaves what it is held against?', 'Three of the four go on as things are today, or match the peers. One does not.'],
        solution: solution(`${bad.line}, at ${bad.off.yours}.`, [step(`**${bad.line}.** ${bad.off.why}`), ...bad.off.steps.map((s) => step(s.say, s.math)), step('The other three are close to what the peers or the past show, so they cannot open a gap like this.')], 'When a DCF and the peers disagree, look for the one assumption that is far from anything you can point to. Do not average the two.', `I would not average them. In the DCF I would first look at ${bad.said}. I would ${bad.off.fix}, and then see how much of the gap is left.`),
        seconds: 60,
      };
    }
    const over = `(${ps(v.price)} * ${v.shares}m + ${$(v.debt)}) / ${$(v.e)} = ${times(own)}`, multiple = blank('m', 'EV/EBITDA at the DCF price', own, 'x', { traps: [trap((v.price * v.shares) / v.e, 'That is only the shares over EBITDA. Add the net debt first.'), trap((v.price * v.shares - v.debt) / v.e, 'Going up from the shares to the business, net debt goes on.')] });
    return {
      kind: 'number', prompt: level === 1 ? `Your DCF says ${name} is worth ${ps(v.price)} a share. What multiple of EBITDA is that?` : `Your DCF says ${name} is worth ${ps(v.price)} a share. Its peers trade at ${times(v.m)} EBITDA. What multiple is your DCF price, and what would a share be worth at the peers’ multiple?`, show: [sheet],
      fields: [multiple, ...(level === 2 ? [blank('price', 'Per share at the peers’ multiple', peers.price!, 'ps', { traps: [trap(peers.ev / v.shares, 'You divided the whole business by the shares. Net debt comes off first.'), trap((peers.ev + v.debt) / v.shares, 'Coming down from the business to the shares, net debt comes off.'), trap((v.price * v.m) / own, 'You scaled the share price down with the multiple. The net debt does not shrink with it, so go through the whole business.')] })] : [])],
      hints: ['Walk up from the share price to the whole business: all the shares, then net debt.', `The whole business is worth ${$(ev)} at the DCF price.`],
      solution: solution(level === 1 ? `${times(own)} EBITDA.` : `${times(own)}, against ${times(v.m)} for the peers. At their multiple a share is worth ${ps(peers.price!)}.`, [
        step('From one share up to the whole business, over EBITDA.', over),
        ...(level === 2 ? [step('The other way round: the peers’ multiple times EBITDA, less net debt, over the shares.', `(${times(v.m)} * ${$(v.e)} - ${$(v.debt)}) / ${v.shares}m = ${ps(peers.price!)}`), step(`So the DCF pays ${num(own - v.m)} turns more than the market pays for the peers. Something in the DCF has to explain that.`)] : [step('Now you can hold it against the peers and ask if this company deserves that.')]),
      ], 'Turn a DCF price into a multiple. It takes a minute, and it tells you whether the DCF is somewhere near the market.', level === 1 ? `${ps(v.price)} a share is ${$(ev)} for the whole business, or ${times(own)} EBITDA. I would compare that with where the peers trade.` : `The DCF price is ${times(own)} EBITDA and the peers are at ${times(v.m)}. Before I show it, I want to know which assumption explains the ${num(own - v.m)} turns. I would start with long-run growth and WACC.`),
      seconds: level === 1 ? 50 : 90,
    };
  }, ['dcf.tv']),

  drill('val.methods/fund-price', 'Price it like a buyout fund', [2, 3], (rng, level): Draft => {
    const name = companyName(rng), hard = level === 3, ways = SHORTCUTS.filter((s) => s.years === 5 && s.multiple <= 3);
    const v = draw(rng, (r) => { const e = r.step(60, 200, 10), later = Math.round((e * r.float(1.25, 1.6)) / 10) * 10, borrow = e * r.step(3, 5, 0.5), old = r.step(40, 500, 20); return { e, later, m: r.step(7, 11, 0.5), borrow, left: Math.round((borrow * r.float(0.45, 0.8)) / 10) * 10, old, shares: r.pick([20, 25, 40, 50, 60, 80]), goal: r.pick(ways), price: r.step(10, 60, 1) }; }, (v) => {
      const cheque = (v.later * v.m - v.left) / v.goal.multiple, pay = cheque + v.borrow, each = (pay - v.old) / v.shares, turn = pay / v.e, premium = each / v.price - 1;
      return whole(cheque, v.borrow) && turn <= v.m + 0.5 && turn >= v.m - 3 && cheque / pay >= 0.35 && v.old <= v.e * 3 && (!hard || (clean(0.25, each) && premium >= 0.1 && premium <= 0.45));
    });
    const sale = v.later * v.m, shares5 = sale - v.left, cheque = shares5 / v.goal.multiple, pay = cheque + v.borrow, each = (pay - v.old) / v.shares, back = times(v.goal.multiple), rate = pct(v.goal.about);
    const wrong = [trap(sale / v.goal.multiple + v.borrow, 'The debt that is left is paid before the fund gets anything. Take it off the sale price first.'), trap(cheque, 'That is only the fund’s own money. The debt it borrows helps to pay too.'), hard && trap((v.e * v.m - v.left) / v.goal.multiple + v.borrow, 'You used today’s EBITDA for a sale in five years.')];
    const field = blank('pay', 'Most it can pay for the whole business', pay, 'usdm', { decimals: places(pay), traps: wrong });
    return {
      kind: 'number',
      prompt: hard ? `A fund wants to earn ${rate} a year on ${name} for five years, which is about ${back} its money. Use ${back}. How much can it pay for the whole business, how much is that per share, and how far is it above today’s ${ps(v.price)}? Leave out fees.` : `A fund wants ${back} its money back when it sells ${name} in five years, which is about ${rate} a year. How much of its own money can it put in, and how much can it pay for the whole business? Leave out fees.`,
      show: [facts([...(hard ? [fact('EBITDA today', v.e, 'usdm', 0)] : []), fact('EBITDA in year five', v.later, 'usdm', 0), fact('Multiple when it sells', v.m, 'x', 1), fact('Debt it can borrow today', v.borrow, 'usdm', 0), fact('Of that, still owed in year five', v.left, 'usdm', 0), ...(hard ? [fact('Net debt the company has now', v.old, 'usdm', 0), fact('Diluted shares', v.shares, 'shares', 0)] : [])])],
      fields: hard ? [field,
        blank('each', 'Per share', each, 'ps', { traps: [trap(pay / v.shares, 'The buyer also has to pay back the debt the company has now. Take that off before you divide.'), trap((pay - v.borrow) / v.shares, 'You took off the new debt. It is the company’s old net debt that has to be paid back.'), trap((pay + v.old) / v.shares, 'Coming down from the business to the shares, net debt comes off.')] }),
        blank('premium', 'Above today’s price', each / v.price - 1, 'pct', { decimals: 1, traps: [trap(1 - v.price / each, 'You divided by the new price. A premium is measured on today’s price.')] }),
      ] : [blank('cheque', 'Its own money', cheque, 'usdm', { decimals: places(cheque), traps: [trap(sale / v.goal.multiple, 'The debt that is left is paid before the fund gets anything. Take it off the sale price first.'), trap(shares5, `That is what it gets at the sale. It wants ${back} what it put in, so divide.`)] }), field],
      hints: ['Start at the end. What does the fund get when it sells, once the lenders are paid?', `It gets ${$(shares5)} at the sale. Divide that by ${num(v.goal.multiple)}.`],
      solution: solution(hard ? `${$(pay)} for the whole business, or ${ps(each)} a share, which is ${pct(Math.round((each / v.price - 1) * 1000) / 1000)} above today.` : `It can put in ${$(cheque)} and pay ${$(pay)}.`, [
        step('What the fund gets at the sale, after the lenders.', `${times(v.m)} * ${$(v.later)} - ${$(v.left)} = ${$(shares5)}`), step(`That has to be ${back} what it put in.`, `${$(shares5)} / ${num(v.goal.multiple)} = ${$(cheque)}`), step('Add what it can borrow today.', `${$(cheque)} + ${$(v.borrow)} = ${$(pay)}`),
        ...(hard ? [step('The debt the company has now is paid back out of that. The rest goes to the shareholders.', `(${$(pay)} - ${$(v.old)}) / ${v.shares}m = ${ps(each)}`), step('Against today’s price.', `${ps(each)} / ${ps(v.price)} - 1 = ${pct(Math.round((each / v.price - 1) * 1000) / 1000)}`)] : []),
      ], 'Start from the sale, take off the debt, divide by the return, add what you can borrow.', hard ? `To make ${back} its money, the fund can put in ${$(cheque)}. With ${$(v.borrow)} of debt that is ${$(pay)}, or ${ps(each)} a share, ${pct(Math.round((each / v.price - 1) * 100) / 100)} above today. If the board wants more than that, this fund is out.` : `At the sale the fund gets ${$(shares5)} after debt. To make ${back} its money it can put in ${$(cheque)}, and with ${$(v.borrow)} of debt it can pay ${$(pay)}.`),
      seconds: hard ? 150 : 80,
    };
  }, ['lbo.returns']),
];
