/**
 * Drills on reserves, declining wells, pipelines and plants, how producers pay for things, and power, with the answers worked out a second way.
 * - The question is read back from the page: the prompt, the facts, the tables and the given cells. The answer is then worked out here, without the engine.
 * - Every sum in a worked answer has to be true as printed.
 * - `hand` holds answers worked out on paper from the question alone, one for every drill and level.
 */
import { describe, expect, it } from 'vitest';
import type { Exercise } from '~/core/exercise';
import { gaveUp } from '~/drills/energy/_kit';
import { drills as decline } from '~/drills/energy/decline';
import { drills as finance } from '~/drills/energy/finance';
import { drills as midstream } from '~/drills/energy/midstream';
import { drills as power } from '~/drills/energy/power';
import { drills as reserves } from '~/drills/energy/reserves';
import { drillBook, fact, grid, pick, row, sum } from '../helpers/drillbook';

const { cases, same, chosen, sorted, matched, hand, everyDrill } = drillBook('energy', [...reserves, ...decline, ...midstream, ...finance, ...power], gaveUp);

/** The present value of cash that shrinks by the same share every year, added up year by year. */
const fades = (first: number, fall: number, rate = 0.1): number => { let worth = 0; for (let i = 1, c = first, d = 1; i < 600; i++) { d /= 1 + rate; worth += c * d; c *= 1 - fall; } return worth; };
const over = (rate: number, years: number): number => { let d = 1; for (let i = 0; i < years; i++) d *= 1 + rate; return d; };
/** What a dollar a year is worth today, one year at a time. */
const yearly = (rate: number, years: number): number => { let worth = 0; for (let y = 1; y <= years; y++) worth += 1 / over(rate, y); return worth; };
const points = (t: Exercise): string => { if (t.kind !== 'recall') throw new Error('not one to say out loud'); return t.points.map((p) => p.text).join(' '); };

describe('reserves: which ones, and how sure', () => {
  it('the classes', () => {
    sorted('reserves/classes', 1, { pdp: [/^A pump that has brought up/, /^A new well that came on last month/, /^An old gas well that makes a little/, /^Forty wells that sold oil/], pdnp: [/^A second layer of oil behind the steel pipe/, /^A finished well that waits/, /^A well that stopped when its pump broke/, /^A gas well that was shut because gas was too cheap/], pud: [/^A spot between two good wells/, /^The next four places on a lease/, /^Oil beside a good well that needs a well of its own/, /^A place one row over/] });
    sorted('reserves/classes', 2, {
      in: [/in the approved plan for next year$/, /reaches in its fourth year$/, /^A layer behind the pipe/, /^Next year’s oil, which has been sold already/, /^Wells that a bank holds/, /until the day it stops paying$/],
      out: [/with no date and no money for it$/, /reaches in its ninth year$/, /^Oil that costs/, /after its pump costs more than its oil brings in$/, /^A promising spot eleven miles/, /an even chance of being there$/, /^The oil that stays in the rock/, /^The part of the oil that goes to the owner of the minerals$/],
    });
    for (const t of cases('reserves/classes', 2, 80)) if (t.kind === 'sort') for (const c of t.cards) if (/^Oil that costs/.test(c.text)) { const [cost, price] = pick(c.text, /costs (\$[\d.]+) a barrel to get, in a report that has to use (\$[\d.]+)/); expect(cost).toBeGreaterThan(price); }
  });
  it('the three totals', () => {
    same('reserves/chances', 1, (t) => { const [p, q, r] = pick(t.prompt, /at (\d+) million barrels proved, (\d+) million probable and (\d+) million possible/); return [p, p + q, p + q + r, 0.5]; });
    same('reserves/chances', 2, (t) => {
      const paid = grid(t, /^Price with debt/), page = grid(t, /^Reserves on the page/), maybe = grid(t, /^Probable barrels/)[0], each = paid.map((x, i) => x / page[i]), real = paid[0] / (page[0] - maybe);
      expect([each[0] < each[1], real > each[1]], 'the first looks cheaper and is dearer').toEqual([true, true]);
      return [each[0], each[1], page[0] - maybe, real, each[1]];
    });
  });
});

describe('reserves: what they are worth, and why they move', () => {
  it('PV-10', () => {
    same('reserves/pv10', 1, (t) => { const [a, b] = pick(t.prompt, /bring in (\$[\d,.]+m) next year and (\$[\d,.]+m) the year after/), one = a / over(0.1, 1), two = b / over(0.1, 2); return [one, two, a + b, one + two]; });
    same('reserves/pv10', 2, (t) => {
      const sales = row(t, /^Sales/), run = row(t, /^Running/), wells = row(t, /^Drilling/), tax = row(t, /^Income tax/), cash = sales.map((s, i) => s + run[i] + wells[i]), at = (xs: number[]) => xs.map((x, i) => x / over(0.1, i + 1));
      expect(sum(tax)).toBeLessThan(0);
      return [...cash, ...at(cash), sum(at(cash)), sum(at(cash)) + sum(at(tax))];
    });
    same('reserves/pv10', 3, (t) => {
      const [made, fall, keep, cost] = pick(t.prompt, /will make ([\d.]+) million barrels over the next year, and (\d+%) less every year after\. The company keeps (\d+%) of .* costs (\$[\d.]+) to bring up/), [high, low] = pick(t.prompt, /at (\$[\d.]+) on the first day of each of the first .* at (\$[\d.]+), and it is there today/), late = /of the last three it/.test(t.prompt) ? 3 : 4;
      expect(t.prompt).toContain(late === 3 ? 'first nine months' : 'first eight months');
      const sec = sum([...Array(12 - late).fill(high), ...Array(late).fill(low)]) / 12, left = [sec, low].map((p) => p * keep - cost), cash = left.map((x) => x * made), worth = cash.map((c) => fades(c, fall));
      expect(1 - worth[1] / worth[0], 'the value falls by more than the price').toBeGreaterThan(1 - low / sec);
      return [sec, ...left, ...cash, ...worth, 1 - worth[1] / worth[0]];
    });
  });
  it('why they shrank', () => {
    /** Reads the four lines, and names the one that takes barrels off the list. */
    const cause = (t: Exercise): string => {
      const bad: string[] = [], price = /averaged \$(\d+) over the past year, after \$(\d+) the year before/.exec(t.prompt), plan = /has (\d+) new wells a year, where the last one had (\d+)/.exec(t.prompt);
      if (price && +price[1] < +price[2]) bad.push('The oil price that the report has to use');
      if (plan && +plan[1] < +plan[2]) bad.push('A smaller drilling plan');
      if (/less oil than the engineers had forecast/.test(t.prompt)) bad.push('Wells that turned out worse than the engineers had forecast');
      if (/It sold its wells in/.test(t.prompt)) bad.push('Wells that it sold to another company');
      expect(bad.length, t.prompt).toBe(1);
      return bad[0];
    };
    for (const level of [1, 2] as const) { chosen('reserves/why', level, cause, 60); expect(new Set(cases('reserves/why', level, 60).map(cause)).size, 'all four come up').toBe(4); }
    for (const t of cases('reserves/why', 2, 60)) expect([/last two weeks of December/, /changed the company that drills/, /just as the engineers had forecast/, /ahead of time, at a fixed price/].filter((re) => re.test(t.prompt)).length, 'two things that only sound bad').toBe(2);
  });
  it('how long they last', () => {
    same('reserves/life', 1, (t) => { const [all, made, flowing] = pick(t.prompt, /has ([\d.]+) million boe of proved reserves and makes ([\d.]+) million boe a year\. Wells that flow today hold ([\d.]+) million/); return [all / made, flowing / made]; });
    same('reserves/life', 2, (t) => {
      const all = grid(t, /^Proved reserves/), flowing = grid(t, /^Of that/), made = grid(t, /^Makes in a day/).map((x) => (x * 365) / 1e6), life = all.map((x, i) => x / made[i]), now = flowing.map((x, i) => x / made[i]);
      expect(Math.abs(life[0] - life[1]), 'about the same life').toBeLessThan(0.4); expect(now[0] - now[1], 'and very different wells').toBeGreaterThan(2);
      return [...made, ...life, ...now];
    });
  });
});

