/** Taxes: the books, the tax return, and what the company really pays. */
import { list } from '~/core/fmt';
import { $, chain, companyName, drill, fact, facts, many, n, pct, ps, spare, solution, step, trap, type Block, type Drill } from '~/drills/kit';
import { a, addsUp, ask, blank, cardSteps, deal, draw, maker, whole, type Card } from './_kit';

const TAX = 0.25;
const LIMIT = 0.8;
/** The rule as the question states it: 26 U.S.C. 172(a)(2), for losses that arose after 2017. */
const RULE = 'Under US federal rules, losses from earlier years can cover at most 80% of a year’s taxable profit. What is not used carries forward with no end date.';

/** Loss carryforward, year by year. A year that loses money adds to it. */
export function useLoss(start: number, profits: number[]): { used: number[]; taxable: number[]; tax: number[]; left: number[] } {
  let pool = start;
  const used: number[] = [], taxable: number[] = [], tax: number[] = [], left: number[] = [];
  for (const p of profits) { const u = p > 0 ? Math.min(pool, LIMIT * p) : 0; pool += p > 0 ? -u : -p; used.push(u); taxable.push(Math.max(0, p - u)); tax.push(TAX * Math.max(0, p - u)); left.push(pool); }
  return { used, taxable, tax, left };
}

const TIMING: Card[] = [
  ['The tax return depreciates machines faster than the books do', 'dtl', 'Tax is lower now and higher later. The company owes the difference in the end.'],
  ['The tax return deducts goodwill over 15 years. The books do not amortize it.', 'dtl', 'The tax return has taken a deduction the books have not. If the books ever catch up, or the business is sold, that tax comes due.'],
  ['A buyer wrote the target’s factories up in its books. The tax return keeps the old, lower cost.', 'dtl', 'The books will charge more depreciation than the tax return allows, so later tax bills are higher than the books suggest.'],
  ['The books count all the profit on a sale now. The tax return counts it as the cash comes in over three years.', 'dtl', 'The profit is booked and the tax on it comes later.'],
  ['The books show a gain on shares the company still holds. Tax is due when it sells them.', 'dtl', 'The profit is booked and the tax on it comes later.'],
  ['The company lost money, and can use the loss against later profit', 'dta', 'Later tax bills will be lower. That is worth something today.'],
  ['The books charge warranty repairs when the car is sold. The tax return waits until the repair is paid for.', 'dta', 'The books have taken a cost that the tax return will take later, so a deduction is still to come.'],
  ['The books set money aside for customers who may not pay. The tax return waits until they really fail to pay.', 'dta', 'A deduction is still to come, so later tax is lower.'],
  ['Stock pay is a cost in the books as staff earn it. The tax return deducts it when they get the shares.', 'dta', 'The books went first with a cost. The tax return follows, so later tax is lower.'],
  ['The tax return counts money from customers when it arrives. The books count it next year, when the work is done.', 'dta', 'The company has paid tax on income the books have not shown yet. It will not pay again.'],
  ['The books write old stock down now. The tax return allows it when the goods are scrapped.', 'dta', 'A deduction is still to come, so later tax is lower.'],
  ['Interest above the yearly limit cannot be deducted this year. It carries forward to later years.', 'dta', 'The books charged it all this year. The deduction comes later.'],
  ['A fine that can never be deducted', 'none', 'The gap never closes, so no later year is different. It only makes this year’s tax rate higher.'],
  ['Interest on city bonds, which is never taxed', 'none', 'It will not be taxed later either. It only makes this year’s tax rate lower.'],
  ['This year’s tax bill, which is due in April', 'none', 'That is a tax payable. It is this year’s bill, and it changes no later one.'],
  ['A tax credit for research, used this year', 'none', 'It cuts the bill for good, and it has been used. Nothing is left for later years.'],
];
const EASY = new Set([0, 3, 4, 5, 6, 7, 12, 13, 14]);

const SCHEDULES: Record<3 | 4, number[][]> = { 3: [[0.5, 0.3, 0.2], [0.6, 0.3, 0.1], [0.6, 0.2, 0.2], [1, 0, 0], [0.5, 0.4, 0.1]], 4: [[0.4, 0.3, 0.2, 0.1], [0.5, 0.3, 0.2, 0], [0.5, 0.3, 0.1, 0.1], [1, 0, 0, 0]] };
const cols = (count: number): string[] => ['$ in millions', ...Array.from({ length: count }, (_, i) => `Year ${i + 1}`)];
const total = (xs: number[]): number => xs.reduce((s, x) => s + x, 0);
const running = (xs: number[]): number[] => xs.map((_, i) => total(xs.slice(0, i + 1)));
const balance = (rows: (string | number)[][], title?: string): Block => ({ type: 'table', title, head: ['$ in millions', 'Last year', 'This year'], rows, decimals: 0 });

