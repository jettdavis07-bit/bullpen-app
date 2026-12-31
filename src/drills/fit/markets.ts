/** Pitching a stock: the order of a pitch, what a share is worth if it goes well and if it goes badly, the risk that belongs to this company, the number beside the headline, and the pitch out loud. */
import { roundTo } from '~/core/num';
import { land } from '~/finance/bridge';
import { readSpread } from '~/finance/takeover';
import { drill, fact, facts, pct, ps, solution, step, trap, type Block, type Draft, type Drill, type Rng } from '~/drills/kit';
import { blank, cardSteps, deal, draw, mx, notes, student, usd, whole, type Card } from './_kit';

/** Seven listed companies that do not exist. `thought` is what people see, `truth` what they miss, `like` whom it should be compared with, `risk` what would prove the pitch wrong. */
interface Idea { it: string; does: string; thought: string; truth: string; like: string; risk: string }
const IDEAS: Idea[] = [
  { it: 'the ice cream company', does: 'makes ice cream, for stands at the beach and for grocery stores', thought: 'People think that it lives on hot summers', truth: '60% of its sales are tubs that grocery stores sell all year', like: 'other makers of packaged food', risk: 'one of the large grocery chains putting its own brand on that shelf' },
  { it: 'the school photo company', does: 'takes the class photos at schools in forty states', thought: 'People think that phones have made it useless', truth: 'nine out of ten schools renew every year, because the same photos go on their ID cards', like: 'other companies with yearly contracts', risk: 'a few large school districts leaving in the same year' },
  { it: 'the portable toilet company', does: 'rents out portable toilets', thought: 'People think of concerts and weddings', truth: 'two thirds of them stand on building sites, on contracts that run for months', like: 'companies that rent out equipment', risk: 'a year with far fewer building sites' },
  { it: 'the hospital bed company', does: 'makes beds for hospitals', thought: 'People compare it with furniture makers', truth: 'half of its profit comes from parts and repairs, and those come in every year', like: 'other companies that service medical equipment', risk: 'hospitals repairing the beds themselves' },
  { it: 'the laundromat company', does: 'runs laundromats in thirty states', thought: 'People think that everybody has a washing machine by now', truth: 'in the towns where it works, more than half of the people rent, and few of those apartments have room for one', like: 'other companies with many small regular customers', risk: 'landlords putting machines into their basements' },
  { it: 'the label company', does: 'prints the labels on medicine bottles', thought: 'People treat it as a printer, and printing is shrinking', truth: 'a new label has to be checked and approved, so its customers hardly ever change printers', like: 'other suppliers of drug companies', risk: 'its largest customer, with 30% of sales, printing its own' },
  { it: 'the fire extinguisher company', does: 'sells fire extinguishers and checks them', thought: 'People think that it sells red cans, once', truth: 'most of its profit comes from the yearly check, which its customers need in good years and bad', like: 'other companies that do regular inspections', risk: 'a competitor doing the same check for half the price' },
];
const Up = (s: string): string => s[0].toUpperCase() + s.slice(1);
/** The share price in halves and quarters, or at least in whole cents. */
const cents = (x: number): boolean => whole(roundTo(x * 100, 6));
const share = (ev: number, debt: number, shares: number): number => land(ev, { debt }).equity / shares;