describe('reserves: replacing, booking and buying them', () => {
  it('what replaced the barrels', () => {
    same('reserves/roll', 1, (t) => { const [open, made, drilled, bought, price] = [/at the start/, /^Produced/, /^Added by drilling/, /^Bought/, /^Added by a higher/].map((re) => grid(t, re)[0]); expect(drilled + bought + price).toBeGreaterThan(-made); return [open + made + drilled + bought + price, (drilled + bought + price) / -made, drilled / -made]; });
    same('reserves/roll', 2, (t) => {
      const [made, drilled, bought, price, spent, leaves] = pick(t.prompt, /produced ([\d.]+) million boe last year\. It added ([\d.]+) million by drilling, bought ([\d.]+) million, and got ([\d.]+) million from a higher oil price\. It spent (\$[\d,]+m) on drilling\. A boe leaves (\$[\d.]+)/), all = drilled + bought + price;
      return [all, drilled, all / made, drilled / made, spent / all, spent / drilled, leaves / (spent / all), leaves / (spent / drilled)];
    });
    for (const t of cases('reserves/roll', 3)) {
      const [made, drilled, bought, price, spent, leaves] = [/^Produced/, /^Added by drilling/, /^Bought/, /^Added by a higher/, /^Spent/, /^A boe leaves/].map((re) => fact(t, re)), own = spent / drilled, said = pick(t.prompt, /We replaced (\d+%) of our production/)[0];
      expect(said).toBeCloseTo((drilled + bought + price) / made, 6);
      expect(points(t)).toContain(`drilling alone replaced ${Math.round((drilled / made) * 100)}%`);
      expect(points(t)).toContain(`barrels cost: $${own % 1 ? own.toFixed(2) : own}.`);
      expect(points(t)).toContain(leaves > own ? 'say that drilling pays' : 'say that drilling loses money');
    }
  });
  it('five years to drill it', () => {
    same('reserves/five', 1, (t) => { const [spots, pace, size] = pick(t.prompt, /has (\d+) good places .* a plan for (\d+) wells a year\. A new well gets ([\d.]+) million boe/), counts = Math.min(spots, 5 * pace); expect(counts).toBeLessThan(spots); return [counts, spots - counts, counts * size]; });
    same('reserves/five', 2, (t) => { const [spots, pace, size, flowing, cut] = pick(t.prompt, /has (\d+) good places .* plan was (\d+) new wells a year, .* Each holds ([\d.]+) million boe .* hold another (\d+) million\. .* cuts the plan to (\d+) wells/), was = Math.min(spots, 5 * pace), now = Math.min(spots, 5 * cut), gone = (was - now) * size; return [was, now, gone, gone / (was * size + flowing)]; });
  });
  it('what a buyer pays', () => {
    same('reserves/bid', 1, (t) => { if (t.kind !== 'grid') throw new Error(); const lines = t.rows.slice(0, 3).map((r) => { const [, part] = [0, ...pick(r.label, /counted at (\d+%)/)]; return { value: grid(t, new RegExp(`^${r.label.split(',')[0]},`))[0], part }; }), pay = lines.map((l) => l.value * l.part); return [...pay, sum(lines.map((l) => l.value)), sum(pay)]; });
    same('reserves/bid', 2, (t) => { const [pdp, pdnp, pud, probable, asks] = pick(t.prompt, /PDP at (\$[\d,.]+m), PDNP at (\$[\d,.]+m), PUD at (\$[\d,.]+m) and probable at (\$[\d,.]+m), .* asks (\$[\d,.]+m)\./); expect(t.prompt).toContain('PDP in full, PDNP at 80%, PUD at 60% and probable at 20%'); const rest = pdp + 0.8 * pdnp + 0.2 * probable, mine = rest + 0.6 * pud; return [mine, asks - mine, (asks - rest) / pud]; });
    same('reserves/bid', 3, (t) => { const [lump, years, keep] = pick(t.prompt, /one lump of (\$[\d,]+m) in (\d+) years, .* first counts (\d+%) of that value/), ten = lump / over(0.1, years), twenty = lump / over(0.2, years); expect(t.prompt).toContain('second discounts at 20%'); return [ten, ten * keep, twenty, twenty * keep, twenty / ten]; });
  });
});

describe('decline: wells that fade', () => {
  it('down the curve', () => {
    same('decline/path', 1, (t) => { const [start, first, second, third] = pick(t.prompt, /starts at ([\d,]+) barrels a day\. It loses (\d+%) of that in its first year\. .* loses (\d+%) of what is left by then, and in the third (\d+%)/), a = start * (1 - first), b = a * (1 - second), c = b * (1 - third); return [a, a / start, b, b / start, c, c / start]; });
    same('decline/path', 2, (t) => {
      const at = [/^Day one/, /^After 1 year/, /^After 2 years/, /^After 3 years/].map((re) => row(t, re)), fell = (i: number, well: number): number => 1 - at[i][well] / at[i - 1][well];
      expect(fell(1, 0), 'the shale well falls less every year').toBeGreaterThan(fell(2, 0)); expect(fell(2, 0)).toBeGreaterThan(fell(3, 0));
      expect(Math.abs(fell(1, 1) - fell(3, 1)), 'and the old field about the same').toBeLessThan(0.004);
      return [fell(1, 0), fell(1, 1), fell(2, 0), fell(2, 1), fell(3, 0), fell(3, 1)];
    });
  });
  it('standing still', () => {
    same('decline/still', 1, (t) => { const [made, fades, cost, ebitdax] = pick(t.prompt, /makes ([\d,]+) boe a day, and in a year its wells lose (\d+%) of that\. New wells cost it (\$[\d,]+) for each boe a day that they add\. It earns (\$[\d,]+m)/), gone = made * fades, drill = (gone * cost) / 1e6; return [gone, drill, ebitdax - drill]; });
    same('decline/still', 2, (t) => { const cost = pick(t.prompt, /new wells cost (\$[\d,]+) for each/)[0], made = grid(t, /^Makes in a day/), fades = grid(t, /^Loses in a year/), ebitdax = grid(t, /^EBITDAX/), gone = made.map((m, i) => m * fades[i]), drill = gone.map((g) => (g * cost) / 1e6), kept = drill.map((d, i) => ebitdax[i] - d); expect(kept[1]).toBeGreaterThan(kept[0]); return [...gone, ...drill, ...kept]; });
    same('decline/still', 3, (t) => { const [spent, start, end, fades] = pick(t.prompt, /spent (\$[\d,]+m) on new wells\. It began the year at ([\d,]+) boe a day and ended it at ([\d,]+)\. The wells it had at the start lost (\d+%)/), added = end - start * (1 - fades), each = (spent * 1e6) / added; return [added, each, (end * fades * each) / 1e6]; });
  });
  it('a curve that is too good', () => {
    sorted('decline/curve', 1, {
      high: [/^It stops counting/, /stood far apart, and the next ones will stand close/, /twenty best wells/, /whose pipe got stuck/, /in the best corner/, /^Its wells are two miles long, and the next ones will be one mile long$/],
      fair: [/^It lines the wells up by month/, /^It says how many wells stand behind/, /^It counts barrels for each 1,000 feet/, /as much room between them/, /^It has every well/],
    });
    same('decline/curve', 2, (t) => { const [said, real] = grid(t, /^First year/), worth = grid(t, /^Cash, worth today/)[0], cost = pick(t.prompt, /A well costs (\$[\d.]+m) to drill/)[0], left = (worth * real) / said, a = worth - cost, b = left - cost; expect(b).toBeGreaterThan(0); return [1 - real / said, left, a, b, 1 - b / a]; });
    for (const t of cases('decline/curve', 3)) {
      const [said, worth, cost, real] = pick(t.prompt, /curve with ([\d,]+) barrels .* worth (\$[\d.]+m) today, and a well costs (\$[\d.]+m)\. .* wells: ([\d,]+) barrels on average/), short = 1 - real / said;
      expect(pick(points(t), /barrels, so ([\d.]+%) short/)[0]).toBeCloseTo(short, 4);
      expect(points(t)).toContain(`a well adds about $${+(worth * (1 - short) - cost).toFixed(2)}m, where the company says $${+(worth - cost).toFixed(2)}m`);
    }
  });
});

