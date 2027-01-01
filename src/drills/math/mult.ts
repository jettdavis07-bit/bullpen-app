/** Multiplying and dividing the way a banker does it out loud: a price from a multiple, a multiple from a price, and keeping count of the zeros. */
import { $, companyName, companyNames, drill, millions, n, options, pct, roundTo, solution, step, trap, x as times, type Drill, type Level, type Rng, type Step } from '~/drills/kit';
import { blank, draw, whole } from '../acct/_kit';
import { about, an, asked, num, ps, round, tricks, usd, type Maker } from './_kit';

const NEAR = { rel: 0.02 };

/** The short way to a multiple of a number, said in steps. */
export function ways(e: number, m: number): { say: string; math: string }[] {
  const base = Math.floor(m), half = m - base === 0.5, E = $(e), out = $(e * m);
  const by = (k: number, words: string, math: string) => [{ say: words, math: `${math} = ${$(e * k)}` }];
  if (m === 9.5 || m === 10.5) return [{ say: `Ten times is ${$(10 * e)}, and half of ${E} is ${$(e / 2)}.`, math: `${$(10 * e)} ${m < 10 ? '-' : '+'} ${$(e / 2)} = ${out}` }];
  const start = base === 5 ? by(5, 'Five times is half of ten times.', `${$(10 * e)} / 2`)
    : base === 9 ? by(9, 'Nine times is ten times, less one.', `${$(10 * e)} - ${E}`)
    : base === 11 ? by(11, 'Eleven times is ten times, plus one.', `${$(10 * e)} + ${E}`)
    : base === 12 ? by(12, 'Twelve times is ten times, plus two.', `${$(10 * e)} + ${$(2 * e)}`)
    : base === 15 ? by(15, 'Fifteen times is ten times, plus half of that.', `${$(10 * e)} + ${$(5 * e)}`)
    : base === 8 ? by(8, `Eight times is doubling three times: ${$(2 * e)}, ${$(4 * e)}, ${$(8 * e)}.`, `${$(4 * e)} * 2`)
    : base === 6 ? by(6, 'Six times is five times, plus one.', `${$(5 * e)} + ${E}`)
    : base === 13 || base === 14 ? by(base, `Ten times, plus ${base - 10} times.`, `${$(10 * e)} + ${$((base - 10) * e)}`)
    : e > 20 && e % 10 ? by(base, `Split ${E} into ${$(Math.floor(e / 10) * 10)} and ${$(roundTo(e % 10, 2))}.`, `${$(Math.floor(e / 10) * 10 * base)} + ${$((e % 10) * base)}`) : by(base, 'Straight across.', `${E} * ${base}`);
  return half ? [...start, { say: `Then half of ${E} for the other 0.5x.`, math: `${$(e * base)} + ${$(e / 2)} = ${out}` }] : start;
}
const steps = (e: number, m: number): Step[] => ways(e, m).map((w) => step(w.say, w.math));
const told = (e: number, m: number): string => ways(e, m).map((w) => w.say).join(' ');

