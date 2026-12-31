/** What is in the ground: the classes of reserves and how sure each one is, PV-10 and the SEC’s price, why reserves shrink, how long they last, what replaced the barrels that were sold, the five-year rule, and what a buyer counts of each class. */
import { fading, fiveYearRule, haircut, pvTen, recycleRatio, reserveLife, rollForward, secPrice, standardizedMeasure } from '~/finance/energy/reserves';
import { drill, fact, facts, options, pct, plain, roundTo, spare, solution, step, trap, type Drill, type Rng } from '~/drills/kit';
import { presentValue } from '~/finance/tvm';
import { ask, blank, cardSteps, deal, draw, each, fields, inMillions, mx, overYear, producer, usd, whole, type Card } from './_kit';

const lower = (s: string): string => s[0].toLowerCase() + s.slice(1);
const field = (s: string): string => s.split(' in ')[1];

const CLASSES: Card[] = [
  ['A pump that has brought up 60 barrels a day for nine years', 'pdp', 'The well is drilled, and it flows.'],
  ['A new well that came on last month and makes 1,100 barrels a day', 'pdp', 'It is new, and it flows. The age does not matter.'],
  ['An old gas well that makes a little every day and needs no work', 'pdp', 'It flows, so nothing is left to spend on it.'],
  ['Forty wells that sold oil yesterday and will sell oil tomorrow', 'pdp', 'All of them are drilled, paid for and flowing.'],
  ['A second layer of oil behind the steel pipe of a well that flows from a deeper one', 'pdnp', 'The well is there. Somebody has to open that layer, which is a small job.'],
  ['A finished well that waits three weeks for its pipeline', 'pdnp', 'It is drilled and paid for, and it does not flow yet.'],
  ['A well that stopped when its pump broke, with a new pump on order', 'pdnp', 'A small job gets it going again.'],
  ['A gas well that was shut because gas was too cheap, and opens again this winter', 'pdnp', 'It is drilled and does not flow at the moment.'],
  ['A spot between two good wells, with a rig booked for next spring', 'pud', 'The oil is reasonably certain, and nobody has drilled the well yet.'],
  ['The next four places on a lease where six wells flow, all of them in the budget', 'pud', 'Good neighbors make them proved. They still have to be drilled and paid for.'],
  ['Oil beside a good well that needs a well of its own, for $9m, in the plan for next year', 'pud', 'Most of the bill is still to come, so it is undeveloped.'],
  ['A place one row over from ten flowing wells, to be drilled in two years', 'pud', 'The rock is known. What is missing is the well.'],
];
const COUNTS: Card[] = [
  ['A spot beside four good wells, in the approved plan for next year', 'in', 'Good neighbors, a plan and a date. That is what the rule asks for.'],
  ['A spot beside good wells that the approved plan reaches in its fourth year', 'in', 'It is inside the five years.'],
  ['A layer behind the pipe of a flowing well, to be opened this summer', 'in', 'It needs a small job, and it is proved, developed and not producing yet.'],
  ['Next year’s oil, which has been sold already at a fixed price', 'in', 'A hedge fixes a price. The oil is still in the ground.'],
  ['Wells that a bank holds as security for a loan', 'in', 'They still belong to the company, so they still count.'],
  ['What an old well will make until the day it stops paying', 'in', 'It flows and it pays, so all of that counts.'],
  ['A spot beside four good wells, with no date and no money for it', 'out', 'The rock may be just as good. The rule asks for a plan to drill it within five years.'],
  ['A spot beside good wells that the plan reaches in its ninth year', 'out', 'The rule looks five years ahead, unless there is a special reason.'],
  [(rng) => { const at = rng.step(58, 72, 1); return `Oil that costs ${each(at + rng.pick([6, 8, 10, 12]))} a barrel to get, in a report that has to use ${each(at)}`; }, 'out', 'Reserves have to pay at the price in the report.'],
  ['What an old well could still make after its pump costs more than its oil brings in', 'out', 'The oil is there, and getting it loses money.'],
  ['A promising spot eleven miles from the nearest well', 'out', 'Nobody has shown that oil is there. Proved means about a 90% chance.'],
  ['Oil that has an even chance of being there', 'out', 'That is probable. Proved means about a 90% chance.'],
  ['The oil that stays in the rock when all the wells are finished', 'out', 'Most oil never comes up. Reserves are the part that can be sold at a profit.'],
  ['The part of the oil that goes to the owner of the minerals', 'out', 'US companies report their own share, after the royalty.'],
];

/** What can make proved reserves shrink. `did` is what a person would read when it happened, `clean` when it did not, and `looks` when it only looks that way. */
type Cause = 'price' | 'plan' | 'wells' | 'sold';
const CAUSES: Record<Cause, { name: string; did: (r: Rng) => string; clean: (r: Rng) => string; looks: (r: Rng) => string; why: string; no: string; decoy: string }> = {
  price: {
    name: 'The oil price that the report has to use',
    did: (r) => { const now = r.step(54, 66, 1); return `On the first day of each month, oil averaged ${each(now)} over the past year, after ${each(now + r.step(14, 24, 2))} the year before.`; },
    clean: (r) => `On the first day of each month, oil averaged ${each(r.step(60, 80, 1))} over the past year, the same as the year before.`,
    looks: (r) => { const now = r.step(66, 80, 1); return `On the first day of each month, oil averaged ${each(now)} over the past year, the same as the year before. In the last two weeks of December it fell to ${each(now - r.step(12, 18, 1))}.`; },
    why: 'Reserves have to pay at that price. When it is lower, old wells stop paying sooner, and some undrilled ones no longer earn back their cost.', no: 'The report uses the average, and the average did not move.', decoy: 'The report uses the average of twelve first days. A fall in the last two weeks of December comes after the last of them, so it shows up next year.',
  },
  plan: {
    name: 'A smaller drilling plan',
    did: (r) => { const was = r.step(40, 80, 5); return `Its plan has ${was - r.step(15, 25, 5)} new wells a year, where the last one had ${was}.`; },
    clean: (r) => `Its plan has ${r.step(30, 80, 5)} new wells a year, the same as before.`,
    looks: (r) => `Its plan has ${r.step(30, 80, 5)} new wells a year, the same as before, and it changed the company that drills them.`,
    why: 'An undrilled well counts only if the plan gets to it within five years. A smaller plan gets to fewer of them.', no: 'It drills as many wells as before, so it gets to as many in five years.', decoy: 'Somebody else drills, and there are as many wells in the plan as before.',
  },
  wells: {
    name: 'Wells that turned out worse than the engineers had forecast',
    did: (r) => `Its newest wells made ${pct(r.step(0.2, 0.35, 0.05))} less oil than the engineers had forecast.`,
    clean: () => 'Its wells made as much oil as the engineers had forecast.',
    looks: (r) => `Its old wells made ${pct(r.step(0.08, 0.14, 0.01))} less than the year before, just as the engineers had forecast.`,
    why: 'When wells fall short, the engineers cut the forecast, for those wells and for the ones planned next to them.', no: 'The wells did what the forecast said, so nobody has to change it.', decoy: 'Old wells make less every year, and the forecast had that in it already.',
  },
  sold: {
    name: 'Wells that it sold to another company',
    did: (r) => `It sold its wells in ${field(producer(r, 'gas'))} to repay a loan.`,
    clean: () => 'It bought no wells and sold none.',
    looks: (r) => `It sold ${pct(r.step(0.4, 0.7, 0.1))} of next year’s oil ahead of time, at a fixed price.`,
    why: 'The barrels under those wells now belong to somebody else.', no: 'No wells left the company.', decoy: 'It fixed a price for the oil. The wells and the barrels are still its own.',
  },
};
const ALL: Cause[] = ['price', 'plan', 'wells', 'sold'];

