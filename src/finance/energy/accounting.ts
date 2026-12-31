/**
 * How wells get onto a producer’s books: successful efforts beside full cost, depletion by the barrel, the two tests of whether the books say too much, and what a write-down does to the three statements.
 * The rules for full cost are in SEC Regulation S-X, Rule 4-10, and the ceiling test follows the staff’s worked example in Staff Accounting Bulletin topic 12.
 */
import type { Block } from '~/core/exercise';
import { sum } from '~/core/num';
import { $, pct } from '../events/words';
import { allFinite, need, num, plus, ps, work, type Working } from '../tvm';
import { at, mm, notBelow, positive, share, whole } from './units';

// ------------------------------------------------------------------------------------------------ depletion

export interface DepletionInput { /** On the books, after depletion so far, in millions. */ book: number; /** What it will still cost to drill the undeveloped barrels. Only full cost adds this. */ future?: number; /** Millions of boe at the start of the period, by today’s estimate. */ reserves: number; produced: number }
/** Depletion by unit of production: spread the cost over the barrels, and charge it as they come out. */
export function depletion({ book, future = 0, reserves, produced }: DepletionInput): { perBoe: number; expense: number; left: number; steps: Working[] } {
  positive('Depletion needs reserves above zero.', reserves);
  notBelow('Cost and production are zero or more.', book, future, produced);
  need(produced <= reserves + 1e-9, 'It cannot produce more than its reserves.');
  // Money that is still to be spent is spread over the barrels too, but it cannot be charged before it is on the books.
  const perBoe = (book + future) / reserves, due = perBoe * produced, early = due > book + 1e-9, expense = early ? book : due;
  return { perBoe, expense, left: book - expense, steps: [
    work('Cost for each barrel', perBoe, 'ps', `Divide the cost still on the books${future ? ', and what is left to spend on wells that are not drilled yet,' : ''} by the proved barrels.`, `${future ? `(${$(book)} + ${$(future)})` : $(book)} / ${num(reserves)}m = ${ps(perBoe)}`),
    early ? work('Depletion', expense, 'usdm', `At that cost the ${mm(produced)} it pumped would carry ${$(due)}. Only ${$(book)} is on the books so far, and money that has not been spent cannot be charged, so that is all of it.`)
      : work('Depletion', expense, 'usdm', `It pumped ${mm(produced)}. If the estimate of the proved barrels falls, each one carries more cost, and the expense goes up with no change in cash.`, `${ps(perBoe)} * ${num(produced)}m = ${$(expense)}`),
  ] };
}

// ------------------------------------------------------------------------------------------------ the two methods

