/** A pipeline partnership over five years: promised volumes, cash for the owners, how well the payout is covered, and what it can afford when a contract ends. */
import { say } from '~/core/fmt';
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, row, section, sheet, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export const YEARS = [2027, 2028, 2029, 2030, 2031] as const;
export interface Pipe { shipped: readonly number[]; promised: readonly number[]; fee: number; feeGrowth: number; costs: readonly number[]; upkeep: readonly number[]; projects: readonly number[]; debt: number; rate: number; units: number; payout: number; payoutGrowth: number; wanted: number }

export interface PipeYear { ebitda: number; interest: number; cash: number; paid: number; coverage: number; debt: number; leverage: number }
/** The same five years without a spreadsheet. */
export function byHand(p: Pipe): PipeYear[] {
  let debt = p.debt, fee = p.fee, unit = p.payout;
  return YEARS.map((_, i) => {
    if (i) fee *= 1 + p.feeGrowth;
    unit *= 1 + p.payoutGrowth;
    const ebitda = (Math.max(p.shipped[i], p.promised[i]) * fee * 365) / 1000 - p.costs[i], interest = debt * p.rate, cash = ebitda - interest - p.upkeep[i], paid = p.units * unit;
    debt += p.projects[i] - (cash - paid);
    return { ebitda, interest, cash, paid, coverage: cash / paid, debt, leverage: debt / ebitda };
  });
}
/** Covered while the customers are held to their promises, and no longer in the year after the contract ends. */
export function draw(rng: Rng): Pipe {
  for (;;) {
    const now = rng.step(340, 460, 10), kept = Math.round((now * 0.94) / 5) * 5, low = Math.round((now * rng.float(0.76, 0.84, 2)) / 5) * 5, fee = rng.step(0.95, 1.25, 0.05), costs = Math.round((now * fee * 0.365 * 0.3)), units = rng.step(50, 90, 5);
    const first = now * fee * 0.365 - costs, debt = Math.round((first * rng.float(3.4, 3.9, 1)) / 10) * 10, rate = rng.step(0.06, 0.07, 0.005), upkeep = Math.round(first * 0.09);
    const p: Pipe = {
      shipped: [now, now - 5, low + 10, low, low - 5], promised: [kept, kept, kept, kept, 0], fee, feeGrowth: 0.02, costs: [0, 1, 2, 3, 4].map((i) => Math.round(costs * 1.025 ** i)), upkeep: [0, 1, 2, 3, 4].map((i) => upkeep + Math.floor(i / 2)),
      projects: [30, 25, 15, 10, 5].map((x) => Math.round((x * first) / 110 / 5) * 5), debt, rate, units, payout: Math.round(((first - debt * rate - upkeep) / 1.36 / units) * 100) / 100, payoutGrowth: 0.03, wanted: rng.pick([1.2, 1.3]),
    };
    const years = byHand(p);
    if (years.slice(0, 4).every((y) => y.coverage > 1.03 && y.coverage < 1.6) && years[4].coverage < 0.92 && years[4].coverage > 0.55 && years[4].leverage < 6.5) return p;
  }
}

export function build(p: Pipe): Written {
  return buildBook({
    years: { past: [2026], ahead: [...YEARS] },
    sheets: [sheet('Model', [
      section('What we know'),
      row('shipped', 'Barrels shipped a day, thousands', p.shipped, { style: 'whole' }),
      row('promised', 'Barrels a day the customers promised, thousands', p.promised, { style: 'whole' }),
      row('fee', 'Fee for a barrel', [p.fee, ...YEARS.slice(1).map(() => '=prev(fee)*(1+fee_up)')], { style: 'price' }),
      cell('fee_up', 'The fee goes up each year by', p.feeGrowth, 'percent'),
      row('costs', 'Running the pipeline', p.costs),
      row('upkeep', 'Spending that only keeps it working', p.upkeep),
      row('projects', 'New pipes', p.projects),
      cell('rate', 'Interest rate', p.rate, 'percent'),
      cell('units', 'Units the owners hold', p.units, 'shares'),
      cell('raise', 'The payout goes up each year by', p.payoutGrowth, 'percent'),
      section('What comes in'),
      row('billed', 'Barrels a day that are paid for, thousands', '=MAX(shipped,promised)', { only: 'ahead', style: 'whole' }),
      row('fees', 'Fees', '=billed*fee*365/1000', { only: 'ahead' }),
      row('ebitda', 'EBITDA', '=fees-costs', { only: 'ahead', style: 'total' }),
      section('What the owners can have'),
      row('interest', 'Interest', '=prev(debt)*rate', { only: 'ahead' }),
      row('free', 'Distributable cash flow', '=ebitda-interest-upkeep', { only: 'ahead', style: 'total' }),
      row('per_unit', 'Payout per unit', '=prev(per_unit)*(1+raise)', { past: [p.payout], style: 'price' }),
      row('paid', 'Paid to the owners', '=units*per_unit', { only: 'ahead' }),
      row('coverage', 'Coverage', '=free/paid', { only: 'ahead', style: 'multiple', num: '0.00"x"_)' }),
      row('kept', 'Kept in the company', '=free-paid', { only: 'ahead' }),
      section('The debt'),
      row('debt', 'Debt', '=prev(debt)+projects-kept', { past: [p.debt] }),
      row('leverage', 'Debt to EBITDA', '=debt/ebitda', { only: 'ahead', style: 'multiple' }),
      section('What it can afford after the contract'),
      cell('wanted', 'Coverage the owners should have', p.wanted, { style: 'multiple', num: '0.00"x"_)' }),
      cell('afford', 'Payout per unit that 2031 can carry', '=last(free)/wanted/units', 'price'),
      cell('cut', 'Change from the plan', '=afford/last(per_unit)-1', 'percent'),
    ], { title: 'Longleaf Crossing Pipeline: can it keep paying?', subtitle: '$ in millions, except per barrel and per unit' })],
  });
}

