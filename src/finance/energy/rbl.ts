/**
 * A reserve-based loan: what a bank lends against a producer’s wells, what a price move does to the line, and the ways out when a company owes more than the line allows.
 * What each class counts for, the cap on wells that are not flowing and the share the bank lends are inside the ranges in the US bank regulator’s handbook. Every real loan sets its own.
 */
import type { Block } from '~/core/exercise';
import { sum } from '~/core/num';
import { $, pct } from '../events/words';
import { about, allFinite, need, num, plus, ps, times, work, type Working } from '../tvm';
import { categoryOf, valueGroup, type Category, type CategoryId, type Group } from './reserves';
import { months, notBelow, positive, share } from './units';

/** What a bank counts of each class, after valuing it at its own low price. Banks leave out everything that is not proved. */
export const COUNTS: Record<CategoryId, number> = { pdp: 1, pdnp: 0.7, pud: 0.35, probable: 0, possible: 0 };
/** Wells that are not flowing can be at most this share of what counts. */
export const NOT_FLOWING_MAX = 0.3;
/** What the bank lends against each dollar that counts. */
export const ADVANCE = 0.6;
/** Banks use a price list of their own below the futures price. This cut is for practice. */
export const PRICE_CUT = 0.1;

export interface BaseInput { classes: readonly { category: CategoryId; /** At the bank’s prices, in millions. */ value: number; /** Left out: `COUNTS`. */ keep?: number }[]; advance?: number; cap?: number }
export interface BorrowingBase { rows: { category: Category; value: number; keep: number; counted: number }[]; /** Before and after the cap on wells that are not flowing. */ wanted: number; counted: number; capped: boolean; base: number; table: Block; steps: Working[] }
/** The most a bank will lend, from the value of each class of reserves. */
export function borrowingBase({ classes, advance = ADVANCE, cap = NOT_FLOWING_MAX }: BaseInput): BorrowingBase {
  need(classes.length > 0 && allFinite(...classes.map((c) => c.value)), 'A borrowing base needs the value of at least one class of reserves.');
  share('The advance rate and what each class counts for are shares between 0% and 100%.', advance, ...classes.map((c) => c.keep ?? 0));
  need(cap >= 0 && cap < 1, 'The cap on wells that are not flowing is a share below 100%.');
  // A class worth less than nothing is not lent against, and it does not eat into the others.
  const rows = classes.map((c) => { const keep = c.keep ?? COUNTS[c.category]; return { category: categoryOf(c.category), value: c.value, keep, counted: Math.max(0, c.value) * keep }; });
  const flowing = sum(rows.filter((r) => r.category.id === 'pdp').map((r) => r.counted)), rest = sum(rows.map((r) => r.counted)) - flowing, most = (flowing * cap) / (1 - cap), capped = rest > most + 1e-9, counted = flowing + Math.min(rest, most), wanted = flowing + rest, base = counted * advance, others = rows.length > 1, pdp = rows.filter((r) => r.category.id === 'pdp');
  const none = !pdp.length ? 'No flowing wells stand behind this loan, so the bank lends nothing.' : pdp.every((r) => r.value <= 0) ? 'At the bank’s price the flowing wells leave nothing after what they cost to run, so the bank lends nothing.' : 'The bank counts nothing of what the flowing wells are worth, so it lends nothing.';
  const covered = advance < 1 ? 'so it is covered even if the wells disappoint' : 'so nothing is left to cover wells that disappoint';
  return { rows, wanted, counted, capped, base, table: { type: 'table', head: ['', 'At bank prices', 'Counts for', 'Counted'], rows: [...rows.map((r) => [r.category.short, $(r.value), pct(r.keep), $(r.counted)]), ...(capped ? [['Over the cap', '', '', $(counted - wanted)]] : []), ['Total', $(sum(rows.map((r) => r.value))), '', $(counted)], ['Borrowing base', '', pct(advance), $(base)]], totals: [rows.length + (capped ? 1 : 0), rows.length + (capped ? 2 : 1)] }, steps: [
    ...(others ? [work('Counted after haircuts', wanted, 'usdm', 'The bank values each class at its own low price and counts less of the ones that are further from flowing.', `${plus(rows.map((r) => r.counted))} = ${$(wanted)}`)] : []),
    ...(capped ? [work('After the cap', counted, 'usdm', `Wells that are not flowing can be at most ${pct(cap)} of the total. ${flowing ? `The flowing wells count for ${$(flowing)}, so that is the other ${pct(1 - cap)}.` : 'Nothing that flows counts here, so none of the rest does either.'}`, `${$(flowing)} / (1 - ${pct(cap)}) = ${$(counted)}`)] : []),
    work('Borrowing base', base, 'usdm', !flowing ? none : `The bank ${others ? `lends ${pct(advance)} of that` : rows[0].keep < 1 ? `counts ${pct(rows[0].keep)} of what the flowing wells are worth at its prices and lends ${pct(advance)} of that` : `lends ${pct(advance)} of what the flowing wells are worth at its prices`}, ${covered}.`, `${$(counted)} * ${pct(advance)} = ${$(base)}`),
  ] };
}

