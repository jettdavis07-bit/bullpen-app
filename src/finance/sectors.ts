/**
 * Valuation by industry: what to use where the ordinary multiples mislead, and the numbers behind it.
 * Banks and insurers, property, software, companies that rent a lot, utilities, biotech, groups of businesses, and companies that close down.
 * Amounts are in millions. Ratios, rates and chances are fractions. An input that makes no sense throws a sentence a person can read.
 */
import type { ChartSpec, Rich } from '~/core/exercise';
import { list, say } from '~/core/fmt';
import { last, sum } from '~/core/num';
import { belowZero, claimSay, claimWords, land, netClaims, nothing, shareStep, type Claims } from './bridge';
import { countShares, type Stack } from './dilution';
import { $, a, pct } from './events/words';
import { about, allFinite, growthFactor, need, num, plus, ps, times, work, type Working } from './tvm';

const taxed = (x: number, tax: number): number => x - Math.max(0, x * tax);
const checkTax = (tax: number): void => need(tax >= 0 && tax < 1, 'A tax rate runs from 0% to under 100%.');
const positive = (words: string, ...xs: readonly number[]): void => need(allFinite(...xs) && xs.every((x) => x > 0), words);
const notBelow = (words: string, ...xs: readonly number[]): void => need(allFinite(...xs) && xs.every((x) => x >= 0), words);
/** Today’s share price next to what a share is worth. */
const against = (price: number, worth: number): Rich => (Math.abs(price / worth - 1) < 0.005 ? 'The shares trade at about that.' : `The shares trade ${about(Math.abs(price / worth - 1))} ${price < worth ? 'below' : 'above'} that.`);

// ------------------------------------------------------------------------------------------------ banks

export interface BankInput {
  interestIncome: number;
  interestExpense: number;
  /** Average over the year: loans, securities and everything else that pays interest. */
  earningAssets: number;
  /** Income that is not interest, such as card and advice fees. */
  fees: number;
  /** Staff, branches and systems. */
  costs: number;
  /** Set aside for loans that may not be paid back. */
  provision: number;
  tax?: number;
  /** Average over the year. */
  tangibleEquity: number;
}
/** A bank’s year in five numbers. Interest is its raw material, so EBITDA and enterprise value mean nothing here. */
export function bankYear({ interestIncome, interestExpense, earningAssets, fees, costs, provision, tax = 0.25, tangibleEquity }: BankInput): { netInterestIncome: number; margin: number; efficiency: number; netIncome: number; returnOnTangible: number; steps: Working[] } {
  notBelow('Interest, fees, costs and provisions are amounts of zero or more.', interestIncome, interestExpense, fees, costs, provision);
  positive('A bank needs earning assets and tangible equity above zero.', earningAssets, tangibleEquity);
  checkTax(tax);
  const netInterestIncome = interestIncome - interestExpense, income = netInterestIncome + fees, preTax = income - costs - provision, netIncome = taxed(preTax, tax);
  need(income > 0, 'This bank pays more for its money than it earns on it, so its ratios mean nothing.');
  const margin = netInterestIncome / earningAssets, efficiency = costs / income, returnOnTangible = netIncome / tangibleEquity;
  return { netInterestIncome, margin, efficiency, netIncome, returnOnTangible, steps: [
    work('Net interest income', netInterestIncome, 'usdm', 'Take what the bank earns on loans and securities, less what it pays for deposits and borrowing.', `${plus([interestIncome, -interestExpense])} = ${$(netInterestIncome)}`),
    work('Net interest margin', margin, 'pct', 'Divide by the average assets that earn interest.', `${$(netInterestIncome)} / ${$(earningAssets)} = ${pct(margin)}`),
    work('Efficiency ratio', efficiency, 'pct', 'Compare the running costs with all income before loan losses. Lower is better.', `${$(costs)} / ${fees ? `(${plus([netInterestIncome, fees])})` : $(netInterestIncome)} = ${pct(efficiency)}`),
    work('Net income', netIncome, 'usdm', preTax < 0 ? 'Take off the costs and what is set aside for bad loans. That leaves a loss.' : `Take off the costs and what is set aside for bad loans, then tax at ${pct(tax)}.`, preTax < 0 ? `${plus([income, -costs, -provision])} = ${$(netIncome)}` : `(${plus([income, -costs, -provision])}) * (1 - ${pct(tax)}) = ${$(netIncome)}`),
    work('Return on tangible equity', returnOnTangible, 'pct', 'Divide by average tangible equity. This is the number that decides what the bank is worth.', `${$(netIncome)} / ${$(tangibleEquity)} = ${pct(returnOnTangible)}`),
  ] };
}

export interface BookInput { /** Return on tangible equity for a bank, return on equity for an insurer. */ returnOnBook: number; growth: number; costOfEquity: number }
function checkBook({ returnOnBook, growth, costOfEquity }: BookInput): void {
  need(allFinite(returnOnBook, growth, costOfEquity) && costOfEquity > 0 && returnOnBook > 0, 'This needs a return and a cost of equity above zero.');
  need(growth > -1 && growth < costOfEquity, 'Growth forever has to stay below the cost of equity.');
  need(growth <= returnOnBook, 'Growing faster than the return on its book means it has to raise new money every year, so nothing is ever paid out.');
}
/** What a dollar of book value is worth to shareholders: the return above growth over the cost above growth. It works for insurers too. */
export function priceToBook(i: BookInput): { multiple: number; pe: number; steps: Working[] } {
  checkBook(i);
  const { returnOnBook: r, growth: g, costOfEquity: ke } = i, multiple = (r - g) / (ke - g), pe = multiple / r;
  const why = Math.abs(r - ke) < 1e-9 ? `It earns the ${pct(ke)} that shareholders ask for, so it is worth exactly its book.` : `It earns ${pct(r)} on its book and shareholders ask for ${pct(ke)}, so each dollar of book is worth ${r > ke ? 'more' : 'less'} than a dollar.`;
  return { multiple, pe, steps: [
    work('Price to tangible book', multiple, 'x', why, `(${plus([r, -g], pct)}) / (${plus([ke, -g], pct)}) = ${times(multiple)}`),
    work('P/E', pe, 'x', 'Divide by the return to see the same value as a multiple of next year’s earnings.', `${times(multiple)} / ${pct(r)} = ${times(pe)}`),
  ] };
}
/** Price to tangible book against the return. A straight line that crosses 1x where the return equals the cost of equity. */
export const bookChart = ({ growth, costOfEquity }: Omit<BookInput, 'returnOnBook'>, returns: readonly number[]): Extract<ChartSpec, { kind: 'line' }> => ({
  kind: 'line', unit: 'x', xLabel: 'Return on tangible equity', x: returns.map((r) => pct(r)), series: [{ name: 'Price to tangible book', values: returns.map((returnOnBook) => priceToBook({ returnOnBook, growth, costOfEquity }).multiple) }],
});

