/** Cost of equity and beta: CAPM, taking debt out of a beta and putting it back, betas from similar companies, and what borrowing does to all of it. */
import { roundTo } from '~/core/num';
import { afterTax, capm, costOfEquity, peerBeta, relever, unlever, wacc } from '~/finance/wacc';
import { companyName, companyNames, drill, fact, facts, solution, step, trap, type Drill, type Step, type Trap } from '~/drills/kit';
import { $, alike, ask, blank, cardSteps, deal, draw, even, num, pct, whole, type Card } from './_kit';

const TAX = 0.25;
/** A rate, asked for with as many decimals as it has. */
const rate = (id: string, label: string, x: number, traps: (Trap | false)[]) => blank(id, label, x, 'pct', { decimals: even(3, x) ? 1 : 2, traps });
const plain = (id: string, label: string, x: number, traps: (Trap | false)[]) => blank(id, label, x, 'num', { decimals: 2, traps });
/** Debt as a part of equity, for a company with so little equity. */
const lent = (de: number) => ({ debt: de, equity: 1, tax: TAX });
const bracket = (de: number): string => `(1 + (1 - ${pct(TAX)}) * ${pct(de)})`;
const two = (x: number): string => num(roundTo(x, 2));
const out = (beta: number, de: number, say = 'Take the debt out. That leaves the risk of the business.'): Step => step(say, `${num(beta)} / ${bracket(de)} = ${two(unlever(beta, lent(de)))}`);
const back = (beta: number, de: number, say: string): Step => step(say, `${two(beta)} * ${bracket(de)} = ${two(relever(beta, lent(de)))}`);
const equityCost = (rf: number, beta: number, premium: number, say = 'Then CAPM: the risk-free rate, plus beta times the premium.'): Step => step(say, `${pct(rf)} + ${two(beta)} * ${pct(premium)} = ${pct(roundTo(rf + beta * premium, 4))}`);
const unleverTraps = (beta: number, de: number): (Trap | false)[] => [
  trap(beta / (1 + de), 'You left out tax. Interest lowers the tax bill, so debt adds a little less risk than its size.'), trap(beta * (1 + (1 - TAX) * de), 'You multiplied. Taking debt out makes beta smaller, so divide.'),
  trap(beta / (1 + TAX * de), 'You multiplied the debt by the tax rate. It should be by one less the tax rate.'), trap(beta, 'That still has the debt in it.'),
];

const SHARES: Card[] = [
  ['An airline', 'high', 'People fly less in a bad year, and the planes cost the same either way.'], ['A home builder', 'high', 'House sales fall hard when money is tight.'], ['A steel maker', 'high', 'Its orders come from builders and car makers, who stop buying in a recession.'],
  ['A maker of luxury watches', 'high', 'Nobody has to buy one this year.'], ['A chip maker', 'high', 'Orders for chips rise and fall with the economy.'], ['A car maker', 'high', 'In a bad year people keep the old car a little longer.'], ['A chain of luxury hotels', 'high', 'Trips are among the first things people cancel.'], ['A staffing agency', 'high', 'Companies let temporary workers go first.'],
  ['A water utility', 'low', 'People use water in every kind of year, and a regulator sets the price.'], ['An electric utility', 'low', 'People pay their electric bill in a recession, and a regulator sets what it earns.'], ['A supermarket chain', 'low', 'People still have to eat.'], ['A toothpaste maker', 'low', 'Nobody stops brushing their teeth in a recession.'],
  ['A trash collector', 'low', 'The bins fill up in good years and bad ones.'], ['A maker of insulin', 'low', 'Patients need it in every kind of year.'], ['A maker of baby food', 'low', 'Babies eat in every kind of year.'],
];
const NEWS: Card[] = [
  ['It borrows to buy back its own shares', 'up', 'The same swings in profit now fall on less equity.'], ['It buys robots on credit and lets hourly workers go', 'up', 'More of its costs stay when sales fall, so profit swings more.'], ['It sells its water business and pays the money out to shareholders', 'up', 'The steady part is gone. What is left moves more with the economy.'], ['Customers drop their yearly contracts and order when they like', 'up', 'Its sales now follow the economy more closely.'],
  ['It sells new shares and pays off its loans', 'down', 'With less debt, a swing in profit is spread over more equity.'], ['It buys a water utility and pays with new shares', 'down', 'A steady business now makes up part of the total.'], ['Customers sign ten-year contracts at fixed prices', 'down', 'Its sales now move less with the economy.'], ['It stops owning trucks and pays for deliveries one by one', 'down', 'That cost now falls when sales do, so profit swings less.'],
  ['A fire destroys one of its factories', 'same', 'This is bad news for one company. It says nothing about how the share moves with the market.'], ['It loses a lawsuit over a patent', 'same', 'Only this company is hit. Somebody who owns a hundred shares hardly notices.'], ['Its chief executive quits', 'same', 'The share may jump or drop that day, but for a reason of its own.'], ['It wins a large order that a rival expected to get', 'same', 'Good for this company and bad for the rival. The market as a whole does not care.'], ['Its auditor finds a mistake in last year’s accounts', 'same', 'That is about one company. The market has nothing to do with it.'],
];

