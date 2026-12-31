/**
 * What a young or small company is worth, four ways: working back from a sale (`ventureMethod`), against similar companies (`scorecard`), as a multiple of
 * recurring revenue (`recurringRevenue`), and as a business that somebody buys to run (`ownerRunBusiness`). Money is in millions of dollars.
 */
import type { Rich } from '~/core/exercise';
import { list, say as fmt } from '~/core/fmt';
import { sum } from '~/core/num';
import { $, pct } from '../events/words';
import { cagr, growthFactor, need, plus, times, work, type Working } from '../tvm';
import { cash, inMath, none } from './words';

export interface VentureInput { amount: number; /** What the company could sell for, and in how many years. */ exit: number; years: number; /** Times their money that they want. */ multiple: number; /** The part of the company that later rounds will sell, all together. */ dilution?: number }
/** Work back from the sale to what an investor can pay today. Nothing in it depends on what the company earns now. */
export function ventureMethod({ amount, exit, years, multiple, dilution = 0 }: VentureInput): { back: number; atEnd: number; now: number; post: number; pre: number; yearly: number; steps: Working[]; say: Rich } {
  need(amount > 0 && exit > 0 && years > 0 && multiple > 0 && dilution >= 0 && dilution < 1, 'The amount, the sale, the years and the multiple have to be above zero, and later rounds cannot sell everything.');
  const back = amount * multiple, atEnd = back / exit, now = atEnd / (1 - dilution); need(now < 1, 'They would need the whole company. The sale is too small for that much money at that multiple.');
  const post = amount / now, pre = post - amount, yearly = cagr(1, multiple, years);
  const steps = [
    work('What they need back', back, 'usdm', 'The money they put in times the multiple they want.', `${$(amount)} * ${times(multiple)} = ${$(back)}`),
    work('Their share at the end', atEnd, 'pct', 'Divide that by the sale.', `${$(back)} / ${$(exit)} = ${pct(atEnd)}`),
    ...(dilution > 0 ? [work('Their share now', now, 'pct', 'Later rounds will shrink it, so they need more today.', `${pct(atEnd)} / (1 - ${pct(dilution)}) = ${pct(now)}`)] : []),
    work('Value after the money', post, 'usdm', 'If the amount buys that share, this is what the whole company is worth.', `${$(amount)} / ${pct(now)} = ${$(post)}`),
    work('Value before the money', pre, 'usdm', 'Take their money off again.', `${$(post)} - ${$(amount)} = ${$(pre)}`),
    work('What they earn a year', yearly, 'pct', `${times(multiple)} in ${fmt(years, 'num', 1)} ${years === 1 ? 'year' : 'years'}. It has to be this high because most of what they buy returns little or nothing.`, `${fmt(multiple, 'num', 2)}^(1 / ${fmt(years, 'num', 1)}) - 1 = ${pct(yearly)}`),
  ];
  return { back, atEnd, now, post, pre, yearly, steps, say: `They can pay ${$(pre)} before the money. That comes from the ${$(exit)} sale${dilution > 0 ? `, the ${times(multiple)} they want and later dilution, and` : ` and the ${times(multiple)} they want, and`} from nothing the company earns today.` };
}