export interface BankDividends {
  /** Capital that counts for the regulator, today. */
  capital: number;
  /** For each forecast year: what the bank earns, and its risk-weighted assets at the end. */
  years: readonly { netIncome: number; assets: number }[];
  /** Capital it wants to hold as a share of risk-weighted assets. */
  target: number;
  costOfEquity: number;
  /** After the forecast, for earnings and assets alike. */
  growth: number;
}
export interface BankPayout { year: number; netIncome: number; /** Capital it has to hold at the end of the year. */ needed: number; /** What can be paid out. Below zero, it has to raise money. */ dividend: number; present: number }
/** Values a bank by what it can pay out while keeping enough capital. */
export function bankDividends({ capital, years, target, costOfEquity: ke, growth: g }: BankDividends): { rows: BankPayout[]; terminal: number; value: number; toBook: number; steps: Working[] } {
  positive('A bank needs capital above zero.', capital);
  need(years.length > 0 && years.length <= 30 && years.every((y) => allFinite(y.netIncome, y.assets) && y.assets > 0), 'Give 1 to 30 years of earnings and risk-weighted assets.');
  need(target > 0 && target < 1, 'The capital ratio runs from above 0% to under 100%.');
  need(ke > 0 && g > -1 && g < ke, 'Growth forever has to stay below the cost of equity.');
  let held = capital;
  const rows = years.map((y, i): BankPayout => { const needed = target * y.assets, dividend = held + y.netIncome - needed; held = needed; return { year: i + 1, netIncome: y.netIncome, needed, dividend, present: dividend / growthFactor(ke, i + 1) }; });
  const next = last(rows).netIncome * (1 + g) - g * held, short = rows.filter((r) => r.dividend < 0), n = rows.length, when = short.length === 1 ? `year ${short[0].year}` : short.length < n ? `${short.length} of the ${n} years` : n === 2 ? 'both years' : `all ${n} years`;
  need(next > 0, 'After the forecast this bank would need more capital for its growth than it earns, so it would never pay anything out. Slower growth fixes that.');
  const terminal = next / (ke - g), later = terminal / growthFactor(ke, rows.length), early = sum(rows.map((r) => r.present)), value = early + later;
  return { rows, terminal, value, toBook: value / capital, steps: [
    { ...work('Dividends in the forecast', early, 'usdm', `The bank keeps ${pct(target)} of its risk-weighted assets as capital and pays out everything above that. Discount what it pays out at ${pct(ke)}.${capital > rows[0].needed + 0.0005 && rows[0].dividend > 0 ? ` In year 1 ${rows[0].netIncome > 0.0005 ? 'that is more than it earns' : `it ${nothing(rows[0].netIncome) ? 'earns nothing' : 'loses money'} and can still pay out ${$(rows[0].dividend)}`}, because it starts with more capital than it needs.` : ''}${!short.length ? '' : ` In ${when} it does not earn enough to keep that much, so shareholders have to put ${$(-sum(short.map((r) => r.dividend)))} in${short.length === 1 ? '' : ' altogether'}.`}`), show: { type: 'table', head: ['', ...rows.map((r) => `Year ${r.year}`)], unit: 'usdm', rows: [['Net income', ...rows.map((r) => r.netIncome)], ['Capital needed', ...rows.map((r) => r.needed)], ['Can be paid out', ...rows.map((r) => r.dividend)], ['Worth today', ...rows.map((r) => r.present)]], totals: [2, 3] } },
    work('Dividends after that', terminal, 'usdm', `The year after, it earns ${$(last(rows).netIncome * (1 + g))}${g === 0 ? ' and needs no more capital, because it no longer grows' : g > 0 ? ` and has to keep ${$(g * held)} of that as capital, because it grows` : ` and can also pay out ${$(-g * held)} of its capital, because it shrinks`}. Divide what it can pay out by the cost of equity less growth.`, `${$(next)} / (${plus([ke, -g], pct)}) = ${$(terminal)}`),
    work('Value of the shares', value, 'usdm', 'Bring that back to today and add the dividends in the forecast.', `${plus([early, later])} = ${$(value)}`),
    work('Against capital', value / capital, 'x', 'Divide by the capital it has today, which is close to its tangible book value.', `${$(value)} / ${$(capital)} = ${times(value / capital)}`),
  ] };
}

// ------------------------------------------------------------------------------------------------ insurers