describe('decline: which wells to drill, and when to stop', () => {
  it('one well', () => {
    same('decline/well', 1, (t) => { const cost = pick(t.prompt, /costs (\$[\d.]+m) to drill/)[0], cash = [1, 2, 3, 4, 5].map((y) => grid(t, new RegExp(`^Year ${y}`))[0]), far = cash.map((_, i) => sum(cash.slice(0, i + 1))), k = far.findIndex((x) => x >= cost); expect(k).toBeGreaterThan(0); return [...far, k + (cost - far[k - 1]) / cash[k], far[4] / cost]; });
    same('decline/well', 2, (t) => { const cost = pick(t.prompt, /costs (\$[\d.]+m) to drill/)[0], cash = [1, 2, 3, 4].map((y) => grid(t, new RegExp(`^Year ${y}`))[0]), worth = cash.map((c, i) => c / over(0.1, i + 1)); return [...worth, sum(cash), sum(worth), sum(worth) - cost]; });
    same('decline/well', 3, (t) => {
      const [oil, worth, cost, keep, run] = pick(t.prompt, /With oil at (\$[\d.]+), .* worth (\$[\d.]+m) today at 10%\. Drilling the well costs (\$[\d.]+m)\. The company keeps (\d+%) .* pays (\$[\d.]+) a barrel/), left = oil * keep - run, needs = cost / worth, even = (left * needs + run) / keep;
      expect((worth * (even * keep - run)) / left - cost, 'at that price the well adds nothing').toBeCloseTo(0, 6);
      return [left, needs, left * needs, even];
    });
    for (const t of cases('decline/rank', 2, 60)) if (t.kind === 'order') {
      const adds = t.items.map((x) => { const [cost, worth] = pick(String(x), /^Costs (\$[\d.]+m), and its cash is worth (\$[\d.]+m) today$/); return { each: (worth - cost) / cost, all: worth - cost }; });
      for (let i = 1; i < adds.length; i++) expect(adds[i - 1].each - adds[i].each, t.items.join(' | ')).toBeGreaterThan(0.04);
      expect(adds.some((x, i) => i > 0 && x.all > adds[0].all), 'the best for a dollar does not add the most in all').toBe(true);
    }
  });
  it('young wells and old ones', () => {
    same('decline/ages', 1, (t) => { if (t.kind !== 'grid') throw new Error(); const parts = t.rows.slice(0, 3).map((r) => { const fades = pick(r.label, /fades (\d+%)/)[0]; return { made: grid(t, new RegExp(`^${r.label}`))[0], fades }; }), lost = parts.map((p) => p.made * p.fades), all = pick(t.prompt, /makes ([\d,]+) boe/)[0]; expect(sum(parts.map((p) => p.made))).toBeCloseTo(all, 6); return [...lost, sum(lost), sum(lost) / all]; });
    same('decline/ages', 2, (t) => { const [own, a, bought, b, cost] = pick(t.prompt, /makes ([\d,]+) boe a day, and its wells fade (\d+%) a year\. It buys an old field that makes ([\d,]+) and fades (\d+%) a year\. New wells cost it (\$[\d,]+)/), all = own + bought, was = own * a, now = was + bought * b; return [all, was, now, now / all, (was * cost) / 1e6, (now * cost) / 1e6]; });
    same('decline/ages', 3, (t) => {
      const [first, second, later] = pick(t.prompt, /loses (\d+%) in its first year, (\d+%) in its second, and (\d+%) in every year after/), [young, middle, old] = [/^Drilled this year, boe/, /^Drilled the year before, boe/, /^Older than that, boe/].map((re) => fact(t, re));
      const a = [young * (1 - first), young * (1 - first) * (1 - second)], b = [middle * (1 - second), middle * (1 - second) * (1 - later)], c = [old * (1 - later), old * (1 - later) * (1 - later)], now = young + middle + old, one = a[0] + b[0] + c[0], two = a[1] + b[1] + c[1];
      expect(1 - one / now, 'the second year is milder').toBeGreaterThan(1 - two / one);
      return [...a, ...b, ...c, one, two, 1 - one / now, 1 - two / one];
    });
  });
  it('the first year in your head, and the last barrel', () => {
    for (const t of cases('decline/early', 2)) if (t.kind === 'estimate') {
      // The true answer lies between a straight line and the same percentage every month. The drill has to accept anything in between.
      const [start, end, oil] = pick(t.prompt, /starts at ([\d,]+) barrels a day\. A year later it makes ([\d,]+)\. Oil sells for (\$[\d.]+)/), line = (((start + end) / 2) * 365 * oil) / 1e6, steady = ((start - end) / Math.log(start / end)) * 365 * oil / 1e6;
      for (const guess of [line, steady]) { expect(guess).toBeLessThan(t.answer * (1 + (t.factor ?? 0.3))); expect(guess).toBeGreaterThan(t.answer / (1 + (t.factor ?? 0.3))); }
    }
    same('decline/last', 2, (t) => { const [cost, high, made, low] = pick(t.prompt, /costs (\$[\d,]+) a month .* A barrel leaves (\$[\d.]+) .* The well makes ([\d,]+) barrels a month .* leaves only (\$[\d.]+)\./); expect(made).toBeGreaterThan(cost / high); expect(made).toBeLessThan(cost / low); return [cost / high, cost / low, made * low - cost]; });
    same('decline/last', 3, (t) => { const [made, fades, cost, high, low] = pick(t.prompt, /makes ([\d,]+) barrels a month and loses (\d+%) of that every year\. It costs (\$[\d,]+) a month .* A barrel leaves (\$[\d.]+) .* leaves (\$[\d.]+)\./), years = (least: number): number => Math.log(made / least) / -Math.log(1 - fades); return [cost / high, years(cost / high), cost / low, years(cost / low)]; });
  });
});

describe('pipelines and plants: what they are paid for', () => {
  it('a fee for each barrel', () => {
    same('midstream/fee', 1, (t) => { const [moves, fee, cost, slip] = pick(t.prompt, /moves ([\d,]+) barrels a day and charges (\$[\d.]+) for each\. Running the pipe costs (\$[\d,]+m) a year, .* (\d+%) fewer barrels/), fees = (moves * fee * 365) / 1e6, lost = fees * slip; return [fees, fees - cost, lost, lost / (fees - cost)]; });
    same('midstream/fee', 2, (t) => {
      const [made, oil, cost, fee, run, low, slip] = pick(t.prompt, /make ([\d,]+) million barrels a year\. Their owner sells the oil at (\$[\d.]+), and each barrel costs it (\$[\d.]+)\. The pipeline .* charges (\$[\d.]+) a barrel, and costs (\$[\d,]+m) a year .* falls to (\$[\d.]+)\. .* (\d+%) fewer/), left = made * (1 - slip);
      const own = [made * (oil - cost), made * (low - cost), left * (low - cost)], pipe = [made * fee - run, made * fee - run, left * fee - run];
      expect(grid(t, /^Before/)).toEqual([own[0], pipe[0]]);
      expect(1 - own[2] / own[0], 'the producer feels it more').toBeGreaterThan(1 - pipe[2] / pipe[0]);
      return [own[1], pipe[1], own[2], pipe[2], 1 - own[2] / own[0], 1 - pipe[2] / pipe[0]];
    });
  });
  it('four contracts', () => {
    matched('midstream/plant', 1, [[/pays for room for [\d,]+ mcf a day, used or not$/, 'Take-or-pay'], [/sends nothing all month still pays/, 'Take-or-pay'], [/gets \d+ cents for each mcf that comes in/, 'Fixed fee'], [/a barrel that stays away pays nothing$/, 'Fixed fee'], [/keeps \d+% of the money$/, 'Percent of proceeds'], [/whatever its gas and liquids sell for/, 'Percent of proceeds'], [/^The plant keeps the liquids, and buys gas/, 'Keep-whole'], [/lives off the liquids it took out$/, 'Keep-whole']]);
    same('midstream/plant', 2, (t) => {
      const [inlet, fee, keeps, down, up] = pick(t.prompt, /takes in (\d+) million mcf .* fixed fee: (\$[\d.]+) for each .* proceeds: (\d+%) of .* liquids get (\d+%) cheaper and gas (\d+%) dearer/), [gas, liquids, back] = [/^Clean gas/, /^Liquids/, /^Gas it buys/].map((re) => fact(t, re));
      const was = [inlet * fee, keeps * (gas + liquids), liquids - back], now = [inlet * fee, keeps * (gas * (1 + up) + liquids * (1 - down)), liquids * (1 - down) - back * (1 + up)];
      expect(Math.max(...was) / Math.min(...was), 'about the same before').toBeLessThan(1.26);
      expect(was[2] - now[2], 'keep-whole swings the most').toBeGreaterThan(Math.abs(was[1] - now[1]));
      return now;
    });
  });
  it('promised volumes', () => {
    same('midstream/promise', 1, (t) => { const [promised, fee, sends] = pick(t.prompt, /promised to send ([\d,]+) barrels a day through it at (\$[\d.]+) each, .* sends only ([\d,]+)\./); return [sends * fee, (promised - sends) * fee, promised * fee, (promised * fee) / sends]; });
    same('midstream/promise', 2, (t) => {
      const [fee, drop] = pick(t.prompt, /pays (\$[\d.]+) a barrel\. .* send (\d+%) less/), who = [/^First customer/, /^Second customer/, /^Third customer/].map((re) => row(t, re)), pays = who.map(([promised, sent]) => Math.max(promised, sent * (1 - drop))), before = sum(who.map(([promised, sent]) => Math.max(promised, sent)));
      expect(who[2][0], 'the third promised nothing').toBe(0); expect(who[0][1]).toBeGreaterThan(who[0][0]); expect(who[1][1]).toBe(who[1][0]);
      expect(1 - sum(pays) / before, 'the promises hold up the fees').toBeLessThan(drop - 0.1);
      return [...pays, sum(pays), (sum(pays) * fee * 365) / 1e6, 1 - sum(pays) / before];
    });
  });
});

