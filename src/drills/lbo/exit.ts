/** Getting the money out: which way fits, whether to sell now or wait, and what a dividend paid with borrowed money does to the return. */
import { runLbo } from '~/finance/lbo';
import { irrFrom, returnsOf } from '~/finance/returns';
import { companyName, drill, fact, facts, many, options, pct, roundTo, solution, step, trap, type Drill } from '~/drills/kit';
import { blank, cardSteps, deal, draw, mx, POINT, POINTS, usd, whole, type Card } from './_kit';

const WANT = 0.2;
const CARDS: Card[] = [
  ['The fund gets all of its money on one day', 'sale', 'A buyer pays for the whole company at once.'],
  ['A competitor pays extra, because it can cut costs that both companies have', 'sale', 'Only a company in the same business has those costs to cut.'],
  ['Another fund buys the whole company', 'sale', 'It is a sale like any other, and very common.'],
  ['The antitrust authorities may have to approve it, because buyer and company compete', 'sale', 'That comes up when a competitor buys the company.'],
  ['The fund keeps most of its shares at first and sells them in pieces later', 'ipo', 'Selling everything at once would push the price down.'],
  ['The fund usually promises not to sell its other shares for about six months', 'ipo', 'It is called a lock-up, and it calms the new shareholders.'],
  ['From then on the company has to publish its results, and competitors can read them', 'ipo', 'Everybody who might buy a share may see how the company is doing.'],
  ['Part of the money often goes to the company and pays off debt', 'ipo', 'New shares are sold, and that money belongs to the company.'],
  ['The fund gets cash and still owns the whole company', 'recap', 'The company borrows, and pays the money out to its owner.'],
  ['Nobody buys anything. The company only owes more afterward', 'recap', 'The dividend is paid with borrowed money.'],
  ['The IRR usually goes up, and the multiple of money goes down a little', 'recap', 'Cash comes sooner, and the new loan costs interest.'],
  ['Lenders have to agree that the company can carry more debt', 'recap', 'It is their money that is paid out.'],
];

type Way = 'rival' | 'fund' | 'ipo' | 'recap';
const WAYS: Record<Way, string> = { rival: 'Sell it to the competitor', fund: 'Sell it to another fund', ipo: 'List it on the stock market', recap: 'Borrow and pay the fund a dividend' };
/** Four situations, each of which points to one way out, and what speaks against the other three there. */
const CASES: { best: Way; tell: (name: string, r: { save: number; m: number; big: number; low: number; more: number }) => string; why: Record<Way, string> }[] = [
  {
    best: 'rival', tell: (name, r) => `A competitor of ${name} would save ${usd(r.save)} a year by running both companies from one head office. The regulators have no objection. The fund wants to be out within the year.`,
    why: { rival: 'It is the only buyer that gets those savings, so it can pay the most. The fund is paid in one go.', fund: 'A fund that owns nothing in this business has no head office to share, so it cannot pay for those savings.', ipo: 'Stock market investors do not get the savings, and the fund would need years to sell its shares.', recap: 'The fund would still own the company, and it wants to be out.' },
  },
  {
    best: 'ipo', tell: (name, r) => `${name} is worth about ${usd(r.big)}. No competitor and no fund has offered that much. Similar companies trade at ${mx(r.m + 3)} EBITDA, and the fund is happy to stay in for a few more years.`,
    why: { ipo: 'Thousands of investors together can pay what no single buyer offers. It takes years to sell all of the shares, and the fund has the time.', rival: 'No competitor has offered that much.', fund: 'No other fund has offered that much. For a company of this size it needs billions of its own.', recap: 'That pays out part of the money. It does not find an owner for a company of this size.' },
  },
  {
    best: 'recap', tell: (name, r) => `${name} has done well, and debt is down to ${mx(r.low)} EBITDA. The fund expects EBITDA to grow by another ${pct(r.more)} in the next three years and wants to keep all of the company. Its own investors would like some cash this year.`,
    why: { recap: 'It is the one way to get cash and keep all of the company. There is room for more debt.', rival: 'The fund would give up the growth it expects.', fund: 'The fund would give up the growth it expects, and leave it to the next one.', ipo: 'The fund would give up part of the company, and it wants to keep all of it.' },
  },
  {
    best: 'fund', tell: (name, r) => `The fund is nine years old and has to hand its money back soon. ${name} has steady cash, and its debt is down to ${mx(r.low)} EBITDA. It is too small for the stock market, and its only competitor may not buy it for antitrust reasons.`,
    why: { fund: 'Steady cash and little debt are what a new buyout needs, and the fund is paid in full on one day.', rival: 'The regulators would stop it.', ipo: 'It is too small to list, and the fund does not have years to sell shares.', recap: 'That pays out part of the money. The fund has to hand back all of it.' },
  },
];