export interface InsurerInput {
  /** Premiums earned in the year. */
  premiums: number;
  /** Claims, with the cost of settling them. */
  losses: number;
  /** Commissions, staff and other running costs. */
  expenses: number;
  /** Earned by investing premiums until claims are paid. */
  investmentIncome: number;
  tax?: number;
  /** Average over the year. */
  equity: number;
}
/** A property and casualty insurer’s year. Both ratios are on earned premiums, as companies report them. State filings put expenses over written premiums. */
export function insurerYear({ premiums, losses, expenses, investmentIncome, tax = 0.25, equity }: InsurerInput): { lossRatio: number; expenseRatio: number; combined: number; underwriting: number; netIncome: number; roe: number; steps: Working[] } {
  notBelow('Claims, expenses and investment income are amounts of zero or more.', losses, expenses, investmentIncome);
  positive('An insurer needs premiums and equity above zero.', premiums, equity);
  checkTax(tax);
  const lossRatio = losses / premiums, expenseRatio = expenses / premiums, combined = lossRatio + expenseRatio, underwriting = premiums - losses - expenses, preTax = underwriting + investmentIncome, netIncome = taxed(preTax, tax), out = say(combined * 100, 'usd');
  return { lossRatio, expenseRatio, combined, underwriting, netIncome, roe: netIncome / equity, steps: [
    work('Loss ratio', lossRatio, 'pct', 'Divide claims by the premiums earned.', `${$(losses)} / ${$(premiums)} = ${pct(lossRatio)}`),
    work('Expense ratio', expenseRatio, 'pct', 'Do the same with the running costs.', `${$(expenses)} / ${$(premiums)} = ${pct(expenseRatio)}`),
    work('Combined ratio', combined, 'pct', `Add the two. For every $100 of premiums, ${out} goes out in claims and costs, so ${combined < 1 ? 'the insurance itself makes money' : combined > 1 ? 'the insurance itself loses money, and any profit has to come from investing' : 'the insurance itself breaks even'}.`, `${plus([lossRatio, expenseRatio], pct)} = ${pct(combined)}`),
    work('Net income', netIncome, 'usdm', `Insurers invest premiums until claims are paid. ${underwriting === 0 ? 'The insurance broke even, so what that earned is all the profit there is' : `Add what that earned to the ${$(Math.abs(underwriting))} ${underwriting < 0 ? 'lost' : 'made'} on insurance`}.${preTax > 0 ? ` Take off tax at ${pct(tax)}.` : ''}`, preTax > 0 ? `(${plus([underwriting, investmentIncome])}) * (1 - ${pct(tax)}) = ${$(netIncome)}` : `${plus([underwriting, investmentIncome])} = ${$(netIncome)}`),
    work('Return on equity', netIncome / equity, 'pct', 'Divide by average equity. Insurers trade on price to book, and this return decides what that multiple should be.', `${$(netIncome)} / ${$(equity)} = ${pct(netIncome / equity)}`),
  ] };
}

// ------------------------------------------------------------------------------------------------ property

export interface FfoInput {
  netIncome: number;
  /** Depreciation and amortization of buildings, not of office equipment. */
  depreciation: number;
  /** Gains on selling property. A loss is below zero. */
  gains?: number;
  /** Write-downs of property. */
  impairments?: number;
  /** Spending that keeps the buildings as they are. */
  upkeep?: number;
  /** Rent counted as revenue and not received yet, because the lease starts cheap and rises. Below zero when it came in first. */
  unpaidRent?: number;
  /** Diluted, in millions. */
  shares: number;
  /** Share price, for the multiple. */
  price?: number;
}
/** What a property company earns before the depreciation that its buildings do not really suffer. */
export function fundsFromOperations({ netIncome, depreciation, gains = 0, impairments = 0, upkeep = 0, unpaidRent = 0, shares, price }: FfoInput): { ffo: number; affo: number; perShare: number; adjustedPerShare: number; multiple: number | null; steps: Working[] } {
  need(allFinite(netIncome, gains, unpaidRent), 'Net income, gains and unpaid rent have to be numbers.');
  notBelow('Depreciation, write-downs and upkeep are amounts of zero or more.', depreciation, impairments, upkeep);
  positive('This needs a share count above zero.', shares);
  need(price === undefined || price > 0, 'A share price has to be above zero.');
  const ffo = netIncome + depreciation - gains + impairments, affo = ffo - upkeep - unpaidRent, perShare = ffo / shares, multiple = price !== undefined && ffo > 0 ? price / perShare : null;
  const parts = [netIncome, depreciation, ...(gains ? [-gains] : []), ...(impairments ? [impairments] : [])], off = [...(upkeep ? ['the spending that keeps the buildings in shape'] : []), ...(unpaidRent > 0 ? ['the rent that has been counted and not received'] : [])];
  return { ffo, affo, perShare, adjustedPerShare: affo / shares, multiple, steps: [
    work('Funds from operations', ffo, 'usdm', `Add back the depreciation of buildings, because a well-kept building does not wear out the way the accounts say.${gains ? ` Take out the ${gains > 0 ? 'gain' : 'loss'} on property sold, because it happens once.` : ''}${impairments ? ' Add back write-downs, which use no cash.' : ''}`, `${plus(parts)} = ${$(ffo)}`),
    ...(upkeep || unpaidRent ? [work('Adjusted funds from operations', affo, 'usdm', `${off.length ? `Take off ${off.join(', and ')}. ` : ''}${unpaidRent < 0 ? 'Add the rent that came in before it was counted. ' : ''}This is closer to the cash that can be paid out. Companies do not all work it out the same way.`, `${plus([ffo, ...(upkeep ? [-upkeep] : []), ...(unpaidRent ? [-unpaidRent] : [])])} = ${$(affo)}`)] : []),
    work('Per share', perShare, 'ps', 'Divide by the diluted shares.', `${$(ffo)} / ${num(shares)}m = ${ps(perShare)}`),
    ...(multiple !== null ? [work('Price/FFO', multiple, 'x', 'Divide the share price by it. This is the P/E of the property world.', `${ps(price!)} / ${ps(perShare)} = ${times(multiple)}`)] : []),
  ] };
}