describe('pipelines and plants: the payout, the value and the next pipe', () => {
  it('is the payout covered', () => {
    same('midstream/cover', 1, (t) => { const [ebitda, interest, upkeep, paid] = [/^EBITDA$/, /^Interest/, /^Upkeep/, /^Paid out/].map((re) => grid(t, re)[0]), left = ebitda + interest + upkeep; return [left, left + paid, left / -paid, (left + paid) / ebitda]; });
    same('midstream/cover', 2, (t) => { const [ebitda, interest, paid, says, real, target] = pick(t.prompt, /has (\$[\d,]+m) of EBITDA and pays (\$[\d,]+m) of interest\. It pays its owners (\$[\d,]+m) a year\. It says that (\$[\d,]+m) a year .* upkeep takes (\$[\d,]+m)\. .* covered ([\d.]+x)\?/), a = ebitda - interest - says, b = ebitda - interest - real; expect(real).toBeGreaterThan(says); return [a / paid, b / paid, b - paid, b / target]; });
    for (const t of cases('midstream/cover', 3)) {
      const [customer, ebitda, cut] = pick(t.prompt, /brings in (\$[\d,]+m) of the company’s (\$[\d,]+m) of EBITDA\. .* a fee that is (\d+%) lower/), [debt, interest, upkeep, paid] = [/^Debt/, /^Interest/, /^Upkeep/, /^Paid out/].map((re) => fact(t, re)), then = ebitda - customer * cut, said = points(t);
      const [e, was, now] = pick(said, /EBITDA falls to (\$[\d,.]+m), so debt goes from ([\d.]+x) to ([\d.]+x) EBITDA/), [before, after] = pick(said, /coverage goes from ([\d.]+x) to ([\d.]+x)/), [gone] = pick(said, /without this customer, debt would be ([\d.]+x)/);
      expect(e).toBeCloseTo(then, 6); expect(was).toBeCloseTo(debt / ebitda, 1); expect(now).toBeCloseTo(debt / then, 1); expect(before).toBeCloseTo((ebitda - interest - upkeep) / paid, 2);
      expect(Math.abs(after - (then - interest - upkeep) / paid)).toBeLessThan(0.0051); expect(gone).toBeCloseTo(debt / (ebitda - customer), 1);
      expect(/not covered any more/.test(said)).toBe(then - interest - upkeep < paid);
    }
  });
  it('what it is worth', () => {
    same('midstream/worth', 2, (t) => { const [ebitda, paid, multiple, wanted] = pick(t.prompt, /has (\$[\d,]+m) of EBITDA and pays its owners (\$[\d,]+m) a year\. .* trade at ([\d.]+x) EBITDA\. .* payout of (\d+%) a year/), debt = grid(t, /^Net debt/)[0], one = ebitda * multiple, two = paid / wanted + debt; return [two / ebitda, one, two, one - debt, two - debt, paid / (one - debt)]; });
    same('midstream/worth', 3, (t) => { const [long, high, small, low, debt, units, price] = pick(t.prompt, /earns (\$[\d,]+m) of EBITDA, and lines like that sell for ([\d.]+x)\. .* earns (\$[\d,]+m), and those sell for ([\d.]+x)\. The company has (\$[\d,]+m) of net debt and (\d+) million shares, which trade at (\$[\d.]+)\./), a = long * high, b = small * low, each = (a + b - debt) / units; return [a, b, (a + b) / (long + small), each, each / price - 1]; });
  });
  it('build it or not', () => {
    chosen('midstream/build', 1, (t) => {
      if (t.kind !== 'choice') throw new Error();
      const multiple = pick(t.prompt, /trades at ([\d.]+x) EBITDA/)[0], adds = t.options.map((o) => { const [cost, earns] = pick(String(o.text), /^Costs (\$[\d,]+m) and earns (\$[\d,]+m) a year$/); return { text: String(o.text), adds: earns * multiple - cost, built: cost / earns, earns }; }).sort((a, b) => b.adds - a.adds);
      expect(adds[0].adds, 'a clear winner').toBeGreaterThan(1.3 * adds[1].adds); expect(adds[3].adds, 'and one that loses').toBeLessThan(0);
      expect(Math.min(...adds.slice(1).map((x) => x.built)), 'which is not the cheapest one for a dollar').toBeLessThan(adds[0].built); expect(Math.max(...adds.slice(1).map((x) => x.earns)), 'or the largest').toBeGreaterThan(adds[0].earns);
      return adds[0].text;
    });
    same('midstream/build', 2, (t) => { const [cost, fees, run, signed, multiple] = pick(t.prompt, /new pipe for (\$[\d,.]+m)\. Full, it would take in (\$[\d,]+m) of fees a year\. Running it costs (\$[\d,]+m) a year, .* signed for (\d+%) of it\. The company trades at ([\d.]+x)/), full = fees - run, then = fees * signed - run; return [full, cost / full, then, cost / then, then * multiple - cost]; });
    same('midstream/build', 3, (t) => { const [cost, fees, run, multiple, signed] = pick(t.prompt, /new pipe for (\$[\d,.]+m)\. Full, it would take in (\$[\d,]+m) of fees a year\. Running it costs (\$[\d,]+m) a year, .* trades at ([\d.]+x) EBITDA\. .* signed for (\d+%)\./), needs = cost / multiple, takes = needs + run, more = takes / (fees * signed) - 1; expect(/have to go up/.test(t.prompt)).toBe(more > 0); return [needs, takes, takes / fees, Math.abs(more)]; });
  });
});

describe('pipelines: partnership or corporation', () => {
  it('what the tax takes', () => same('midstream/partner', 1, (t) => { const [profit, old, now] = pick(t.prompt, /earns (\$[\d,]+m) before income tax\. .* A corporation paid (\d+%) of its profit to the federal government until 2017, and pays (\d+%) now/), a = profit - profit * old, b = profit - profit * now; expect(old).toBeCloseTo(0.35, 9); expect(now).toBeCloseTo(0.21, 9); return [profit * old, profit * now, a, b, profit, profit, (profit - a) / a, (profit - b) / b]; }));
  it('what speaks for each', () => sorted('midstream/partner', 2, { stay: [/^It pays no corporate income tax/, /^Its profit would be taxed twice/, /^Owners who have held for years could owe tax/, /^It expects a large taxable profit/, /^Much of its payout is not taxed until/], change: [/^The big stock indexes leave/, /^Mutual funds may put at most 25%/, /^Owners complain about the K-1/, /^It wants to buy a large software/, /^New pipes give it so much depreciation/, /^The corporate tax rate has fallen/] }));
});

