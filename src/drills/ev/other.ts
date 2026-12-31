/** The odd items between equity value and enterprise value: subsidiaries and stakes, pension gaps, leases under two sets of rules, and what a buyer takes off the price. The bridge comes from `~/finance/bridge`, and leases in the value from `~/finance/sectors`. */
import { bridge, bridgeBack, CLAIMS, LEFT_OUT, type ClaimId, type Claims } from '~/finance/bridge';
import { leaseAdjusted } from '~/finance/sectors';
import { companyName, drill, fact, facts, list, options, ps, solution, step, trap, type Drill, type Rng, type Trap } from '~/drills/kit';
import { ask, blank, cardSteps, deal, draw, whole, type Card } from '../acct/_kit';
import { $, pct, plus, times, walkUp } from './_kit';

const tenth = (...xs: number[]): boolean => whole(...xs.map((x) => x * 10));
const money = { decimals: 0 };

// ------------------------------------------------------------------------------------------------ a price for a company with no debt and no cash

const OFF: Card[] = [
  ['A bank loan', 'off', 'The buyer pays it back or takes it over, so it comes off the price.'],
  ['Interest it already owes the bank', 'off', 'It goes with the loan. The buyer would be the one paying it.'],
  ['A lawsuit it settled and has not paid yet', 'off', 'This is a fixed bill from before the sale, and it has nothing to do with running the business.'],
  ['Taxes that are overdue from last year', 'off', 'The profit was made before the sale, so the old owner should bear the tax on it.'],
  ['The last payment for a company it bought, still owed', 'off', 'That is an old purchase paid for late. It works like a loan.'],
  ['Bonuses for last year, left out of working capital', 'off', 'The work was done before the sale, and the buyer has not been given credit for the bill anywhere else.'],
];
const ON: Card[] = [
  ['Cash in its bank account', 'on', 'The offer was for a company with no cash, so the owner is paid for the cash that is there.'],
  ['Treasury bills that it holds', 'on', 'They are as good as cash, so the owner is paid for them.'],
];
const STAY: Card[] = [
  ['Bonuses for last year, counted in working capital', 'stay', 'The buyer has been given credit for them in working capital. Taking them off here would charge the owner twice.'],
  ['Bills from suppliers, due next month', 'stay', 'They are part of working capital. The business always owes its suppliers something.'],
  ['Goods in its warehouse', 'stay', 'They are part of working capital, and the business needs them to earn its EBITDA.'],
  ['A credit line that it has not used', 'stay', 'Nothing has been borrowed, so nothing is owed.'],
  ['Wages for this week', 'stay', 'That is an everyday cost, and it sits in working capital.'],
];
const PRICE_RULE = 'Ask two things. Is it a bill from before the sale? And has the buyer been given credit for it somewhere else already? Every bill counts once.';

/** What the company has and owes on the day of the sale. */
interface Closing { price: number; loan: number; cash: number; settlement: number; taxes: number; bonuses: number; suppliers: number; target: number; working: number }
const closing = (r: Rng): Closing => { const target = r.step(8, 40, 1); return { price: r.step(60, 400, 10), loan: r.step(5, 60, 1), cash: r.step(2, 25, 1), settlement: r.step(2, 12, 1), taxes: r.step(1, 8, 1), bonuses: r.step(2, 9, 1), suppliers: r.step(4, 18, 1), target, working: target + r.pick([-6, -5, -4, -3, -2, 2, 3, 4, 5]) }; };

// ------------------------------------------------------------------------------------------------ one line of a messy bridge

interface Item { label: string; amount: number; /** What it adds on the way up. Zero when it stays out. */ adds: number; why: string; traps?: Trap[] }
const claim = (id: ClaimId, label: string, amount: number): Item => ({ label, amount, adds: CLAIMS[id].sign * amount, why: String(CLAIMS[id].up($(amount))) });
const stays = (label: string, name: string, amount: number): Item => ({ label, amount, adds: 0, why: String(LEFT_OUT.find((x) => x.name === name)!.why) });
/** The line as somebody would say it. */
const spoken = (label: string): string => ({ 'Stake in another company': 'the stake', 'Noncontrolling interest': 'the outside owners of the subsidiary', 'Lawsuit settled, not paid': 'the settled lawsuit', 'Pension gap before tax': 'the pension after tax' })[label] ?? label.toLowerCase();
const itemTraps = (x: Item): Trap[] => (x.adds ? [...(x.traps ?? []), trap(-x.adds, `It goes the other way. ${x.why}`), trap(0, x.why)] : [trap(x.amount, x.why), trap(-x.amount, x.why)]);