/** What a building is worth at one cap rate and at another. Value moves the opposite way, and by more than people expect. */
export function capRateMove({ noi, from, to }: { noi: number; from: number; to: number }): { before: number; after: number; change: number; steps: Working[] } {
  positive('This needs income and cap rates above zero.', noi, from, to);
  const before = noi / from, after = noi / to, change = after / before - 1, points = num(Math.abs(to - from) * 100);
  return { before, after, change, steps: [
    work('Before', before, 'usdm', `Divide the net operating income by the cap rate. At ${pct(from)}, that is the same as paying ${times(1 / from)} the income.`, `${$(noi)} / ${pct(from)} = ${$(before)}`),
    work('After', after, 'usdm', `The income is the same. Buyers now ask for ${pct(to)} a year on what they pay${to > from ? ', so they pay less' : to < from ? ', so they pay more' : ''}.`, `${$(noi)} / ${pct(to)} = ${$(after)}`),
    work('Change', change, 'pct', change === 0 ? 'Nothing changed.' : `The cap rate ${to > from ? 'rose' : 'fell'} ${points} ${points === '1' ? 'point' : 'points'}, and the value ${change < 0 ? 'fell' : 'rose'} ${about(Math.abs(change))}.`, `${pct(from)} / ${pct(to)} - 1 = ${pct(change)}`),
  ] };
}
export interface Property { name: string; /** Net operating income: rent less the cost of running the buildings, before interest and depreciation. */ noi: number; capRate: number }
export interface NavInput { properties: readonly Property[]; claims?: Claims; stack?: Stack; /** Today’s share price, to compare. It needs the shares too. */ price?: number }
/** Net asset value of a property company: every building at today’s value, less what is owed. */
export function propertyNav({ properties, claims = {}, stack, price }: NavInput): { rows: { name: string; value: number }[]; assets: number; nav: number; perShare: number | null; /** The cap rate that today’s share price stands for. Null without a price. */ implied: number | null; steps: Working[] } {
  need(properties.length > 0, 'Give at least one property.');
  positive('Every property needs an income and a cap rate above zero.', ...properties.flatMap((p) => [p.noi, p.capRate]));
  const rows = properties.map((p) => ({ name: p.name, value: p.noi / p.capRate })), assets = sum(rows.map((r) => r.value)), { equity: nav, price: perShare } = land(assets, claims, stack), noi = sum(properties.map((p) => p.noi)), one = properties.length === 1, sells = noi / assets, walk = claimWords(claims, stack, perShare);
  const now = stack && price !== undefined ? countShares(stack, price) : null, market = now ? price! * now.shares + now.convertibleDebt + netClaims(claims) : 0, implied = market > 0 ? noi / market : null;
  return { rows, assets, nav, perShare, implied, steps: [
    { ...work('Property', assets, 'usdm', one ? 'Divide net operating income by the cap rate that buildings like these sell at.' : `Divide each net operating income by the cap rate that buildings like it sell at, and add them up. Together that is a cap rate of ${about(sells)}.`, one ? `${$(noi)} / ${pct(properties[0].capRate)} = ${$(assets)}` : `${plus(rows.map((r) => r.value))} = ${$(assets)}`), show: { type: 'table', head: ['', 'Income', 'Cap rate', 'Value'], rows: properties.map((p, i) => [p.name, $(p.noi), pct(p.capRate), $(rows[i].value)]) } },
    work('Net asset value', nav, 'usdm', `${claimSay(claims, stack, perShare)}${nothing(nav) ? ' Nothing is left.' : nav < 0 ? ' More is owed than the buildings are worth.' : ''}`, walk ? `${$(assets)} ${walk} = ${$(nav)}` : undefined),
    ...(stack ? [shareStep(nav, perShare!, stack, price !== undefined && perShare! > 0 ? against(price, perShare!) : '', 'Per share')] : []),
    ...(implied !== null ? [work('Implied cap rate', implied, 'pct', `Now turn it around. At ${ps(price!)} a share, the market values the buildings at ${$(market)}, and the income is ${about(implied)} of that. ${Math.abs(implied / sells - 1) < 0.005 ? 'That is what such buildings sell at.' : implied > sells ? 'Such buildings sell at a lower rate, so the shares are the cheaper way to own them.' : 'Such buildings sell at a higher rate, so buying them directly is cheaper than buying the shares.'}`, `${$(noi)} / ${$(market)} = ${pct(implied)}`)] : []),
  ] };
}

// ------------------------------------------------------------------------------------------------ software