describe('the bank and its limit', () => {
  it('what it lends', () => {
    same('finance/base', 1, (t) => { const [spring, lends, drawn, fall] = pick(t.prompt, /at (\$[\d,]+m), with a cautious oil price of its own\. It lends at most (\d+%) of that\. The company has borrowed (\$[\d,]+m)\. .* gets (\$[\d,]+m) for the wells/); expect(drawn).toBeGreaterThan(fall * lends); expect(drawn).toBeLessThan(spring * lends); return [spring * lends, spring * lends - drawn, fall * lends, drawn - fall * lends]; });
    same('finance/base', 2, (t) => {
      const [waiting, undrilled, lends, drawn] = pick(t.prompt, /finished and wait count at (\d+%), and places not drilled yet at (\d+%)\. It lends (\d+%) of what counts\. The company has drawn (\$[\d,]+m)/), [flow, wait, dig] = [/^Wells that flow/, /^Finished, and waiting/, /^Not drilled yet/].map((re) => grid(t, re)), counts = flow.map((x, i) => x + waiting * wait[i] + undrilled * dig[i]);
      // Banks often cap what wells that do not flow can add at 30% of what counts. No question may come near that, because it does not say so.
      counts.forEach((c, i) => expect((c - flow[i]) / c).toBeLessThan(0.3));
      return [...counts, ...counts.map((c) => c * lends), ...counts.map((c) => c * lends - drawn)];
    });
  });
  it('and what to do when it is cut', () => {
    same('finance/cure', 2, (t) => { const [gap, lends, cents] = pick(t.prompt, /owes (\$[\d,]+m) more than the limit\. .* six equal monthly parts\. .* lends (\d+%) of what those are worth\. .* the bank takes (\d+) cents off/), helps = 1 - cents / 100; return [gap / 6, gap / lends, gap / helps, gap - gap * helps]; });
    for (const t of cases('finance/cure', 3)) {
      const [drawn, worth, lends] = pick(t.prompt, /We have (\$[\d,]+m) drawn, and the bank says that our wells are worth (\$[\d,]+m) now\. .* The bank lends (\d+%) of the value/), gap = drawn - worth * lends, said = points(t);
      expect(t.prompt).toContain('takes 50 cents off the limit for each dollar');
      expect(pick(said, /the limit is (\$[\d,.]+m), so the company owes (\$[\d,.]+m) too much/)).toEqual([worth * lends, gap].map((x) => +x.toFixed(6)));
      expect(pick(said, /Over six months that is (\$[\d,.]+m) a month/)[0]).toBeCloseTo(gap / 6, 6); expect(pick(said, /That takes (\$[\d,.]+m) of them/)[0]).toBeCloseTo(gap / lends, 6); expect(pick(said, /back the loan, it takes (\$[\d,.]+m),/)[0]).toBeCloseTo(gap * 2, 6);
    }
  });
});

describe('buying wells, land and companies', () => {
  it('closing day', () => {
    const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July'];
    same('finance/closing', 1, (t) => { const [price, monthly, deposit] = pick(t.prompt, /for (\$[\d,]+m)\. The contract .* collects (\$[\d,]+m) a month after costs\. The buyer paid a deposit of (\d+%)/), months = MONTHS.indexOf(/closes on (\w+) 1\./.exec(t.prompt)![1]), at = price - months * monthly; expect(months).toBeGreaterThan(1); return [-months * monthly, at, -price * deposit, at - price * deposit]; });
    same('finance/closing', 2, (t) => { const [price, a, b, c, spent, owns, lease, deposit] = pick(t.prompt, /pays (\$[\d,]+m) for wells .* made (\$[\d,]+m) in January, (\$[\d,]+m) in February and (\$[\d,]+m) in March, .* also paid (\$[\d,]+m) for a new well .* owns only (\d+%) of a lease that the price counted in full, at (\$[\d,]+m)\. .* deposit of (\d+%)/), off = lease - lease * owns, at = price - (a + b + c) + spent - off; return [a + b + c, off, at, at - price * deposit]; });
  });
  it('the land under the wells', () => {
    same('finance/land', 1, (t) => { const [price, acres, makes, each] = pick(t.prompt, /pays (\$[\d,]+m) for ([\d,]+) net acres .* already make ([\d,]+) boe a day\. Wells like that sell for (\$[\d,]+) for each/), wells = (makes * each) / 1e6; return [wells, price - wells, ((price - wells) * 1e6) / acres]; });
    same('finance/land', 2, (t) => { const [price, acres, makes, places, low, high] = pick(t.prompt, /pays (\$[\d,]+m) for ([\d,]+) net acres .* already makes ([\d,]+) boe a day, and has room for (\d+) more wells\. .* Some say (\$[\d,]+), and some (\$[\d,]+)\./), wells = [low, high].map((x) => (makes * x) / 1e6), land = wells.map((x) => price - x); return [...wells, ...land, ...land.map((x) => (x * 1e6) / acres), ...land.map((x) => x / places)]; });
  });
  it('who can carry debt', () => {
    sorted('finance/debt', 1, { carry: [/^A pipeline that customers pay for full or empty/, /^Storage tanks that three large refiners rent/, /^A solar farm that has sold its power for twenty years/, /^A utility that a state commission/, /^Old wells that fade 6% a year/], light: [/^A shale producer with new wells, no hedges/, /^A company that drills where nobody/, /^A company that rents out drilling rigs/, /^A gas plant that sells its power at whatever/, /^A producer that has to spend two thirds/] });
    same('finance/debt', 2, (t) => {
      const [ebitda, times, rate, a, b] = pick(t.prompt, /each with (\$[\d,]+m) of EBITDA\. It would put debt of ([\d.]+x) EBITDA on either one, at (\d+%) interest\. .* EBITDA of the first falls (\d+%) and of the second (\d+%)/), interest = ebitda * times * rate, keeps = grid(t, /^To stay the same size/), left = keeps.map((k) => ebitda - interest + k), bad = [ebitda * (1 - a) - interest + keeps[0], ebitda * (1 - b) - interest + keeps[1]];
      expect(bad[0], 'the steady one still pays in a bad year').toBeGreaterThan(0); expect(bad[1], 'and the producer does not').toBeLessThan(0);
      return [-interest, -interest, ...left, ...bad];
    });
  });
  it('an investor who pays for the wells', () => {
    same('finance/drillco', 2, (t) => { const [wells, each, pays, takes, first] = pick(t.prompt, /for (\d+) new wells at (\$[\d.]+m) each, .* offers to pay (\d+%) of the cost\. In return it takes (\d+%) of the cash .* bring in (\$[\d,]+m) after costs/), cost = wells * each, mine = cost * (1 - pays), gets = first * (1 - takes); return [cost * pays, mine, mine / wells, gets, gets / mine]; });
    same('finance/drillco', 3, (t) => {
      const [paid, takes, rate, first, second] = pick(t.prompt, /has paid (\$[\d,.]+m) for new wells .* takes (\d+%) of their cash until it has earned (\d+%) a year on its money\. .* bring in (\$[\d,]+m) in the first year and (\$[\d,]+m) in the second/), a = paid + paid * rate - takes * first, b = a + a * rate - takes * second, needs = (b + b * rate) / takes;
      // What it gets over the three years, brought back at the return it wants, has to be what it paid.
      expect(fades(takes * first, 0, rate) - fades(takes * first, 0, rate) / (1 + rate) + (takes * second) / over(rate, 2) + (takes * needs) / over(rate, 3)).toBeCloseTo(paid, 6);
      return [a, b, needs];
    });
  });
  it('buying the neighbor', () => {
    let yes = 0;
    same('finance/neighbor', 3, (t) => {
      const [target, premium, saves, multiple, places, short, long, factor] = pick(t.prompt, /worth (\$[\d,]+m)\. It would pay (\d+%) on top\. .* saves (\$[\d,]+m) a year\. .* trade at ([\d.]+x) EBITDAX\. .* In (\d+) places, two short wells at (\$[\d.]+m) each become one long well at (\$[\d.]+m) .* is worth (\$[\d.]+) today/), yearly = ((2 * short - long) * places) / 10, today = yearly * factor, extra = saves * multiple + today - target * premium;
      let dollar = 0; for (let y = 1; y <= 10; y++) dollar += 1 / over(0.1, y);
      expect(Math.abs(dollar - factor), 'what a dollar a year is worth').toBeLessThan(0.005);
      if (extra > 0) yes++;
      return [saves * multiple, yearly, today, extra];
    });
    expect(yes, 'it is worth it in some and not in others').toBeGreaterThan(6); expect(yes).toBeLessThan(34);
  });
});