const PARTS: [number, number][] = [[1, 8], [3, 8], [5, 8], [7, 8], [1, 6], [5, 6], [1, 3], [2, 3], [1, 7], [1, 9], [2, 9], [1, 11], [1, 12], [1, 15], [2, 7]];
const KNOW: Record<number, string> = { 8: 'An eighth is 12.5%.', 6: 'A sixth is 16.7%.', 3: 'A third is 33.3%.', 7: 'A seventh is 14.3%.', 9: 'A ninth is 11.1%.', 11: 'An eleventh is 9.1%.', 12: 'A twelfth is 8.3%.', 15: 'A fifteenth is 6.7%.' };
const ROUNDS: Record<Level, Maker[]> = {
  1: [
    ['times a small number', (r) => { const a = r.int(12, 96), b = r.int(3, 9); return num(`${a} × ${b}`, a * b, a % 10 ? `${Math.floor(a / 10) * 10 * b} plus ${(a % 10) * b}.` : 'Leave the zero for last.'); }],
    ['times 5 and 25', (r) => { const a = r.step(12, 96, 2), b = r.pick([5, 25]); return num(`${a} × ${b}`, a * b, b === 5 ? `Half of ${a * 10}.` : `A quarter of ${a * 100}.`); }],
    ['divided by 5 and 25', (r) => { const b = r.pick([5, 25]), a = r.step(60, 900, 5 * (b / 5)); return num(`${a} / ${b}`, a / b, b === 5 ? `Double it and divide by ten: ${a * 2} over 10.` : `Four times it, over a hundred: ${a * 4} over 100.`); }],
    ['dividing', (r) => { const b = r.int(6, 9), q = r.int(12, 60); return num(`${b * q} / ${b}`, q, `${b} times ${Math.floor(q / 10) * 10} is ${b * Math.floor(q / 10) * 10}${q % 10 ? `, and ${b * (q % 10)} is left, which is ${q % 10} more` : ''}.`); }],
    ['fractions as percents', (r) => { const [a, b] = r.pick(PARTS); return { ask: `${a}/${b} as a percent`, answer: a / b, unit: 'pct', trick: `${KNOW[b]}${a > 1 ? ` Times ${a}.` : ''}` }; }],
    ['EBITDA times a multiple', (r) => { const e = r.step(20, 90, 5), m = r.pick([5, 6, 7, 8, 9, 10]); return usd(`$${e}m of EBITDA at ${m}x`, e * m, told(e, m)); }],
  ],
  2: [
    ['EBITDA times a whole multiple', (r) => { const e = r.int(21, 98), m = r.pick([7, 8, 9, 11, 12]); return usd(`$${e}m of EBITDA at ${m}x`, e * m, told(e, m)); }],
    ['multiples with a half', (r) => { const e = r.step(22, 98, 2), m = r.pick([5.5, 6.5, 7.5, 8.5, 9.5, 10.5]); return usd(`$${e}m of EBITDA at ${m}x`, e * m, told(e, m)); }],
    ['finding the multiple', (r) => { const e = r.step(20, 90, 5), m = r.step(6, 13, 0.5); return { ask: `$${n(e * m)}m for $${e}m of EBITDA, as a multiple`, answer: m, unit: 'x', trick: back(e * m, e).join(' ') }; }],
    ['squares', (r) => { const a = r.pick([15, 25, 35, 45, 55, 65, 75, 85, 95]), t = (a - 5) / 10; return num(`${a} × ${a}`, a * a, `${t} times ${t + 1} is ${t * (t + 1)}. Put 25 behind it.`); }],
    ['numbers on either side of a round one', (r) => { const m = r.pick([20, 30, 40, 50, 60]), d = r.int(1, 4); return num(`${m - d} × ${m + d}`, m * m - d * d, `${m} times ${m} is ${m * m}. Take off ${d} times ${d}.`); }],
    ['P/E into yield', (r) => { const pe = r.pick([8, 10, 12, 12.5, 15, 16, 20, 25, 40]); return { ask: `A P/E of ${pe}x, turned into a yield`, answer: 1 / pe, unit: 'pct', trick: `Divide 100 by ${pe}.` }; }],
  ],
  3: [
    ['prices', (r) => { const e = r.int(31, 97), m = r.pick([7.5, 8.5, 9.5, 11.5, 12.5]); return about(usd(`About $${e}m at ${m}x`, e * m, told(e, m))); }],
    ['finding the multiple', (r) => { const e = r.int(31, 97), m = r.float(6, 13, 1), price = Math.round(e * m); return about({ ask: `About $${n(price)}m for $${e}m of EBITDA, as a multiple`, answer: price / e, unit: 'x', trick: back(price, e).join(' ') }); }],
    ['EBITDA behind a price', (r) => { const m = r.pick([6, 7, 8, 9, 11, 12]), price = r.step(410, 1450, 20); return about(usd(`About how much EBITDA is behind $${n(price)}m at ${m}x`, price / m, `${m} times ${roundTo(price / m, 0)} is ${n(m * roundTo(price / m, 0))}.`)); }],
    ['margins', (r) => { const s = r.step(210, 990, 10), g = r.pick([0.11, 0.12, 0.14, 0.16, 0.18, 0.22]); return about(usd(`About how much is ${an(pct(g))} margin on $${s}m`, s * g, `10% is ${$(s / 10)} and 1% is ${$(s / 100)}.`)); }],
    ['multiples with a quarter', (r) => { const e = r.step(24, 88, 4), m = r.pick([6.25, 7.25, 8.25, 8.75, 9.25, 11.25]); return about(usd(`About $${e}m at ${m}x`, e * m, `${Math.round(m)} times is ${$(e * Math.round(m))}. ${m < Math.round(m) ? 'Take off' : 'Add'} a quarter of ${$(e)}.`)); }],
  ],
};
/** From a price and EBITDA to a multiple: start at ten times and step to the price. */
export function back(price: number, e: number): string[] {
  const gap = price - 10 * e, turns = Math.abs(gap) / e;
  if (Math.abs(gap) < 1e-9) return [`Ten times is ${$(10 * e)}. That is it.`];
  return [`Ten times is ${$(10 * e)}.`, `${gap < 0 ? 'That is' : 'There is'} ${$(Math.abs(gap))} ${gap < 0 ? 'too much' : 'more'}, and ${$(Math.abs(gap))} is ${whole(turns * 2) ? '' : 'about '}${n(turns)} times ${$(e)}.`];
}