export const drills: Drill[] = [
  drill('dcf.capm/cost', 'Cost of equity with CAPM', [1, 2, 3], (rng, level) => {
    if (level === 3) {
      const [a, b, name] = companyNames(rng, 3), c = draw(rng, (r) => ({ riskFree: r.pick([0.035, 0.04, 0.045]), premium: r.pick([0.045, 0.05, 0.055, 0.06]), low: r.step(0.6, 1, 0.1), high: r.step(1.2, 1.8, 0.1), beta: r.step(0.7, 1.7, 0.1) }), (c) => Math.abs(c.high - c.low - 1) > 0.01 && Math.min(...[c.low, c.high, 1].map((x) => Math.abs(c.beta - x))) > 0.01 && Math.abs(c.beta - (c.low + c.high) / 2) > 0.01 && [c.low, c.high, c.beta].every((x) => even(3, c.riskFree + x * c.premium))), at = (beta: number) => costOfEquity({ ...c, beta }), gap = roundTo((at(c.high) - at(c.low)) * 100, 2), apart = gap === 1 ? '1 point' : `${num(gap)} points`;
      return {
        kind: 'number', prompt: `An old model has the cost of equity of two companies, but the inputs are gone. You need them for ${name}, which has a beta of ${num(c.beta)}. Work back to the premium and the risk-free rate, and then get its cost of equity.`,
        show: [{ type: 'table', head: ['In the old model', 'Beta', 'Cost of equity'], rows: [[a, num(c.low), pct(at(c.low))], [b, num(c.high), pct(at(c.high))]] }],
        fields: [
          rate('premium', 'Equity risk premium', c.premium, [trap(at(c.high) - at(c.low), `That is what ${num(roundTo(c.high - c.low, 2))} of beta adds. The premium is what a whole 1 adds.`), trap(at(c.high) / c.high, 'You divided the whole cost of equity by beta. The risk-free rate is in there too, and beta has no part in it.'), trap(at(c.low) / c.low, 'You divided the whole cost of equity by beta. The risk-free rate is in there too, and beta has no part in it.')]),
          rate('rf', 'Risk-free rate', c.riskFree, [trap(at(c.low) - c.premium, 'You took off one whole premium. Take off beta times the premium.'), trap(at(c.high) - c.premium, 'You took off one whole premium. Take off beta times the premium.')]),
          rate('ke', `Cost of equity of ${name}`, at(c.beta), [trap((at(c.low) + at(c.high)) / 2, 'That is halfway between the two. Its beta is not halfway.'), trap(c.riskFree + c.premium, 'You left out beta.')]),
        ],
        hints: ['The risk-free rate is the same for both. So the whole gap between them comes from beta.', `${num(roundTo(c.high - c.low, 2))} of beta adds ${apart}. How much does a whole 1 add?`],
        solution: solution(`A premium of ${pct(c.premium)}, a risk-free rate of ${pct(c.riskFree)}, and a cost of equity of ${pct(at(c.beta))}.`, [
          step('Both have the same risk-free rate, so the gap between them is beta’s work.', `(${pct(at(c.high))} - ${pct(at(c.low))}) / (${num(c.high)} - ${num(c.low)}) = ${pct(c.premium)}`), step(`Take beta’s part off ${a}. What is left is the risk-free rate.`, `${pct(at(c.low))} - ${num(c.low)} * ${pct(c.premium)} = ${pct(c.riskFree)}`), equityCost(c.riskFree, c.beta, c.premium, `Now put in the beta of ${name}.`),
        ], 'Two points on the CAPM line give you the whole line.', `The two companies are ${num(roundTo(c.high - c.low, 2))} apart in beta and ${apart} apart in cost, so the premium is ${pct(c.premium)}. Going back from there, the risk-free rate is ${pct(c.riskFree)}. For a beta of ${num(c.beta)} that makes ${pct(at(c.beta))}.`),
        seconds: 110,
      };
    }
    const name = companyName(rng), c = draw(rng, (r) => ({ riskFree: r.pick([0.035, 0.04, 0.045, 0.05]), beta: r.step(0.6, 1.8, 0.1), premium: r.pick([0.045, 0.05, 0.055, 0.06]) }), (c) => even(3, costOfEquity(c)) && Math.abs(c.beta - 1) > 0.01), ke = capm(c), market = c.riskFree + c.premium;
    if (level === 1) return {
      kind: 'number', prompt: rng.pick([
        `A long government bond pays ${pct(c.riskFree)}. For owning shares, people want ${pct(c.premium)} a year more than that. ${name} has a beta of ${num(c.beta)}. What is its cost of equity?`,
        `“Risk-free is ${pct(c.riskFree)}, the premium is ${pct(c.premium)}, and ${name} has a beta of ${num(c.beta)}. What’s the cost of equity?”`,
        `The beta of ${name} is ${num(c.beta)}. Use an equity risk premium of ${pct(c.premium)} and a risk-free rate of ${pct(c.riskFree)}, and work out what its shareholders expect.`,
      ]),
      fields: [rate('ke', 'Cost of equity', ke.value, [
        trap(market * c.beta, 'You put beta on the risk-free rate as well. It only goes on the premium.'), trap(market, 'You left out beta. That is what shareholders of an average company expect.'), trap(c.riskFree + c.beta * (c.premium - c.riskFree), 'You took the risk-free rate off the premium. The premium is already the extra on top of it.'),
        trap(c.beta * c.premium, 'That is only what beta adds. Put it on top of the risk-free rate.'), trap(c.riskFree * c.beta + c.premium, 'You put beta on the risk-free rate. It goes on the premium.'),
      ])],
      hints: ['Start with what they could get without any risk. Then add pay for the risk.', `Beta times the premium is ${pct(c.beta * c.premium)}.`],
      solution: solution(`${pct(ke.value)} a year.`, ke.steps.map((s) => step(s.say, s.math)), 'Cost of equity is the risk-free rate plus beta times the equity risk premium.', `I start with the ${pct(c.riskFree)} risk-free rate. A beta of ${num(c.beta)} times a ${pct(c.premium)} premium adds ${pct(c.beta * c.premium)}. So shareholders expect ${pct(ke.value)} a year.`),
      seconds: 25,
    };
    return {
      kind: 'number', prompt: rng.pick([
        `People expect the stock market as a whole to return ${pct(market)} a year. A long government bond pays ${pct(c.riskFree)}, and ${name} has a beta of ${num(c.beta)}. What is its cost of equity?`,
        `“I think the market returns ${pct(market)}. Say ten-year Treasuries are at ${pct(c.riskFree)}. ${name} has a beta of ${num(c.beta)}. What do its shareholders want?”`,
        `Your research team expects ${pct(market)} a year from the whole market. The risk-free rate is ${pct(c.riskFree)}. Work out the cost of equity of ${name}, which has a beta of ${num(c.beta)}.`,
      ]),
      fields: [
        rate('premium', 'Equity risk premium', c.premium, [trap(market, 'That is the whole return on the market. The premium is only the part above the risk-free rate.')]),
        rate('ke', 'Cost of equity', ke.value, [trap(c.riskFree + c.beta * market, 'You put beta on the whole market return, so the risk-free rate is counted twice.'), trap(c.beta * market, 'You multiplied the whole market return by beta. Beta only goes on the part above the risk-free rate.'), trap(market, 'That is the return on the market. Beta has to come in.'), trap(c.beta * c.premium, 'That is only what beta adds. Put it on top of the risk-free rate.')]),
      ],
      hints: ['How much of the market’s return do people get for taking the risk?', `The premium is ${pct(market)} less ${pct(c.riskFree)}. Beta goes on that.`],
      solution: solution(`${pct(ke.value)} a year.`, [step('The market’s return has the risk-free rate in it. Take it off to get the premium.', `${pct(market)} - ${pct(c.riskFree)} = ${pct(c.premium)}`), equityCost(c.riskFree, c.beta, c.premium)], 'Beta goes on the premium, which is the market’s return less the risk-free rate.', `The premium is ${pct(market)} less ${pct(c.riskFree)}, so ${pct(c.premium)}. Beta of ${num(c.beta)} makes that ${pct(c.beta * c.premium)}, and with the risk-free rate the cost of equity is ${pct(ke.value)}.`),
      seconds: 40,
    };
  }),

  drill('dcf.capm/relever', 'Take the debt out, put yours in', [1, 2, 3], (rng, level) => {
    const [peer, name] = alike(rng, 2);
    if (level < 3) {
      const c = draw(rng, (r) => ({ business: r.step(0.6, 1.5, 0.05), theirs: r.step(0.2, 1, 0.1), ours: r.step(0, 0.8, 0.1) }), (c) => even(2, c.business * (1 + 0.75 * c.theirs), c.business * (1 + 0.75 * c.ours)) && Math.abs(c.theirs - c.ours) > 0.15), seen = relever(c.business, lent(c.theirs)), own = relever(c.business, lent(c.ours));
      if (level === 1) return {
        kind: 'number', prompt: rng.pick([`${peer} has a beta of ${num(seen)}, and its debt is worth ${pct(c.theirs)} of its equity. The tax rate is ${pct(TAX)}. What would its beta be with no debt?`, `“${peer} has a beta of ${num(seen)} and a debt-to-equity ratio of ${pct(c.theirs)}. Tax is ${pct(TAX)}. Unlever it for me.”`, `You want to know how risky the business of ${peer} is, without its loans. Its beta is ${num(seen)}, its debt is ${pct(c.theirs)} of its equity, and the tax rate is ${pct(TAX)}.`]),
        fields: [plain('beta', 'Beta without debt', unlever(seen, lent(c.theirs)), unleverTraps(seen, c.theirs))],
        hints: ['Debt makes shares swing more. So without it, beta is lower.', `Divide by 1 plus ${num(1 - TAX)} times ${pct(c.theirs)}, which is ${num(roundTo(1 + 0.75 * c.theirs, 4), 4)}.`],
        solution: solution(`${num(c.business)}.`, [step('First, how much the debt blows beta up. Tax pays for part of it.', `1 + (1 - ${pct(TAX)}) * ${pct(c.theirs)} = ${num(roundTo(1 + 0.75 * c.theirs, 4), 4)}`), step('Divide by that.', `${num(seen)} / ${num(roundTo(1 + 0.75 * c.theirs, 4), 4)} = ${num(c.business)}`)], 'Divide by one plus debt over equity, after tax, to take the debt out of a beta.', `Debt makes the shares swing more, so I divide it out. One plus ${pct(1 - TAX)} of ${pct(c.theirs)} is ${num(roundTo(1 + 0.75 * c.theirs, 4), 4)}, and ${num(seen)} over that is ${num(c.business)}. That is the risk of the business by itself.`),
        seconds: 40,
      };
      return {
        kind: 'number', prompt: rng.pick([`${name} is private, so it has no beta. ${peer} is in the same business and has a beta of ${num(seen)}, with debt worth ${pct(c.theirs)} of its equity. ${name} has ${c.ours ? `debt worth ${pct(c.ours)} of its equity` : 'no debt'}. The tax rate is ${pct(TAX)}. What beta fits ${name}?`, `You borrow the beta of ${peer} for ${name}, because they do the same thing. It is ${num(seen)}. ${peer} has debt worth ${pct(c.theirs)} of its equity, and ${name} has ${c.ours ? `${pct(c.ours)}` : 'none'}. The tax rate is ${pct(TAX)}.`]),
        fields: [
          plain('business', 'Beta without debt', c.business, unleverTraps(seen, c.theirs)),
          plain('own', `Beta for ${name}`, own, [trap(seen, `That is the beta of ${peer}, with its own loans in it.`), c.ours > 0 && trap(c.business, 'That has no debt in it. Put your company’s debt back in.'), trap(c.business * (1 + c.ours), 'You left out tax on the way back up.'), trap(seen * (1 + 0.75 * c.ours), 'You put your debt on top of theirs. Take theirs out first.')]),
        ],
        hints: ['A share’s beta has two things in it: the business and the loans. You want their business and your loans.', `Without its debt, ${peer} has a beta of ${num(c.business)}.`],
        solution: solution(`${num(own)}.`, [out(seen, c.theirs, `Take the debt of ${peer} out. That leaves the risk of the business.`), c.ours ? back(c.business, c.ours, `Put the debt of ${name} in.`) : step(`${name} has no debt, so there is nothing to put back in.`)], 'Take their debt out and put yours in.', `The ${num(seen)} has the loans of ${peer} in it. Without them the business is at ${num(c.business)}. ${c.ours ? `${name} has debt worth ${pct(c.ours)} of its equity, and with that the beta is ${num(own)}.` : `${name} has no debt, so that is its beta.`}`),
        seconds: 70,
      };
    }
    const c = draw(rng, (r) => ({ business: r.step(0.6, 1.4, 0.05), theirs: r.step(0.2, 1, 0.1), share: r.pick([0.2, 0.25, 0.4, 0.5]), equity: r.step(400, 3000, 100), riskFree: r.pick([0.04, 0.045]), premium: r.pick([0.05, 0.06]) }), (c) => { const de = c.share / (1 - c.share); return whole(c.equity * c.theirs) && even(2, c.business * (1 + 0.75 * c.theirs), c.business * (1 + 0.75 * de)) && even(4, c.business * (1 + 0.75 * de) * c.premium) && Math.abs(de - c.theirs) > 0.1 && c.business * (1 + 0.75 * Math.max(de, c.theirs)) <= 1.9; });
    const de = c.share / (1 - c.share), seen = relever(c.business, lent(c.theirs)), own = relever(c.business, lent(de)), ke = costOfEquity({ ...c, beta: own });
    return {
      kind: 'number', prompt: `${name} plans to run with debt at ${pct(c.share)} of its total value. Get its cost of equity from ${peer}, which is in the same business.`,
      show: [facts([fact(`Beta of ${peer}`, num(seen)), fact('Its debt', c.equity * c.theirs, 'usdm', 0), fact('Its equity value', c.equity, 'usdm', 0), fact('Risk-free rate', pct(c.riskFree)), fact('Equity risk premium', pct(c.premium)), fact('Tax rate', pct(TAX))])],
      fields: [
        plain('business', 'Beta without debt', c.business, [...unleverTraps(seen, c.theirs), trap(seen / (1 + (0.75 * c.theirs) / (1 + c.theirs)), 'You used debt over debt and equity together. This formula wants debt over equity.')]),
        blank('de', `Debt over equity, ${name}`, de, 'pct', { decimals: 1, traps: [trap(c.share, 'That is debt’s share of the total. Divide it by equity’s share.')] }),
        plain('own', `Beta for ${name}`, own, [trap(c.business * (1 + 0.75 * c.share), `You put in ${pct(c.share)}, which is debt’s share of the total. The formula wants debt over equity.`), trap(c.business * (1 + de), 'You left out tax on the way back up.'), trap(seen, `That is the beta of ${peer}, with its own loans in it.`)]),
        rate('ke', 'Cost of equity', ke, [trap(c.riskFree + seen * c.premium, `You used the beta of ${peer}. It has its own loans in it.`), trap(c.riskFree + c.business * c.premium, 'You used the beta without debt. Shareholders carry the risk of the loans too.'), trap((c.riskFree + c.premium) * own, 'You put beta on the risk-free rate as well.')]),
      ],
      hints: ['The beta formula wants debt over equity. You have debt over the total.', `${pct(c.share)} debt and ${pct(1 - c.share)} equity makes debt over equity ${pct(roundTo(de, 4))}.`],
      solution: solution(`A beta of ${num(own)} and a cost of equity of ${pct(ke)}.`, [step(`First what ${peer} owes, over its equity.`, `${$(c.equity * c.theirs)} / ${$(c.equity)} = ${pct(c.theirs)}`), out(seen, c.theirs), step(`Turn the plan of ${name} into debt over equity.`, `${pct(c.share)} / ${pct(1 - c.share)} = ${pct(roundTo(de, 4))}`), back(c.business, de, 'Put that debt in.'), equityCost(c.riskFree, own, c.premium)], 'Weights in WACC are shares of the total. The beta formula wants debt over equity.', `Without debt, the business has a beta of ${num(c.business)}. ${name} wants ${pct(c.share)} debt, which is ${pct(roundTo(de, 4))} of its equity, so its beta is ${num(own)}. With CAPM that gives ${pct(ke)}.`),
      seconds: 130,
    };
  }),

  drill('dcf.capm/peers', 'A beta from similar companies', [2, 3], (rng, level) => {
    const count = level === 2 ? 3 : 5, [name, ...names] = alike(rng, count + 1, rng.pick(['industrial', 'consumer', 'health', 'services'] as const));
    const c = draw(rng, (r) => { const base = r.step(0.8, 1.2, 0.05), business = Array.from({ length: count }, (_, k) => (level === 3 && k === 0 ? r.step(1.7, 2.2, 0.1) : roundTo(base + r.step(-0.15, 0.15, 0.05), 2))); return { business, de: business.map((b) => r.pick([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8].filter((x) => even(2, b * (1 + 0.75 * x))))), equity: Array.from({ length: count }, () => r.step(400, 4000, 100)), own: r.pick([0.2, 0.4, 0.6]), order: r.shuffle(Array.from({ length: count }, (_, k) => k)) }; }, (c) => even(2, ...c.business.map((b, k) => b * (1 + 0.75 * c.de[k]))) && new Set(c.business).size === count && new Set(c.de).size >= count - 1 && whole(...c.equity.map((e, k) => e * c.de[k])) && even(3, [...c.business].sort((a, b) => a - b)[(count - 1) / 2] * (1 + 0.75 * c.own)));
    const peers = c.order.map((k, i) => ({ name: names[i], beta: roundTo(relever(c.business[k], lent(c.de[k])), 6), debt: roundTo(c.equity[k] * c.de[k], 6), equity: c.equity[k], tax: TAX })), p = peerBeta(peers, lent(c.own)), odd = p.peers.reduce((a, b) => (b.unlevered > a.unlevered ? b : a)), middle = roundTo(p.median, 9), seen = [...peers].sort((a, b) => a.beta - b.beta)[(count - 1) / 2].beta;
    return {
      kind: 'grid', prompt: `${name} has no beta of its own, because its shares do not trade. ${level === 2 ? 'Three' : 'Five'} listed companies do the same kind of work. Take the debt out of each beta, take the median, and put in the debt of ${name}, which is ${pct(c.own)} of its equity. The tax rate is ${pct(TAX)}.`,
      show: [{ type: 'table', head: ['', 'Beta', ...(level === 3 ? ['Debt', 'Equity value'] : ['Debt over equity'])], rows: p.peers.map((x) => [x.name, num(x.beta, 2), ...(level === 3 ? [$(x.debt), $(x.equity)] : [pct(x.leverage)])]) }],
      head: ['', 'Beta'],
      rows: [
        ...p.peers.map((x) => ({ label: `${x.name}, without debt`, cells: [ask(roundTo(x.unlevered, 9), 'num', { decimals: 2, traps: [...(x.debt ? unleverTraps(x.beta, x.leverage) : []), level === 3 && x.debt > 0 && trap(x.beta / (1 + (0.75 * x.debt) / (x.debt + x.equity)), 'You divided the debt by debt and equity together. This formula wants debt over equity.')] })] })),
        { label: 'Median, without debt', cells: [ask(middle, 'num', { decimals: 2, traps: [trap(p.mean, level === 3 ? `That is the average, and ${odd.name} pulls it up.` : 'That is the average. The median is the middle one.'), trap(seen, 'That is the median of the betas with debt in them.')] })], total: true },
        { label: `${name}, with its debt`, cells: [ask(roundTo(p.beta, 9), 'num', { decimals: 2, traps: [trap(middle, 'That has no debt in it yet.'), trap(middle * (1 + c.own), 'You left out tax on the way back up.'), trap(seen * (1 + 0.75 * c.own), 'You started from betas that still have debt in them.'), trap(seen, 'That is the median beta of the others, with their loans in it.')] })], total: true },
      ],
      hints: ['Divide each beta by 1 plus three quarters of its debt over equity.', `The middle one of the betas without debt is ${num(middle)}.`],
      solution: solution(`${num(roundTo(p.beta, 2))}.`, [
        ...p.peers.map((x) => (x.debt ? out(x.beta, x.leverage, `**${x.name}.**${level === 3 ? ` ${$(x.debt)} over ${$(x.equity)} is ${pct(roundTo(x.leverage, 4))}.` : ''}`) : step(`**${x.name}.** It has no debt, so its beta of ${num(x.beta)} is the business already.`))),
        step(`In order they are ${p.peers.map((x) => x.unlevered).sort((a, b) => a - b).map(two).join(', ')}. The middle one is ${num(middle)}.${level === 3 ? ` The average would be ${two(p.mean)}, because ${odd.name} is far from the rest.` : ''}`), back(middle, c.own, `Put in the debt of ${name}.`),
      ], 'Unlever each one, take the median, and relever at your own company’s debt.', `I take the debt out of each beta first, so that I compare businesses and leave their loans aside. The median is ${num(middle)}. ${level === 3 ? `${odd.name} is far above the others, and the median ignores that. ` : ''}Then I put in debt of ${pct(c.own)} of equity, which gives ${num(roundTo(p.beta, 2))}.`),
      seconds: level === 2 ? 130 : 200,
    };
  }),

  drill('dcf.capm/borrow', 'What borrowing does to the cost of equity', [2, 3], (rng, level) => {
    const name = companyName(rng), gives = (x: number, unit: 'pct' | 'num', decimals: number) => ({ given: x, unit, decimals });
    if (level === 2) {
      const c = draw(rng, (r) => ({ business: r.step(0.7, 1.5, 0.05), de: r.pick([0.2, 0.4, 0.5, 0.6, 0.8, 1]), riskFree: r.pick([0.04, 0.045]), premium: r.pick([0.05, 0.06]) }), (c) => even(2, c.business * (1 + 0.75 * c.de)) && even(4, c.business * (1 + 0.75 * c.de) * c.premium, c.business * c.premium)), after = relever(c.business, lent(c.de)), k = (beta: number) => costOfEquity({ ...c, beta });
      return {
        kind: 'grid', prompt: `${name} has no debt. It decides to borrow and buy back shares with the money, until its debt is worth ${pct(c.de)} of its equity. The business stays the same. The risk-free rate is ${pct(c.riskFree)}, the premium ${pct(c.premium)} and the tax rate ${pct(TAX)}. What happens to its beta and its cost of equity?`,
        head: ['', 'Today', 'After'],
        rows: [
          { label: 'Debt over equity', cells: [gives(0, 'pct', 0), gives(c.de, 'pct', 0)] },
          { label: 'Beta', cells: [gives(c.business, 'num', 2), ask(after, 'num', { decimals: 2, traps: [trap(c.business, 'The business is the same, but its shares now carry the risk of the loan too.'), trap(c.business * (1 + c.de), 'You left out tax.'), trap(c.business / (1 + 0.75 * c.de), 'You divided. Adding debt makes beta larger.')] })] },
          { label: 'Cost of equity', cells: [ask(k(c.business), 'pct', { decimals: 2, traps: [trap(c.business * (c.riskFree + c.premium), 'You put beta on the risk-free rate as well.')] }), ask(k(after), 'pct', { decimals: 2, traps: [trap(k(c.business), 'That is without the debt. Use the new beta.'), trap(after * (c.riskFree + c.premium), 'You put beta on the risk-free rate as well.'), trap(k(c.business) * (1 + 0.75 * c.de), 'You put the debt on the whole cost of equity. It goes on beta, and beta only goes on the premium.')] })], total: true },
        ],
        hints: ['Lenders are paid first, whatever kind of year it is. So who takes the swings?', `Multiply beta by 1 plus three quarters of ${pct(c.de)}.`],
        solution: solution(`Beta goes from ${num(c.business)} to ${num(after)}, and the cost of equity from ${pct(k(c.business))} to ${pct(k(after))}.`, [equityCost(c.riskFree, c.business, c.premium, 'Today.'), back(c.business, c.de, 'Interest has to be paid in good years and bad ones, so profit after interest swings more. Beta goes up.'), equityCost(c.riskFree, after, c.premium, 'After.'), step('The business did not change. The same risk now falls on less equity, so each dollar of it wants more.')], 'More debt makes the equity riskier, so shareholders want more.', `Interest comes first, so the swings of the business fall on less equity. Beta goes from ${num(c.business)} to ${num(after)}, and the cost of equity from ${pct(k(c.business))} to ${pct(k(after))}. Debt looks cheap, but it makes the equity more expensive.`),
        seconds: 70,
      };
    }
    const c = draw(rng, (r) => ({ business: r.step(0.8, 1.4, 0.05), from: r.pick([0, 0.2]), to: r.pick([0.4, 0.5]), riskFree: r.pick([0.04, 0.045]), premium: r.pick([0.05, 0.06]), before: r.pick([0.05, 0.055, 0.06]), more: r.pick([0.005, 0.01, 0.015, 0.02]) }), (c) => even(2, c.business * (1 + (0.75 * c.from) / (1 - c.from)), c.business * (1 + (0.75 * c.to) / (1 - c.to))) && c.before >= c.riskFree + 0.01);
    const col = (d: number, kd: number) => { const de = d / (1 - d), beta = relever(c.business, lent(de)), ke = costOfEquity({ ...c, beta }); return { d, de, kd, beta, ke, after: afterTax(kd, TAX), wacc: wacc({ equity: 1 - d, debt: d, costOfEquity: ke, costOfDebt: kd, tax: TAX }).value }; }, A = col(c.from, c.before), B = col(c.to, c.before + c.more), lazy = wacc({ equity: 1 - B.d, debt: B.d, costOfEquity: A.ke, costOfDebt: B.kd, tax: TAX }).value, down = B.wacc < A.wacc - 5e-5, flat = Math.abs(B.wacc - A.wacc) <= 5e-5;
    const weigh = (x: typeof A) => `${pct(1 - x.d)} * ${pct(roundTo(x.ke, 4))} + ${pct(x.d)} * ${pct(roundTo(x.after, 5))} = ${pct(roundTo(x.wacc, 4))}`;
    return {
      kind: 'grid', prompt: `“Debt is cheap, so let’s have more of it.” ${name} would go from ${c.from ? `${pct(c.from)} debt` : 'no debt'} to ${pct(c.to)} debt, by value, and use the money to buy back shares. Lenders ${c.from ? `charge ${pct(c.before)} now and` : `would charge ${pct(c.before)} for a small loan, but`} would want ${pct(B.kd)} then. Its beta is ${num(A.beta)} today. The risk-free rate is ${pct(c.riskFree)}, the premium ${pct(c.premium)} and the tax rate ${pct(TAX)}. What happens to WACC?`,
      head: ['', 'Today', 'After'],
      rows: [
        { label: 'Debt over equity', cells: [gives(A.de, 'pct', 0), ask(B.de, 'pct', { decimals: 1, traps: [trap(B.d, 'That is debt’s share of the total. Divide it by equity’s share.')] })] },
        { label: 'Beta', cells: [gives(A.beta, 'num', 2), ask(B.beta, 'num', { decimals: 2, traps: [c.from > 0 && trap(A.beta * (1 + 0.75 * B.de), 'You put the new debt on top of the old. Take the old out first.'), trap(c.business * (1 + 0.75 * B.d), 'You put in debt’s share of the total. The formula wants debt over equity.'), trap(c.business * (1 + B.de), 'You left out tax.'), trap(A.beta, 'More debt makes the shares riskier, so beta goes up.')] })] },
        { label: 'Cost of equity', cells: [ask(A.ke, 'pct', { decimals: 2, traps: [trap(A.beta * (c.riskFree + c.premium), 'You put beta on the risk-free rate as well.')] }), ask(B.ke, 'pct', { decimals: 2, traps: [trap(A.ke, 'You kept today’s cost of equity. With more debt, shareholders want more.')] })] },
        { label: 'Cost of debt after tax', cells: [c.from ? gives(A.after, 'pct', 2) : '', ask(B.after, 'pct', { decimals: 2, traps: [trap(B.kd, 'That is before tax.'), trap(A.after, 'That is the old rate. Lenders want more now.')] })] },
        { label: 'WACC', cells: [ask(A.wacc, 'pct', { decimals: 2, traps: [c.from > 0 && trap(A.ke, 'That is the cost of equity alone. Part of the money is debt.')] }), ask(B.wacc, 'pct', { decimals: 2, traps: [trap(lazy, 'You kept today’s cost of equity. The new debt makes the shares riskier, so shareholders want more.'), trap((1 - B.d) * B.ke + B.d * B.kd, 'You used the cost of debt before tax.')] })], total: true },
      ],
      hints: ['Two things change at once: more of the money is debt, and the equity gets riskier.', `${c.from ? `Without debt, beta is ${num(c.business)}. ` : ''}Debt over equity becomes ${pct(roundTo(B.de, 4))}. Put that in, and beta is ${two(B.beta)}.`],
      solution: solution(`WACC ${flat ? `stays at ${pct(roundTo(B.wacc, 4))}` : `goes ${down ? 'down' : 'up'} from ${pct(roundTo(A.wacc, 4))} to ${pct(roundTo(B.wacc, 4))}`}.`, [
        ...(c.from ? [out(A.beta, A.de, 'Take today’s debt out of beta.')] : []), step('Turn the new share into debt over equity.', `${pct(B.d)} / ${pct(1 - B.d)} = ${pct(roundTo(B.de, 4))}`), back(c.business, B.de, 'Put the new debt in.'), equityCost(c.riskFree, A.beta, c.premium, 'The cost of equity today.'), equityCost(c.riskFree, B.beta, c.premium, 'And after.'),
        ...(c.from ? [step('WACC today.', weigh(A))] : [step(`Today there is no debt, so WACC is the cost of equity, ${pct(roundTo(A.ke, 4))}.`)]), step('WACC after.', weigh(B)), step(`If you forget that shareholders want more, you get ${pct(roundTo(lazy, 4))}, and borrowing looks far better than it is.`),
      ], 'More debt puts more cheap money into the mix and makes the equity more expensive. What is left is the tax saving, less what lenders add for the risk.', `More of the money costs ${pct(roundTo(B.after, 5))} after tax, but the cost of equity goes from ${pct(roundTo(A.ke, 4))} to ${pct(roundTo(B.ke, 4))}. Together WACC ${flat ? 'hardly moves' : `goes from ${pct(roundTo(A.wacc, 4))} to ${pct(roundTo(B.wacc, 4))}`}. ${down ? 'The gain is mostly the tax that interest saves, and it shrinks once lenders get nervous.' : 'Lenders want so much more that the tax saving is gone.'}`),
      seconds: 210,
    };
  }),

  drill('dcf.capm/what-raises', 'What raises beta', [1, 2], (rng, level) => {
    if (level === 1) {
      const cards = deal(rng, SHARES, { high: 3, low: 3 });
      return {
        kind: 'sort', prompt: rng.pick(['Which of these would you expect to move more than the market, and which less? Suppose none of them has any debt.', 'Nobody has given you a single beta. Which of these companies should have a high one, and which a low one? None of them has debt.', 'Sort these companies by the beta you would expect, before you look any of them up. None of them has debt.']),
        bins: [{ id: 'high', label: 'High beta' }, { id: 'low', label: 'Low beta' }], cards,
        hints: ['Picture a recession. Which customers stop buying?', 'If people need it in every kind of year, the share does not swing much with the market.'],
        solution: solution('Beta is high where customers stop buying in a bad year, and low where they cannot.', cardSteps(cards), 'Ask what happens to sales in a recession.', 'I ask what happens to its sales in a recession. If customers can wait, the share swings with the economy and beta is high. If they need it in every kind of year, beta is low.'),
        seconds: 35,
      };
    }
    const name = companyName(rng), cards = deal(rng, NEWS, { up: 2, down: 2, same: 2 });
    return {
      kind: 'sort', prompt: rng.pick([`${name} sells machines to builders, and its shares move more than the market. What does each of these do to its beta over time?`, `The shares of ${name}, which makes machines for builders, have a beta above 1. For each piece of news, say where beta goes from here.`]),
      bins: [{ id: 'up', label: 'Up' }, { id: 'down', label: 'Down' }, { id: 'same', label: 'About the same' }], cards,
      hints: ['Beta is only about moving with the whole market. News that hits one company is something else.', 'Three things move it: how its customers behave in a recession, how much of its cost is fixed, and how much it borrows.'],
      solution: solution('The business, its fixed costs and its debt move beta. News about one company does not.', cardSteps(cards), 'Beta measures how a share moves with the market. Bad news for one company can sink the share and leave beta alone.', 'Three things set beta: how much the customers’ spending depends on the economy, how much of the cost stays when sales fall, and how much debt sits on top. A fire or a lawsuit can sink the share, but it hits one company, so beta stays about where it was.'),
      seconds: 60,
    };
  }),
];