describe('power: the utility', () => {
  it('what lifts its profit', () => {
    sorted('power/grows', 1, { up: [/^It builds a \$500m line/, /^It puts up new poles and wires/, /^The commission lifts its allowed return/, /^The commission lets it use more equity/], no: [/^Gas for its plants gets dearer/, /^It hires 200 more people/, /^It buys more power/, /^It builds nothing for a year/, /^It has to pay a fine/] });
  });
  it('what it may earn, and what customers pay for it', () => {
    same('power/utility', 1, (t) => { const [base, equity, allowed, adds] = pick(t.prompt, /come to (\$[\d,]+m) after depreciation\. .* paid for (\d+%) of it, .* earn ([\d.]+%) a year on the shareholders’ part\. .* approves (\$[\d,]+m) of new lines/); return [base * equity, base * equity * allowed, adds * equity * allowed]; });
    same('power/utility', 2, (t) => {
      const [base, equity, allowed, tax, debt, sales] = pick(t.prompt, /rate base is (\$[\d,]+m)\. Shareholders paid for (\d+%) of it and may earn ([\d.]+%) on that, after tax of (\d+%)\. Lenders paid for the rest, and get ([\d.]+%)\. Customers will use (\d+) million MWh/), [run] = grid(t, /^Fuel and running/), [wears] = grid(t, /^Depreciation/), profit = base * equity * allowed, before = profit / (1 - tax), interest = base * (1 - equity) * debt, all = run + wears + interest + before;
      // Backwards: take every cost and the tax off what customers pay, and the allowed return has to be left.
      expect(((all - run - wears - interest) * (1 - tax)) / (base * equity)).toBeCloseTo(allowed, 9); expect(all / sales / 10, 'cents that a household would believe').toBeGreaterThan(8);
      return [interest, profit, before - profit, all, all / sales / 10];
    });
  });
  it('and what the wait for new rates costs it', () => {
    const WAITS: Record<string, number> = { '1 year': 1, 'a year and a half': 1.5, '2 years': 2 }, seen = new Set<number>();
    same('power/utility', 3, (t) => {
      const [base, equity, allowed, adds, debt, life] = pick(t.prompt, /rate base of (\$[\d,]+m)\. Shareholders paid for (\d+%) of it, and the commission allows them ([\d.]+%) on that\. It has just finished (\$[\d,]+m) of new lines, .* with debt at ([\d.]+%)\. The lines wear out over (\d+) years\./), [tax] = pick(t.prompt, /saves tax of (\d+%) on both/), years = WAITS[/it will take (.+) until rates/.exec(t.prompt)![1]];
      const old = base * equity * allowed, costs = (adds * (1 - equity) * debt + adds / life) * (1 - tax), all = (base + adds) * equity; seen.add(years);
      expect((old - costs) / all, 'less than it is allowed').toBeLessThan(allowed);
      return [old, costs, (old - costs) / all, (all * allowed - (old - costs)) * years];
    });
    expect(seen.size).toBe(3);
  });
});

describe('power: plants, farms and interest rates', () => {
  it('when a gas plant runs', () => {
    same('power/spark', 1, (t) => {
      const [young, old, gas, high, low] = pick(t.prompt, /new one burns ([\d.]+) MMBtu of gas for each megawatt-hour, and the old one ([\d.]+)\. Gas costs (\$[\d.]+) for each MMBtu\. .* sells for (\$\d+)\. At noon .* sells for (\$\d+)\./), a = young * gas, b = old * gas;
      expect(low - a, 'the new plant runs at noon').toBeGreaterThan(0); expect(low - b, 'and the old one does not').toBeLessThan(0); expect(high - b).toBeGreaterThan(0);
      return [a, b, high - a, high - b, low - a, low - b];
    });
    same('power/spark', 2, (t) => { const [old, young, from, to] = pick(t.prompt, /It burns ([\d.]+) MMBtu for each megawatt-hour, .* burns only ([\d.]+)\. Then gas goes from (\$[\d.]+) to (\$[\d.]+) for each MMBtu/); return [old * from, old * to, young * from, young * to, (old - young) * from, (old - young) * to]; });
  });
  it('a year of one', () => same('power/year', 2, (t) => {
    const [size, heat, gas, fixed] = pick(t.prompt, /can make ([\d,]+) megawatts, .* burns ([\d.]+) MMBtu for each of them, and gas costs (\$[\d.]+)\. .* cost (\$[\d,]+m) a year, whether/), blocks = [/^Quiet hours/, /^Busy hours/, /^The worst hours/].map((re) => row(t, re)), left = blocks.map(([, price]) => price - heat * gas), made = blocks.map(([hours], i) => (left[i] > 0 ? (size * hours * left[i]) / 1e6 : 0)), together = made[0] + made[1] + made[2];
    expect(blocks.reduce((a, [hours]) => a + hours, 0), 'no more hours than a year has').toBeLessThanOrEqual(8760); expect(made[0]).toBe(0);
    return [...left.flatMap((x, i) => [x, made[i]]), together, together - fixed];
  }));
  it('a loan on a farm', () => {
    same('power/loan', 1, (t) => { const [size, part, price] = pick(t.prompt, /can make (\d+) megawatts\. .* makes (\d+%) of what .* for (\$\d+) a megawatt-hour/), flat = size * 24 * 365; return [flat, flat * part, (flat * part * price) / 1e6]; });
    same('power/loan', 2, (t) => {
      const [sells, run, cover, years, rate, factor, cost] = pick(t.prompt, /sells (\$[\d,.]+m) of power a year, and costs (\$[\d.]+m) a year to run\. .* payments ([\d.]+x), and to be paid back in (\d+) equal yearly payments at (\d+%)\. .* is worth (\$[\d.]+) today\. The farm costs (\$[\d,]+m) to build/), pay = (sells - run) / cover, loan = pay * factor;
      expect(Math.abs(yearly(rate, years) - factor), 'the factor on the page').toBeLessThan(0.00501); expect(years, 'paid back before the contract ends').toBeLessThan(20);
      // Pay the loan off year by year, and nothing is left at the end but what rounding the factor to cents leaves.
      let owes = loan; for (let y = 0; y < years; y++) owes = owes * (1 + rate) - pay; expect(Math.abs(owes) / over(rate, years)).toBeLessThan(pay * 0.00501);
      return [sells - run, pay, loan, loan / cost];
    });
    same('power/loan', 3, (t) => {
      const [sells, run, pay, worse] = pick(t.prompt, /sells (\$[\d,.]+m) of power in a normal year, .* costs (\$[\d.]+m) a year to run, .* loan takes (\$[\d.]+m) a year\. .* a year with less \w+, and it makes (\d+%) less power/), then = sells * (1 - worse) - run, room = (sells - run - pay) / sells;
      expect(sells * (1 - room) - run, 'at that point the cash is just enough').toBeCloseTo(pay, 9);
      return [(sells - run) / pay, then, then / pay, room];
    });
  });
  it('who is hurt when interest rates go up', () => {
    chosen('power/rates', 1, (t) => {
      // How many years go by before somebody can set the price again.
      const fixed = (t.kind === 'choice' ? t.options : []).map((o) => { const text = String(o.text), m = /for (\d+) years at a fixed price$|fixed price ends in (\d+) years$/.exec(text); return { text, years: m ? Number(m[1] ?? m[2]) : /set by a state commission$/.test(text) ? 2 : 0 }; }).sort((a, b) => b.years - a.years);
      expect(fixed.length).toBe(4); expect(fixed[0].years, 'the longest by far').toBeGreaterThan(3 * fixed[1].years);
      return fixed[0].text;
    });
    same('power/rates', 2, (t) => {
      const [cash, long, short, to, from] = pick(t.prompt, /bring in (\$[\d.]+m) a year\. .* pays this for (\d+) years\. .* for only (\d+) years\. .* want (\d+%) a year where they wanted (\d+%)/), f = [long, short].map((n) => row(t, new RegExp(`^For ${n} years`)));
      [long, short].forEach((n, i) => [from, to].forEach((r, j) => expect(Math.abs(yearly(r, n) - f[i][j]), 'the factor on the page').toBeLessThan(0.00501)));
      return [cash * f[0][0], cash * f[1][0], cash * f[0][1], cash * f[1][1], f[0][1] / f[0][0] - 1, f[1][1] / f[1][0] - 1];
    });
    for (const t of cases('power/rates', 3)) {
      const [years, cash, before, after] = pick(t.prompt, /a solar farm with (\d+) years left .* brings in (\$[\d.]+m) a year\. A dollar a year for \d+ years was worth (\$[\d.]+), and is worth (\$[\d.]+) now/), up = t.prompt.includes('gone up one point') ? 0.01 : 0.02, from = [0.05, 0.06, 0.07, 0.08].find((r) => Math.abs(yearly(r, years) - before) < 0.00501)!, said = pick(points(t), /was worth (\$[\d,.]+m) and is worth (\$[\d,.]+m) now, so ([\d.]+%) less/);
      expect(Math.abs(yearly(from + up, years) - after)).toBeLessThan(0.00501);
      [cash * before, cash * after].forEach((x, i) => expect(Math.abs(said[i] - x)).toBeLessThan(0.0501)); expect(Math.abs(said[2] - (1 - after / before))).toBeLessThan(0.000501);
    }
  });
});

