/** Businesses where the usual multiples mislead: banks, buildings, groups of companies, and chains that rent. */
import { cap, say } from '~/core/fmt';
import { companyNames, drill, fact, facts, options, ps, solution, step, trap, type Draft, type Drill, type Rich, type Rng } from '~/drills/kit';
import { bankYear, capRateMove, fundsFromOperations, leaseAdjusted, priceToBook, propertyNav, RENT_TIMES, sumOfParts } from '~/finance/sectors';
import { $, ask, blank, clean, draw, num, pct, places, times, whole } from './_kit';

/** A kind of business, what it is valued on, why, and what EV/EBITDA gets wrong about it. */
const KINDS: { is: Rich; how: Rich; why: Rich; spoils: string }[] = [
  { is: 'A bank', how: 'Price to book, next to return on equity', why: 'Interest is its main cost and its main income, and EBITDA leaves both out. What it earns on its book decides what that book is worth.', spoils: 'for a bank it leaves out interest' },
  { is: 'An owner of office buildings', how: 'Net asset value, and price to funds from operations', why: 'Price each building by its rent and take off the debt. Its net income is after depreciation, and most buildings lose value far more slowly than the books say, so funds from operations puts that back.', spoils: 'for an owner of buildings it skips what they would sell for' },
  { is: 'A young software company with losses', how: 'EV/revenue, next to growth and retention', why: 'It has no earnings to put a multiple on yet. What its sales are worth depends on how fast they grow and how many customers stay.', spoils: 'for a young software company there is no EBITDA yet' },
  { is: 'A gold mine with nine years of ore', how: 'Each year’s cash until it closes, and nothing after', why: 'A terminal value would pay for ore that does not exist. The cost of closing the mine comes off too.', spoils: 'for a mine it pays for years after the ore is gone' },
  { is: 'A drug developer with nothing on sale', how: 'Each drug alone, times its chance of approval', why: 'There are no sales to measure yet. Most drugs that enter testing never reach the market, so each forecast is multiplied by its odds.', spoils: 'for a drug developer there is nothing to measure yet' },
  { is: 'A restaurant chain that rents every site', how: 'EV/EBITDAR, with the leases in the value', why: 'Rent lowers its EBITDA, and a chain that owns its sites pays none. Put the rent back and add the leases, and the two can be compared.', spoils: 'for a chain that rents, the leases are missing from the value' },
  { is: 'A brewer that also owns hotels and a printer', how: 'Each business on its own peers, then added up', why: 'No listed company looks like this mix. Each part has peers of its own, so value them one by one.', spoils: 'for a mixed group there are no peers for the whole' },
  { is: 'A steel maker in its best year ever', how: 'A multiple of EBITDA in a normal year', why: 'This year’s profit will not last. A multiple on it pays for a boom that ends.', spoils: 'for a steel maker in a boom it counts on a year that will not last' },
];