/** A company with a price today, one at the multiple it deserves, and one after a bad year. Prices land on a quarter of a dollar or close to it. `worthIt`: at least as much to make as to lose, for a pitch that says buy. */
function stock(rng: Rng, worthIt = false) {
  return draw(rng, (r) => {
    const ebitda = r.step(20, 200, 10), now = r.int(7, 10), fair = now + r.int(1, 3), debt = r.step(50, 500, 50), shares = r.pick([10, 16, 20, 25, 40, 50, 80]), fall = r.pick([0.1, 0.15, 0.2]);
    return { ebitda, now, fair, debt, shares, fall, price: share(ebitda * now, debt, shares), good: share(ebitda * fair, debt, shares), bad: share(ebitda * (1 - fall) * now, debt, shares) };
  }, (s) => whole(s.price * 4) && whole(s.good * 4) && cents(s.bad) && s.price >= 8 && s.price <= 70 && s.debt / s.ebitda <= 4 && s.debt / s.ebitda >= 0.5 && s.good / s.price <= 1.65 && s.bad / s.price >= 0.55 && (!worthIt || s.good - s.price >= s.price - s.bad));
}
const book = (s: ReturnType<typeof stock>): Block => facts([fact('Share price today', ps(s.price)), fact('EBITDA', usd(s.ebitda)), fact('Net debt', usd(s.debt)), fact('Shares', `${s.shares} million`)]);

/** What each company could say of itself, and what nobody else has to fear. */
const ANYONE: Card[] = [
  ['There could be a recession', 'any', 'Every company can say that. What would a recession do to this one first?'],
  ['Competition could get tougher', 'any', 'From whom, and what would they do better? With an answer to that it becomes a real risk.'],
  ['The whole stock market could fall', 'any', 'Then every stock falls. It says nothing about this one.'],
  ['Costs could go up', 'any', 'Which cost? Name the one that counts most here.'],
  ['Taxes on profits could rise', 'any', 'Every company with a profit would pay them.'],
  ['The management could make mistakes', 'any', 'True of anybody. Which decision is coming up?'],
  ['Something unexpected could happen', 'any', 'It always can. They asked what you expect to go wrong.'],
  ['Customers could spend less', 'any', 'Whose customers wouldn’t? Say what they would give up first.'],
];
const RISKS: { what: string; own: [text: string, why: string][] }[] = [
  { what: 'an ice cream company', own: [['A cold, wet July', 'Hot days sell ice cream. The company next door may not even notice the weather.'], ['A grocery chain selling its own brand from the same freezer', 'The freezer is only so large. Every tub of theirs takes the place of one of yours.'], ['Milk getting twice as expensive', 'Ice cream is made of milk and cream. Few companies would feel it like this one.']] },
  { what: 'a chain of car washes with monthly passes', own: [['Members coming twice as often for the same price', 'More soap and water, and no more money. It follows from how the passes work.'], ['A dry summer in which the town limits water', 'Without water there is no business at all.'], ['Gas stations giving away a wash with a full tank', 'It is the same service, for nothing, across the street.']] },
  { what: 'a publisher of school books', own: [['A large state choosing another publisher for eight years', 'One decision, and the door is shut for a long time. Few companies sell like that.'], ['Schools handing out tablets with free lessons on them', 'It replaces the product itself.'], ['Two states putting off new books by a year', 'Schools buy new books only every few years, so a delay in two states is a hole in the sales.']] },
  { what: 'a company that rents out wedding halls', own: [['A rule that music has to stop at ten', 'Many couples want to dance past ten, and they would book another hall.'], ['Young couples choosing small parties at home', 'The hall is the product, and it only pays when it is full.'], ['Three rainy Saturdays in June', 'A few Saturdays make the year. A company that sells every day would not feel three.']] },
  { what: 'a maker of hearing aids', own: [['Ordinary earphones doing the same job for a tenth of the price', 'It goes for the reason why people pay so much.'], ['Insurers paying for a new pair every six years instead of every four', 'It cuts a third of the orders with one letter.'], ['A fault in the one battery that all its models use', 'All of its products would be hit at once.']] },
  { what: 'a company that owns one toll road', own: [['A free road opening next to it', 'It has one road. A company with twenty would lose a little, and this one could lose half.'], ['The state freezing the toll for ten years', 'The toll is its only price, and somebody else sets it.'], ['The largest employer at the end of the road closing', 'Those cars were most of its mornings.']] },
  { what: 'a grower of Christmas trees', own: [['One dry summer that kills the young trees', 'A tree takes years to grow, so the hole shows up years later.'], ['Snowstorms on the first two weekends of December', 'Nearly all of the year is sold in a few weekends.'], ['Plastic trees that nobody can tell from real ones', 'It goes for the only thing that the company sells.']] },
  { what: 'a company that cleans office buildings', own: [['People working from home on Mondays and Fridays', 'Two days in five that nobody has to clean up after.'], ['Its two largest customers hiring their own cleaners', 'It is easy to do, and two contracts are a large part of the sales.'], ['Machines that wash the floors at night by themselves', 'They do the hours that customers pay it for.']] },
];

