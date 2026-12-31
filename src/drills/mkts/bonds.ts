/** Bonds: which way a price goes and by how much, a price from a yield and a yield from a price, what the extra yield pays for, and what an owner really earned in a year. */
import { creditSpread, moveOf, payments, priceAt, yieldsOf } from '~/finance/credit/bond';
import { annuity } from '~/finance/tvm';
import { a as an, companyName, drill, facts, fact, list, pct, ps, roundTo, spare, solution, step, trap, type Drill, type Rng } from '~/drills/kit';
import { addsUp, ask, blank, cardSteps, deal, draw, fine, move, points, signed, usd, whole, type Card } from './_kit';

/** Things that happen, and what they do to the price of one company’s bond. */
const EVENTS: Card[] = [
  ['Treasury yields fall by half a point, and lenders see the company as they did before', 'up', 'New bonds pay less now, so buyers give more for this one.'],
  ['A rating agency raises the company from BB to BBB minus', 'up', 'Lenders worry less and accept a smaller spread. More funds may own the bond now, too.'],
  ['A much stronger company buys it and takes over its bonds', 'up', 'A better borrower stands behind the same payments.'],
  ['Its owners put in new money, and it repays half of its other debt', 'up', 'The same earnings carry less debt, so lenders want less for the risk.'],
  ['Inflation comes in lower than anybody expected', 'up', 'Investors expect lower interest rates, so yields fall and prices rise.'],
  ['The fear of a recession passes, and credit spreads narrow while Treasury yields stay the same', 'up', 'The spread is a part of the yield. When it shrinks, the price goes up.'],
  ['Treasury yields rise by half a point, and lenders see the company as they did before', 'down', 'New bonds pay more now, so this one has to get cheaper.'],
  ['A rating agency cuts the company from BBB minus to BB', 'down', 'Some funds have to sell what falls below investment grade, and the others want a higher yield.'],
  ['A fund buys the company with a lot of new debt, and nothing protects this bond', 'down', 'The same earnings now carry more debt, so lenders want more for the risk.'],
  ['The company loses its largest customer', 'down', 'It earns less to pay the interest with, so lenders want a higher yield.'],
  ['Inflation comes in higher than anybody expected', 'down', 'Investors expect higher interest rates, so yields rise and prices fall.'],
  ['Investors get nervous, and credit spreads widen while Treasury yields stay the same', 'down', 'Nothing about the company has changed. Buyers want more yield for the same risk.'],
  ['It falls due in two weeks, and yields rise by half a point', 'flat', 'The owner gets $100 in two weeks. Half a point a year comes to about two cents by then.'],
  ['Its interest follows the base rate, and the base rate goes up by one point', 'flat', 'Its interest goes up as well, so it still pays what a new loan would pay.'],
  ['Treasury yields rise by half a point, and the company’s spread narrows by half a point', 'flat', 'The two cancel, so its yield is the same as before.'],
  ['The company pays this year’s coupon, as everybody expected', 'flat', 'Prices are quoted without the interest earned so far, so the payment takes nothing off them.'],
  ['It trades at $100, the company may repay it at $100 on any day, and yields fall by one point', 'flat', 'The company would borrow for less and repay it at $100, so nobody pays much more than that.'],
];

interface Length { text: string; coupon: number; years: number }
/** Bonds that yield 5%, told by how long they run and what they pay. */
const EASY: Length[] = [
  { text: 'One year left, pays $5 a year', coupon: 0.05, years: 1 }, { text: 'Three years left, pays $5 a year', coupon: 0.05, years: 3 }, { text: 'Seven years left, pays $5 a year', coupon: 0.05, years: 7 },
  { text: 'Fifteen years left, pays $5 a year', coupon: 0.05, years: 15 }, { text: 'Thirty years left, pays $5 a year', coupon: 0.05, years: 30 }, { text: 'Thirty years left, pays nothing until the end', coupon: 0, years: 30 },
];
const TRICKY: Length[] = [
  { text: 'Seven years left, its interest follows the market', coupon: -1, years: 7 }, { text: 'Two years left, pays $9 a year', coupon: 0.09, years: 2 }, { text: 'Five years left, pays $5 a year', coupon: 0.05, years: 5 },
  { text: 'Ten years left, pays $9 a year', coupon: 0.09, years: 10 }, { text: 'Ten years left, pays $1 a year', coupon: 0.01, years: 10 }, { text: 'Twelve years left, pays nothing until the end', coupon: 0, years: 12 },
  { text: 'Thirty years left, pays $7 a year', coupon: 0.07, years: 30 }, { text: 'Thirty years left, pays nothing until the end', coupon: 0, years: 30 },
];
/** How far the price falls when yields go from 5% to 6%. A loan that follows the market does not. */
const fall = (b: Length): number => (b.coupon < 0 ? 0 : moveOf(b, 0.05, 0.01).real);
/** What $1 a year is worth today, with as many decimals as the sum on the page needs to come out to the cent. Empty when three are too few. */
const factor = ({ c, y, years }: { c: number; y: number; years: number }): string => { const gap = Math.round(Math.abs(c - y) * 100), worth = annuity(1, y, years); return [2, 3].map((d) => worth.toFixed(d)).find((s) => (gap * Number(s)).toFixed(2) === (gap * worth).toFixed(2)) ?? ''; };

/** Coupon and yield for bonds above $100, at it and below it. No two cards say the same. */
function offers(rng: Rng): Card[] {
  const used = new Set<string>(), out: Card[] = [];
  const add = (bin: string, make: () => [c: number, y: number]) => {
    let pair = make();
    for (let i = 0; i < 50 && used.has(pair.join('|')); i++) pair = make();
    used.add(pair.join('|'));
    const [c, y] = pair;
    out.push([c ? `It pays ${pct(c)}. New ones like it pay ${pct(y)}.` : `It pays nothing until the end. New ones like it yield ${pct(y)}.`, bin,
      bin === 'above' ? 'It pays more than a new one, so buyers give more than $100 for it.' : bin === 'at' ? 'It pays exactly what a new one does, so it is worth its face value.' : c ? 'It pays less than a new one, so it has to be cheaper than $100.' : 'All that a buyer earns is the way up to $100, so it has to start below that.']);
  };
  const part = () => rng.step(3, 9, 0.5) / 100, gap = () => rng.step(0.5, 3, 0.5) / 100;
  for (let i = 0; i < 2; i++) add('above', () => { const y = part(); return [roundTo(y + gap(), 4), y]; });
  for (let i = 0; i < 2; i++) add('at', () => { const y = part(); return [y, y]; });
  add('below', () => { const c = part(); return [c, roundTo(c + gap(), 4)]; });
  add('below', () => (rng.chance(0.5) ? [0, part()] : (() => { const c = part(); return [c, roundTo(c + gap(), 4)]; })()));
  return rng.shuffle(out);
}