export interface Factor { name: string; weight: number; /** 1 is as good as the average company that got money, 1.25 is a quarter better. */ score: number }
/** The usual questions and how much each counts. */
export const FACTORS: readonly { name: string; weight: number }[] = [{ name: 'Team', weight: 0.3 }, { name: 'Size of the opportunity', weight: 0.25 }, { name: 'Product', weight: 0.15 }, { name: 'Competition', weight: 0.1 }, { name: 'Marketing and sales', weight: 0.1 }, { name: 'Need for more money', weight: 0.05 }, { name: 'Other', weight: 0.05 }];
/** For a company with no sales yet: take what similar ones nearby were worth and move it up or down. `scores` go by name, and what is left out counts as average. */
export function scorecard(average: number, scores: Readonly<Record<string, number>>, factors: readonly { name: string; weight: number }[] = FACTORS): { rows: (Factor & { counts: number })[]; factor: number; value: number; steps: Working[]; say: Rich } {
  need(average > 0 && Math.abs(sum(factors.map((f) => f.weight)) - 1) < 1e-9, 'The average has to be above zero and the weights have to add up to 100%.'); need(Object.entries(scores).every(([k, v]) => v >= 0 && factors.some((f) => f.name === k)), 'Every score needs one of the names on the list, and cannot be below zero.');
  const rows = factors.map((f) => { const score = scores[f.name] ?? 1; return { ...f, score, counts: f.weight * score }; }), factor = sum(rows.map((r) => r.counts)), value = average * factor;
  // Two scores can move it by the same amount, and what is better than average can make up for what is worse.
  const by = (r: (typeof rows)[number]): number => r.counts - r.weight, moved = rows.filter((r) => Math.abs(by(r)) > 1e-9).sort((a, b) => Math.abs(by(b)) - Math.abs(by(a))), most = moved.filter((r) => Math.abs(Math.abs(by(r)) - Math.abs(by(moved[0]!))) < 1e-9), named = (rs: typeof rows): string => list(rs.map((r) => `${r.name.toLowerCase()} at ${pct(r.score)}`));
  const why = !moved.length ? '' : Math.abs(factor - 1) < 1e-9 ? ` What is better than average makes up for what is worse: ${named(moved)}.` : most.length === 1 ? ` What moves it most is this: ${moved[0]!.name.toLowerCase()}, at ${pct(moved[0]!.score)}.` : most.length === 2 && by(most[0]!) * by(most[1]!) < 0 ? ` Two things move it most, and they cancel each other out: ${named(most)}.` : ` ${most.length === 2 ? 'Two' : 'Several'} things move it by the same amount, more than any other: ${named(most)}.`;
  const steps = [work('All scores together', factor, 'pct', 'Multiply each score by its weight and add them up. At 100% the company is just average.', `${rows.map((r) => `${pct(r.weight)} * ${pct(r.score)}`).join(' + ')} = ${pct(factor)}`), work('Value before the money', value, 'usdm', 'Multiply by what similar companies nearby were worth before their money.', `${inMath(average)} * ${pct(factor)} = ${inMath(value)}`)];
  return { rows, factor, value, steps, say: `Similar companies were worth ${cash(average)} on average. This one scores ${pct(factor)} of that average, so it is worth ${cash(value)}.${why} It is a way to argue about a price, and no proof of one.` };
}

export interface RecurringInput { /** Recurring revenue in a year. */ arr: number; multiple: number; /** For what the buyer earns: yearly growth, for how many years, and the multiple after that. */ growth?: number; years?: number; later?: number }
/** A multiple of recurring revenue, and what has to come true for a buyer to earn something on it. */
export function recurringRevenue({ arr, multiple, growth, years = 5, later = multiple }: RecurringInput): { value: number; then: { arr: number; value: number; yearly: number } | null; steps: Working[]; say: Rich } {
  need(arr > 0 && multiple > 0 && years > 0 && later > 0 && (growth ?? 0) > -1, 'Revenue, multiples and years have to be above zero.');
  const value = arr * multiple, grown = growth === undefined ? 0 : arr * growthFactor(growth, years), then = growth === undefined ? null : { arr: grown, value: grown * later, yearly: cagr(value, grown * later, years) }, span = `${fmt(years, 'num', 1)} ${years === 1 ? 'year' : 'years'}`, g = growth ?? 0, rate = pct(Math.abs(g));
  const steps = [work('Value today', value, 'usdm', 'Multiply yearly recurring revenue by the multiple.', `${inMath(arr)} * ${times(multiple)} = ${inMath(value)}`), ...(then ? [work(`Recurring revenue in ${span}`, then.arr, 'usdm', g === 0 ? 'It stays the same.' : `Let it ${g > 0 ? 'grow' : 'shrink'} ${rate} a year.`, g === 0 ? undefined : `${inMath(arr)} * (1 ${g > 0 ? '+' : '-'} ${rate})^${fmt(years, 'num', 1)} = ${inMath(then.arr)}`), work('Value then', then.value, 'usdm', later < multiple && g > 0 ? 'Growth slows down as a company gets bigger, so the multiple is lower by then.' : 'Multiply it by the multiple at that time.', `${inMath(then.arr)} * ${times(later)} = ${inMath(then.value)}`), work('What the buyer earns a year', then.yearly, 'pct', 'The yearly return from the price today to the value then.', `(${inMath(then.value)} / ${inMath(value)})^(1 / ${fmt(years, 'num', 1)}) - 1 = ${pct(then.yearly)}`)] : [])];
  return { value, then, steps, say: `At ${times(multiple)} recurring revenue the company is worth ${cash(value)}.${then ? ` If revenue ${g === 0 ? 'stays the same' : `${g > 0 ? 'grows' : 'shrinks'} ${rate} a year`} for ${span} and the company then sells at ${times(later)}, a buyer ${Math.abs(then.yearly) < 5e-6 ? 'gets the money back and earns nothing' : `${then.yearly > 0 ? 'earns' : 'loses'} ${pct(Math.abs(then.yearly))} a year`}.${later < multiple && g > 0 ? ' The growth has to make up for the lower multiple.' : ''}` : ''}` };
}