export interface Line { base: number; /** The most the banks have promised, when that is less than the base. */ promised?: number; drawn: number; /** Letters of credit use up the line too. */ letters?: number; cash?: number }
/** Cash the company can get its hands on, or how far it is over the line. */
export function liquidity({ base, promised = base, drawn, letters = 0, cash = 0 }: Line): { line: number; room: number; short: number; total: number; steps: Working[] } {
  notBelow('The base, what is drawn, letters of credit and cash are zero or more.', base, promised, drawn, letters, cash);
  const line = Math.min(base, promised), left = line - drawn - letters, room = Math.max(0, left), short = Math.max(0, -left), total = room + cash;
  return { line, room, short, total, steps: [
    short > 0
      ? work('Over the line by', short, 'usdm', `${drawn > line ? 'The company owes more than the line now allows.' : 'What is drawn and the letters of credit come to more than the line now allows.'} It has to fix this, usually within 30 days or over six months.`, `${plus([drawn, ...(letters ? [letters] : []), -line])} = ${$(short)}`)
      : work('Left on the line', room, 'usdm', `${promised < base ? `The banks have promised ${$(promised)}, which is less than the base, so the promise is the limit. ` : ''}Take off what is drawn${letters ? ' and the letters of credit' : ''}.`, `${plus([line, -drawn, ...(letters ? [-letters] : [])])} = ${$(room)}`),
    ...(cash ? [work('Liquidity', total, 'usdm', short > 0 ? 'Nothing is left on the line, so cash is all it has.' : 'Add the cash in the bank.', `${plus([room, cash])} = ${$(total)}`)] : []),
  ] };
}

/** The value of a producer’s reserves at the bank’s price, ready for `borrowingBase`. */
export const atBankPrice = (groups: readonly Group[], market: number, cut = PRICE_CUT): { category: CategoryId; value: number }[] => groups.map((g) => ({ category: g.category, value: valueGroup(g, market * (1 - cut)).value }));

export interface Redetermination { groups: readonly Group[]; /** The futures price at each date. */ spring: number; fall: number; cut?: number; advance?: number; cap?: number; drawn: number; promised?: number; cash?: number }
/** The same wells in spring and in fall. Banks set the base again twice a year, and either side can usually ask for one more. */
export function redetermine({ groups, spring, fall, cut = PRICE_CUT, advance, cap, drawn, promised, cash }: Redetermination): { before: BorrowingBase; after: BorrowingBase; change: number; line: ReturnType<typeof liquidity>; steps: Working[] } {
  positive('Both prices have to be above zero.', spring, fall);
  share('The bank’s price cut is a share between 0% and 100%.', cut);
  const at = (price: number): BorrowingBase => borrowingBase({ classes: atBankPrice(groups, price, cut), advance, cap }), before = at(spring), after = at(fall);
  need(before.base > 0, 'At the first price these wells support no loan at all.');
  const change = after.base / before.base - 1, line = liquidity({ base: after.base, promised, drawn, cash }), price = fall / spring - 1;
  return { before, after, change, line, steps: [
    { ...work('Base in spring', before.base, 'usdm', `Futures are at ${ps(spring)}. The bank uses ${ps(spring * (1 - cut))}, which is ${pct(cut)} lower.`, `${$(before.counted)} * ${pct(advance ?? ADVANCE)} = ${$(before.base)}`), show: before.table },
    { ...work('Base in fall', after.base, 'usdm', `Futures are at ${ps(fall)}, so the bank uses ${ps(fall * (1 - cut))} for the same wells.`, `${$(after.counted)} * ${pct(advance ?? ADVANCE)} = ${$(after.base)}`), show: after.table },
    work('Change in the base', change, 'pct', price === 0 ? 'The price is the same, so the base is too.' : `The price ${price < 0 ? 'fell' : 'rose'} ${about(Math.abs(price))} and the base ${change < 0 ? 'fell' : 'rose'} ${about(Math.abs(change))}. ${Math.abs(change - price) < 1e-9 ? 'The wells that count have no costs here, so the base moves exactly with the price.' : 'Costs do not move with the price, so what the wells leave moves more.'}`, `${$(after.base)} / ${$(before.base)} - 1 = ${about(change)}`),
    ...line.steps,
  ] };
}

