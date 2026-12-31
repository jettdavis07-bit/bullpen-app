/** Who gets paid when a company cannot pay everybody: two views of its value, the line of creditors, and the layer that ends up owning it. */
import { say } from '~/core/fmt';
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, row, section, sheet, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export const VIEWS = ['Lenders', 'Bondholders'] as const;
export interface Case { ebitda: readonly [number, number]; multiple: readonly [number, number]; cash: number; dip: number; costs: number; first: number; second: number; notes: number; trade: number; bid: number }
export const valueOf = (c: Case, i: 0 | 1): number => c.ebitda[i] * c.multiple[i] + c.cash;

/** The value runs out in the second lien for one side and in the notes for the other. The second lien trades above what the lenders expect it to get, as nobody sells for less than that. */
export function draw(rng: Rng): Case {
  const low = rng.step(70, 110, 5), high = low + rng.pick([10, 15]), m = rng.step(5, 5.5, 0.5), more = m + rng.pick([1, 1.5]), cash = rng.step(15, 30, 5), dip = rng.step(30, 50, 5), costs = rng.step(15, 25, 5);
  const less = low * m + cash - dip - costs, most = high * more + cash - dip - costs, first = Math.round((less * rng.float(0.72, 0.84, 2)) / 10) * 10, rest = less - first, second = Math.min(Math.round((rest * rng.float(1.5, 2.1, 2)) / 5) * 5, Math.floor((most - first - 25) / 5) * 5);
  const left = most - first - second, pool = Math.max(60, left / rng.float(0.35, 0.65, 2)), trade = Math.round((pool * rng.float(0.15, 0.25, 2)) / 5) * 5, notes = Math.round((pool - trade) / 10) * 10;
  return { ebitda: [low, high], multiple: [m, more], cash, dip, costs, first, second, notes, trade, bid: Math.round((rest / second + rng.step(0.05, 0.15, 0.05)) * 20) / 20 };
}

export function build(c: Case): Written {
  return buildBook({
    years: { ahead: [...VIEWS] },
    sheets: [sheet('Model', [
      section('What each side says the company is worth'),
      row('ebitda', 'EBITDA after the case', c.ebitda),
      row('multiple', 'Multiple', c.multiple, 'multiple'),
      row('till', 'Cash', c.cash === 0 ? [0, 0] : [c.cash, c.cash]),
      row('value', 'Value to share out', '=ebitda*multiple+till', 'total'),
      section('Who is owed what, in the order of the line'),
      cell('dip', 'Loan made in the bankruptcy', c.dip),
      cell('costs', 'Costs of the case', c.costs),
      cell('first_lien', 'First lien loan', c.first),
      cell('second_lien', 'Second lien loan', c.second),
      cell('notes', 'Bonds without collateral', c.notes),
      cell('trade', 'Suppliers, in the same place as the bonds', c.trade),
      section('Who gets paid'),
      row('to_dip', 'Loan made in the bankruptcy', '=MIN(value,dip)'),
      row('to_costs', 'Costs of the case', '=MIN(value-to_dip,costs)'),
      row('to_first', 'First lien loan', '=MIN(value-to_dip-to_costs,first_lien)'),
      row('to_second', 'Second lien loan', '=MIN(value-to_dip-to_costs-to_first,second_lien)'),
      row('pool', 'Left for bonds and suppliers together', '=MIN(value-to_dip-to_costs-to_first-to_second,notes+trade)'),
      row('to_notes', 'Bonds without collateral', '=pool*notes/(notes+trade)'),
      row('to_trade', 'Suppliers', '=pool*trade/(notes+trade)'),
      row('to_owners', 'Shareholders', '=value-to_dip-to_costs-to_first-to_second-pool'),
      section('Cents on the dollar'),
      row('r_first', 'First lien loan', '=to_first/first_lien', 'percent'),
      row('r_second', 'Second lien loan', '=to_second/second_lien', 'percent'),
      row('r_notes', 'Bonds and suppliers', '=pool/(notes+trade)', 'percent'),
      section('Somebody who buys now'),
      cell('bid', 'Price of the second lien today, part of what is owed', c.bid, 'percent'),
      row('gain', 'What the buyer makes', '=r_second/bid-1', 'percent'),
    ], { title: 'Larkspur Row Interiors: who gets paid' })],
  });
}