/** A flattering headline and the number beside it, with everything needed to work the second one out. */
type Beside = { id: string; make: (rng: Rng, name: string) => Draft };
const BESIDE: Beside[] = [
  {
    id: 'sites',
    make: (rng, name) => {
      const site = rng.pick([['gyms', 'gym'], ['bakeries', 'bakery'], ['car washes', 'car wash'], ['clinics', 'clinic'], ['shoe stores', 'shoe store']]);
      const d = draw(rng, (r) => ({ n0: r.step(50, 200, 10), n1: r.step(60, 280, 10), each: r.pick([1, 1.2, 1.5, 2, 2.5]), less: r.pick([0.04, 0.05, 0.08, 0.1, 0.12]) }), (x) => { const s0 = x.n0 * x.each, s1 = x.n1 * x.each * (1 - x.less), up = s1 / s0 - 1, more = x.n1 / x.n0 - 1; return whole(s0) && whole(s1) && up >= 0.08 && up <= 0.4 && whole(roundTo(up * 1000, 6)) && whole(roundTo(more * 1000, 6)); });
      const s0 = d.n0 * d.each, s1 = d.n1 * d.each * (1 - d.less), up = s1 / s0 - 1, more = d.n1 / d.n0 - 1;
      return {
        kind: 'number', prompt: `“${Up(site[0])}: sales up ${pct(up)}!” ${name} wants to know what is behind that headline. How many more ${site[0]} are there than a year ago, in percent, and how did the sales of one ${site[1]} change?`,
        show: [{ type: 'table', head: ['', 'Last year', 'This year'], rows: [['Sales', usd(s0), usd(s1)], [`Number of ${site[0]}`, `${d.n0}`, `${d.n1}`]] }],
        fields: [
          blank('more', `More ${site[0]} than last year`, more, 'pct', { decimals: 1, traps: [trap(d.n0 / d.n1, 'That is last year as a part of this year. Take the new ones over last year’s.')] }),
          blank('each', `Change in sales of one ${site[1]}`, -d.less, 'pct', { decimals: 1, traps: [trap(d.less, 'Each one sells less than before, so it is a minus.'), trap(up - more, 'Close, and too simple. Divide the sales by the number of sites in both years, and compare.')] }),
        ],
        hints: [`Work out the sales of one ${site[1]} in each year first.`, `Last year it was ${usd(s0)} over ${d.n0}, which is ${usd(d.each)}.`],
        solution: solution(`There are ${pct(more)} more of them, and each sells ${pct(d.less)} less.`, [
          step('How many more.', `${d.n1} // ${d.n0} - 1 = ${pct(more)}`), step(`Sales of one ${site[1]} last year.`, `${usd(s0)} // ${d.n0} = ${usd(d.each)}`), step('And this year.', `${usd(s1)} // ${d.n1} = ${usd(roundTo(d.each * (1 - d.less), 4))}`), step(`Each one brings in ${pct(d.less)} less than before.`),
        ], 'When sales grow, ask whether there is more of the company or more per site.', `Sales are up ${pct(up)}, but it has ${pct(more)} more ${site[0]}. So each one is selling about ${pct(d.less)} less. New ones need time to fill up, so I’d look at the ones that were open in both years before I made up my mind.`),
        seconds: 90,
      };
    },
  },
  {
    id: 'once',
    make: (rng, name) => {
      const d = draw(rng, (r) => ({ eps: r.pick([2, 2.5, 3, 4, 5]), pe: r.int(5, 8), part: r.pick([0.25, 0.4, 0.5, 0.6]) }), (x) => whole(roundTo((x.pe / (1 - x.part)) * 10, 6)) && whole(roundTo(x.eps * (1 - x.part) * 100, 6)));
      const price = d.eps * d.pe, once = d.eps * d.part, usual = d.eps - once, real = price / usual, sold = rng.pick(['a building', 'its old headquarters', 'a piece of land', 'a small division']);
      return {
        kind: 'number', prompt: `“Cheap at ${d.pe} times earnings!” The shares cost ${ps(price)}, and the company earned ${ps(d.eps)} for each of them. ${name} reads on and finds that ${ps(once)} of it came from selling ${sold}. What did it earn for each share without that? And how many times those earnings do the shares cost?`,
        fields: [
          blank('usual', 'Earnings without the sale, a share', usual, 'ps', { decimals: 2, traps: [trap(once, 'That is what the sale brought.'), trap(d.eps + once, 'Take it off. It is already in the earnings.')] }),
          blank('real', 'Price as a multiple of those', real, 'x', { decimals: 1, traps: [trap(d.pe, 'That is the headline. Use the earnings without the sale.'), trap(price / once, 'That is the price over what the sale brought.')] }),
        ],
        hints: ['It can sell the same thing only once.', `Take ${ps(once)} off ${ps(d.eps)}, and divide the price by what is left.`],
        solution: solution(`It earned ${ps(usual)} without the sale, so the shares cost ${mx(real)} that.`, [
          step('What will be there next year as well.', `${ps(d.eps)} - ${ps(once)} = ${ps(usual)}`), step('The price over that.', `${ps(price)} // ${ps(usual)} = ${mx(real)}`), step(`The headline has ${d.pe} times. ${pct(d.part)} of the profit was a one-time sale.`),
        ], 'Before you call a stock cheap, ask whether the profit will come again next year.', `It looks cheap at ${d.pe} times earnings. But ${pct(d.part)} of that profit came from selling ${sold}, and it can only do that once. Without it, the shares cost ${roundTo(real, 1)} times what it earns.`),
        seconds: 75,
      };
    },
  },
  {
    id: 'prices',
    make: (rng, name) => {
      const good = rng.pick([['paint', 'cans'], ['coffee', 'bags'], ['dog food', 'bags'], ['cereal', 'boxes'], ['soap', 'bottles']]);
      const d = draw(rng, (r) => ({ p0: r.pick([4, 5, 8, 10, 12, 20, 25]), rise: r.pick([0.05, 0.06, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25]), n0: r.step(10, 80, 5), drop: r.pick([0.02, 0.04, 0.05, 0.08, 0.1]) }), (x) => { const s0 = x.p0 * x.n0, s1 = s0 * (1 + x.rise) * (1 - x.drop), up = s1 / s0 - 1; return cents(x.p0 * (1 + x.rise)) && whole(roundTo(s1 * 10, 6)) && up >= 0.02 && whole(roundTo(up * 1000, 6)); });
      const p1 = d.p0 * (1 + d.rise), n1 = d.n0 * (1 - d.drop), s0 = d.p0 * d.n0, s1 = p1 * n1, up = s1 / s0 - 1;
      return {
        kind: 'number', prompt: `“Sales of ${good[0]} up ${pct(up)}!” ${name} looks up what one of the ${good[1]} costs. How many did the company sell this year, and how did that number change?`,
        show: [{ type: 'table', head: ['', 'Last year', 'This year'], rows: [['Sales', usd(s0), usd(s1)], ['Average price', ps(d.p0), ps(p1)], [`${Up(good[1])} sold`, `${d.n0} million`, '?']] }],
        fields: [
          blank('sold', `${Up(good[1])} sold this year, in millions`, n1, 'num', { decimals: [0, 1, 2].find((k) => whole(roundTo(n1 * 10 ** k, 6))), traps: [trap(s1 / d.p0, 'That is at last year’s price.')] }),
          blank('change', 'Change on last year', -d.drop, 'pct', { decimals: 1, traps: [trap(d.drop, 'It sold fewer, so it is a minus.'), trap(up - d.rise, 'Close, and too simple. Divide this year’s number by last year’s.')] }),
        ],
        hints: ['Sales are the price times the number sold.', `Divide ${usd(s1)} by ${ps(p1)}.`],
        solution: solution(`It sold ${roundTo(n1, 2)} million, which is ${pct(d.drop)} fewer than last year.`, [
          step('How many it sold this year.', `${usd(s1)} // ${ps(p1)} = ${roundTo(n1, 2)}m`), step('Against last year.', `${roundTo(n1, 2)} // ${d.n0} - 1 = ${pct(-d.drop)}`), step(`The price went up by ${pct(d.rise)}, and that hid it.`),
        ], 'Sales are price times number. When they grow, ask which of the two did it.', `Sales are up ${pct(up)}, but the price went up ${pct(d.rise)}. So it sold ${pct(d.drop)} fewer ${good[1]}. That can go on for a while, and then the next price increase is one too many. I’d want to know who is buying less.`),
        seconds: 90,
      };
    },
  },
];