const all = (...keys: string[]) => keys.flatMap((k) => YEARS.map((y) => [k, y] as const));
export const models: ModelTask[] = [{
  id: 'energy.pipeline', kind: 'lab', title: 'Can the pipeline keep paying?', blurb: 'Fees, promised volumes, coverage and debt over five years, with a contract that ends in the fourth.',
  skills: ['energy.midstream'], level: 2, minutes: 15, from: 'renata',
  note: 'People own pipeline companies for the payout. Longleaf Crossing pays its owners every quarter and has raised the payout for years. Its customers signed contracts: they pay for a certain number of barrels a day, and they pay for them even if they ship less.\n\nThose contracts end with 2030. The oil companies along the pipe are drilling less, so the barrels are already going down. Build the five years and find out whether the payout is covered, what happens when the promises run out, and what the owners could still be paid then. The answer goes to a client who wants to buy the units for the yield.',
  make(rng) {
    const w = build(draw(rng)), { n, $, x } = reading(w), pc = (v: number): string => say(Math.abs(v), 'pct', 0), usd = (v: number): string => say(v, 'usd', 2), idle = n('billed', 2030) - n('shipped', 2030);
    return lab(w, [
      {
        say: 'Find the barrels that get paid for. A customer pays for what it ships or for what it promised, whichever is more. Then the fee, the fees for the year, and EBITDA.',
        fill: [...all('billed'), ...YEARS.slice(1).map((y) => ['fee', y] as const), ...all('fees', 'ebitda')],
        hints: ['MAX of the two lines.', 'Thousands of barrels a day, times the fee, times 365 days gives thousands of dollars. Divide by 1,000 for millions.'],
        after: `In 2030 the customers pay for ${say(idle, 'num', 0)} thousand barrels a day that never enter the pipe. That holds EBITDA at ${$('ebitda', 2030)}. A year later the promise is gone, and it is ${$('ebitda', 2031)}.`,
      },
      {
        say: 'Now 2027 for the owners. Take interest and upkeep off EBITDA. What is left is the cash that could be paid out. New pipes are not in it. Interest is on the debt at the start of the year.',
        fill: [['interest', 2027], ['free', 2027], ['per_unit', 2027], ['paid', 2027], ['coverage', 2027], ['kept', 2027]],
        hints: ['Interest is on the debt at the end of 2026.', 'The payout per unit goes up by the same rate each year. Multiply by the units.', 'Coverage is the cash that could be paid out over what is paid.'],
        after: `The payout is covered ${x('coverage', 2027, 2)}. Out of every dollar that could be paid, the company keeps ${say(1 - n('paid', 2027) / n('free', 2027), 'pct', 0)}.`,
      },
      {
        say: 'Finish 2027 with the debt. New pipes are paid with what the company keeps, and the lenders bring the rest.',
        fill: [['debt', 2027], ['leverage', 2027]],
        hints: ['Debt goes up by the new pipes and down by the cash that was kept.'],
        after: `Debt ends 2027 at ${$('debt', 2027)}, or ${x('leverage', 2027)} EBITDA. Lenders to pipelines get nervous somewhere above four and a half.`,
      },
      {
        say: 'Fill 2027 to the right through 2031, and watch the coverage line.',
        fill: YEARS.slice(1).flatMap((y) => ['interest', 'free', 'per_unit', 'paid', 'coverage', 'kept', 'debt', 'leverage'].map((k) => [k, y] as const)),
        hints: ['Select the block for 2027 and drag it right, or use Ctrl+R (on a phone, drag the round handle to the end, then open the menu and tap Copy right from the first column). The rate, the units and the raise need $ signs.'],
        after: `Coverage goes from ${x('coverage', 2027, 2)} to ${x('coverage', 2030, 2)} in 2030 and ${x('coverage', 2031, 2)} in 2031. In that last year the company pays out ${$('paid', 2031)} and brings in ${$('free', 2031)}. The difference is borrowed.`,
      },
      {
        say: 'What could the owners be paid in 2031 with the coverage they should have? Compare that with the plan.',
        fill: ['afford', 'cut'],
        hints: ['Divide the cash of 2031 by the coverage you want, and then by the units.'],
        after: `EBITDA falls ${pc(n('ebitda', 2031) / n('ebitda', 2030) - 1)} when the contract ends, and a payout that is covered ${x('wanted')} is ${pc(n('cut'))} below the plan. Interest and upkeep do not fall with EBITDA, so the owners take all of it. Somebody who buys the units for the yield is buying a contract that ends in 2030.`,
      },
    ], `Coverage falls from ${x('coverage', 2027, 2)} in 2027 to ${x('coverage', 2031, 2)} in 2031, after the contracts end. The company could then pay ${usd(n('afford'))} a unit, ${pc(n('cut'))} less than planned.`);
  },
  say: 'For a pipeline I start with volume times fee, and I check the contracts. With minimum volume commitments the customer pays for the promised barrels even if it ships less. EBITDA less interest and maintenance capital is distributable cash flow, and dividing it by the distributions gives coverage. I want at least 1.2 or 1.3 times, and debt around four times EBITDA or less. The thing I look for is when the contracts end, because a fall in volume goes straight through to the owners.',
}];