export interface OwnerRun { /** After tax. */ profit: number; tax?: number; interest?: number; da?: number; /** Everything the business pays the owner: salary, health insurance, the car. */ ownerPay: number; /** Costs that will not come back, such as a lawsuit. */ once?: number; /** What it would cost to hire somebody to do the owner’s job. */ manager: number; multiple: number }
/**
 * A small business that its owner runs. Seller’s discretionary earnings are all the money it makes for one person who works in it. Somebody who wants to do the
 * job themselves pays a multiple of that. Somebody who has to hire a manager looks at EBITDA, which is lower by the manager’s pay.
 */
export function ownerRunBusiness(o: OwnerRun): { lines: { label: string; value: number; total?: boolean }[]; sde: number; ebitda: number; value: number; asEbitdaMultiple: number | null; steps: Working[]; say: Rich } {
  const { profit, tax = 0, interest = 0, da = 0, ownerPay, once = 0, manager, multiple } = o; need([tax, interest, da, ownerPay, once, manager].every((x) => x >= 0) && multiple > 0 && Number.isFinite(profit), 'What is added back cannot be below zero, and the multiple has to be above zero.');
  const adds = [['Profit after tax', profit], ['Tax', tax], ['Interest', interest], ['Depreciation and amortization', da], ['What the owner is paid', ownerPay], ['Costs that will not come back', once]] as const, sde = sum(adds.map((a) => a[1])), left = sde - manager, ebitda = none(left) ? 0 : left; need(sde > 0, 'The business makes no money for its owner, so a multiple of that says nothing.');
  const used = adds.filter((a) => a[1] !== 0), added = [['tax', tax], ['interest', interest], ['depreciation', da], ['what the owner is paid', ownerPay], ['costs that will not come back', once]].flatMap(([word, x]) => (x ? [String(word)] : [])), value = sde * multiple, asEbitdaMultiple = ebitda > 0 ? value / ebitda : null;
  const steps = [work('Seller’s discretionary earnings', sde, 'usdm', added.length ? `Start with profit after tax and add back ${list(added)}. That is all the money the business makes for one owner who works in it.` : 'Nothing has to be added back to profit.', added.length ? `${plus(used.map((a) => a[1]), inMath)} = ${inMath(sde)}` : undefined), work('EBITDA with a hired manager', ebitda, 'usdm', 'Somebody has to do the owner’s job, and a buyer who will not do it has to pay for it.', `${inMath(sde)} - ${inMath(manager)} = ${inMath(ebitda)}`), work('Price', value, 'usdm', 'Multiply by what similar small businesses sell for.', `${inMath(sde)} * ${times(multiple)} = ${inMath(value)}`)];
  return { lines: [...used.map(([label, v]) => ({ label, value: v })), { label: 'Seller’s discretionary earnings', value: sde, total: true }], sde, ebitda, value, asEbitdaMultiple, steps, say: `The business makes ${cash(sde)} a year for an owner who works in it, so at ${times(multiple)} it sells for ${cash(value)}.${asEbitdaMultiple !== null ? ` A buyer who hires a manager keeps ${cash(ebitda)}, so for them the same price is ${times(asEbitdaMultiple)} EBITDA.` : ` A buyer who has to hire a manager would ${ebitda < 0 ? `lose ${cash(-ebitda)} a year` : 'keep nothing'}, so only somebody who wants the job will buy it.`}` };
}