export const drills: Drill[] = [
  drill('fit.markets/order', 'A pitch in five sentences', [1], (rng) => {
    const s = stock(rng), i = rng.pick(IDEAS), name = student(rng);
    return {
      kind: 'order', prompt: `“Pitch me a stock.” ${name} has a made-up one: ${i.it}, at ${ps(s.price)} a share. Put the five sentences in the order in which ${name} should say them.`,
      items: [
        `I’d buy ${i.it} at ${ps(s.price)}, and I think it’s worth about ${ps(s.good)}.`, `It ${i.does}.`, `${i.thought}, but ${i.truth}.`,
        `That makes it more like ${i.like}, and at their ${s.fair} times EBITDA, against its ${s.now} today, I come to ${ps(s.good)}.`, `What would prove me wrong is ${i.risk}.`,
      ],
      hints: ['They want to know at once whether you would buy, at what price, and what it is worth.', '“It” needs a company in front of it, and “that makes it” needs a reason.'],
      solution: solution('Buy or sell with two prices, what it does, what people miss, the math, and what would prove you wrong.', [
        step('**Buy or sell, the price today, and what it is worth.** Now they know what they are listening for.'), step('**What the company does,** in one sentence.'), step('**What people get wrong about it.** Without this part it is only a good company.'), step('**The math** that takes you to your number.'), step('**What would prove you wrong.** If you don’t say it, they will ask.'),
      ], 'The answer first, then the reason, then the math, then the risk.', 'I say the two prices first. If I start with the history of the company, they wait a minute to find out whether I’d buy it.'),
      seconds: 60,
    };
  }),

  drill('fit.markets/pitch', 'What is a share worth?', [1, 2, 3], (rng, level) => {
    const s = stock(rng), i = rng.pick(IDEAS), name = student(rng), up = s.good / s.price - 1;
    if (level === 1) {
      const ev = s.ebitda * s.fair, equity = ev - s.debt;
      return {
        kind: 'number', prompt: `${name} would buy ${i.it}, because it trades at ${s.now} times EBITDA and companies like it get ${s.fair} times. At ${s.fair} times, what is left for the shareholders, what is one share worth, and how much is that above today’s price?`, show: [book(s)],
        fields: [
          blank('equity', 'Left for the shareholders', equity, 'usdm', { traps: [trap(ev, `The lenders are paid first. Take off the ${usd(s.debt)}.`), trap(ev + s.debt, 'Take the debt off. It belongs to the lenders.')] }),
          blank('worth', 'Worth of one share', s.good, 'ps', { decimals: 2, traps: [trap(ev / s.shares, 'That still has the lenders’ part in it.')] }),
          blank('gain', 'Above today’s price', up, 'pct', { decimals: 1, traps: [trap(1 - s.price / s.good, 'Divide by today’s price, because that is what you pay.'), trap(s.fair / s.now - 1, 'That is how much the multiple goes up. The debt stays the same, so the shares go up by more.')] }),
        ],
        hints: [`${s.fair} times ${usd(s.ebitda)} is what the whole company is worth. The lenders come first.`, `Divide what is left by ${s.shares} million shares.`],
        solution: solution(`${usd(equity)} is left, or ${ps(s.good)} a share. That is ${pct(roundTo(up, 3))} above ${ps(s.price)}.`, [
          step('The whole company.', `${s.fair} * ${usd(s.ebitda)} = ${usd(ev)}`), step('The lenders are paid first.', `${usd(ev)} - ${usd(s.debt)} = ${usd(equity)}`), step('For one share.', `${usd(equity)} // ${s.shares}m = ${ps(s.good)}`), step('Against today.', `${ps(s.good)} // ${ps(s.price)} - 1 = ${pct(roundTo(up, 3))}`),
        ], 'Multiple times EBITDA, less net debt, divided by the shares.', `I’d buy it at ${ps(s.price)}, and I think it’s worth ${ps(s.good)}. It trades at ${s.now} times EBITDA. At the ${s.fair} times that companies like it get, less ${usd(s.debt)} of debt, that’s what each share comes to.`),
        seconds: 90,
      };
    }
    const spread = readSpread({ offer: s.good, now: s.price, back: s.bad }), low = s.ebitda * (1 - s.fall);
    if (level === 2) return {
      kind: 'number', prompt: `“Now argue against your own pitch.” ${name} would buy ${i.it} at ${ps(s.price)}. If it goes well, it gets ${s.fair} times EBITDA. If it goes badly, EBITDA falls by ${pct(s.fall)} and it stays at ${s.now} times. What is a share worth in each case, and how many dollars can you gain for each dollar you can lose?`, show: [book(s)],
      fields: [
        blank('good', 'A share if it goes well', s.good, 'ps', { decimals: 2, traps: [trap((s.ebitda * s.fair) / s.shares, 'Take off the net debt before you divide.')] }),
        blank('bad', 'A share if it goes badly', s.bad, 'ps', { decimals: 2, traps: [trap((low * s.now) / s.shares, 'Take off the net debt before you divide.'), trap(s.price * (1 - s.fall), 'The debt does not shrink with EBITDA, so the shares fall by more.')] }),
        blank('ratio', 'Gain for each $1 of loss', spread.gain / spread.loss, 'usd', { decimals: 2, traps: [trap(spread.loss / spread.gain, 'That is the loss for each dollar of gain. Turn it around.'), trap(s.good / s.bad, 'Compare how far each one is from today’s price.')] }),
      ],
      hints: [`In the bad case EBITDA is ${usd(low)}. The net debt is ${usd(s.debt)} in both cases.`, `Then compare both with ${ps(s.price)}.`],
      solution: solution(`${ps(s.good)} if it goes well and ${ps(s.bad)} if it goes badly. That is ${ps(spread.gain / spread.loss)} of gain for each dollar of loss.`, [
        step('If it goes well.', `(${s.fair} * ${usd(s.ebitda)} - ${usd(s.debt)}) // ${s.shares}m = ${ps(s.good)}`), step('If it goes badly.', `(${s.now} * ${usd(low)} - ${usd(s.debt)}) // ${s.shares}m = ${ps(s.bad)}`),
        step('The gain and the loss, from today’s price.', `${ps(s.good)} - ${ps(s.price)} = ${ps(spread.gain)}, ${ps(s.price)} - ${ps(s.bad)} = ${ps(spread.loss)}`), step('One against the other.', `${ps(spread.gain)} // ${ps(spread.loss)} = ${ps(spread.gain / spread.loss)}`),
      ], 'Give both prices: where it goes if you are right, and where it goes if you are wrong.', `If I’m right it’s worth ${ps(s.good)}, and if I’m wrong it’s more like ${ps(s.bad)}. So I risk ${ps(spread.loss)} to make ${ps(spread.gain)}. ${spread.gain / spread.loss >= 2 ? 'That’s good, if I have the chances right.' : spread.gain / spread.loss >= 1 ? 'That’s all right, and no better than that.' : 'Put like that, I’d wait for a lower price.'} The bad case comes from ${i.risk}.`),
      seconds: 130,
    };
    return {
      kind: 'number', prompt: `${name} would buy ${i.it} at ${ps(s.price)}. If it goes well, a share is worth ${ps(s.good)}, and if it goes badly, ${ps(s.bad)}. Suppose that it is always one or the other. What can ${name} gain on a share, what can ${name} lose, and how likely does the good case have to be just to come out even? You may need a calculator.`,
      fields: [
        blank('gain', 'Gain on a share', spread.gain, 'ps', { decimals: 2 }), blank('loss', 'Loss on a share', spread.loss, 'ps', { decimals: 2, traps: [trap(s.bad, 'That is what is left. The loss is the way down from today’s price.')] }),
        blank('chance', 'Chance needed to come out even', spread.chance, 'pct', { decimals: 1, traps: [trap(1 - spread.chance, 'That is the chance of the bad case.'), trap(spread.loss / spread.gain, 'Divide the loss by the gain and the loss together.')] }),
      ],
      hints: ['The smaller the loss is against the gain, the less often you have to be right.', `From the bad price to the good one it is ${ps(s.good - s.bad)}. How much of that way is already behind today’s price?`],
      solution: solution(`${name} can gain ${ps(spread.gain)} or lose ${ps(spread.loss)}. The good case has to come at least ${pct(roundTo(spread.chance, 3))} of the time.`, [
        step('What there is to gain.', `${ps(s.good)} - ${ps(s.price)} = ${ps(spread.gain)}`), step('What there is to lose.', `${ps(s.price)} - ${ps(s.bad)} = ${ps(spread.loss)}`), step('The loss over both together.', `${ps(spread.loss)} // (${ps(spread.gain)} + ${ps(spread.loss)}) = ${pct(roundTo(spread.chance, 3))}`),
        step('Check it with a hundred tries.', `${roundTo(spread.chance * 100, 1)} * ${ps(spread.gain)} = ${ps(spread.chance * 100 * spread.gain)}, ${roundTo((1 - spread.chance) * 100, 1)} * ${ps(spread.loss)} = ${ps((1 - spread.chance) * 100 * spread.loss)}`),
      ], 'The chance you need is the loss over the gain and the loss together.', `I can make ${ps(spread.gain)} or lose ${ps(spread.loss)}, so I have to be right about ${pct(spread.chance, 0)} of the time just to come out even. I think it’s ${spread.chance <= 0.45 ? 'clearly better than that' : 'better than that, but not by much'}, and that’s the part you should push me on.`),
      seconds: 120,
    };
  }),

  drill('fit.markets/risk', 'Whose risk is it?', [2], (rng) => {
    const r = rng.pick(RISKS), name = student(rng), cards = deal(rng, [...ANYONE, ...r.own.map(([text, why]): Card => [text, 'own', why])], { any: 3, own: 3 });
    return {
      kind: 'sort', prompt: `${name} has pitched ${r.what} and is asked: “What could go wrong?” Which of these would hurt that company more than the one next door, and which could be said about any company?`,
      bins: [{ id: 'own', label: 'This one' }, { id: 'any', label: 'Any company' }], cards,
      hints: ['Put another company’s name into the sentence. Is it still true?', 'A risk that belongs to this company has one of its products, customers or habits in it.'],
      solution: solution('Name the one thing that would hurt this company more than its neighbor.', cardSteps(cards), 'A risk that every company has is not an answer. Say what happens here, and what it would cost.', `I don’t say “a recession”. I say what would hurt this company in particular. For ${r.what}, that could be ${r.own[0][0][0].toLowerCase()}${r.own[0][0].slice(1)}. Then I say what it would do to the profit.`),
      seconds: 50,
    };
  }),

  drill('fit.markets/beside', 'What stands beside the headline?', [2], (rng) => rng.pick(BESIDE).make(rng, student(rng))),

  drill('fit.markets/say', 'Say it: pitch me a stock', [2], (rng) => {
    const s = stock(rng, true), i = rng.pick(IDEAS), name = student(rng), spread = readSpread({ offer: s.good, now: s.price, back: s.bad }), low = s.ebitda * (1 - s.fall);
    const next = [
      { ask: 'And if you’re wrong?', answer: `Then I’d expect EBITDA to fall by about ${pct(s.fall)}, to ${usd(low)}. At the same ${s.now} times that’s ${ps(s.bad)} a share. So I’d be risking ${ps(spread.loss)} to make ${ps(spread.gain)}.` },
      { ask: `Where do you get ${s.fair} times from?`, answer: `From ${i.like}. That’s what the ones I looked at trade at. It’s a small group, and none of them does exactly the same thing. At ${s.fair - 0.5} times it would still be worth about ${ps(share(s.ebitda * (s.fair - 0.5), s.debt, s.shares))}.` },
    ];
    return {
      kind: 'recall', prompt: `“Pitch me a stock.” These are ${name}’s notes on ${i.it}, a made-up one that costs ${ps(s.price)} a share today. What a share is worth is not in them, so work it out first. Then pitch it in about 45 seconds.`,
      show: [notes([`${Up(i.does)}`, `EBITDA ${usd(s.ebitda)}, trades at ${s.now} times`, `Should be ${s.fair} times, like ${i.like}`, `Net debt ${usd(s.debt)}, ${s.shares} million shares`, `${i.thought}`, `But ${i.truth}`, `Would prove me wrong: ${i.risk}`])],
      points: [
        { id: 'first', text: `Starts with buy, the price today and what it is worth: ${ps(s.price)} and ${ps(s.good)}.`, must: true },
        { id: 'does', text: `Says in one sentence what it does: it ${i.does}.` },
        { id: 'miss', text: `Says what other people miss: ${i.truth}.`, must: true },
        { id: 'math', text: `Shows how they got to the number: ${s.fair} times ${usd(s.ebitda)}, less ${usd(s.debt)} of debt, over ${s.shares} million shares.`, must: true },
        { id: 'wrong', text: `Names what would prove them wrong: ${i.risk}.`, must: true },
      ],
      talk: 45, follow: [rng.pick(next)],
      hints: [`${s.fair} times ${usd(s.ebitda)}, less ${usd(s.debt)}, divided by ${s.shares} million shares.`, 'Buy, two prices, what it does, what people miss, the math, what would prove you wrong.'],
      solution: solution(`I’d buy ${i.it}. It’s at ${ps(s.price)}, and I think it’s worth about ${ps(s.good)}. It ${i.does}. ${i.thought}, but ${i.truth}. It trades at ${s.now} times EBITDA, and ${i.like} get about ${s.fair}. At ${s.fair} times, less ${usd(s.debt).replace(/m$/, ' million')} of debt, each share comes to ${ps(s.good)}. What would prove me wrong is ${i.risk}.`, [
        step('**The math.** Do it before you talk.', `(${s.fair} * ${usd(s.ebitda)} - ${usd(s.debt)}) // ${s.shares}m = ${ps(s.good)}`), step('**Both prices first.** Then they know what you want to show them.'), step('**What people miss.** It is the reason why the price is wrong.'), step('**What would prove you wrong.** Say it before they ask.'),
      ], 'Two prices, what it does, what people miss, the math, what would prove you wrong.'),
      seconds: 110,
    };
  }),
];