interface Case { ask: Rich; right: [Rich, Rich]; wrong: [Rich, Rich][]; steps: { say: Rich; math?: string }[]; rule: Rich; say: Rich }
/** Six pages with something wrong on them. */
const CASES: ((r: Rng) => Case)[] = [
  (r) => { const m = r.step(11, 19, 1), deposits = r.step(4000, 30000, 1000); return {
    ask: `Theo values a bank at ${times(m)} EBITDA, and counts its ${$(deposits)} of deposits as debt. What should he do?`,
    right: ['Use price to book, and read it next to return on equity', 'Interest is what a bank lives on, and EBITDA leaves it out. Comparing the shares with book value avoids that.'],
    wrong: [['Leave the deposits out, and keep EV/EBITDA', 'EBITDA is before interest, and interest is its main cost and its main income.'], ['Switch to EV/revenue, because its profits jump around', 'Enterprise value has no clear meaning for a bank, whatever you divide it by.'], ['Take its cash off the deposits first', 'The bank owes most of that cash to the people who put it there, and they can ask for it any day.']],
    steps: [{ say: 'A bank pays for deposits and lends the money out for more. Deposits are its raw material, like shoes for a shoe shop.' }, { say: 'EBITDA is before interest, so it leaves out the main cost and the main income.' }, { say: 'So go straight to the shares. Compare their price with book value, and look at what the bank earns on that book.' }],
    rule: 'Value a bank on its shares: price to book, next to return on equity.', say: 'I would not use EV/EBITDA for a bank, because interest is its business. I would use price to book, and look at its return on equity.',
  }; },
  (r) => { const years = r.step(6, 12, 1), last = r.step(20, 90, 10), m = r.step(4, 7, 0.5); return {
    ask: `A copper mine runs out of ore in year ${years}. It makes ${$(last)} of EBITDA in that last year, and Mia puts ${times(m)} on it as a terminal value. What should she do?`,
    right: [`Stop after year ${years}, and take off the cost of closing the mine`, 'There is no cash once the ore is gone, and somebody has to clean up the site.'],
    wrong: [['Use the growth formula instead, at 0% growth', 'Even without growth, that formula pays for cash forever.'], ['Use a lower multiple, because mines are risky', 'Any multiple pays for years in which there is no ore.'], ['Raise the discount rate, so that the end counts for less', 'That shrinks the mistake and leaves it in.']],
    steps: [{ say: 'Her terminal value adds this much, for a mine with nothing left in it.', math: `${times(m)} * ${$(last)} = ${$(m * last)}` }, { say: `Forecast every year up to year ${years} and discount those.` }, { say: 'Then take off what it costs to close the mine and clean up, in the years it is paid.' }],
    rule: 'When the ore is gone, the forecast ends.', say: `The ore is gone after year ${years}, so a terminal value pays for something that is not there. I would forecast each year until then, and take off the cost of closing.`,
  }; },
  (r) => { const own = r.step(4, 14, 1), k = r.pick([3, 4]), f = r.step(12, 20, 1), dep = own * k, x = fundsFromOperations({ netIncome: own, depreciation: dep, shares: 1, price: f * own * (k + 1) }), pe = f * (k + 1); return {
    ask: `A company that owns apartment buildings made ${$(own)}, after ${$(dep)} of depreciation on them. Its P/E is ${times(pe)}, and Theo calls that far too expensive. What do you tell him?`,
    right: [`Put the depreciation back first. On funds from operations it is at ${times(x.multiple!)}`, 'A well-kept building does not wear out the way the accounts say.'],
    wrong: [[`He is right. Hardly any company is worth ${pe} times its earnings`, 'Its earnings are after depreciation on buildings that may be gaining value.'], ['Look at EV/revenue, which depreciation cannot touch', 'Rent first has to pay for running the buildings, so revenue says little about what is left.'], ['Look at price to book, because buildings are on the balance sheet', 'They are there at what they once cost, less depreciation. Today’s value can be far from that.']],
    steps: [{ say: 'Add the depreciation on the buildings back to net income. That is called [[funds from operations]].', math: `${$(own)} + ${$(dep)} = ${$(x.ffo)}` }, { say: 'All the shares together cost this much.', math: `${times(pe)} * ${$(own)} = ${$(pe * own)}` }, { say: 'Put that over funds from operations.', math: `${$(pe * own)} / ${$(x.ffo)} = ${times(x.multiple!)}` }],
    rule: 'Read a property company against funds from operations. Its P/E is mostly depreciation.', say: `${times(pe)} is after ${$(dep)} of depreciation on buildings that may be gaining value. Add that back and it trades at ${times(x.multiple!)} funds from operations. I would check that against net asset value.`,
  }; },
  (r) => { const v = draw(r, (q) => ({ e: q.step(40, 140, 10), rent: q.step(20, 60, 5), m: q.step(8.5, 11, 0.5) }), (v) => { const ev = v.m * (v.e + v.rent) - RENT_TIMES * v.rent; return clean(0.1, ev / (v.e + v.rent)) && whole(ev) && ev % 5 === 0 && ev / (v.e + v.rent) < v.m - 1.5; }), leases = RENT_TIMES * v.rent, ev = v.m * (v.e + v.rent) - leases, x = leaseAdjusted({ ev, ebitda: v.e, rent: v.rent }); return {
    ask: `A chain of shops rents all of its sites. It makes ${$(v.e)} of EBITDA after ${$(v.rent)} of rent, and its enterprise value is ${$(ev)}. Lena puts the rent back and gets ${times(ev / x.ebitdar)}. Peers that own their shops are at ${times(v.m)}. What did she miss?`,
    right: ['The leases. With the rent out of the costs, they belong in the value', `At ${RENT_TIMES} times the rent they add ${$(leases)}, and that makes ${times(x.multiple)}.`],
    wrong: [['Nothing. The chain is a bargain at that price', 'The rent has to be paid every year, and her number treats the shops as free.'], ['The rent. It is a cost like wages, so it should have stayed in', 'The peers own their shops and have no such cost, so the two still could not be compared.'], ['The interest. It should have been put back as well', 'EBITDA is before interest already.']],
    steps: [{ say: 'Put the rent back, as she did.', math: `${$(v.e)} + ${$(v.rent)} = ${$(x.ebitdar)}` }, { say: `The chain has promised to pay that rent for years, which is a lot like debt. A common shortcut is ${RENT_TIMES} times a year of rent.`, math: `${RENT_TIMES} * ${$(v.rent)} = ${$(leases)}` }, { say: 'Add that to the value, then divide.', math: `(${$(ev)} + ${$(leases)}) / ${$(x.ebitdar)} = ${times(x.multiple)}` }],
    rule: 'Rent out of the costs, leases into the value. Always both.', say: `She took the rent out of the costs and left the leases out of the value. With ${$(leases)} for the leases it is at ${times(x.multiple)}, the same as the peers.`,
  }; },
  (r) => { const g = r.step(30, 60, 5) / 100, revenue = r.step(50, 300, 10), m = r.step(6, 12, 1), loss = revenue / r.pick([5, 10]), ev = revenue * m; return {
    ask: `A software company grows ${pct(g)} a year and lost ${$(loss)} of EBITDA on ${$(revenue)} of revenue. Its enterprise value is ${$(ev)}, so its EV/EBITDA is below zero. What goes on your page of peers?`,
    right: ['EV/revenue, next to its growth and how many customers stay', `That is ${times(m)}, and the columns next to it say whether it is a lot.`],
    wrong: [[`Its EV/EBITDA without the minus sign, ${times(ev / loss)}`, 'A loss gives a multiple with no meaning, whatever its sign.'], ['Its P/E, because investors look at earnings', 'It loses money, so it has no earnings to divide by.'], ['A zero, until it makes money', 'Investors pay today for profits they expect later.']],
    steps: [{ say: 'A multiple needs a number above zero under it. This company has no EBITDA to offer, and no earnings either.' }, { say: 'It does have revenue.', math: `${$(ev)} / ${$(revenue)} = ${times(m)}` }, { say: 'What a dollar of its sales is worth depends on growth, on how many customers stay, and on the margin it can reach one day. So those go next to it.' }],
    rule: 'No EBITDA yet: use revenue, and put growth and retention next to it.', say: `It has no EBITDA yet, so I would show ${times(m)} revenue. Next to that I want its ${pct(g)} of growth and what last year’s customers are paying now.`,
  }; },
  (r) => { const v = draw(r, (q) => ({ beer: q.step(40, 160, 10), print: q.step(20, 120, 10), hi: q.step(8, 11, 1), lo: q.step(5, 7, 1) }), (v) => v.beer !== v.print), x = sumOfParts({ parts: [{ name: 'Beer', ebitda: v.beer, multiple: v.hi }, { name: 'Printing', ebitda: v.print, multiple: v.lo }] }), all = v.beer + v.print, mean = (v.hi + v.lo) / 2; return {
    ask: `A group makes ${$(v.beer)} of EBITDA from beer and ${$(v.print)} from printing. Brewers trade at ${times(v.hi)}, printers at ${times(v.lo)}. What is the whole business worth?`,
    right: [`${$(x.ev)}, with each part on its own multiple`, 'Beer gets a brewer’s multiple, and printing gets a printer’s.'],
    wrong: [[`${$(all * v.hi)}, with everything on the brewers’ ${times(v.hi)}`, 'That pays a brewer’s price for a printer.'], [`${$(all * mean)}, with everything on ${times(mean)}, halfway between`, `Halfway counts the two as equally large, and ${v.beer > v.print ? 'beer' : 'printing'} brings in more.`], [`${$(v.beer * v.hi)}, because buyers only want the beer`, 'The printer makes money, so it is worth something.']],
    steps: [{ say: 'Beer, at what brewers trade at.', math: `${$(v.beer)} * ${times(v.hi)} = ${$(v.beer * v.hi)}` }, { say: 'Printing, at what printers trade at.', math: `${$(v.print)} * ${times(v.lo)} = ${$(v.print * v.lo)}` }, { say: 'Add the two. If head office costs something that neither part pays for, that comes off as well.', math: `${$(v.beer * v.hi)} + ${$(v.print * v.lo)} = ${$(x.ev)}` }],
    rule: 'Give each business the multiple of its own peers, then add them up.', say: `I would value the parts on their own: ${$(v.beer * v.hi)} for beer and ${$(v.print * v.lo)} for printing, so ${$(x.ev)}. Then I would look for head office costs to take off.`,
  }; },
];

