/** A net asset value from an empty page in 45 minutes, and one that somebody was careless with. */
import { say } from '~/core/fmt';
import type { ModelRun, ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { broken, cellIn, emptyPage, firstToShow, reading, type Mistake } from '../kit';
import { build, draw, YEARS } from './_page';

function empty(rng: Rng): ModelRun {
  const w = build(draw(rng), 'Two Herons Petroleum', true), { $, x, n } = reading(w);
  return emptyPage(w, 'Model', [['a_first', 1], ['a_last', 1], ['a_flowing', 3], ['a_north', 2], ['a_south', 1], ['a_new', 3], ['a_office', 1], ['a_nav', 2], ['a_share', 2], ['a_ratio', 1]],
    `Net asset value is ${$('a_nav')}, or ${say(n('a_share'), 'usd', 2)} a share, and the shares trade at ${x('a_ratio', undefined, 2)} of it. The wells that flow are worth ${$('a_flowing')}, and the new ones ${$('a_new')}.`);
}

function careless(rng: Rng): ModelRun {
  const c = draw(rng), w = build(c, 'Flint Prairie Oil'), at = cellIn(w, 'Model'), { n } = reading(w), usd = (v: number): string => say(v, 'usd', 2);
  const rows: ((y: number) => Mistake)[] = [
    (y) => ({
      at: ['margin', y], typed: `=${at('r_all', y)}-${at('r_tax', y)}+${at('r_costs', y)}`,
      say: `The tax of ${y} was added to the cash instead of taken off. It already has its minus in the row above, so the three lines are added up as they stand.`,
      hint: 'Cash from a barrel is what it brings, less tax and running costs. Work out one year in your head and compare all five.',
    }),
    (y) => ({
      at: ['r_gas', y], typed: `=(${at('gas', y)}-${at('gas_less')})*${at('gas_part')}`,
      say: `The gas of ${y} was priced as if one mcf were a barrel. Six mcf go into a barrel of oil equivalent, so that year was missing most of its gas money.`,
      hint: 'Read the prices for a barrel from left to right. One line drops to a sixth for a single year.',
    }),
    (y) => ({
      at: ['volume', y], typed: `=${at('daily', y)}*360/1000000`,
      say: `The barrels of ${y} were counted for 360 days. Loans sometimes use a year like that. Wells flow on all 365.`,
      hint: 'Divide the barrels of each year by the barrels a day. How many days does every year have?',
    }),
    (y) => ({
      at: ['factor', y], typed: `=1/(1+${at('rate')})^${at('t', y - 1)}`,
      say: `The discount factor of ${y} used the years of ${y - 1}, so that cash was discounted one year too little.`,
      hint: 'Each factor is the one before it, divided by one plus the rate. Follow the line across.',
    }),
    (y) => ({
      at: ['daily', y], typed: Math.round((n('daily', y) * 1.08) / 100) * 100,
      say: `Somebody typed the barrels a day of ${y} over the formula. The number was too high, every later year was built on it, and it would not have moved with the decline.`,
      hint: 'In a line of formulas, look for a number that somebody typed.',
    }),
  ];
  const single: Mistake[] = [
    {
      at: ['tail'], typed: `=1/(${at('rate')}+${at('later')})`,
      say: `The years after 2031 were counted as if 2032 made as much as 2031. It has already lost ${say(c.later, 'pct', 0)} by then, and so the whole tail was too high.`,
      hint: 'Ask what 2032 brings in. It is less than 2031, by the fall on the Inputs sheet.',
    },
    {
      at: ['land', 'south'], typed: `=${at('pace', 'south')}*${at('line', 'south')}*${at('one', 'south')}*${at('counts', 'north')}`,
      say: `The South was counted at ${say(c.north.counts, 'pct', 0)}, which is the share of the North. Its own land is less certain and counts for ${say(c.south.counts, 'pct', 0)}.`,
      hint: 'Work out the value of the South by hand, with the numbers in its own column on the Inputs sheet.',
    },
    {
      at: ['brings', 'north'], typed: `=${at('barrels', 'north')}*${at('margin', 2027)}/1000`,
      say: 'The wells in the North were valued with the cash from a barrel in 2027. They will sell their oil over many years to come, and this page uses 2031 for that, as it says in the label.',
      hint: 'Divide the cash of one well by its barrels, for both areas. The two should give the same dollars a barrel.',
    },
    {
      at: ['office_pv'], typed: `=${at('office')}*${at('office_years')}`,
      say: 'Head office was counted at ten full years. A dollar that has to be paid in year ten costs much less than a dollar today, so it has to be discounted like everything else.',
      hint: 'Is it the same as ten times one year? Then nobody has discounted it.',
    },
    {
      at: ['nav'], typed: `=${at('firm')}-${at('debt')}-${at('till')}`,
      say: 'The cash was taken off together with the debt. It belongs to the owners, so it goes on top.',
      hint: 'Go from the value for lenders and owners to the value for owners. What comes off, and what goes on?',
    },
  ];
  function* tries(): Generator<ModelRun> {
    for (let i = 0; i < 12; i++) {
      const [y1, y2] = rng.shuffle(YEARS.slice(1, 4)), [a, b] = rng.some(rows, 2), run = broken(w, [a(y1), b(y2), ...rng.some(single, 2)], ''), bad = reading({ ...w, data: run.start });
      yield { ...run, answer: `With all four put right, a share is worth ${usd(n('per_share'))}. The page you were given said ${usd(bad.n('per_share'))}.` };
    }
  }
  return firstToShow(tries());
}

export const models: ModelTask[] = [
  {
    id: 'energy.nav-hour', kind: 'test', title: 'A net asset value from an empty page', blurb: 'An input sheet, ten labels, 45 minutes. Banks in Houston give a test much like this one.',
    skills: ['energy.nav', 'energy.metrics', 'energy.price'], level: 3, minutes: 45, from: 'renata',
    note: 'Two Herons drills for oil in two areas. The Inputs sheet has all you need, and the Model sheet has ten labels. Build underneath them any way you like, and link the answers to it. I mark the answers, and then I change the inputs to see whether your model is alive.\n\n- Everything is valued at the end of 2026, and cash arrives at the end of each year.\n- After 2031 the prices stay as they are in 2031.\n- A new well starts to sell in the year after it is drilled. Value it once, at 2031 prices, and use that value for every year.\n- The first new wells are drilled at the end of 2027.\n- Wells keep fading at their last rate forever, and none is ever closed.\n- Head office is paid for ten years and comes off, like the debt and the cost of sealing old wells.\n- Income tax is left out.',
    make: empty,
    say: 'I start with the cash margin per barrel, year by year, after the local discount, tax and operating cost. Then I run the producing wells down their decline and discount at 10 percent. For new wells I value one from its type curve, take off its cost, and multiply by wells per year over the drilling schedule, with a haircut. Overhead, plugging and net debt come off, and I divide by the diluted shares. Last, I ask how much of it rests on wells nobody has drilled yet.',
  },
  {
    id: 'energy.careless', kind: 'fix', title: 'A net asset value with four mistakes', blurb: 'Somebody was in a hurry, and the value of a share is off. Find the four wrong cells.',
    skills: ['energy.nav', 'desk.format'], level: 3, minutes: 12, from: 'dana',
    note: 'An intern built this for Flint Prairie Oil the night before leaving, and the number per share cannot be right. I count four mistakes, all on the Model sheet, each in one cell. The Inputs sheet is fine.\n\nTwo of them sit in a row where the other years are right, so read across. The other two stand alone, and there you have to know what the line should say. New wells are valued at 2031 prices, and everything is discounted to the end of 2026.',
    make: careless,
    say: 'I check a net asset value in the order it was built. First the dollars per barrel: is the price of gas multiplied by six, are taxes and costs taken off, does each year look like its neighbors? Then the producing wells: is the decline a formula, are there 365 days, does the discount factor step down evenly? For new wells I look at which price they use and how much of them counts. At the end I check that overhead is discounted, that debt comes off and that cash goes on.',
  },
];