/** Growth plus margin. Investors accept losses from a company that grows fast enough, and slow growth from one that makes enough money. */
export function ruleOf40({ growth, margin }: { growth: number; margin: number }): { score: number; passes: boolean; steps: Working[] } {
  need(allFinite(growth, margin) && growth > -1, 'This needs a growth rate and a margin.');
  const score = growth + margin, passes = score >= 0.4 - 1e-9;
  return { score, passes, steps: [work('Growth plus margin', score, 'pct', `Add revenue growth to the margin. That can be the free cash flow or the EBITDA margin, as long as every company is measured the same way. ${passes ? 'It is 40% or more, which investors read as a healthy balance.' : 'It is under 40%, so investors will ask for faster growth or more profit.'}`, `${plus([growth, margin], pct)} = ${pct(score)}`)] };
}
export interface RetentionInput { /** Yearly recurring revenue from the customers there were a year ago. */ opening: number; /** What they buy on top. */ expansion: number; /** What they cut back. */ contraction: number; /** What left with customers who quit. */ churn: number }
/** How much last year’s customers are paying today. New customers do not count. */
export function retention({ opening, expansion, contraction, churn }: RetentionInput): { net: number; gross: number; closing: number; steps: Working[] } {
  positive('This needs recurring revenue to start from.', opening);
  notBelow('Expansion, cutbacks and churn are amounts of zero or more.', expansion, contraction, churn);
  need(contraction + churn <= opening, 'Customers cannot cut back by more than they were paying.');
  const closing = opening + expansion - contraction - churn, net = closing / opening, gross = (opening - contraction - churn) / opening;
  return { net, gross, closing, steps: [
    work('Same customers today', closing, 'usdm', 'Start with what they paid a year ago. Add what they buy on top, and take off cutbacks and customers who left.', `${plus([opening, expansion, -contraction, -churn])} = ${$(closing)}`),
    work('Net revenue retention', net, 'pct', net === 1 ? 'What was lost and what was added cancel out.' : `Divide by where they started. The company would ${net > 1 ? `grow ${about(net - 1)}` : `shrink ${about(1 - net)}`} with no new customers at all.`, `${$(closing)} / ${$(opening)} = ${pct(net)}`),
    work('Gross revenue retention', gross, 'pct', 'Leave out what they bought on top. This one can never be above 100%.', `(${plus([opening, -contraction, -churn])}) / ${$(opening)} = ${pct(gross)}`),
  ] };
}
export interface GrowthPeer { name: string; evRevenue: number; growth: number }
/** Revenue multiples with growth taken into account: turns of revenue for each point of growth. */
export function growthAdjusted(peers: readonly GrowthPeer[]): { rows: (GrowthPeer & { perPoint: number })[]; cheapest: number; say: Rich; steps: Working[] } {
  need(peers.length > 1, 'Give at least two companies to compare.');
  positive('Every company needs a revenue multiple and growth above zero.', ...peers.flatMap((p) => [p.evRevenue, p.growth]));
  const rows = peers.map((p) => ({ ...p, perPoint: p.evRevenue / (p.growth * 100) })), by = (of: (r: (typeof rows)[number]) => number) => rows.reduce((best, r, i) => (of(r) < of(rows[best]) ? i : best), 0), plain = by((r) => r.evRevenue), least = by((r) => r.perPoint), ties = rows.filter((r) => Math.abs(r.perPoint / rows[least].perPoint - 1) < 1e-9), cheapest = ties.includes(rows[plain]) ? plain : least;
  return { rows, cheapest, say: ties.length > 1 ? `${ties.includes(rows[plain]) ? '' : `${rows[plain].name} has the lowest multiple. `}With growth taken into account, ${list(ties.map((r) => r.name))} cost the same.` : cheapest === plain ? `${rows[cheapest].name} is the cheapest of the group, with or without growth taken into account.` : `${rows[plain].name} has the lowest multiple. For the growth it brings, ${rows[cheapest].name} is cheaper.`, steps: rows.map((r) => work(r.name, r.perPoint, 'x', `Divide the multiple by the points of growth.`, `${times(r.evRevenue)} / ${num(r.growth * 100, 1)} = ${num(r.perPoint, 3)}x`)) };
}

// ------------------------------------------------------------------------------------------------ companies that rent a lot

/** What a year of rent stands for as debt. Eight times is the old rule of thumb for airlines and shops. Use the lease liability instead when the company reports one. */
export const RENT_TIMES = 8;
export interface LeaseInput { ev: number; ebitda: number; /** A year of rent on operating leases. */ rent: number; /** The value of the leases. Left out: eight times the rent. */ leases?: number }
/** Enterprise value with the leases in it, over EBITDAR. It puts companies that own and companies that rent on the same footing. Under IFRS nearly every lease is debt already and its rent is not in EBITDA, so for those companies plain EV/EBITDA does the same job. */
export function leaseAdjusted({ ev, ebitda, rent, leases = rent * RENT_TIMES }: LeaseInput): { ebitdar: number; leases: number; adjustedEv: number; multiple: number; plain: number | null; steps: Working[] } {
  notBelow('Rent and leases are amounts of zero or more.', rent, leases);
  need(allFinite(ev, ebitda) && ev + leases > 0 && ebitda + rent > 0, 'This needs a value and EBITDAR above zero.');
  const ebitdar = ebitda + rent, adjustedEv = ev + leases, multiple = adjustedEv / ebitdar;
  return { ebitdar, leases, adjustedEv, multiple, plain: ebitda > 0 && ev > 0 ? ev / ebitda : null, steps: [
    work('EBITDAR', ebitdar, 'usdm', 'Add the rent back to EBITDA. A company that owns its stores or planes pays no rent, so its EBITDA has none in it.', `${plus([ebitda, rent])} = ${$(ebitdar)}`),
    work('Leases as debt', leases, 'usdm', leases === rent * RENT_TIMES ? `The company has promised to pay this rent for years, which makes it a lot like debt. A common shortcut is ${RENT_TIMES} times a year of rent.` : 'The company has promised to pay this rent for years, which makes it a lot like debt.', leases === rent * RENT_TIMES ? `${RENT_TIMES} * ${$(rent)} = ${$(leases)}` : undefined),
    work('Adjusted enterprise value', adjustedEv, 'usdm', 'Add the leases to enterprise value. The rent is out of the earnings, so the landlord’s claim has to be in the value.', `${plus([ev, leases])} = ${$(adjustedEv)}`),
    work('Adjusted EV/EBITDAR', multiple, 'x', 'Divide the value by EBITDAR, now that both treat rent the same way.', `${$(adjustedEv)} / ${$(ebitdar)} = ${times(multiple)}`),
  ] };
}
/** The same business twice: once it owns its stores, once it sold them and rents them back. EV/EBITDA says they are different companies. EV/EBITDAR sees through it. */
export function ownOrRent({ ebitdar, ev, rent, leases = rent * RENT_TIMES }: { /** For the one that owns, EBITDAR and EBITDA are the same. */ ebitdar: number; /** With the stores in it. */ ev: number; rent: number; leases?: number }): { owns: { ev: number; ebitda: number; plain: number; adjusted: number }; rents: { ev: number; ebitda: number; plain: number; adjusted: number }; say: Rich } {
  positive('This needs a value, EBITDAR, rent and leases above zero.', ebitdar, ev, rent, leases);
  need(rent < ebitdar && leases < ev, 'The rent has to be less than EBITDAR, and the leases have to be worth less than the whole business.');
  const side = (x: number, e: number, r: number, l: number) => ({ ev: x, ebitda: e, plain: x / e, adjusted: leaseAdjusted({ ev: x, ebitda: e, rent: r, leases: l }).multiple }), owns = side(ev, ebitdar, 0, 0), rents = side(ev - leases, ebitdar - rent, rent, leases), gap = rents.plain / owns.plain - 1;
  return { owns, rents, say: `Owning, it trades at ${times(owns.plain)} EBITDA. Renting, the same business trades at ${times(rents.plain)}${Math.abs(gap) < 0.005 ? ', which happens to be the same here' : `, so it looks ${gap > 0 ? 'more expensive' : 'cheaper'}`}. On EBITDAR, with the leases in the value, both are at ${times(owns.adjusted)}.` };
}