export type Method = 'successful' | 'full';
export const METHODS: Record<Method, { name: string; dry: string; spread: string; test: string }> = {
  successful: { name: 'Successful efforts', dry: 'A dry exploration well is an expense right away, and so are seismic work and the rent paid to hold land before anyone drills it. A dry well inside a field that is already proved stays on the books.', spread: 'What it keeps on the books is spread field by field. Wells go over the barrels that existing wells will bring up, and leases over all proved barrels.', test: 'It asks first whether the cash a field will bring in, before discounting, covers what is on the books. Only if it does not is the field written down to what it is worth.' },
  full: { name: 'Full cost', dry: 'Dry wells go on the books with the good ones, as part of the cost of finding oil in that country.', spread: 'Everything for a whole country goes into one pool, with the cost of drilling what is not developed yet, and is spread over all proved barrels.', test: 'Every quarter the pool is compared with a ceiling built on the value of proved reserves at 10% and the SEC price. Anything above it is written off for good.' },
};
export interface Program {
  /** Exploration wells, what each one costs in millions, and how many find nothing. */
  wells: number; each: number; dry: number;
  /** Seismic work and the like. */
  seismic?: number;
  /** The share of the barrels that comes out in each year. It adds up to 100%. */
  produced: readonly number[];
  /** Sales less running costs in each year, in millions. The last one carries on. */
  cash: readonly number[];
  tax?: number;
}
export interface BookYear { /** Charged right away. */ exploration: number; depletion: number; preTax: number; netIncome: number; ebitda: number; ebitdax: number; /** Still on the books at the end of the year. */ left: number }
/** The same wells under both methods, year by year. All of the drilling happens at the start of the first year. */
export function sideBySide({ wells, each, dry, seismic = 0, produced, cash, tax = 0.25 }: Program): { successful: BookYear[]; full: BookYear[]; table: Block; steps: Working[] } {
  positive('A drilling program needs wells and a cost.', wells, each);
  need(dry >= 0 && dry <= wells, 'There cannot be more dry wells than wells.');
  need(produced.length > 0 && Math.abs(sum(produced) - 1) < 1e-6 && produced.every((x) => x >= 0), 'The shares of the barrels produced each year have to add up to 100%.');
  need(cash.length > 0 && allFinite(...cash), 'Give what the wells bring in for at least one year.');
  share('Tax is a share between 0% and 100%.', tax);
  notBelow('Seismic work costs zero or more.', seismic);
  const spent = wells * each + seismic, gone = dry * each + seismic, run = (kept: number, now: number): BookYear[] => {
    let left = kept;
    return produced.map((part, i): BookYear => { const exploration = i === 0 ? now : 0, used = kept * part, ebitda = at(cash, i) - exploration, preTax = ebitda - used; left -= used; return { exploration, depletion: used, preTax, netIncome: preTax * (1 - tax), ebitda, ebitdax: ebitda + exploration, left }; });
  };
  const successful = run(spent - gone, gone), full = run(spent, 0), [s, f] = [successful[0], full[0]], n = produced.length, some = Math.min(n, 3), later = <K extends keyof BookYear>(rows: BookYear[], k: K) => sum(rows.map((r) => r[k]));
  // The two differ only by what is charged at once, less the part of it that depletion brings into the first year anyway.
  const apart = gone * (1 - produced[0]) > 1e-9;
  const line = (label: string, k: keyof BookYear, sign = 1): (string | number)[] => [label, ...successful.slice(0, some).map((r) => sign * r[k]), ...full.slice(0, some).map((r) => sign * r[k])], heads = (name: string) => Array.from({ length: some }, (_, i) => `${name}, year ${i + 1}`);
  return { successful, full, table: { type: 'table', unit: 'usdm', head: ['', ...heads('Successful efforts'), ...heads('Full cost')], rows: [line('EBITDAX', 'ebitdax'), line('Exploration', 'exploration', -1), line('EBITDA', 'ebitda'), line('Depletion', 'depletion', -1), line('Pre-tax income', 'preTax'), line('Net income', 'netIncome'), line('Left on the books', 'left')], totals: [2, 5] }, steps: [
    work('Charged at once under successful efforts', gone, 'usdm', !gone ? 'Nothing was dry, so there is nothing to charge at once.' : dry ? `${dry < wells ? `${whole(dry)} of the ${whole(wells)} wells` : wells === 1 ? 'The only well' : `All ${whole(wells)} wells`} found nothing${seismic ? `, and seismic work cost ${$(seismic)}` : ''}. All of that is an expense in the first year.` : `No well was dry. Seismic work cost ${$(seismic)}, and that is an expense in the first year.`, dry ? `${whole(dry)} * ${$(each)}${seismic ? ` + ${$(seismic)}` : ''} = ${$(gone)}` : undefined),
    work('First year under successful efforts', s.exploration + s.depletion, 'usdm', `Add the first year of depletion on the ${$(spent - gone)} that stays on the books.`, `${$(s.exploration)} + ${$(spent - gone)} * ${pct(produced[0])} = ${$(s.exploration + s.depletion)}`),
    work('First year under full cost', f.depletion, 'usdm', `All ${$(spent)} goes on the books and is spread over the barrels.`, `${$(spent)} * ${pct(produced[0])} = ${$(f.depletion)}`),
    work('Over the whole life', later(full, 'depletion'), 'usdm', apart ? 'Both charge the same total in the end. Full cost shows more profit early and less later. The cash is the same in every year, and so is EBITDAX.' : gone ? 'All of the barrels come out in the first year, so both methods charge the same total in that year.' : 'Nothing was charged at once, so both methods show the same numbers in every year.', `${$(later(successful, 'exploration'))} + ${$(later(successful, 'depletion'))} = ${$(later(full, 'depletion'))}`),
  ] };
}

// ------------------------------------------------------------------------------------------------ are the books still right

