/** What a producer is measured by: EBITDAX and why it has an X, failed wells under two sets of rules, multiples and what each one misses, what is left of a barrel, a lower oil price through three statements, the ceiling test, and a low multiple that is not cheap. */
import { ceilingTest, priceEffects, sideBySide, writeDownEffects } from '~/finance/energy/accounting';
import { afterUpkeep, ebitdax, flowingBarrel, multiples, netback } from '~/finance/energy/metrics';
import { drill, fact, facts, options, pct, plain, roundTo, solution, step, trap, type Drill } from '~/drills/kit';
import { addsUp, ask, blank, daily, DAYS, draw, each, lowTax, mx, producer, usd, whole } from './_kit';

const TAX = 0.25;
const lower = (s: string): string => s[0].toLowerCase() + s.slice(1);
const field = (s: string): string => s.split(' in ')[1];
/** "$45,000" */
const cash = (x: number): string => `$${plain(x, 0)}`;

export const drills: Drill[] = [
  drill('energy.metrics/x', 'What the X puts back', [1, 2], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => ({ sales: r.step(600, 2000, 50), costs: r.step(200, 900, 10), look: r.step(20, 120, 10) }), (v) => v.costs >= 0.3 * v.sales && v.costs <= 0.45 * v.sales && v.look >= 0.03 * v.sales && v.look <= 0.1 * v.sales), spent = v.sales - v.costs - v.look, kept = v.sales - v.costs;
      return {
        kind: 'grid', unit: 'usdm', prompt: `Two companies own the same wells in ${field(producer(rng))}. Each sells ${usd(v.sales)}, pays ${usd(v.costs)} to run the business, and spends ${usd(v.look)} on a search for more oil that finds nothing. One uses successful efforts, so a failed search is an expense. The other uses full cost, so it goes on the balance sheet. What does each one report? A cost is a negative number.`,
        head: ['$ in millions', 'Successful efforts', 'Full cost'],
        rows: [
          { label: 'Sales', cells: [{ given: v.sales }, { given: v.sales }] }, { label: 'Costs', cells: [{ given: -v.costs }, { given: -v.costs }] },
          { label: 'Exploration expense', cells: [ask(-v.look, 'usdm', { traps: [trap(v.look, 'It is a cost, so it is a negative number.'), trap(0, 'Under successful efforts a failed search is an expense at once.')] }), ask(0, 'usdm', { traps: [trap(-v.look, 'Under full cost the money goes on the balance sheet, and is no expense now.')] })] },
          { label: 'EBITDA', cells: [ask(spent, 'usdm', { traps: [trap(kept, 'Take off the exploration expense.')] }), ask(kept, 'usdm', { traps: [trap(spent, 'There is no exploration expense here.')] })] },
          { label: 'EBITDAX', cells: [ask(kept, 'usdm', { traps: [trap(spent, 'The X puts the exploration expense back.'), trap(spent - v.look, 'Add it back. You took it off twice.')] }), ask(kept, 'usdm', { traps: [trap(kept + v.look, 'There is no exploration expense to put back here.')] })] },
        ],
        hints: ['Which of the two has the failed search in its income statement?', 'The X is that expense, added back on top of EBITDA.'],
        solution: solution(`EBITDA is ${usd(spent)} for one and ${usd(kept)} for the other. EBITDAX is ${usd(kept)} for both.`, [
          step('Successful efforts charges the search now.', `${usd(v.sales)} - ${usd(v.costs)} - ${usd(v.look)} = ${usd(spent)}`), step('Full cost has no such expense.', `${usd(v.sales)} - ${usd(v.costs)} = ${usd(kept)}`), step('The X puts the expense back, and the two are the same.', `${usd(spent)} + ${usd(v.look)} = ${usd(kept)}`),
        ], 'EBITDAX is EBITDA before exploration expense. It is there because companies can choose between two sets of rules.', `The X is exploration expense. One company charges a failed search at once and the other puts it on the balance sheet, so EBITDA is ${usd(spent)} against ${usd(kept)} for the same wells. Add the ${usd(v.look)} back and both have ${usd(kept)}. The money is still gone, so I look at capital spending as well.`),
        seconds: 90,
      };
    }
    const v = { net: rng.step(60, 500, 10), interest: rng.step(30, 160, 10), tax: 0, dda: rng.step(200, 700, 10), look: rng.step(20, 90, 5), down: rng.step(100, 400, 25) }, tax = roundTo((v.net * TAX) / (1 - TAX), 0), x = ebitdax({ netIncome: v.net, interest: v.interest, tax, dda: v.dda, exploration: v.look, impairment: v.down });
    return {
      kind: 'number', prompt: `${producer(rng)} uses successful efforts. These are lines from its year. What are EBITDA and EBITDAX? Here the write-down of wells is still a cost in EBITDA, and EBITDAX leaves it out.`,
      show: [facts([fact('Net income', v.net, 'usdm'), fact('Interest', v.interest, 'usdm'), fact('Income tax', tax, 'usdm'), fact('DD&A', v.dda, 'usdm'), fact('Exploration expense', v.look, 'usdm'), fact('Write-down of wells', v.down, 'usdm')])],
      fields: [
        blank('ebitda', 'EBITDA', x.ebitda, 'usdm', { traps: [trap(x.ebitdax, 'That is EBITDAX. The exploration expense and the write-down are put back in it already.'), trap(x.ebitda + v.down, 'Many bankers put a write-down back here too, and call the result adjusted EBITDA. In this question it is still a cost in EBITDA.'), trap(x.ebitda + v.look, 'Exploration comes back with the X.'), trap(x.ebitda - v.dda, 'DD&A is the D and the A. The second D is depletion, the cost of the oil that was pumped out.')] }),
        blank('ebitdax', 'EBITDAX', x.ebitdax, 'usdm', { traps: [trap(x.ebitda + v.look, 'Put the write-down back as well. No cash left for it this year.'), trap(x.ebitda + v.down, 'The X itself is missing. Put exploration back.'), trap(x.ebitda, 'Now put back exploration and the write-down.')] }),
      ],
      hints: ['Start from net income and put things back, one line at a time.', `Net income, interest, tax and DD&A make ${usd(x.ebitda)}. What is still missing?`],
      solution: solution(`EBITDA is ${usd(x.ebitda)}, and EBITDAX is ${usd(x.ebitdax)}.`, [
        step('Put back interest, income tax and DD&A.', `${usd(v.net)} + ${usd(v.interest)} + ${usd(tax)} + ${usd(v.dda)} = ${usd(x.ebitda)}`), step('Then put back exploration and the write-down.', `${usd(x.ebitda)} + ${usd(v.look)} + ${usd(v.down)} = ${usd(x.ebitdax)}`),
      ], 'EBITDAX is EBITDA plus exploration expense, and plus write-downs of wells when there are any.', `EBITDA is ${usd(x.ebitda)}. The X is the ${usd(v.look)} of exploration, and I also put back the ${usd(v.down)} write-down, so EBITDAX is ${usd(x.ebitdax)}. The exploration did cost cash. It is put back so that companies with other rules can be compared.`),
      seconds: 70,
    };
  }),

  drill('energy.metrics/dry', 'Wells that find nothing', [2], (rng) => {
    const v = draw(rng, (r) => ({ wells: r.int(5, 12), each: r.pick([5, 8, 10, 12, 15, 20]), dry: r.int(1, 4), years: r.pick([4, 5, 8, 10]) }), (v) => v.dry <= 0.45 * v.wells && whole(((v.wells - v.dry) * v.each) / v.years, (v.wells * v.each) / v.years)), y = sideBySide({ wells: v.wells, each: v.each, dry: v.dry, produced: Array.from({ length: v.years }, () => 1 / v.years), cash: [1000], tax: TAX }), s = y.successful, f = y.full, good = (v.wells - v.dry) * v.each, all = v.wells * v.each, lost = v.dry * v.each;
    const first = s[0].exploration + s[0].depletion, later = s[1].depletion, even = f[0].depletion;
    return {
      kind: 'grid', unit: 'usdm', prompt: `A company drills ${v.wells} exploration wells at ${usd(v.each)} each in new parts of ${field(producer(rng))}. ${v.dry === 1 ? 'One of them finds' : `${v.dry} of them find`} nothing. The others give up the same amount of oil every year for ${v.years} years, starting now. How much cost shows up in its profit under each set of rules?`,
      head: ['$ in millions', 'Successful efforts', 'Full cost'],
      rows: [
        { label: 'Put on the balance sheet', cells: [ask(good, 'usdm', { traps: [trap(all, 'Successful efforts keeps only the wells that worked.')] }), ask(all, 'usdm', { traps: [trap(good, 'Full cost keeps every well, the failed ones as well.')] })] },
        { label: 'Cost in year one', cells: [ask(first, 'usdm', { traps: [trap(lost, 'The wells that worked are written off a little each year, and this is the first of them.'), trap(later, 'The failed wells are an expense at once.'), trap(even, 'That is full cost.')] }), ask(even, 'usdm', { traps: [trap(all, `Spread it over the ${v.years} years in which the oil comes out.`), trap(later, 'The failed wells are spread as well.')] })] },
        { label: 'Each later year', cells: [ask(later, 'usdm', { traps: [trap(even, 'The failed wells were charged in year one. Only the good ones are left.')] }), ask(even, 'usdm')] },
      ],
      hints: ['Successful efforts expenses a failed well at once. Full cost never does.', `What is on the balance sheet is spread evenly over ${v.years} years.`],
      solution: solution(`In year one successful efforts charges ${usd(first)} and full cost ${usd(even)}. After that it is ${usd(later)} against ${usd(even)}.`, [
        step('Successful efforts keeps the good wells and charges the failed ones now.', `${v.dry} * ${usd(v.each)} + ${usd(good)} / ${v.years} = ${usd(first)}`), step('In each later year only the good wells are written off.', `${usd(good)} / ${v.years} = ${usd(later)}`), step('Full cost spreads all of them.', `${usd(all)} / ${v.years} = ${usd(even)}`),
        step('Over all the years the total is the same.', `${usd(first)} + ${v.years - 1} * ${usd(later)} = ${v.years} * ${usd(even)}`),
      ], 'Full cost shows more profit at first and less later. The cash is the same.', `Under successful efforts the failed wells hit profit at once, so year one costs ${usd(first)}. Under full cost everything is spread, so it is ${usd(even)} every year. Full cost looks ${usd(first - even)} better in year one and ${usd(even - later)} worse in every year after. The company spent the same ${usd(all)} either way.`),
      seconds: 110,
    };
  }),

  drill('energy.metrics/multiples', 'Five ways to price a producer', [1, 2], (rng, level) => {
    const v = draw(rng, (r) => ({ made: r.step(40_000, 200_000, 10_000), x: r.step(400, 2400, 50), at: r.step(3, 6, 0.5), part: r.pick([0.15, 0.2, 0.25, 0.3]), proved: r.step(100, 900, 10), nav: r.pick([0.7, 0.8, 0.9, 1.1]), yields: r.pick([0.06, 0.08, 0.1, 0.12]) }), (v) => { const ev = v.x * v.at, margin = (v.x * 1e6) / (v.made * DAYS), life = (v.proved * 1e6) / (v.made * DAYS); return margin >= 20 && margin <= 42 && life >= 7 && life <= 14 && whole((ev * 1e6) / v.made / 500, (ev * v.part) / 5, (ev / v.proved) * 4); });
    const ev = v.x * v.at, debt = roundTo(ev * v.part, 4), equity = roundTo(ev - debt, 4), m = multiples({ equity, netDebt: debt, ebitdax: v.x, production: v.made, proved: v.proved, price: 40 * v.nav, nav: 40, freeCash: equity * v.yields }), get = (id: string): number => m.measures.find((one) => one.id === id)!.value, flowing = get('evFlowing');
    if (level === 1) return {
      kind: 'number', prompt: `The shares of ${lower(producer(rng))} are worth ${usd(equity)}. It has ${usd(debt)} of net debt, earns ${usd(v.x)} of EBITDAX a year and makes ${daily(v.made, 'boe')}. What is its enterprise value, how many times EBITDAX is that, and what is it for each flowing barrel? A flowing barrel is one boe a day.`,
      fields: [
        blank('ev', 'Enterprise value', m.ev, 'usdm', { traps: [trap(equity, 'Add the net debt. The barrels and the EBITDAX belong to lenders and shareholders together.'), trap(equity - debt, 'Add the net debt. Do not take it off.')] }), blank('x', 'EV / EBITDAX', get('evEbitdax'), 'x', { decimals: 1, traps: [trap(equity / v.x, 'That uses the shares alone. EBITDAX has to pay the lenders, too.')] }),
        blank('flowing', 'For each flowing barrel, in dollars', flowing, 'usd', { decimals: 0, traps: [trap((equity * 1e6) / v.made, 'That uses the shares alone.'), trap((v.x * 1e6) / v.made, 'That is a year of EBITDAX for each barrel a day.'), trap((ev * 1e6) / (v.made * DAYS), 'Divide by the barrels of one day, not of the whole year.')] }),
      ],
      hints: ['Start with what belongs to lenders and shareholders together.', `Enterprise value is ${usd(ev)}. Divide it by EBITDAX, and then by the barrels of one day.`],
      solution: solution(`${usd(ev)}, which is ${mx(v.at)} EBITDAX and ${cash(flowing)} for each flowing barrel.`, [step('Shares and net debt.', `${usd(equity)} + ${usd(debt)} = ${usd(ev)}`), step('Over a year of EBITDAX.', `${usd(ev)} / ${usd(v.x)} = ${mx(v.at)}`), step('Over the barrels of one day.', `${usd(ev)} / ${plain(v.made, 0)} = ${cash(flowing)}`)],
        'EBITDAX and barrels belong to everybody who paid for the company, so they go with enterprise value.', `Enterprise value is ${usd(ev)}. That is ${mx(v.at)} EBITDAX, and ${cash(flowing)} for each barrel it makes in a day. I would want to know how much of that is oil before I compared it with anybody else.`),
      seconds: 70,
    };
    const all = [
      { left: `EV / EBITDAX of ${mx(v.at)}`, right: 'What new wells cost, and how many are left to drill', why: 'It is a price for this year’s earnings. Two companies can earn the same and have two years of wells left, or fifteen.' }, { left: `${cash(flowing)} for each flowing barrel`, right: 'What a barrel earns, and how fast the wells fade', why: 'A barrel a day of old oil wells is worth far more than one of new gas wells.' },
      { left: `${each(get('evProved'))} for each proved barrel`, right: 'How soon the barrels come out', why: 'A barrel that comes out in twenty years counts the same here as one that comes out tomorrow.' }, { left: `Shares at ${mx(v.nav)} NAV`, right: 'Mistakes in the model behind it', why: 'NAV looks at everything, but it rests on a price forecast, a drilling plan and a discount rate.' },
      { left: `A free cash flow yield of ${pct(v.yields)}`, right: 'Whether the company drills enough to stay the same size', why: 'A producer that stops drilling looks wonderful for a year, while its production falls.' },
    ];
    return {
      kind: 'match', prompt: `These are five measures of ${lower(producer(rng))}. An associate asks what each of them does not tell you. Match each one with what it misses most.`,
      pairs: all.map(({ left, right }) => ({ left, right })), extra: ['What the owners of the minerals take'],
      hints: ['Look at what is under the line: a year of earnings, a day of barrels, all proved barrels, a model, or the shares.', 'US companies count their barrels and their cash after the royalty, so none of the five misses that.'],
      solution: solution('Each one is blind somewhere, so bankers look at several.', all.map((x) => step(`**${x.left}.** ${x.why}`)), 'Start with EV / EBITDAX, put value per barrel and price to NAV next to it, and ask why they disagree.', 'I start with EV over EBITDAX, which works whatever the debt and the accounting. It misses what new wells cost, and how many are left to drill. Value per flowing barrel misses what a barrel earns. Value per proved barrel misses how soon it comes out. Price to NAV covers all of that, but is only as good as its model.'),
      seconds: 70,
    };
  }),

  drill('energy.metrics/flowing', 'Two deals, two prices a barrel', [1, 2, 3], (rng, level) => {
    const place = field(producer(rng)), other = field(producer(rng, 'gas'));
    if (level === 1) {
      const v = draw(rng, (r) => ({ fa: r.step(44_000, 70_000, 1000), fb: r.step(20_000, 38_000, 1000), xa: r.step(3, 4.5, 0.1), xb: r.step(3.6, 6, 0.1) }), (v) => v.xb - v.xa >= 0.6 && v.fa / v.fb >= 1.5 && v.fa / v.xa / DAYS <= 46 && v.fb / v.xb / DAYS <= 18);
      return {
        kind: 'choice', prompt: `A producer in ${place} trades at ${cash(v.fa)} for each flowing barrel and ${mx(v.xa)} EBITDAX. One in ${other} trades at ${cash(v.fb)} and ${mx(v.xb)}. So the first one looks dear on barrels and cheap on EBITDAX. What explains that best?`,
        options: options('Each of its barrels earns more, probably because more of them are oil', 'A buyer pays more for a barrel a day and gets it back faster.', [
          ['It owes more than the other one does', 'Both measures start from enterprise value, so debt is in both of them.'], ['Most of its barrels are gas, which sells for less than oil', 'Then each barrel would earn less, and it would look dear on EBITDAX.'], ['It has many more years of wells left to drill', 'That would make it look dear on both measures.'],
        ]),
        hints: ['Divide one measure by the other. What is left is EBITDAX for each barrel a day.', `For the first one that is ${cash(v.fa)} over ${mx(v.xa)}. For the second it is ${cash(v.fb)} over ${mx(v.xb)}.`],
        solution: solution('Its barrels earn more.', [
          step('The first one: EBITDAX in a year for each barrel a day.', `${cash(v.fa)} / ${plain(v.xa, 1)} = ${cash(v.fa / v.xa)}`), step('The second one.', `${cash(v.fb)} / ${plain(v.xb, 1)} = ${cash(v.fb / v.xb)}`), step('A barrel of oil sells for far more than six mcf of gas, so that is the first thing to check.'),
        ], 'When value per barrel and EV / EBITDAX disagree, look at what a barrel earns.', `Divide the two and you get what a barrel a day earns in a year: ${cash(roundTo(v.fa / v.xa, -2))} for the first and ${cash(roundTo(v.fb / v.xb, -2))} for the second. So the first one probably sells more oil. Buyers pay more for each of its barrels and still get their money back sooner.`),
        seconds: 60,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ pa: 2500 * r.int(16, 26), pb: 2500 * r.int(7, 13), ma: r.step(32, 46, 1), mb: r.step(9, 18, 1), made: r.step(10_000, 40_000, 5000) }), (v) => { const a = v.pa / (v.ma * DAYS), b = v.pb / (v.mb * DAYS); return b - a >= 0.5 && a >= 2.5 && b <= 6.5; }), a = flowingBarrel({ paid: v.pa, production: v.made, margin: v.ma, decline: 0.12 }), b = flowingBarrel({ paid: v.pb, production: v.made, margin: v.mb, decline: 0.12 });
      return {
        kind: 'grid', prompt: `Two deals, each for wells that make ${daily(v.made, 'boe')}. In ${place} it is mostly oil, and in ${other} it is gas. Which buyer paid more for a year of cash? Cash here is what is left of each boe after royalty, taxes and the cost of running the wells, over 365 days.`,
        head: ['', 'Oil deal', 'Gas deal'],
        rows: [
          { label: 'Paid for each flowing boe', cells: [{ given: v.pa, unit: 'usd' }, { given: v.pb, unit: 'usd' }] }, { label: 'Cash on each boe', cells: [{ given: v.ma, unit: 'ps' }, { given: v.mb, unit: 'ps' }] },
          { label: 'Cash a year, $ in millions', cells: [ask(a.cash, 'usdm', { decimals: 1, within: { rel: 0.01 }, traps: [trap((v.made * v.ma) / 1e6, 'That is one day.')] }), ask(b.cash, 'usdm', { decimals: 1, within: { rel: 0.01 }, traps: [trap((v.made * v.mb) / 1e6, 'That is one day.')] })] },
          { label: 'Price, $ in millions', cells: [ask(a.price, 'usdm', { decimals: 1 }), ask(b.price, 'usdm', { decimals: 1 })] }, { label: 'Price / cash', cells: [ask(a.multiple, 'x', { decimals: 1 }), ask(b.multiple, 'x', { decimals: 1 })] },
        ],
        hints: [`One day brings in ${plain(v.made, 0)} times the cash on each boe. A year is 365 of those.`, `The oil deal cost ${plain(v.made, 0)} times ${cash(v.pa)}. Then divide price by cash.`],
        solution: solution(`The oil deal cost ${mx(roundTo(a.multiple, 1))} a year of cash, and the gas deal ${mx(roundTo(b.multiple, 1))}.`, [
          step('Cash in a year, oil.', `${plain(v.made, 0)} * ${each(v.ma)} * 365 = ${usd(roundTo(a.cash, 1))}`), step('Price over cash, oil.', `${plain(v.made, 0)} * ${cash(v.pa)} / ${usd(roundTo(a.cash, 1))} = ${mx(roundTo(a.multiple, 1))}`), step('Cash in a year, gas.', `${plain(v.made, 0)} * ${each(v.mb)} * 365 = ${usd(roundTo(b.cash, 1))}`), step('Price over cash, gas.', `${plain(v.made, 0)} * ${cash(v.pb)} / ${usd(roundTo(b.cash, 1))} = ${mx(roundTo(b.multiple, 1))}`),
        ], 'Value per flowing barrel treats every barrel the same. Ask what a barrel earns before you call a price high or low.', `The first buyer paid ${cash(v.pa)} for each barrel a day and the second ${cash(v.pb)}, so the first looks expensive. But a barrel there earns ${each(v.ma)}, against ${each(v.mb)}. On cash the oil deal cost ${mx(roundTo(a.multiple, 1))} and the gas deal ${mx(roundTo(b.multiple, 1))}. I would still ask how fast each one fades and what land came with it.`),
        seconds: 130,
      };
    }
    const v = draw(rng, (r) => ({ paid: 2500 * r.int(10, 24), made: r.step(10_000, 40_000, 5000), margin: r.step(14, 42, 2), fall: r.pick([0.15, 0.2, 0.25, 0.3, 0.35, 0.4]) }), (v) => { const d = flowingBarrel({ paid: v.paid, production: v.made, margin: v.margin, decline: v.fall }); return d.worth <= 0.85 * d.price && d.worth >= 0.45 * d.price && d.multiple >= 2.5 && d.multiple <= 6 && addsUp(1, d.price - d.worth, d.price, -d.worth); }), d = flowingBarrel({ paid: v.paid, production: v.made, margin: v.margin, decline: v.fall }), land = d.price - d.worth;
    return {
      kind: 'number', prompt: `A buyer pays ${cash(v.paid)} for each flowing barrel of a company in ${place} that makes ${daily(v.made, 'boe')}. Each boe leaves ${each(v.margin)} of cash after royalty, taxes and running costs. The cash of the first year is the average for that year, and it falls ${pct(v.fall)} every year after that. The buyer wants 10% a year. What are the wells worth, and how much of the price was for land that is not drilled yet? You may need a calculator.`,
      fields: [
        blank('price', 'Price', d.price, 'usdm', { decimals: 1 }), blank('cash', 'Cash in the first year', d.cash, 'usdm', { decimals: 1, within: { rel: 0.01 }, traps: [trap((v.made * v.margin) / 1e6, 'That is one day.')] }),
        blank('worth', 'The wells are worth', d.worth, 'usdm', { decimals: 1, within: { rel: 0.01 }, traps: [trap(d.cash / 0.1, 'That is as if the cash went on forever. It falls every year, so add the decline to the 10%.'), v.fall > 0.1 && trap(d.cash / v.fall, `Divide by the 10% the buyer wants plus the ${pct(v.fall)} decline.`)] }),
        blank('land', 'Paid for land', land, 'usdm', { decimals: 1, within: { rel: 0.02 }, traps: [trap(d.worth, 'That is what the wells are worth. What is left of the price?')] }),
      ],
      hints: ['Cash that falls by the same percentage every year is worth the first year’s cash over the return plus the decline.', `The first year brings ${usd(roundTo(d.cash, 1))}. Divide it by ${pct(0.1 + v.fall)}.`],
      solution: solution(`The wells are worth ${usd(roundTo(d.worth, 1))}. The other ${usd(roundTo(land, 1))} was for land.`, [
        step('The price.', `${plain(v.made, 0)} * ${cash(v.paid)} = ${usd(roundTo(d.price, 1))}`), step('Cash in the first year.', `${plain(v.made, 0)} * ${each(v.margin)} * 365 = ${usd(roundTo(d.cash, 1))}`), step('It falls every year, so the decline goes on top of the return.', `${usd(roundTo(d.cash, 1))} / (10% + ${pct(v.fall)}) = ${usd(roundTo(d.worth, 1))}`), step('What the wells do not pay for.', `${usd(roundTo(d.price, 1))} - ${usd(roundTo(d.worth, 1))} = ${usd(roundTo(land, 1))}`),
      ], 'Value the wells first: cash of the next year over the return plus the decline. The rest of the price has to come from land.', `The wells bring in ${usd(roundTo(d.cash, 1))} in the first year and fade ${pct(v.fall)} a year, so at 10% they are worth about ${usd(roundTo(d.worth, 0))}. The buyer paid ${usd(roundTo(d.price, 0))}. So ${usd(roundTo(land, 0))} is a bet on wells that nobody has drilled yet. That may work out, but the production alone does not support the price.`),
      seconds: 150,
    };
  }),

  drill('energy.metrics/netback', 'What is left of a barrel', [1, 2], (rng, level) => {
    const who = lowTax(producer(rng));
    if (level === 1) {
      const v = draw(rng, (r) => ({ at: r.step(56, 88, 1), royalty: r.pick([0.2, 0.25]), tax: r.pick([0.05, 0.1]), run: r.step(7, 13, 1), move: r.step(2, 5, 1) }), (v) => { const own = v.at * (1 - v.royalty); return whole(own * 2, own * (1 - v.tax) * 20); }), own = v.at * (1 - v.royalty), after = own * (1 - v.tax), n = netback({ benchmark: v.at, royalty: v.royalty, tax: v.tax, running: v.run, moving: v.move });
      return {
        kind: 'number', prompt: `${v.tax === 0.1 ? 'An oil producer in the Bakken' : who} sells oil for ${each(v.at)} a barrel. The owner of the minerals gets a royalty of ${pct(v.royalty)}. The state takes ${pct(v.tax)} of what is left after that. Running the well costs ${each(v.run)} for each barrel it makes, and moving the oil ${each(v.move)}. What does the producer keep?`,
        fields: [
          blank('own', 'After the royalty', own, 'ps', { traps: [trap(v.at * v.royalty, 'That is the royalty. What is left after it?')] }), blank('after', 'After the state’s part', after, 'ps', { traps: [trap(own - v.at * v.tax, 'The state takes its part of the producer’s own share, after the royalty.'), trap(own * v.tax, 'That is what the state takes. What is left?')] }),
          blank('net', 'Kept on each barrel', n.netback, 'ps', { traps: [trap(after - v.run, 'Moving the oil costs something, too.'), trap(v.at - v.run - v.move, 'The royalty and the state come off first.'), trap(after - (v.run + v.move) * (1 - v.royalty), 'The mineral owner pays none of the running costs.')] }),
        ],
        hints: ['Go from the top: the royalty, then the state, then the two costs.', `After the royalty ${each(own)} is left. The state takes ${pct(v.tax)} of that.`],
        solution: solution(`${each(n.netback)} of ${each(v.at)}.`, [step('The royalty.', `${each(v.at)} * (1 - ${pct(v.royalty)}) = ${each(own)}`), step('The state’s part of what is left.', `${each(own)} * (1 - ${pct(v.tax)}) = ${each(after)}`), step('Running the well and moving the oil.', `${each(after)} - ${each(v.run)} - ${each(v.move)} = ${each(n.netback)}`)],
          'What the producer keeps is called the netback. It still has to pay for head office, interest and the well itself.', `Out of ${each(v.at)}, the mineral owner takes ${pct(v.royalty)} and the state ${pct(v.tax)} of the rest, which leaves ${each(after)}. Running the well and moving the oil cost ${each(v.run + v.move)}. So the netback is ${each(n.netback)}. That still has to pay for head office, interest and drilling.`),
        seconds: 60,
      };
    }
    const v = draw(rng, (r) => ({ at: r.step(64, 88, 2), low: r.step(44, 62, 2), royalty: r.pick([0.2, 0.25]), tax: 0.05, cost: r.step(9, 17, 1) }), (v) => { const kept = [v.at, v.low].map((p) => p * (1 - v.royalty) * 0.95 - v.cost); return v.at - v.low >= 14 && kept[1] >= 12 && [v.at, v.low].every((p) => whole(p * v.royalty * 2, p * (1 - v.royalty) * v.tax * 100)); }), A = netback({ benchmark: v.at, royalty: v.royalty, tax: v.tax, running: v.cost }), B = netback({ benchmark: v.low, royalty: v.royalty, tax: v.tax, running: v.cost }), tax = (p: number) => p * (1 - v.royalty) * v.tax, fall = 1 - B.netback / A.netback, oil = 1 - v.low / v.at;
    return {
      kind: 'grid', prompt: `${who} pays a royalty of ${pct(v.royalty)}, production tax of ${pct(v.tax)} on its own part of the sales, and ${each(v.cost)} a barrel to run its wells and move the oil. Oil falls from ${each(v.at)} to ${each(v.low)}. What does it keep on a barrel, before and after? Write what comes off as a negative number.`,
      head: ['For each barrel', 'Before', 'After'],
      rows: [
        { label: 'Oil price', cells: [{ given: v.at, unit: 'ps' }, { given: v.low, unit: 'ps' }] }, { label: 'Royalty', cells: [v.at, v.low].map((p) => ask(-p * v.royalty, 'ps', { traps: [trap(p * v.royalty, 'It comes off, so it is a negative number.')] })) },
        { label: 'Production tax', cells: [v.at, v.low].map((p) => ask(-tax(p), 'ps', { traps: [trap(tax(p), 'It comes off, so it is a negative number.'), trap(-p * v.tax, 'It is charged on the producer’s own part, after the royalty.')] })) }, { label: 'Running and moving', cells: [{ given: -v.cost, unit: 'ps' }, { given: -v.cost, unit: 'ps' }] },
        { label: 'Netback', cells: [ask(A.netback, 'ps'), ask(B.netback, 'ps')] }, { label: 'Fall in netback', cells: ['', ask(fall, 'pct', { decimals: 0, traps: [trap(oil, 'That is the fall in the price of oil.'), trap(B.netback / A.netback, 'That is how much is left.')] })] },
      ],
      hints: ['Two of the lines move with the price, and one does not.', `At ${each(v.at)} the royalty is ${each(v.at * v.royalty)}. The tax is ${pct(v.tax)} of the rest.`],
      solution: solution(`From ${each(A.netback)} to ${each(B.netback)}. Oil falls ${pct(roundTo(oil, 2))} and the netback ${pct(roundTo(fall, 2))}.`, [
        step('Before.', `${each(v.at)} - ${each(v.at * v.royalty)} - ${each(tax(v.at))} - ${each(v.cost)} = ${each(A.netback)}`), step('After. The royalty and the tax shrink with the price, and the costs do not.', `${each(v.low)} - ${each(v.low * v.royalty)} - ${each(tax(v.low))} - ${each(v.cost)} = ${each(B.netback)}`), step('The fall in the netback.', `1 - ${each(B.netback)} / ${each(A.netback)} = ${pct(roundTo(fall, 2))}`), step('The fall in the price, to compare.', `1 - ${each(v.low)} / ${each(v.at)} = ${pct(roundTo(oil, 2))}`),
      ], 'Royalty and production tax move with the price. Running costs do not, so the netback falls by more than oil.', `It keeps ${each(A.netback)} of ${each(v.at)} and ${each(B.netback)} of ${each(v.low)}. The mineral owner and the state take less when oil falls, but the pumps cost the same. So oil fell ${pct(roundTo(oil, 2))} and the netback ${pct(roundTo(fall, 2))}.`),
      seconds: 130,
    };
  }),

  drill('energy.metrics/three', 'A lower price, through three statements', [2, 3], (rng, level) => {
    const v = draw(rng, (r) => ({ made: r.int(4, 24), fall: r.pick([5, 8, 10, 12, 15, 20]), tax: 0.05, part: r.pick([0.25, 0.4, 0.5, 0.6, 0.75]) }), (v) => whole(v.made * v.part, v.made * v.fall * 0.05 * 2, v.made * v.fall * 0.95 * 0.75 * 100)), hedged = level === 3 ? v.part : 0, e = priceEffects({ barrels: v.made, change: -v.fall, productionTax: v.tax, hedged, tax: TAX }), sales = v.made * v.fall, saved = roundTo(sales * v.tax, 4), swaps = sales * hedged, pre = -e.preTax, net = -e.netIncome;
    const setting = `Oil falls by ${each(v.fall)} a barrel for a whole year. ${lowTax(producer(rng))} sells ${v.made} million barrels a year, counted after the royalty.`, taxes = `Production tax is ${pct(v.tax)} of what it sells its oil for, and income tax is ${pct(TAX)}.`;
    if (level === 2) return {
      kind: 'number', prompt: `${setting} It has no hedges. ${taxes} By how much does each of these fall?`,
      fields: [
        blank('sales', 'Revenue', sales, 'usdm'), blank('pre', 'Pre-tax income', pre, 'usdm', { decimals: 1, traps: [trap(sales, `Production tax is ${pct(v.tax)} of sales, so it falls as well and saves something.`), trap(sales + saved, 'Lower production tax helps. It makes the fall smaller.')] }),
        blank('net', 'Net income', net, 'usdm', { decimals: 1, traps: [trap(sales * (1 - TAX), 'Production tax falls as well.'), trap(pre, 'Income tax is lower, too.'), trap(pre * TAX, 'That is the income tax it saves. What does net income lose?')] }), blank('cash', 'Cash', net, 'usdm', { decimals: 1, traps: [trap(0, 'The oil was sold for less money, so less cash came in.'), trap(sales, 'Both taxes are paid in cash, and both are lower.'), trap(pre, 'Income tax is paid in cash here, and it is lower.')] }),
      ],
      hints: ['Which costs move with the price of oil? Running the wells does not, and DD&A is charged by the barrel.', `Revenue falls ${usd(sales)}. Production tax falls by ${pct(v.tax)} of that.`],
      solution: solution(`Revenue is down ${usd(sales)}, and net income and cash are both down ${usd(roundTo(net, 2))}.`, [
        step('Revenue.', `${v.made}m * ${each(v.fall)} = ${usd(sales)}`), step('Production tax falls with it. Running costs and DD&A do not move.', `${usd(sales)} - ${pct(v.tax)} * ${usd(sales)} = ${usd(roundTo(pre, 4))}`), step('Income tax is lower, too.', `${usd(roundTo(pre, 4))} * (1 - ${pct(TAX)}) = ${usd(roundTo(net, 4))}`), step(`Nothing in between was without cash, so cash falls by the same ${usd(roundTo(net, 2))}. On the other side of the balance sheet, retained earnings do.`),
      ], 'Revenue falls, production tax and income tax fall with it, and nothing else moves.', `Revenue falls ${usd(sales)}. Production tax falls with it by ${usd(saved)}, so pre-tax income is down ${usd(roundTo(pre, 2))}, and net income ${usd(roundTo(net, 2))} at a ${pct(TAX)} rate. Cash is down the same, and so are retained earnings, so it balances. Running costs do not move, because a pump costs the same at any price.`),
      seconds: 110,
    };
    return {
      kind: 'number', prompt: `${setting} It has swapped ${pct(v.part)} of that oil at last year’s price, and settles the swaps with a bank in cash. ${taxes} The swaps carry no production tax. By how much do pre-tax income and net income fall? You may need a calculator.`,
      fields: [
        blank('swaps', 'The swaps bring in', swaps, 'usdm', { traps: [trap(sales, `Only ${pct(v.part)} of the oil is swapped.`)] }), blank('pre', 'Pre-tax income falls by', pre, 'usdm', { decimals: 1, traps: [trap(sales - swaps, 'Production tax is lower as well.'), trap((sales - swaps) * (1 - v.tax), 'Production tax is charged on all the oil it sells, so it falls on all of it.'), trap(sales - saved, 'That is without the swaps.')] }),
        blank('net', 'Net income falls by', net, 'usdm', { decimals: 1, traps: [trap(pre, 'Income tax is lower, too.'), trap(pre * TAX, 'That is the income tax it saves.')] }),
      ],
      hints: ['Three things move pre-tax income: the oil sells for less, the swaps pay, and production tax falls.', `Revenue falls ${usd(sales)}, the swaps bring back ${usd(swaps)}, and production tax falls ${usd(saved)}.`],
      solution: solution(`Pre-tax income falls ${usd(roundTo(pre, 2))}, and net income ${usd(roundTo(net, 2))}.`, [
        step('The oil sells for less.', `${v.made}m * ${each(v.fall)} = ${usd(sales)}`), step('The swaps pay the difference on their part.', `${pct(v.part)} * ${usd(sales)} = ${usd(swaps)}`), step('Production tax falls on all of the oil, because all of it is sold at the lower price.', `${usd(sales)} - ${usd(swaps)} - ${usd(saved)} = ${usd(roundTo(pre, 4))}`), step('Income tax.', `${usd(roundTo(pre, 4))} * (1 - ${pct(TAX)}) = ${usd(roundTo(net, 4))}`),
      ], 'The oil and the swap are separate. Production tax follows the oil, and never the swap.', `Revenue falls ${usd(sales)} and the swaps bring back ${usd(swaps)}. Production tax falls by the full ${usd(saved)}, because it is charged on the oil. So pre-tax income is down ${usd(roundTo(pre, 2))} and net income ${usd(roundTo(net, 2))}. When the swaps end, the rest of the fall shows up.`),
      seconds: 130,
    };
  }),

  drill('energy.metrics/ceiling', 'Written down, and nothing has happened', [2, 3], (rng, level) => {
    if (level === 2) {
      const v = draw(rng, (r) => ({ book: r.step(1200, 4800, 100), to: r.step(900, 4200, 100) }), (v) => v.book - v.to >= 200 && v.book - v.to <= 0.3 * v.book && whole((v.book - v.to) / 40)), down = v.book - v.to, e = writeDownEffects(down, TAX), net = -(e.income[e.income.length - 1][1]);
      return {
        kind: 'number', prompt: `${producer(rng)} uses full cost. Its wells are on the books at ${usd(v.book)}. Oil has been low for a year, and the ceiling test says that they can stay there at no more than ${usd(v.to)}. The tax rate is ${pct(TAX)}. What does that do to its year? Cash taxes do not change.`,
        fields: [
          blank('down', 'Write-down before tax', down, 'usdm'), blank('net', 'Net income falls by', net, 'usdm', { traps: [trap(down, 'Deferred tax falls as well, and takes some of it.'), trap(down * TAX, 'That is the part that comes off deferred tax.')] }), blank('cash', 'Cash falls by', 0, 'usdm', { traps: [trap(net, 'No money leaves. The wells were paid for years ago.'), trap(down, 'No money leaves. The wells were paid for years ago.')] }),
          blank('ebitdax', 'EBITDAX falls by', 0, 'usdm', { traps: [trap(down, 'EBITDAX puts a write-down back.'), trap(net, 'EBITDAX puts a write-down back.')] }),
        ],
        hints: ['A write-down is a cost on paper. Which of the four can feel it?', `Net income loses the write-down of ${usd(down)} less the tax on it.`],
        solution: solution(`A write-down of ${usd(down)} takes ${usd(net)} off net income, and nothing off cash or EBITDAX.`, [
          step('How far the books are above the ceiling.', `${usd(v.book)} - ${usd(v.to)} = ${usd(down)}`), step('Deferred tax takes a part of it.', `${usd(down)} * (1 - ${pct(TAX)}) = ${usd(net)}`), step('No cash leaves. On the cash flow statement the write-down is put back, and so is the change in deferred tax.'), step('EBITDAX leaves write-downs out, so most loan tests do not notice.'),
        ], 'The ceiling is about what proved reserves are worth at last year’s average price. A write-down is never put back, even if oil recovers.', `The wells have to come down by ${usd(down)}. Net income is down ${usd(net)} after tax. Cash does not move, and EBITDAX adds it back. The wells are the same as before. The test uses the average price of the past twelve months, so it is last year’s oil price catching up.`),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => ({ high: r.step(72, 92, 4), low: r.step(44, 68, 4), slope: r.step(20, 60, 5), room: r.step(50, 300, 10), book: r.step(1500, 4500, 50) }), (v) => { const drop = (v.high - v.low) / 4, first = v.slope * drop - v.room; return v.high - v.low >= 16 && v.high - v.low <= 32 && whole(drop) && first >= 20 && v.room >= 20 && v.slope * v.high <= 1.6 * v.book && v.slope * v.high >= v.book; }), drop = (v.high - v.low) / 4, top = v.book + v.room, limits = [top - v.slope * drop, top - 2 * v.slope * drop], one = ceilingTest({ book: v.book, value: limits[0], tax: 0 }).writeDown, two = ceilingTest({ book: limits[0], value: limits[1], tax: 0 }).writeDown, mean = [v.high - drop, v.high - 2 * drop];
    return {
      kind: 'grid', prompt: `${producer(rng)} uses full cost. Oil was at ${each(v.high)} all of last year. At the start of January it falls to ${each(v.low)} and stays there. The ceiling test uses the average price of the past twelve months, and each dollar off that average takes ${usd(v.slope)} off the ceiling. At ${each(v.high)} the ceiling is ${usd(top)}, and the wells are on the books at ${usd(v.book)}. Leave out taxes and depletion. What does the company write down at the end of each quarter?`,
      head: ['', 'End of March', 'End of June'],
      rows: [
        { label: 'Average of twelve months', cells: [ask(mean[0], 'ps', { traps: [trap(v.low, `Nine of the twelve months were still at ${each(v.high)}.`), trap((v.high + v.low) / 2, 'Only three of the twelve months are at the new price.')] }), ask(mean[1], 'ps', { traps: [trap(v.low, `Six of the twelve months were still at ${each(v.high)}.`)] })] },
        { label: 'Ceiling, $ in millions', cells: [ask(limits[0], 'usdm', { decimals: 0 }), ask(limits[1], 'usdm', { decimals: 0 })] },
        { label: 'Written down, $ in millions', cells: [ask(one, 'usdm', { decimals: 0, traps: [trap(top - limits[0], `The books were ${usd(v.room)} below the ceiling to start with.`)] }), ask(two, 'usdm', { decimals: 0, traps: [trap(v.book - limits[1], 'The books came down in March already. Start from there.')] })] },
      ],
      hints: [`At the end of March, nine of the twelve months are at ${each(v.high)} and three at ${each(v.low)}.`, `Each quarter takes ${each(drop)} off the average, and that takes ${usd(v.slope * drop)} off the ceiling.`],
      solution: solution(`${usd(one)} in March and ${usd(two)} in June, although oil did not move after January.`, [
        step('The average at the end of March.', `(9 * ${each(v.high)} + 3 * ${each(v.low)}) / 12 = ${each(mean[0])}`), step('The ceiling, and how far the books are above it.', `${usd(top)} - ${plain(drop, 0)} * ${usd(v.slope)} = ${usd(limits[0])}`), step('Written down in March.', `${usd(v.book)} - ${usd(limits[0])} = ${usd(one)}`), step('By the end of June the average has fallen as much again.', `${usd(limits[0])} - ${plain(drop, 0)} * ${usd(v.slope)} = ${usd(limits[1])}`), step('The books start from the March ceiling.', `${usd(limits[0])} - ${usd(limits[1])} = ${usd(two)}`),
      ], 'The test looks back twelve months, so write-downs keep coming for a year after the price has stopped falling.', `Oil fell once, in January. But the test uses a twelve-month average, and every month one of last year’s good prices drops out. So the average is ${each(mean[0])} in March and ${each(mean[1])} in June, and the company writes down ${usd(one)} and then ${usd(two)}. There is more to come in September and December, even if oil does not move.`),
      seconds: 160,
    };
  }),

  drill('energy.metrics/upkeep', 'Ten times or four times?', [2], (rng) => {
    const v = draw(rng, (r) => ({ pipe: r.step(500, 1500, 100), well: r.step(500, 1500, 100), a: r.step(8, 11, 0.5), b: r.step(3, 5, 0.5), keepA: r.pick([0.05, 0.1, 0.15, 0.2]), keepB: r.pick([0.5, 0.55, 0.6, 0.65]) }), (v) => { const a = v.a / (1 - v.keepA), b = v.b / (1 - v.keepB); return Math.abs(a - b) <= 2.4 && whole((v.pipe * v.keepA) / 5, (v.well * v.keepB) / 5); }), up = [roundTo(v.pipe * v.keepA, 4), roundTo(v.well * v.keepB, 4)], A = afterUpkeep({ multiple: v.a, ebitda: v.pipe, upkeep: up[0] }), B = afterUpkeep({ multiple: v.b, ebitda: v.well, upkeep: up[1] });
    return {
      kind: 'grid', prompt: `A pipeline company trades at ${mx(v.a)} EBITDA, and ${lower(producer(rng))} at ${mx(v.b)} EBITDAX. The producer has to spend far more every year only to stay the same size, because its wells fade. How many times what it keeps after that does each one trade at?`,
      head: ['$ in millions', 'Pipelines', 'Producer'],
      rows: [
        { label: 'EBITDA or EBITDAX', cells: [{ given: v.pipe, unit: 'usdm' }, { given: v.well, unit: 'usdm' }] }, { label: 'To stay the same size', cells: [{ given: -up[0], unit: 'usdm' }, { given: -up[1], unit: 'usdm' }] },
        { label: 'What it keeps', cells: [ask(A.left, 'usdm'), ask(B.left, 'usdm')] }, { label: 'Enterprise value', cells: [ask(A.ev, 'usdm', { traps: [trap(v.a * A.left, 'The multiple goes with EBITDA, before that spending.')] }), ask(B.ev, 'usdm', { traps: [trap(v.b * B.left, 'The multiple goes with EBITDAX, before that spending.')] })] },
        { label: 'EV / what it keeps', cells: [ask(A.multiple, 'x', { decimals: 1, traps: [trap(v.a, 'That is on EBITDA. Divide by what it keeps.')] }), ask(B.multiple, 'x', { decimals: 1, traps: [trap(v.b, 'That is on EBITDAX. Divide by what it keeps.')] })] },
      ],
      hints: ['Get enterprise value from the multiple first.', `The producer keeps ${usd(B.left)} of its ${usd(v.well)}.`],
      solution: solution(`${mx(roundTo(A.multiple, 1))} for the pipelines and ${mx(roundTo(B.multiple, 1))} for the producer.`, [
        step('Pipelines: enterprise value over what they keep.', `${plain(v.a, v.a % 1 ? 1 : 0)} * ${usd(v.pipe)} / (${usd(v.pipe)} - ${usd(up[0])}) = ${mx(roundTo(A.multiple, 1))}`), step('The producer, the same way.', `${plain(v.b, v.b % 1 ? 1 : 0)} * ${usd(v.well)} / (${usd(v.well)} - ${usd(up[1])}) = ${mx(roundTo(B.multiple, 1))}`), step('A pipe moves as much next year with a little upkeep. A field makes less next year unless somebody drills.'),
      ], 'When two companies have very different multiples, ask what each one has to spend to be the same size next year.', `${mx(v.b)} looks cheap next to ${mx(v.a)}, but EBITDAX stops before the drilling. The producer has to put ${usd(up[1])} of its ${usd(v.well)} back into the ground. On what they keep, it is ${mx(roundTo(B.multiple, 1))} against ${mx(roundTo(A.multiple, 1))}. So the gap is mostly the spending, and the producer’s cash also moves with the oil price.`),
      seconds: 110,
    };
  }),
];