describe('worked out on paper: reserves', () => {
  hand('reserves/classes', 1, 0, ['A pump that has brought up 60 barrels', 'needs a well of its own', 'one row over', 'came on last month', 'its pump broke', 'gas was too cheap'], ['pdp', 'pud', 'pud', 'pdp', 'pdnp', 'pdnp']);
  hand('reserves/classes', 2, 0, ['costs $73 a barrel to get, in a report that has to use $61', 'the day it stops paying', 'sold already at a fixed price', 'with no date', 'a bank holds', 'ninth year'], ['out', 'in', 'in', 'out', 'in', 'out']);
  hand('reserves/chances', 1, 0, ['60 million barrels proved, 60 million probable and 50 million possible'], [60, 120, 170, 0.5]);
  hand('reserves/chances', 2, 0, ['million boe 160 200', 'in millions 2080 3000', 'Probable barrels in that 32 0'], [13, 15, 128, 16.25, 15]);
  hand('reserves/pv10', 1, 0, ['$440m next year and $363m'], [400, 300, 803, 700]);
  hand('reserves/pv10', 2, 0, ['production tax 702 534', 'wells -70 -50', 'proved wells -170 0', 'Income tax -55 -72.6'], [462, 484, 420, 400, 820, 710]);
  hand('reserves/pv10', 3, 0, ['8 million barrels', '15% less', 'keeps 75%', 'costs $24', 'Oil was at $80', 'at $64'], [76, 33, 24, 264, 192, 1056, 768, 0.2727]);
  hand('reserves/why', 1, 0, ['25% less oil than the engineers had forecast', 'averaged $63', 'the same as the year before', '70 new wells a year'], ['Wells that turned out worse']);
  hand('reserves/why', 2, 0, ['averaged $75', 'last two weeks of December', '45 new wells a year, where the last one had 65', 'sold 70% of next year’s oil'], ['A smaller drilling plan']);
  hand('reserves/life', 1, 0, ['has 144 million boe', 'makes 12 million', 'hold 108 million'], [12, 9]);
  hand('reserves/life', 2, 0, ['million boe 438 322', 'flowing today 324 151', 'in a day, boe 120000 90000'], [43.8, 32.85, 10, 9.802, 7.397, 4.597]);
  hand('reserves/roll', 1, 0, ['at the start 550', 'Produced -35', 'drilling 28', 'other wells 19', 'oil price 9'], [571, 1.6, 0.8]);
  hand('reserves/roll', 2, 0, ['produced 25 million', 'added 20 million', 'bought 12 million', 'got 8 million', 'spent $540m', 'leaves $39'], [40, 20, 1.6, 0.8, 13.5, 27, 2.889, 1.444]);
  hand('reserves/roll', 3, 0, ['Produced, million boe 25', 'Added by drilling 15', 'Spent on drilling 300', 'running costs 25'], ['drilling, buying, or a higher price', 'replaced 60%', 'cost: $20', 'drilling pays', 'no work']);
  hand('reserves/five', 1, 0, ['has 380 good places', '45 wells a year', '0.4 million boe'], [225, 155, 90]);
  hand('reserves/five', 2, 0, ['has 420 good places', 'was 35 new wells', '0.6 million boe', 'another 120 million', 'to 20 wells'], [175, 100, 45, 0.2]);
  hand('reserves/bid', 1, 0, ['PDP, counted at 100% 450', 'PDNP, counted at 90% 190', 'PUD, counted at 60% 900'], [450, 171, 540, 1540, 1161]);
  hand('reserves/bid', 2, 0, ['PDP at $700m, PDNP at $100m, PUD at $550m and probable at $350m', 'asks $1,290m'], [1180, 110, 0.8]);
  hand('reserves/bid', 3, 0, ['lump of $680m in 5 years', 'counts 60%'], [422.2, 253.3, 273.3, 164, 0.647]);
});

describe('worked out on paper: decline', () => {
  hand('decline/path', 1, 0, ['starts at 1,800', 'loses 60%', 'loses 35%', 'the third 25%'], [720, 0.4, 468, 0.26, 351, 0.195]);
  hand('decline/path', 2, 0, ['Day one 900 900', 'After 1 year 360 855', 'After 2 years 252 812', 'After 3 years 189 772'], [0.6, 0.05, 0.3, 0.0503, 0.25, 0.0493]);
  hand('decline/still', 1, 0, ['makes 50,000', 'lose 35%', '$16,000', '$500m'], [17500, 280, 220]);
  hand('decline/still', 2, 0, ['cost $20,000', 'boe 150000 150000', 'in a year 0.4 0.12', 'in millions 1950 1950'], [60000, 18000, 1200, 360, 750, 1590]);
  hand('decline/still', 3, 0, ['spent $410m', 'at 50,000', 'at 53,000', 'lost 35%'], [20500, 20000, 371]);
  hand('decline/curve', 1, 0, ['lines the wells up by month', 'stops counting the wells that were shut', 'how many wells stand behind', 'stood far apart', 'each 1,000 feet', 'twenty best wells'], ['fair', 'high', 'fair', 'high', 'fair', 'high']);
  hand('decline/curve', 2, 0, ['barrels 160000 144000', 'in millions 14', 'costs $9m'], [0.1, 12.6, 5, 3.6, 0.28]);
  hand('decline/curve', 3, 0, ['160,000 barrels', '$14m today', 'costs $10.5m', '128,000 barrels'], ['the average path', 'so 20% short', 'adds about $0.7m, where the company says $3.5m', '$10.5m either way', 'more room']);
  hand('decline/well', 1, 0, ['costs $6m', 'Year 1 3', 'Year 2 2.5', 'Year 3 1', 'Year 4 0.5', 'Year 5 0.5'], [3, 5.5, 6.5, 7, 7.5, 2.5, 1.25]);
  hand('decline/well', 2, 0, ['costs $8.5m', 'Year 1 6', 'Year 2 4.5', 'Year 3 2.5', 'Year 4 0.5'], [5.4545, 3.719, 1.8783, 0.3415, 13.5, 11.393, 2.893]);
  hand('decline/well', 3, 0, ['at $68', 'worth $10m', 'costs $7m', 'keeps 75%', '$13.50 a barrel'], [37.5, 0.7, 26.25, 53]);
  hand('decline/rank', 2, 0, ['five kinds of well', 'discounted at 10%', 'not enough money'], ['Costs $7m', 'Costs $9m', 'Costs $8m', 'Costs $12m', 'Costs $6m']);
  hand('decline/ages', 1, 0, ['fades 60% 5000', 'fades 25% 20000', 'fades 8% 15000'], [3000, 5000, 1200, 9200, 0.23]);
  hand('decline/ages', 2, 0, ['makes 70,000', 'fade 30%', 'makes 70,000 and fades 12%', '$20,000'], [140000, 21000, 29400, 0.21, 420, 588]);
  hand('decline/ages', 3, 0, ['this year, boe a day 30000', 'the year before, boe a day 20000', 'than that, boe a day 20000', '60% in its first', '40% in its second', '15% in every year'], [12000, 7200, 12000, 10200, 17000, 14450, 41000, 31850, 0.4143, 0.2232]);
  hand('decline/early', 2, 0, ['1,500 barrels', 'makes 525', '$65'], [20.1]);
  hand('decline/last', 2, 0, ['costs $12,000', 'leaves $60', 'makes 230', 'only $30'], [200, 400, -5100]);
  hand('decline/last', 3, 0, ['makes 1,300', 'loses 15%', '$12,000', 'leaves $50', 'leaves $30'], [240, 10.4, 400, 7.25]);
});