export interface WriteDown { /** Before tax. Zero when the test is passed. */ writeDown: number; deferredTax: number; /** What it does to net income. */ netIncome: number; steps: Working[] }
export interface Ceiling {
  /** The pool on the books, after depletion so far. */
  book: number;
  /** Proved reserves at 10% and the SEC price, after what it costs to drill them. */
  value: number;
  /** Land that is not being depleted yet, and unproved land at the lower of cost and what it is worth. */
  unproved?: number;
  /** What the tax return still has to deduct. */
  basis?: number;
  tax?: number;
  /** Give these when they are known. Left out, they come from the tax basis. */
  bookTax?: number; ceilingTax?: number;
}
/**
 * The full cost ceiling test. Both sides are compared after tax: the pool less the deferred tax that goes with it, and the ceiling less the tax those barrels will pay.
 * The gap is after tax, so the write-down is that gap divided by one minus the tax rate, for as long as there is deferred tax left to come off with it.
 * Neither side goes below zero: barrels that would bring a tax loss do not raise the ceiling, a tax basis above the books does not raise the pool, and barrels that lose money are not proved, so they count as zero.
 */
export function ceilingTest({ book, value, unproved = 0, basis = 0, tax = 0.25, bookTax = tax * (book - basis), ceilingTax = Math.max(0, tax * (Math.max(0, value) + unproved - basis)) }: Ceiling): WriteDown & { netBook: number; ceiling: number; excess: number } {
  notBelow('The pool, the land and the tax basis are zero or more.', book, unproved, basis);
  need(allFinite(value, bookTax, ceilingTax) && tax >= 0 && tax < 1, 'The value and the taxes have to be numbers, and the tax rate a share below 100%.');
  const worth = Math.max(0, value);
  need(bookTax <= book && ceilingTax <= worth + unproved, 'The tax on either side cannot be more than what it is taken off.');
  const held = Math.max(0, bookTax), netBook = book - held, ceiling = worth + unproved - ceilingTax, excess = Math.max(0, netBook - ceiling), full = excess / (1 - tax), short = full > excess + held + 1e-9, writeDown = short ? excess + held : full, deferredTax = writeDown - excess, even = Math.abs(ceiling - netBook) < 1e-9;
  return { netBook, ceiling, excess, writeDown, deferredTax, netIncome: 0 - excess, steps: [
    work('On the books, after tax', netBook, 'usdm', held ? 'Take the pool and subtract the deferred tax that goes with it.' : 'No deferred tax goes with the pool, so nothing comes off it.', held ? `${plus([book, -held])} = ${$(netBook)}` : undefined),
    work('The ceiling', ceiling, 'usdm', value < 0 ? `At the SEC price these barrels would lose money, so they are not proved and count as zero.${unproved ? ` That leaves the land${ceilingTax ? ', less the income tax on what it is worth' : ''}.` : ''}` : ceilingTax ? `Take proved reserves at 10% and the SEC price${unproved ? ', add the land that is not proved' : ''}, and subtract the income tax those barrels will pay.` : `Take proved reserves at 10% and the SEC price${unproved ? ', and add the land that is not proved' : ''}. ${tax ? 'The tax return still has at least that much to deduct, so no income tax comes off.' : 'There is no income tax to take off.'}`, ceilingTax || unproved ? `${plus([worth, ...(unproved ? [unproved] : []), ...(ceilingTax ? [-ceilingTax] : [])])} = ${$(ceiling)}` : undefined),
    ...(excess > 0 ? [work('Over the ceiling', excess, 'usdm', 'The books say more than the rule allows. This gap is after tax, and it is what net income loses.', `${plus([netBook, -ceiling])} = ${$(excess)}`), work('Write-down before tax', writeDown, 'usdm', `${!deferredTax ? 'There is no deferred tax to come off with it, so the write-down is the whole gap.' : short ? `Only ${$(held)} of deferred tax is there to come off, so add that to the gap.` : `Divide by one minus the tax rate. The other ${$(deferredTax)} comes off deferred tax.`} No cash moves, and it is never written back up, even if prices recover next quarter.`, !deferredTax ? undefined : short ? `${plus([excess, held])} = ${$(writeDown)}` : `${$(excess)} / (1 - ${pct(tax)}) = ${$(writeDown)}`)] : [work('Room under the ceiling', ceiling - netBook, 'usdm', even ? 'The books are exactly at the ceiling, so nothing is written down. Any lower price would bring a write-down.' : 'The books are below the ceiling, so nothing is written down. A lower price would eat into this first.', `${plus([ceiling, -netBook])} = ${$(ceiling - netBook)}`)]),
  ] };
}
/** The test for a field under successful efforts. It uses the company’s own view of prices, and it only bites when the cash falls short before discounting. */
export function impairmentTest({ book, undiscounted, fair, tax = 0.25 }: { book: number; /** All the cash the field will bring in, with nothing taken off for time. */ undiscounted: number; /** What a buyer would pay, usually from discounted cash. */ fair: number; tax?: number }): WriteDown & { passes: boolean } {
  notBelow('The book value and the fair value are zero or more.', book, fair);
  need(Number.isFinite(undiscounted) && tax >= 0 && tax < 1, 'The cash has to be a number, and the tax rate a share below 100%.');
  const passes = undiscounted >= book, writeDown = passes ? 0 : Math.max(0, book - fair), deferredTax = writeDown * tax;
  return { passes, writeDown, deferredTax, netIncome: deferredTax - writeDown, steps: [
    work(passes ? 'Cash beyond the books' : 'Cash short of the books', Math.abs(undiscounted - book), 'usdm', passes ? `Before discounting, the field brings in at least what is on the books. It passes, and nothing is written down${fair < book ? `, even though a buyer would pay only ${$(fair)}` : ''}.` : 'Even before discounting, the field does not bring in what is on the books, so it fails.', passes ? `${plus([undiscounted, -book])} = ${$(undiscounted - book)}` : `${plus([book, -undiscounted])} = ${$(book - undiscounted)}`),
    ...(passes ? [] : [work('Write-down before tax', writeDown, 'usdm', !writeDown ? 'A buyer would still pay at least what is on the books, so there is nothing to write down.' : `Now write it down to what it is worth.${fair < undiscounted ? ` That is a second and lower number, so being ${$(book - undiscounted)} short costs ${$(writeDown)}.` : ''}`, writeDown > 0 ? `${plus([book, -fair])} = ${$(writeDown)}` : undefined)]),
  ] };
}