/** Questions that are only hard because of the zeros. Every piece is given. */
type Sum = { ask: string; label: string; unit: 'usdm' | 'usdb'; answer: number; parts: [say: string, math: string][] };
const big = (v: number): string => (v >= 1e9 ? `${n(v / 1e9, 2)} billion` : v >= 1e6 ? `${n(v / 1e6, 2)} million` : n(v, 0));
const ZEROS: Record<Level, ((r: Rng) => Sum)[]> = {
  1: [
    (r) => { const c = r.step(2, 90, 1) * 1e4, p = r.pick([20, 40, 50, 80, 120, 150, 200, 250, 300, 400]); return { ask: `${n(c)} customers each pay $${p} a year. What is revenue?`, label: 'Revenue a year', unit: 'usdm', answer: (c * p) / 1e6, parts: [['Take the zeros off, multiply, and put them back.', `${n(c / 1e4)} * ${p} = ${n((c / 1e4) * p)}`], [`There were four zeros on the customers, so that is ${n((c / 1e4) * p)} times ten thousand dollars.`, `${n((c / 1e4) * p)} * $10,000 = $${n((c * p) / 1e6, 2)}m`]] }; },
    (r) => { const s = r.step(20, 900, 10), p = r.step(12, 90, 2); return { ask: `A company has ${s} million shares at $${p}. What is it worth?`, label: 'Market value', unit: 'usdb', answer: (s * p) / 1e3, parts: [['Millions times dollars is millions of dollars.', `${s}m * $${p} = $${n(s * p)}m`], ['A thousand millions make a billion.', `$${n(s * p)}m = $${n((s * p) / 1e3, 2)}bn`]] }; },
    (r) => { const people = r.step(200, 4000, 100), pay = r.step(40, 160, 10); return { ask: `A company has ${n(people)} employees, and each one costs $${pay},000 a year. What does it spend on people?`, label: 'Pay a year', unit: 'usdm', answer: (people * pay) / 1e3, parts: [['A thousand people at a thousand dollars is a million. So count both in thousands.', `${n(people / 1e3)} * ${pay} = ${n((people * pay) / 1e3)}`], ['Thousands times thousands is millions.', `$${n((people * pay) / 1e3)}m`]] }; },
  ],
  2: [
    (r) => { const c = r.step(20, 900, 10), p = r.pick([5, 10, 15, 20, 25, 30, 40, 50]); return { ask: `${n(c)},000 people pay $${p} a month for an app. What is revenue in a year?`, label: 'Revenue a year', unit: 'usdm', answer: (c * p * 12) / 1e3, parts: [['One person in a year.', `$${p} * 12 = $${p * 12}`], ['Thousands of people times dollars is thousands of dollars.', `${n(c)} * ${p * 12} = ${n(c * p * 12)}`], ['A thousand thousands make a million.', `$${n(c * p * 12)},000 = $${n((c * p * 12) / 1e3, 2)}m`]] }; },
    (r) => { const b = r.step(50, 900, 50), fee = r.pick([0.4, 0.5, 0.6, 0.75, 0.8, 1, 1.25, 1.5]); return { ask: `A pipeline carries ${b},000 barrels a day and charges ${ps(fee)} a barrel. What does it take in a year?`, label: 'Revenue a year', unit: 'usdm', answer: (b * fee * 365) / 1e3, parts: [['One day.', `${b},000 * ${ps(fee)} = $${n(b * fee * 1e3, 0)}`], ['Use 365 days, or 360 and a little more.', `${n(b * fee)} * 365 = ${n(b * fee * 365)}`], ['Those are thousands. A thousand of them make a million.', `$${n((b * fee * 365) / 1e3)}m`]] }; },
    (r) => { const stores = r.step(40, 900, 20), feet = r.pick([2, 3, 4, 5, 10, 20]), sales = r.pick([200, 250, 300, 400, 500, 600]); return { ask: `A chain has ${stores} stores of ${feet},000 square feet, and each square foot sells $${sales} a year. What is revenue?`, label: 'Revenue a year', unit: 'usdm', answer: (stores * feet * sales) / 1e3, parts: [['One store.', `${feet},000 * $${sales} = $${n((feet * sales) / 1e3, 2)}m`], ['All of them.', `${stores} * $${n((feet * sales) / 1e3, 2)}m = $${n((stores * feet * sales) / 1e3)}m`]] }; },
    (r) => { const trucks = r.step(50, 800, 50), miles = r.pick([80, 90, 100, 110, 120]), rate = r.pick([1.5, 2, 2.5, 3]); return { ask: `A trucking company has ${trucks} trucks. Each one is paid for ${miles},000 miles a year, at ${ps(rate)} a mile. What is revenue?`, label: 'Revenue a year', unit: 'usdm', answer: (trucks * miles * rate) / 1e3, parts: [['One truck.', `${miles},000 * ${ps(rate)} = $${n(miles * rate * 1e3, 0)}`], ['All of them, in thousands.', `${trucks} * ${n(miles * rate)} = ${n(trucks * miles * rate)}`], ['A thousand thousands make a million.', `$${n((trucks * miles * rate) / 1e3)}m`]] }; },
  ],
  3: [
    (r) => { const mw = r.step(100, 900, 50), run = r.pick([0.3, 0.35, 0.4, 0.5, 0.6, 0.8, 0.9]), price = r.step(25, 60, 5); return { ask: `A power plant can make ${mw} megawatts. It runs at ${pct(run)} of that over a year, and sells each megawatt-hour for $${price}. What is revenue?`, label: 'Revenue a year', unit: 'usdm', answer: (mw * run * 8760 * price) / 1e6, parts: [['Hours in a year.', '24 * 365 = 8,760'], ['Megawatt-hours sold.', `${mw} * ${pct(run)} * 8,760 = ${n(mw * run * 8760, 0)}`], ['Times the price.', `${n(mw * run * 8760, 0)} * $${price} = $${n((mw * run * 8760 * price) / 1e6)}m`]] }; },
    (r) => { const planes = r.step(20, 300, 20), seats = r.pick([150, 160, 180, 200]), full = r.pick([0.75, 0.8, 0.85, 0.9]), trips = r.pick([4, 5, 6]), fare = r.step(90, 200, 10); return { ask: `An airline has ${planes} planes with ${seats} seats. Each plane makes ${trips} flights a day, ${pct(full)} full, at $${fare} a seat. What is revenue in a year?`, label: 'Revenue a year', unit: 'usdb', answer: (planes * seats * full * trips * fare * 365) / 1e9, parts: [['One flight.', `${seats} * ${pct(full)} * $${fare} = $${n(seats * full * fare, 0)}`], ['One plane in a year.', `$${n(seats * full * fare, 0)} * ${trips} * 365 = $${n((seats * full * fare * trips * 365) / 1e6)}m`], ['All the planes.', `${planes} * $${n((seats * full * fare * trips * 365) / 1e6)}m = $${n((planes * seats * full * trips * fare * 365) / 1e9)}bn`]] }; },
    (r) => { const loans = r.step(2, 80, 1), spread = r.pick([0.02, 0.025, 0.03, 0.035]), cost = r.pick([0.5, 0.55, 0.6, 0.65]); return { ask: `A bank has $${loans}bn of loans and earns ${pct(spread)} on them after paying its savers. Running the bank takes ${pct(cost)} of that. What is left before losses and tax?`, label: 'Left a year', unit: 'usdm', answer: loans * 1e3 * spread * (1 - cost), parts: [['1% of a billion is ten million.', `$${loans}bn * ${pct(spread)} = $${n(loans * 1e3 * spread)}m`], ['Take off the costs.', `$${n(loans * 1e3 * spread)}m * ${pct(1 - cost)} = $${n(loans * 1e3 * spread * (1 - cost))}m`]] }; },
    (r) => { const wells = r.step(10, 200, 10), rate = r.step(100, 900, 50), price = r.step(45, 85, 5); return { ask: `A company has ${wells} wells that make ${rate} barrels a day each, and it gets $${price} a barrel. What is revenue in a year?`, label: 'Revenue a year', unit: 'usdm', answer: (wells * rate * price * 365) / 1e6, parts: [['Barrels a day.', `${wells} * ${rate} = ${n(wells * rate)}`], ['Dollars a day.', `${n(wells * rate)} * $${price} = $${n((wells * rate * price) / 1e6, 3)}m`], ['A year of days.', `$${n((wells * rate * price) / 1e6, 3)}m * 365 = $${n((wells * rate * price * 365) / 1e6, 0)}m`]] }; },
  ],
};