describe('worked out on paper: pipelines and plants', () => {
  hand('midstream/fee', 1, 0, ['moves 320,000 barrels', 'charges $2.50', 'costs $105m', '10% fewer'], [292, 187, 29.2, 0.1561]);
  hand('midstream/fee', 2, 0, ['make 40 million', 'oil at $60', 'costs it $26', 'charges $2 a barrel', 'costs $31m', 'falls to $45', '15% fewer', 'Before 1360 49'], [760, 49, 646, 37, 0.525, 0.2449]);
  hand('midstream/plant', 1, 0, ['still pays for its space', 'buys gas to hand back', 'gets 90%', 'pays $1.50'], ['Take-or-pay', 'Keep-whole', 'Percent of proceeds', 'Fixed fee']);
  hand('midstream/plant', 2, 0, ['takes in 60 million', '$0.50 for each mcf', '15% of what', '20% cheaper and gas 20% dearer', 'Clean gas, before $100m', 'Liquids, before $70m', 'keep-whole, before $40m'], [30, 26.4, 8]);
  hand('midstream/promise', 1, 0, ['send 220,000', '$0.90 each', 'only 132,000'], [118800, 79200, 198000, 1.5]);
  hand('midstream/promise', 2, 0, ['pays $2 a barrel', 'send 50% less', 'First customer 90000 130000', 'Second customer 100000 100000', 'Third customer 0 120000'], [90000, 100000, 60000, 250000, 182.5, 0.2857]);
  hand('midstream/cover', 1, 0, ['EBITDA 900', 'Interest -180', 'pipes -70', 'Paid out -520'], [650, 130, 1.25, 0.1444]);
  hand('midstream/cover', 2, 0, ['$350m of EBITDA', '$70m of interest', 'owners $200m', 'says that $30m', 'takes $70m', 'covered 1.2x'], [1.25, 1.05, 10, 175]);
  hand('midstream/cover', 3, 0, ['$180m of the company’s $600m', '30% lower', 'Debt $2,400m', 'Interest $120m', 'pipes $80m', 'owners $320m'], ['usually keeps coming', 'the contract', 'falls to $546m, so debt goes from 4x to 4.4x', 'from 1.25x to 1.08x', '5.7x', 'another pipe']);
  hand('midstream/worth', 2, 0, ['$600m of EBITDA', 'owners $330m', 'at 9x', 'payout of 10%', 'Net debt 2400 2400'], [9.5, 5400, 5700, 3000, 3300, 0.11]);
  hand('midstream/worth', 3, 0, ['$330m of EBITDA', 'sell for 11x', 'earns $210m', 'sell for 6.5x', '$1,890m of net debt', '230 million shares', 'at $12.15'], [3630, 1365, 9.25, 13.5, 0.1111]);
  hand('midstream/build', 1, 0, ['trades at 8.5x'], ['Costs $980m and earns $140m a year']);
  hand('midstream/build', 2, 0, ['pipe for $1,265m', '$300m of fees', 'costs $70m', 'for 70%', 'at 8x'], [230, 5.5, 140, 9.0357, -145]);
  hand('midstream/partner', 1, 0, ['earns $520m before income tax', 'paid 35%', 'pays 21%'], [182, 109.2, 338, 410.8, 520, 520, 0.53846, 0.26582]);
  hand('midstream/partner', 2, 0, ['not taxed until the owners sell', 'large software company', 'on the day of the change', 'from 35% to 21%', 'taxed twice', 'at most 25% of their money'], ['stay', 'change', 'stay', 'change', 'stay', 'change']);
  hand('midstream/build', 3, 0, ['pipe for $715m', '$150m of fees', 'costs $40m', 'at 8.5x', 'for 80%', 'have to go up'], [84.1176, 124.1176, 0.82745, 0.034314]);
});

describe('worked out on paper: the bank, wells, land and companies', () => {
  hand('finance/base', 1, 0, ['at $1,250m', 'at most 60%', 'borrowed $680m', 'gets $1,000m'], [750, 70, 600, 80]);
  hand('finance/base', 2, 0, ['wait count at 70%', 'not drilled yet at 35%', 'lends 50%', 'drawn $610m', 'Wells that flow 1500 1125', 'waiting 120 90', 'drilled yet 600 240'], [1794, 1272, 897, 636, 287, 26]);
  hand('finance/cure', 2, 0, ['owes $90m more', 'lends 50%', 'takes 40 cents'], [15, 180, 150, 36]);
  hand('finance/cure', 3, 0, ['$990m drawn', 'worth $1,190m', 'lends 60%', 'takes 50 cents'], ['the most the bank will lend', 'limit is $714m, so the company owes $276m', '$46m a month', '$460m', '$552m', 'land']);
  hand('finance/closing', 1, 0, ['for $750m', 'closes on July 1', 'collects $17m', 'deposit of 10%'], [-102, 648, -75, 573]);
  hand('finance/closing', 2, 0, ['pays $650m', '$14m in January, $14m in February and $10m in March', 'paid $22m', 'only 60% of a lease', 'at $40m', 'deposit of 10%'], [38, 16, 618, 553]);
  hand('finance/land', 1, 0, ['pays $1,800m', '45,000 net acres', '18,000 boe', '$40,000'], [720, 1080, 24000]);
  hand('finance/land', 2, 0, ['pays $1,450m', '50,000 net acres', '15,000 boe', '400 more wells', '$30,000, and some $50,000'], [450, 750, 1000, 700, 20000, 14000, 2.5, 1.75]);
  hand('finance/debt', 1, 0, ['Old wells that fade 6%', 'full or empty', 'nobody has ever found oil', 'no hedges', 'state commission', 'drilling rigs by the month'], ['carry', 'carry', 'light', 'light', 'carry', 'light']);
  hand('finance/debt', 2, 0, ['$180m of EBITDA', '5.5x EBITDA', '10% interest', 'first falls 10% and of the second 40%', 'same size -36 -108'], [-99, -99, 45, -27, 27, -99]);
  hand('finance/drillco', 2, 0, ['40 new wells at $11m', 'pay 80%', 'takes 80%', 'bring in $240m'], [352, 88, 2.2, 48, 0.5455]);
  hand('finance/drillco', 3, 0, ['paid $280m', 'takes 80%', 'earned 10%', '$205m in the first year and $130m in the second'], [144, 54.4, 74.8]);
  hand('finance/neighbor', 3, 0, ['worth $5,800m', '25% on top', 'saves $75m', 'at 5x', 'In 500 places', '$7.5m each', 'at $13m', '$6.14'], [375, 100, 614, -461]);
});

describe('worked out on paper: power', () => {
  hand('power/grows', 1, 0, ['from 9.5% to 10%', 'new poles and wires', 'buys more power', 'hires 200 more', 'builds nothing', '$500m line'], ['up', 'up', 'no', 'no', 'no', 'up']);
  hand('power/utility', 1, 0, ['come to $6,500m', 'paid for 50%', 'earn 10%', '$800m of new lines'], [3250, 325, 40]);
  hand('power/utility', 2, 0, ['rate base is $18,000m', 'paid for 50%', 'may earn 9%', 'tax of 25%', 'get 5%', '35 million MWh', 'running costs 2600', 'Depreciation 540'], [450, 810, 270, 4670, 13.343]);
  hand('power/utility', 3, 0, ['rate base of $9,500m', 'paid for 55%', 'allows them 10%', '$1,600m of new lines', 'debt at 4.5%', 'over 50 years', 'take 2 years'], [522.5, 48.3, 0.07767, 272.6]);
  hand('power/spark', 1, 0, ['burns 7 MMBtu', 'old one 11', 'costs $2.50', 'sells for $46', 'sells for $20'], [17.5, 27.5, 28.5, 18.5, 2.5, -7.5]);
  hand('power/spark', 2, 0, ['burns 9.5 MMBtu', 'burns only 7', 'from $3 to $4.50'], [28.5, 42.75, 21, 31.5, 7.5, 11.25]);
  hand('power/year', 2, 0, ['can make 800 megawatts', 'burns 7.5 MMBtu', 'gas costs $4', 'cost $45m', 'Quiet hours 5,000 $12', 'Busy hours 3,500 $55', 'worst hours 40 $650'], [-18, 0, 25, 70, 620, 19.84, 89.84, 44.84]);
  hand('power/loan', 1, 0, ['can make 200 megawatts', 'makes 25%', 'for $55'], [1752000, 438000, 24.09]);
  hand('power/loan', 2, 0, ['sells $12.6m', 'costs $2.5m', 'payments 1.4x', '18 equal yearly payments at 5%', 'worth $11.69', 'costs $162m'], [10.1, 7.2143, 84.332, 0.52057]);
  hand('power/loan', 3, 0, ['sells $17.3m', 'costs $4m', 'takes $10.64m', '20% less'], [1.25, 9.84, 0.92481, 0.15376]);
  hand('power/rates', 1, 0, ['worth about $250m', 'go up by two points', 'loses the most value'], ['A solar farm that has sold its power for 15 years at a fixed price']);
  hand('power/rates', 2, 0, ['bring in $22m', 'for 15 years', 'only 5 years', 'want 8% a year where they wanted 7%', 'For 15 years $9.11 $8.56', 'For 5 years $4.10 $3.99'], [200.42, 90.2, 188.32, 87.78, -0.06037, -0.02683]);
  hand('power/rates', 3, 0, ['25 years left', 'brings in $5m', 'was worth $14.09', 'worth $12.78 now'], ['the solar farm, because its price is fixed for 25 years', 'was worth $70.5m and is worth $63.9m now, so 9.3% less', 'the utility second', 'the gas plant last', 'the longer the cash is fixed', 'at a floating rate']);
});

everyDrill({ sums: 1500 });
