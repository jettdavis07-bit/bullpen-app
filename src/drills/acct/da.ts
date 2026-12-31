/** Depreciation and capital spending: schedules, expensing against capitalizing, selling an asset, and what PP&E tells you. */
import { list } from '~/core/fmt';
import { $, companyName, drill, fact, facts, n, options, pct, spare, solution, step, sum, trap, type Drill, type Rng } from '~/drills/kit';
import { a, ask, blank, draw, maker, whole } from './_kit';

const T = 0.25;
const THINGS = ['a fleet of vans', 'a fleet of trucks', 'a fleet of electric vans', 'a network of servers', 'a computer system', 'a fleet of electric trucks', 'a fleet of cars', 'a warehouse robot system'];
const years = (count: number): number[] => Array.from({ length: count }, (_, i) => i);
const heads = (count: number): string[] => years(count).map((i) => `Year ${i + 1}`);
/** Faster ways to spread a cost, as shares of it. */
const FASTER: Record<number, number[]> = { 4: [0.4, 0.3, 0.2, 0.1], 5: [0.3, 0.25, 0.2, 0.15, 0.1] };

interface Pattern { id: string; says: string; make: (r: Rng) => { capex: number[]; dep: number[] }; because: (capex: number[], dep: number[]) => string; not: (id: string) => string; next: string }
const drift = (r: Rng, at: number, by = 2): number => at + r.int(-by, by);
export const PATTERNS: Pattern[] = [
  { id: 'growing', says: 'It has been adding to its equipment every year', make: (r) => { const d = r.int(20, 40); return { dep: years(6).map((i) => d + i * r.int(3, 4)), capex: years(6).map((i) => drift(r, d + 28 + i * 6)) }; },
    because: (c, d) => `It spent more than it depreciated in all six years, ${$(sum(c))} against ${$(sum(d))}, so PP&E grew by ${$(sum(c) - sum(d))}.`, not: () => 'Spending was above depreciation in every one of the six years, by a wide margin.', next: 'Depreciation is on its way up, because all that new equipment has to be depreciated.' },
  { id: 'starving', says: 'It has let its equipment wear out faster than it replaces it', make: (r) => { const d = r.int(40, 70); return { dep: years(6).map((i) => d - i * r.int(0, 1)), capex: years(6).map((i) => (i < 2 ? drift(r, d + 3) : Math.max(8, drift(r, d - 8 - i * 6)))) }; },
    because: (c, d) => `For the last four years it spent less than it depreciated, ${$(sum(c.slice(2)))} against ${$(sum(d.slice(2)))}, so PP&E has been shrinking.`, not: () => 'For four years spending has been below depreciation, and the gap is growing.', next: 'Free cash flow looks better than it can last. Sooner or later the equipment has to be replaced, and a buyer should take that bill off the price.' },
  { id: 'steady', says: 'It has replaced what wore out and little more', make: (r) => { const d = r.int(30, 70); return { dep: years(6).map((i) => d + i), capex: years(6).map((i) => drift(r, d + i + 1, 2)) }; },
    because: (c, d) => `Spending and depreciation were within a few million of each other every year, ${$(sum(c))} against ${$(sum(d))}, so PP&E barely moved.`, not: () => 'The two lines stay close together for all six years.', next: 'For a steady business like this, depreciation is a fair guess at what it has to spend each year.' },
  { id: 'project', says: 'It built one big thing, and has only replaced what wore out since', make: (r) => { const d = r.int(20, 35), up = r.int(12, 20), at = r.int(1, 2); return { dep: years(6).map((i) => (i <= at ? d : d + up) + r.int(0, 1)), capex: years(6).map((i) => (i === at ? d + up * 8 : drift(r, i < at ? d : d + up, 1))) }; },
    because: (c, d) => { const at = c.indexOf(Math.max(...c)); return `Spending jumped to ${$(c[at])} in the ${['first', 'second', 'third'][at]} year. After that depreciation stepped up from ${$(d[at])} to ${$(d[at + 1])}, and spending has matched it since.`; }, not: () => 'There is one year with a jump in spending. Before and after it, spending sits next to depreciation.', next: 'The next question is what it built, and whether it has started to earn money.' },
];

