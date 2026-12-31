/** Why buyouts work: what makes a target a good one, what debt does to a return in good years and bad, and how far profit can fall before the fund's money is gone. */
import { irrFrom } from '~/finance/returns';
import { a, companyName, companyNames, drill, fact, facts, list, options, pct, solution, step, trap, type Drill, type Rng } from '~/drills/kit';
import { ask, blank, buyout, cardSteps, deal, draw, mx, POINT, POINTS, usd, whole, type Card } from './_kit';

/** Whole companies, for the first level. */
const FIRMS: Card[] = [
  ['A chain of dental offices', 'yes', 'People see a dentist in good times and bad, and an office needs little new equipment.'],
  ['A company that collects household trash on city contracts', 'yes', 'People pay in every economy, and the contracts run for years. Its trucks are the weak point, because they have to be replaced.'],
  ['A company that inspects elevators because local rules require it', 'yes', 'The rules do not pause in a recession, so the work comes back every year.'],
  ['Billing software that hospitals rent by the year', 'yes', 'Hospitals rarely switch, they pay in advance, and there is little equipment to buy. Lenders now also ask whether AI could do the same job, so have an answer ready.'],
  ['A pet food maker with the best-known brand on the shelf', 'yes', 'Pets eat every day, and owners cut back on other things first.'],
  ['A group of self-storage sites that are almost full', 'yes', 'Rent comes in every month, and the buildings need little work.'],
  ['A maker of filters that water plants replace every three months', 'yes', 'The filters wear out on schedule, so the orders repeat.'],
  ['A drug developer with one product in trials', 'no', 'It has no sales yet, so nothing can pay the interest. If the trial fails, the value is gone.'],
  ['An app that doubles its sales every year and still loses money', 'no', 'There is no profit to pay interest with. Money from shareholders suits it better.'],
  ['A homebuilder', 'no', 'It makes money in good years, but sales can fall by half in a housing slump and the interest does not.'],
  ['A steel mill that sells at the market price', 'no', 'Steel prices swing with the economy, and a mill needs heavy spending every year.'],
  ['A mining company that has not opened its first mine', 'no', 'It spends money and earns none, so there is nothing for lenders.'],
  ['A clothing brand that became popular last year', 'no', 'Taste can change in a season, and the debt stays for years.'],
  ['A parts maker that sells 80% of its output to one customer', 'no', 'If that customer leaves, the cash goes with it and the debt stays.'],
  ['An airline with an old fleet', 'no', 'Fuel and ticket prices move fast, and new planes take the cash of the good years.'],
];
/** A table with the companies side by side. That way three of them fit a phone. */
const across = <T extends { name: string }>(firms: readonly T[], lines: [string, (x: T) => number][]) => ({ type: 'table' as const, head: ['', ...firms.map((x) => x.name)], rows: lines.map(([label, of]) => [label, ...firms.map((x) => usd(of(x)))]) });
/** Facts about one company, for the second. */
const FACTS: Card[] = [
  [(r) => `${pct(r.step(0.6, 0.9, 0.05))} of sales are under contracts that run for five years`, 'for', 'Sales that are already signed are cash that lenders can count on.'],
  [(r) => `Sales fell ${r.int(2, 4)}% in the last recession`, 'for', 'Interest is due in bad years too, and this company hardly had one.'],
  [(r) => `Capital spending is ${r.int(1, 3)}% of sales`, 'for', 'Little has to go back into equipment, so more of the profit is cash.'],
  ['Customers pay before the work is done', 'for', 'Customers help to pay for the business, so growth does not tie up cash.'],
  ['It owns its warehouses', 'for', 'Lenders can take buildings and sell them, so they lend more against them and charge less.'],
  ['It raises prices every year and its customers stay', 'for', 'When its costs go up, its profit margin holds.'],
  [(r) => `No customer is more than ${r.int(2, 5)}% of sales`, 'for', 'Losing one of them hardly shows.'],
  [(r) => `One customer brings in ${r.step(35, 55, 5)}% of sales`, 'against', 'One phone call could take away a large part of the cash.'],
  [(r) => `It has to spend ${pct(r.step(0.5, 0.7, 0.05))} of EBITDA on new machines every year just to stand still`, 'against', 'That money is gone before lenders see any of it.'],
  [(r) => `EBITDA over the last three years was $${r.step(60, 70, 2)}m, $${r.step(18, 28, 2)}m and $${r.step(64, 74, 2)}m`, 'against', 'Lenders look at the middle year, because interest was due in that one too.'],
  [(r) => `Goods sit in its warehouse for ${r.int(7, 10)} months before they sell`, 'against', 'A lot of cash is tied up there, and growing ties up more.'],
  ['It sells copper at whatever the market pays that day', 'against', 'The price can halve, and the interest stays the same.'],
  [(r) => `Half of its profit comes from a patent that ends in ${r.int(2, 3)} years`, 'against', 'Others can copy the product after that, and the debt will still be there.'],
  ['The founder knows every customer personally and wants to leave', 'against', 'If the customers go with the founder, so does the cash.'],
  [(r) => `Its share price rose ${r.step(25, 60, 5)}% last year`, 'none', 'That makes the company more expensive. It says nothing about paying interest.'],
  [(r) => `It has $${r.step(100, 300, 20)}m of goodwill from an old deal`, 'none', 'Goodwill is left over from a price paid long ago. It brings in no cash and takes none.'],
  ['Its fiscal year ends in June', 'none', 'The date of its year end does not change how much cash it makes.'],
  [(r) => `It has ${r.step(400, 2400, 100).toLocaleString('en-US')} employees`, 'none', 'A headcount alone does not say whether the cash is steady.'],
];