const both = (...keys: string[]) => keys.flatMap((k) => VIEWS.map((v) => [k, v] as const));
export const models: ModelTask[] = [{
  id: 'mkts.recovery', kind: 'lab', title: 'Who gets paid first', blurb: 'A company cannot pay everybody. Share out what it is worth, find where the money runs out, and see why both sides fight over a multiple.',
  skills: ['mkts.rx'], level: 2, minutes: 12, from: 'renata',
  note: 'Larkspur Row sells furniture, and it has filed for bankruptcy. Everybody who is owed money stands in a line. Whoever is first gets everything before the next one gets a cent, and those in the same place share.\n\nThere are two views of what the company is worth. The lenders say it is worth little. The bondholders say it is worth a lot more. Nobody is lying, and both know exactly what the number does to them. Share out both values and you will see what they are fighting about.',
  make(rng) {
    const c = draw(rng), w = build(c), { n, $, x } = reading(w), pc = (v: number): string => say(v, 'pct', 0), [low, high] = VIEWS;
    return lab(w, [
      {
        say: 'Work out what each side says there is to share: EBITDA times the multiple, plus the cash.',
        fill: both('value'),
        hints: ['EBITDA is what the company should earn once the case is over.'],
        after: `The lenders see ${$('value', low)} and the bondholders ${$('value', high)}. The company owes ${say(c.dip + c.costs + c.first + c.second + c.notes + c.trade, 'usdm')}, so somebody loses in both.`,
      },
      {
        say: 'Start at the front of the line. The new loan and the costs of the case come before all old debts, because the old lenders have agreed to it, and then come the lenders with collateral. Each gets what it is owed or what is left, whichever is less.',
        fill: both('to_dip', 'to_costs', 'to_first', 'to_second'),
        hints: ['MIN of two numbers: what is left when its turn comes, and what it is owed.', 'What is left is the value less everything paid to those further ahead.'],
        after: `The first lien is paid in full on both views. The second lien gets ${$('to_second', low)} of its ${say(c.second, 'usdm')} if the lenders are right, and all of it if the bondholders are. By law the costs of a case rank behind a lender’s claim on its collateral. In practice the lenders let a set sum for lawyers and advisers go first, because the case cannot run without them.`,
      },
      {
        say: 'The bonds and the suppliers stand in the same place. Find what is left for them together, and split it in proportion to what each is owed. Shareholders come last.',
        fill: both('pool', 'to_notes', 'to_trade', 'to_owners'),
        hints: ['The pool is what is left, or all that both are owed, whichever is less.', 'A supplier that is owed a fifth of the two claims gets a fifth of the pool.'],
        after: `On the lenders’ view there is nothing for either. On the other view the bonds get ${$('to_notes', high)} and the suppliers ${$('to_trade', high)}. The shareholders get nothing on either.`,
      },
      {
        say: 'Turn it into cents on the dollar, because that is how people talk about it.',
        fill: both('r_first', 'r_second', 'r_notes'),
        hints: ['Paid over owed.'],
        after: `The money runs out in the second lien at ${pc(n('r_second', low))}, or in the bonds at ${pc(n('r_notes', high))}. The layer where it runs out usually gets the shares of the new company. So EBITDA of ${$('ebitda', low)} at ${x('multiple', low)}, or of ${$('ebitda', high)} at ${x('multiple', high)}, decides who will own it.`,
      },
      {
        say: 'A fund can buy the second lien loan today, below what is owed. What does it make on each view?',
        fill: both('gain'),
        hints: ['It pays a part of each dollar and gets another part back. Divide, and take one off.'],
        after: `At ${pc(c.bid)} of what is owed, the fund loses ${pc(-n('gain', low))} if the lenders are right and makes ${pc(n('gain', high))} if the bondholders are. The case can take a year or longer, and this leaves out the wait. Funds like that read the line of creditors before they read anything else.`,
      },
    ], `If the lenders are right, the second lien gets ${pc(n('r_second', low))} and the bonds nothing. If the bondholders are right, the second lien is paid in full and the bonds get ${pc(n('r_notes', high))}.`);
  },
  say: 'I start with the value: normal EBITDA after the restructuring times a multiple, plus cash. Then I go down the line. The loan made in bankruptcy and the agreed costs of the case come first, then the first lien, the second lien, the unsecured creditors together, and the shareholders last. Each layer gets what it is owed or what is left. The layer where the value runs out is the fulcrum, and it usually ends up with the new equity, so the fight over valuation is really a fight over who owns the company.',
}];