export const drills: Drill[] = [
  drill('lbo.exit/which-way', 'Sell, list or borrow?', [1, 2], (rng, level) => {
    if (level === 1) {
      const cards = deal(rng, CARDS, { sale: 2, ipo: 3, recap: 2 });
      return {
        kind: 'sort', prompt: `A fund wants money out of ${companyName(rng)}. It can sell the whole company, list it on the stock market, or let it borrow and pay a dividend. Which way out does each line describe?`,
        bins: [{ id: 'sale', label: 'Sale of the company' }, { id: 'ipo', label: 'IPO' }, { id: 'recap', label: 'Dividend recap' }], cards,
        hints: ['Ask who pays the fund: one buyer, many new shareholders, or a lender.', 'After a sale the fund owns nothing. After an IPO it usually still owns a part. After a dividend it owns all of it.'],
        solution: solution('One buyer, many shareholders, or a lender: that tells them apart.', cardSteps(cards), 'A sale pays in full on one day. An IPO pays in pieces over some years. A dividend recap pays out borrowed money, and the fund keeps the company.', 'Most buyouts end in a sale, to a company in the same business or to another fund, because it pays in full on one day. An IPO takes years to sell out of. A dividend recap takes out some cash and keeps the company.'),
        seconds: 55,
      };
    }
    const name = companyName(rng), c = rng.pick(CASES), r = { save: rng.step(5, 40, 5), m: rng.int(9, 13), big: rng.step(8000, 20000, 1000), low: rng.pick([1, 1.5, 2, 2.5]), more: rng.pick([0.3, 0.4, 0.5, 0.6]) }, others = (Object.keys(WAYS) as Way[]).filter((w) => w !== c.best);
    return {
      kind: 'choice', prompt: `${c.tell(name, r)} Which way out fits best?`,
      options: options(WAYS[c.best], c.why[c.best], others.map((w): [string, string] => [WAYS[w], c.why[w]])),
      hints: ['What does the fund need: all of its money now, or some of it?', 'Go through the four ways and ask what stands against each one here.'],
      solution: solution(`${WAYS[c.best]}.`, [c.best, ...others].map((w) => step(`**${WAYS[w]}.** ${c.why[w]}`)), 'Ask who can pay the most, how soon the money comes, and whether the fund still wants to own the company.', `I would ${WAYS[c.best].charAt(0).toLowerCase()}${WAYS[c.best].slice(1)}. ${c.why[c.best]}`),
      seconds: 45,
    };
  }),

  drill('lbo.exit/wait', 'Sell now or wait?', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const v = draw(rng, (r) => ({ e: r.step(40, 150, 5), up: r.step(2, 20, 1), m: r.int(7, 12), d: r.step(100, 700, 10), cut: r.step(10, 60, 5) }), (v) => { const now = v.e * v.m - v.d, then = (v.e + v.up) * v.m - v.d + v.cut, g = then / now - 1; return v.up <= 0.15 * v.e && v.cut < 0.45 * v.e && v.d / v.e > 1.5 && v.d / v.e < 5 && now > 150 && g > 0.06 && g < 0.4 && Math.abs(g - WANT) > 0.02 && v.cut < v.d; });
      const now = v.e * v.m - v.d, then = (v.e + v.up) * v.m - (v.d - v.cut), { irr } = returnsOf([-now, then]), g = irr!;
      return {
        kind: 'number', prompt: `A fund can sell ${name} today for ${mx(v.m)} EBITDA, or a year from now for the same multiple. EBITDA is ${usd(v.e)} and should be ${usd(v.e + v.up)} next year. Debt is ${usd(v.d)} and should fall to ${usd(v.d - v.cut)}. What does the fund get each time, and what does it earn by waiting?`,
        fields: [
          blank('now', 'Today', now, 'usdm', { decimals: 0, traps: [trap(v.e * v.m, 'Lenders are paid out of that first.')] }), blank('then', 'In a year', then, 'usdm', { decimals: 0, traps: [trap((v.e + v.up) * v.m, 'Lenders are paid out of that first.'), trap((v.e + v.up) * v.m - v.d, 'The debt is lower by then.')] }),
          blank('g', 'Earned by waiting', g, 'pct', { within: { abs: 0.006 }, traps: [trap(v.up / v.e, 'That is how fast EBITDA grows. The fund’s own money grows faster, because of the debt.'), trap((then - now) / then, 'You divided by what it gets in a year. Compare it with what it could have today.')] }),
        ],
        hints: ['The price less the debt, once for today and once for next year.', `Today it is ${usd(now)}. How much more is it in a year, as a part of that?`],
        solution: solution(`${usd(now)} today or ${usd(then)} in a year, which is ${pct(g)} for waiting.`, [step('Today.', `${v.m} * ${usd(v.e)} - ${usd(v.d)} = ${usd(now)}`), step('In a year.', `${v.m} * ${usd(v.e + v.up)} - ${usd(v.d - v.cut)} = ${usd(then)}`), step('What the year adds, on the money it could have today.', `(${usd(then)} - ${usd(now)}) / ${usd(now)} = ${pct(g)}`), step(g > WANT ? `A fund that wants ${pct(WANT)} a year would wait, if it believes the plan.` : `A fund that wants ${pct(WANT)} a year would sell.`)], 'To decide whether to wait, forget what you paid. Compare what you could have today with what you expect later.', `Today I get ${usd(now)}, in a year ${usd(then)}. So the money I leave in earns ${pct(g)}. ${g > WANT ? `That is more than the ${pct(WANT)} we want, so I would wait, if I trust the plan.` : `That is less than the ${pct(WANT)} we want, so I would sell.`}`),
        seconds: 75,
      };
    }
    const v = draw(rng, (r) => ({ put: r.step(100, 300, 20), at: r.pick([2, 3, 4]), n: r.pick([1, 2, 2]), now: r.step(180, 700, 10), then: r.step(220, 900, 10) }), (v) => { const g = irrFrom(v.then / v.now, v.n), a = irrFrom(v.now / v.put, v.at), b = irrFrom(v.then / v.put, v.at + v.n); return v.now / v.put > 1.5 && v.now / v.put < 2.8 && g > 0.05 && g < 0.38 && Math.abs(g - WANT) > 0.03 && a > 0.23 && a < 0.45 && Math.abs(a - b) > 0.008 && b > 0.18; });
    const g = irrFrom(v.then / v.now, v.n), a = irrFrom(v.now / v.put, v.at), b = irrFrom(v.then / v.put, v.at + v.n), sell = g < WANT, wait = many(v.n, 'year'), whole_ = `(${usd(v.then)} / ${usd(v.now)})`;
    const story = `A fund put ${usd(v.put)} into ${name}. In year ${v.at} somebody offers ${usd(v.now)} for its stake. The plan says it will be worth ${usd(v.then)} in year ${v.at + v.n}.`;
    const math = v.n === 1 ? `${usd(v.then)} / ${usd(v.now)} - 1 = ${pct(g)}` : `${whole_}^(1//${v.n}) - 1 = ${pct(g)}`;
    if (level === 1) {
      const right = sell ? `Sell. Waiting earns about ${pct(g, 0)} a year` : `Wait. That earns about ${pct(g, 0)} a year`, dollars = `Waiting does bring ${usd(v.then - v.now)} more, but over ${wait} and on ${usd(v.now)} that it could have today. That is about ${pct(g, 0)} a year.`;
      return {
        kind: 'choice', prompt: `${story} The fund wants ${pct(WANT)} a year on its money. What would you do, and why?`,
        options: options(right, `From ${usd(v.now)} to ${usd(v.then)} in ${wait} is about ${pct(g, 0)} a year, and the fund wants ${pct(WANT)}.`, sell
          ? [[`Wait. It brings ${usd(v.then - v.now)} more`, dollars], [`Wait. By then the whole deal has made ${pct(b, 0)} a year`, `That is true, but most of it has been earned already. The question is what ${v.n === 1 ? 'the next year adds' : `the next ${wait} add`}, and that is about ${pct(g, 0)} a year.`], [`Sell. ${mx(roundTo(v.now / v.put, 1))} the money is enough`, `Selling is right, but this is no reason. What is already earned does not say what comes next. Waiting earns about ${pct(g, 0)} a year, and that is too little.`]]
          : [[`Sell. The IRR so far is ${pct(a, 0)}`, `That part has been earned already. The question is what ${v.n === 1 ? 'the next year adds' : `the next ${wait} add`}, and that is about ${pct(g, 0)} a year, more than the fund wants.`], [`Sell. ${mx(roundTo(v.now / v.put, 1))} the money is enough`, `What is already earned does not say what comes next. Waiting earns about ${pct(g, 0)} a year, more than the fund wants.`], [`Wait. It brings ${usd(v.then - v.now)} more`, `Waiting is right, but more dollars alone are no reason. They have to be enough for ${wait} on ${usd(v.now)}. Here they are: about ${pct(g, 0)} a year.`]]),
        hints: ['Forget what the fund paid. It could have the money of the offer today.', `Would you put ${usd(v.now)} in today to get ${usd(v.then)} in ${wait}?`],
        solution: solution(`${right}.`, [step('What was paid no longer matters. The choice is between the offer today and the plan.', math), step(sell ? `That is less than the ${pct(WANT)} the fund wants, and it comes only if the plan works.` : `That is more than the ${pct(WANT)} the fund wants, if the plan works.`)], 'Compare what you could have today with what you expect later. What you paid at the start does not matter for this.', `If we wait, ${usd(v.now)} becomes ${usd(v.then)} in ${wait}, about ${pct(g, 0)} a year. We want ${pct(WANT)}, so I would ${sell ? 'sell, and first ask a few other buyers whether they pay more' : 'wait, as long as I believe the plan'}.`),
        seconds: 45,
      };
    }
    return {
      kind: 'number', prompt: `${story} What is the IRR if it sells now, what is it if it waits, and what does the waiting itself earn a year? ${POINTS}`,
      fields: [
        blank('a', 'IRR if it sells now', a, 'pct', { within: POINT, traps: [trap((v.now / v.put - 1) / v.at, 'You divided the gain by the years. Each year earns on top of the years before it.')] }),
        blank('b', 'IRR if it waits', b, 'pct', { within: POINT, traps: [trap(irrFrom(v.then / v.put, v.n), `Count from the first day: ${v.at + v.n} years.`), trap((v.then / v.put - 1) / (v.at + v.n), 'You divided the gain by the years. Each year earns on top of the years before it.')] }),
        blank('g', 'Earned by waiting, a year', g, 'pct', { within: POINT, traps: [trap(b, 'That is the whole deal. Here only the last part counts, from the offer to the plan.'), trap(v.then / v.now - 1, v.n > 1 ? `That is for ${wait} together.` : 'Look at the offer and the plan.'), trap(b - a, 'That is how much the IRR changes. Work out what the money in the offer turns into.')] }),
      ],
      hints: ['Three times the same sum: what comes out over what goes in, and the number of years.', `For the waiting, ${usd(v.now)} goes in and ${usd(v.then)} comes out, after ${wait}.`],
      solution: solution(`${pct(a)} now, ${pct(b)} later, and ${pct(g)} a year for the wait.`, [
        step('Selling now.', `(${usd(v.now)} / ${usd(v.put)})^(1//${v.at}) - 1 = ${pct(a)}`), step('Waiting, counted from the first day.', `(${usd(v.then)} / ${usd(v.put)})^(1//${v.at + v.n}) - 1 = ${pct(b)}`), step('Only the wait.', math),
        step(sell ? `The wait earns less than ${pct(WANT)}${b > WANT ? `, although the whole deal would still be at ${pct(b)}` : ''}. A fund that wants ${pct(WANT)} should sell.` : `The wait earns more than ${pct(WANT)}. A fund that believes the plan should wait${b < a ? `, although the IRR of the whole deal goes down` : ''}.`),
      ], 'The IRR of the whole deal mixes the past with the future. For the decision, look only at what the wait earns.', `We are at ${pct(a, 0)} a year now, and we would be at ${pct(b, 0)} if we wait. But the number I care about is the wait itself: ${usd(v.now)} to ${usd(v.then)} is about ${pct(g, 0)} a year. ${sell ? `That is below the ${pct(WANT)} we want, so I would sell.` : `That is above the ${pct(WANT)} we want, so I would hold on, if the plan is solid.`}`),
      seconds: 110,
    };
  }),

  drill('lbo.exit/recap', 'Borrow to pay a dividend', [2, 3], (rng, level) => {
    const name = companyName(rng);
    const v = draw(rng, (r) => ({ put: r.step(100, 400, 20), e: r.step(40, 150, 5), now: r.pick([2.5, 3, 3.5, 4]), up: r.pick([1, 1.5, 2, 2.5]), at: r.pick([2, 3]), fee: r.pick([0.02, 0.025]), k: r.pick([2, 2.5, 3]), rate: r.pick([0.08, 0.1, 0.12]) }), (v) => {
      const more = v.e * v.up, fee = more * v.fee, div = more - fee, cost = more * v.rate * 0.75;
      return whole(v.e * v.now, more, div * (level === 2 ? 2 : 1), cost, v.put * v.k) && v.now + v.up <= 6.5 && div / v.put > 0.3 && div / v.put < 0.95 && v.put * v.k > more + cost * (5 - v.at) + 0.4 * v.put && v.e * v.now > 0.5 * v.put;
    });
    const debt = v.e * v.now, top = v.now + v.up, x = runLbo({ revenue: v.e * 5, ebitda: v.e, price: 12, debt: [{ id: 'old', name: 'Loan', kind: 'termB', amount: debt, rate: 0 }], plan: { taxRate: 0, capex: 0.2 }, exit: { year: 2 }, recap: { year: 1, leverage: top, loan: { id: 'new', name: 'New loan', kind: 'termB', rate: v.rate, fee: v.fee } } }).years[0].recap!, share = x.dividend / v.put;
    const first = [step('What it may owe after the deal.', `${top} * ${usd(v.e)} = ${usd(top * v.e)}`), step('Less what it owes now. That is the new loan.', `${usd(top * v.e)} - ${usd(debt)} = ${usd(x.borrowed)}`), step('Lenders keep their fee, and the rest goes to the fund.', `${usd(x.borrowed)} * (1 - ${pct(v.fee)}) = ${usd(x.dividend)}`)];
    if (level === 2) return {
      kind: 'number', prompt: `A fund put ${usd(v.put)} into ${name}. In year ${v.at} the company makes ${usd(v.e)} of EBITDA and owes ${usd(debt)}. Lenders let it borrow up to ${mx(top)} EBITDA, for a fee of ${pct(v.fee)} of the new loan. The rest of that loan goes to the fund as a dividend. How large is the dividend, and what part of its money does the fund have back?`,
      fields: [
        blank('new', 'New loan', x.borrowed, 'usdm', { decimals: 0, traps: [trap(top * v.e, 'That is all of the debt afterward. Part of it is there already.')] }), blank('div', 'Dividend', x.dividend, 'usdm', { decimals: 1, within: { rel: 0.005 }, traps: [trap(x.borrowed, 'Lenders keep their fee first.'), trap(top * v.e * (1 - v.fee), 'Part of that debt is there already. Only the new loan can be paid out.'), trap(x.borrowed - top * v.e * v.fee, 'The fee is on the new loan only.')] }),
        blank('share', 'Part of its money back', share, 'pct', { within: { abs: 0.006 }, traps: [trap(x.dividend / debt, 'Compare the dividend with what the fund put in.')] }),
      ],
      hints: ['First, how much may the company owe in all?', `It may owe ${usd(top * v.e)}, and it owes ${usd(debt)} now.`],
      solution: solution(`${usd(x.dividend)}, or ${pct(share)} of what it put in.`, [...first, step('As a part of the fund’s check.', `${usd(x.dividend)} / ${usd(v.put)} = ${pct(share)}`), step(`The company is worth no more than before. It owes ${usd(x.borrowed)} more, so the fund’s stake is worth that much less.`)], 'A dividend recap moves money out early. It does not create any, and the company owes more afterward.', `It can owe ${usd(top * v.e)} and owes ${usd(debt)}, so it borrows ${usd(x.borrowed)}. After the fee I get ${usd(x.dividend)}, ${pct(share, 0)} of my check, and I still own the company. It is not a gain: the company owes ${usd(x.borrowed)} more, so my shares are worth less by that much.`),
      seconds: 75,
    };
    const years = 5 - v.at, sale = v.put * v.k, yearly = x.borrowed * v.rate * 0.75, end = sale - x.borrowed - yearly * years, flows = [-v.put, ...[1, 2, 3, 4, 5].map((y) => (y === v.at ? x.dividend : 0) + (y === 5 ? end : 0))], r = returnsOf(flows), was = irrFrom(v.k, 5);
    return {
      kind: 'number', prompt: `A fund put ${usd(v.put)} into ${name} and expects ${usd(sale)} in year five. In year ${v.at} the company borrows ${usd(x.borrowed)} more. ${usd(x.dividend)} of that goes to the fund as a dividend, and the rest is a fee. At the sale the new loan has to be repaid. Until then its interest, after tax, costs the fund another ${usd(yearly)} a year. What are the multiple of money and the IRR now? You may use a calculator or a spreadsheet. ${POINTS}`,
      show: [facts([fact('Without the dividend', `${mx(v.k)} and ${pct(was)} a year`)])],
      fields: [
        blank('end', 'From the sale', end, 'usdm', { decimals: 0, traps: [trap(sale - x.borrowed, 'The interest on the new loan comes off as well.'), trap(sale, 'The new loan is repaid out of that.'), trap(sale - x.dividend - yearly * years, 'The company has to repay the whole loan, fee included.'), trap(sale - x.borrowed - yearly, `The interest is paid for ${many(years, 'year')}.`)] }),
        blank('moic', 'Multiple of money', r.moic!, 'x', { decimals: 2, within: { abs: 0.04 }, traps: [trap(end / v.put, 'You left out the dividend. It is money back too.'), trap(v.k, 'The interest and the fee come out of the total, so it is a little lower.')] }),
        blank('irr', 'IRR', r.irr!, 'pct', { within: POINT, traps: [trap(irrFrom(r.moic!, 5), `You treated all of it as if it came in year five. The dividend came ${many(years, 'year')} sooner.`), trap(was, 'That is without the dividend.')] }),
      ],
      hints: [`From ${usd(sale)}, take off the new loan and ${many(years, 'year')} of interest.`, `The fund gets ${usd(x.dividend)} in year ${v.at} and ${usd(end)} in year five. Try a rate, discount both with it, and see if you get ${usd(v.put)}.`],
      solution: solution(`${mx(r.moic!)} and ${pct(r.irr!)} a year.`, [
        step('The sale, less the new loan and its interest.', `${usd(sale)} - ${usd(x.borrowed)} - ${years} * ${usd(yearly)} = ${usd(end)}`), step('Everything that comes back.', `(${usd(x.dividend)} + ${usd(end)}) / ${usd(v.put)} = ${mx(r.moic!)}`),
        step('The IRR is the rate at which both payments together are worth what went in. A spreadsheet finds it with =IRR().', `${usd(x.dividend)} / (1 + ${pct(r.irr!, 2)})^${v.at} + ${usd(end)} / (1 + ${pct(r.irr!, 2)})^5 = ${usd(v.put)}`), step(`The multiple goes from ${mx(v.k)} to ${mx(r.moic!)}, and the IRR from ${pct(was)} to ${pct(r.irr!)}.`),
      ], 'A dividend recap usually lifts the IRR, because money comes early. It lowers the multiple, because the loan costs money.', `I get ${usd(x.dividend)} in year ${v.at} and ${usd(end)} at the sale. The multiple drops from ${mx(v.k)} to ${mx(r.moic!)}, because the new loan costs interest and a fee. The IRR rises from ${pct(was, 0)} to ${pct(r.irr!, 1)}, because part of the money comes early. The price is a company with more debt.`),
      seconds: 150,
    };
  }, ['lbo.returns']),
];