export const drills: Drill[] = [
  drill('ev.other/stakes', 'Place a subsidiary and a stake', [1, 2, 3], (rng, level) => {
    const name = companyName(rng), OWN = [0.6, 0.7, 0.75, 0.8, 0.9], HOLD = [0.2, 0.25, 0.3, 0.35, 0.4];
    const v = draw(rng, (r) => {
      const equity = r.step(400, 3000, 50), debt = r.step(100, 1200, 50), cash = r.step(50, 400, 10), own = r.pick(OWN), sub = r.step(100, 1000, 20), hold = r.pick(HOLD), other = r.step(200, 1500, 20), ebitda = r.step(50, 500, 10), nci = level === 2 ? 0 : sub * (1 - own), stake = level === 1 ? 0 : other * hold;
      return { equity, debt, cash, own, sub, hold, other, ebitda, nci, stake, book: Math.round((stake * r.pick([0.4, 0.5, 0.6, 0.7])) / 5) * 5, ev: equity + debt + nci - cash - stake };
    }, (x) => whole(x.nci, x.stake) && x.nci <= 0.25 * x.ev && x.stake <= 0.3 * x.ev && x.sub * x.own < 0.8 * x.equity && x.debt <= 0.6 * x.equity && x.cash < x.debt + 100 && x.ebitda * 5.5 < x.ev && x.ebitda * 15 > x.ev && tenth(x.ev / x.ebitda) && (level === 1 || x.stake - x.book >= 10));
    const claims: Claims = { debt: v.debt, nci: v.nci, cash: v.cash, investments: v.stake }, { ev } = bridge({ equity: v.equity, ...claims }), left = 1 - v.own, multiple = ev / v.ebitda;
    const values = [fact('Equity value', v.equity, 'usdm', 0), fact('Debt', v.debt, 'usdm', 0), fact('Cash', v.cash, 'usdm', 0), fact('EBITDA, with all of the subsidiary', v.ebitda, 'usdm', 0)];
    const nci = blank('nci', 'Added for the subsidiary', v.nci, 'usdm', { ...money, traps: [trap(v.sub * v.own, `That is the part ${name} owns, and it is in the share price already. Add what the others own.`), trap(v.sub, `Only the ${pct(left)} that others own is missing. ${name}’s own part is in its share price already.`), trap(0, 'EBITDA counts all of the subsidiary, and equity value covers only a part. Something has to be added.')] });
    const stake = blank('stake', 'Taken off for the stake', v.stake, 'usdm', { ...money, traps: [trap(v.book, 'That is the old value on the books. The share price counts the stake at what it is worth today.'), trap(v.other, `${name} owns only ${pct(v.hold)} of it.`), trap(0, 'The stake is in the share price, and none of its EBITDA is in the numbers. So it has to come off.')] });
    const evTraps = [trap(v.equity + v.debt - v.cash, level === 1 ? 'You left out the part of the subsidiary that others own.' : level === 2 ? 'You left the stake in. None of its EBITDA is in the numbers.' : 'You left out both the subsidiary and the stake.'), trap(ev - 2 * v.nci, level === 1 ? 'What the others own is added. All of the subsidiary’s EBITDA is in the numbers.' : ''), trap(ev + 2 * v.stake, 'The stake comes off. None of its EBITDA is in the numbers.'), trap(ev + v.stake - v.book, 'Use what the stake is worth in the market. The books show an old number.'), trap(ev + 2 * v.cash, 'Cash comes off.'), trap(ev + v.stake, level === 3 ? 'You left the stake in. None of its EBITDA is in the numbers.' : ''), trap(ev - v.nci, level === 3 ? 'You left out the part of the subsidiary that others own.' : '')].filter((t) => t.note);
    const nciStep = step(`All of the subsidiary’s EBITDA is in the numbers, and the share price covers only ${pct(v.own)} of it. Add the ${pct(left)} that others own.`, `${$(v.sub)} * (1 - ${pct(v.own)}) = ${$(v.nci)}`), stakeStep = step(`At ${pct(v.hold)}, none of the other company’s EBITDA is in the numbers, but the stake is in the share price. Take it off at what it is worth in the market.`, `${$(v.other)} * ${pct(v.hold)} = ${$(v.stake)}`);
    const subsidiary = `${name} owns ${pct(v.own)} of a subsidiary, and outside owners have the rest. All the shares of the subsidiary are worth ${$(v.sub)}.`, holding = `${level === 3 ? 'It also' : name} owns ${pct(v.hold)} of another company, whose shares are worth ${$(v.other)} in the market. The stake is on the books at ${$(v.book)}.`;
    return {
      kind: 'number', prompt: `${[level !== 2 && subsidiary, level !== 1 && holding].filter(Boolean).join(' ')} Work out enterprise value and EV/EBITDA.`,
      show: [facts(level === 2 ? [...values.slice(0, 3), fact('EBITDA', v.ebitda, 'usdm', 0)] : values)],
      fields: [...(level === 2 ? [] : [nci]), ...(level === 1 ? [] : [stake]), blank('ev', 'Enterprise value', ev, 'usdm', { ...money, traps: evTraps }), blank('multiple', 'EV/EBITDA', multiple, 'x', { traps: [trap((v.equity + v.debt - v.cash) / v.ebitda, 'That leaves the odd items where they were.'), trap(v.equity / v.ebitda, 'That is equity value over EBITDA. Lenders have a claim on EBITDA too.')] })],
      hints: ['Ask two questions of each one. Is its EBITDA in the numbers? Is its value in the share price?', [level !== 2 && `Others own ${pct(left)} of the subsidiary, worth ${$(v.nci)}.`, level !== 1 && `The stake is worth ${$(v.stake)} in the market.`].filter(Boolean).join(' ')],
      solution: solution(`${$(ev)}, or ${times(multiple)} EBITDA.`, [...(level === 2 ? [] : [nciStep]), ...(level === 1 ? [] : [stakeStep]), step('Now walk up to enterprise value.', walkUp(v.equity, claims)), step('The value and the EBITDA cover the same business now, so you can divide.', `${$(ev)} / ${$(v.ebitda)} = ${times(multiple)}`)],
        level === 1 ? 'EBITDA counts all of a subsidiary, so the value has to as well. Add what outside owners hold.' : level === 2 ? 'If its EBITDA is not in the numbers, its value should not be either. Take the stake off at market value.' : 'Match the value to the EBITDA. Add the part of a subsidiary that others own, and take off a stake whose EBITDA is not counted.',
        `${level === 2 ? '' : `The subsidiary’s EBITDA is counted in full, so I add the ${pct(left)} that others own, ${$(v.nci)}. `}${level === 1 ? '' : `The stake’s EBITDA is not counted, so I take off its market value, ${$(v.stake)}. `}That gives ${$(ev)} of enterprise value, or ${times(multiple)} EBITDA.`),
      seconds: [75, 85, 120][level - 1],
    };
  }, ['ev.bridge']),

  drill('ev.other/pension', 'Treat a pension gap as debt', [1, 2, 3], (rng, level) => {
    const name = companyName(rng, 'industrial'), v = draw(rng, (r) => {
      const plan = r.step(200, 2000, 20), gap = r.step(40, 600, 20), tax = r.pick([0.2, 0.25, 0.3]), owed = gap * (1 - tax), debt = r.step(100, 1200, 50), cash = r.step(50, 400, 10), ebitda = r.step(80, 500, 10), shares = r.pick([20, 25, 40, 50, 60, 80, 100]), ev = ebitda * r.step(6, 13, 0.5);
      return { plan, gap, tax, owed, debt, cash, ebitda, shares, ev, equity: ev - debt - owed + cash };
    }, (x) => whole(x.owed, x.ev, x.equity) && (level === 1 || (x.plan + x.gap <= 1.2 * x.ev && x.gap >= 0.05 * x.ev && x.gap <= 0.3 * x.ev && x.debt <= 0.4 * x.ev && x.cash < x.debt && x.equity > 0.3 * x.ev)) && (level < 3 || whole((x.equity / x.shares) * 20)));
    const { plan, gap, tax, owed, debt, cash, ebitda, shares, ev, equity } = v, promised = plan + gap, claims: Claims = { debt, pension: owed, cash };
    const field = blank('gap', level === 1 ? 'What you add, after tax' : 'Pension gap after tax', owed, 'usdm', { ...money, traps: [trap(gap, 'That is before tax. The company can deduct what it pays in, so the real cost is lower.'), trap(gap * tax, 'That is the tax it saves. What is left is the real cost.'), trap(promised * (1 - tax), 'Take off what the plan already holds. Only the gap is owed.'), trap(promised, 'Take off what the plan already holds. Only the gap is owed.')] });
    const gapSteps = [step('Only the part that has not been set aside is owed.', `${$(promised)} - ${$(plan)} = ${$(gap)}`), step(`The company can deduct what it pays in, so it saves ${pct(tax)} in tax.`, `${$(gap)} * (1 - ${pct(tax)}) = ${$(owed)}`)];
    const known = [fact('Promised to workers', promised, 'usdm', 0), fact('Investments in the plan', plan, 'usdm', 0), fact('Tax rate', tax, 'pct')], RULE = 'A pension gap is money the company owes, so it belongs with the debt. Say whether you count it before or after tax.';
    if (level === 1) return {
      kind: 'number', prompt: `${name} runs a pension plan for its workers. How far short is the plan, and what do you add to enterprise value if you count the gap after tax?`, show: [facts(known)],
      fields: [blank('before', 'The gap before tax', gap, 'usdm', { ...money, traps: [trap(promised, 'The plan holds some money already. Take that off.'), trap(plan, 'That is what the plan holds. How much more has been promised?'), trap(-gap, 'Write the gap as a plus.')] }), field],
      hints: ['What has been promised, and how much of it has been set aside?', `The gap is ${$(gap)}. Paying it in lowers the tax bill.`],
      solution: solution(`The gap is ${$(gap)}, and you add ${$(owed)}.`, gapSteps, RULE, `The plan is ${$(gap)} short. What the company pays in is tax deductible, so at ${pct(tax)} tax the real cost is ${$(owed)}. I add that like debt.`), seconds: 40,
    };
    if (level === 2) {
      const up = bridge({ equity, ...claims }).ev, multiple = up / ebitda, without = (up - owed) / ebitda;
      return {
        kind: 'number', prompt: `The pension plan of ${name} is short of money. Count the gap after tax, and work out enterprise value and EV/EBITDA.`, show: [facts([fact('Equity value', equity, 'usdm', 0), fact('Debt', debt, 'usdm', 0), fact('Cash', cash, 'usdm', 0), fact('EBITDA', ebitda, 'usdm', 0)]), facts(known)],
        fields: [field, blank('ev', 'Enterprise value', up, 'usdm', { ...money, traps: [trap(up - owed, 'You left out the pension gap. The company owes that money.'), trap(up - 2 * owed, 'The company owes the gap, so it is added like debt.'), trap(up - owed + gap, 'You counted the gap before tax.'), trap(up + 2 * cash, 'Cash comes off.'), trap(up - owed + promised * (1 - tax), 'You counted everything that was promised. The plan holds some of it already.')] }), blank('multiple', 'EV/EBITDA', multiple, 'x', { traps: [trap(without, 'That leaves out the pension gap.'), trap(equity / ebitda, 'That is equity value over EBITDA. Lenders have a claim on EBITDA too.')] })],
        hints: ['Find the gap first: what was promised, less what the plan holds.', `After tax, the gap is ${$(owed)}. It goes in with the debt.`],
        solution: solution(`${$(up)}, or ${times(multiple)} EBITDA.`, [...gapSteps, step('Walk up to enterprise value, with the gap next to the debt.', walkUp(equity, claims)), step('Divide by EBITDA.', `${$(up)} / ${$(ebitda)} = ${times(multiple)}`), step(`Without the pension it would have looked like ${times(without)}.`)], RULE, `The plan is ${$(gap)} short, which is ${$(owed)} after tax. I add that like debt, so enterprise value is ${$(up)}, or ${times(multiple)} EBITDA. Leaving it out would show ${times(without)}.`),
        seconds: 100,
      };
    }
    const down = bridgeBack(ev, claims).equity, price = down / shares;
    return {
      kind: 'number', prompt: `You value the business of ${name} at ${times(ev / ebitda)} EBITDA. Its pension plan is short of money, and you count the gap after tax. What is one share worth?`, show: [facts([fact('EBITDA', ebitda, 'usdm', 0), fact('Debt', debt, 'usdm', 0), fact('Cash', cash, 'usdm', 0), fact('Diluted shares', shares, 'shares')]), facts(known)],
      fields: [field, blank('equity', 'Equity value', down, 'usdm', { ...money, traps: [trap(down + owed, 'You left out the pension gap. It has to be paid before shareholders get anything.'), trap(down + 2 * owed, 'On the way down to equity value, the gap comes off like debt.'), trap(down + owed - gap, 'You counted the gap before tax.'), trap(ev, 'That is enterprise value. Now walk down the bridge.'), trap(down - 2 * cash, 'On the way down, cash is added.')] }), blank('price', 'What one share is worth', price, 'ps', { traps: [trap((down + owed) / shares, 'That leaves out the pension gap.'), trap(ev / shares, 'That is enterprise value for each share. Lenders and retirees come first.'), trap((down + owed - gap) / shares, 'You counted the gap before tax.')] })],
      hints: ['Start with the value of the business, and take off everybody who is paid before shareholders.', `The business is worth ${$(ev)}, and the gap after tax is ${$(owed)}.`],
      solution: solution(`${ps(price)} a share.`, [step('The multiple gives the value of the business.', `${times(ev / ebitda)} * ${$(ebitda)} = ${$(ev)}`), ...gapSteps, step('Walk down to equity value. The gap comes off like debt.', `${plus([ev, -debt, -owed, cash])} = ${$(down)}`), step('Divide by the shares.', `${$(down)} / ${shares}m = ${ps(price)}`), step(`The pension costs each share ${ps(owed / shares)}.`)], RULE, `The business is worth ${$(ev)}. I take off ${$(debt)} of debt and ${$(owed)} for the pension after tax, and add ${$(cash)} of cash. That leaves ${$(down)}, or ${ps(price)} a share.`),
      seconds: 120,
    };
  }, ['ev.bridge']),

  drill('ev.other/leases', 'Put leases on the same rules', [1, 2, 3], (rng, level) => {
    const RULE = 'If rent is still a cost in EBITDA, leave the leases out of the value. If rent has been taken out of EBITDA, put them in.';
    /** A chain of shops: EBITDA after rent, the rent, what its leases still cost, and shares plus net debt without the leases. */
    const shop = (r: Rng) => { const after = r.step(50, 300, 10), rent = r.step(20, 150, 10), value = after * r.step(6, 13, 0.5), leases = rent * r.step(4, 7, 0.5); return { after, rent, value, leases, before: after + rent, us: value / after, ifrs: (value + leases) / (after + rent) }; };
    const fair = (x: ReturnType<typeof shop>): boolean => whole(x.value, x.leases) && tenth(x.ifrs, x.us) && x.rent <= 0.8 * x.after && x.leases < 0.6 * x.value;
    if (level === 2) {
      const v = draw(rng, (r) => ({ a: shop(r), b: shop(r) }), (x) => fair(x.a) && fair(x.b) && x.a.after !== x.b.after && Math.abs(x.a.us - x.b.us) >= 0.5 && Math.abs(x.b.ifrs - x.b.us) >= 0.15), { a: us, b: other } = v, cheaper = us.us < other.us ? 'A' : 'B', shown = other.ifrs < us.us ? 'B' : 'A', twist = Math.abs(other.ifrs - us.us) > 0.05 && cheaper !== shown;
      const page = (x: typeof us, title: string, ifrs: boolean) => facts([fact('EBITDA as reported', ifrs ? x.before : x.after, 'usdm', 0), ifrs && fact('Depreciation and interest on its leases', x.rent, 'usdm', 0), fact('Equity value plus net debt', x.value, 'usdm', 0), fact('Lease liability', x.leases, 'usdm', 0)], title);
      return {
        kind: 'number', prompt: 'Two chains of shops rent all their stores. A reports under US GAAP and B under IFRS, and net debt leaves out the leases. Put B on the US basis, and work out EV/EBITDA for each.', show: [page(us, 'A, under US GAAP', false), page(other, 'B, under IFRS', true)],
        fields: [
          blank('a', 'EV/EBITDA of A', us.us, 'x', { traps: [trap((us.value + us.leases) / us.after, 'Under US GAAP the rent is a cost in EBITDA already. With the lease liability in the value as well, the stores are paid for twice.')] }),
          blank('ebitda', 'EBITDA of B after rent', other.after, 'usdm', { ...money, traps: [trap(other.before, 'IFRS takes rent out of EBITDA. The depreciation and interest on the leases stand in for it, so take them off.'), trap(other.before + other.rent, 'Rent is a cost, so it comes off.')] }),
          blank('b', 'EV/EBITDA of B, US basis', other.us, 'x', { traps: [trap(other.ifrs, 'That is B under IFRS. To compare it with A, take the rent off EBITDA and leave the leases out of the value.'), trap(other.value / other.before, 'You left the leases out of the value, and the EBITDA has no rent in it either. That makes the stores free.'), trap((other.value + other.leases) / other.after, 'Rent is off EBITDA now, so leave the leases out of the value. Otherwise the stores are paid for twice.')] }),
        ],
        hints: ['Where is the rent in each EBITDA? Under US GAAP it is a cost. Under IFRS it is not there.', `Take ${$(other.rent)} off the EBITDA of B, and leave its lease liability out of the value.`],
        solution: solution(`A is at ${times(us.us)} and B at ${times(other.us)}.`, [
          step('A is on the US basis already. Rent is a cost in its EBITDA, so its lease liability stays out.', `${$(us.value)} / ${$(us.after)} = ${times(us.us)}`), step('Take the cost of the leases off the EBITDA of B. Depreciation and interest on them come close to the rent.', `${$(other.before)} - ${$(other.rent)} = ${$(other.after)}`), step('Leave the leases of B out of its value too.', `${$(other.value)} / ${$(other.after)} = ${times(other.us)}`),
          step(`By its own rules, B would show ${times(other.ifrs)}.${twist ? ` Next to ${times(us.us)} for A, that points to the wrong one as the cheaper.` : ''}`, `(${$(other.value)} + ${$(other.leases)}) / ${$(other.before)} = ${times(other.ifrs)}`),
        ], RULE, `A is at ${times(us.us)}, with rent in EBITDA and the leases left out. For B, I take ${$(other.rent)} off EBITDA for the leases and leave the liability out as well, and that gives ${times(other.us)}. Now they can be compared.`),
        seconds: 110,
      };
    }
    const v = draw(rng, shop, (x) => fair(x) && Math.abs(x.us - x.ifrs) >= 0.3), { after, rent, value, leases, before } = v, engine = leaseAdjusted({ ev: value, ebitda: after, rent, leases }), us = engine.plain!, ifrs = engine.multiple, free = value / before, twice = (value + leases) / after, place = `${rng.step(20, 400, 10)} ${rng.pick(['shops', 'gyms', 'restaurants', 'cinemas'])}`;
    const says = {
      us: `EBITDA after rent, with the leases left out of the value. The rent is paid once, in EBITDA. That is how US GAAP does it.`, ifrs: 'EBITDA before rent, with the leases in the value. They are paid for once, in the value. That is how IFRS does it.',
      free: 'EBITDA before rent, with the leases left out of the value. Nobody pays for the buildings, so the company looks cheap.', twice: 'EBITDA after rent, with the leases in the value. The buildings are paid for twice, so the company looks expensive.',
    };
    if (level === 3) {
      const which = rng.pick(['twice', 'free', 'us', 'ifrs'] as const), all = { us, ifrs, free, twice }, questions = { twice: 'Which one pays for the buildings twice?', free: 'Which one treats the buildings as free?', us: 'Which one is right for a company that reports under US GAAP?', ifrs: 'Which one is right for a company that reports under IFRS?' };
      const sums = { us: `${$(value)} / (${$(before)} - ${$(rent)}) = ${times(us)}`, ifrs: `(${$(value)} + ${$(leases)}) / ${$(before)} = ${times(ifrs)}`, free: `${$(value)} / ${$(before)} = ${times(free)}`, twice: `(${$(value)} + ${$(leases)}) / (${$(before)} - ${$(rent)}) = ${times(twice)}` };
      return {
        kind: 'choice', prompt: `Four analysts work out EV/EBITDA for the same chain of ${place}, which rents all its buildings. They get four answers. ${questions[which]}`,
        show: [facts([fact('EBITDA before rent', before, 'usdm', 0), fact('Rent', rent, 'usdm', 0), fact('Equity value plus net debt', value, 'usdm', 0), fact('Lease liability, not in net debt', leases, 'usdm', 0)])],
        options: options(times(all[which]), says[which], (['us', 'ifrs', 'free', 'twice'] as const).filter((k) => k !== which).map((k) => [times(all[k]), says[k]])),
        hints: ['There are two choices to make: is rent taken off EBITDA, and are the leases in the value?', { twice: 'Rent is taken off EBITDA, and the leases are in the value as well.', free: 'Rent is not taken off, and the leases are not in the value either.', us: 'Under US GAAP, rent is a cost in EBITDA.', ifrs: 'Under IFRS, rent is not in EBITDA.' }[which]],
        solution: solution(`${times(all[which])}. ${says[which]}`, (['us', 'ifrs', 'free', 'twice'] as const).map((k) => step(`**${times(all[k])}.** ${says[k]}`, sums[k])), RULE, `${times(all[which])}. ${{ twice: 'It takes the rent off EBITDA and puts the leases in the value as well, so the buildings are paid for twice.', free: 'It leaves the rent out of EBITDA and the leases out of the value, so nobody pays for the buildings.', us: 'Rent is a cost in EBITDA, so I leave the leases out of the value.', ifrs: 'Rent is not in EBITDA, so I put the leases in the value.' }[which]}`),
        seconds: 80,
      };
    }
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `A chain of ${place} rents all its buildings. Its net debt leaves out the leases. Show the same company under both sets of accounting rules.`, head: ['$ in millions', 'US GAAP', 'IFRS'],
      rows: [
        { label: 'EBITDA before rent', cells: [before, before] }, { label: 'Rent', cells: [rent, rent] }, { label: 'Equity value plus net debt', cells: [value, value] }, { label: 'Lease liability', cells: [leases, leases] },
        { label: 'EBITDA', cells: [ask(after, 'usdm', { ...money, traps: [trap(before, 'Under US GAAP, this rent is a cost in EBITDA.')] }), ask(engine.ebitdar, 'usdm', { ...money, traps: [trap(after, 'Under IFRS, the cost of a lease is depreciation and interest, which come below EBITDA.')] })] },
        { label: 'Enterprise value', cells: [ask(value, 'usdm', { ...money, traps: [trap(value + leases, 'The rent is in EBITDA already. With the leases in the value as well, the buildings are paid for twice.')] }), ask(engine.adjustedEv, 'usdm', { ...money, traps: [trap(value, 'No rent comes out of this EBITDA, so the leases have to be in the value.')] })] },
        { label: 'EV / EBITDA', cells: [ask(us, 'x', { traps: [trap(twice, 'The buildings are paid for twice here.'), trap(free, 'Nobody pays for the buildings here.'), trap(ifrs, 'That is the answer for IFRS.')] }), ask(ifrs, 'x', { traps: [trap(twice, 'The buildings are paid for twice here.'), trap(free, 'Nobody pays for the buildings here.'), trap(us, 'That is the answer for US GAAP.')] })], total: true },
      ],
      hints: ['Under US GAAP, this rent is a cost in EBITDA. Under IFRS, it is not, and the lease counts as debt.', RULE],
      solution: solution(`${times(us)} under US GAAP and ${times(ifrs)} under IFRS, for the same company.`, [
        step('Under US GAAP, rent comes out before EBITDA.', `${$(before)} - ${$(rent)} = ${$(after)}`), step('The rent is paid there, so the leases stay out of the value.', `${$(value)} / ${$(after)} = ${times(us)}`),
        step('Under IFRS, the cost of a lease is depreciation and interest, so EBITDA is before rent. The leases then go into the value.', `${$(value)} + ${$(leases)} = ${$(value + leases)}`), step('Divide by EBITDA before rent.', `${$(value + leases)} / ${$(before)} = ${times(ifrs)}`),
      ], RULE, `Under US GAAP, rent is a cost in EBITDA and the leases stay out, which gives ${times(us)}. Under IFRS, rent is not in EBITDA and the leases count as debt, which gives ${times(ifrs)}. It is the same company, so I’d put both on one basis before comparing it with others.`),
      seconds: 90,
    };
  }, ['val.comps']),

  drill('ev.other/debt-like', 'Take debt-like items off a price', [1, 2, 3], (rng, level) => {
    if (level === 1) {
      const cards = deal(rng, [...OFF, ...ON, ...STAY], rng.chance(0.5) ? { off: 3, on: 1, stay: 2 } : { off: 2, on: 1, stay: 3 });
      return {
        kind: 'sort', prompt: `A buyer agrees on a price for ${companyName(rng)}, as if it had no debt and no cash, and with a normal amount of working capital. What does each of these do to the price?`,
        bins: [{ id: 'off', label: 'Comes off' }, { id: 'on', label: 'Goes on' }, { id: 'stay', label: 'Changes nothing' }], cards,
        hints: ['Who pays this bill after the sale? And has the buyer been given credit for it somewhere else?', 'Bills from running the business every day are in working capital already.'],
        solution: solution('Debt and old bills come off, cash goes on, and everyday items stay in working capital.', cardSteps(cards), PRICE_RULE, 'Debt and debt-like bills come off, because the buyer will have to pay them. Cash goes on. For anything in between, I check whether it is already in working capital.'),
        seconds: 55,
      };
    }
    const name = companyName(rng), c = draw(rng, closing, (x) => x.loan <= 0.35 * x.price && x.cash < x.loan && x.taxes !== x.bonuses && x.settlement !== x.bonuses && x.suppliers !== x.bonuses), items = c.loan + c.settlement + c.taxes, move = level === 3 ? c.working - c.target : 0, { equity } = bridgeBack(c.price, { debt: c.loan, owed: c.settlement + c.taxes, cash: c.cash }), paid = equity + move;
    const again = (what: string): string => `You took off the ${what}. They are in working capital already, so the owner would be charged twice.`;
    return {
      kind: 'number', prompt: `A buyer offers ${$(c.price)} for ${name}, as if it had no debt and no cash. This is what it has and owes on the day of the sale. ${level === 3 ? 'The price also changes with working capital, dollar for dollar. Use a minus if that lowers it. ' : ''}What does the owner get?`,
      show: [facts([fact('Cash', c.cash, 'usdm', 0), fact('Bank loan', c.loan, 'usdm', 0), fact('Lawsuit settled, not yet paid', c.settlement, 'usdm', 0), fact('Overdue taxes', c.taxes, 'usdm', 0), fact('Last year’s bonuses, in working capital', c.bonuses, 'usdm', 0), fact('Supplier bills, in working capital', c.suppliers, 'usdm', 0)]), ...(level === 3 ? [facts([fact('Working capital they agreed on', c.target, 'usdm', 0), fact('Working capital on the day', c.working, 'usdm', 0)])] : [])],
      fields: [
        blank('items', 'Debt and debt-like items', items, 'usdm', { ...money, traps: [trap(c.loan, 'The settlement and the overdue taxes are bills from before the sale. The buyer will have to pay them, so they work like debt.'), trap(items + c.bonuses, again('bonuses')), trap(items + c.bonuses + c.suppliers, again('bonuses and the supplier bills')), trap(items + c.suppliers, again('supplier bills')), trap(items - c.cash, 'Leave the cash for the next line. It is paid for on top.'), trap(c.loan + c.settlement, 'The overdue taxes belong here too.'), trap(c.loan + c.taxes, 'The settlement belongs here too.')] }),
        ...(level === 3 ? [blank('move', 'Change for working capital', move, 'usdm', { ...money, traps: [trap(-move, move > 0 ? 'The buyer gets more working capital than agreed, so it pays more.' : 'The buyer gets less working capital than agreed, so it pays less. Use a minus.'), trap(move - c.bonuses, 'The bonuses are part of working capital on the day already.')] })] : []),
        blank('paid', 'Paid to the owner', paid, 'usdm', { ...money, traps: [trap(c.price - items + move, 'You left out the cash. The offer was for a company with none, so the owner is paid for it.'), trap(c.price - items - c.cash + move, 'Cash goes on. The offer was for a company with none, so the owner is paid for it.'), trap(paid - c.bonuses, 'You took off the bonuses as well. They are in working capital already.'), trap(paid - c.bonuses - c.suppliers, 'You took off bills that are in working capital already.'), ...(level === 3 ? [trap(paid - move, 'You left out working capital.'), trap(paid - 2 * move, move > 0 ? 'More working capital than agreed raises the price.' : 'Less working capital than agreed lowers the price.')] : []), trap(c.price - c.loan + c.cash + move, 'Only the loan came off. The settlement and the taxes have to be paid as well.')] }),
      ],
      hints: ['Which of these bills come from before the sale, and are not counted anywhere else?', `The loan, the settlement and the taxes come to ${$(items)}. The bonuses and supplier bills are in working capital.${level === 3 ? ` Working capital is ${$(Math.abs(move))} ${move > 0 ? 'more' : 'less'} than agreed.` : ''}`],
      solution: solution(`The owner gets ${$(paid)}.`, [
        step('Add up the loan and the bills from before the sale. The buyer will have to pay them.', `${plus([c.loan, c.settlement, c.taxes])} = ${$(items)}`), step('Leave out the bonuses and the supplier bills. They are in working capital, so the buyer has been given credit for them there.'),
        ...(level === 3 ? [step(`Compare working capital with what was agreed. The buyer gets ${move > 0 ? 'more, so the price goes up' : 'less, so the price goes down'}.`, `${$(c.working)} - ${$(c.target)} = ${$(move)}`)] : []),
        step(`Take the bills off the price and add the cash${level === 3 ? `, and then ${move > 0 ? 'add' : 'take off'} the difference in working capital` : ''}.`, `${plus([c.price, -items, c.cash, ...(level === 3 ? [move] : [])])} = ${$(paid)}`),
      ], PRICE_RULE, `The offer is for a company with no debt and no cash. I take off ${$(items)} for the loan, the settlement and the taxes, and add ${$(c.cash)} of cash. The bonuses and supplier bills are in working capital, so I don’t count them again.${level === 3 ? ` Working capital is ${$(Math.abs(move))} ${move > 0 ? 'above' : 'below'} what was agreed, so the price moves by that too.` : ''} The owner gets ${$(paid)}.`),
      seconds: level === 2 ? 80 : 110,
    };
  }, ['ev.bridge']),

  drill('ev.other/messy-bridge', 'Walk a bridge with odd items', [1, 2, 3], (rng, level) => {
    const name = companyName(rng), size = (from: number, to: number, by = 10) => rng.step(from, to, by), equity = size(800, 3000, 50), tax = rng.pick([0.2, 0.25]), ifrs = rng.chance(0.5);
    const outside = () => claim('nci', 'Noncontrolling interest', size(40, 200)), stake = () => claim('investments', 'Stake in another company', size(40, 250)), preferred = () => claim('preferred', 'Preferred stock', size(40, 200)), finance = () => claim('financeLeases', 'Finance leases', size(30, 150)), settled = () => claim('owed', 'Lawsuit settled, not paid', size(20, 90));
    const idle = [() => stays('Owed to suppliers', 'Accounts payable', size(40, 200)), () => stays('Goodwill', 'Goodwill', size(60, 400)), () => stays('Undrawn credit line', 'An undrawn credit line', size(50, 300, 50)), () => stays('Inventory', 'Inventory', size(40, 200)), () => stays('Wages owed', 'Accrued wages', size(20, 90))];
    const always = [claim('debt', 'Debt', size(200, 900, 50)), claim('cash', 'Cash', size(50, 190))], leases = size(60, 300), gap = size(40, 300, 20), afterTax = gap * (1 - tax);
    const odd: Item[] = level === 1 ? [rng.pick([outside, stake])(), rng.pick([preferred, finance])(), rng.pick(idle)()]
      : level === 2 ? [outside(), stake(), rng.pick([preferred, finance, settled])(), stays('Operating leases', 'Operating leases', leases), rng.pick(idle)()]
        : [rng.pick([outside, stake])(), settled(), ifrs ? { label: 'Leases on its offices', amount: leases, adds: leases, why: 'Under IFRS the rent is not in EBITDA, so the lease counts as debt.' } : { ...stays('Operating leases', 'Operating leases', leases), why: 'Under US rules the rent is already a cost in EBITDA, so adding the lease as well would count it twice.' },
          { label: 'Pension gap before tax', amount: gap, adds: afterTax, why: `The company owes this money, and paying it in saves ${pct(tax)} in tax. So ${$(afterTax)} counts like debt.`, traps: [trap(gap, `That is before tax. At ${pct(tax)} tax, the gap really costs ${$(afterTax)}.`), trap(gap * tax, 'That is the tax it saves. Add what is left.')] }, rng.pick(idle)()];
    const items = [...always, ...rng.shuffle(odd)], sum = (f: (x: Item) => number) => items.reduce((t, x) => t + f(x), 0), ev = bridge({ equity, debt: sum((x) => Math.max(0, x.adds)), cash: -sum((x) => Math.min(0, x.adds)) }).ev, counted = items.filter((x) => x.adds);
    return {
      kind: 'grid', unit: 'usdm', decimals: 0,
      prompt: `${level === 1 ? '' : `${name} reports under ${level === 3 && ifrs ? 'IFRS' : 'US GAAP'}${level === 3 ? ` and pays ${pct(tax)} tax. Count its pension gap after tax` : ''}. `}Walk from ${level === 1 ? `the equity value of ${name}` : 'its equity value'} up to enterprise value. Write what each line adds, with a minus for what comes off and 0 for what stays out.`,
      head: ['$ in millions', 'Amount', 'In the bridge'],
      rows: [
        { label: 'Equity value', cells: [equity, equity] }, ...items.map((x) => ({ label: x.label, cells: [x.amount, ask(x.adds, 'usdm', { ...money, traps: itemTraps(x) })] })),
        { label: 'Enterprise value', cells: ['', ask(ev, 'usdm', { ...money, traps: [trap(equity + always[0].amount - always[1].amount, 'That has only debt and cash in it. Some of the other lines count too.'), trap(equity + sum((x) => x.amount), 'You added everything. Cash and stakes come off, and some lines stay out.'), trap(equity + sum((x) => Math.abs(x.adds)), 'Cash and stakes in other companies come off.'), ...(level === 3 ? [trap(ev + gap - afterTax, 'You counted the pension gap before tax.')] : [])] })], total: true },
      ],
      hints: ['For each line, ask who has a claim on it. A lender or another owner is added, cash comes off, and the everyday business stays out.', `These stay out: ${items.filter((x) => !x.adds).map((x) => x.label.toLowerCase()).join(' and ')}.`],
      solution: solution(`${$(ev)}.`, [...items.map((x) => step(`**${x.label}.** ${x.why}`)), step('Add up what counts.', `${plus([equity, ...counted.map((x) => x.adds)])} = ${$(ev)}`)], 'Add other people’s claims, take off cash and stakes whose EBITDA is not counted, and leave the everyday business alone.', `I start at ${$(equity)}. I add ${list(counted.filter((x) => x.adds > 0).map((x) => `${$(x.adds)} for ${spoken(x.label)}`))}, and I take off ${list(counted.filter((x) => x.adds < 0).map((x) => `${$(-x.adds)} for ${spoken(x.label)}`))}. That is ${$(ev)}.`),
      seconds: [70, 100, 120][level - 1],
    };
  }, ['ev.bridge']),
];