export const drills: Drill[] = [
  drill('acct.tax/asset-life', 'Two sets of depreciation', [2, 3], (rng, level) => {
    const name = maker(rng);
    if (level === 2) {
      const v = draw(rng, (r) => { const life = r.pick([3, 4] as const), cost = r.step(60, 240, 12), shares = r.pick(SCHEDULES[life]); return { life, cost, shares, profit: r.step(40, 320, 4) }; }, (v) => { const book = v.cost / v.life, dep = v.shares.map((s) => s * v.cost); return whole(...[book, ...dep].flatMap((d) => [d, TAX * (v.profit - d)])) && v.profit >= Math.max(...dep) + 8 && v.profit <= 2.2 * Math.max(...dep); }), book = v.cost / v.life, dep = v.shares.map((s) => s * v.cost), expense = TAX * (v.profit - book), paid = dep.map((d) => TAX * (v.profit - d)), dtl = running(paid.map((p) => expense - p)), years = v.shares.map((_, i) => i);
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} buys a machine for ${$(v.cost)}. The books spread it evenly over ${v.life} years. The tax return deducts it faster. Profit before depreciation is ${$(v.profit)} every year, and the tax rate is 25%. What tax do the books show, what does it really pay, and how much tax has been put off?`,
        show: [{ type: 'table', head: cols(v.life), rows: [['Depreciation in the books', ...years.map(() => book)], ['Depreciation on the tax return', ...dep]], decimals: 0 }], head: cols(v.life),
        rows: [
          { label: 'Tax expense in the books', cells: years.map((i) => ask(expense, 'usdm', { decimals: 0, traps: [trap(paid[i], 'That is the bill from the tax return. The books use their own depreciation.'), trap(TAX * v.profit, 'You left out depreciation.')] })) },
          { label: 'Tax paid', cells: years.map((i) => ask(paid[i], 'usdm', { decimals: 0, traps: [trap(expense, 'That is the tax in the books. The bill comes from the tax return, which uses the faster schedule.'), dep[i] > 0 && trap(TAX * v.profit, 'You left out depreciation.')] })) },
          { label: 'Deferred tax liability, end of year', cells: years.map((i) => ask(dtl[i], 'usdm', { decimals: 0, traps: [i > 0 && trap(expense - paid[i], 'That is only this year’s part. The balance adds up all the years so far.'), trap(-dtl[i], 'Tax has been put off, so the company owes it. Put it as a plus.'), trap(dep[i] - book, i ? 'That is this year’s gap in depreciation. Take 25% of it and add that to last year’s balance.' : 'That is the gap in depreciation. The tax on it is 25% of that.')] })), total: true },
        ],
        hints: ['Work out profit twice: once with the books’ depreciation and once with the tax return’s. Tax is 25% of each.', `In year 1 the books show profit of ${$(v.profit - book)}, and the tax return shows ${$(v.profit - dep[0])}.`],
        solution: solution(`The books show ${$(expense)} of tax every year. It pays ${list(paid.map((p) => $(p)))}. The liability builds up to ${$(Math.max(...dtl))} and ends at zero.`, [
          step('Tax in the books, every year.', `(${$(v.profit)} - ${$(book)}) * 25% = ${$(expense)}`), step('Tax paid in year 1.', `(${$(v.profit)} - ${$(dep[0])}) * 25% = ${$(paid[0])}`), step('The difference is put off, so it is a liability.', `${$(expense)} - ${$(paid[0])} = ${$(dtl[0])}`),
          step(`Do the same each year and keep a running total. In year 2 the difference is ${$(expense - paid[1])}.`, `${chain([['', dtl[0]], ['', expense - paid[1]]])} = ${$(dtl[1])}`), step(`Over ${v.life} years the total is the same either way.`, `${paid.map((p) => $(p)).join(' + ')} = ${v.life} * ${$(expense)} = ${$(total(paid))}`),
        ], 'Faster depreciation on the tax return puts tax off. It never makes it go away.', `The tax return deducts more at first, so the company pays ${$(paid[0])} in year 1 while the books show ${$(expense)}. The ${$(dtl[0])} gap is a deferred tax liability. Later the tax return runs out of deductions, the company pays more than the books show, and the liability goes back to zero.`),
        seconds: 160,
      };
    }
    const [shape, x0] = [rng.pick(['flat', 'growing', 'stops'] as const), 16 * rng.int(2, 9)], spend = { flat: [x0, x0, x0, x0], growing: [x0, x0 + 16, x0 + 32, x0 + 48], stops: [x0, x0, 0, 0] }[shape], book = spend.map((_, i) => total(spend.slice(0, i + 1)) / 4), dtl = running(spend.map((s, i) => TAX * (s - book[i])));
    const lesson = { flat: 'Spending is flat, so the liability stops growing once old machines run out as fast as new ones come in. It also never comes due while the company keeps buying.', growing: 'Spending keeps growing, so new deductions always outrun old ones, and the liability keeps growing.', stops: 'It stopped buying after year 2, so there are no new deductions and the tax it put off starts to come due.' }[shape];
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} buys machines every year${shape === 'stops' ? ' for two years, and then stops' : ''}. Each one lasts four years in the books, with a full year of depreciation in the year it is bought. The tax return deducts the whole price in that first year. The tax rate is 25%. What happens to the deferred tax liability?`,
      head: cols(4), rows: [
        { label: 'Machines bought, all deducted for tax', cells: spend },
        { label: 'Depreciation in the books', cells: book.map((b, i) => ask(b, 'usdm', { decimals: 0, traps: [i > 0 && trap(spend[i] / 4, 'That is only the machines bought this year. The older ones are still wearing out.'), trap(spend[i], 'That is what the tax return deducts. The books spread it over four years.')] })) },
        { label: 'Deferred tax liability, end of year', cells: dtl.map((d, i) => ask(d, 'usdm', { decimals: 0, traps: [i > 0 && trap(d - dtl[i - 1], 'That is only this year’s change. Add what was there before.'), trap(total(spend.slice(0, i + 1)) - total(book.slice(0, i + 1)), 'That is the gap in deductions. The tax on it is 25% of that.')] })), total: true },
      ],
      hints: ['Each year the books charge a quarter of every machine bought so far.', `In year 1 the tax return deducts ${$(spend[0])} and the books charge ${$(book[0])}. Tax on the gap is put off.`],
      solution: solution(`The liability goes ${list(dtl.map((d) => $(d)))}.`, [step('In year 1 the gap is what the tax return deducts, less what the books charge. Tax on it is put off.', `(${$(spend[0])} - ${$(book[0])}) * 25% = ${$(dtl[0])}`), step('In year 2 the books charge both sets of machines.', `(${$(spend[0])} + ${$(spend[1])}) / 4 = ${$(book[1])}`), step('Add tax on the new gap.', `${$(dtl[0])} + (${$(spend[1])} - ${$(book[1])}) * 25% = ${$(dtl[1])}`), step(`Do the same for years 3 and 4. ${lesson}`)], 'A deferred tax liability from depreciation only comes due when a company slows its spending.', `Each year the tax return deducts all of the new machines, and the books charge a quarter of the last four years’ worth. Tax on the gap builds up as a liability. ${lesson} ${shape === 'stops' ? 'That is real tax to be paid, so here I would treat it more like debt.' : 'That is why many bankers do not count it as debt.'}`),
      seconds: 150,
    };
  }),

  drill('acct.tax/nol', 'Using up old losses', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const profit = rng.step(40, 300, 20), loss = rng.chance(0.65) ? LIMIT * profit + rng.step(4, 120, 2) : rng.step(8, LIMIT * profit - 4, 2), r = useLoss(loss, [profit]), bound = loss > LIMIT * profit;
      return {
        kind: 'number', prompt: `${name} has ${$(loss)} of losses from earlier years. This year it makes a taxable profit of ${$(profit)} before using them. ${RULE} The tax rate is 25%. What does it pay, and how much of the loss is left?`,
        fields: [
          blank('tax', 'Tax paid this year', r.tax[0], 'usdm', { traps: [bound && trap(0, 'Old losses can cover at most 80% of the profit, however big they are. The other 20% is taxed.'), spare(Math.max(0, profit - loss) * TAX, 'You used all of the loss. It can cover at most 80% of the profit.'), trap(profit * TAX, 'You did not use the loss.'), trap(r.taxable[0], 'That is the profit that is taxed. The tax is 25% of it.'), trap(r.used[0] * TAX, 'That is the tax it saves.'), !bound && trap(profit * (1 - LIMIT) * TAX, 'The 80% limit is a ceiling. The loss is smaller than that, so it can only cover what there is.')] }),
          blank('left', 'Loss left for later years', r.left[0], 'usdm', { traps: [trap(Math.max(0, loss - profit), 'It can only use 80% of the profit this year.'), trap(loss, 'Take off what it used this year.'), trap(r.used[0], 'That is what it used.'), bound && spare(0, 'It could not use all of it this year.')] }),
        ],
        hints: ['What is 80% of this year’s profit? Is the loss bigger or smaller than that?', `80% of the profit is ${$(LIMIT * profit)}, and it has ${$(loss)} of losses.`],
        solution: solution(`It pays ${$(r.tax[0])}, and ${r.left[0] ? `${$(r.left[0])} of the loss is left` : 'no loss is left'}.`, [step('Find the most it can use.', `${$(profit)} * 80% = ${$(LIMIT * profit)}`), step(bound ? 'The loss is bigger than that, so it uses the maximum.' : `The loss is only ${$(loss)}, so it uses all of it.`, `${$(profit)} - ${$(r.used[0])} = ${$(r.taxable[0])}`), step('Tax what is left of the profit.', `${$(r.taxable[0])} * 25% = ${$(r.tax[0])}`), step('Take what it used off the loss.', `${$(loss)} - ${$(r.used[0])} = ${$(r.left[0])}`)], 'Use the smaller of the loss and 80% of the profit. So these losses alone never bring the tax on a profitable year to zero.', bound ? `The loss can cover at most 80% of ${n(profit)}, so ${n(r.used[0])}. The other ${n(r.taxable[0])} is taxed at 25%, which is ${$(r.tax[0])}. That leaves ${n(r.left[0])} for later years.` : `80% of ${n(profit)} is ${n(LIMIT * profit)}, and the loss is only ${n(loss)}, so it uses all of it. Tax on the other ${n(r.taxable[0])} at 25% is ${$(r.tax[0])}.`),
        seconds: 60,
      };
    }
    if (level === 2) {
      const early = rng.chance(0.5), v = draw(rng, (r) => { const a = 20 * r.int(1, 4), up = 20 * r.int(1, 3), profits = [a, a + up, a + up + 20 * r.int(0, 3), 0]; profits[3] = profits[2] + 20 * r.int(0, 3); if (early) profits[0] = -20 * r.int(1, 5); return { profits, loss: r.step(40, 260, 10) }; }, (v) => { const r = useLoss(v.loss, v.profits); return r.used[1] > 0 && r.used[2] > 0 && r.left[1] > 0 && r.left[2] < r.left[1] && r.left[3] < 0.5 * r.left[1] && whole(...r.used, ...r.tax, ...r.left); }), r = useLoss(v.loss, v.profits), first = early ? 1 : 0, last = r.left.findIndex((x) => x === 0);
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} starts with ${$(v.loss)} of losses from earlier years${early ? ', and loses money once more in year 1' : ''}. ${RULE} The tax rate is 25%. Fill in the four years.`, head: cols(4),
        rows: [
          { label: 'Taxable profit before old losses', cells: v.profits },
          { label: 'Old losses used', cells: r.used.map((u, i) => (v.profits[i] < 0 ? '' : ask(u, 'usdm', { decimals: 0, traps: [trap(Math.min(v.profits[i], i ? r.left[i - 1] : v.loss), 'It can only cover 80% of the profit.'), trap(LIMIT * v.profits[i], 'That is the limit, and there is less than that left.')] }))) },
          { label: 'Tax paid', cells: r.tax.map((t, i) => ask(t, 'usdm', { decimals: 0, traps: [trap(TAX * v.profits[i], v.profits[i] < 0 ? 'It made a loss, so there is nothing to tax. The government does not pay it back.' : 'You did not use the old losses.'), trap(r.taxable[i], 'That is the profit that is taxed. The tax is 25% of it.')] })), total: true },
          { label: 'Losses left, end of year', cells: r.left.map((x, i) => ask(x, 'usdm', { decimals: 0, traps: [v.profits[i] < 0 && trap(v.loss + v.profits[i], 'A new loss adds to the pile.'), v.profits[i] < 0 && trap(v.loss, 'Add this year’s loss.')] })) },
        ],
        hints: [early ? 'A year with a loss adds to the pile and pays no tax. A year with a profit uses the pile, up to 80% of that profit.' : 'Each year, use the smaller of what is left and 80% of the profit.', `In year ${first + 1}, 80% of the profit is ${$(LIMIT * v.profits[first])}.`],
        solution: solution(`It pays ${list(r.tax.map((t) => $(t)))}.`, [
          ...(early ? [step('Year 1 is a loss. No tax, and the pile grows.', `${$(v.loss)} + ${$(-v.profits[0])} = ${$(r.left[0])}`)] : []),
          ...[first, first + 1, first + 2, first + 3].filter((i) => i < 4).map((i) => step(r.used[i] ? `Year ${i + 1}: 80% of the profit is ${$(LIMIT * v.profits[i])}, and ${$(i ? r.left[i - 1] : v.loss)} is left to use. It uses ${$(r.used[i])}.` : `Year ${i + 1}: the losses are gone, so all of the profit is taxed.`, `(${$(v.profits[i])} - ${$(r.used[i])}) * 25% = ${$(r.tax[i])}`)),
        ], 'Each year, use the smaller of what is left and 80% of the profit. Tax the rest.', `Each year I use the smaller of the losses left and 80% of the profit, and tax the rest at 25%. ${last >= 0 ? `The losses are used up in year ${last + 1}, so after that it pays full tax.` : `After four years ${$(r.left[3])} is still there.`} In a model I would show the losses as their own schedule, because the tax rate jumps when they run out.`),
        seconds: 170,
      };
    }
    const saved = (v: { rate: number; profit: number; span: number }): number[] => Array.from({ length: v.span }, (_, i) => (TAX * LIMIT * v.profit) / (1 + v.rate) ** (i + 1));
    const v = draw(rng, (r) => ({ rate: r.pick([0.08, 0.1, 0.12]), profit: r.step(50, 250, 25), span: r.pick([2, 3, 4]) }), (v) => addsUp(1, total(saved(v)), ...saved(v)));
    const { rate, profit, span } = v, loss = LIMIT * profit * span, save = TAX * LIMIT * profit, sum = save * span, parts = saved(v), worth = total(parts);
    return {
      kind: 'number', prompt: `You are valuing ${name} with a DCF that taxes every dollar of profit. On top of that, it has ${$(loss)} of losses from earlier years. It expects a taxable profit of ${$(profit)} a year. ${RULE} The tax rate is 25%. What are the losses worth today at ${a(pct(rate))} discount rate, with tax paid at the end of each year?`,
      fields: [
        blank('save', 'Tax saved each year', save, 'usdm', { traps: [trap(TAX * profit, 'It can only cover 80% of the profit.'), trap(LIMIT * profit, 'That is the loss it uses. The saving is 25% of it.')] }), blank('years', 'Years until they are used up', span, 'years', { decimals: 0, traps: [trap(loss / profit, 'It can only use 80% of the profit each year.')] }),
        blank('worth', 'Worth today', worth, 'usdm', { within: { rel: 0.01 }, traps: [trap(sum, 'That is the total saved. It comes in over several years, so discount it.'), trap(loss, 'That is the loss. It saves 25% of that.'), trap(sum / (1 + rate) ** span, 'You discounted all of it from the last year. Each year’s saving comes at its own time.')] }),
      ],
      hints: [`How much of the loss can it use each year?`, `It uses ${$(LIMIT * profit)} a year, which lasts ${many(span, 'year')}.`],
      solution: solution(`They save ${$(save)} a year for ${many(span, 'year')}, worth ${$(worth, 1)} today.`, [step('What it can use each year.', `${$(profit)} * 80% = ${$(LIMIT * profit)}`), step('The tax that this saves.', `${$(LIMIT * profit)} * 25% = ${$(save)}`), step('How long the losses last.', `${$(loss)} / ${$(LIMIT * profit)} = ${span}`), step('Discount each year’s saving.', `${parts.map((p) => $(p, 1)).join(' + ')} = ${$(worth, 1)}`)], 'Losses are worth the tax they save, year by year, discounted.', `They save ${$(save)} a year for ${many(span, 'year')}, ${$(sum)} in all, and about ${$(worth, 0)} in today’s money. I add that to the value from the DCF. One warning: if someone buys the company, another rule limits how fast the new owner can use them, so they may be worth less to a buyer.`),
      seconds: 120,
    };
  }),

  drill('acct.tax/effective', 'What rate does it really pay?', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ ebit: r.step(80, 400, 5), interest: r.step(10, 80, 5), rate: r.pick([0.15, 0.18, 0.2, 0.22, 0.24, 0.25, 0.28, 0.3, 0.35]) }), (v) => { const p = v.ebit - v.interest; return p >= 50 && whole(p * v.rate) && v.interest >= 0.05 * v.ebit; }), before = v.ebit - v.interest, tax = before * v.rate, ni = before - tax, told = rng.chance(0.5);
      return {
        kind: 'number', prompt: rng.pick([`What is the effective tax rate of ${name}?`, `What share of its pre-tax profit does ${name} show as tax?`]),
        show: [facts([fact('EBIT', v.ebit, 'usdm', 0), fact('Interest expense', v.interest, 'usdm', 0), told ? fact('Tax expense', tax, 'usdm', 0) : fact('Net income', ni, 'usdm', 0)])],
        fields: [blank('rate', 'Effective tax rate', v.rate, 'pct', { traps: [trap(tax / v.ebit, 'You divided by EBIT. Interest comes off before tax does.'), trap(ni / before, 'That is the share it keeps. The rate is the share that goes in tax.'), trap(tax / ni, 'You divided by net income. Tax is a share of profit before tax.'), !told && trap((v.ebit - ni) / v.ebit, 'That treats interest as a tax.')] })],
        hints: ['Tax is a share of profit before tax. What is profit before tax?', `Profit before tax is ${$(before)}.`],
        solution: solution(`${pct(v.rate)}.`, [step('Take interest off EBIT.', `${$(v.ebit)} - ${$(v.interest)} = ${$(before)}`), ...(told ? [] : [step('Tax is what is missing between that and net income.', `${$(before)} - ${$(ni)} = ${$(tax)}`)]), step('Divide tax by profit before tax.', `${$(tax)} / ${$(before)} = ${pct(v.rate)}`)], 'Effective tax rate is tax expense over profit before tax.', `Profit before tax is ${n(before)} and tax is ${n(tax)}, so the effective rate is ${pct(v.rate)}.`),
        seconds: 40,
      };
    }
    if (level === 2) {
      const way = rng.pick(['abroad', 'never', 'credit'] as const);
      if (way === 'abroad') {
        const v = draw(rng, (r) => ({ share: r.step(0.2, 0.7, 0.1), abroad: r.pick([0.1, 0.12, 0.15, 0.18, 0.3]), profit: r.step(100, 500, 50) }), (v) => whole(v.profit * v.share * v.abroad, v.profit * (1 - v.share) * TAX)), rate = v.share * v.abroad + (1 - v.share) * TAX;
        return {
          kind: 'number', prompt: `${name} earns ${pct(v.share)} of its pre-tax profit abroad, where it pays ${pct(v.abroad)}. The rest is earned at home and taxed at 25%. What is its effective tax rate? Suppose there is no further tax on profit earned abroad.`,
          fields: [blank('rate', 'Effective tax rate', rate, 'pct', { traps: [trap((v.abroad + TAX) / 2, 'That is the plain average. Give each rate its share of the profit.'), trap((1 - v.share) * v.abroad + v.share * TAX, 'The shares are the wrong way round.'), trap(TAX, 'That is the rate at home.')] })],
          hints: ['Work out the tax on $100 of profit. How much of it is abroad?', `$${n(100 * v.share)} of every $100 is taxed at ${pct(v.abroad)}, and the rest at 25%.`],
          solution: solution(`${pct(rate)}.`, [step('Tax abroad, for each $100 of profit.', `$${n(100 * v.share)} * ${pct(v.abroad)} = ${ps(100 * v.share * v.abroad)}`), step('Tax at home.', `$${n(100 * (1 - v.share))} * 25% = ${ps(100 * (1 - v.share) * TAX)}`), step('Add them.', `${ps(100 * v.share * v.abroad)} + ${ps(100 * (1 - v.share) * TAX)} = ${ps(100 * rate)}`)], 'A mixed rate is each rate times its share of the profit.', `${pct(v.share)} at ${pct(v.abroad)} and ${pct(1 - v.share)} at 25% comes to ${pct(rate)}. If the mix moves ${v.abroad < TAX ? 'towards home, the rate goes up' : 'towards home, the rate goes down'}, even though no law has changed.`),
          seconds: 60,
        };
      }
      if (way === 'never') {
        const v = draw(rng, (r) => ({ profit: r.step(100, 400, 20), free: r.step(0, 40, 4), fine: r.step(0, 40, 4) }), (v) => v.free + v.fine >= 12 && v.free !== v.fine), taxed = v.profit - v.free + v.fine, tax = taxed * TAX, rate = tax / v.profit;
        return {
          kind: 'number', prompt: `${name} made ${$(v.profit)} before tax.${v.free ? ` That includes ${$(v.free)} of interest on city bonds, which is never taxed.` : ''}${v.fine ? ` ${v.free ? 'It also' : 'It'} paid ${a($(v.fine))} fine, which came off that profit and can never be deducted.` : ''} The tax rate is 25%. What does it pay in tax, and what is its effective rate?`,
          fields: [blank('tax', 'Tax', tax, 'usdm', { traps: [trap(v.profit * TAX, 'That is 25% of the profit in the books. The tax office counts a different profit.'), trap((v.profit + v.free - v.fine) * TAX, v.free && v.fine ? 'Both went the wrong way. Income that is never taxed comes off, and a cost that is not allowed goes back on.' : v.free ? 'That went the wrong way. Income that is never taxed comes off.' : 'That went the wrong way. The fine is not allowed, so it goes back on.'), v.free > 0 && v.fine > 0 && trap((v.profit - v.free - v.fine) * TAX, 'The fine has already come off the profit in the books. It is not allowed, so put it back.')] }), blank('rate', 'Effective tax rate', rate, 'pct', { traps: [trap(TAX, 'That is the rate in the law. Divide the tax by the profit in the books.'), spare(tax / taxed, 'You divided by taxable profit. The effective rate uses the profit in the books.')] })],
          hints: ['What profit does the tax office see?', `It sees ${$(taxed)}.`],
          solution: solution(`${$(tax)}, an effective rate of ${pct(rate, 1)}.`, [step(v.free && v.fine ? 'Take off what is never taxed, and put back what is never allowed.' : v.free ? 'Take off what is never taxed.' : 'Put back what is never allowed.', `${chain([['', v.profit], ['', -v.free], ['', v.fine]])} = ${$(taxed)}`), step('Tax that at 25%.', `${$(taxed)} * 25% = ${$(tax)}`), step('Divide by the profit in the books.', `${$(tax)} / ${$(v.profit)} = ${pct(rate, 1)}`)], 'Gaps that never close move the effective rate. Gaps that close later become deferred tax.', `The tax office sees ${n(taxed)}, because ${[v.free ? 'the bond interest is never taxed' : '', v.fine ? 'the fine is never deductible' : ''].filter(Boolean).join(' and ')}. Tax is ${$(tax)}, and over ${n(v.profit)} of book profit that is ${pct(rate, 1)}. These gaps never close, so there is no deferred tax.`),
          seconds: 80,
        };
      }
      const v = draw(rng, (r) => ({ profit: r.step(100, 500, 20), credit: r.step(2, 30, 1) }), (v) => v.credit <= 0.12 * v.profit && whole((v.credit / v.profit) * 200)), tax = v.profit * TAX - v.credit, rate = tax / v.profit;
      return {
        kind: 'number', prompt: `${name} made ${$(v.profit)} before tax. It has ${a($(v.credit))} tax credit for research. The tax rate is 25%. What does it pay, and what is its effective rate? What would it pay if the ${$(v.credit)} were a deduction?`,
        fields: [blank('tax', 'Tax with the credit', tax, 'usdm', { traps: [trap((v.profit - v.credit) * TAX, 'You took it off profit. That is a deduction. A credit comes straight off the tax.'), trap(v.profit * TAX, 'You left out the credit.')] }), blank('rate', 'Effective tax rate', rate, 'pct', { traps: [trap(TAX, 'That is before the credit.'), trap(((v.profit - v.credit) * TAX) / v.profit, 'That is the rate with a deduction. A credit comes straight off the tax.')] }), blank('ded', 'Tax if it were a deduction', (v.profit - v.credit) * TAX, 'usdm', { traps: [trap(tax, 'That is with the credit. A deduction comes off profit, so it saves only 25% of it.')] })],
        hints: ['A deduction comes off profit. What does a credit come off?', `Tax before the credit is ${$(v.profit * TAX)}.`],
        solution: solution(`${$(tax)} with the credit, a rate of ${pct(rate)}. With a deduction it would be ${$((v.profit - v.credit) * TAX)}.`, [step('Tax before the credit.', `${$(v.profit)} * 25% = ${$(v.profit * TAX)}`), step('The credit comes straight off.', `${$(v.profit * TAX)} - ${$(v.credit)} = ${$(tax)}`), step('Effective rate.', `${$(tax)} / ${$(v.profit)} = ${pct(rate)}`), step('A deduction comes off profit before tax is worked out, so it saves less.', `(${$(v.profit)} - ${$(v.credit)}) * 25% = ${$((v.profit - v.credit) * TAX)}`)], 'A credit saves its full amount. A deduction saves its amount times the tax rate.', `The credit saves all ${$(v.credit)}, so tax is ${$(tax)} and the rate ${pct(rate)}. As a deduction it would save only a quarter of that.`),
        seconds: 80,
      };
    }
    const good = rng.chance(0.6), v = draw(rng, (r) => ({ profit: r.step(150, 500, 10), rate: r.pick([0.21, 0.22, 0.23, 0.24, 0.25, 0.26]), once: r.step(5, 45, 1), next: r.step(200, 600, 10) }), (v) => { const tax = v.profit * v.rate + (good ? -v.once : v.once); return whole(v.profit * v.rate, v.next * v.rate, (tax / v.profit) * 1000) && tax > 0 && v.next > v.profit && v.next <= 1.3 * v.profit && v.once >= 0.03 * v.profit; }), tax = v.profit * v.rate + (good ? -v.once : v.once), shown = tax / v.profit;
    const cause = good ? rng.pick([`Settling an old case with the tax office cut that by ${$(v.once)}`, `Tax expense was cut by ${$(v.once)}, because an old loss it had given up on turned out to be usable`]) : rng.pick([`Tax expense includes ${a($(v.once))} charge, because a cut in tax rates made its deferred tax assets worth less`, `Tax expense includes ${$(v.once)} for an old case it lost against the tax office`]);
    return {
      kind: 'number', prompt: `${name} made ${$(v.profit)} before tax and shows ${$(tax)} of tax expense. ${cause}. You are forecasting next year, with ${$(v.next)} of profit before tax. What rate did it report, what rate should you use, and what tax does that give?`,
      fields: [blank('shown', 'Rate as reported', shown, 'pct', { traps: [trap(v.rate, 'That is without the one-time item. The reported rate uses tax expense as shown.')] }), blank('rate', 'Rate for the forecast', v.rate, 'pct', { traps: [trap(shown, 'That includes something that will not happen again.'), trap((tax + (good ? -v.once : v.once)) / v.profit, good ? 'The one-time gain made tax lower. To take it out, add it back.' : 'The one-time charge made tax higher. To take it out, take it off.')] }), blank('tax', 'Tax expense next year', v.next * v.rate, 'usdm', { decimals: 0, traps: [trap(v.next * shown, 'You used the reported rate, which includes something that will not happen again.')] })],
      hints: ['What would tax have been without the one-time item?', `Without it, tax would have been ${$(v.profit * v.rate)}.`],
      solution: solution(`It reported ${pct(shown, 1)}. Use ${pct(v.rate)}, which gives ${$(v.next * v.rate)}.`, [step('Rate as reported.', `${$(tax)} / ${$(v.profit)} = ${pct(shown, 1)}`), step('Take out the item that will not repeat.', `${$(tax)} ${good ? '+' : '-'} ${$(v.once)} = ${$(v.profit * v.rate)}`), step('The rate without it.', `${$(v.profit * v.rate)} / ${$(v.profit)} = ${pct(v.rate)}`), step('Use that for next year.', `${$(v.next)} * ${pct(v.rate)} = ${$(v.next * v.rate)}`)], 'Forecast with the rate a normal year would show, without one-time items.', `The reported ${pct(shown, 1)} is ${good ? 'flattered' : 'pushed up'} by a one-time ${good ? 'gain' : 'charge'} of ${n(v.once)}. Without it the rate is ${pct(v.rate)}, so I would use that and get ${$(v.next * v.rate)} next year.`),
      seconds: 100,
    };
  }),

  drill('acct.tax/which-one', 'Pay less later, or more?', [1, 2], (rng, level) => {
    const cards = deal(rng, level === 1 ? TIMING.filter((_, i) => EASY.has(i)) : TIMING, level === 1 ? { dtl: 2, dta: 2, none: 1 } : { dtl: rng.int(2, 3), dta: rng.int(2, 4), none: 2 });
    return {
      kind: 'sort', prompt: rng.pick(['Does each of these leave a deferred tax asset, a deferred tax liability, or neither?', 'What does each of these put on the balance sheet?', 'The books and the tax return do not always agree. What does each of these gaps leave behind?']),
      bins: [{ id: 'dta', label: 'Deferred tax asset' }, { id: 'dtl', label: 'Deferred tax liability' }, { id: 'none', label: 'Neither' }], cards,
      hints: ['Ask one thing: compared with what the books suggest, will later tax bills be lower or higher?', 'Lower later is an asset. Higher later is a liability. If the gap never closes, it is neither.'],
      solution: solution('Lower tax later is an asset. Higher tax later is a liability. A gap that never closes is neither.', cardSteps(cards), 'If the tax return takes a cost first, or counts income later, tax is put off and that is a liability. The other way round is an asset.', 'I ask who went first. If the tax return took the deduction first, tax is lower now and higher later, so there is a liability. If the books took the cost first, the deduction is still to come, so there is an asset.'),
      seconds: level === 1 ? 60 : 100,
    };
  }),

  drill('acct.tax/cash-tax', 'From tax expense to tax paid', [2, 3], (rng, level) => {
    const name = companyName(rng), v = draw(rng, (r) => ({ profit: r.step(120, 480, 20), dtl: r.int(10, 80), up: r.pick([-1, 1, 1, 1]) * r.int(2, 14), pay: r.int(4, 25), payUp: r.pick([-1, 1]) * r.int(1, 8), dta: r.int(8, 40), dtaUp: r.pick([-1, 1]) * r.int(1, 9) }), (v) => v.pay + v.payUp >= 2 && v.dtl + v.up >= 4 && v.dta + v.dtaUp >= 2 && v.up !== v.payUp && v.up !== -v.payUp && v.up !== v.dtaUp && Math.abs(v.payUp) !== Math.abs(v.dtaUp)), expense = v.profit * TAX;
    if (level === 2) {
      const paid = expense - v.up - v.payUp;
      return {
        kind: 'number', prompt: `${name} shows ${$(expense)} of tax expense this year. How much did it actually pay the tax office?`,
        show: [balance([['Income taxes payable', v.pay, v.pay + v.payUp], ['Deferred tax liability', v.dtl, v.dtl + v.up]], name)],
        fields: [blank('paid', 'Tax paid in cash', paid, 'usdm', { decimals: 0, traps: [trap(expense, 'That is the expense in the books. The changes in taxes payable and in deferred tax tell you how much more or less it paid.'), trap(expense - v.up, v.payUp > 0 ? 'You left out taxes payable. They went up, so part of this year’s bill is not paid yet.' : 'You left out taxes payable. They went down, so it also paid some of last year’s bill.'), trap(expense - v.payUp, v.up > 0 ? 'You left out deferred tax. That part is put off to later years.' : 'You left out deferred tax. The liability went down, so tax put off in earlier years was paid this year.'), trap(expense + v.up + v.payUp, 'Both changes went the wrong way. When a liability grows, less cash went out.')] })],
        hints: ['If the company owes more tax at the end than at the start, did it pay more or less than its expense?', `Taxes payable went ${v.payUp > 0 ? 'up' : 'down'} by ${$(Math.abs(v.payUp))}, and the deferred tax liability went ${v.up > 0 ? 'up' : 'down'} by ${$(Math.abs(v.up))}.`],
        solution: solution(`${$(paid)}.`, [step(`The deferred tax liability went ${v.up > 0 ? 'up, so that part of the expense was put off' : 'down, so tax put off earlier was paid this year'}.`, `${chain([['', expense], ['', -v.up]])} = ${$(expense - v.up)}`), step(`Taxes payable went ${v.payUp > 0 ? 'up, so part of this year’s bill is still to be paid' : 'down, so it also paid some of last year’s bill'}.`, `${chain([['', expense - v.up], ['', -v.payUp]])} = ${$(paid)}`)], 'Tax paid is tax expense, less the rise in what is owed or put off.', `Expense is ${n(expense)}. Deferred tax ${v.up > 0 ? 'takes off' : 'adds'} ${n(Math.abs(v.up))}, and taxes payable ${v.payUp > 0 ? 'takes off' : 'adds'} ${n(Math.abs(v.payUp))}, so the company paid ${n(paid)}.`),
        seconds: 60,
      };
    }
    const deferred = v.up - v.dtaUp, current = expense - deferred, paid = current - v.payUp, seen = current / TAX;
    return {
      kind: 'number', prompt: `${name} made ${$(v.profit)} before tax, and its tax rate is 25%. Work backwards from the balance sheet. What did it pay in tax, and what profit did it show on its tax return?`,
      show: [balance([['Deferred tax asset', v.dta, v.dta + v.dtaUp], ['Income taxes payable', v.pay, v.pay + v.payUp], ['Deferred tax liability', v.dtl, v.dtl + v.up]], name)],
      fields: [
        blank('paid', 'Tax paid in cash', paid, 'usdm', { decimals: 0, traps: [trap(expense, 'That is the expense in the books.'), trap(expense - v.up - v.dtaUp - v.payUp, 'The deferred tax asset went the wrong way. When it grows, more tax was paid now.'), trap(current, 'That is this year’s bill. Some of it may still be unpaid, or some of last year’s was paid now.'), trap(expense - v.up - v.payUp, 'You left out the deferred tax asset.')] }),
        blank('seen', 'Profit on the tax return', seen, 'usdm', { decimals: 0, traps: [trap(v.profit, 'That is the profit in the books. Deferred tax says the tax return showed something else.'), trap(paid / TAX, 'That uses the cash. Taxes payable only says when this year’s bill is paid.'), trap(v.profit + deferred / TAX, 'The gap went the wrong way. When tax is put off, the tax return shows less profit than the books.'), trap(v.profit - deferred, 'Deferred tax is 25% of the gap in profit. Divide it by the tax rate first.')] }),
      ],
      hints: ['Tax expense has two parts: this year’s bill, and tax moved to other years. The deferred lines give you the second part.', `Tax expense is ${$(expense)}. The deferred tax liability went ${v.up > 0 ? 'up' : 'down'} by ${$(Math.abs(v.up))}, and the asset went ${v.dtaUp > 0 ? 'up' : 'down'} by ${$(Math.abs(v.dtaUp))}.`],
      solution: solution(`It paid ${$(paid)}, and its tax return showed ${$(seen)} of profit.`, [step('Tax expense in the books.', `${$(v.profit)} * 25% = ${$(expense)}`), step('Tax moved to other years: the change in the liability, less the change in the asset.', `${chain([['', v.up], ['', -v.dtaUp]])} = ${$(deferred)}`), step('The rest is this year’s bill.', `${chain([['', expense], ['', -deferred]])} = ${$(current)}`), step(`Taxes payable went ${v.payUp > 0 ? 'up, so part of that is unpaid' : 'down, so it also paid some of last year’s bill'}.`, `${chain([['', current], ['', -v.payUp]])} = ${$(paid)}`), step('The bill is 25% of the profit on the tax return.', `${$(current)} / 25% = ${$(seen)}`)], 'Tax expense is this year’s bill plus deferred tax. The bill tells you the profit on the tax return.', `Expense is ${n(expense)}. ${deferred > 0 ? `Of that, ${n(deferred)} is not due this year` : `On top of that, ${n(-deferred)} that belongs to other years was due now`}, so this year’s bill was ${n(current)}, which means the tax return showed ${n(seen)} of profit against ${n(v.profit)} in the books. After the change in taxes payable it paid ${n(paid)}.`),
      seconds: 130,
    };
  }),
];