export const drills: Drill[] = [
  drill('acct.da/schedule', 'A depreciation schedule', [1, 2, 3], (rng, level) => {
    const name = companyName(rng), thing = rng.pick(THINGS);
    if (level === 1) {
      const v = draw(rng, (r) => { const life = r.int(3, 5), left = r.pick([0, 0, r.step(4, 20, 2)]), dep = r.step(6, 40, 1); return { life, left, dep, cost: dep * life + left }; }, (v) => v.cost <= 160 && (v.left === 0 || (v.left < v.cost * 0.35 && whole(v.cost / v.life))));
      const book = (i: number) => v.cost - v.dep * (i + 1);
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} pays ${$(v.cost)} for ${thing} on the first day of the year. It will last ${v.life} years and ${v.left ? `can then be sold for ${$(v.left)}` : 'be worth nothing after that'}. Spread the cost evenly and fill in the schedule.`,
        head: ['$ in millions', ...heads(v.life)],
        rows: [
          { label: 'Depreciation', cells: years(v.life).map(() => ask(v.dep, 'usdm', { decimals: 0, traps: [v.left > 0 && trap(v.cost / v.life, `You spread the whole ${$(v.cost)}. It will still be worth ${$(v.left)} at the end, so only ${$(v.cost - v.left)} is used up.`)] })) },
          { label: 'Book value at the end of the year', cells: years(v.life).map((i) => ask(book(i), 'usdm', { decimals: 0, traps: [trap(book(i) + v.dep, 'That is the value at the start of the year. Take off this year’s depreciation.'), trap(v.dep * (i + 1), 'That is the depreciation so far. Book value is what is left.'), v.left > 0 && trap(v.cost - (v.cost / v.life) * (i + 1), `You spread the whole ${$(v.cost)}. It should stop at ${$(v.left)}, not at zero.`)] })), total: true },
        ],
        hints: [v.left ? 'How much of the cost gets used up? It can still be sold at the end.' : 'The same amount comes off every year.', `Depreciation is ${$(v.dep)} a year.`],
        solution: solution(`Depreciation is ${$(v.dep)} a year, and book value ends at ${v.left ? $(v.left) : 'zero'}.`, [step(v.left ? 'Only what will be used up is spread over the years.' : 'Spread the cost over the years.', `${v.left ? `(${$(v.cost)} - ${$(v.left)})` : $(v.cost)} / ${v.life} = ${$(v.dep)}`), step('Take that off book value each year.', `${$(v.cost)} - ${$(v.dep)} = ${$(book(0))}`), step(`After ${v.life} years, ${v.left ? $(v.left) : 'nothing'} is left.`)], v.left ? 'Straight-line depreciation is cost less what it will sell for at the end, over the years it lasts.' : 'Straight-line depreciation is cost over the years it lasts.', `It is ${$(v.cost)}${v.left ? ` less ${$(v.left)} it can be sold for` : ''}, over ${v.life} years, so ${$(v.dep)} of depreciation a year. The cash all went out on day one.`),
        seconds: 60,
      };
    }
    if (level === 2) {
      const life = rng.pick([4, 5]), cost = 80 * rng.int(1, 6), shares = FASTER[life], even = cost / life, fast = shares.map((s) => cost * s), gap = fast.map((f) => (even - f) * (1 - T));
      const cell = (v: number, ...traps: (ReturnType<typeof trap> | false)[]) => ask(v, 'usdm', { decimals: 0, traps });
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} spends ${$(cost)} on ${thing}, which lasts ${life} years and is then worth nothing. Compare spreading the cost evenly with the faster schedule in the table. How much higher or lower is net income each year with the faster one? Tax is 25% and follows the books.`,
        head: ['$ in millions', ...heads(life), 'All years'],
        rows: [
          { label: 'Share of the cost, faster', cells: [...shares.map((s) => ({ given: s, unit: 'pct' as const, decimals: 0 })), { given: 1, unit: 'pct' as const, decimals: 0 }] },
          { label: 'Depreciation, even', cells: [...years(life).map(() => cell(even)), cost] }, { label: 'Depreciation, faster', cells: [...fast.map((f) => cell(f)), cost] },
          { label: 'Net income, faster against even', cells: [...gap.map((g, i) => cell(g, trap(-g, 'The size is right. More depreciation means less profit, and less means more.'), trap(even - fast[i], `That is before tax. Tax takes 25% of the difference, so 75% of it reaches net income.`), trap((even - fast[i]) * T, 'That is the change in tax. Net income moves by the other 75%.'))), cell(0)], total: true },
        ],
        hints: ['Work out the two rows of depreciation first. The last row is the difference between them, after tax.', `Even depreciation is ${$(even)} a year. In year 1 the faster schedule charges ${$(fast[0])}.`],
        solution: solution(`Net income is ${$(-gap[0])} lower in year 1 and ${$(gap[life - 1])} higher in year ${life}. Over all the years there is no difference.`, [
          step('Spread evenly, every year is the same.', `${$(cost)} / ${life} = ${$(even)}`), step(`The faster schedule takes ${pct(shares[0])} in year 1.`, `${$(cost)} * ${pct(shares[0])} = ${$(fast[0])}`), step('More depreciation is less profit. Take the difference after tax.', `(${$(even)} - ${$(fast[0])}) * 75% = ${$(gap[0])}`),
          step(`Do the same for the other years. They add up to zero, because both ways charge the same ${$(cost)} in the end.`),
        ], 'The method moves profit between years. It never changes the total.', `Faster depreciation lowers profit early and raises it later by the same amount. Here net income is ${$(-gap[0])} lower in year 1 and ${$(gap[life - 1])} higher in year ${life}. If the tax return uses the faster method, the tax is put off as well, and that is worth something.`),
        seconds: 120,
      };
    }
    const v = draw(rng, (r) => { const life = r.pick([4, 5, 8, 10]), cost = r.step(60, 800, 20), rate = 2 / life, book = [cost]; for (let i = 0; i < 3; i++) book.push(book[i] * (1 - rate)); return { life, cost, rate, book, dep: years(3).map((i) => book[i] * rate), even: cost / life }; }, (v) => whole(...v.dep, ...v.book, v.even)), cell = (x: number, ...traps: (ReturnType<typeof trap> | false)[]) => ask(x, 'usdm', { decimals: 0, traps });
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} buys ${thing} for ${$(v.cost)}, with a life of ${v.life} years. It uses the double-declining method: every year it takes twice the even rate, on whatever is left. Do the first three years, and compare EBIT with even depreciation.`,
      head: ['$ in millions', ...heads(3)],
      rows: [
        { label: 'Book value at the start', cells: years(3).map((i) => (i === 0 ? v.cost : cell(v.book[i], trap(v.cost, 'That is where year 1 started. Take off what has been charged since.')))) },
        { label: 'Depreciation', cells: years(3).map((i) => cell(v.dep[i], trap(v.even, 'That is the even method. This one takes twice that rate.'), i > 0 && trap(v.dep[0], 'You used the full cost again. The rate goes on what is left.'), spare(v.book[i] / v.life, `You used ${pct(1 / v.life)}. Double that is ${pct(v.rate)}.`))) },
        { label: 'Book value at the end', cells: years(3).map((i) => cell(v.book[i + 1])), total: true },
        { label: 'EBIT against the even method', cells: years(3).map((i) => cell(v.even - v.dep[i], trap(v.dep[i] - v.even, 'The size is right. More depreciation means less EBIT.'))) },
      ],
      hints: [`Even depreciation takes ${pct(1 / v.life)} of the cost a year. Twice that is ${pct(v.rate)}.`, `In year 2 the ${pct(v.rate)} goes on ${$(v.book[1])}, not on ${$(v.cost)}.`],
      solution: solution(`Depreciation is ${list(v.dep.map((d) => $(d)))}. The even method charges ${$(v.even)} every year.`, [
        step('Find the rate: twice the even one.', `2 / ${v.life} = ${pct(v.rate)}`), step('Year 1.', `${$(v.cost)} * ${pct(v.rate)} = ${$(v.dep[0])}`), step('Year 2, on what is left.', `${$(v.book[1])} * ${pct(v.rate)} = ${$(v.dep[1])}`), step('Year 3, on what is left then.', `${$(v.book[2])} * ${pct(v.rate)} = ${$(v.dep[2])}`), step(`The even method charges ${$(v.even)}. EBIT differs by the gap each year.`, `${$(v.even)} - ${$(v.dep[0])} = ${$(v.even - v.dep[0])}`),
      ], 'Double-declining: a fixed percentage of a shrinking number, so the charge starts high and falls.', `The rate is two over ${v.life}, so ${pct(v.rate)} of what is left each year: ${list(v.dep.map((d) => n(d)))}. Against ${n(v.even)} a year on the even method, EBIT is lower at first and higher later.`),
      seconds: 130,
    };
  }),

  drill('acct.da/expense-or-capitalize', 'Expense it or capitalize it?', [2, 3], (rng, level) => {
    const life = rng.pick([3, 4]), each = rng.step(6, 40, 1), spend = each * life, [who, what] = rng.pick([['software companies', 'building new software'], ['airlines', 'major engine overhauls'], ['refiners', 'overhauling their refineries'], ['shipping companies', 'overhauling their ships']]);
    const cell = (x: number, ...traps: (ReturnType<typeof trap> | false)[]) => ask(x, 'usdm', { decimals: 0, traps }), flip = (x: number) => trap(-x, 'The size is right, and the direction is wrong. The company with the smaller cost reports the higher profit.');
    if (level === 2) {
      const cols = years(life), ebit = cols.map((i) => (i === 0 ? spend : 0) - each);
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `Two ${who} are the same in every way. Each spends ${$(spend)} on ${what} at the start of year 1. One counts it all as an expense. The other capitalizes it and spreads it evenly over ${life} years, starting in year 1. How do their numbers compare?`,
        head: ['$ in millions', ...heads(life)],
        rows: [
          { label: 'Charge at the one that expenses', cells: cols.map((i) => cell(i === 0 ? spend : 0, i > 0 && trap(each, 'That is the other company. This one charged everything in year 1.'))) }, { label: 'Charge at the one that capitalizes', cells: cols.map((i) => cell(each, i === 0 && trap(spend, 'That is the cash it spent. Only this year’s slice is charged.'))) },
          { label: 'EBITDA is higher by, if it capitalizes', cells: cols.map((i) => cell(i === 0 ? spend : 0, i === 0 && trap(spend - each, 'That is the gap in EBIT. The slice it charges is depreciation or amortization, which comes below EBITDA.'), i > 0 && trap(-each, 'The slice it charges is below EBITDA, so EBITDA does not feel it.'))) }, { label: 'EBIT is higher by, if it capitalizes', cells: ebit.map((e) => cell(e, flip(e))), total: true },
        ],
        hints: ['Both spent the same cash on the same day. Only the timing of the cost differs.', 'The yearly slice is depreciation or amortization. Is that above or below EBITDA?'],
        solution: solution(`In year 1, capitalizing shows ${$(spend)} more EBITDA and ${$(spend - each)} more EBIT. After that EBITDA is the same and EBIT is ${$(each)} lower each year.`, [
          step(`Expensing takes the whole ${$(spend)} in year 1.`), step(`Capitalizing takes one slice a year.`, `${$(spend)} / ${life} = ${$(each)}`), step('In year 1 EBIT differs by the part that has been put off.', `${$(spend)} - ${$(each)} = ${$(spend - each)}`), step(`In each later year it pays ${$(each)} of that back. Over the ${life} years EBIT comes to the same.`, `${$(spend - each)} - ${life - 1} * ${$(each)} = $0m`),
        ], 'Capitalizing moves the cost to later years and below EBITDA. The cash is the same.', `Cash is identical. In year 1 the one that capitalizes shows ${n(spend)} more EBITDA and ${n(spend - each)} more EBIT, and it gives the EBIT back at ${n(each)} a year. The EBITDA it never gives back, so I compare cash flow after capital spending.`),
        seconds: 110,
      };
    }
    const cols = years(life + 1), charge = cols.map((i) => each * Math.min(i + 1, life)), ebit = charge.map((c) => spend - c);
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `Two ${who} are the same in every way. Each spends ${$(spend)} a year, every year, on ${what}. One expenses it. The other started capitalizing in year 1, and spreads each year’s spending evenly over ${life} years, starting in the year it is spent. How far apart are their numbers?`,
      head: ['$ in millions', ...heads(life + 1)],
      rows: [
        { label: 'Charge at the one that expenses', cells: cols.map(() => spend) }, { label: 'Charge at the one that capitalizes', cells: charge.map((c, i) => cell(c, i > 0 && trap(each, 'That is one year’s slice. It is still charging slices of earlier years as well.'), trap(each * (i + 1), `The spending from year 1 is fully charged by year ${life}. After that one slice drops out as a new one comes in.`))) },
        { label: 'EBITDA is higher by, if it capitalizes', cells: ebit.map((e) => cell(spend, trap(e, 'That is the gap in EBIT. Amortization comes below EBITDA.'))) }, { label: 'EBIT is higher by, if it capitalizes', cells: ebit.map((e) => cell(e, flip(e))), total: true },
      ],
      hints: [`Each year’s ${$(spend)} is charged at ${$(each)} a year for ${life} years. How many slices are running at once?`, `By year ${life}, ${life} slices run at once.`],
      solution: solution(`EBITDA is ${$(spend)} higher every year. EBIT is ${$(ebit[0])} higher in year 1, and the gap is gone by year ${life}.`, [
        step('One year of spending is charged in slices.', `${$(spend)} / ${life} = ${$(each)}`), step(`In year 1 one slice is charged, in year 2 two, up to ${life}. By then the charge equals the spending.`, `${life} * ${$(each)} = ${$(spend)}`), step('So the gap in EBIT closes, and stays closed as long as it spends the same each year.'), step(`The gap in EBITDA never closes, because the whole charge is amortization. It is ${$(spend)} every year.`),
      ], 'With steady spending, capitalizing stops helping EBIT after one life of the asset. It helps EBITDA for good.', `EBIT gets a lift at first, and it fades as the slices pile up. By year ${life} it charges ${n(spend)} a year, the same as the one that expenses. But all of that is amortization, so its EBITDA stays ${n(spend)} higher for good, on the same cash. I would not put the same EBITDA multiple on both.`),
      seconds: 140,
    };
  }),

  drill('acct.da/sale', 'Selling an asset', [1, 2, 3], (rng, level) => {
    const name = companyName(rng), thing = rng.pick(THINGS), v = draw(rng, (r) => { const life = r.pick([5, 8, 10]), dep = r.step(3, 24, 1), held = r.int(2, life - 2), cost = dep * life, book = cost - dep * held, gain = (r.chance(0.65) ? 1 : -1) * r.step(4, 40, 4), less = r.step(4, 40, 4); return { life, dep, held, cost, book, gain, price: book + gain, basis: book - less }; }, (v) => v.price > 5 && v.price < v.cost * 0.92 && v.basis >= 0 && v.price > v.basis + 4 && Math.abs(v.gain) !== v.dep && (level < 3 || v.gain > 0 || v.price > v.basis)), { life, dep, held, cost, book, gain, price, basis } = v, up = gain > 0;
    const bookStep = [step('Work out how much has worn off.', `${$(cost)} / ${life} * ${held} = ${$(dep * held)}`), step('Take it off what it cost to get book value.', `${$(cost)} - ${$(dep * held)} = ${$(book)}`), step(`Compare the price with book value.`, `${$(price)} - ${$(book)} = ${$(gain)}`)];
    const gainField = blank('gain', 'Gain, or loss with a minus', gain, 'usdm', { decimals: 0, traps: [trap(price - cost, 'You compared the price with what it cost. Part of that has already been charged as depreciation, so compare it with book value.'), trap(-gain, `It sold for ${up ? 'more' : 'less'} than the books said, so it is a ${up ? 'gain' : 'loss'}.`), trap(price, 'That is the whole price. Only the difference from book value is a gain or a loss.'), trap(price - (cost - dep * (held + 1)), 'You took off one year of depreciation too many.')] });
    const story = `${name} bought ${thing} for ${$(cost)}, to be spread evenly over ${life} years. After ${held} years it sells for ${$(price)}.`, spread = 'The gain or loss is the price less book value. It only says whether depreciation was too fast or too slow.';
    if (level === 1) return {
      kind: 'number', prompt: `${story} What was it on the books at, and what is the gain or loss?`,
      fields: [blank('book', 'Book value at the sale', book, 'usdm', { decimals: 0, traps: [trap(dep * held, 'That is the depreciation so far. Book value is what is left of the cost.'), trap(cost, 'That is what it cost. Take off the depreciation so far.')] }), gainField],
      hints: [`It wears off at ${$(dep)} a year.`, `After ${held} years, ${$(dep * held)} has been charged.`], solution: solution(`Book value is ${$(book)}, so there is a ${up ? 'gain' : 'loss'} of ${$(Math.abs(gain))}.`, bookStep, spread, `Its book value is ${n(cost)} less ${n(dep * held)} of depreciation, or ${n(book)}. It sold for ${n(price)}, so there is a ${up ? 'gain' : 'loss'} of ${n(Math.abs(gain))}.`), seconds: 50,
    };
    if (level === 2) {
      const tax = gain * T, kept = price - tax;
      return {
        kind: 'number', prompt: `${story} The tax rate is 25%, and the tax return uses the same depreciation. What is the gain or loss, and how much cash does it have after tax?${up ? '' : ' It has other profits to set a loss against.'}`,
        fields: [gainField, blank('kept', 'Cash after tax', kept, 'usdm', { traps: [trap(price, up ? 'That is before tax. It pays tax on the gain.' : 'That leaves out the tax it saves. The loss lowers the tax bill.'), trap(price * (1 - T), 'You taxed the whole price. Tax is only on the gain.'), trap(price + tax, up ? 'You added the tax. It pays tax on a gain.' : 'You took off tax. A loss lowers the tax bill, so cash is higher.'), trap(gain * (1 - T), 'That is the change in net income. The whole price came in as cash.')] })],
        hints: [`It wears off at ${$(dep)} a year.`, `Tax is on the ${up ? 'gain' : 'loss'}, not on the price.`], solution: solution(`A ${up ? 'gain' : 'loss'} of ${$(Math.abs(gain))}, and ${$(kept)} of cash after tax.`, [...bookStep, step(up ? 'It pays 25% on the gain.' : 'The loss saves 25% of itself in tax.', `${$(price)} ${up ? '-' : '+'} ${$(Math.abs(gain))} * 25% = ${$(kept)}`)], `${spread} Tax is on the gain, never on the price.`, `Book value is ${n(book)}, so there is ${a(n(Math.abs(gain)))} ${up ? 'gain' : 'loss'}. Tax on that is ${n(Math.abs(tax))}, ${up ? 'paid' : 'saved'}, and the full ${n(price)} comes in, so it ends with ${n(kept)}. On the cash flow statement the whole price goes under investing, and the ${up ? 'gain comes out of' : 'loss goes back into'} operating.`), seconds: 80,
      };
    }
    const taxable = price - basis, tax = taxable * T;
    return {
      kind: 'number', prompt: `${name} sells ${thing} for ${$(price)}. It cost ${$(cost)}. The two sets of books have depreciated it at different speeds. What gain or loss does the income statement show, and how much tax does the sale bring? The tax rate is 25%.`,
      show: [facts([fact('Depreciation so far, in the financial statements', cost - book, 'usdm', 0), fact('Depreciation so far, on the tax return', cost - basis, 'usdm', 0)])],
      fields: [
        blank('gain', 'Gain in the financial statements, or loss with a minus', gain, 'usdm', { decimals: 0, traps: [trap(taxable, 'That is the gain on the tax return. The financial statements have charged less depreciation, so their book value is higher.'), trap(price - cost, 'You compared the price with what it cost. Use book value, after depreciation.'), trap(-gain, `It sold for ${up ? 'more' : 'less'} than the financial statements said.`)] }),
        blank('tax', 'Tax to pay on the sale', tax, 'usdm', { traps: [trap(gain * T, `You taxed the ${up ? 'gain' : 'loss'} in the financial statements. The tax office uses its own depreciation, and by its count only ${$(basis)} of the cost is left.`), trap(price * T, 'You taxed the whole price. Take off what is left on the tax return.')] }),
      ],
      hints: ['Work out what is left of the cost twice, once in each set of books.', `The financial statements carry it at ${$(book)}. The tax return carries it at ${$(basis)}.`],
      solution: solution(`The income statement shows a ${up ? 'gain' : 'loss'} of ${$(Math.abs(gain))}, and the sale brings ${$(tax)} of tax.`, [
        step('What is left in the financial statements.', `${$(cost)} - ${$(cost - book)} = ${$(book)}`), step(`So the income statement shows this.`, `${$(price)} - ${$(book)} = ${$(gain)}`), step('What is left on the tax return.', `${$(cost)} - ${$(cost - basis)} = ${$(basis)}`), step('So the taxable gain is bigger.', `${$(price)} - ${$(basis)} = ${$(taxable)}`), step('Tax is on that.', `${$(taxable)} * 25% = ${$(tax)}`),
        step(`The company had been putting off tax by depreciating faster. The sale ends that, so the ${$((book - basis) * T)} in its deferred tax liability is now due.`),
      ], 'Faster tax depreciation puts tax off. Selling the asset brings it back.', `The financial statements show ${a(n(Math.abs(gain)))} ${up ? 'gain' : 'loss'}, but the tax return has only ${n(basis)} of cost left, so the taxable gain is ${n(taxable)} and the tax is ${n(tax)}. The difference is tax it had put off, and it comes out of the deferred tax liability.`),
      seconds: 100,
    };
  }),

  drill('acct.da/ppe', 'What PP&E tells you', [1, 2, 3], (rng, level) => {
    const name = maker(rng);
    if (level === 1) {
      const { open, capex, dep } = draw(rng, (r) => ({ open: r.step(80, 600, 10), capex: r.step(10, 90, 1), dep: r.step(8, 60, 1) }), (v) => Math.abs(v.capex - v.dep) > 2 && v.dep < v.open * 0.3), close = open + capex - dep, find = rng.pick(['close', 'dep'] as const);
      return {
        kind: 'number', prompt: find === 'close' ? `Where does PP&E end the year at ${name}?` : `${name} does not say what its depreciation was. Work it out.`,
        show: [facts([fact('PP&E at the start of the year', open, 'usdm', 0), fact('Spent on new equipment', capex, 'usdm', 0), find === 'close' ? fact('Depreciation', dep, 'usdm', 0) : fact('PP&E at the end of the year', close, 'usdm', 0)])],
        fields: [blank(find, find === 'close' ? 'PP&E at the end' : 'Depreciation', find === 'close' ? close : dep, 'usdm', { decimals: 0, traps: find === 'close' ? [trap(open - dep, 'You left out what it bought.'), trap(open + capex, 'You left out depreciation.'), trap(open + dep - capex, 'You have the two the wrong way round. Buying adds, and depreciation takes away.')] : [trap(Math.abs(close - open), 'That is the change over the year. It bought equipment in the same year, so more than that wore off.'), trap(capex, 'That is what it bought. PP&E would have to stay the same for the two to match.')] })],
        hints: ['Buying equipment adds to PP&E. Depreciation takes from it.', find === 'close' ? `Start at ${$(open)}.` : `Without depreciation, PP&E would have ended at ${$(open + capex)}.`],
        solution: solution(find === 'close' ? `PP&E ends at ${$(close)}.` : `Depreciation was ${$(dep)}.`, [find === 'close' ? step('Add what it bought and take off what wore out.', `${$(open)} + ${$(capex)} - ${$(dep)} = ${$(close)}`) : step('Add what it bought, and see how far short PP&E ends up.', `${$(open)} + ${$(capex)} - ${$(close)} = ${$(dep)}`)], 'PP&E goes up by capital spending and down by depreciation.', find === 'close' ? `${n(open)} plus ${n(capex)} of spending less ${n(dep)} of depreciation is ${n(close)}.` : `It started at ${n(open)}, bought ${n(capex)}, and ended at ${n(close)}, so ${n(dep)} wore off.`),
        seconds: 35,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const open = r.step(120, 500, 10), old = r.step(10, 50, 1), price = r.step(24, 160, 4), life = r.pick([4, 5, 8, 10]), months = r.pick([3, 6, 9]), sold = r.step(5, 30, 1); return { open, old, price, life, months, sold, fresh: (price / life) * (months / 12) }; }, (v) => whole(v.fresh * 2) && v.fresh >= 1), dep = v.old + v.fresh, close = v.open + v.price - v.sold - dep, month = { 3: 'the start of October', 6: 'the start of July', 9: 'the start of April' }[v.months as 3];
      return {
        kind: 'number', prompt: `At ${month}, ${name} put new machines to work. It also sold some old ones during the year. What is depreciation for the calendar year, and where does PP&E end?`,
        show: [facts([fact('PP&E at the start of the year', v.open, 'usdm', 0), fact('Depreciation on what it already had', v.old, 'usdm', 0), fact('Cost of the new machines', v.price, 'usdm', 0), fact('Life of the new machines', `${v.life} years, spread evenly`), fact('Book value of the machines it sold', v.sold, 'usdm', 0)])],
        fields: [
          blank('dep', 'Depreciation', dep, 'usdm', { traps: [trap(v.old + v.price / v.life, `You took a full year on the new machines. They worked for ${v.months} months.`), trap(v.old + (v.price / v.life) * (1 - v.months / 12), `You counted the months before they arrived. They worked for ${v.months} months.`), trap(v.old, 'You left out the new machines.')] }),
          blank('close', 'PP&E at the end', close, 'usdm', { traps: [trap(close + v.sold, 'You left the old machines in. When they are sold, their book value comes out.'), trap(v.open + v.price - v.sold - v.old - v.price / v.life, `You took a full year on the new machines. They worked for ${v.months} months.`), trap(v.open - v.sold - dep, 'You left out what it bought.')] }),
        ],
        hints: [`How many months of the year did the new machines work?`, `A full year on them would be ${$(v.price / v.life)}.`],
        solution: solution(`Depreciation is ${$(dep)}, and PP&E ends at ${$(close)}.`, [step(`The new machines worked ${v.months} months out of 12.`, `${$(v.price)} / ${v.life} * ${v.months} / 12 = ${$(v.fresh)}`), step('Add the depreciation on the old equipment.', `${$(v.old)} + ${$(v.fresh)} = ${$(dep)}`), step('Then roll PP&E: what it bought, what it sold, what wore off.', `${$(v.open)} + ${$(v.price)} - ${$(v.sold)} - ${$(dep)} = ${$(close)}`)], 'Depreciation starts when the asset is put to work, so a purchase during the year gets part of a year.', `The new machines take ${n(v.price / v.life)} a year, and they worked ${v.months} months, so ${n(v.fresh)}. With the old equipment that is ${n(dep)}. PP&E is ${n(v.open)} plus ${n(v.price)}, less ${n(v.sold)} sold and ${n(dep)} worn off, or ${n(close)}.`),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => { const dep = r.step(5, 60, 1), age = r.step(2, 16, 1), left = r.step(1, 12, 1); return { dep, age, left, gross: dep * (age + left), used: dep * age }; }, (v) => v.age + v.left >= 8 && v.age + v.left <= 25 && whole((v.used / v.gross) * 100) && v.gross <= 900), worn = v.used / v.gross;
    return {
      kind: 'number', prompt: rng.pick([`How worn is the equipment at ${name}? The footnotes give you three numbers. Depreciation is spread evenly, and land is left out.`, `Before you take the capital spending plan of ${name} at face value, you want to know how old its equipment is. Depreciation is spread evenly, and land is left out.`]),
      show: [facts([fact('What the equipment cost', v.gross, 'usdm', 0), fact('Depreciation so far', v.used, 'usdm', 0), fact('Depreciation this year', v.dep, 'usdm', 0)])],
      fields: [
        blank('worn', 'Share of its life used up', worn, 'pct', { decimals: 0, traps: [trap(1 - worn, 'That is the share that is left.'), trap(v.dep / v.gross, 'That is what wears off in one year.')] }),
        blank('age', 'Average age', v.age, 'years', { traps: [trap(v.age + v.left, 'That is the whole life. Divide the depreciation so far, not the cost.'), trap(v.left, 'Those are the years left.')] }), blank('left', 'Years left', v.left, 'years', { traps: [trap(v.age + v.left, 'That is the whole life. Take off the years it has been used.'), trap(v.age, 'That is how old it is.')] }),
      ],
      hints: ['One year of use shows up as one year of depreciation. How many years’ worth has built up?', `What is left on the books is ${$(v.gross - v.used)}. At ${$(v.dep)} a year, how long does that last?`],
      solution: solution(`${pct(worn)} of its life is used up. It is about ${n(v.age)} years old with ${n(v.left)} to go.`, [step('Depreciation so far, as a share of what it cost.', `${$(v.used)} / ${$(v.gross)} = ${pct(worn)}`), step('Each year of age added one year of depreciation.', `${$(v.used)} / ${$(v.dep)} = ${n(v.age)}`), step('What is left on the books runs down at the same speed.', `(${$(v.gross)} - ${$(v.used)}) / ${$(v.dep)} = ${n(v.left)}`)], 'Depreciation so far, over depreciation this year, is about how old the equipment is.', `It cost ${n(v.gross)} and ${n(v.used)} has been depreciated, so ${pct(worn)} of its life is gone. At ${n(v.dep)} a year that makes it about ${n(v.age)} years old with ${n(v.left)} left. ${worn >= 0.6 ? 'That is old equipment, so I would expect capital spending to go up.' : worn > 0.4 ? 'It is about halfway through, so I would expect more of it to need replacing over the next few years.' : 'That is young equipment, so spending can stay low for a while.'}`),
      seconds: 90,
    };
  }),

  drill('acct.da/waterfall', 'Depreciation from a spending plan', [2, 3], (rng, level) => {
    const name = maker(rng), half = level === 3, v = draw(rng, (r) => { const life = r.pick([4, 5, 8, 10]), spend = years(3).map(() => r.step(10, 120, 2)), old0 = r.step(20, 60, 1), fade = r.int(2, 8), ppe = r.step(150, 500, 10); return { life, spend, old: years(3).map((i) => old0 - fade * i), ppe, each: spend.map((s) => s / life) }; }, (v) => whole(...v.each.map((e) => (half ? e / 2 : e))) && new Set(v.spend).size === 3 && v.each.every((e) => e >= 2));
    const slice = (made: number, year: number) => (year < made ? 0 : v.each[made] * (half && year === made ? 0.5 : 1)), totalOf = (y: number) => v.old[y] + sum(years(3).map((k) => slice(k, y))), ends = years(3).map((y) => v.ppe + sum(v.spend.slice(0, y + 1)) - sum(years(y + 1).map(totalOf))), cell = (x: number, ...traps: (ReturnType<typeof trap> | false)[]) => ask(x, 'usdm', { decimals: 0, traps });
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `Turn the spending plan of ${name} into depreciation. New equipment lasts ${v.life} years, and its cost is spread evenly.${half ? ' Money goes out all through the year, so take half a year of depreciation in the year it is spent.' : ' It is bought on the first day of each year, so take a full year.'}${half ? ` PP&E is ${$(v.ppe)} at the start.` : ''}`,
      show: [{ type: 'table', head: ['$ in millions', ...heads(3)], rows: [['Capital spending', ...v.spend]], decimals: 0 }], head: ['Depreciation, $ in millions', ...heads(3)],
      rows: [
        { label: 'On what it already has', cells: v.old },
        ...years(3).map((k) => ({ label: `On year ${k + 1} spending`, cells: years(3).map((y) => (y < k ? '' : cell(slice(k, y), half && y === k && trap(v.each[k], 'That is a full year. In the year it is spent, take half.'), half && y > k && trap(v.each[k] / 2, 'Only the first year is a half. After that take the full amount.'), trap(v.spend[k], `That is what it spent. Spread it over ${v.life} years.`)))) })),
        { label: 'Total depreciation', cells: years(3).map((y) => cell(totalOf(y), trap(totalOf(y) - v.old[y], 'You left out the equipment it already has.'), y > 0 && trap(v.old[y] + slice(y, y), 'Equipment bought in earlier years is still being depreciated.'))), total: true },
        ...(half ? [{ label: 'PP&E at the end of the year', cells: ends.map((e, y) => cell(e, trap(e + totalOf(y), 'You left out this year’s depreciation.'), trap(e - v.spend[y], 'You left out what it bought this year.'))) }] : []),
      ],
      hints: [`Each year’s spending makes its own row: ${v.life} equal slices, starting in the year it is spent.`, `Year 1 spending is ${$(v.spend[0])}, so a full year of it is ${$(v.each[0])}.`],
      solution: solution(`Depreciation is ${list(years(3).map((y) => $(totalOf(y))))}.${half ? ` PP&E ends at ${$(ends[2])}.` : ''}`, [
        ...years(3).map((k) => step(`Year ${k + 1} spending, spread over ${v.life} years.${half ? ` Half of that in year ${k + 1}.` : ''}`, `${$(v.spend[k])} / ${v.life} = ${$(v.each[k])}`)), step('Add each column.', `${years(3).map((k) => $(slice(k, 2))).join(' + ')} + ${$(v.old[2])} = ${$(totalOf(2))}`),
        ...(half ? [step('PP&E in year 1 is what was there, plus spending, less depreciation. Carry it on to year 3.', `${$(v.ppe)} + ${$(v.spend[0])} - ${$(totalOf(0))} = ${$(ends[0])}`)] : []),
      ], 'Every year of spending gets a row of its own, and each row runs for the life of the asset.', `Each year’s spending is spread over ${v.life} years, so depreciation builds up as the rows stack. It goes from ${n(totalOf(0))} to ${n(totalOf(2))}${half ? ', with half a year taken in the year the money is spent' : ''}.`),
      seconds: half ? 160 : 120,
    };
  }),

  drill('acct.da/read-capex', 'Spending against depreciation', [2], (rng) => {
    const name = maker(rng), p = rng.pick(PATTERNS), { capex, dep } = p.make(rng), first = rng.int(2016, 2019);
    return {
      kind: 'choice', prompt: rng.pick([`What has ${name} been doing with its equipment?`, `You have six years of capital spending and depreciation for ${name}. What is the story?`, `“Capital spending is just capital spending.” Look at ${name} and say what really happened.`]),
      show: [{ type: 'chart', chart: { kind: 'line', title: `${name}, $ in millions`, x: years(6).map((i) => first + i), series: [{ name: 'Capital spending', values: capex }, { name: 'Depreciation', values: dep }], unit: 'usdm' } }],
      options: options(p.says, p.because(capex, dep), PATTERNS.filter((q) => q !== p).map((q) => [q.says, p.not(q.id)])),
      hints: ['When spending is above depreciation, PP&E grows. When it is below, PP&E shrinks.', 'Compare the two lines year by year. Is the gap steady, growing, or only there once?'],
      solution: solution(`${p.says}.`, [step(p.because(capex, dep)), step(p.next)], 'Spending above depreciation grows the equipment. Spending below it runs the equipment down.', `${p.because(capex, dep)} ${p.next}`),
      seconds: 45,
    };
  }),
];