const BANKS = ['A savings bank', 'A regional bank', 'A business bank', 'A bank with forty branches'];
/** What it earns on its book, how fast it grows, and what shareholders ask for. */
const ratesOf = (r: Rng) => ({ r: r.step(6, 16, 1) / 100, g: r.step(2, 4, 1) / 100, ke: r.step(9, 12, 1) / 100 });
const fair = (v: { r: number; g: number; ke: number }): number => priceToBook({ returnOnBook: v.r, growth: v.g, costOfEquity: v.ke }).multiple;
const usable = (m: number): boolean => clean(0.05, m) && m >= 0.4 && m <= 2.2;
const dollars = (x: number): string => `$${num(x * 100)}`;
/** Why a dollar of book is worth more or less than a dollar, in three steps. */
const bookSteps = (v: { r: number; g: number; ke: number }) => [
  step(`On every $100 of book it earns ${dollars(v.r)}. To grow ${pct(v.g)} it keeps ${dollars(v.g)} of that, and it can pay out the rest.`, `${pct(v.r)} - ${pct(v.g)} = ${pct(v.r - v.g)}`),
  step(`Shareholders ask for ${pct(v.ke)}. Growth gives them ${pct(v.g)}, so the payout has to give them the other part.`, `${pct(v.ke)} - ${pct(v.g)} = ${pct(v.ke - v.g)}`),
  step('Divide the payout by what they ask of it.', `${pct(v.r - v.g)} / ${pct(v.ke - v.g)} = ${times(fair(v))}`),
];
const bookTraps = (v: { r: number; g: number; ke: number }) => [trap(v.r / v.ke, 'That leaves out growth. Take it off the return and off what shareholders ask for.'), trap((v.ke - v.g) / (v.r - v.g), 'Upside down. What the bank earns goes on top.'), trap(v.r / (v.ke - v.g), 'Growth comes off the return on top as well, because the bank has to keep money to grow.')];
const against = (v: { r: number; ke: number }): string => (Math.abs(v.r - v.ke) < 1e-9 ? `It earns the ${pct(v.ke)} that shareholders ask for, so each dollar of book is worth a dollar.` : `It earns ${pct(v.r)} where shareholders ask for ${pct(v.ke)}, so each dollar of book is worth ${v.r > v.ke ? 'more' : 'less'} than a dollar.`);

/** To a tenth of a percent, as people say it. */
const near = (x: number): string => say(x, 'pct', 1);
/** With the lowest and highest cap rate, in percent, at which such buildings sold around 2026. */
const PLACES: [string, number, number][] = [['An office building', 6, 8.5], ['A warehouse', 5, 7.5], ['An apartment block', 4.5, 6.5], ['A shopping center', 6, 8], ['A storage site', 5, 7], ['A row of shops', 6, 8]];
/** Lines of business a group can have, with the lowest and highest multiple its peers trade at here. */
const LINES: [string, number, number][] = [['Packaging', 8, 10], ['Hotels', 11, 14], ['Printing', 5, 7], ['Snacks', 10, 13], ['Trucking', 5, 7], ['Medical devices', 13, 17], ['Car parts', 5, 7], ['Building products', 8, 11], ['Radio stations', 5, 7], ['Pet food', 11, 14]];
interface Group { parts: { name: string; ebitda: number; multiple: number }[]; cost: number; debt: number; shares: number }
const groupOf = (r: Rng): Group => ({ parts: r.some(LINES, 3).map(([name, lo, hi]) => ({ name, ebitda: r.step(30, 200, 10), multiple: r.step(lo, hi, 0.5) })), cost: r.step(10, 40, 5), debt: r.step(100, 900, 50), shares: r.pick([20, 25, 40, 50, 80, 100]) });
/** Head office comes off at the average multiple of the parts, weighed by EBITDA, to the nearest half. */
const factorOf = (g: Group): number => { const e = g.parts.reduce((s, p) => s + p.ebitda, 0); return Math.round((2 * g.parts.reduce((s, p) => s + p.ebitda * p.multiple, 0)) / e) / 2; };
const valueOf = (g: Group) => sumOfParts({ parts: g.parts, overhead: { cost: g.cost, multiple: factorOf(g) }, claims: { debt: g.debt }, stack: { basicShares: g.shares } });
const steady = (g: Group): boolean => { const x = valueOf(g), e = g.parts.reduce((s, p) => s + p.ebitda, 0); return clean(0.25, x.price!) && x.price! >= 12 && x.price! <= 150 && g.debt / x.ev > 0.08 && g.debt / x.ev < 0.4 && g.cost / e < 0.12 && whole(g.cost * factorOf(g)); };
const headOffice = (g: Group): string => `Head office costs ${$(g.cost)} a year that no part pays for. You take it off at ${times(factorOf(g))}, close to the average for the whole group.`;