// ------------------------------------------------------------------------------------------------ the statements

export interface Effects { income: [string, number][]; cash: [string, number][]; balance: [string, number][]; steps: Working[] }
/** A change in the oil price through the three statements, for a year of production. Costs that do not depend on the price stay where they are, and so does depletion. */
export function priceEffects({ barrels, change, productionTax, hedged = 0, tax = 0.25 }: { /** Millions a year, after royalty. */ barrels: number; /** Dollars for each barrel. Below zero for a fall. */ change: number; /** As a share of sales. */ productionTax: number; /** The part of the barrels that is swapped. */ hedged?: number; tax?: number }): Effects & { preTax: number; netIncome: number } {
  positive('This needs barrels to sell.', barrels);
  need(Number.isFinite(change) && change !== 0, 'This needs a change in the price.');
  share('Production tax, income tax and the part that is hedged are shares between 0% and 100%.', productionTax, hedged, tax);
  // Production tax is charged on the oil that is sold, whatever the swaps pay.
  const sales = barrels * change, back = 0 - sales * hedged, severance = 0 - sales * productionTax, preTax = sales + back + severance, incomeTax = 0 - preTax * tax, netIncome = preTax + incomeTax, moves = change < 0 ? 'falls' : 'rises';
  return { preTax, netIncome, income: [['Revenue', sales], ...(hedged ? [['Swaps', back] as [string, number]] : []), ['Production tax', severance], ['Pre-tax income', preTax], ['Income tax', incomeTax], ['Net income', netIncome]], cash: [['Net income', netIncome], ['Change in cash', netIncome]], balance: [['Cash', netIncome], ['Retained earnings', netIncome]], steps: [
    work('Revenue', sales, 'usdm', `It sells ${num(barrels)}m barrels, and each brings in ${ps(Math.abs(change))} ${change < 0 ? 'less' : 'more'}.`, `${num(barrels)} * ${change < 0 ? `(${ps(change)})` : ps(change)} = ${$(sales)}`),
    ...(hedged ? [work('Swaps', back, 'usdm', change < 0 ? `Swaps cover ${pct(hedged)} of the barrels and pay the difference on those.` : `Swaps cover ${pct(hedged)} of the barrels, and the company pays the difference on those.`, `${pct(hedged)} * ${sales > 0 ? `(-${$(sales)})` : $(-sales)} = ${$(back)}`)] : []),
    work('Production tax', severance, 'usdm', !productionTax ? 'There is no production tax here. Running costs and depletion stay where they are, because the company pumped the same barrels.' : `Production tax is ${pct(productionTax)} of sales, so it ${moves} too${hedged ? '. It is charged on the oil that is sold, and the swaps do not change it' : ''}. Running costs and depletion stay where they are, because the company pumped the same barrels.`, productionTax ? `${pct(productionTax)} * ${sales > 0 ? `(-${$(sales)})` : $(-sales)} = ${$(severance)}` : undefined),
    work('Pre-tax income', preTax, 'usdm', 'Add them up.', `${plus([sales, ...(hedged ? [back] : []), severance])} = ${$(preTax)}`),
    work('Net income', netIncome, 'usdm', `${tax ? `Take ${pct(tax)} off for income tax.` : 'There is no income tax here.'} Nothing here is non-cash, so cash and retained earnings move by the same amount and the sheet balances.${change < 0 ? ' A lower price can also shrink reserves and bring a write-down, and that comes on top.' : ''}`, `${preTax < 0 ? `(${$(preTax)})` : $(preTax)} * (1 - ${pct(tax)}) = ${$(netIncome)}`),
  ] };
}
/** A write-down through the three statements. */
export function writeDownEffects(writeDown: number, tax = 0.25): Effects {
  positive('This needs a write-down above zero.', writeDown);
  need(tax >= 0 && tax < 1, 'Tax is a share below 100%.');
  const saved = writeDown * tax, net = writeDown - saved;
  return { income: [['Write-down', -writeDown], ['Tax', saved], ['Net income', -net]], cash: [['Net income', -net], ['Write-down', writeDown], ['Deferred tax', -saved], ['Change in cash', 0]], balance: [['Oil and gas properties', -writeDown], ['Deferred tax liability', -saved], ['Retained earnings', -net]], steps: [
    work('Net income', -net, 'usdm', `The write-down is an expense of ${$(writeDown)}. It lowers tax on the books by ${$(saved)}.`, `-${$(writeDown)} + ${$(saved)} = -${$(net)}`),
    work('Change in cash', 0, 'usdm', 'Add the write-down back, because no cash went out. The tax return does not change either, so the lower tax is deferred tax and comes back off.', `-${$(net)} + ${$(writeDown)} - ${$(saved)} = $0`),
    work('Oil and gas properties', -writeDown, 'usdm', `On the other side, the deferred tax liability falls ${$(saved)} and retained earnings fall ${$(net)}, so the sheet balances. Later depletion is lower, because less is left to spread.`, `-${$(saved)} - ${$(net)} = -${$(writeDown)}`),
  ] };
}
/** One dry hole through the statements under each method. The tax return deducts it this year either way, so cash is the same. */
export function dryHoleEffects(cost: number, tax = 0.25): Record<Method, Effects> {
  positive('This needs a well that cost something.', cost);
  need(tax >= 0 && tax < 1, 'Tax is a share below 100%.');
  const saved = cost * tax, cash = cost - saved;
  return {
    successful: { income: [['Exploration expense', -cost], ['Tax', saved], ['Net income', -cash]], cash: [['Net income', -cash], ['Change in cash', -cash]], balance: [['Cash', -cash], ['Retained earnings', -cash]], steps: [
      work('Net income', -cash, 'usdm', `The whole ${$(cost)} is an expense this year, and it saves ${$(saved)} of tax.`, `-${$(cost)} + ${$(saved)} = -${$(cash)}`),
      work('Change in cash', -cash, 'usdm', 'The well was paid for and the tax bill is lower, so cash falls by the same amount. Nothing is left on the books.'),
    ] },
    full: { income: [['Net income', 0]], cash: [['Deferred tax', saved], ['Drilling', -cost], ['Change in cash', -cash]], balance: [['Cash', -cash], ['Oil and gas properties', cost], ['Deferred tax liability', saved]], steps: [
      work('Net income', 0, 'usdm', 'None of it is an expense at once. It comes through bit by bit, as depletion.'),
      work('Change in cash', -cash, 'usdm', `The well cost ${$(cost)}, and the tax return still deducts it this year. The books have not, so the ${$(saved)} saved is deferred tax.`, `-${$(cost)} + ${$(saved)} = -${$(cash)}`),
      work('Oil and gas properties', cost, 'usdm', 'The dry hole sits on the books as if it were an asset. That is the main complaint about full cost.'),
    ] },
  };
}