// ------------------------------------------------------------------------------------------------ utilities

export interface UtilityInput {
  /** What the regulator lets it earn on: plants and lines, less depreciation. */
  rateBase: number;
  /** The part paid for by shareholders. The rest is debt. */
  equityShare: number;
  /** The return on equity the regulator allows. */
  allowedReturn: number;
  debtCost: number;
  /** Fuel, staff and repairs. Customers pay for these with nothing added. */
  operating: number;
  depreciation: number;
  capex: number;
  tax?: number;
}
/** What a regulated utility may charge and earn. It earns on what it has built, so spending is how it grows. For what investors pay for the shareholders’ part of the rate base, use `priceToBook` with the allowed return. */
export function utilityYear({ rateBase, equityShare, allowedReturn, debtCost, operating, depreciation, capex, tax = 0.25 }: UtilityInput): { netIncome: number; revenue: number; nextRateBase: number; growth: number; steps: Working[] } {
  positive('A utility needs a rate base and an allowed return above zero.', rateBase, allowedReturn);
  need(equityShare > 0 && equityShare <= 1, 'The part paid for by shareholders runs from above 0% to 100%.');
  notBelow('Costs, depreciation and spending are amounts of zero or more.', debtCost, operating, depreciation, capex);
  checkTax(tax);
  const netIncome = rateBase * equityShare * allowedReturn, interest = rateBase * (1 - equityShare) * debtCost, beforeTax = netIncome / (1 - tax), revenue = operating + depreciation + interest + beforeTax, nextRateBase = rateBase + capex - depreciation, growth = nextRateBase / rateBase - 1;
  need(nextRateBase > 0, 'Depreciation cannot take the rate base below zero.');
  return { netIncome, revenue, nextRateBase, growth, steps: [
    work('Allowed profit', netIncome, 'usdm', 'Multiply the rate base by the part shareholders paid for and by the return the regulator allows.', `${$(rateBase)} * ${pct(equityShare)} * ${pct(allowedReturn)} = ${$(netIncome)}`),
    work('What customers pay', revenue, 'usdm', `Bills cover ${$(operating)} of running costs, ${$(depreciation)} of depreciation, ${$(interest)} of interest, and the profit with its tax on top. The industry calls this the revenue requirement.`, `${plus([operating, depreciation, interest, beforeTax])} = ${$(revenue)}`),
    work('Next year’s rate base', nextRateBase, 'usdm', growth === 0 ? 'New spending only makes up for depreciation, so the rate base and the profit stand still.' : `Add what it builds and take off depreciation. The rate base ${growth > 0 ? 'grows' : 'shrinks'} ${about(Math.abs(growth))}, and the allowed profit does the same.`, `${plus([rateBase, capex, -depreciation])} = ${$(nextRateBase)}`),
  ] };
}

// ------------------------------------------------------------------------------------------------ biotech

