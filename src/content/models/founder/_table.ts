/** A cap table from the first day to the first big round: two founders, an option pool, a SAFE, and an investor who wants a bigger pool. One lab builds it, and the broken one has mistakes put in. */
import type { Rng } from '~/core/rng';
import { buildBook, cell, entry, section, sheet, table, type Written } from '~/sheet/engine';

/** Shares and dollars in millions. */
export interface Company { one: number; two: number; pool: number; amount: number; cap: number; raise: number; pre: number; target: number }
export const HOLDERS = ['one', 'two', 'pool', 'safe', 'lead'] as const;

/** The SAFE has a cap below the value of the round, so the cap is what counts. */
export function draw(rng: Rng): Company {
  const [one, two] = rng.pick([[5, 3], [6, 3], [4.5, 4.5], [5, 4], [4, 4]] as const), cap = rng.step(6, 10, 1);
  return { one, two, pool: rng.pick([0.5, 1]), amount: rng.pick([0.5, 0.75, 1]), cap, raise: rng.step(4, 7, 1), pre: rng.step(cap + 8, cap + 14, 1), target: rng.pick([0.1, 0.12, 0.15]) };
}

export function build(c: Company, name: string): Written {
  const part = (of: string, all: string): string => `=${of}/at(everybody,${all})`, shares = { style: 'shares', num: '#,##0.000_)' } as const;
  return buildBook({
    sheets: [sheet('Model', [
      section('What was agreed'),
      cell('amount', 'The SAFE brings', c.amount, { num: '#,##0.00_)' }),
      cell('cap', 'Its cap, after the money', c.cap),
      cell('raise', 'The new investor brings', c.raise),
      cell('pre', 'The company is worth, before that money', c.pre),
      cell('target', 'Pool the new investor wants, part of the company after the round', c.target, 'percent'),
      section('What that means in parts'),
      cell('safe_part', 'The SAFE turns into this part, before the round', '=amount/cap', 'percent'),
      cell('post', 'The company is worth, after the money', '=pre+raise', 'total'),
      cell('lead_part', 'The new investor owns', '=raise/post', 'percent'),
      section('Who owns it'),
      table('owners', 'Shares in millions', [
        { key: 'day_one', label: 'First day', ...shares }, { key: 'day_part', label: 'Owns', formula: part('day_one', 'day_one'), style: 'percent' },
        { key: 'turned', label: 'With the SAFE', ...shares }, { key: 'turned_part', label: 'Owns', formula: part('turned', 'turned'), style: 'percent' },
        { key: 'after', label: 'After the round', ...shares }, { key: 'after_part', label: 'Owns', formula: part('after', 'after'), style: 'percent' }, { key: 'worth', label: 'Worth', formula: '=after*price' },
      ], [
        entry('one', 'First founder', { day_one: c.one, turned: '=day_one', after: '=turned' }),
        entry('two', 'Second founder', { day_one: c.two, turned: '=day_one', after: '=turned' }),
        entry('pool', 'Option pool', { day_one: c.pool, turned: '=day_one', after: '=target*all_after' }),
        entry('safe', 'SAFE holder', { day_one: 0, turned: '=safe_part*all_turned', after: '=turned' }),
        entry('lead', 'New investor', { day_one: 0, turned: 0, after: '=lead_part*all_after' }),
      ], [{ key: 'everybody', label: 'Everybody', formula: '=SUM(column)', style: 'total' }]),
      section('How many shares there have to be'),
      cell('all_turned', 'All shares once the SAFE has turned', '=(at(one,day_one)+at(two,day_one)+at(pool,day_one))/(1-safe_part)', shares),
      cell('all_after', 'All shares after the round', '=(at(one,turned)+at(two,turned)+at(safe,turned))/(1-target-lead_part)', shares),
      section('The price'),
      cell('price', 'Price of a share', '=post/all_after', { style: 'total price', num: '$0.000_)' }),
      cell('safe_price', 'What the SAFE holder paid for one', '=amount/at(safe,after)', { style: 'price', num: '$0.000_)' }),
      cell('safe_gain', 'SAFE holder’s shares, times the money put in', '=at(safe,worth)/amount', 'multiple'),
      cell('founders', 'Both founders together own', '=at(one,after_part)+at(two,after_part)', 'percent'),
      section('Checks'),
      cell('c_after', 'Check: the shares add up to what there should be', '=ROUND(at(everybody,after)-all_after,6)', 'check'),
      cell('c_price', 'Check: the new investor paid the price of a share', '=ROUND(raise/at(lead,after)-price,6)', 'check'),
    ], { title: `${name}: who owns it`, subtitle: 'Shares and dollars in millions, except the price of a share' })],
  });
}