export const drills: Drill[] = [
  drill('val.sectors/measure', 'Pick the yardstick for a business', [1, 2], (rng, level): Draft => {
    if (level === 1) {
      const [spare, ...four] = rng.some(KINDS, 5);
      return {
        kind: 'match', prompt: `${rng.pick(['On Monday', 'On Tuesday', 'On Wednesday', 'On Thursday', 'On Friday'])} ${rng.pick(['four companies land on your desk', 'your boss hands you four companies', 'four companies call your team'])}. What would you value each one on?`,
        pairs: four.map((k) => ({ left: k.is, right: k.how })), extra: [spare.how],
        hints: ['EV/EBITDA goes wrong for each of these. Ask what spoils it.', 'Look for interest that is the business itself, for cash that ends, for rent, for depreciation that is not real wear, and for profits that are not there or will not last.'],
        solution: solution('Ask first what makes the business different.', four.map((k) => step(`**${k.is}.** ${k.how}. ${k.why}`)), 'Find what EV/EBITDA gets wrong about a business, and use the measure that puts it right.', `I start with EV/EBITDA and ask what it would get wrong. ${cap(four[0].spoils)}, ${four[1].spoils}, and ${four[2].spoils}.`),
        seconds: 60,
      };
    }
    const c = rng.pick(CASES)(rng);
    return { kind: 'choice', prompt: c.ask, options: options(c.right[0], c.right[1], c.wrong), hints: ['What is different about this business, and which number does that spoil?', 'Check the top and the bottom of the multiple. Do both count the same things, and will the cash still be there?'], solution: solution(`${cap(c.right[0])}.`, c.steps.map((s) => step(s.say, s.math)), c.rule, c.say), seconds: 55 };
  }),

  drill('val.sectors/bank', 'Work out what a bank is worth', [1, 2, 3], (rng, level): Draft => {
    const who = rng.pick(BANKS), it = who.replace(/^A/, 'a');
    if (level === 1) {
      const v = draw(rng, (r) => ({ ...ratesOf(r), book: r.step(200, 4000, 50) }), (v) => usable(fair(v)) && whole(v.book * fair(v))), m = fair(v), worth = v.book * m;
      return {
        kind: 'number', prompt: `${who} has a book value of ${$(v.book)} and earns ${pct(v.r)} a year on it. It can grow ${pct(v.g)} a year for good, and shareholders ask for ${pct(v.ke)}. What price to book does that call for, and what are all the shares worth?`,
        fields: [
          blank('book', 'Price to book', m, 'x', { decimals: 2, traps: bookTraps(v) }),
          blank('worth', 'Value of the shares', worth, 'usdm', { decimals: 0, traps: [trap(v.book, 'That is its book value. The shares are worth exactly that only when it earns what shareholders ask for.'), trap((v.book * v.r) / v.ke, 'That leaves out growth.'), trap(v.book / m, 'You divided by the multiple. Multiply book value by it.')] }),
        ],
        hints: ['Take growth off what it earns, and off what shareholders ask for. Then divide.', `On top ${pct(v.r - v.g)}, and below it ${pct(v.ke - v.g)}.`],
        solution: solution(`${times(m)} book, so ${$(worth)}.`, [...bookSteps(v), step('Put that on its book value.', `${times(m)} * ${$(v.book)} = ${$(worth)}`)], 'Price to book is the return less growth, over the cost of equity less growth.', `${against(v)} With ${pct(v.g)} growth that is ${times(m)}, or ${$(worth)} for the shares.`),
        seconds: 75,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const q = ratesOf(r), equity = r.step(300, 3000, 300), pre = (equity * q.r) / 0.75, five = (x: number) => Math.round(x / 5) * 5, costs = five(pre * r.float(1.2, 1.8)), provision = five(pre * r.float(0.1, 0.3)), fees = five((pre + costs + provision) * r.float(0.2, 0.35)), interest = pre + costs + provision - fees, paid = five(interest * r.float(0.4, 1)); return { ...q, equity, costs, provision, fees, paid, earned: interest + paid }; }, (v) => usable(fair(v)) && whole(v.earned) && v.provision > 0 && v.fees > 0 && v.paid > 0);
      const interest = v.earned - v.paid, y = bankYear({ interestIncome: v.earned, interestExpense: v.paid, earningAssets: interest / 0.03, fees: v.fees, costs: v.costs, provision: v.provision, tangibleEquity: v.equity }), own = y.netIncome, before = interest + v.fees - v.costs - v.provision, m = fair(v);
      return {
        kind: 'number', prompt: `This is the year of ${it}. Tax is 25%, it can grow ${pct(v.g)} a year for good, and shareholders ask for ${pct(v.ke)}. What does it earn on its tangible book, and what multiple of that book does it deserve?`,
        show: [facts([fact('Interest it earned', v.earned, 'usdm', 0), fact('Interest it paid', v.paid, 'usdm', 0), fact('Fees', v.fees, 'usdm', 0), fact('Running costs', v.costs, 'usdm', 0), fact('Set aside for bad loans', v.provision, 'usdm', 0), fact('Tangible book value', v.equity, 'usdm', 0)])],
        fields: [
          blank('own', 'Net income', own, 'usdm', { decimals: 0, traps: [trap(before, 'Tax still has to come off.'), trap((before + v.provision) * 0.75, 'You left out what it set aside for bad loans. For a bank that is a real cost of doing business.'), trap((before + v.paid) * 0.75, 'You left out the interest it paid. That is the main cost of a bank.'), trap((before - v.fees) * 0.75, 'You left out the fees.')] }),
          blank('return', 'Return on tangible book', y.returnOnTangible, 'pct', { decimals: 1, traps: [trap(before / v.equity, 'That is before tax.'), trap(v.equity / own, 'Upside down. What it earns goes on top.')] }),
          blank('book', 'Price to tangible book', m, 'x', { decimals: 2, traps: bookTraps(v) }),
        ],
        hints: ['Interest earned less interest paid is where a bank starts. Then fees, costs, bad loans and tax.', `Before tax it made ${$(before)}.`],
        solution: solution(`${$(own)}, which is ${pct(v.r)} of its book, so ${times(m)}.`, [
          step('Interest earned less interest paid.', `${$(v.earned)} - ${$(v.paid)} = ${$(interest)}`), step('Add the fees. Take off the running costs and what it set aside for bad loans.', `${$(interest)} + ${$(v.fees)} - ${$(v.costs)} - ${$(v.provision)} = ${$(before)}`), step('Take off tax.', `${$(before)} * (1 - 25%) = ${$(own)}`),
          step('Divide by its tangible book, which leaves out goodwill.', `${$(own)} / ${$(v.equity)} = ${pct(v.r)}`), ...bookSteps(v),
        ], 'A bank’s return on its book decides what multiple of that book it deserves.', `It made ${$(own)} on ${$(v.equity)} of tangible book, so ${pct(v.r)}. ${against(v)} That comes to ${times(m)}.`),
        seconds: 150,
      };
    }
    const want = rng.pick([['low', 'dear'], ['high', 'cheap'], ['low', 'cheap'], ['high', 'dear']]);
    const v = draw(rng, (r) => ({ ...ratesOf(r), t: r.step(10, 60, 1), q: r.step(0.5, 1.9, 0.05), shares: r.step(20, 200, 10), extra: r.step(2, 14, 1) }), (v) => { const m = fair(v), gap = v.q / m - 1; return usable(m) && clean(0.25, v.t * m, v.t * v.q) && whole(v.t * v.shares * v.r) && Math.abs(v.r - v.ke) > 1e-9 && (v.q < 0.97) === (want[0] === 'low') && Math.abs(v.q - 1) > 0.03 && gap < 0 === (want[1] === 'cheap') && Math.abs(gap) >= 0.1 && Math.abs(gap) <= 0.4 && v.extra < 0.5 * v.t; });
    const m = fair(v), tangible = v.t * v.shares, goodwill = v.extra * v.shares, own = tangible * v.r, price = v.t * v.q, worth = v.t * m, whole2 = own / (tangible + goodwill), low = v.q < 1, cheap = price < worth;
    const verdict = `${low ? 'Below' : 'Above'} book${low !== cheap ? ', and still' : ' and'} ${cheap ? 'cheap' : 'not cheap'} on these numbers`;
    return {
      kind: 'number', prompt: `${who} trades at ${ps(price)} a share. It can grow ${pct(v.g)} a year for good, and shareholders ask for ${pct(v.ke)}. What multiple of its tangible book is it at, what multiple fits what it earns, and what does that make a share worth?`,
      show: [facts([fact('Diluted shares', v.shares, 'shares', 0), fact('Book value', tangible + goodwill, 'usdm', 0), fact('Goodwill in that book value', goodwill, 'usdm', 0), fact('Net income', own, 'usdm', 0)])],
      fields: [
        blank('now', 'Price to tangible book, today', v.q, 'x', { decimals: 2, traps: [trap((price * v.shares) / (tangible + goodwill), 'That is on book with goodwill in it. Goodwill cannot be sold to cover a loss, so take it out.'), trap(1 / v.q, 'Upside down. The price goes on top.')] }),
        blank('fits', 'Price to tangible book that fits', m, 'x', { decimals: 2, traps: [...bookTraps(v), ...(whole2 > v.g ? [trap((whole2 - v.g) / (v.ke - v.g), 'You put what it earns over book with goodwill in it. Use tangible book in both places.')] : [])] }),
        blank('worth', 'Worth per share', worth, 'ps', { traps: [trap(v.t, 'That is tangible book per share. It is worth that only when it earns what shareholders ask for.'), trap((v.t + v.extra) * m, 'You put the multiple on book with goodwill in it.')] }),
      ],
      hints: ['Take goodwill out of book value first. What is left is tangible book.', `Tangible book is ${$(tangible)}, or ${ps(v.t)} a share.`],
      solution: solution(`It trades at ${times(v.q)}, and ${times(m)} fits. A share is worth ${ps(worth)}. ${verdict}.`, [
        step('Tangible book, in total and per share.', `${$(tangible + goodwill)} - ${$(goodwill)} = ${$(tangible)}, ${$(tangible)} / ${v.shares}m = ${ps(v.t)}`), step('Today’s price against that.', `${ps(price)} / ${ps(v.t)} = ${times(v.q)}`),
        step('What it earns on tangible book.', `${$(own)} / ${$(tangible)} = ${pct(v.r)}`), ...bookSteps(v), step('Put that on tangible book per share.', `${times(m)} * ${ps(v.t)} = ${ps(worth)}`),
      ], 'Trading below book says nothing by itself. Compare the multiple with what the bank earns.', `${against(v)} That calls for ${times(m)}, and it trades at ${times(v.q)}. ${cheap ? 'So it looks cheap, and I would check its loans for losses that have not shown up yet.' : `So it is not cheap${low ? ', even below book' : ''}.`}`),
      seconds: 150,
    };
  }),

  drill('val.sectors/building', 'Price buildings by their rent', [1, 2, 3], (rng, level): Draft => {
    const [who, low, high] = rng.pick(PLACES), usual = (rate: number): boolean => rate * 100 > low - 0.01 && rate * 100 < high + 0.01;
    if (level === 1) {
      const v = draw(rng, (r) => { const value = r.step(20, 400, 10), rate = r.pick([4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8]) / 100, noi = value * rate; return { value, rate, noi, rent: Math.round((noi / (1 - r.float(0.25, 0.45))) * 2) / 2 }; }, (v) => usual(v.rate) && clean(0.1, v.noi, v.rent - v.noi) && v.rent - v.noi > 0.2 * v.rent && v.rent - v.noi < 0.5 * v.rent), costs = v.rent - v.noi;
      return {
        kind: 'number', prompt: `${who} brings in ${$(v.rent)} of rent a year, and running it costs ${$(costs)}. Buildings like it sell at a price where a year of income, after running costs, is ${pct(v.rate)} of the price. What is it worth?`,
        fields: [blank('value', 'What it is worth', v.noi / v.rate, 'usdm', { decimals: 0, traps: [trap(v.rent / v.rate, 'That is on all of the rent. The cost of running the building comes off first.'), trap(v.noi * v.rate * 100, 'You used the cap rate as a multiple. It is a year of income as a share of the price, so divide by it.'), trap(v.noi * v.rate, 'You multiplied by the cap rate. Divide by it.'), trap(costs / v.rate, 'That is the cost of running it. Use the rent that is left after that.'), trap((v.rent + costs) / v.rate, 'The costs come off the rent.')] })],
        hints: ['What is left of the rent after running the building?', `${$(v.noi)} a year has to be ${pct(v.rate)} of the price.`],
        solution: solution(`${$(v.noi / v.rate)}.`, [step('Take the running costs off the rent. That is called net operating income.', `${$(v.rent)} - ${$(costs)} = ${$(v.noi)}`), step(`That has to be ${pct(v.rate)} of the price, so divide by it. This percentage is called the [[cap rate]].`, `${$(v.noi)} / ${pct(v.rate)} = ${$(v.noi / v.rate)}`)], 'A building is worth its income after running costs, divided by the cap rate.', `It makes ${$(v.noi)} after running costs. At a cap rate of ${pct(v.rate)} it is worth ${$(v.noi / v.rate)}.`),
        seconds: 40,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const before = r.step(20, 400, 5), from = r.step(4, 8, 0.5) / 100, to = from + r.pick([-1, -0.5, 0.5, 1, 1, 1.5, 2]) / 100; return { before, from, to, noi: before * from, loan: before * r.pick([0.5, 0.6, 0.65]) }; }, (v) => { const x = capRateMove(v), own = v.before - v.loan, move = Math.abs(x.after - v.before) / own; return usual(v.to) && v.to >= 0.035 && clean(0.1, v.noi) && whole(x.after) && whole(v.loan) && clean(0.005, move) && move < 0.9 && x.after > v.loan * 1.05; });
      const x = capRateMove({ noi: v.noi, from: v.from, to: v.to }), up = v.to < v.from, own = v.before - v.loan, now = x.after - v.loan, move = Math.abs(now - own) / own, points = num(Math.abs(v.to - v.from) * 100), word = points === '1' ? 'point' : 'points';
      return {
        kind: 'number', prompt: `${who} makes ${$(v.noi)} a year after running costs. Its owner bought it at a cap rate of ${pct(v.from)}, with a loan of ${$(v.loan)}. ${up ? `Now buildings like it sell at ${pct(v.to)}. What did it cost, what is it worth now, and how much has the owner’s own money grown?` : `Now buildings like it sell at ${pct(v.to)}. What did it cost, what is it worth now, and how much of the owner’s own money is gone?`}`,
        fields: [
          blank('before', `Price at ${pct(v.from)}`, x.before, 'usdm', { decimals: 0, traps: [trap(v.noi * v.from * 100, 'You used the cap rate as a multiple. It is a year of income as a share of the price, so divide by it.'), trap(x.after, 'That is at the new cap rate.')] }),
          blank('after', `Value at ${pct(v.to)}`, x.after, 'usdm', { decimals: 0, traps: [trap((x.before * v.to) / v.from, `The wrong way round. A ${up ? 'lower' : 'higher'} cap rate means a ${up ? 'higher' : 'lower'} price.`), trap(x.before * (1 + v.from - v.to), 'One point on the cap rate moves the price by far more than one percent. Divide the income by the new rate.')] }),
          blank('owner', `Owner’s part ${up ? 'grows' : 'falls'} by`, move, 'pct', { decimals: 1, traps: [trap(Math.abs(x.change), `That is how far the building ${up ? 'rose' : 'fell'}. The loan stays the same, so the owner ${up ? 'gets' : 'takes'} all of it.`), trap(Math.abs(now - own) / now, 'Measure it against what the owner put in at the start.'), trap(Math.abs(now - own) / v.loan, 'That is against the loan. Measure it against the owner’s own money.')] }),
        ],
        hints: ['Divide the same income by each cap rate. Then take the loan off both.', `The owner put in ${$(own)} at the start.`],
        solution: solution(`From ${$(x.before)} to ${$(x.after)}. The owner’s part ${up ? 'grows' : 'falls'} ${pct(move)}.`, [
          step('What it cost.', `${$(v.noi)} / ${pct(v.from)} = ${$(x.before)}`), step('What it is worth now. The income has not changed.', `${$(v.noi)} / ${pct(v.to)} = ${$(x.after)}`), step('The owner’s part, before and after. The loan stays the same.', `${$(x.before)} - ${$(v.loan)} = ${$(own)}, ${$(x.after)} - ${$(v.loan)} = ${$(now)}`),
          step(`${up ? 'The gain' : 'The loss'}, against what the owner put in.`, `${$(Math.abs(now - own))} / ${$(own)} = ${pct(move)}`),
        ], 'Cap rate up, price down. A loan makes the owner’s part move further than the building.', `The cap rate ${up ? 'fell' : 'rose'} ${points} ${word}, so the building went from ${$(x.before)} to ${$(x.after)}. The loan did not move, so the owner’s ${$(own)} is now ${$(now)}.`),
        seconds: 100,
      };
    }
    const v = draw(rng, (r) => { const assets = r.step(200, 3000, 50), rate = r.pick([5, 5.5, 6, 6.5, 7]) / 100, noi = assets * rate, shares = r.pick([10, 20, 25, 40, 50, 80, 100]), debt = Math.round((assets * r.float(0.3, 0.5)) / 10) * 10, ffo = Math.round(noi * r.float(0.55, 0.75)), dep = Math.round(noi * r.float(0.35, 0.5)), gain = r.step(2, 20, 1); return { assets, rate, noi, shares, debt, ffo, dep, gain, own: ffo - dep + gain, m: r.step(12, 20, 0.5) }; }, (v) => { const nav = (v.assets - v.debt) / v.shares, per = v.ffo / v.shares; return clean(0.5, v.noi) && clean(0.25, nav) && clean(0.05, per) && clean(0.05, per * v.m) && v.own > 0 && nav >= 5 && nav <= 90 && v.gain < 0.3 * v.ffo && Math.abs((per * v.m) / nav - 1) < 0.3 && Math.abs((per * v.m) / nav - 1) > 0.02; });
    const nav = propertyNav({ properties: [{ name: 'Buildings', noi: v.noi, capRate: v.rate }], claims: { debt: v.debt }, stack: { basicShares: v.shares } }), f = fundsFromOperations({ netIncome: v.own, depreciation: v.dep, gains: v.gain, shares: v.shares }), worth = f.perShare * v.m;
    return {
      kind: 'number', prompt: `A listed company owns ${rng.pick(['rows of shops', 'warehouses', 'apartment blocks', 'shopping centers', 'storage sites'])}. Buildings like these sell at a cap rate of ${pct(v.rate)}, and similar companies trade at ${times(v.m)} funds from operations. What is a share worth, measured both ways?`,
      show: [facts([fact('Net operating income', v.noi, 'usdm', places(v.noi)), fact('Net debt', v.debt, 'usdm', 0), fact('Net income', v.own, 'usdm', 0), fact('Depreciation on buildings', v.dep, 'usdm', 0), fact('Gain on a building it sold', v.gain, 'usdm', 0), fact('Diluted shares', v.shares, 'shares', 0)])],
      fields: [
        blank('nav', 'Net asset value per share', nav.perShare!, 'ps', { traps: [trap(v.assets / v.shares, 'That is what the buildings are worth. The debt comes off first.'), trap((v.assets + v.debt) / v.shares, 'The debt comes off.')] }),
        blank('ffo', 'Funds from operations per share', f.perShare, 'ps', { traps: [trap(v.own / v.shares, 'That is earnings per share. Put the depreciation on the buildings back, and take out the gain.'), trap((v.own + v.dep) / v.shares, 'The gain is still in there. It happened once, so take it out.'), trap((v.own + v.dep + v.gain) / v.shares, 'You added the gain. It is in net income already and happened once, so it comes out.')] }),
        blank('worth', `Worth per share at ${times(v.m)}`, worth, 'ps', { traps: [trap((v.own / v.shares) * v.m, 'The multiple is on funds from operations. You put it on earnings per share.'), trap(((v.own + v.dep) / v.shares) * v.m, 'The gain on the building it sold is still in there.')] }),
      ],
      hints: ['First way: income over the cap rate, less debt. Second way: net income, plus depreciation on buildings, less the gain.', `The buildings are worth ${$(v.assets)}, and funds from operations are ${$(f.ffo)}.`],
      solution: solution(`${ps(nav.perShare!)} on net asset value, and ${ps(worth)} on funds from operations.`, [
        step('What the buildings are worth.', `${$(v.noi)} / ${pct(v.rate)} = ${$(v.assets)}`), step('Take off the debt, and divide by the shares. That is [[net asset value]] per share.', `(${$(v.assets)} - ${$(v.debt)}) / ${v.shares}m = ${ps(nav.perShare!)}`),
        step('[[Funds from operations]]: put the depreciation on the buildings back, and take out the gain, which happened once.', `${$(v.own)} + ${$(v.dep)} - ${$(v.gain)} = ${$(f.ffo)}`), step('Per share.', `${$(f.ffo)} / ${v.shares}m = ${ps(f.perShare)}`), step('At the multiple of similar companies.', `${ps(f.perShare)} * ${times(v.m)} = ${ps(worth)}`),
      ], 'Value a property company twice: what its buildings would fetch, and what they earn.', `On what the buildings would fetch it is worth ${ps(nav.perShare!)} a share. On funds from operations it is ${ps(worth)}. I would show both and ask what explains the gap.`),
      seconds: 150,
    };
  }, ['energy.nav']),

  drill('val.sectors/parts', 'Add up a group part by part', [2, 3], (rng, level): Draft => {
    if (level === 2) {
      const g = draw(rng, groupOf, steady), x = valueOf(g), factor = factorOf(g), drag = g.cost * factor, gross = x.ev + drag, earned = g.parts.reduce((s, p) => s + p.ebitda, 0), mean = g.parts.reduce((s, p) => s + p.multiple, 0) / 3;
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, head: ['$ in millions', 'EBITDA', 'Multiple', 'Value'],
        prompt: `A group has three businesses and ${g.shares}m diluted shares. ${headOffice(g)} What is a share worth?`,
        rows: [
          ...g.parts.map((p, i) => ({ label: p.name, cells: [p.ebitda, times(p.multiple), ask(x.rows[i].value, 'usdm', { decimals: 0, traps: [trap(p.ebitda * factor, 'Use the multiple of its own peers.')] })] })),
          { label: 'Less head office', cells: [g.cost, times(factor), ask(drag, 'usdm', { decimals: places(drag), traps: [trap(g.cost, 'That is one year of it. The cost comes back every year, so it gets a multiple too.')] })] },
          { label: 'Enterprise value', total: true, cells: ['', '', ask(x.ev, 'usdm', { decimals: places(x.ev), traps: [trap(gross, 'Head office still has to come off. Somebody pays for it, and none of the parts does.'), trap(gross + drag, 'Head office is a cost, so it comes off.'), trap(earned * mean, 'You used the average multiple on everything. Give each part its own.'), trap(gross - g.cost, 'Head office comes back every year. Take it off at its multiple.')] })] },
          { label: 'Less net debt', cells: ['', '', g.debt] },
          { label: 'Per share', total: true, cells: ['', '', ask(x.price!, 'ps', { traps: [trap(x.ev / g.shares, 'Net debt comes off before you divide by the shares.'), trap((x.ev + g.debt) / g.shares, 'Net debt comes off.'), trap((gross - g.debt) / g.shares, 'Head office is still missing.')] })] },
        ],
        hints: ['EBITDA times the multiple, line by line. Head office works the same way, and comes off.', `The three businesses together are worth ${$(gross)}.`],
        solution: solution(`${ps(x.price!)} a share.`, [
          ...g.parts.map((p, i) => step(`${p.name}, at what its own peers trade at.`, `${$(p.ebitda)} * ${times(p.multiple)} = ${$(x.rows[i].value)}`)), step('Head office. The cost comes back every year, so it gets a multiple too.', `${$(g.cost)} * ${times(factor)} = ${$(drag)}`),
          step('Add the parts and take off head office.', `${x.rows.map((r) => $(r.value)).join(' + ')} - ${$(drag)} = ${$(x.ev)}`), step('Take off net debt, and divide by the shares.', `(${$(x.ev)} - ${$(g.debt)}) / ${g.shares}m = ${ps(x.price!)}`),
        ], 'Each part at the multiple of its own peers, less head office, less net debt.', `The three businesses are worth ${$(gross)} on their own multiples. Head office takes off ${$(drag)} and net debt ${$(g.debt)}, so a share is worth ${ps(x.price!)}.`),
        seconds: 140,
      };
    }
    const v = draw(rng, (r) => { const g = groupOf(r), last = g.parts[2]; return { g, q: last.multiple - r.step(1.5, 6, 0.5) }; }, (v) => { if (!steady(v.g)) return false; const x = valueOf(v.g), p = v.g.parts[2], price = (x.ev - (p.multiple - v.q) * p.ebitda - v.g.debt) / v.g.shares, off = 1 - price / x.price!; return v.q >= 1.5 && clean(0.25, price) && price > 5 && off >= 0.08 && off <= 0.4; });
    const { g, q } = v, x = valueOf(g), factor = factorOf(g), drag = g.cost * factor, [one, two, last] = g.parts, market = x.ev - (last.multiple - q) * last.ebitda, price = (market - g.debt) / g.shares, off = 1 - price / x.price!, [first, second] = x.rows, there = market - first.value - second.value + drag, low = last.name.toLowerCase();
    return {
      kind: 'number', prompt: `A group with three businesses trades at ${ps(price)} a share. ${headOffice(g)} What are the parts worth per share, how far below that does it trade, and if the market prices the first two fairly, what multiple does it pay for ${low}?`,
      show: [{ type: 'table', head: ['', 'EBITDA', 'Peers trade at'], rows: g.parts.map((p) => [p.name, $(p.ebitda), times(p.multiple)]) }, facts([fact('Net debt', g.debt, 'usdm', 0), fact('Diluted shares', g.shares, 'shares', 0)])],
      fields: [
        blank('worth', 'The parts, per share', x.price!, 'ps', { traps: [trap(x.ev / g.shares, 'Net debt comes off before you divide by the shares.'), trap((x.ev + drag - g.debt) / g.shares, 'Head office is still missing. It comes off at its multiple.'), trap((x.ev + drag - g.cost - g.debt) / g.shares, 'That takes off one year of head office. The cost comes back every year, so it gets a multiple too.')] }),
        blank('off', 'It trades below that by', off, 'pct', { decimals: 1, traps: [trap(x.price! / price - 1, 'You divided by today’s price. A discount is measured on what the parts are worth.')] }),
        blank('pays', `What the market pays for ${low}`, q, 'x', { traps: [trap(last.multiple, 'That is what its peers trade at. The market pays less for the group.'), trap((there - drag) / last.ebitda, 'Head office takes value off the group. Add it back to see what is left for the parts.'), trap((there - g.debt) / last.ebitda, 'That starts from the shares. Add net debt to get to the whole business first.')] }),
      ],
      hints: ['Value the parts, take off head office and net debt, and divide by the shares. For the last question, go the other way, starting from today’s price.', `At today’s price the whole business is worth ${$(market)}.`],
      solution: solution(`${ps(x.price!)} a share. Today’s price is ${near(off)} below that, and pays ${times(q)} for ${low}.`, [
        ...g.parts.map((p, i) => step(`${p.name}, at what its own peers trade at.`, `${$(p.ebitda)} * ${times(p.multiple)} = ${$(x.rows[i].value)}`)), step('Add them, and take off head office at its multiple.', `${x.rows.map((r) => $(r.value)).join(' + ')} - ${$(g.cost)} * ${times(factor)} = ${$(x.ev)}`),
        step('Take off net debt, and divide by the shares.', `(${$(x.ev)} - ${$(g.debt)}) / ${g.shares}m = ${ps(x.price!)}`), step('Today’s price against that.', `1 - ${ps(price)} / ${ps(x.price!)} = ${near(off)}`),
        step('Now start from today’s price. All the shares, plus net debt, is what the market pays for the whole business.', `${ps(price)} * ${g.shares}m + ${$(g.debt)} = ${$(market)}`), step(`Put head office back, and take off the first two at what they are worth. The rest is what the market pays for ${low}.`, `${$(market)} + ${$(drag)} - ${$(first.value)} - ${$(second.value)} = ${$(there)}`),
        step('Divide by its EBITDA.', `${$(there)} / ${$(last.ebitda)} = ${times(q)}`),
      ], 'Take what you can price off the whole. What is left is the price of the rest.', `The parts are worth ${ps(x.price!)} a share and it trades ${near(off)} below that. If ${one.name.toLowerCase()} and ${two.name.toLowerCase()} are priced fairly, the market pays ${times(q)} for ${low}, where peers are at ${times(last.multiple)}. A gap like that is often called a conglomerate discount. I would ask whether it comes from that business or from the group as a whole.`),
      seconds: 200,
    };
  }, ['ev.bridge']),

  drill('val.sectors/rent', 'Compare owning stores with renting them', [2, 3], (rng, level): Draft => {
    const [owner, renter] = companyNames(rng, 2, 'consumer');
    if (level === 2) {
      const v = draw(rng, (r) => { const rent = r.step(20, 80, 5), e = r.step(40, 160, 10), m = r.step(8, 13, 0.5); return { rent, e, m, leases: rent * r.pick([10, 11, 12, 12.5]), size: r.step(60, 300, 10), other: m + r.pick([0, 0, -1, -0.5, 0.5, 1]) }; }, (v) => { const ev = v.m * (v.e + v.rent) - v.leases; return whole(v.leases) && whole(ev) && ev > 0.35 * v.leases && clean(0.1, ev / v.e) && ev / v.e >= 4 && whole(v.size * v.other) && Math.abs(ev / v.e - v.other) >= 0.5; });
      const total = v.m * (v.e + v.rent), ev = total - v.leases, x = leaseAdjusted({ ev, ebitda: v.e, rent: v.rent, leases: v.leases }), plain = x.plain!, value = v.size * v.other, seemed = plain < v.other ? 'cheaper' : 'more expensive', gap = x.multiple - v.other, same = Math.abs(gap) < 1e-9, now = gap < 0 ? 'cheaper' : 'more expensive', is = same ? `the same ${times(v.other)} as ${owner}` : `${now === seemed ? 'still ' : ''}${now} than ${owner}, at ${times(x.multiple)}`;
      return {
        kind: 'number', prompt: `${owner} owns its stores. ${renter} rents them, and those stores would sell for about ${$(v.leases)}. What does each trade at, and what is ${renter} at when you put the rent and the stores back?`,
        show: [{ type: 'table', head: ['', owner.split(' ')[0], renter.split(' ')[0]], rows: [['Enterprise value', $(value), $(ev)], ['Rent paid in the year', $(0), $(v.rent)], ['EBITDA, after rent', $(v.size), $(v.e)]] }],
        fields: [
          blank('owner', `${owner}, EV/EBITDA`, v.other, 'x', { traps: [trap(v.size / value, 'Upside down. The value goes on top.')] }),
          blank('renter', `${renter}, EV/EBITDA`, plain, 'x', { traps: [trap(ev / (v.e + v.rent), 'EBITDA is after rent. Leave it as it is here.'), trap(v.e / ev, 'Upside down. The value goes on top.')] }),
          blank('both', `${renter}, rent and stores put back`, x.multiple, 'x', { traps: [trap(ev / x.ebitdar, 'You put the rent back and left the stores out. That treats them as free.'), trap(x.adjustedEv / v.e, 'You added the stores and left the rent in. Then it pays for them twice.'), trap((ev + v.rent) / x.ebitdar, 'The value goes up by what the stores are worth, and that is far more than a year of rent.')] }),
        ],
        hints: [`${owner} pays no rent, and its stores are in its enterprise value. For ${renter} both are missing.`, `With the rent back, ${renter} makes ${$(x.ebitdar)}.`],
        solution: solution(`${times(v.other)} and ${times(plain)}. On the same footing ${renter} is at ${times(x.multiple)}.`, [
          step(`${owner}, as it is.`, `${$(value)} / ${$(v.size)} = ${times(v.other)}`), step(`${renter}, as printed.`, `${$(ev)} / ${$(v.e)} = ${times(plain)}`), step('Put the rent back. This is called EBITDAR.', `${$(v.e)} + ${$(v.rent)} = ${$(x.ebitdar)}`), step('Add what the stores would sell for.', `${$(ev)} + ${$(v.leases)} = ${$(x.adjustedEv)}`), step('Divide.', `${$(x.adjustedEv)} / ${$(x.ebitdar)} = ${times(x.multiple)}`),
        ], 'Put back the rent and the stores together, or neither.', `As printed, ${renter} looks ${seemed} than ${owner}, ${times(plain)} against ${times(v.other)}. With the rent and the stores back it is ${is}.`),
        seconds: 100,
      };
    }
    const v = draw(rng, (r) => ({ rent: r.step(20, 80, 4), e: r.step(40, 160, 10), ev: r.step(200, 1600, 20), rate: r.pick([5, 6.25, 8, 10]) / 100 }), (v) => { const one = leaseAdjusted({ ev: v.ev, ebitda: v.e, rent: v.rent }), two = leaseAdjusted({ ev: v.ev, ebitda: v.e, rent: v.rent, leases: v.rent / v.rate }); return whole(v.rent / v.rate) && clean(0.1, one.multiple, two.multiple, one.plain!) && one.plain! >= 5 && one.plain! <= 14 && two.multiple <= 15 && Math.abs(two.multiple - one.multiple) >= 0.4; });
    const short = leaseAdjusted({ ev: v.ev, ebitda: v.e, rent: v.rent }), sold = v.rent / v.rate, long = leaseAdjusted({ ev: v.ev, ebitda: v.e, rent: v.rent, leases: sold });
    return {
      kind: 'number', prompt: `${renter} rents all of its stores for ${$(v.rent)} a year. It makes ${$(v.e)} of EBITDA after that, and its enterprise value is ${$(v.ev)}. You want to compare it with rivals that own their stores. Jonas counts the leases at ${RENT_TIMES} times the rent. Lena asks what the stores would sell for, and such stores sell at a price where the rent is ${pct(v.rate)} of it. What multiple does each of them get?`,
      fields: [
        blank('short', `Jonas, at ${RENT_TIMES} times the rent`, short.multiple, 'x', { traps: [trap(short.plain!, 'That is EV/EBITDA as printed, with the rent and the stores still missing.'), trap(v.ev / short.ebitdar, 'The rent is back, and the leases are still missing from the value.'), trap(short.adjustedEv / v.e, 'The leases are in the value, so the rent has to come out of the costs.')] }),
        blank('long', 'Lena, at what the stores would sell for', long.multiple, 'x', { traps: [trap((v.ev + v.rent * v.rate * 100) / long.ebitdar, `Divide the rent by ${pct(v.rate)}. The rent is that part of the price.`), trap(long.adjustedEv / v.e, 'The stores are in the value, so the rent has to come out of the costs.')] }),
      ],
      hints: ['Both put the rent back into EBITDA. They differ in what they add to the value.', `Jonas adds ${$(short.leases)}. Lena divides ${$(v.rent)} by ${pct(v.rate)}.`],
      solution: solution(`${times(short.multiple)} for Jonas, and ${times(long.multiple)} for Lena.`, [
        step('Both put the rent back.', `${$(v.e)} + ${$(v.rent)} = ${$(short.ebitdar)}`), step('Jonas counts the leases with the old rule of thumb.', `${RENT_TIMES} * ${$(v.rent)} = ${$(short.leases)}`), step('His multiple.', `(${$(v.ev)} + ${$(short.leases)}) / ${$(short.ebitdar)} = ${times(short.multiple)}`),
        step('Lena values the stores by their rent, at the return landlords ask for.', `${$(v.rent)} / ${pct(v.rate)} = ${$(sold)}`), step('Her multiple.', `(${$(v.ev)} + ${$(sold)}) / ${$(long.ebitdar)} = ${times(long.multiple)}`),
      ], 'The answer moves with how you value the leases, so say which way you used. The lease liability on the balance sheet is a third way. It is usually lower, because it only counts the years left on the leases.', `At ${RENT_TIMES} times the rent it is at ${times(short.multiple)}. At what the stores would sell for it is at ${times(long.multiple)}. I would do it the same way for every company on the page, and say which way that is.`),
      seconds: 130,
    };
  }, ['ev.other']),
];