/** A year of reserves in which drilling did less than the headline says. */
const year = (rng: Rng) => draw(rng, (r) => {
  const produced = r.step(20, 50, 5), drilled = roundTo(produced * r.pick([0.4, 0.5, 0.6, 0.7, 0.8]), 4), added = roundTo(produced * r.pick([1.2, 1.3, 1.4, 1.5, 1.6, 1.8]), 4), bought = r.int(3, 20), own = r.step(14, 34, 0.5);
  return { opening: r.step(200, 600, 10), produced, drilled, added, bought, revised: roundTo(added - drilled - bought, 4), spent: roundTo(own * drilled, 4), netback: r.int(18, 40), own };
}, (v) => whole(v.drilled, v.added, v.spent / 5, (v.spent / v.added) * 10) && v.revised >= 4 && v.revised <= 0.06 * v.opening && v.produced <= 0.12 * v.opening && v.produced >= 0.05 * v.opening && Math.abs(v.netback / v.own - 1) >= 0.12 && v.netback <= 2 * v.own);

export const drills: Drill[] = [
  drill('energy.reserves/classes', 'Which reserves are these?', [1, 2], (rng, level) => {
    const place = field(producer(rng));
    if (level === 1) {
      const cards = deal(rng, CLASSES, { pdp: 2, pdnp: 2, pud: 2 });
      return {
        kind: 'sort', prompt: `You read a list of what a producer owns in ${place}. All of it is proved. Which of the three classes does each line belong to?`,
        bins: [{ id: 'pdp', label: 'PDP' }, { id: 'pdnp', label: 'PDNP' }, { id: 'pud', label: 'PUD' }], cards,
        hints: ['Ask two things: is the well drilled, and does it flow today?', 'PDP is producing. PDNP is drilled and not producing. PUD is undeveloped, so nobody has drilled it.'],
        solution: solution('PDP flows today. PDNP is drilled and needs a small job first. PUD still has to be drilled.', cardSteps(cards), 'The three classes are equally proved. They differ in how much money and work is left.', 'All three are proved, and I sort them by the work that is left. PDP is flowing. PDNP is drilled and needs a small job, such as opening another layer. PUD is not drilled yet, so somebody still has to pay for the well. I would rather own PDP, because the money is spent and the cash has started.'),
        seconds: 45,
      };
    }
    const cards = deal(rng, COUNTS, { in: 3, out: 3 });
    return {
      kind: 'sort', prompt: `A US company is putting together its annual report. Its wells are in ${place}. Which of these can it count as proved reserves?`,
      bins: [{ id: 'in', label: 'Proved' }, { id: 'out', label: 'Stays out' }], cards,
      hints: ['Three things have to be true: the oil is reasonably certain, getting it pays, and an undrilled well has a plan behind it.', 'The plan has to get to an undrilled well within five years.'],
      solution: solution('It has to be reasonably certain, it has to pay, and an undrilled well needs a plan that gets to it within five years.', cardSteps(cards), 'Certain enough, worth getting, and in the plan. When one of the three is missing, it stays out.', 'Proved means reasonably certain, which is about a 90% chance. It has to pay at the price in the report, which is the average of the past twelve months. And an undrilled well counts only if the company has a plan to drill it within five years. Loans and hedges do not change the count.'),
      seconds: 55,
    };
  }),

  drill('energy.reserves/chances', 'How sure are you?', [1, 2], (rng, level) => {
    if (level === 1) {
      const p = rng.step(40, 200, 10), q = rng.step(20, 90, 10), r = rng.step(10, 80, 10), two = p + q, three = two + r;
      return {
        kind: 'number', prompt: `An engineer puts a field in ${field(producer(rng))} at ${p} million barrels proved, ${q} million probable and ${r} million possible. What are the three running totals, which people call 1P, 2P and 3P? And what is the chance of getting at least the 2P, roughly?`,
        fields: [
          blank('one', '1P, in millions of barrels', p, 'num', { decimals: 0 }), blank('two', '2P, in millions of barrels', two, 'num', { decimals: 0, traps: [trap(q, 'That is the probable part alone. 2P is a running total, so the proved barrels are in it.')] }),
          blank('three', '3P, in millions of barrels', three, 'num', { decimals: 0, traps: [trap(r, 'That is the possible part alone. 3P is all three together.')] }), blank('chance', 'Chance of at least the 2P, in percent', 0.5, 'pct', { decimals: 0, traps: [trap(0.9, 'That is the chance of getting at least the proved barrels.'), trap(0.1, 'That is the chance of getting all three together.')] }),
        ],
        hints: ['Each P is a total: proved, then proved and probable, then all three.', 'Proved is about 90% sure and all three together about 10%. The 2P lies in the middle.'],
        solution: solution(`${p}, ${two} and ${three} million barrels. There is about an even chance of getting at least ${two} million.`, [
          step('1P is the proved barrels, with about a 90% chance of getting at least that much.'), step('2P adds the probable ones, and the chance comes down to about 50%.', `${p} + ${q} = ${two}`), step('3P adds the possible ones, and the chance is about 10%.', `${two} + ${r} = ${three}`),
        ], 'Each step adds barrels and takes away certainty: about 90%, 50% and 10%.', `Proved is ${p} million, and I am about 90% sure of at least that. With the probable barrels it is ${two} million, at about even odds. With the possible ones it is ${three} million, at about one in ten. US public companies have to report proved. The other two are up to them.`),
        seconds: 45,
      };
    }
    const v = draw(rng, (r) => { const two = r.step(80, 300, 10), one = r.step(60, 240, 10), page = r.step(8, 14, 0.5), part = r.pick([0.2, 0.25, 0.3, 0.35, 0.4, 0.45]), b = page + r.step(1, 8, 0.5); return { two, one, part, pa: roundTo(page * two, 2), pb: roundTo(b * one, 2) }; }, (v) => { const a = v.pa / v.two, b = v.pb / v.one, real = v.pa / (v.two * (1 - v.part)); return whole(v.two * v.part, real * 4, v.pa / 10, v.pb / 10) && real <= 24 && real - b >= 1 && b > a; }), probable = v.two * v.part, proved = v.two - probable, a = v.pa / v.two, b = v.pb / v.one, real = v.pa / proved, place = rng.pick(['Alberta', 'Saskatchewan']), [name] = fields(rng, 1), other = `the ${name}`;
    return {
      kind: 'grid', prompt: `Two producers are for sale. The one in ${place} gives its reserves as 2P, as many companies outside the US do. The one in ${other} gives proved reserves. A colleague divides each price by the barrels on the page and calls the one in ${place} cheaper. What do you get when you compare proved with proved?`,
      head: ['', place, name],
      rows: [
        { label: 'Price with debt, $ in millions', cells: [{ given: v.pa, unit: 'usdm' }, { given: v.pb, unit: 'usdm' }] }, { label: 'Reserves on the page, million boe', cells: [{ given: v.two, unit: 'int' }, { given: v.one, unit: 'int' }] }, { label: 'Probable barrels in that', cells: [{ given: probable, unit: 'int' }, { given: 0, unit: 'int' }] },
        { label: 'Price for a boe on the page', cells: [ask(a, 'ps'), ask(b, 'ps')] }, { label: 'Proved reserves, million boe', cells: [ask(proved, 'num', { decimals: 0, traps: [trap(probable, 'Those are the probable ones. Take them off.'), trap(v.two + probable, 'The probable barrels are in the 2P already. Take them off.')] }), { given: v.one, unit: 'int' }] },
        { label: 'Price for a proved boe', cells: [ask(real, 'ps', { traps: [trap(roundTo(v.pa / probable, 2), 'Divide by the proved barrels, not the probable ones.'), trap(a, 'That still has the probable barrels in it.')] }), ask(b, 'ps')] },
      ],
      hints: ['2P is proved and probable together. Take the probable barrels out.', `The one in ${place} has ${plain(proved, 0)} million proved barrels.`],
      solution: solution(`For a proved barrel it is ${each(real)} in ${place} and ${each(b)} in ${other}, so the one in ${other} is cheaper.`, [
        step('As the page has it.', `${usd(v.pa)} / ${v.two}m = ${each(a)}`), step(`The one in ${other} gives proved barrels, so this one can stay.`, `${usd(v.pb)} / ${v.one}m = ${each(b)}`), step('Take the probable barrels out of the 2P.', `${v.two} - ${plain(probable, 0)} = ${plain(proved, 0)}`), step('Now both prices are for a proved barrel.', `${usd(v.pa)} / ${plain(proved, 0)}m = ${each(real)}`),
      ], '2P is a larger number than 1P for the same field. Put both companies on the same basis before you compare.', `The one in ${place} looks cheap at ${each(a)} a barrel, but ${plain(probable, 0)} million of its ${v.two} million barrels are only probable. On proved barrels it costs ${each(real)}, against ${each(b)} for the other one. So first I ask which reserves a company is quoting. Canadian reports also use a forecast of the oil price, and they can count the barrels before the royalty. In the US it is the average price of the past twelve months, and barrels after the royalty. After that I would ask how much of the proved part is flowing.`),
      seconds: 110,
    };
  }),

  drill('energy.reserves/pv10', 'PV-10', [1, 2, 3], (rng, level) => {
    const who = producer(rng);
    if (level === 1) {
      const one = rng.step(200, 600, 100) + rng.pick([0, 50]), two = rng.step(100, one - 50, 50), cash = [roundTo(one * 1.1, 2), roundTo(two * 1.21, 2)], all = cash[0] + cash[1], r = pvTen(cash);
      return {
        kind: 'grid', unit: 'usdm', prompt: `The proved wells of ${lower(who)} will bring in ${usd(cash[0])} next year and ${usd(cash[1])} the year after. That is after all their costs and before income tax. To keep it short, say that they are empty then. Each year’s cash comes at its end. What is the PV-10?`,
        head: ['$ in millions', 'Cash', 'Worth today'],
        rows: [
          { label: 'Year 1', cells: [{ given: cash[0] }, ask(one, 'usdm', { traps: [trap(cash[0], 'It comes a year from now, so it is worth less today.'), trap(roundTo(cash[0] * 0.9, 1), 'Divide by 1.1. Taking 10% off is a little too much.')] })] },
          { label: 'Year 2', cells: [{ given: cash[1] }, ask(two, 'usdm', { traps: [trap(cash[1] / 1.1, 'That brings it back one year. This cash is two years away.'), trap(roundTo(cash[1] / 1.2, 1), 'Interest earns interest. Two years at 10% make 1.21.'), trap(cash[1], 'It comes two years from now, so it is worth less today.')] })] },
          { label: 'Together', cells: [ask(all, 'usdm'), ask(r.value, 'usdm', { traps: [trap(all, 'That adds up the cash as if all of it came today.'), trap(roundTo(all / 1.1, 1), 'The second year has to come back two years.')] })] },
        ],
        hints: ['PV-10 is the value today, at 10% a year.', `Divide the first year by 1.1, and the second by 1.1 twice, which is 1.21.`],
        solution: solution(`${usd(r.value)}, from ${usd(all)} of cash.`, [step('One year away.', `${usd(cash[0])} / 1.1 = ${usd(one)}`), step('Two years away.', `${usd(cash[1])} / 1.21 = ${usd(two)}`), step('Add them up.', `${usd(one)} + ${usd(two)} = ${usd(r.value)}`)],
          'PV-10 is the cash from proved reserves, after their costs and before income tax, discounted at 10% a year.', `PV-10 is what the cash from the proved wells is worth today at 10%, before income tax. Here it is ${usd(r.value)}. It is good for comparing companies, because everybody uses the same 10%. What the company is worth is another number, because debt, head office and land beyond the proved wells are not in here.`),
        seconds: 60,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ a: r.step(200, 500, 10), b: r.step(150, 450, 10), run: r.step(60, 160, 10), less: r.step(10, 40, 5), wells: r.step(60, 200, 10), ta: r.step(20, 70, 10), tb: r.step(20, 90, 10) }), (v) => { const [ca, cb] = [v.a * 1.1, v.b * 1.21]; return whole(ca, cb, v.ta * 1.1, v.tb * 1.21 * 10) && v.b < v.a + v.wells / 1.1 && v.ta <= 0.2 * v.a && v.ta >= 0.08 * v.a && v.tb <= 0.24 * v.b && v.tb >= 0.12 * v.b; });
      const cash = [roundTo(v.a * 1.1, 2), roundTo(v.b * 1.21, 2)], tax = [roundTo(v.ta * 1.1, 2), roundTo(v.tb * 1.21, 2)], run = [v.run, v.run - v.less], sales = [cash[0] + run[0] + v.wells, cash[1] + run[1]], m = standardizedMeasure({ cash, tax }), off = v.ta + v.tb;
      return {
        kind: 'grid', unit: 'usdm', prompt: `These are the last two years of the proved wells of ${lower(who)}. Some of them still have to be drilled. Each year’s cash comes at its end. What is the PV-10? And what is the standardized measure, which is the number in the notes to the accounts?`,
        show: [{ type: 'table', head: ['$ in millions', 'Year 1', 'Year 2'], unit: 'usdm', rows: [['Sales, after royalty and production tax', sales[0], sales[1]], ['Running the wells', -run[0], -run[1]], ['Drilling proved wells', -v.wells, 0], ['Income tax', -tax[0], -tax[1]]] }],
        head: ['$ in millions', 'Year 1', 'Year 2'],
        rows: [
          { label: 'Cash before income tax', cells: [ask(cash[0], 'usdm', { traps: [trap(cash[0] - tax[0], 'That is after income tax. PV-10 is before it.'), trap(cash[0] + v.wells, 'Drilling the proved wells is a cost, too.')] }), ask(cash[1], 'usdm', { traps: [trap(cash[1] - tax[1], 'That is after income tax. PV-10 is before it.')] })] },
          { label: 'Worth today at 10%', cells: [ask(v.a, 'usdm', { traps: [trap(cash[0], 'It comes a year from now.')] }), ask(v.b, 'usdm', { traps: [trap(cash[1] / 1.1, 'That brings it back one year. This cash is two years away.')] })] },
          { label: 'PV-10', cells: ['', ask(m.pv10, 'usdm', { traps: [trap(cash[0] + cash[1], 'Add what each year is worth today.')] })] },
          { label: 'Standardized measure', cells: ['', ask(m.value, 'usdm', { traps: [trap(roundTo(m.pv10 - tax[0] - tax[1], 1), 'The tax is paid later, so it has to be discounted as well.'), trap(m.pv10 + off, 'Income tax comes off.')] })] },
        ],
        hints: ['Sales, less running the wells, less drilling. Income tax waits.', `The tax is worth ${usd(v.ta)} and ${usd(v.tb)} today.`],
        solution: solution(`The PV-10 is ${usd(m.pv10)}, and the standardized measure ${usd(m.value)}.`, [
          step('Year 1, after every cost and before income tax.', `${usd(sales[0])} - ${usd(run[0])} - ${usd(v.wells)} = ${usd(cash[0])}`), step('Year 2.', `${usd(sales[1])} - ${usd(run[1])} = ${usd(cash[1])}`), step('Bring both back to today.', `${usd(cash[0])} / 1.1 + ${usd(cash[1])} / 1.21 = ${usd(m.pv10)}`), step('The tax, brought back the same way.', `${usd(tax[0])} / 1.1 + ${usd(tax[1])} / 1.21 = ${usd(off)}`), step('Take it off.', `${usd(m.pv10)} - ${usd(off)} = ${usd(m.value)}`),
        ], 'PV-10 is before income tax. The standardized measure is the same sum after it.', `Sales, less running the wells, less the wells that still have to be drilled, all at 10%: that is ${usd(m.pv10)}. The notes to the accounts show the same sum after income tax, which is ${usd(m.value)}. Companies like to quote the PV-10, because tax differs from company to company and the wells are easier to compare without it.`),
        seconds: 130,
      };
    }
    const v = draw(rng, (r) => ({ made: r.step(4, 24, 1), fall: r.pick([0.1, 0.15, 0.2]), keep: r.pick([0.7, 0.75]), cost: r.step(12, 24, 1), high: r.step(70, 90, 2), low: r.step(48, 66, 2), late: r.pick([3, 4]) }), (v) => { const sec = ((12 - v.late) * v.high + v.late * v.low) / 12, a = sec * v.keep - v.cost, b = v.low * v.keep - v.cost; return v.high - v.low >= 16 && whole(sec, a * 2, b * 2, v.made * a, v.made * b, (v.made * a) / (0.1 + v.fall), (v.made * b) / (0.1 + v.fall)) && b >= 10 && 1 - b / a <= 0.6; });
    const first = [...Array(12 - v.late).fill(v.high), ...Array(v.late).fill(v.low)] as number[], sec = secPrice(first).price, left = [sec, v.low].map((p) => p * v.keep - v.cost), cash = left.map((x) => x * v.made), worth = cash.map((c) => fading({ first: c, decline: v.fall }).value), lost = 1 - worth[1] / worth[0], oil = 1 - v.low / sec, word = v.late === 3 ? 'three' : 'four';
    return {
      kind: 'grid', prompt: `The flowing wells of ${lower(who)} will make ${inMillions(v.made)} over the next year, and ${pct(v.fall)} less every year after. The company keeps ${pct(v.keep)} of the oil price after royalty and production tax, and a barrel costs ${each(v.cost)} to bring up. Oil was at ${each(v.high)} on the first day of each of the first ${v.late === 3 ? 'nine' : 'eight'} months of the year. On the first day of the last ${word} it was at ${each(v.low)}, and it is there today. What does the year-end report say these wells are worth at 10%, and what are they worth at today’s price? Each year’s cash comes at its end. You may need a calculator.`,
      head: ['', 'In the report', 'Today'],
      rows: [
        { label: 'Oil price', cells: [ask(sec, 'ps', { traps: [trap(v.low, 'That is today’s price. The report has to use the average of the past twelve months.'), trap((v.high + v.low) / 2, 'Weigh the two prices by how many months each one had.'), trap(v.high, 'That is how the year began. Take the average of all twelve months.')] }), { given: v.low, unit: 'ps' }] },
        { label: 'Left on a barrel', cells: left.map((x, i) => ask(x, 'ps', { traps: [trap([sec, v.low][i] - v.cost, `The company keeps only ${pct(v.keep)} of the price.`), trap([sec, v.low][i] * v.keep, 'Take off what it costs to bring the barrel up.'), trap(([sec, v.low][i] - v.cost) * v.keep, 'The owner of the minerals pays none of the costs. Take the cost off last.')] })) },
        { label: 'Cash next year, $ in millions', cells: cash.map((x) => ask(x, 'usdm')) },
        { label: 'Worth at 10%, $ in millions', cells: worth.map((x, i) => ask(x, 'usdm', { traps: [trap(cash[i] / 0.1, 'That is cash that never falls. Add the decline to the 10%.'), spare(cash[i] / v.fall, 'Add the 10% to the decline.')] })) },
        { label: 'Lower than in the report', cells: ['', ask(lost, 'pct', { decimals: 0, within: { abs: 0.01 }, traps: [trap(oil, 'That is how much lower the oil price is. The cost of a barrel stays, so the value falls by more.'), trap(worth[1] / worth[0], 'That is how much is left.')] })] },
      ],
      hints: ['The report uses the average of twelve first days. Work that out first.', `Cash that fades is worth next year’s cash over 10% plus the decline, so divide by ${pct(0.1 + v.fall)}.`],
      solution: solution(`${usd(worth[0])} in the report, and ${usd(worth[1])} at today’s price.`, [
        step('The price in the report.', `(${12 - v.late} * ${each(v.high)} + ${v.late} * ${each(v.low)}) / 12 = ${each(sec)}`), step('In the report: what a barrel leaves, times the barrels.', `(${each(sec)} * ${pct(v.keep)} - ${each(v.cost)}) * ${v.made} = ${plain(cash[0], 0)}`), step('Divide by the 10% and the decline together.', `${usd(cash[0])} / (10% + ${pct(v.fall)}) = ${usd(worth[0])}`),
        step('The same at today’s price.', `(${each(v.low)} * ${pct(v.keep)} - ${each(v.cost)}) * ${v.made} = ${plain(cash[1], 0)}`), step('And divide again.', `${usd(cash[1])} / (10% + ${pct(v.fall)}) = ${usd(worth[1])}`), step('Compare the two.', `1 - ${usd(worth[1])} / ${usd(worth[0])} = ${pct(roundTo(lost, 2))}`),
      ], 'The report looks backward twelve months. Run it again at today’s price before you use it for anything.', `The report has to use the average of the past twelve months, ${each(sec)}, and gets ${usd(worth[0])}. Oil is at ${each(v.low)} today, and at that price the same wells are worth ${usd(worth[1])}. The price is ${pct(roundTo(oil, 2))} lower and the value ${pct(roundTo(lost, 2))}, because the cost of a barrel stays. So I never put a PV-10 next to a price before I know which oil price is in it.`),
      seconds: 200,
    };
  }),

  drill('energy.reserves/why', 'The reserves shrank. Why?', [1, 2], (rng, level) => {
    const guilty = rng.pick(ALL), others = ALL.filter((c) => c !== guilty), fooled = level === 1 ? [] : rng.some(others, 2), told = rng.shuffle([...ALL]).map((c) => (c === guilty ? CAUSES[c].did(rng) : fooled.includes(c) ? CAUSES[c].looks(rng) : CAUSES[c].clean(rng))), g = CAUSES[guilty], fell = rng.step(0.1, 0.2, 0.01);
    return {
      kind: 'choice', prompt: `Proved reserves of ${lower(producer(rng))} fell ${pct(fell)} last year, although its new wells added as much as it produced. ${told.join(' ')} What explains the fall best?`,
      options: options(g.name, g.why, others.map((c) => [CAUSES[c].name, fooled.includes(c) ? CAUSES[c].decoy : CAUSES[c].no] as [string, string])),
      hints: ['Go through what you are told, one line at a time. Which of them takes barrels off the list?', ...(level === 2 ? ['Two of the lines sound like bad news and change nothing about what counts as proved.'] : ['Three of the four went the way everybody expected.'])],
      solution: solution(`${g.name}.`, [step(`**${g.name}.** ${g.why}`), ...others.map((c) => step(`**${CAUSES[c].name}.** ${fooled.includes(c) ? CAUSES[c].decoy : CAUSES[c].no}`))],
        'Apart from production, four things most often shrink proved reserves: a lower average price, a smaller plan, worse wells, and wells that were sold. Higher costs can do it, too.', `New wells made up for what it produced, so something else took barrels off the list. I go through four things: the average price in the report, the drilling plan, how the wells did against the forecast, and wells that were sold. Here it is ${guilty === 'price' ? 'the price. Old wells stop paying sooner, and some undrilled ones no longer pay at all' : guilty === 'plan' ? 'the plan. With fewer wells a year, some undrilled ones no longer fit into five years' : guilty === 'wells' ? 'the wells. They fell short, so the engineers cut the forecast' : 'the sale. Those barrels belong to somebody else now'}. ${guilty === 'price' || guilty === 'plan' ? 'The oil is still in the ground, and it can come back onto the list.' : guilty === 'wells' ? 'I would worry about that one most, because it says something about the wells that come next.' : 'I would ask what it got for them.'}`),
      seconds: level === 1 ? 45 : 60,
    };
  }),

  drill('energy.reserves/life', 'How long will it last?', [1, 2], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => ({ made: r.step(8, 60, 1), years: r.step(7, 15, 0.5), part: r.pick([0.4, 0.5, 0.6, 0.7, 0.75, 0.8]) }), (v) => whole(v.made * v.years, v.made * v.years * v.part, v.years * v.part * 10)), all = v.made * v.years, flowing = roundTo(all * v.part, 4), life = reserveLife({ reserves: all, production: v.made, producing: flowing });
      return {
        kind: 'number', prompt: `${producer(rng)} has ${inMillions(all, 'boe')} of proved reserves and makes ${inMillions(v.made, 'boe')} a year. Wells that flow today hold ${inMillions(flowing, 'boe')} of the reserves, and the rest is not drilled yet. How long do the reserves last at that pace? And how long do the flowing wells last alone?`,
        fields: [
          blank('all', 'All proved reserves', life.years, 'years', { traps: [trap(roundTo(v.made / all, 4), 'That is the part it uses up in a year. Divide the other way around.')] }),
          blank('flowing', 'Flowing wells alone', life.flowing!, 'years', { traps: [trap(roundTo((all - flowing) / v.made, 2), 'Those are the wells that nobody has drilled yet.'), trap(life.years, 'That has the undrilled wells in it.')] }),
        ],
        hints: ['Divide the barrels by what it makes in a year.', `${plain(all, 0)} over ${v.made}. Then do it again with the ${plain(flowing, 1, true)} that flow today.`],
        solution: solution(`${plain(life.years, 1, true)} years on paper, and ${plain(life.flowing!, 1, true)} for the flowing wells.`, [step('All proved reserves over a year of production.', `${plain(all, 0)} / ${v.made} = ${plain(life.years, 1, true)}`), step('Only the barrels that need no new wells.', `${plain(flowing, 1, true)} / ${v.made} = ${plain(life.flowing!, 1, true)}`)],
          'Reserve life is reserves over a year of production. It is for comparing companies. No field runs at full speed and then stops.', `It is ${plain(life.years, 1, true)} years on paper, which people call reserve life, or R over P. Nothing really stops then, because old wells fade slowly and new ones get drilled. Then I ask how much of it flows today. Here the flowing wells hold ${plain(life.flowing!, 1, true)} years, so the rest depends on drilling that somebody still has to pay for.`),
        seconds: 45,
      };
    }
    /** Whole barrels that still come to a clean number of years. */
    const clean = (x: number): boolean => Math.abs(x * 10 - Math.round(x * 10)) < 0.06;
    const one = (low: number, high: number, at?: number) => draw(rng, (r) => { const made = 10_000 * r.int(2, 12), life = at === undefined ? r.step(9.5, 13.5, 0.1) : at + r.step(-0.3, 0.3, 0.1), all = Math.round(overYear(made) * life); return { made, all, flowing: Math.round(all * r.step(low, high, 0.01)) }; }, (v) => clean(v.all / overYear(v.made)) && clean(v.flowing / overYear(v.made)));
    const [fa, fb] = fields(rng, 2), a = one(0.72, 0.85), b = one(0.35, 0.5, roundTo(a.all / overYear(a.made), 1)), A = reserveLife({ reserves: a.all, production: overYear(a.made), producing: a.flowing }), B = reserveLife({ reserves: b.all, production: overYear(b.made), producing: b.flowing }), two = [a, b], runs = [A, B];
    return {
      kind: 'grid', prompt: `Two producers, one in the ${fa} and one in the ${fb}, tell you about the same reserve life. How long do their reserves last at today’s pace, and how long do the wells last that flow today? Use 365 days.`,
      head: ['', fa, fb],
      rows: [
        { label: 'Proved reserves, million boe', cells: two.map((v) => ({ given: v.all, unit: 'int' as const })) }, { label: 'Of that, flowing today', cells: two.map((v) => ({ given: v.flowing, unit: 'int' as const })) }, { label: 'Makes in a day, boe', cells: two.map((v) => ({ given: v.made, unit: 'int' as const })) },
        { label: 'Makes in a year, million boe', cells: two.map((v) => ask(overYear(v.made), 'num', { traps: [trap(v.made / 1e6, 'That is one day. Multiply by 365.')] })) }, { label: 'All reserves last, years', cells: runs.map((r) => ask(r.years, 'num', { within: { abs: 0.11 } })) },
        { label: 'Flowing wells last, years', cells: runs.map((r, i) => ask(r.flowing!, 'num', { traps: [trap(r.years, 'That has the undrilled wells in it.'), trap(roundTo((two[i].all - two[i].flowing) / overYear(two[i].made), 1), 'Those are the wells that nobody has drilled yet.')] })) },
      ],
      hints: ['Turn barrels a day into barrels a year first.', `The one in the ${fa} makes ${plain(overYear(a.made), 1)} million boe a year, and the one in the ${fb} ${plain(overYear(b.made), 1)} million.`],
      solution: solution(`On paper ${plain(A.years, 1)} years in the ${fa} and ${plain(B.years, 1)} in the ${fb}. The flowing wells last ${plain(A.flowing!, 1)} and ${plain(B.flowing!, 1)}.`, [
        step(`A year of production in the ${fa}, in millions.`, `${plain(a.made, 0)} * 365 / 1,000,000 = ${plain(overYear(a.made), 1)}`), step('All of its reserves over that.', `${a.all} / ${plain(overYear(a.made), 1)} = ${plain(A.years, 1)}`), step('Then only the wells that flow today.', `${a.flowing} / ${plain(overYear(a.made), 1)} = ${plain(A.flowing!, 1)}`),
        step(`A year of production in the ${fb}.`, `${plain(b.made, 0)} * 365 / 1,000,000 = ${plain(overYear(b.made), 1)}`), step('All of its reserves over that.', `${b.all} / ${plain(overYear(b.made), 1)} = ${plain(B.years, 1)}`), step('Then only the wells that flow today.', `${b.flowing} / ${plain(overYear(b.made), 1)} = ${plain(B.flowing!, 1)}`),
      ], 'Two companies with the same reserve life can have very different bills ahead. Ask how much of it flows today.', `On paper they last ${plain(A.years, 1)} and ${plain(B.years, 1)} years, so they look the same. But the one in the ${fa} has ${plain(A.flowing!, 1)} years in wells that flow today, and the one in the ${fb} only ${plain(B.flowing!, 1)}. So the second has to drill far more just to stay where it is, and a bank would lend it less against the same number of barrels.`),
      seconds: 120,
    };
  }),

  drill('energy.reserves/roll', 'What replaced the barrels?', [1, 2, 3], (rng, level) => {
    const v = year(rng), who = producer(rng), added = v.added, r = rollForward({ opening: v.opening, produced: v.produced, drilled: v.drilled, bought: v.bought, revised: v.revised, spent: v.spent }), claim = rollForward({ opening: v.opening, produced: v.produced, drilled: added, spent: v.spent }), own = recycleRatio({ netback: v.netback, finding: r.finding! }), says = recycleRatio({ netback: v.netback, finding: claim.finding! }), pays = own.ratio > 1;
    if (level === 1) return {
      kind: 'grid', prompt: `“Last year we added more than we produced,” says ${lower(who)}. This is its year. How much does it have at the end? And how much of its production did it replace, first counting everything, and then only what it drilled for?`,
      head: ['Millions of boe', 'Last year'],
      rows: [
        { label: 'Reserves at the start', cells: [{ given: v.opening, unit: 'int' }] }, { label: 'Produced', cells: [{ given: -v.produced, unit: 'int' }] }, { label: 'Added by drilling', cells: [{ given: v.drilled, unit: 'int' }] }, { label: 'Bought with other wells', cells: [{ given: v.bought, unit: 'int' }] }, { label: 'Added by a higher oil price', cells: [{ given: v.revised, unit: 'int' }] },
        { label: 'Reserves at the end', cells: [ask(r.closing, 'int', { traps: [trap(r.closing + v.produced, 'Take off what it produced.'), trap(v.opening - v.produced + v.drilled, 'The barrels it bought and the ones from a higher price are in its reserves, too.')] })], total: true },
        { label: 'Replaced by everything', cells: [ask(r.all, 'pct', { decimals: 0, traps: [trap(added / v.opening, 'Divide by what it produced.')] })] },
        { label: 'Replaced by drilling', cells: [ask(r.byDrilling, 'pct', { decimals: 0, traps: [trap(r.all, 'That counts everything.'), trap((v.drilled + v.bought) / v.produced, 'It bought some of those. Count only what it drilled for.'), trap(v.drilled / added, 'That is the part of the new barrels that came from drilling. Divide by what it produced.')] })] },
      ],
      hints: ['Add what came in and take off what went out.', `It produced ${v.produced} million. Drilling added ${v.drilled} million of the ${added} million new ones.`],
      solution: solution(`${plain(r.closing, 0)} million boe at the end. It replaced ${pct(r.all)} in all, and ${pct(r.byDrilling)} by drilling.`, [
        step('From the start to the end of the year.', `${v.opening} - ${v.produced} + ${v.drilled} + ${v.bought} + ${v.revised} = ${plain(r.closing, 0)}`), step('Everything that was added, over what it produced.', `(${v.drilled} + ${v.bought} + ${v.revised}) / ${v.produced} = ${pct(r.all)}`), step('Only what it drilled for.', `${v.drilled} / ${v.produced} = ${pct(r.byDrilling)}`),
      ], 'Ask where the new barrels came from: drilling, buying or a higher price. Drilling is the part that the company can do again.', `It did add ${added} million barrels against ${v.produced} million produced. But ${v.bought} million were bought, and ${v.revised} million came from a higher oil price, which takes no work at all. Its own drilling replaced ${pct(r.byDrilling)}. Then I would ask what those barrels cost.`),
      seconds: 90,
    };
    if (level === 2) return {
      kind: 'grid', prompt: `${who} produced ${v.produced} million boe last year. It added ${v.drilled} million by drilling, bought ${v.bought} million, and got ${v.revised} million from a higher oil price. It spent ${usd(v.spent)} on drilling. A boe leaves ${each(v.netback)} after royalty, taxes and running costs. Its slides count every new barrel. You count only what it drilled for. What does each of you get?`,
      head: ['', 'The slides', 'You'],
      rows: [
        { label: 'New barrels, millions of boe', cells: [ask(added, 'int'), ask(v.drilled, 'int')] },
        { label: 'Production replaced', cells: [ask(claim.all, 'pct', { decimals: 0, traps: [trap(v.produced / added, 'Put the new barrels on top.')] }), ask(r.byDrilling, 'pct', { decimals: 0, traps: [trap(v.produced / v.drilled, 'Put the new barrels on top.')] })] },
        { label: 'Drilling cost of a new boe', cells: [ask(claim.finding!, 'ps'), ask(r.finding!, 'ps', { traps: [trap(claim.finding!, 'Drilling did not add the barrels it bought, or the ones from a higher price.'), trap(roundTo(v.spent / v.produced, 2), 'Divide by the new barrels, not by what it produced.')] })] },
        { label: 'What a boe leaves / its cost', cells: [ask(says.ratio, 'x', { decimals: 2, within: { abs: 0.05 } }), ask(own.ratio, 'x', { decimals: 2, within: { abs: 0.05 }, traps: [trap(roundTo(1 / own.ratio, 2), 'Put what a boe leaves on top.')] })] },
      ],
      hints: ['The money for drilling is the same in both columns. The number of barrels is not.', `Drilling cost ${usd(v.spent)} and added ${v.drilled} million boe.`],
      solution: solution(`The slides say ${each(claim.finding!)} a barrel and ${mx(says.ratio)}. Counting what it drilled for, it is ${each(r.finding!)} and ${mx(own.ratio)}.`, [
        step('The slides put every new barrel under the cost of drilling.', `${usd(v.spent)} / (${v.drilled} + ${v.bought} + ${v.revised})m = ${each(claim.finding!)}`), step('Drilling added fewer than that.', `${usd(v.spent)} / ${v.drilled}m = ${each(r.finding!)}`), step('It replaced this part of its production.', `${v.drilled} / ${v.produced} = ${pct(r.byDrilling)}`), step(`What a boe leaves, over what it cost to add. ${pays ? 'Above 1.0x, drilling brings back more than it costs.' : 'Below 1.0x, every new barrel loses money.'}`, `${each(v.netback)} / ${each(r.finding!)} = ${mx(own.ratio)}`),
      ], 'Divide what drilling cost by the barrels that drilling added. Then divide what a barrel leaves by that. This is the recycle ratio.', `The slides divide the drilling budget by every new barrel, and get ${each(claim.finding!)}. But drilling added only ${v.drilled} million of the ${added} million, so each of those cost ${each(r.finding!)}. A barrel leaves ${each(v.netback)}, so drilling returns ${mx(own.ratio)} what it costs. ${pays ? 'That is less than the slides say, and the ratio leaves out how many years the money takes to come back.' : 'So it loses money, and the slides hide it.'}`),
      seconds: 120,
    };
    return {
      kind: 'recall', prompt: `At a conference, the CEO of ${lower(who)} says: “We replaced ${pct(r.all)} of our production last year.” Your VP leans over and asks: “Are you impressed?” You have the numbers in front of you. Answer out loud, in under a minute.`,
      show: [facts([fact('Produced, million boe', v.produced), fact('Added by drilling', v.drilled), fact('Bought with other wells', v.bought), fact('Added by a higher oil price', v.revised), fact('Spent on drilling', v.spent, 'usdm'), fact('A boe leaves, after running costs', v.netback, 'ps')])],
      points: [
        { id: 'where', text: 'Ask where the barrels came from: drilling, buying, or a higher price.', must: true }, { id: 'own', text: `Work out that drilling alone replaced ${pct(r.byDrilling)}.`, must: true }, { id: 'cost', text: `Work out what each of those barrels cost: ${each(r.finding!)}.`, must: true },
        { id: 'leaves', text: `Hold that against the ${each(v.netback)} that a barrel leaves, and say that drilling ${pays ? `pays back ${mx(own.ratio)} its cost` : 'loses money'}.`, must: true }, { id: 'price', text: 'Say that a higher oil price adds barrels with no work, and a lower one takes them away again.' },
      ],
      talk: 45,
      follow: [
        { ask: 'Could a good company replace less than 100%?', answer: 'Yes. If its best wells are drilled, or prices are poor, it can be right to pay the cash out and shrink. It should say so plainly.' },
        { ask: 'Why not divide by all the new barrels?', answer: `Because drilling did not add them. The company paid for the ${v.bought} million it bought out of another budget, and the ${v.revised} million came from the price. With all of them the cost looks like ${each(claim.finding!)}, and it is ${each(r.finding!)}.` },
      ],
      hints: ['Three questions: where did the barrels come from, what did they cost, and what does a barrel leave?', `Drilling added ${v.drilled} million for ${usd(v.spent)}.`],
      solution: solution(`Drilling alone replaced ${pct(r.byDrilling)}, at ${each(r.finding!)} a barrel. A barrel leaves ${each(v.netback)}, so it ${pays ? `pays back ${mx(own.ratio)} its cost` : 'loses money'}.`, [
        step('Only what it drilled for, over what it produced.', `${v.drilled} / ${v.produced} = ${pct(r.byDrilling)}`), step('What each of those barrels cost.', `${usd(v.spent)} / ${v.drilled}m = ${each(r.finding!)}`), step('What a barrel leaves, over that.', `${each(v.netback)} / ${each(r.finding!)} = ${mx(own.ratio)}`),
      ], 'Where did the barrels come from, what did they cost, and what does a barrel leave?', `Not yet. It added ${added} million barrels, but ${v.bought} million were bought and ${v.revised} million came from a higher oil price. Its own drilling added ${v.drilled} million, so it replaced ${pct(r.byDrilling)}. That drilling cost ${usd(v.spent)}, or ${each(r.finding!)} a barrel, and a barrel leaves ${each(v.netback)}. ${pays ? `So drilling pays back ${mx(own.ratio)} its cost. I would still ask how many years that takes, because the ratio does not count the wait. And its own wells replace less than it sells.` : 'So every barrel it drills for loses money, and I would want it to stop.'}`),
      seconds: 100,
    };
  }),

  drill('energy.reserves/five', 'Five years to drill it', [1, 2], (rng, level) => {
    const who = producer(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ spots: r.step(120, 600, 10), pace: r.step(15, 80, 5), size: r.pick([0.4, 0.5, 0.6, 0.8]) }), (v) => v.pace * 5 <= 0.85 * v.spots && v.pace * 5 >= 0.35 * v.spots && whole(v.pace * 5 * v.size)), f = fiveYearRule({ locations: v.spots, perYear: v.pace });
      return {
        kind: 'number', prompt: `${who} has ${v.spots} good places left to drill, all of them beside wells that work. Its board has approved a plan for ${v.pace} wells a year. A new well gets ${plain(v.size, 1)} million boe for the company. How many of these places can it count as proved in its annual report, and how many barrels is that?`,
        fields: [
          blank('in', 'Places that count', f.counted, 'int', { traps: [trap(v.spots, 'It has to get to them within five years, and the plan is too small for that.'), trap(v.pace, 'That is one year of the plan. The rule looks five years ahead.')] }), blank('out', 'Places that stay out', f.left, 'int', { traps: [trap(f.counted, 'Those are the ones that count.')] }),
          blank('boe', 'Proved undeveloped, in millions of boe', f.counted * v.size, 'num', { traps: [trap(v.spots * v.size, 'That is all of the places. Count the ones the plan gets to.')] }),
        ],
        hints: ['Which rule is there for wells that nobody has drilled yet?', `An undrilled well counts if the plan gets to it within five years. The plan drills ${v.pace} a year.`],
        solution: solution(`${f.counted} places, with ${inMillions(f.counted * v.size, 'boe')}. The other ${f.left} stay out.`, [step('What the plan drills in five years.', `5 * ${v.pace} = ${f.counted}`), step('The rest stays out, although the rock is just as good.', `${v.spots} - ${f.counted} = ${f.left}`), step('Turn the places into barrels.', `${f.counted} * ${plain(v.size, 1)} = ${plain(f.counted * v.size, 0)}`)],
          'An undrilled well counts as proved only if there is a plan to drill it within five years, with few exceptions. Otherwise a company could list wells that it will never pay for.', `The SEC wants a plan that gets to an undrilled well within five years. At ${v.pace} a year that is ${f.counted} of the ${v.spots}. The other ${f.left} have the same rock and no money behind them, so they stay out. To check a company, I compare how many wells it lists with how many it drilled last year.`),
        seconds: 50,
      };
    }
    const v = draw(rng, (r) => ({ spots: r.step(200, 600, 10), pace: r.step(30, 80, 5), cut: r.step(10, 50, 5), size: r.pick([0.4, 0.5, 0.6, 0.8]), flowing: r.step(60, 300, 10) }), (v) => { const a = 5 * v.pace * v.size, b = 5 * v.cut * v.size; return v.cut <= 0.75 * v.pace && v.cut >= 0.4 * v.pace && 5 * v.pace <= v.spots && whole(a, b, ((a - b) / (a + v.flowing)) * 100) && (a - b) / (a + v.flowing) >= 0.08; });
    const before = fiveYearRule({ locations: v.spots, perYear: v.pace }), after = fiveYearRule({ locations: v.spots, perYear: v.cut }), gone = before.counted - after.counted, boe = gone * v.size, all = before.counted * v.size + v.flowing;
    return {
      kind: 'number', prompt: `${who} has ${v.spots} good places to drill, beside wells that work. Its plan was ${v.pace} new wells a year, and it counts the undrilled ones as far as the SEC lets it. Each holds ${plain(v.size, 1)} million boe for the company. Its flowing wells hold another ${v.flowing} million. Now oil falls, and the board cuts the plan to ${v.cut} wells a year. Leave out what the lower price does to the flowing wells. How much comes off the proved reserves?`,
      fields: [
        blank('before', 'Undrilled wells it counted before', before.counted, 'int', { traps: [trap(v.spots, 'The rule looks five years ahead. The old plan did not get to all of them.')] }), blank('after', 'Undrilled wells it can count now', after.counted, 'int', { traps: [trap(v.cut, 'That is one year. The rule looks five years ahead.')] }),
        blank('gone', 'Barrels that come off, in millions of boe', boe, 'num', { traps: [trap((v.spots - after.counted) * v.size, 'Some of those never counted. Compare with what it counted before.'), trap((v.pace - v.cut) * v.size, 'That is one year of the difference. The rule looks five years ahead.')] }),
        blank('fall', 'Fall in proved reserves, in percent', boe / all, 'pct', { decimals: 0, traps: [trap(boe / (before.counted * v.size), 'That is the fall in undrilled barrels. The flowing wells are proved, too.'), trap(boe / v.flowing, 'Measure it against all of the proved barrels, as they were before.')] }),
      ],
      hints: ['An undrilled well counts if the plan gets to it within five years.', `It counted ${before.counted} before. Now five years of the plan are ${after.counted}.`],
      solution: solution(`${gone} wells and ${inMillions(boe, 'boe')} come off, which is ${pct(boe / all)} of its proved reserves.`, [
        step('What the old plan got to in five years.', `5 * ${v.pace} = ${before.counted}`), step('What the new one gets to.', `5 * ${v.cut} = ${after.counted}`), step('Turn the difference into barrels.', `(${before.counted} - ${after.counted}) * ${plain(v.size, 1)} = ${plain(boe, 0)}`), step('Over all the proved barrels it had.', `${plain(boe, 0)} / (${before.counted} * ${plain(v.size, 1)} + ${v.flowing}) = ${pct(boe / all)}`),
      ], 'A smaller budget shrinks proved reserves, although nothing changes underground.', `The rule lets it count what the plan drills within five years. That was ${before.counted} wells and is now ${after.counted}. So ${gone} wells drop off the list, with ${plain(boe, 0)} million barrels, and proved reserves fall ${pct(boe / all)}. The rock has not changed. If the budget comes back, so do the barrels.`),
      seconds: 100,
    };
  }),

  drill('energy.reserves/bid', 'What would you pay for it?', [1, 2, 3], (rng, level) => {
    const who = lower(producer(rng));
    if (level === 1) {
      const pdp = rng.step(300, 1200, 50), pdnp = rng.step(50, 200, 10), pud = rng.step(200, 900, 50), keep = [1, rng.pick([0.8, 0.9]), rng.pick([0.5, 0.6, 0.7])], h = haircut([{ category: 'pdp', value: pdp, keep: keep[0] }, { category: 'pdnp', value: pdnp, keep: keep[1] }, { category: 'pud', value: pud, keep: keep[2] }]);
      return {
        kind: 'grid', unit: 'usdm', prompt: `A reserve report for ${who} puts a value on each class, all discounted at 10%. You are asked what a buyer should pay. The more can still go wrong with a class, the less of it you count. What do you come to with these percentages?`,
        head: ['$ in millions', 'In the report', 'You pay'],
        rows: [
          ...h.rows.map((x) => ({ label: `${x.category.short}, counted at ${pct(x.keep)}`, cells: [{ given: x.value }, ask(x.counted, 'usdm', { traps: [x.keep < 1 && trap(x.value * (1 - x.keep), 'That is what you take off.'), trap(x.value, 'That is what the report says. Count a part of it.')] })] })),
          { label: 'Together', cells: [ask(h.value, 'usdm'), ask(h.counted, 'usdm', { traps: [trap(h.value, 'That is the report. It assumes that every well gets paid for, drilled on time and works.')] })], total: true },
        ],
        hints: ['Multiply each class by its percentage.', `PUD is ${usd(pud)} in the report, and you count ${pct(keep[2])} of it.`],
        solution: solution(`${usd(h.counted)}, where the report adds up to ${usd(h.value)}.`, [...h.rows.map((x) => step(`${x.category.short}. ${x.category.what}`, `${usd(x.value)} * ${pct(x.keep)} = ${usd(x.counted)}`)), step('Add them up.', `${h.rows.map((x) => usd(x.counted)).join(' + ')} = ${usd(h.counted)}`)],
          'Count flowing wells in full, and less the further a class is from flowing. The percentages are judgment.', `I would pay about ${usd(roundTo(h.counted, -1))}. The report adds up to ${usd(h.value)}, but the 10% only pays for waiting. I take the flowing wells at full value, the ones that need a small job at ${pct(keep[1])}, and the undrilled ones at ${pct(keep[2])}, because somebody still has to pay for them and they can disappoint. Before that I would ask which oil price is in the report.`),
        seconds: 75,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ pdp: r.step(300, 1000, 50), pdnp: r.step(50, 200, 50), pud: r.step(300, 900, 50), probable: r.step(100, 400, 50), need: r.step(0.75, 1, 0.05) }), (v) => whole(v.pud * v.need, v.pud * 0.6, v.pdnp * 0.8, v.probable * 0.2)), h = haircut([{ category: 'pdp', value: v.pdp }, { category: 'pdnp', value: v.pdnp }, { category: 'pud', value: v.pud }, { category: 'probable', value: v.probable }]), get = (id: string): number => h.rows.find((x) => x.category.id === id)!.counted, others = h.counted - get('pud'), asks = roundTo(others + v.pud * v.need, 2);
      return {
        kind: 'number', prompt: `A reserve report for ${who} has PDP at ${usd(v.pdp)}, PDNP at ${usd(v.pdnp)}, PUD at ${usd(v.pud)} and probable at ${usd(v.probable)}, all at 10%. You count PDP in full, PDNP at 80%, PUD at 60% and probable at 20%. The seller asks ${usd(asks)}. What is it worth to you? And at what percentage would you have to count the PUDs to get to the seller’s price?`,
        fields: [
          blank('worth', 'Worth to you', h.counted, 'usdm', { traps: [trap(h.value, 'That adds up the whole report.'), trap(v.pdp, 'That is only the flowing wells.')] }), blank('gap', 'The seller asks for this much more', asks - h.counted, 'usdm', { traps: [trap(h.value - asks, 'That is the gap to the report. Compare with your own number.')] }),
          blank('need', 'PUDs would have to count, in percent', v.need, 'pct', { decimals: 0, traps: [trap((asks - h.counted) / v.pud, 'That is what you would have to add to your 60%.'), trap(asks / h.value, 'That is as if every class were counted the same. The other three stay as they are.')] }),
        ],
        hints: ['Work out what you count for the three other classes. Those stay the same.', `Without PUDs you are at ${usd(others)}. The rest of ${usd(asks)} would have to come from PUDs of ${usd(v.pud)}.`],
        solution: solution(`It is worth ${usd(h.counted)} to you. The seller’s price needs PUDs at ${pct(v.need)}.`, [
          step('PDP, PDNP and probable.', `${usd(v.pdp)} + 80% * ${usd(v.pdnp)} + 20% * ${usd(v.probable)} = ${usd(others)}`), step('With PUDs at 60%.', `${usd(others)} + 60% * ${usd(v.pud)} = ${usd(h.counted)}`), step('What the PUDs have to bring at the seller’s price.', `${usd(asks)} - ${usd(others)} = ${usd(asks - others)}`), step('Over what the report says they are worth.', `${usd(asks - others)} / ${usd(v.pud)} = ${pct(v.need)}`),
        ], 'Turn the price around and ask what somebody has to believe about the undrilled wells to pay it.', `I count ${usd(h.counted)}. At ${usd(asks)} the seller wants me to count PUDs at ${pct(v.need)}, where I use 60%. They are proved, so the oil is reasonably certain. But I still have to find the money, drill at the cost they assumed, and sell at the price of that day. I would go up only if they show me recent invoices for wells and neighbors with years of steady output.`),
        seconds: 110,
      };
    }
    const v = draw(rng, (r) => ({ lump: r.step(200, 900, 20), years: r.pick([3, 4, 5, 6]), keep: r.pick([0.6, 0.65, 0.7, 0.75, 0.8]) }), (v) => Math.abs(v.keep - (1.1 / 1.2) ** v.years) >= 0.03), at = [0.1, 0.2].map((r) => presentValue(v.lump, r, v.years)), cut = haircut([{ category: 'pud', value: at[0], keep: v.keep }]).counted, both = haircut([{ category: 'pud', value: at[1], keep: v.keep }]).counted, same = at[1] / at[0];
    return {
      kind: 'number', prompt: `The undrilled wells of ${who} will bring in one lump of ${usd(v.lump)} in ${v.years} years, after their cost. At 10% that has a value today, and three people allow for the risk in three ways. The first counts ${pct(v.keep)} of that value. The second discounts at 20%. The third does both. What does each of them get? And what percentage would the first have to count to get as much as the second? You may need a calculator.`,
      fields: [
        blank('ten', 'Worth today at 10%', at[0], 'usdm', { within: { rel: 0.01 }, traps: [trap(roundTo(v.lump / (1 + 0.1 * v.years), 1), 'Interest earns interest. Use 1.1 to the power of the years.')] }), blank('cut', `The first, who counts ${pct(v.keep)}`, cut, 'usdm', { within: { rel: 0.01 }, traps: [trap(at[0] * (1 - v.keep), 'That is what the haircut takes away.')] }),
        blank('twenty', 'The second, at 20%', at[1], 'usdm', { within: { rel: 0.01 }, traps: [trap(roundTo(at[0] / 2, 1), 'Twice the rate does not halve the value. Work it out again with 1.2.')] }), blank('both', 'The third, who does both', both, 'usdm', { within: { rel: 0.015 } }),
        blank('same', 'The first would have to count, in percent', same, 'pct', { decimals: 0, within: { abs: 0.01 }, traps: [trap(1 - same, 'That is what the higher rate takes away. How much is left to count?')] }),
      ],
      hints: [`Divide by 1.1 to the power of ${v.years}, and then by 1.2 to the power of ${v.years}.`, 'For the last one, divide the value at 20% by the value at 10%.'],
      solution: solution(`${usd(roundTo(cut, 1))} with the haircut, ${usd(roundTo(at[1], 1))} at 20%, and ${usd(roundTo(both, 1))} with both.`, [
        step('At 10%.', `${usd(v.lump)} / 1.1^${v.years} = ${usd(roundTo(at[0], 1))}`), step('The haircut.', `${usd(roundTo(at[0], 1))} * ${pct(v.keep)} = ${usd(roundTo(cut, 1))}`), step('A higher rate.', `${usd(v.lump)} / 1.2^${v.years} = ${usd(roundTo(at[1], 1))}`), step('Both together.', `${usd(roundTo(at[1], 1))} * ${pct(v.keep)} = ${usd(roundTo(both, 1))}`), step('What the higher rate leaves of the value at 10%.', `${usd(roundTo(at[1], 1))} / ${usd(roundTo(at[0], 1))} = ${pct(roundTo(same, 2))}`),
      ], 'Use a haircut or a higher rate for the risk. Doing both charges for it twice.', `A haircut and a higher rate are two ways to say the same thing. For cash that is ${v.years} years away, going from 10% to 20% leaves ${pct(roundTo(same, 2))}, so it works like counting ${pct(roundTo(same, 2))} of the value. Whoever does both ends at ${usd(roundTo(both, 0))} and has charged for the same risk twice. I would pick one and say which.`),
      seconds: 170,
    };
  }),
];