/** One step on the way to approval. The cost is spread evenly over its years. */
export interface TrialStage { name: string; years: number; cost: number; /** The chance of getting through it. */ chance: number }
export interface Drug { name: string; stages: readonly TrialStage[]; /** After-tax cash flow in each year on the market, if it gets there. */ profits: readonly number[] }
export interface DrugYear { year: number; what: string; flow: number; /** The chance that the drug is still alive that year. */ chance: number; present: number }
export interface DrugValue { rows: DrugYear[]; /** The chance of reaching the market at all. */ chance: number; value: number; /** The same cash flows if nothing could fail. */ certain: number; steps: Working[] }
/** A drug that may fail: every year’s cash flow times the chance of getting that far, then discounted. The chances carry the risk of failure, so the discount rate should not count it again. */
export function drugValue({ name, stages, profits }: Drug, rate: number): DrugValue {
  need(rate > 0 && rate <= 1, 'The discount rate has to be above 0% and no more than 100%.');
  need(profits.length > 0 && allFinite(...profits), 'Give at least one year of profit after approval.');
  need(stages.every((s) => Number.isInteger(s.years) && s.years >= 1 && s.years <= 15 && allFinite(s.cost) && s.cost >= 0 && s.chance >= 0 && s.chance <= 1), 'Every stage needs 1 to 15 whole years, a cost of zero or more, and a chance between 0% and 100%.');
  let year = 0, alive = 1;
  const rows: DrugYear[] = [], add = (what: string, flow: number) => { year++; rows.push({ year, what, flow, chance: alive, present: (flow * alive) / growthFactor(rate, year) }); };
  for (const s of stages) { for (let k = 0; k < s.years; k++) add(s.name, -s.cost / s.years); alive *= s.chance; }
  for (const p of profits) add('On the market', p);
  const spent = rows.filter((r) => r.what !== 'On the market'), sold = rows.slice(spent.length), cost = sum(spent.map((r) => r.present)), gain = sum(sold.map((r) => r.present)), value = cost + gain, certain = sum(rows.map((r) => r.flow / growthFactor(rate, r.year)));
  return { rows, chance: alive, value, certain, steps: stages.length ? [
    work('Chance of reaching the market', alive, 'pct', stages.length > 1 ? 'Multiply the chances of getting through each stage.' : 'There is one stage left to get through.', stages.length > 1 ? `${stages.map((s) => pct(s.chance)).join(' * ')} = ${pct(alive)}` : undefined),
    work('Cost of getting there', cost, 'usdm', 'Multiply each year’s cost by the chance that the drug is still alive that year, and discount it to today.'),
    work('Profit, times the chance of getting there', gain, 'usdm', `Multiply each year’s profit by the ${about(alive)} chance of getting that far, and discount it to today.`),
    work(`Value of ${name}`, value, 'usdm', `Add the two. If nothing could fail, it would be worth ${$(certain)}.${value < 0 && !nothing(value) ? ' As things are, going on costs more than it can be expected to bring in, so the company would stop.' : ''}`, `${plus([cost, gain])} = ${$(value)}`),
  ] : [
    work('Chance of reaching the market', 1, 'pct', 'It is approved already.'),
    work(`Value of ${name}`, value, 'usdm', `Discount each year’s profit to today.${value < 0 && !nothing(value) ? ' It loses money, so the company would stop selling it.' : ''}`),
  ] };
}
/** A company with several drugs: each one’s value, plus cash, less the cost of running the place. Nobody has to finish a drug that costs more than it can bring in, or keep a head office for it, so neither counts for less than nothing. */
export function pipeline({ drugs, rate, overhead = 0, claims = {}, stack }: { drugs: readonly Drug[]; rate: number; /** What head office will cost over the years, in today’s money. */ overhead?: number; claims?: Claims; stack?: Stack }): { drugs: DrugValue[]; ev: number; equity: number; price: number | null; steps: Working[] } {
  need(drugs.length > 0, 'Give at least one drug.');
  notBelow('Overhead is an amount of zero or more.', overhead);
  const each = drugs.map((d) => drugValue(d, rate)), worth = each.map((d) => (d.value < 0 ? 0 : d.value)), all = [...worth, ...(overhead ? [-overhead] : [])], stops = sum(all) < 0 && !nothing(sum(all)), ev = Math.max(0, sum(all)), { equity, price } = land(ev, claims, stack), walk = claimWords(claims, stack, price);
  return { drugs: each, ev, equity, price, steps: [
    ...each.map((d, i) => work(drugs[i].name, worth[i], 'usdm', d.value < 0 && !nothing(d.value) ? `Going on with it would lose ${$(-d.value)}, so the company would stop, and it counts for nothing.` : drugs[i].stages.length ? `It has ${a(about(d.chance))} chance of reaching the market.` : 'It is approved already.')),
    work('The pipeline', ev, 'usdm', stops ? `Head office will cost ${$(overhead)}, and the drugs are worth ${nothing(sum(worth)) ? 'nothing' : `only ${$(sum(worth))}`}. The company does better to stop and hand out what it has, so this counts for nothing.` : overhead ? 'Add the drugs up and take off what head office will cost.' : all.length > 1 ? 'Add the drugs up.' : 'It has only this one.', stops || all.length < 2 ? undefined : `${plus(all)} = ${$(ev)}`),
    ...(walk ? [work('Equity value', equity, 'usdm', `${claimSay(claims, stack, price)}${claims.cash && equity > 0 && !nothing(equity) && drugs.every((d) => d.stages.length) ? ' For a company with nothing to sell yet, cash is often a large part of the value.' : ''}${belowZero(equity, claims, stack, price)}`, `${$(ev)} ${walk} = ${$(equity)}`)] : []),
    ...(stack ? [shareStep(equity, price!, stack)] : []),
  ] };
}

// ------------------------------------------------------------------------------------------------ groups of businesses