export const drills: Drill[] = [
  drill('math.mult/rapid', 'Multiply and divide round', [1, 2, 3], (rng, level) => {
    const r = round(rng, ROUNDS[level], [8, 8, 7][level - 1]);
    return {
      kind: 'rapid', prompt: `In your head. This round: ${r.about}.${level === 3 ? ' Within 2% counts, so round first and fix it after.' : ''}`, items: asked(r),
      hints: [level === 1 ? 'Break one of the two numbers into easy pieces.' : 'Start from ten times. Everything near it is one small step away.'],
      solution: solution('Here is a short way for each one.', tricks(r), level === 1 ? 'Times 5 is half of times 10. Divided by 5 is double, over 10.' : 'Start from ten times, then step up or down.'),
      seconds: [55, 75, 90][level - 1],
    };
  }),

  drill('math.mult/price', 'A price in five seconds', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 3) {
      const v = draw(rng, (r) => ({ revenue: r.step(120, 980, 10), margin: r.pick([0.12, 0.15, 0.18, 0.2, 0.22, 0.25, 0.3]), m: r.pick([7, 7.5, 8, 8.5, 9, 9.5, 11, 12]), turns: r.pick([1, 1.5, 2, 2.5, 3]) }), (v) => whole(v.revenue * v.margin, v.revenue * v.margin * v.turns)), e = v.revenue * v.margin, price = e * v.m, debt = e * v.turns;
      return {
        kind: 'number', prompt: `${name} has ${$(v.revenue)} of revenue and ${an(pct(v.margin))} EBITDA margin. Companies like it sell for ${times(v.m)}, and it has ${$(debt)} of net debt. What is the business worth, and what is left for the shareholders? Within 2% counts.`,
        fields: [blank('ev', 'Enterprise value', price, 'usdm', { decimals: 0, within: NEAR, traps: [trap(v.revenue * v.m, 'You put the multiple on revenue. It goes on EBITDA.'), trap(e, 'That is EBITDA. Now the multiple.')] }), blank('eq', 'Left for shareholders', price - debt, 'usdm', { decimals: 0, within: NEAR, traps: [trap(price + debt, 'Lenders are paid first, so net debt comes off.'), trap(price, 'Lenders are paid first.')] })],
        hints: ['EBITDA first: find 10% of revenue and build the margin from it.', `EBITDA is ${$(e)}. The multiple less the turns of debt is what the shareholders get.`],
        solution: solution(`${$(price)} for the business, ${$(price - debt)} for the shareholders.`, [step(`10% of revenue is ${$(v.revenue / 10)}. Build ${pct(v.margin)} from that.`, `${$(v.revenue)} * ${pct(v.margin)} = ${$(e)}`), ...steps(e, v.m), step(`Take off the debt. It is ${n(v.turns)} times EBITDA, so ${times(v.m)} less ${times(v.turns)} is ${times(v.m - v.turns)} for the shareholders.`, `${$(price)} - ${$(debt)} = ${$(price - debt)}`)], 'Margin times multiple is what each dollar of revenue is worth. Debt in turns comes straight off the multiple.', `EBITDA is ${$(e)}, so at ${times(v.m)} the business is worth ${$(price)}. Debt is ${times(v.turns)}, so the shareholders have ${times(v.m - v.turns)}, or ${$(price - debt)}.`),
        seconds: 45,
      };
    }
    const v = level === 1 ? { e: rng.step(20, 120, 5), m: rng.pick([5, 6, 7, 8, 9, 10, 11, 12]) } : { e: rng.int(23, 148), m: rng.pick([5.5, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10.5, 11, 11.5, 12, 12.5, 13]) }, price = v.e * v.m;
    const words = rng.pick([`${name} makes ${$(v.e)} of EBITDA. Companies like it sell for ${times(v.m)}. What is it worth?`, `A buyer will pay ${times(v.m)} for ${name}, which makes ${$(v.e)} of EBITDA. What is the price?`, `“${times(v.m)} on ${$(v.e)}. What is that?” asks the managing director in the elevator.`, `A lender values ${name} at ${times(v.m)} its EBITDA of ${$(v.e)}. How much is that?`]);
    return {
      kind: 'number', prompt: `${words}${level === 2 ? ' Within 2% counts.' : ''}`,
      fields: [blank('price', 'Price', price, 'usdm', { decimals: whole(price) ? 0 : 1, within: level === 2 ? NEAR : undefined, traps: [trap(v.e * (v.m - 1), 'You are one EBITDA short.'), trap(v.e * (v.m + 1), 'You are one EBITDA too high.'), !whole(v.m) && trap(v.e * Math.floor(v.m), 'You dropped the half. It is worth half of EBITDA.')] })],
      hints: ['Start from an easy multiple, such as five or ten times.', ways(v.e, v.m)[0].say],
      solution: solution(`${$(price)}.`, steps(v.e, v.m), v.m > 8.9 && v.m < 13 ? 'Near ten, start from ten times and step up or down.' : v.m % 1 ? 'A half in the multiple is half of EBITDA. Do the whole part first.' : v.m === 8 ? 'Eight times is doubling three times.' : 'Split the number into pieces you can do at once, and say the total out loud.'),
      seconds: 20,
    };
  }, ['ev.pairs']),

  drill('math.mult/back', 'What multiple is that?', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 3) {
      const v = draw(rng, (r) => ({ e: r.step(20, 150, 1), m: r.pick([6, 7, 8, 9, 11, 12]), margin: r.pick([0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.4]) }), (v) => whole(v.e / v.margin / 5)), price = v.e * v.m, revenue = v.e / v.margin;
      return {
        kind: 'number', prompt: `${name} was sold for ${millions(price)}, and the press release says that was ${times(v.m)} EBITDA. Revenue is ${$(revenue)}. What EBITDA did it make, and what is the margin? Within 2% counts.`,
        fields: [blank('e', 'EBITDA', v.e, 'usdm', { within: NEAR, traps: [trap(revenue / v.m, 'You divided revenue. The multiple is on the price.')] }), blank('m', 'EBITDA margin', v.margin, 'pct', { within: NEAR, traps: [trap(price / revenue / 100, 'That is price over revenue.')] })],
        hints: [`What number times ${v.m} gives ${n(price)}?`, `Try ${n(Math.round(v.e / 10) * 10 || 10)}: that gives ${$((Math.round(v.e / 10) * 10 || 10) * v.m)}.`],
        solution: solution(`${$(v.e)} of EBITDA, a margin of ${pct(v.margin)}.`, [step('Divide the price by the multiple. Guess, multiply back, and fix it.', `${$(price)} / ${v.m} = ${$(v.e)}`), step(`10% of revenue is ${$(revenue / 10)}. Compare EBITDA with that.`, `${$(v.e)} / ${$(revenue)} = ${pct(v.margin)}`)], 'Dividing is guessing a number, multiplying back, and fixing the gap.', `${millions(price)} at ${times(v.m)} means about ${$(v.e)} of EBITDA. On ${$(revenue)} of revenue that is ${an(pct(v.margin))} margin.`),
        seconds: 45,
      };
    }
    const v = level === 1 ? draw(rng, (r) => ({ e: r.step(20, 100, 5), m: r.step(5, 14, 0.5) }), (v) => whole(v.e * v.m) && v.m !== 10) : draw(rng, (r) => ({ e: r.int(31, 148), m: r.float(5.2, 14.8, 1) }), (v) => Math.abs(v.m - 10) > 0.35), price = Math.round(v.e * v.m), m = price / v.e;
    return {
      kind: 'number', prompt: `${rng.pick([`${name} sold for ${$(price)}. It made ${$(v.e)} of EBITDA.`, `Someone offers ${$(price)} for ${name}, which makes ${$(v.e)} of EBITDA.`, `${name} has an enterprise value of ${$(price)} and EBITDA of ${$(v.e)}.`])} What multiple is that?${level === 2 ? ' Within 2% counts.' : ''}`,
      fields: [blank('m', 'Multiple of EBITDA', m, 'x', { within: level === 2 ? NEAR : undefined, traps: [trap(m + 1, 'One turn too high. Multiply it back and see.'), trap(m - 1, 'One turn too low. Multiply it back and see.'), trap(v.e / price, 'You turned it upside down. The price goes on top.')] })],
      hints: [`What is ten times ${$(v.e)}?`, back(price, v.e).join(' ')],
      solution: solution(`${level === 2 ? 'About ' : ''}${times(m)}.`, [step(`Ten times is ${$(10 * v.e)}. ${price < 10 * v.e ? 'The price is lower' : 'The price is higher'}.`, `${price < 10 * v.e ? `${$(10 * v.e)} - ${$(price)}` : `${$(price)} - ${$(10 * v.e)}`} = ${$(Math.abs(price - 10 * v.e))}`), step(`How many times does ${$(v.e)} go into that?`, `${$(Math.abs(price - 10 * v.e))} / ${$(v.e)} = ${n(Math.abs(price / v.e - 10))}`), step(price < 10 * v.e ? 'Take that off ten.' : 'Add that to ten.', `10 ${price < 10 * v.e ? '-' : '+'} ${n(Math.abs(price / v.e - 10))} = ${times(m)}`)], 'Start from ten times and step to the price. You never have to do the long division.'),
      seconds: level === 1 ? 25 : 35,
    };
  }, ['ev.pairs']),

  drill('math.mult/zeros', 'Keep count of the zeros', [1, 2, 3], (rng, level) => {
    const q = rng.pick(ZEROS[level])(rng), inWords = q.unit === 'usdb' ? 'billions' : 'millions';
    return {
      kind: 'estimate', prompt: `${q.ask} Within 10% counts.`, label: `${q.label}, in ${inWords} of dollars`, unit: q.unit, answer: q.answer, factor: 1 / 0.9,
      hints: ['Take the zeros off, do the small sum, and put the zeros back.', 'Thousands times thousands is millions. Thousands times millions is billions.'],
      solution: solution(`About $${n(q.answer, q.answer < 10 ? 2 : 0)}${q.unit === 'usdb' ? 'bn' : 'm'}. That is ${big(q.answer * (q.unit === 'usdb' ? 1e9 : 1e6))} dollars.`, q.parts.map(([say, math]) => step(say, math)), 'Do the small sum and the zeros separately. Most wrong answers are out by a thousand.'),
      seconds: [35, 50, 75][level - 1],
    };
  }),

  drill('math.mult/which', 'Which one costs more?', [1, 2, 3], (rng, level) => {
    const count = level === 3 ? 3 : 2, names = companyNames(rng, count), gap = level === 1 ? [1.2, 3] : [0.35, 0.9];
    const v = draw(rng, (r) => { const mid = r.int(6, 13); return { mid, deals: names.map((name, i) => { const e = r.int(24, 118), m = level === 3 ? mid + [-1, 0, 1][i] * r.float(0.35, 0.7, 2) + (i === 1 ? r.float(-0.1, 0.1, 2) : 0) : mid + (i ? 1 : -1) * r.float(gap[0] / 2, gap[1] / 2, 2); return { name, e, price: Math.round((e * m) / 5) * 5 }; }) }; }, (v) => { const ms = v.deals.map((d) => d.price / d.e).sort((a, b) => a - b); return ms.every((m, i) => i === 0 || m - ms[i - 1] >= (level === 1 ? 1 : 0.28)) && ms[0] < v.mid - 0.05 && ms[count - 1] > v.mid + 0.05 && v.deals.every((d, i) => v.deals.every((o, j) => i === j || Math.abs(d.e - o.e) >= 5)) && [...v.deals].sort((a, b) => b.price - a.price)[0] !== [...v.deals].sort((a, b) => b.price / b.e - a.price / a.e)[0]; });
    const best = [...v.deals].sort((a, b) => b.price / b.e - a.price / a.e)[0], side = (d: (typeof v.deals)[number]) => { const at = v.mid * d.e, off = d.price - at; return Math.abs(off) < 0.5 ? `exactly ${times(v.mid)}` : `${$(Math.abs(off))} ${off > 0 ? 'above' : 'below'} that`; };
    return {
      kind: 'choice', prompt: `${count === 3 ? 'Three' : 'Two'} companies were sold. Which one went for the ${count === 3 ? 'highest' : 'higher'} multiple of EBITDA?`, show: [{ type: 'table', head: ['', 'Price', 'EBITDA'], rows: rng.shuffle(v.deals).map((d) => [d.name, $(d.price), $(d.e)]) }],
      options: options(best.name, `${times(v.mid)} would be ${$(v.mid * best.e)}. The price is ${side(best)}, so it is over ${times(v.mid)}.`, v.deals.filter((d) => d !== best).map((d) => [d.name, `${times(v.mid)} would be ${$(v.mid * d.e)}. The price is ${side(d)}, so it is ${d.price / d.e > v.mid ? `over ${times(v.mid)} as well, but only by ${n(d.price / d.e - v.mid, 2)}` : `not over ${times(v.mid)}`}.${d.price > best.price ? ' It is the bigger price, but on more EBITDA.' : ''}`])),
      hints: ['You do not need the exact multiples. Pick a round one that lies between them and test it on each.', `Try ${times(v.mid)} on each of them.`],
      solution: solution(`${best.name}, at ${times(best.price / best.e, 1)}.`, [step(`Pick a round multiple in the middle, here ${times(v.mid)}, and see who is above it.${v.deals.filter((d) => d.price / d.e > v.mid).length > 1 ? ' Two of them are, so ask how far above each one is, next to its EBITDA.' : ''}`), ...v.deals.map((d) => step(`${d.name}: the price of ${$(d.price)} is ${side(d)}.`, `${$(d.e)} * ${v.mid} = ${$(v.mid * d.e)}`)), step('With a calculator:', v.deals.map((d) => `${$(d.price)} / ${$(d.e)} = ${times(d.price / d.e)}`).join(', '))], 'To compare two multiples, test one round number on both. It takes one easy multiplication each.', `At ${times(v.mid)}, ${best.name} would cost ${$(v.mid * best.e)}, and it went for ${$(best.price)}. So it is above ${times(v.mid)} and ${count === 3 ? 'ahead of the others' : 'the other one is below'}.`),
      seconds: level === 3 ? 60 : 40,
    };
  }, ['ev.pairs']),
];