export type CureId = 'pay' | 'months' | 'pledge' | 'sell' | 'raise';
export interface Cure { id: CureId; label: string; /** Millions it takes. For `months` it is each month. */ amount: number; how: string; catch: string }
/** The ways to fix a loan that is over its line, and what each one takes. */
export function cures({ short, advance = ADVANCE, cutPerDollar = 0.5, over = 6 }: { short: number; advance?: number; /** How much the base falls for each dollar of wells sold. */ cutPerDollar?: number; /** Months to pay it back in equal parts. */ over?: number }): { list: Cure[]; steps: Working[] } {
  positive('There is something to fix only when the company is over its line.', short, over);
  need(advance > 0 && advance <= 1 && cutPerDollar >= 0 && cutPerDollar < 1, 'The advance rate and the cut for each dollar sold are shares below 100%.');
  need(over > 1, 'Paying it back in parts takes more than one month.');
  const pledge = short / advance, sell = short / (1 - cutPerDollar);
  const list: Cure[] = [
    { id: 'pay', label: 'Pay it back at once', amount: short, how: 'Use cash on hand. Loans usually give about 30 days.', catch: 'That cash was going to drill wells, so production falls later.' },
    { id: 'months', label: 'Pay it back in parts', amount: short / over, how: `Pay the same amount every month for ${months(over)}, usually by drilling less.`, catch: 'Without new wells the base will be lower again at the next review.' },
    { id: 'pledge', label: 'Pledge more wells', amount: pledge, how: 'Give the bank a claim on flowing wells it does not hold yet. ' + (advance < 1 ? 'It lends only a part of their value, so it takes more than the gap.' : 'It lends all of their value, so it takes exactly the gap.'), catch: 'Most of its wells are usually pledged already.' },
    { id: 'sell', label: 'Sell some wells', amount: sell, how: cutPerDollar ? `Every dollar sold pays down debt and also takes about ${ps(cutPerDollar)} off the base, so it takes more than the gap.` : 'Every dollar sold pays down a dollar of debt and the base stays where it is, so it takes exactly the gap.', catch: 'Buyers know the seller has to sell, and prices are low.' },
    { id: 'raise', label: 'Sell bonds or shares', amount: short, how: 'Pay the bank with money from investors.', catch: 'Bonds cost more interest, and some loans cut the base when they are sold. New shares after a fall in price are cheap ones.' },
  ];
  return { list, steps: [
    work(`Every month for ${months(over)}`, short / over, 'usdm', 'Split the gap into equal payments.', `${$(short)} / ${num(over)} = ${$(short / over)}`),
    work('Wells to pledge', pledge, 'usdm', `The bank lends ${pct(advance)} of what flowing wells are worth, so divide the gap by that.`, `${$(short)} / ${pct(advance)} = ${$(pledge)}`),
    work('Wells to sell', sell, 'usdm', cutPerDollar ? `Each dollar of wells sold closes only ${ps(1 - cutPerDollar)} of the gap, because the base falls as well.` : 'Each dollar of wells sold closes a dollar of the gap, because the base does not fall.', `${$(short)} / (1 - ${pct(cutPerDollar)}) = ${$(sell)}`),
  ] };
}
/** What selling wells really does for a company that is over its line. */
export function sellWells({ price, cut }: { price: number; /** What the bank takes off the base for them. */ cut: number }): { closes: number; steps: Working[] } {
  notBelow('The price and the cut in the base are zero or more.', price, cut);
  const closes = price - cut;
  return { closes, steps: [closes < -1e-9 ? work('Widens the gap by', -closes, 'usdm', `The ${$(price)} pays down the loan, but the base falls by ${$(cut)} because those wells are gone. That is more than the sale brings in, so the company ends up further over its line.`, `${plus([cut, -price])} = ${$(-closes)}`)
    : work('Closes the gap by', closes, 'usdm', `The ${$(price)} pays down the loan, and the base falls by ${$(cut)} because those wells are gone.${closes < 1e-9 ? ' The sale does not help the loan at all.' : ''}`, `${plus([price, -cut])} = ${$(closes)}`)] };
}

/** The promise about debt that most producers’ loans have in them, and how far it is from being broken. */
export function leverageTest({ debt, ebitdax, limit = 3.5 }: { debt: number; ebitdax: number; limit?: number }): { ratio: number; passes: boolean; /** More debt it could carry. Below zero when it is over. */ room: number; /** How far EBITDAX can fall before the promise is broken. Below zero when it already is. */ fall: number; steps: Working[] } {
  notBelow('Debt is zero or more.', debt);
  positive('The test needs EBITDAX and a limit above zero.', ebitdax, limit);
  const ratio = debt / ebitdax, passes = ratio <= limit + 1e-12, room = limit * ebitdax - debt, fall = 1 - debt / limit / ebitdax;
  return { ratio, passes, room, fall, steps: [
    work('Debt to EBITDAX', ratio, 'x', `The loan allows ${times(limit)}, so the company ${passes ? 'passes' : 'has broken its promise and needs the banks to agree to something new'}.`, `${$(debt)} / ${$(ebitdax)} = ${times(ratio)}`),
    work(passes ? 'Room for more debt' : 'Debt over the limit', Math.abs(room), 'usdm', passes ? 'This much more debt would take it to the limit.' : 'It would have to pay back this much to pass.', passes ? `${num(limit)} * ${$(ebitdax)} - ${$(debt)} = ${$(room)}` : `${$(debt)} - ${num(limit)} * ${$(ebitdax)} = ${$(-room)}`),
    ...(passes ? [work('How far EBITDAX can fall', fall, 'pct', 'Hold the debt where it is and ask how low EBITDAX can go before the test fails.', `1 - ${$(debt)} / (${num(limit)} * ${$(ebitdax)}) = ${about(fall)}`)] : []),
  ] };
}