export const drills: Drill[] = [
  drill('mkts.bonds/which-way', 'Which way does the price go?', [1, 2], (rng, level) => {
    const name = companyName(rng), cards = deal(rng, EVENTS, level === 1 ? { up: 3, down: 3 } : { up: 2, down: 2, flat: 3 });
    return {
      kind: 'sort', prompt: `A fund owns a bond of ${name}. What does each of these do to its price?${level === 1 ? '' : ' Some of them do next to nothing.'}`,
      bins: [{ id: 'up', label: 'Price goes up' }, { id: 'down', label: 'Price goes down' }, ...(level === 1 ? [] : [{ id: 'flat', label: 'Hardly moves' }])], cards,
      hints: ['The payments are fixed. Ask what yield a buyer wants after the news. If it is higher, the price is lower.', 'A yield has two parts: what a Treasury pays, and the spread on top for the risk of this company.'],
      solution: solution('Whatever makes buyers want a higher yield brings the price down.', cardSteps(cards), 'Price and yield go in opposite directions. A yield is what a Treasury pays, plus a spread for the risk.', 'I ask what yield a buyer wants after the news. If Treasury yields rise, or lenders worry more about the company, they want more, so the price falls. If either one eases, the price goes up.'),
      seconds: level === 1 ? 50 : 65,
    };
  }),

  drill('mkts.bonds/duration', 'What a move in yields costs', [1, 2, 3], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => ({ own: r.pick([50, 80, 100, 200, 250, 300, 400, 500]), dur: r.int(2, 12), change: r.pick([0.0025, 0.005, 0.0075, 0.01]) * r.pick([1, 1, -1]) }), (v) => whole(v.own * v.dur * v.change * 10)), up = v.change > 0, part = -v.dur * v.change, money = v.own * part, full = v.dur / 100;
      return {
        kind: 'number', prompt: `A fund owns ${usd(v.own)} of bonds with a duration of ${v.dur}. Yields ${up ? 'rise' : 'fall'} by ${move(v.change)}. About what does that do to the fund, in percent and in dollars? Put a minus in front of a loss.`,
        fields: [
          blank('part', 'Change in price', part, 'pct', { decimals: 2, within: { abs: 0.0006 }, traps: [trap(-part, 'The size is right and the direction is wrong. Prices go the other way from yields.'), trap(Math.sign(part) * full, 'That is for a full point. Multiply by the change you were given.')] }),
          blank('money', `Change on ${usd(v.own)}`, money, 'usdm', { decimals: 1, traps: [trap(-money, 'The size is right and the direction is wrong. Prices go the other way from yields.'), trap(Math.sign(money) * v.own * full, 'That is for a full point.')] }),
        ],
        hints: ['Duration is about how many percent the price moves for one point of yield.', `One point would move it by ${v.dur}%. Yields moved by ${move(v.change)}, and the price goes the other way.`],
        solution: solution(`It ${up ? 'loses' : 'gains'} about ${fine(Math.abs(part))}, or ${usd(Math.abs(money))}.`, [
          step(`Yields ${up ? 'rise' : 'fall'}, so the price ${up ? 'falls' : 'rises'}. Multiply the duration by the change.`, `${v.dur} * ${fine(Math.abs(v.change))} = ${fine(Math.abs(part))}`), step('Take that part of what the fund owns.', `${usd(v.own)} * ${fine(Math.abs(part))} = ${usd(Math.abs(money))}`),
        ], 'Change in price = duration times the change in yield, the other way around.', `It ${up ? 'loses' : 'gains'} about ${fine(Math.abs(part))}, because a duration of ${v.dur} means ${v.dur}% for a full point. On ${usd(v.own)} that is ${usd(Math.abs(money))}. It is an estimate, and it works well for small moves.`),
        seconds: 40,
      };
    }
    if (level === 2) {
      const good = rng.chance(0.5), s = good ? 1 : -1;
      const v = draw(rng, (r) => ({ long: r.pick([6, 7, 8, 9]), short: r.pick([3, 4, 5]), rate: s * r.pick([0.0025, 0.005, 0.0075, 0.01]), spread: -s * r.pick([0.0025, 0.005, 0.0075, 0.01, 0.0125, 0.015, 0.02]) }), (v) => Math.abs(v.rate + v.spread) > 0.001), moved = v.rate + v.spread, a = -v.long * v.rate, b = -v.short * moved;
      return {
        kind: 'grid', prompt: good ? `The economy is growing faster than anybody expected. Treasury yields rise by ${move(v.rate)}. Lenders worry less about weak companies, so the spread on high-yield bonds narrows by ${move(v.spread)}. What happens to each bond? Put a minus in front of a fall.` : `People suddenly fear a recession. Treasury yields fall by ${move(v.rate)}. Lenders worry more about weak companies, so the spread on high-yield bonds widens by ${move(v.spread)}. What happens to each bond? Put a minus in front of a fall.`,
        head: ['', 'Investment grade', 'High yield'], unit: 'pct', decimals: 2,
        rows: [
          { label: 'Duration', cells: [String(v.long), String(v.short)] }, { label: 'Treasury yield', cells: [signed(v.rate), signed(v.rate)] }, { label: 'Credit spread', cells: ['No change', signed(v.spread)] },
          { label: 'Yield of the bond', cells: [ask(v.rate, 'pct', { decimals: 2, within: { abs: 0.0002 } }), ask(moved, 'pct', { decimals: 2, within: { abs: 0.0002 }, traps: [trap(v.rate - v.spread, 'The two go in opposite directions here, so one takes away from the other.'), trap(v.rate, 'Its spread moved as well.')] })], total: true },
          { label: 'Price', cells: [ask(a, 'pct', { decimals: 2, within: { abs: 0.0006 }, traps: [trap(-a, 'The size is right and the direction is wrong.')] }), ask(b, 'pct', { decimals: 2, within: { abs: 0.0006 }, traps: [trap(-b, 'The size is right and the direction is wrong.'), trap(-v.short * v.rate, 'That leaves out the spread. The yield of this bond moved by both.')] })] },
        ],
        hints: ['A company’s yield is the Treasury yield plus its spread. Add up what the two did.', `The yield of the high-yield bond ${moved > 0 ? 'rises' : 'falls'} by ${move(moved)}. Now multiply by its duration.`],
        solution: solution(`The investment-grade bond ${a < 0 ? 'loses' : 'gains'} about ${fine(Math.abs(a))}. The high-yield bond ${b < 0 ? 'loses' : 'gains'} about ${fine(Math.abs(b))}.`, [
          step(`The investment-grade bond follows the Treasury. Its price ${a < 0 ? 'falls' : 'rises'}.`, `${v.long} * ${fine(Math.abs(v.rate))} = ${fine(Math.abs(a))}`), step('For the high-yield bond, add up both parts of its yield.', `${fine(v.rate)} ${v.spread < 0 ? '-' : '+'} ${fine(Math.abs(v.spread))} = ${fine(moved)}`), step(`Its yield ${moved > 0 ? 'rises' : 'falls'}, so its price ${b < 0 ? 'falls' : 'rises'}.`, `${v.short} * ${fine(Math.abs(moved))} = ${fine(Math.abs(b))}`),
        ], 'Strong companies’ bonds follow Treasuries. Weak companies’ bonds follow the economy, because the spread is a large part of what they pay.', `The investment-grade bond moves with Treasuries, so it ${a < 0 ? 'loses' : 'gains'} about ${fine(Math.abs(a))}. The high-yield bond has two parts that pull against each other. Its yield ${moved > 0 ? 'rises' : 'falls'} by ${move(moved)}, so its price ${b < 0 ? 'falls' : 'rises'} by about ${fine(Math.abs(b))}. That is why people say high yield behaves a bit like stocks.`),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => { const own = r.pick([100, 200, 300, 400, 500, 600, 800]), long = r.int(6, 12), short = r.pick([1, 1.5, 2]), goal = r.pick([3, 4, 5, 6]); return { own, long, short, goal, sell: (own * (long - goal)) / (long - short) }; }, (v) => v.goal <= v.long - 2 && whole(v.sell / 5)), now = (v.own * v.long) / 100, then = (v.own * v.goal) / 100, stay = v.own - v.sell, cash = v.own * (1 - v.goal / v.long);
    return {
      kind: 'number', prompt: `A fund owns ${usd(v.own)} of bonds with a duration of ${v.long}. Its manager fears that yields will rise, and wants the whole fund to have a duration of ${v.goal}. She can sell some of the bonds and buy short ones with a duration of ${v.short} instead. How much would a rise of one point cost before and after, and how much does she have to sell?`,
      fields: [
        blank('now', 'One point costs, before', now, 'usdm', { decimals: 1 }), blank('then', 'One point costs, after', then, 'usdm', { decimals: 1 }),
        blank('sell', 'Amount to sell', v.sell, 'usdm', { decimals: 0, traps: [trap(cash, 'That would do if the money stayed in cash. The short bonds lose a little as well, so she has to sell more.'), trap(stay, 'That is what she keeps.'), spare(v.own / 2, 'Check it: what do the two halves lose together when yields rise by one point?')] }),
      ],
      hints: ['The duration of a fund is the average of its bonds, weighted by how much it has of each.', `Each $100m that moves takes ${fine((v.long - v.short) / 100)} of $100m off the loss, or ${usd(v.long - v.short)}. The loss has to come down by ${usd(now - then)}.`],
      solution: solution(`She sells ${usd(v.sell)}. One point would then cost ${usd(then)}, and it costs ${usd(now)} today.`, [
        step('Before.', `${usd(v.own)} * ${v.long}% = ${usd(now)}`), step('After.', `${usd(v.own)} * ${v.goal}% = ${usd(then)}`), step(`Every dollar that moves goes from a duration of ${v.long} to one of ${v.short}. The whole fund has to go from ${v.long} to ${v.goal}.`, `${usd(v.own)} * (${v.long} - ${v.goal}) // (${v.long} - ${v.short}) = ${usd(v.sell)}`),
        step('Check it: what the two parts lose together.', `${usd(stay)} * ${v.long}% + ${usd(v.sell)} * ${v.short}% = ${usd(then)}`),
      ], 'The duration of a fund is a weighted average. Moving money into short bonds pulls it down.', `Today one point costs ${usd(now)}. She wants it to cost ${usd(then)}. Each dollar she moves brings the duration down from ${v.long} to ${v.short}, so she has to move ${usd(v.sell)}. In return she gives up the yield of the long bonds, and if yields fall she gains less.`),
      seconds: 150,
    };
  }),

  drill('mkts.bonds/price', 'From a yield to a price', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ c: r.int(2, 10) / 100, y: r.int(3, 12) / 100 }), (v) => Math.abs(v.c - v.y) >= 0.01), price = priceAt({ coupon: v.c, years: 1 }, v.y), pays = 100 * v.c, low = price < 100;
      return {
        kind: 'number', prompt: `A bond of ${name} has one year left. A year from now it pays ${ps(pays)} of interest and the $100. Buyers want ${an(pct(v.y))} yield. What is it worth today?`,
        fields: [blank('price', 'Price today', price, 'ps', { decimals: 2, within: { abs: 0.03 }, traps: [trap((100 + pays) * (1 - v.y), `You took ${pct(v.y)} off. Divide by one plus the yield instead, so that the price grows into the payment.`), trap(100 + pays, 'That is what it pays a year from now. A buyer wants to earn something on the way.'), trap(100 / (1 + v.y), 'You left out the interest. The buyer gets that as well.'), trap(100 + pays - 100 * v.y, `Close. That takes ${pct(v.y)} of $100 off, and the buyer wants ${pct(v.y)} on what is really paid.`)] })],
        hints: [`Which price turns into ${ps(100 + pays)} when it grows by ${pct(v.y)}?`, `Divide ${ps(100 + pays)} by ${1 + v.y}.`],
        solution: solution(`${ps(price, 2)}, which is ${low ? 'below' : 'above'} $100.`, [step('Everything that comes a year from now.', `$100 + ${ps(pays)} = ${ps(100 + pays)}`), step('The price is what grows into that at the yield.', `${ps(100 + pays)} // (1 + ${pct(v.y)}) = ${ps(price, 2)}`), step(low ? `It pays ${pct(v.c)} and buyers want ${pct(v.y)}, so it has to be cheaper than $100.` : `It pays ${pct(v.c)} and buyers would accept ${pct(v.y)}, so it is worth more than $100.`)],
          'A price is every payment divided by one plus the yield, once for each year of waiting.', `It pays ${ps(100 + pays)} in a year. At ${an(pct(v.y))} yield that is worth ${ps(price, 2)} today. It is ${low ? 'below' : 'above'} $100 because the coupon is ${low ? 'lower' : 'higher'} than what buyers want.`),
        seconds: 45,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ c: r.int(3, 10) / 100, y: r.int(3, 11) / 100, years: r.pick([3, 4, 5, 6, 7, 8, 10, 12, 15, 20]) }), (v) => Math.abs(v.c - v.y) >= 0.01 && Math.abs(v.c - v.y) <= 0.03 && factor(v) !== ''), worth = annuity(1, v.y, v.years), price = priceAt({ coupon: v.c, years: v.years }, v.y), low = price < 100, gap = Math.abs(v.c - v.y) * 100, off = Math.abs(price - 100);
      return {
        kind: 'number', prompt: `A bond of ${name} pays ${ps(v.c * 100)} a year for each $100 and has ${v.years} years left. New bonds like it pay ${ps(v.y * 100)}. At that yield, $1 a year for ${v.years} years is worth ${ps(worth, 2)} today. What is the bond worth?`,
        fields: [
          blank('gap', low ? 'What a buyer misses each year' : 'What a buyer gets on top each year', gap, 'ps', { decimals: 2 }),
          blank('price', 'Price', price, 'ps', { decimals: 2, within: { abs: 0.04 }, traps: [trap(low ? 100 - gap * v.years : 100 + gap * v.years, 'Those dollars come one year at a time. Use what they are worth today.'), trap(low ? 100 + off : 100 - off, low ? 'It pays less than a new one, so it has to be cheaper than $100.' : 'It pays more than a new one, so it is worth more than $100.'), trap(100 * v.c * worth, 'Those are only the coupons. The owner also gets $100 at the end.')] }),
        ],
        hints: ['Compare it with a new bond, which is worth $100. How much less or more does this one pay each year?', `The difference is ${ps(gap)} a year for ${v.years} years. Every dollar a year is worth ${ps(worth, 2)} today.`],
        solution: solution(`${ps(price, 2)}.`, [step(low ? 'What a buyer misses each year against a new bond.' : 'What a buyer gets on top each year.', low ? `${ps(v.y * 100)} - ${ps(v.c * 100)} = ${ps(gap)}` : `${ps(v.c * 100)} - ${ps(v.y * 100)} = ${ps(gap)}`), step(`What that is worth today, for all ${v.years} years.`, `${ps(gap)} * ${factor(v)} = ${ps(off, 2)}`), step(low ? 'It comes off the price of a new bond.' : 'It goes on top of the price of a new bond.', `$100 ${low ? '-' : '+'} ${ps(off, 2)} = ${ps(price, 2)}`)],
          'A bond is worth $100, plus or minus the yearly difference in interest, valued today.', `A new bond pays ${ps(v.y * 100)} and mine pays ${ps(v.c * 100)}, so a buyer ${low ? 'misses' : 'gets'} ${ps(gap)} ${low ? '' : 'more '}a year for ${v.years} years. Today that is worth ${ps(off, 2)}, so the bond is worth ${ps(price, 2)}.`),
        seconds: 70,
      };
    }
    const v = draw(rng, (r) => ({ c: r.pick([4, 5, 6, 7, 8, 9, 10]) / 100, y: r.pick([4, 5, 6, 7, 8, 9, 10, 12]) / 100 }), (v) => { const values = payments({ coupon: v.c, years: 1.5, perYear: 2 }, v.y).map((p) => p.value); return Math.abs(v.c - v.y) >= 0.01 && addsUp(2, values.reduce((s, x) => s + x, 0), ...values); }), b = { coupon: v.c, years: 1.5, perYear: 2 }, rows = payments(b, v.y), price = rows.reduce((s, p) => s + p.value, 0), half = v.y / 2, each = (100 * v.c) / 2, when = ['In 6 months', 'In 12 months', 'In 18 months'], power = ['', '^2', '^3'];
    return {
      kind: 'grid', prompt: `Most US company bonds pay their interest in two halves. This one, from ${name}, has a coupon of ${pct(v.c)} a year and falls due in 18 months. Buyers want a yield of ${pct(v.y)}, which means ${pct(half)} for each half year. Fill in what it pays for each $100 and what that is worth today. You may need a calculator.`,
      head: ['', 'Payment', 'Worth today'], unit: 'ps', decimals: 2,
      rows: [
        ...rows.map((p, i) => ({ label: when[i], cells: [ask(p.amount, 'ps', { decimals: 2, traps: [i === 2 ? trap(100, 'The last coupon comes on the same day.') : trap(100 * v.c, 'That is for a whole year. Each payment is half of it.'), i === 2 && trap(100 + 100 * v.c, 'The coupon in it is for half a year.')] }), ask(p.value, 'ps', { decimals: 2, within: { abs: 0.03 }, traps: [trap(p.amount / (1 + v.y) ** (i + 1), `The yield for half a year is ${pct(half)}.`), trap(p.amount, 'That is what it pays then. Divide it by what $1 grows to until then.')] })] })),
        { label: 'Price', cells: ['', ask(price, 'ps', { decimals: 2, within: { abs: 0.06 }, traps: [trap(100, 'It is worth $100 only if its coupon is what buyers want.')] })], total: true },
      ],
      hints: [`Count in half years: ${ps(each)} each time, and ${pct(half)} of growth for each one you wait.`, `Divide the first payment by ${1 + half}, the second by ${1 + half} twice, the third three times.`],
      solution: solution(`${ps(price, 2)} for each $100.`, [step('One coupon.', `$100 * ${pct(v.c)} // 2 = ${ps(each)}`), ...rows.map((p, i) => step(`${when[i]}.`, `${ps(p.amount)} // (1 + ${pct(half)})${power[i]} = ${ps(p.value, 2)}`)), step('Add them up.', `${rows.map((p) => ps(p.value, 2)).join(' + ')} = ${ps(price, 2)}`)],
        'With two coupons a year, halve the coupon, halve the yield, and count in half years.', `I count in half years. It pays ${ps(each)} twice and ${ps(100 + each)} at the end, and I discount at ${pct(half)} for each half year. That comes to ${ps(price, 2)}, which is ${price < 100 ? 'below' : 'above'} $100 because buyers want ${pct(v.y)} and it pays ${pct(v.c)}.`),
      seconds: 170,
    };
  }),

  drill('mkts.bonds/yield', 'From a price to a yield', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ face: r.pick([1000, 2000, 5000, 10_000, 20_000, 50_000]), c: r.int(3, 10) / 100, price: r.step(40, 125, 5) }), (v) => v.price !== 100 && whole((v.c / v.price) * 1e5) && v.c / (v.price / 100) < 0.14), paid = (v.face * v.price) / 100, gets = v.face * v.c, now = gets / paid, us = (x: number) => `$${Math.round(x).toLocaleString('en-US')}`;
      return {
        kind: 'number', prompt: `You buy ${us(v.face)} of ${name} bonds at a price of ${v.price}. The coupon is ${pct(v.c)}. What do you pay, how much interest do you get each year, and what is that as a part of what you paid?`,
        fields: [
          blank('paid', 'You pay', paid, 'usd', { decimals: 0, traps: [trap(v.face, `A price of ${v.price} means ${v.price} dollars for each $100 of face value.`)] }), blank('gets', 'Interest each year', gets, 'usd', { decimals: 0, traps: [trap(paid * v.c, 'The coupon is a percentage of the face value. What you paid does not change it.')] }),
          blank('now', 'Interest over what you paid', now, 'pct', { decimals: 1, within: { abs: 0.0006 }, traps: [trap(v.c, 'That is the coupon, which is on the face value. You paid a different amount.'), trap((v.c * v.price) / 100, 'You multiplied by the price. Divide by it.')] }),
        ],
        hints: ['Prices are quoted for each $100 of face value. Coupons are a percentage of the face value too.', `You pay ${v.price}% of ${us(v.face)}, and get ${pct(v.c)} of ${us(v.face)} a year.`],
        solution: solution(`You pay ${us(paid)} and get ${us(gets)} a year, which is ${pct(now)}.`, [step(`A price of ${v.price} means ${v.price}% of face value.`, `${us(v.face)} * ${v.price}% = ${us(paid)}`), step('The coupon is on the face value.', `${us(v.face)} * ${pct(v.c)} = ${us(gets)}`), step('Compared with what you paid. This is the current yield.', `${us(gets)} // ${us(paid)} = ${pct(now)}`), step(v.price < 100 ? `At the end you get ${us(v.face)} back for the ${us(paid)} you paid, so all in all you earn more than ${pct(now)}.` : `At the end you get only ${us(v.face)} back for the ${us(paid)} you paid, so all in all you earn less than ${pct(now)}.`)],
          'The coupon is on face value. The current yield is the same dollars over what you paid.', `At ${v.price} I pay ${us(paid)} for ${us(v.face)} of bonds. They pay ${us(gets)} a year, so the current yield is ${pct(now)}. That leaves out what I ${v.price < 100 ? 'gain' : 'lose'} at the end, so the yield to maturity is ${v.price < 100 ? 'higher' : 'lower'}.`),
        seconds: 55,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ c: r.int(3, 10) / 100, years: r.pick([3, 4, 5, 6, 8, 10]), price: r.step(76, 115, 1) }), (v) => Math.abs(100 - v.price) >= 4 && whole(((100 - v.price) / v.years) * 10) && v.c * 100 + (100 - v.price) / v.years > 3), y = yieldsOf({ coupon: v.c, years: v.years }, v.price), gain = (100 - v.price) / v.years, year = v.c * 100 + gain, mid = (100 + v.price) / 2, low = v.price < 100, near = Math.abs(y.shortcut - y.toMaturity) < 0.0005;
      return {
        kind: 'number', prompt: `A bond of ${name} pays ${ps(v.c * 100)} a year, has ${v.years} years left and trades at ${ps(v.price)}. What does a buyer earn a year, all in all? Do it the quick way: a year’s gain over the average of what you pay and what you get back. Two tenths of a point either way count.`,
        fields: [
          blank('gain', `${low ? 'Gain' : 'Loss'} a year on the way to $100`, Math.abs(gain), 'ps', { decimals: 2, traps: [trap(Math.abs(100 - v.price), `That is over all ${v.years} years.`)] }),
          blank('yield', 'Yield to maturity, the quick way', y.shortcut, 'pct', { decimals: 1, within: { abs: 0.002 }, traps: [trap(y.current, `That is the current yield. It leaves out that you ${low ? 'gain' : 'lose'} ${ps(Math.abs(100 - v.price))} by the end.`), trap(v.c, 'That is the coupon, and it is on $100.'), trap((v.c * 100 - gain) / mid, `You ${low ? 'pay less than you get back, so that is a gain' : 'pay more than you get back, so that is a loss'}.`)] }),
        ],
        hints: [`You pay ${ps(v.price)} and get $100 back in ${v.years} years. Spread the difference over the years and ${low ? 'add it to' : 'take it off'} the coupon.`, `The average of ${ps(v.price)} and $100 is ${ps(mid)}.`],
        solution: solution(`About ${pct(y.shortcut)}. ${near ? 'The exact answer rounds to the same.' : `Exactly, it is ${pct(y.toMaturity)}.`}`, [step(low ? 'The way up to $100, a little each year.' : 'The way down to $100, a little each year.', `${ps(Math.abs(100 - v.price))} // ${v.years} = ${ps(Math.abs(gain))}`), step(low ? 'Together with the coupon.' : 'The coupon less that.', `${ps(v.c * 100)} ${low ? '+' : '-'} ${ps(Math.abs(gain))} = ${ps(year)}`), step('Over the average of what you pay and what you get back.', `${ps(year)} // ${ps(mid)} = ${pct(y.shortcut)}`), step(`A calculator finds the rate at which every payment together is worth ${ps(v.price)}. It gives ${pct(y.toMaturity)}.`)],
          'Below $100 a bond yields more than its coupon. Above $100 it yields less.', `The coupon is ${ps(v.c * 100)}, and I ${low ? 'gain' : 'lose'} ${ps(Math.abs(gain))} a year on the way to $100. That is ${ps(year)} a year on about ${ps(mid)}, so roughly ${pct(y.shortcut)}. That is the yield to maturity, and it counts on being paid back.`),
        seconds: 85,
      };
    }
    const v = draw(rng, (r) => { const years = r.pick([5, 6, 7, 8]), call = r.pick([1, 2, 3]); return { c: r.int(6, 11) / 100, years, call, at: r.pick([101, 102, 103, 104]), price: r.step(103, 112, 1) }; },
      (v) => { const y = yieldsOf({ coupon: v.c, years: v.years, calls: [{ year: v.call, price: v.at }] }, v.price); const quick = (v.c * 100 + (v.at - v.price) / v.call) / ((v.at + v.price) / 2); return v.price > v.at + 1 && whole(((v.price - 100) / v.years) * 20, ((v.price - v.at) / v.call) * 20) && quick > 0.01 && Math.abs(quick - y.shortcut) > 0.01 && Math.abs(quick - y.toCalls[0].yield) < 0.0025 && (quick < y.shortcut) === (y.toCalls[0].yield < y.toMaturity); });
    const y = yieldsOf({ coupon: v.c, years: v.years, calls: [{ year: v.call, price: v.at }] }, v.price), quick = (v.c * 100 + (v.at - v.price) / v.call) / ((v.at + v.price) / 2), worst = Math.min(quick, y.shortcut), lossEnd = (v.price - 100) / v.years, lossCall = (v.price - v.at) / v.call, c = v.c * 100;
    return {
      kind: 'number', prompt: `A bond of ${name} pays ${ps(c)} a year and trades at ${ps(v.price)}. It falls due in ${v.years} years, and the company may also repay it in ${v.call === 1 ? 'one year' : `${v.call} years`} for ${ps(v.at)}. What does a buyer earn a year in each case, and which one should a careful buyer count on? Use the quick way: a year’s gain over the average of what you pay and what you get back. Two tenths of a point either way count.`,
      fields: [
        blank('end', 'If it runs to the end', y.shortcut, 'pct', { decimals: 1, within: { abs: 0.002 }, traps: [trap(y.current, `That leaves out the ${ps(v.price - 100)} you lose by the end.`), trap(quick, 'That is if the company repays it early.')] }),
        blank('call', 'If the company repays it early', quick, 'pct', { decimals: 1, within: { abs: 0.002 }, traps: [trap((c - (v.price - 100) / v.call) / ((100 + v.price) / 2), `The company pays ${ps(v.at)} then, and not $100.`), trap(y.shortcut, 'That is if it runs to the end.')] }),
        blank('worst', 'Count on', worst, 'pct', { decimals: 1, within: { abs: 0.002 }, traps: [trap(Math.max(quick, y.shortcut), 'The company chooses the day, and it will choose the one that is good for the company. Count on the lower one.')] }),
      ],
      hints: ['Do the same sum twice: once with the years to the end and $100, once with the years to the early date and its price.', `To the end you lose ${ps(lossEnd)} a year on the price. With the early date you lose ${ps(lossCall)} a year.`],
      solution: solution(`${pct(y.shortcut)} to the end and ${pct(quick)} if it is repaid early. Count on ${pct(worst)}.`, [
        step('To the end.', `(${ps(c)} - ${ps(v.price - 100)} // ${v.years}) // ((${ps(v.price)} + $100) // 2) = ${pct(y.shortcut)}`), step(`Repaid after ${v.call === 1 ? 'one year' : `${v.call} years`}.`, `(${ps(c)} - ${ps(v.price - v.at)} // ${v.call}) // ((${ps(v.price)} + ${ps(v.at)}) // 2) = ${pct(quick)}`), step('The lower of the two is the yield to worst. The company decides, so a buyer should not count on more.'),
        step(`A calculator gives ${pct(y.toMaturity)} and ${pct(y.toCalls[0].yield)}.`),
      ], 'When the company may repay early, work out the yield for every date and count on the lowest: the yield to worst.', `If it runs to the end I earn about ${pct(y.shortcut)}. But the company can repay it at ${ps(v.at)} in ${v.call === 1 ? 'a year' : `${v.call} years`}, and then I earn about ${pct(quick)}. It pays ${pct(v.c)} on a bond that the market would lend at less, so it has every reason to do that. I would count on ${pct(worst)}.`),
      seconds: 170,
    };
  }),

  drill('mkts.bonds/par', 'Above, at or below $100?', [1], (rng) => {
    const name = companyName(rng), cards = offers(rng).map(([text, bin, why]) => ({ text: String(text), bin, why }));
    return {
      kind: 'sort', prompt: `Six bonds of companies like ${name}, each with ten years left. Would you pay more than $100, exactly $100, or less?`,
      bins: [{ id: 'above', label: 'More than $100' }, { id: 'at', label: 'Exactly $100' }, { id: 'below', label: 'Less than $100' }], cards,
      hints: ['Compare what the bond pays with what a new one pays.', 'If it pays more than a new one, people will bid for it.'],
      solution: solution('Pays more than new ones: above $100. Pays the same: $100. Pays less: below.', cardSteps(cards), 'Coupon above the yield: a premium. Coupon below the yield: a discount.', 'I compare the coupon with what new bonds pay. If mine pays more, it sells at a premium, and if it pays less, at a discount. The price moves until a buyer earns the same on either one.'),
      seconds: 40,
    };
  }),

  drill('mkts.bonds/spread', 'What is the extra yield for?', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const v = draw(rng, (r) => ({ treasury: r.step(3, 5, 0.25) / 100, spread: r.pick([1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6]) / 100, fail: r.pick([0.5, 1, 1.5, 2, 2.5, 3, 4, 5]) / 100, back: r.pick([0.3, 0.4, 0.5, 0.6, 0.7]) }), (v) => { const loss = v.fail * (1 - v.back); return loss <= v.spread - 0.004 && loss >= 0.2 * v.spread && whole(loss * 1e4); }), s = creditSpread({ yield: v.treasury + v.spread, treasury: v.treasury, defaults: v.fail, recovery: v.back });
      return {
        kind: 'number', prompt: `Bonds of ${name} yield ${fine(v.treasury + v.spread)}. Treasury bonds of the same length yield ${fine(v.treasury)}. About ${fine(v.fail)} of companies like this one default in a year, and lenders then get back ${pct(v.back)} of their money. What does the extra yield pay for?`,
        fields: [
          blank('spread', 'Credit spread', s.spread, 'pct', { decimals: 2, within: { abs: 0.0002 } }),
          blank('loss', 'Average loss in a year', s.expected, 'pct', { decimals: 2, within: { abs: 0.0002 }, traps: [trap(v.fail, 'Lenders get a part of their money back when a company defaults.'), trap(v.fail * v.back, 'That uses what they get back. Use what they lose.')] }),
          blank('rest', 'Left for taking the risk', s.rest, 'pct', { decimals: 2, within: { abs: 0.0002 }, traps: [trap(v.spread - v.fail, 'Lenders lose only a part when a company defaults.'), trap(s.spread, 'A part of the spread covers the losses.')] }),
        ],
        hints: ['The spread is the difference between the two yields. One part of it covers what lenders lose on average.', `${fine(v.fail)} of them default, and then lenders lose ${pct(1 - v.back)}.`],
        solution: solution(`The spread is ${points(s.spread)}. ${fine(s.expected)} covers the average loss and ${fine(s.rest)} pays for the risk.`, [step('The spread.', `${fine(v.treasury + v.spread)} - ${fine(v.treasury)} = ${fine(s.spread)}`), step('The average loss: how often, times how much.', `${fine(v.fail)} * (1 - ${pct(v.back)}) = ${fine(s.expected)}`), step('What is left pays for not knowing when the losses come, and for a bond that is harder to sell.', `${fine(s.spread)} - ${fine(s.expected)} = ${fine(s.rest)}`)],
          'Average loss = chance of default times the part that is lost. The spread has to pay for that and for the worry.', `The spread is ${points(s.spread)}. If ${fine(v.fail)} default and lenders lose ${pct(1 - v.back)} each time, that is ${fine(s.expected)} a year. The other ${fine(s.rest)} pays for the fact that defaults come all at once, in bad years, and that the bond is harder to sell than a Treasury.`),
        seconds: 75,
      };
    }
    const v = draw(rng, (r) => ({ treasury: r.step(3, 5, 0.5) / 100, spread: r.pick([2, 3, 4, 4.5, 5, 6]) / 100, back: r.pick([0.25, 0.4, 0.5, 0.6]), bad: r.pick([4, 5, 6, 8, 10, 12, 15]) / 100 }), (v) => { const lose = 1 - v.back; return whole((v.spread / lose) * 1000, v.bad * lose * 1000) && Math.abs(v.bad - v.spread / lose) > 0.004 && v.bad > 0.5 * (v.spread / lose) && v.bad < 2.5 * (v.spread / lose); }), lose = 1 - v.back, y = v.treasury + v.spread, even = v.spread / lose, earned = y - v.bad * lose, ahead = earned - v.treasury;
    return {
      kind: 'number', prompt: `A fund owns hundreds of high-yield bonds that yield ${fine(y)} together. Treasury bonds yield ${fine(v.treasury)}. When a company defaults, lenders get back ${pct(v.back)} of their money. In the last recession ${fine(v.bad)} of such companies defaulted within a year. How many can default before Treasury bonds would have been better, and what would the fund earn in a year like the last recession? Leave out changes in price.`,
      fields: [
        blank('even', 'Defaults in a year that use up the spread', even, 'pct', { decimals: 1, within: { abs: 0.0006 }, traps: [trap(v.spread, 'Lenders do not lose everything when a company defaults, so more of them can fail.'), trap(y / lose, 'That uses up the whole yield. Treasury bonds pay something as well.'), trap(v.spread * lose, 'You multiplied by the part that is lost. Divide by it.')] }),
        blank('earned', 'Earned in a year like the last recession', earned, 'pct', { decimals: 1, within: { abs: 0.0006 }, traps: [trap(y - v.bad, 'Lenders get a part of their money back.'), trap(v.spread - v.bad * lose, 'That is compared with Treasury bonds. The question is what the fund earns.')] }),
      ],
      hints: [`Each 1% of companies that default costs the fund ${fine(0.01 * lose)}.`, `The spread is ${fine(v.spread)}. How many times does ${pct(lose)} go into that?`],
      solution: solution(`${pct(even)} can default. In a year like the last recession the fund earns ${fine(earned)}, ${ahead > 0 ? 'still more than' : 'less than'} the ${fine(v.treasury)} on Treasury bonds.`, [step('What the fund earns on top.', `${fine(y)} - ${fine(v.treasury)} = ${fine(v.spread)}`), step('Lenders lose this part each time.', `1 - ${pct(v.back)} = ${pct(lose)}`), step('Defaults that use up the spread.', `${fine(v.spread)} // ${pct(lose)} = ${pct(even)}`), step('In a year like the last recession.', `${fine(y)} - ${fine(v.bad)} * ${pct(lose)} = ${fine(earned)}`)],
        'Divide the spread by the part that is lost. That is how many defaults a year the spread can pay for.', `The spread is ${fine(v.spread)}, and a default costs ${pct(lose)} of the money. So about ${pct(even)} a year can fail before I would rather have owned Treasuries. In the last recession it was ${fine(v.bad)}, which would leave ${fine(earned)}. ${ahead > 0 ? 'I would still be ahead, but prices would have dropped a lot on the way.' : 'So one bad year costs more than the spread, and the good years have to make up for it.'}`),
      seconds: 130,
    };
  }),

  drill('mkts.bonds/order', 'Which bond falls furthest?', [1, 2], (rng, level) => {
    const chosen = draw(rng, (r) => r.some(level === 1 ? EASY : TRICKY, level === 1 ? 4 : 5).sort((p, q) => fall(q) - fall(p)), (xs) => xs.every((x, i) => i === 0 || fall(xs[i - 1]) - fall(x) >= 0.007)), name = companyName(rng);
    return {
      kind: 'order', prompt: `A pension plan for the workers of ${name} owns these ${level === 1 ? 'four' : 'five'} bonds, and each yields 5% today. Yields go to 6%. Put them in order, from the one that falls least to the one that falls most.`,
      items: chosen.map((x) => x.text), first: 'Falls least', last: 'Falls most',
      hints: ['How long does the owner wait for the money, on average?', level === 1 ? 'The longer it runs, the further it falls. A bond that pays nothing on the way makes its owner wait the longest.' : `A big coupon brings some of the money back sooner.${chosen[0].coupon < 0 ? ' A rate that follows the market is never out of date.' : ''}`],
      solution: solution('The longer you wait for your money, the further the price falls.', [step('What each of them does when yields go from 5% to 6%.', undefined, { type: 'table', head: ['Bond', 'Change in price'], rows: chosen.map((x) => [x.text, x.coupon < 0 ? 'About 0%' : pct(fall(x))]) }), step(level === 1 ? 'The new rate matters for every year that is still to come.' : 'With the same number of years left, the bond with the smaller coupon falls further, because more of its money comes at the end.')],
        'Longer means further. With the same length, a smaller coupon means further.', `I ask how long I wait for my money. ${list(chosen.slice(-1).map((x) => `“${x.text}”`))} falls most, about ${pct(Math.abs(fall(chosen[chosen.length - 1])), 0)}, because its owner waits the longest. ${chosen[0].coupon < 0 ? 'The one that follows the market hardly moves, because its interest goes up as well.' : Math.abs(fall(chosen[0])) < 0.03 ? 'The shortest one hardly moves, because the money is back soon and can earn the new rate.' : `“${chosen[0].text}” falls least, because its money comes back soonest.`}`),
      seconds: level === 1 ? 40 : 55,
    };
  }),

  drill('mkts.bonds/year', 'What did you earn this year?', [2, 3], (rng, level) => {
    const name = companyName(rng);
    const v = draw(rng, (r) => ({ c: r.int(3, 9), dur: r.pick([2, 2.5, 3, 4, 5, 6, 7, 8, 9, 10]), change: r.pick([0.005, 0.01, 0.015, 0.02]) * (level === 2 ? r.pick([1, 1, -1]) : 1) }), (v) => whole(v.dur * v.change * 1000) && Math.abs(v.c / 100 - v.dur * v.change) > 0.004 && (level === 2 || whole((v.c / v.dur) * 100)) && v.dur * Math.abs(v.change) < 0.16);
    const shift = -v.dur * v.change, now = 100 * (1 + shift), all = v.c / 100 + shift, up = v.change > 0, even = v.c / v.dur / 100, ok = all > 0;
    if (level === 2) return {
      kind: 'number', prompt: `A year ago you bought a bond of ${name} for $100. It has paid you ${ps(v.c)}. Similar bonds now yield ${move(v.change)} ${up ? 'more' : 'less'} than they did, and your bond has a duration of ${v.dur}. About what is it worth now, and what have you earned in the year? Put a minus in front of a loss.`,
      fields: [
        blank('now', 'Price now, about', now, 'ps', { decimals: 1, within: { abs: 0.06 }, traps: [trap(100 * (1 - shift), 'The size is right and the direction is wrong. Prices go the other way from yields.'), trap(100 - v.dur * Math.sign(v.change), 'That is for a full point.')] }),
        blank('all', 'Earned in the year', all, 'pct', { decimals: 1, within: { abs: 0.0006 }, traps: [trap(shift, `You also got ${ps(v.c)} of interest.`), trap(v.c / 100, 'That is the coupon alone. The price moved as well.'), trap(v.c / 100 - shift, 'The price went the other way.')] }),
      ],
      hints: ['Two things came in or went out: the coupon, and the change in the price.', `The price moved by about ${v.dur} times ${fine(Math.abs(v.change))}.`],
      solution: solution(`It is worth about ${ps(now)}, and you ${ok ? 'earned' : 'lost'} ${fine(Math.abs(all))}.`, [step(`Yields went ${up ? 'up, so the price fell' : 'down, so the price rose'}.`, `${v.dur} * ${fine(Math.abs(v.change))} = ${fine(Math.abs(shift))}`), step('The price now.', `$100 ${up ? '-' : '+'} ${ps(Math.abs(shift) * 100)} = ${ps(now)}`), step('Add the coupon.', `${v.c}% ${up ? '-' : '+'} ${fine(Math.abs(shift))} = ${fine(all)}`)],
        'What a bond earned in a year is its coupon plus the change in its price.', `The coupon brought ${v.c}%. Yields are ${move(v.change)} ${up ? 'higher' : 'lower'}, and with a duration of ${v.dur} that moved the price by about ${fine(Math.abs(shift))} the other way. So ${ok ? `I earned about ${fine(all)}` : `I lost about ${fine(-all)}`}. I would only see that in cash if I sold today.`),
      seconds: 75,
    };
    return {
      kind: 'number', prompt: `A client buys a bond of ${name} at $100. It pays ${v.c}% a year, and a year from now its duration will be ${v.dur}. If yields rise by ${move(v.change)}, what does the client earn in the first year? And how far can yields rise before the year ends in a loss? Put a minus in front of a loss.`,
      fields: [
        blank('all', `Earned if yields rise by ${move(v.change)}`, all, 'pct', { decimals: 1, within: { abs: 0.0006 }, traps: [trap(shift, `The client also gets ${v.c}% of interest.`), trap(v.c / 100 - shift, 'Yields rise, so the price falls.')] }),
        blank('even', 'Rise that uses up the whole coupon', even, 'pct', { decimals: 2, within: { abs: 0.0002 }, traps: [trap(v.dur / v.c / 100, 'You divided the wrong way around. Ask how often the duration goes into the coupon.'), trap(v.c / 100, 'If yields rose that much, the price would fall by that times the duration.')] }),
      ],
      hints: ['Each point that yields rise takes the duration, in percent, off the price.', `The coupon is ${v.c}%, and one point costs ${v.dur}%.`],
      solution: solution(`The client ${ok ? 'earns' : 'loses'} ${fine(Math.abs(all))}. A rise of ${move(even)} uses up the whole coupon.`, [step('What the price loses.', `${v.dur} * ${fine(v.change)} = ${fine(-shift)}`), step('The coupon less that.', `${v.c}% - ${fine(-shift)} = ${fine(all)}`), step('How far yields can rise until the two are the same.', `${v.c}% // ${v.dur} = ${fine(even)}`)],
        'Coupon divided by duration is how far yields can rise before a year ends in a loss.', `The coupon is ${v.c}%, and with a duration of ${v.dur} each point costs ${v.dur}%. So yields can rise by ${move(even)} before the client loses money in the first year. ${even >= 0.01 ? 'That is a decent cushion.' : 'That is a thin cushion, because yields can move that far in a few weeks.'} After ${move(v.change)} the year ends at ${ok ? 'plus' : 'minus'} ${fine(Math.abs(all))}.`),
      seconds: 90,
    };
  }),
];