/** One year with a loan: the company makes so much on its price, and the lender takes a fixed amount first. */
interface Year { price: number; loan: number; rate: number; good: number; bad: number }
const own = (v: Year): number => v.price - v.loan;
const interest = (v: Year): number => v.loan * v.rate;
const left = (v: Year, makes: number): number => v.price * makes - interest(v);
/** Held for one year, so the return is the money back over the money in, less one. */
const back = (v: Year, makes: number): number => irrFrom((own(v) + left(v, makes)) / own(v), 1);
const clean = (x: number): boolean => whole(Math.round(x * 1e10) / 1e7);
const year = (r: Rng): Year => { const price = r.step(200, 900, 50); return { price, loan: Math.round(price * r.pick([0.4, 0.5, 0.6])), rate: r.pick([0.06, 0.07, 0.08, 0.09, 0.1]), good: r.pick([0.1, 0.12, 0.14, 0.15, 0.16, 0.18, 0.2]), bad: r.pick([0.04, 0.02, 0, -0.02, -0.05, -0.1]) }; };

export const drills: Drill[] = [
  drill('lbo.basics/good-target', 'Sort good targets from bad', [1, 2], (rng, level) => {
    const cards = level === 1 ? deal(rng, FIRMS, { yes: 3, no: 3 }) : deal(rng, FACTS, { for: 3, against: 3, none: 2 });
    return {
      kind: 'sort',
      prompt: level === 1 ? rng.pick(['A fund wants to borrow more than half of the price. Which of these companies could carry that much debt?', 'Which of these would lenders be happy to see in a buyout with a lot of debt?', 'A buyout puts a lot of debt on the company that is bought. Who can carry it?'])
        : rng.pick(['Each line is about a different company that a fund might buy with a lot of debt. What does it say about that?', 'You are reading about possible buyouts. Each fact is from a different company. What does it say about borrowing a lot to buy it?']),
      bins: level === 1 ? [{ id: 'yes', label: 'Can carry the debt' }, { id: 'no', label: 'Too risky for it' }] : [{ id: 'for', label: 'Helps it carry debt' }, { id: 'against', label: 'Makes debt riskier' }, { id: 'none', label: 'Says little either way' }],
      cards,
      hints: ['Interest is due every year. Picture the worst year of the last ten, and ask who can still pay.', level === 1 ? 'A company needs profit today, profit that holds up in a recession, and little it has to buy.' : 'Ask of each fact: does it change how much cash there will be, or how sure that cash is?'],
      solution: solution(
        level === 1 ? `${list(cards.filter((c) => c.bin === 'yes').map((c, i) => (i ? c.text[0].toLowerCase() + c.text.slice(1) : c.text)))} can carry the debt.` : 'Steady sales and little spending help. Swings, one big customer and heavy spending hurt.',
        cardSteps(cards), 'Lenders are paid in cash in every year, so steady cash and low capital spending come first.',
        'I look for cash that holds up in a recession and low capital spending, because interest is due every year. After that I want something the fund can improve, a fair price, and somebody who will buy it in five years.',
      ),
      seconds: level === 1 ? 45 : 70,
    };
  }),

  drill('lbo.basics/more-debt', 'Same company, more debt', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 3) {
      const v = draw(rng, (r) => {
        const e = r.step(40, 100, 10), m = r.int(8, 11), price = e * m, small = Math.round(price * r.pick([0.2, 0.25, 0.3])), big = Math.round(price * r.pick([0.55, 0.6, 0.65])), end = Math.round(e * r.pick([1.2, 1.25, 1.3, 1.4, 1.5]));
        // Every extra dollar borrowed costs about 6% a year after tax, so after five years the difference in debt has grown by a third
        const paid = r.step(0.15, 0.25, 0.05) * price, less = paid - 0.34 * (big - small);
        return { e, m, price, small, big, end, sale: end * m, owes: [small - paid, big - less].map((x) => Math.round(x / 5) * 5) };
      }, (v) => whole(v.small / 5, v.big / 5) && v.owes[0] >= 0 && v.owes[1] < v.big - 10 && (v.sale - v.owes[1]) / (v.price - v.big) > (v.sale - v.owes[0]) / (v.price - v.small) + 0.15);
      const [lo, hi] = ([[v.small, v.owes[0]], [v.big, v.owes[1]]] as const).map(([loan, owed]) => { const { exit, opening } = buyout({ ebitda: [v.e, v.end], multiple: [v.m, v.m], debt: [loan, owed] }); return { loan, owed, put: opening.sponsor, back: exit.equity, moic: exit.moic!, irr: exit.irr! }; });
      const both = [lo, hi], split = (d: typeof lo) => trap((d.moic - 1) / 5, 'You divided the gain by five years. Each year earns on top of the years before it, so the yearly rate is lower.');
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `A fund buys ${name} for ${usd(v.price)} and sells it after five years for ${usd(v.sale)}. What does it make with a small loan, and with a big one? The big loan costs more interest, so less of it gets paid off. You may use a calculator. ${POINTS}`,
        head: ['$ in millions', 'Small loan', 'Big loan'],
        rows: [
          { label: 'Price', cells: [v.price, v.price] }, { label: 'Borrowed', cells: [lo.loan, hi.loan] },
          { label: 'The fund’s check', total: true, cells: both.map((d) => ask(d.put, 'usdm', { decimals: 0, traps: [trap(v.price + d.loan, 'The loan pays for part of the price, so it comes off.'), trap(v.price - d.owed, 'That uses the debt at the end. On the first day the loan is still whole.')] })) },
          { label: 'Sold after five years for', cells: [v.sale, v.sale] }, { label: 'Debt still owed then', cells: [lo.owed, hi.owed] },
          { label: 'Back to the fund', total: true, cells: both.map((d) => ask(d.back, 'usdm', { decimals: 0, traps: [trap(v.sale, 'Lenders are paid first. Take off what is still owed.'), trap(v.sale - d.loan, 'Part of the loan has been paid off by then. Take off only what is still owed.')] })) },
          { label: 'Multiple of money', cells: both.map((d) => ask(d.moic, 'x', { decimals: 2, within: { abs: 0.05 }, traps: [trap(v.sale / d.put, 'You forgot the lenders. They are paid out of the sale first.'), trap(d.back / v.price, 'You divided by the whole price. The fund only put in its check.'), trap(d.moic - 1, 'That is the gain for each dollar. The multiple counts everything that comes back.')] })) },
          { label: 'IRR', cells: both.map((d) => ask(d.irr, 'pct', { within: POINT, traps: [split(d)] })) },
        ],
        hints: ['The check is the price less the loan. What comes back is the sale price less what is still owed.', `With the small loan the fund puts in ${usd(lo.put)} and gets ${usd(lo.back)}.`],
        solution: solution(`${pct(lo.irr)} a year with the small loan and ${pct(hi.irr)} with the big one.`, [
          ...both.flatMap((d, i) => [step(`With the ${i ? 'big' : 'small'} loan, the fund pays the price less ${usd(d.loan)}.`, `${usd(v.price)} - ${usd(d.loan)} = ${usd(d.put)}`), step('From the sale, lenders take what they are still owed.', `${usd(v.sale)} - ${usd(d.owed)} = ${usd(d.back)}`), step(`That is ${mx(d.moic)} its money in five years.`, `(${usd(d.back)} / ${usd(d.put)})^(1//5) - 1 = ${pct(d.irr)}`)]),
          step(`In dollars the small loan makes more: ${usd(lo.back - lo.put)} against ${usd(hi.back - hi.put)}, because less went to interest. The big loan makes its gain on a much smaller check.`),
        ], 'More debt makes the check smaller. The fund makes fewer dollars in all and more on each dollar it put in, and a bad year hurts it more.', `The company does the same in both cases. With the big loan I put in ${usd(hi.put)} and make ${pct(hi.irr)} a year. With the small one I put in ${usd(lo.put)} and make ${pct(lo.irr)}. I make fewer dollars with more debt, because more goes to interest, but on a much smaller check. The price for that is risk: in a bad year the big loan hurts more.`),
        seconds: 200,
      };
    }
    const v = draw(rng, year, (v) => whole(v.loan / 10, interest(v), v.price * v.good, v.price * v.bad) && v.good >= v.rate + 0.02 && clean(back(v, v.good)) && (level === 1 || (clean(back(v, v.bad)) && left(v, v.bad) > -0.8 * own(v)))), made = v.price * v.good, i = interest(v), good = left(v, v.good), r = back(v, v.good);
    const wrong = (makes: number) => [trap(left(v, makes) / v.price, `You divided by the whole price. Your own money is ${usd(own(v))}.`), trap((v.price * makes) / own(v), 'You forgot the interest. The lender is paid first.'), trap(makes - v.rate, 'You took one rate off the other. They are on different amounts, so work in dollars first.'), trap(makes, 'That is what the company makes on the whole price. Take off the interest and divide by your own money.')];
    if (level === 1) return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${rng.pick([`You buy ${name} for ${usd(v.price)}, and in a year it makes ${pct(v.good)} on that.`, `${name} costs ${usd(v.price)} and makes ${pct(v.good)} on that in a year.`])} You can pay for all of it yourself, or borrow ${usd(v.loan)} at ${pct(v.rate)}. What does the loan do to your return? Leave out tax.`,
      head: ['$ in millions', 'No loan', 'With the loan'],
      rows: [
        { label: 'Your own money', cells: [v.price, own(v)] }, { label: 'The company makes', cells: [made, made] },
        { label: 'Interest', cells: [0, ask(i, 'usdm', { decimals: 0, traps: [trap(v.price * v.rate, 'You charged interest on the whole price. Only the loan costs interest.'), trap(own(v) * v.rate, 'You charged interest on your own money. The loan is the part that costs interest.')] })] },
        { label: 'Left for you', total: true, cells: [made, ask(good, 'usdm', { decimals: 0, traps: [trap(made, 'The lender is paid first. Take off the interest.'), trap(made + i, 'You added the interest. The company pays it, so it comes off.')] })] },
        { label: 'Return on your own money', cells: [{ given: v.good, unit: 'pct' }, ask(r, 'pct', { traps: wrong(v.good) })] },
      ],
      hints: ['The lender gets a fixed amount. What is left belongs to you.', `Interest is ${usd(i)}. Divide what is left by the ${usd(own(v))} you put in.`],
      solution: solution(`Your return goes from ${pct(v.good)} to ${pct(r)}.`, [step('The lender takes interest on the loan.', `${usd(v.loan)} * ${pct(v.rate)} = ${usd(i)}`), step('The rest is yours.', `${usd(made)} - ${usd(i)} = ${usd(good)}`), step('You put in less money, so divide by less.', `${usd(good)} / ${usd(own(v))} = ${pct(r)}`)], 'A loan raises your return when the company earns more than the loan costs.', `The company makes ${pct(v.good)} and the loan costs ${pct(v.rate)}. I keep the difference on the lender’s ${usd(v.loan)} as well, so ${usd(good)} falls on only ${usd(own(v))} of my own money. That is ${pct(r)}.`),
      seconds: 60,
    };
    const low = left(v, v.bad), b = back(v, v.bad), badMade = v.price * v.bad;
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `You buy ${name} for ${usd(v.price)} and borrow ${usd(v.loan)} of it at ${pct(v.rate)}. In a good year the company makes ${pct(v.good)} on its price. In a bad one ${v.bad > 0 ? `it makes only ${pct(v.bad)}` : v.bad === 0 ? 'it makes nothing' : `it loses ${pct(-v.bad)}`}. What do you make on your own money? Leave out tax.`,
      head: ['$ in millions', 'Good year', 'Bad year'],
      rows: [
        { label: 'The company makes', cells: [made, badMade] },
        { label: 'Interest', cells: [ask(i, 'usdm', { decimals: 0, traps: [trap(v.price * v.rate, 'Only the loan costs interest.')] }), ask(i, 'usdm', { decimals: 0, traps: [trap(0, 'The lender is paid in bad years too.')] })] },
        { label: 'Left for you', total: true, cells: [ask(good, 'usdm', { decimals: 0, traps: [trap(made, 'The lender is paid first. Take off the interest.')] }), ask(low, 'usdm', { decimals: 0, traps: [trap(badMade, 'The interest is due in a bad year too.'), trap(badMade + i, 'The interest comes off. In a bad year it makes things worse.'), trap(0, 'You can lose money here. The interest is due whatever the company makes.')] })] },
        { label: 'Return on your own money', cells: [ask(r, 'pct', { traps: wrong(v.good) }), ask(b, 'pct', { traps: wrong(v.bad) })] },
        { label: 'Return if you had not borrowed', cells: [{ given: v.good, unit: 'pct' }, { given: v.bad, unit: 'pct' }] },
      ],
      hints: [`The interest is the same ${usd(i)} in both years.`, `You put in ${usd(own(v))} of your own. Divide what is left by that, also when it is negative.`],
      solution: solution(`${pct(r)} in the good year and ${pct(b)} in the bad one.`, [step('Interest is fixed. It does not care what kind of year it was.', `${usd(v.loan)} * ${pct(v.rate)} = ${usd(i)}`), step('The good year.', `(${usd(made)} - ${usd(i)}) / ${usd(own(v))} = ${pct(r)}`), step('The bad year.', `(${usd(badMade)} - ${usd(i)}) / ${usd(own(v))} = ${pct(b)}`), step(`Without the loan you would make ${pct(v.good)} and ${pct(v.bad)}. The loan makes the good year better and the bad year worse.`)], `The loan costs ${pct(v.rate)}. When the company makes more than that, debt helps you. When it makes less, debt hurts you.`, `The interest is ${usd(i)} in any year. In a good year that leaves me ${usd(good)} on ${usd(own(v))}, so ${pct(r)}. In a bad year it is ${pct(b)}, against ${pct(v.bad)} with no loan. Debt helps in the good year and hurts in the bad one.`),
      seconds: 100,
    };
  }),

  drill('lbo.basics/fall', 'How far can profit fall?', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    const v = draw(rng, (r) => { const e = r.step(20, 120, 5), m = r.int(7, 12), low = r.step(0.4, 0.75, 0.05) * e; return { e, m, low, debt: Math.round(low * m), fall: r.pick(level === 3 ? [0.1, 0.2, 0.25, 0.3, 0.4] : [0.1, 0.2, 0.25, 0.3]), less: level === 3 ? r.pick([1, 2]) : 0 }; }, (v) => {
      const e1 = v.e * (1 - v.fall), value = e1 * (v.m - v.less), check = v.e * v.m - v.debt;
      return whole(v.low * v.m, v.debt / 5, value) && whole(v.low * 2) && (level === 1 || (whole(e1 * 2) && clean((v.debt / e1) * 0.1))) && (level < 3 ? value > v.debt + 5 : Math.abs(value - v.debt) >= 10) && (level === 1 || clean(Math.min(1, (v.e * v.m - value) / check) * 1));
    });
    const price = v.e * v.m, check = price - v.debt;
    if (level === 1) return {
      kind: 'number', prompt: rng.pick([`A fund paid ${mx(v.m)} EBITDA for ${name}, with a lot of debt. If buyers keep paying ${mx(v.m)}, how low can EBITDA go before the fund’s own money is gone?`, `“At what EBITDA have we lost everything?” asks a partner at the fund that owns ${name}. Buyers still pay the ${mx(v.m)} the fund paid.`]),
      show: [facts([fact('EBITDA at the deal', v.e, 'usdm', 0), fact('Price', price, 'usdm', 0), fact('Debt', v.debt, 'usdm', 0)])],
      fields: [
        blank('low', 'EBITDA at that point', v.low, 'usdm', { traps: [trap(v.e - v.low, 'That is how far it falls. The question is where it ends.'), trap(check / v.m, 'That is the fall that uses up the fund’s money. Take it off EBITDA to see where it ends.')] }),
        blank('fall', 'A fall of', 1 - v.low / v.e, 'pct', { traps: [trap(v.low / v.e, 'That is the part that is left. The fall is the rest of it.')] }),
      ],
      hints: ['The fund has nothing left when the company is worth exactly what it owes.', `What EBITDA at ${mx(v.m)} makes ${usd(v.debt)}?`],
      solution: solution(`At ${usd(v.low)} of EBITDA, a fall of ${pct(1 - v.low / v.e)}.`, [step(`The fund’s money is gone when the company is worth no more than its debt of ${usd(v.debt)}. Divide that by the multiple.`, `${usd(v.debt)} / ${v.m} = ${usd(v.low)}`), step('Compare it with where EBITDA started.', `1 - ${usd(v.low)} / ${usd(v.e)} = ${pct(1 - v.low / v.e)}`)], 'The part of the price the fund paid itself is how far EBITDA can fall, if the multiple holds.', `The fund put in ${usd(check)} of the ${usd(price)}, which is ${pct(check / price)}. So at the same multiple, a fall of ${pct(check / price)} in EBITDA takes all of it. EBITDA would then be ${usd(v.low)}.`),
      seconds: 45,
    };
    const e1 = v.e * (1 - v.fall), m1 = v.m - v.less, { exit } = buyout({ ebitda: [v.e, e1], multiple: [v.m, m1], debt: [v.debt, v.debt], years: 1 }), gone = (check - exit.equity) / check;
    const shared = [fact('EBITDA at the deal', v.e, 'usdm', 0), fact('Multiple paid', v.m, 'x'), fact('Debt', v.debt, 'usdm', 0), fact('The fund’s check', check, 'usdm', 0)];
    if (level === 2) return {
      kind: 'number', prompt: `Six months after a fund bought ${name}, EBITDA is down ${pct(v.fall)}. Nothing has been repaid, and buyers still pay ${mx(v.m)}. Where does the fund stand?`, show: [facts(shared)],
      fields: [
        blank('lev', 'Debt to EBITDA now', v.debt / e1, 'x', { traps: [trap(v.debt / v.e, 'That is where it was on the day of the deal. EBITDA has gone down since.'), trap((v.debt / v.e) * (1 - v.fall), 'You let the debt shrink with EBITDA. The debt stays, so the ratio goes up.')] }),
        blank('left', 'The fund’s part of the value', exit.equity, 'usdm', { decimals: 0, traps: [trap(exit.ev, 'That is the whole company. Lenders are owed their part first.'), trap(check * (1 - v.fall), 'You took the same percentage off the fund’s money. The debt does not shrink, so the whole loss lands on the fund.')] }),
        blank('gone', 'Part of its money that is gone', gone, 'pct', { traps: [trap(v.fall, 'EBITDA fell by that much. The debt did not shrink, so the fund lost a bigger part.'), trap(1 - gone, 'That is the part that is left.')] }),
      ],
      hints: ['Work out the new EBITDA first. Which of the other numbers does it change?', `The company is now worth ${mx(v.m)} times ${usd(e1)}, and it still owes ${usd(v.debt)}.`],
      solution: solution(`Debt is ${mx(v.debt / e1)} EBITDA, and the fund has ${usd(exit.equity)} left. ${pct(gone)} of its money is gone.`, [step('EBITDA after the fall.', `${usd(v.e)} * ${pct(1 - v.fall)} = ${usd(e1)}`), step('The debt has not changed.', `${usd(v.debt)} / ${usd(e1)} = ${mx(v.debt / e1)}`), step('The company at the same multiple.', `${v.m} * ${usd(e1)} = ${usd(exit.ev)}`), step('Lenders are owed theirs first.', `${usd(exit.ev)} - ${usd(v.debt)} = ${usd(exit.equity)}`), step(`The fund put in ${usd(check)}.`, `1 - ${usd(exit.equity)} / ${usd(check)} = ${pct(gone)}`)], 'Debt stays the same when profit falls, so the whole loss of value lands on the fund.', `EBITDA is down ${pct(v.fall)}, but the debt is still ${usd(v.debt)}. The company is worth ${usd(exit.ev)}, so our ${usd(check)} is down to ${usd(exit.equity)}. We lost ${pct(gone)} of our money. I would save cash, and talk to the lenders before they call us.`),
      seconds: 80,
    };
    return {
      kind: 'number', prompt: `A recession hits a year after a fund bought ${name}. EBITDA is down ${pct(v.fall)}, buyers pay ${v.less === 1 ? 'one turn' : 'two turns'} less than the fund did, and no debt has been repaid. If the company were sold today, who would lose what?`, show: [facts(shared)],
      fields: [
        blank('ev', 'What it sells for', exit.ev, 'usdm', { decimals: 0, traps: [trap(e1 * v.m, 'That is at the old multiple. Buyers pay less now.'), trap(v.e * m1, 'That uses the old EBITDA.')] }),
        blank('left', 'Left for the fund', exit.equity, 'usdm', { decimals: 0, traps: [trap(exit.ev - v.debt, 'It stops at zero. The fund has not promised to pay the loans, so it cannot lose more than it put in.'), trap(exit.ev, 'Lenders are paid first.')] }),
        blank('lost', 'Lost by the lenders', exit.lost, 'usdm', { decimals: 0, traps: [trap(price - exit.ev, 'That is how much value is gone. The fund’s money takes the loss first, and lenders lose only what is left over.'), exit.lost <= 0 && trap(exit.ev - v.debt, 'Lenders lose something only when the sale brings in less than they are owed.')] }),
      ],
      hints: ['Two things fell. Work out the new EBITDA and the new multiple, then multiply.', `It sells for ${usd(exit.ev)} and owes ${usd(v.debt)}. Lenders are paid first.`],
      solution: solution(exit.lost > 0 ? `It sells for ${usd(exit.ev)}. The fund gets nothing, and lenders lose ${usd(exit.lost)}.` : `It sells for ${usd(exit.ev)}. The fund keeps ${usd(exit.equity)} of its ${usd(check)}, and lenders lose nothing.`, [step('The new EBITDA.', `${usd(v.e)} * ${pct(1 - v.fall)} = ${usd(e1)}`), step(`At ${mx(m1)}.`, `${m1} * ${usd(e1)} = ${usd(exit.ev)}`), exit.lost > 0 ? step('That is less than the debt, so the lenders take all of it and are still short.', `${usd(v.debt)} - ${usd(exit.ev)} = ${usd(exit.lost)}`) : step('Lenders are paid in full, and the rest is the fund’s.', `${usd(exit.ev)} - ${usd(v.debt)} = ${usd(exit.equity)}`), ...(exit.lost > 0 ? [step(`The fund loses its ${usd(check)} and owes nothing more. The loans are in the company’s name.`)] : [])], 'The fund’s money is lost first, and it can lose no more than it put in. After that the lenders lose.', `Value went from ${usd(price)} to ${usd(exit.ev)}, because EBITDA and the multiple fell together. ${exit.lost > 0 ? `The debt is ${usd(v.debt)}, so our whole ${usd(check)} is gone and the lenders are ${usd(exit.lost)} short. Nobody can ask us for that, because the company owes the debt.` : `The debt is ${usd(v.debt)}, so we have ${usd(exit.equity)} left of ${usd(check)}. The lenders still get everything.`}`),
      seconds: 90,
    };
  }),

  drill('lbo.basics/which-one', 'Which company can carry it?', [1, 2, 3], (rng, level) => {
    if (level === 1) {
      const [A, B] = companyNames(rng, 2), v = draw(rng, (r) => { const small = r.step(40, 90, 5), big = small + r.step(5, 25, 5); return { small, big, light: r.step(2, 10, 1), heavy: r.step(20, 50, 5), interest: r.step(12, 30, 2) }; }, (v) => { const l = v.small - v.light - v.interest, h = v.big - v.heavy - v.interest; return h >= 2 && l - h >= 8 && v.heavy < v.big * 0.7; });
      const l = v.small - v.light - v.interest, h = v.big - v.heavy - v.interest, rows: [string, number, number, number][] = [[A, v.small, v.light, v.interest], [B, v.big, v.heavy, v.interest]];
      return {
        kind: 'choice', prompt: `Two companies, the same loan. Which one has more cash left to pay it down? Leave out tax.`, show: [{ type: 'table', head: ['$ in millions', 'EBITDA', 'Capital spending', 'Interest'], rows: rng.shuffle(rows), decimals: 0 }],
        options: options(A, `${usd(v.small)} less ${usd(v.light)} less ${usd(v.interest)} leaves ${usd(l)}.`, [[B, `It earns more, but ${usd(v.heavy)} goes back into equipment. That leaves ${usd(h)}.`], ['Both have the same', `The interest is the same, and the capital spending is not. ${A} has ${usd(l)} left and ${B} has ${usd(h)}.`]]),
        hints: ['Lenders are paid out of what is left after the company has bought its equipment.'],
        solution: solution(`${A}, with ${usd(l)} left.`, [step(`${A}.`, `${usd(v.small)} - ${usd(v.light)} - ${usd(v.interest)} = ${usd(l)}`), step(`${B}.`, `${usd(v.big)} - ${usd(v.heavy)} - ${usd(v.interest)} = ${usd(h)}`)], 'EBITDA is counted before capital spending. Lenders can only be paid with what is left after it.', `${B} has the higher EBITDA, but it needs ${usd(v.heavy)} of equipment every year. ${A} needs ${usd(v.light)}. After interest, ${A} has ${usd(l)} to pay down debt and ${B} has ${usd(h)}.`),
        seconds: 35,
      };
    }
    const names = companyNames(rng, 3);
    if (level === 2) {
      const v = draw(rng, (r) => { const e = r.step(50, 90, 5), interest = r.step(16, 30, 2); return { e, interest, rows: [{ bad: r.step(0.85, 0.95, 0.05) * e, cap: r.step(3, 10, 1) }, { bad: r.step(0.3, 0.5, 0.05) * e, cap: r.step(3, 10, 1) }, { bad: r.step(0.85, 0.95, 0.05) * e, cap: r.step(30, 55, 5) }] }; }, (v) => { const f = v.rows.map((x) => x.bad - x.cap - v.interest); return whole(...v.rows.map((x) => x.bad)) && f[0] >= 8 && f[1] <= -3 && f[2] <= -3 && v.rows[2].cap <= v.e * 0.75 && v.e - v.rows[2].cap - v.interest >= -8; });
      const rows = v.rows.map((x, i) => ({ ...x, name: names[i], left: x.bad - x.cap - v.interest })), [win, cyclical, heavy] = rows;
      return {
        kind: 'choice', prompt: `Three companies make the same ${usd(v.e)} of EBITDA in a normal year, and each would owe ${usd(v.interest)} of interest a year. Which one can still pay it in a bad year? Leave out tax.`,
        show: [across(rng.shuffle(rows), [['EBITDA in a normal year', () => v.e], ['EBITDA in a bad year', (x) => x.bad], ['Capital spending', (x) => x.cap]])],
        options: options(win.name, `In a bad year it has ${usd(win.bad)} less ${usd(win.cap)} of equipment. That covers the ${usd(v.interest)} with ${usd(win.left)} to spare.`, [
          [cyclical.name, `Its equipment costs little, but EBITDA drops to ${usd(cyclical.bad)}. After ${usd(cyclical.cap)} of capital spending it is ${usd(-cyclical.left)} short.`],
          [heavy.name, `Its EBITDA holds up, but ${usd(heavy.cap)} goes into equipment. That leaves it ${usd(-heavy.left)} short.`],
          ['All three, because EBITDA is the same', 'They look alike in a normal year. Lenders judge a company by its bad ones.'],
        ]),
        hints: ['Take the bad year. Capital spending comes off first, then interest.', `Each needs at least ${usd(v.interest)} left after capital spending.`],
        solution: solution(`${win.name}.`, rows.map((x) => step(`${x.name} in a bad year.`, `${usd(x.bad)} - ${usd(x.cap)} - ${usd(v.interest)} = ${usd(x.left)}`)), 'Lenders do not share in the good years, so they look at the bad ones: EBITDA, less capital spending, less interest.', `They all make ${usd(v.e)} in a normal year. In a bad one, ${cyclical.name} drops to ${usd(cyclical.bad)}, and ${heavy.name} has to spend ${usd(heavy.cap)} on equipment. Only ${win.name} still covers ${usd(v.interest)} of interest.`),
        seconds: 60,
      };
    }
    const v = draw(rng, (r) => { const row = () => ({ bad: r.step(40, 80, 2), cap: r.step(12, 48, 2), grow: 0 }), interest = r.step(18, 32, 2); return { interest, rows: [0, 1, 2].map((i) => { const x = row(); return { ...x, grow: Math.round(x.cap * (i === 0 ? r.pick([0.6, 0.7, 0.75]) : r.pick([0, 0.1, 0.2, 0.25]))) }; }) }; },
      (v) => { const f = v.rows.map((x) => x.bad - x.cap - v.interest), s = v.rows.map((x, i) => f[i] + x.grow); return s[0] >= 6 && f[0] <= -4 && s[1] <= -2 && s[2] <= -2 && Math.max(f[1], f[2]) > f[0] + 2 && v.rows.every((x) => x.cap < x.bad) && new Set(v.rows.map((x) => x.bad)).size === 3; });
    const rows = v.rows.map((x, i) => ({ ...x, name: names[i], need: x.cap - x.grow, left: x.bad - (x.cap - x.grow) - v.interest })), win = rows[0];
    return {
      kind: 'choice', prompt: `A recession is coming, and each of these companies owes ${usd(v.interest)} of interest a year. Part of their capital spending is for growth, and that part can wait. Which one can get through the year without help? Leave out tax.`,
      show: [across(rng.shuffle(rows), [['EBITDA in a bad year', (x) => x.bad], ['Capital spending', (x) => x.cap], ['Of that, for growth', (x) => x.grow]])],
      options: options(win.name, `It can put off ${usd(win.grow)} of its spending. Then ${usd(win.bad)} less ${usd(win.need)} less interest leaves ${usd(win.left)}.`, [...rows.slice(1).map((x): [string, string] => [x.name, `${x.grow ? `It can put off only ${usd(x.grow)}. It still needs ${usd(x.need)}` : `All ${usd(x.cap)} of its spending is needed to stand still`}, so after interest it is ${usd(-x.left)} short.`]), ['None of them', `At today’s spending that is true. ${win.name} can stop building for a year, though, and then it has enough.`]]),
      hints: ['Which part of the spending has to happen, and which can wait a year?', 'Take the spending for growth out first. Then EBITDA, less what is left of it, less interest.'],
      solution: solution(`${win.name}.`, rows.map((x) => step(`${x.name} without the spending for growth.`, `${usd(x.bad)} - ${usd(x.need)} - ${usd(v.interest)} = ${usd(x.left)}`)), 'Ask how much capital spending it takes to stand still. Spending on growth can stop in a bad year, and the rest cannot.', `At full spending none of them makes it. But ${usd(win.grow)} of the ${usd(win.cap)} at ${win.name} is for growth. If it stops building for a year, it has ${usd(win.left)} left after interest. The others need most of theirs just to stand still.`),
      seconds: 80,
    };
  }),

  drill('lbo.basics/say-it', 'Say why debt raises returns', [2], (rng) => {
    const name = companyName(rng), v = draw(rng, year, (v) => whole(v.loan / 10, interest(v), v.price * v.good) && v.good >= v.rate + 0.02 && clean(back(v, v.good)) && clean(interest(v) / own(v))), i = interest(v), made = v.price * v.good, r = back(v, v.good), zero = back(v, 0);
    return {
      kind: 'recall', prompt: `“Why does borrowing raise the return in a buyout?” Answer out loud, with ${name} as your example. The numbers are before tax.`,
      show: [facts([fact('Price', v.price, 'usdm', 0), fact('Loan', `${usd(v.loan)} at ${pct(v.rate)}`), fact('Your own money', own(v), 'usdm', 0), fact('It makes in a year', `${pct(v.good)}, or ${usd(made)}`)])],
      points: [
        { id: 'fixed', must: true, text: `Lenders get a fixed amount, here ${usd(i)}, and the owners keep everything above it.` },
        { id: 'smaller', must: true, text: `What is left, ${usd(made - i)}, falls on ${usd(own(v))} of your own money and not on ${usd(v.price)}. So you make ${pct(r)} and not ${pct(v.good)}.` },
        { id: 'both', must: true, text: `It works only while the company earns more than the loan costs. In a bad year it makes things worse.` },
        { id: 'tax', text: 'Interest also lowers the tax bill.' },
      ],
      talk: 35,
      hints: ['Who gets a fixed amount, and who gets the rest?', 'Work out your return with the loan and without it. Then say what happens in a bad year.'],
      follow: [
        { ask: 'And if the company makes nothing that year?', answer: `Then I still owe ${usd(i)} of interest, so I lose ${pct(-zero)} of my money. Without the loan I would have lost nothing.` },
        { ask: `Then why not borrow all ${usd(v.price)}?`, answer: 'Lenders would not do it. They want somebody else’s money to be lost first. And with that much interest, one bad year would finish the company.' },
      ],
      solution: solution(
        `Because lenders get a fixed amount and the owners keep the rest. With the loan you make ${pct(r)}, and without it ${pct(v.good)}.`,
        [step('Without a loan, all of the profit falls on the whole price.', `${usd(made)} / ${usd(v.price)} = ${pct(v.good)}`), step('With it, the lender takes a fixed amount first.', `${usd(made)} - ${usd(i)} = ${usd(made - i)}`), step('The rest falls on a smaller check.', `${usd(made - i)} / ${usd(own(v))} = ${pct(r)}`), step(`In a year when the company makes nothing, the interest is still due and you lose ${pct(-zero)}.`, `${usd(i)} / ${usd(own(v))} = ${pct(-zero)}`)],
        'Debt makes good years better and bad years worse. The company itself makes the same either way.',
        `Lenders get a fixed amount, and I keep everything above it. This company costs ${usd(v.price)} and makes ${usd(made)}, so ${pct(v.good)}. If I borrow ${usd(v.loan)} at ${pct(v.rate)}, interest takes ${usd(i)}. I keep ${usd(made - i)} on only ${usd(own(v))} of my own, and that is ${pct(r)}. It works because the company earns more than the loan costs. In a year when it makes nothing, I lose ${pct(-zero)}.`,
      ),
      seconds: 60,
    };
  }),
];