export interface Part { name: string; ebitda: number; multiple: number; /** The share the company owns. All of it unless you say. Then leave the other owners out of the claims. */ owned?: number }
export interface PartsInput { parts: readonly Part[]; /** Yearly head office cost that no part carries, and what it is multiplied by. Left out: the average multiple of the parts. */ overhead?: { cost: number; multiple?: number }; claims?: Claims; stack?: Stack; /** What the whole company trades at today. */ marketEv?: number }
/** Each business at the multiple of its own peers, then added up. */
export function sumOfParts({ parts, overhead, claims = {}, stack, marketEv }: PartsInput): { rows: { name: string; value: number }[]; ev: number; equity: number; price: number | null; /** The one multiple that gives the same value. Null when there is no EBITDA. */ blended: number | null; chart: ChartSpec; steps: Working[] } {
  need(parts.length > 1, 'A sum of the parts needs at least two parts.');
  need(parts.every((p) => allFinite(p.ebitda, p.multiple) && p.multiple >= 0 && (p.owned ?? 1) > 0 && (p.owned ?? 1) <= 1), 'Every part needs EBITDA, a multiple of zero or more, and a share owned of up to 100%.');
  const held = (p: Part) => p.ebitda * (p.owned ?? 1), earned = sum(parts.map(held)), gross = sum(parts.map((p) => held(p) * p.multiple)), rows = parts.map((p) => ({ name: p.name, value: held(p) * p.multiple }));
  if (overhead) notBelow('Head office cost and its multiple are zero or more.', overhead.cost, overhead.multiple ?? 0);
  const factor = overhead ? overhead.multiple ?? (earned > 0 ? gross / earned : 0) : 0, drag = overhead ? overhead.cost * factor : 0, ev = gross - drag, { equity, price } = land(ev, claims, stack), left = earned - (overhead?.cost ?? 0), blended = left > 0 && ev > 0 ? ev / left : null, gap = marketEv !== undefined && ev > 0 ? marketEv / ev - 1 : null, walk = claimWords(claims, stack, price);
  return { rows, ev, equity, price, blended, chart: { kind: 'waterfall', unit: 'usdm', steps: [...rows.map((r) => ({ label: r.name, value: r.value })), ...(drag ? [{ label: 'Head office', value: -drag }] : []), { label: 'Enterprise value', value: ev, total: true }] }, steps: [
    ...parts.map((p, i) => work(p.name, rows[i].value, 'usdm', `Use the multiple of companies like it${p.owned !== undefined && p.owned < 1 ? `, and count only the ${pct(p.owned)} the company owns` : ''}.${p.ebitda < 0 ? ' It loses money, so this takes value away. If it is meant to grow into a profit, value it on revenue instead.' : ''}`, `${$(p.ebitda)} * ${times(p.multiple)}${p.owned !== undefined && p.owned < 1 ? ` * ${pct(p.owned)}` : ''} = ${$(rows[i].value)}`)),
    ...(drag ? [work('Head office', -drag, 'usdm', 'Somebody has to pay for head office, and none of the parts does. Take it off at a multiple too, because the cost comes back every year.', `${$(-overhead!.cost)} * ${times(factor)} = ${$(-drag)}`)] : []),
    work('Enterprise value', ev, 'usdm', `Add them up.${gap === null ? '' : Math.abs(gap) < 0.005 ? ' The company trades at about that.' : ` The company trades ${about(Math.abs(gap))} ${gap < 0 ? 'below that, which people call a conglomerate discount' : 'above that'}.`}`, `${plus([...rows.map((r) => r.value), ...(drag ? [-drag] : [])])} = ${$(ev)}`),
    ...(walk ? [work('Equity value', equity, 'usdm', `${claimSay(claims, stack, price)} Do it once, for the whole company.${belowZero(equity, claims, stack, price)}`, `${$(ev)} ${walk} = ${$(equity)}`)] : []),
    ...(stack ? [shareStep(equity, price!, stack)] : []),
  ] };
}

// ------------------------------------------------------------------------------------------------ closing down

export interface AssetForSale { name: string; /** On the balance sheet. */ book: number; /** The part of that a quick sale brings in. */ recovery: number }
/** Who is owed what. Lower ranks are paid first, and people with the same rank share what is there in proportion. */
export interface Creditor { name: string; amount: number; rank: number }
export interface Payment extends Creditor { paid: number; /** The part of the claim that gets paid. */ recovered: number }
/** What is left when everything is sold and everyone is paid in order. It is the least a company should be worth. */
export function liquidation({ assets, costs = 0, creditors }: { assets: readonly AssetForSale[]; /** Lawyers and sellers, as a share of what the sale brings in. They are paid first. */ costs?: number; creditors: readonly Creditor[] }): { sales: { name: string; value: number }[]; proceeds: number; paid: Payment[]; /** The first group that does not get all of its money. Null when everyone does. */ breaks: string | null; left: number; steps: Working[] } {
  need(assets.length > 0 && assets.every((x) => allFinite(x.book, x.recovery) && x.book >= 0 && x.recovery >= 0), 'Every asset needs a book value and a recovery of zero or more.');
  need(costs >= 0 && costs < 1, 'The cost of selling runs from 0% to under 100%.');
  notBelow('Every claim needs an amount of zero or more, and a rank.', ...creditors.flatMap((c) => [c.amount, c.rank]));
  const sales = assets.map((x) => ({ name: x.name, value: x.book * x.recovery })), gross = sum(sales.map((s) => s.value)), proceeds = gross * (1 - costs), paid: Payment[] = [];
  let left = proceeds;
  for (const rank of [...new Set(creditors.map((c) => c.rank))].sort((x, y) => x - y)) {
    const group = creditors.filter((c) => c.rank === rank), owed = sum(group.map((c) => c.amount)), part = owed > 0 ? Math.min(1, left / owed) : 1;
    for (const c of group) paid.push({ ...c, paid: c.amount * part, recovered: part });
    left = Math.max(0, left - owed);
  }
  const short = paid.filter((p) => p.recovered < 1 - 1e-12 && p.amount > 0), breaks = short.length ? list(short.filter((p) => p.rank === short[0].rank).map((p) => p.name)) : null;
  return { sales, proceeds, paid, breaks, left, steps: [
    { ...work('What the assets bring in', gross, 'usdm', 'Take each asset at what a quick sale would fetch. Cash counts in full. Inventory and equipment bring in much less than they cost.', `${plus(sales.map((s) => s.value))} = ${$(gross)}`), show: { type: 'table', head: ['', 'On the books', 'Fetches', 'Brings in'], rows: assets.map((x, i) => [x.name, $(x.book), pct(x.recovery), $(sales[i].value)]) } },
    ...(costs ? [work('After selling costs', proceeds, 'usdm', 'The people who run the sale are paid first.', `${$(gross)} * (1 - ${pct(costs)}) = ${$(proceeds)}`)] : []),
    ...paid.map((p) => work(p.name, p.paid, 'usdm', p.recovered >= 1 - 1e-12 ? `Owed ${$(p.amount)}, and paid in full.` : p.recovered === 0 ? `Owed ${$(p.amount)}. The money ran out before their turn.` : `Owed ${$(p.amount)}, and paid ${about(p.recovered)} of it.`)),
    work('Left for shareholders', left, 'usdm', left > 0 ? 'Everyone else has been paid, so the rest belongs to shareholders.' : 'Nothing is left for shareholders.'),
  ] };
}
