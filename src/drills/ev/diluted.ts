/** Counting every share a buyer would have to pay for: options by the treasury stock method, stock units, convertibles, and the same count again at an offer. The counting comes from `~/finance/dilution`. */
import { bridge } from '~/finance/bridge';
import { atOffer, converted, countShares, diluted, solvePrice, treasury, type Stack } from '~/finance/dilution';
import { a, companyName, drill, fact, facts, list, n, ps, spare, solution, step, trap, type Drill, type Option, type Rng, type Step } from '~/drills/kit';
import { ask, blank, cardSteps, deal, draw, whole, type Card } from '../acct/_kit';
import { $, about, pct, plus, sh, walkUp } from './_kit';

const BASIC = [40, 50, 60, 80, 100, 120, 150, 200];
const tenth = (...xs: number[]): boolean => whole(...xs.map((x) => x * 10));
/** Whole dollars for all of the stock. The engine without its words, because `draw` asks thousands of times. */
const wholeAt = (stack: Stack, ...prices: number[]): boolean => whole(...prices.map((p) => countShares(stack, p).shares * p));
/** A share price and an offer above it, both in whole dollars. */
function bid(r: Rng): { price: number; premium: number; offer: number } {
  const premium = r.pick([0.2, 0.25, 0.3, 0.4, 0.5]), price = premium === 0.25 ? r.step(16, 80, 4) : premium === 0.5 ? r.step(16, 80, 2) : premium === 0.3 ? r.step(20, 80, 10) : r.step(15, 80, 5);
  return { price, premium, offer: Math.round(price * (1 + premium)) };
}
const OUT = 'Nobody pays more for a share than it costs in the market, so options above the price are left out.';
const RULE = 'Options go out, and the money they bring in buys some shares back at today’s price. Only the difference is new.';

/** The treasury stock method for one group, as steps. */
function groupSteps(count: number, strike: number, price: number): Step[] {
  const [r] = treasury([{ count, strike }], price).rows;
  if (!r.inTheMoney) return [step(`The ${sh(count)} options at ${ps(strike)} are worth nothing today, with the stock at ${ps(price)}. They add no shares.`)];
  return [step(`The stock is above the ${ps(strike)} strike, so holders use these options and pay for them.`, `${sh(count)} * ${ps(strike)} = ${$(r.paid)}`), step(`The company buys back stock with that money at ${ps(price)}.`, `${$(r.paid)} / ${ps(price)} = ${sh(r.bought)}`), step('Only the difference is new.', `${sh(count)} - ${sh(r.bought)} = ${sh(r.added)}`)];
}
const bondStep = (principal: number, at: number, price: number): Step => {
  const [r] = converted([{ principal, conversionPrice: at }], price).rows;
  return r.inTheMoney ? step(`The stock is above ${ps(at)}, so holders of the bond take the shares. The ${$(principal)} comes out of debt.`, `${$(principal)} / ${ps(at)} = ${sh(r.shares)}`) : step(`The stock is below ${ps(at)}, so holders of the bond would rather have their ${$(principal)} back. It stays in debt and adds no shares.`);
};

// ------------------------------------------------------------------------------------------------ all, part or none

/** Cards for a sort at one share price. Every number is different, so no two cards look alike. */
function cardsAt(rng: Rng, price: number, level: number): Card[] {
  const range = (from: number, to: number) => Array.from({ length: Math.floor(price * to) - Math.ceil(price * from) + 1 }, (_, i) => Math.ceil(price * from) + i), low = rng.some(range(0.4, 0.88), 6).map((x) => ps(x)), high = rng.some(range(1.1, 1.7), 3).map((x) => ps(x)), now = ps(price);
  const all: [number, ...Card][] = [
    [1, `${sh(rng.step(1, 5, 0.5))} restricted stock units`, 'all', 'Nobody pays anything for these, so nothing is bought back. They count in full at any price.'],
    [1, `Convertible bond, conversion price ${low[0]}`, 'all', `The stock is above ${low[0]}, so holders take the shares. All of them count, and the bond leaves debt.`],
    [1, `Options with ${a(low[1])} strike`, 'part', `Holders pay ${low[1]} each, and the company buys back stock at ${now} with that money. Only the rest is new.`],
    [1, `Options with ${a(low[2])} strike`, 'part', `Holders pay ${low[2]} each, and the company buys back stock at ${now} with that money. Only the rest is new.`],
    [1, `Options with ${a(high[0])} strike`, 'none', `Nobody pays ${high[0]} for a share that costs ${now} in the market.`],
    [1, `Convertible bond, conversion price ${high[1]}`, 'none', 'Holders would rather have their money back, so the bond stays in debt and adds no shares.'],
    [2, `Convertible preferred stock, conversion price ${low[3]}`, 'all', `It works like a convertible bond. The stock is above ${low[3]}, so all of the new shares count, and the preferred stock leaves the bridge.`],
    [2, `Warrants with ${a(low[4])} strike`, 'part', `A warrant works like an option. Holders pay ${low[4]}, and that money buys some shares back.`],
    [2, `Options with ${a(low[5])} strike that vest next year`, 'part', 'They have been promised already, and a buyer usually has to deal with them. In a valuation they count like options that have vested. Some people count only the options that can be used today, so say which you did.'],
    [2, `Options with ${a(now)} strike`, 'none', 'The strike is the same as the price, so the money would buy back as many shares as go out.'],
    [2, 'Shares the company has bought back', 'none', 'No shareholder owns these any more, so they are not part of the count.'],
    [3, 'Shares set aside for options it may grant later', 'none', 'Nobody has been promised these yet. They matter once the options are granted.'],
    [3, 'Performance shares whose target has been met', 'all', 'They are owed now, and nobody pays for them, so they count like restricted stock units.'],
    [3, 'Performance shares whose target was missed', 'none', 'Nobody will ever get these, so there is nothing to count.'],
  ];
  return all.filter(([l]) => l <= level).map(([, ...card]) => card);
}

// ------------------------------------------------------------------------------------------------ somebody else's count

interface Line { right: string; wrong: [text: string, why: string][]; why: string }
function linesAt(rng: Rng, price: number, inside: { count: number; strike: number }[], outside: { count: number; strike: number }, rsus: number, bond: { principal: number; conversionPrice: number }, level: number): Line[] {
  const now = ps(price), [note] = converted([bond], price).rows, deal = `The ${$(bond.principal)} bond converts at ${ps(bond.conversionPrice)}`;
  return [
    ...treasury(inside, price).rows.map((r): Line => {
      const start = `The ${sh(r.count)} options at ${ps(r.strike)}`, right = `${start} bring in ${$(r.paid)}, which buys back ${sh(r.bought)} shares. They add ${sh(r.added)}.`;
      return { right, why: `${$(r.paid)} buys ${sh(r.bought)} shares at ${now}, and ${sh(r.count)} less ${sh(r.bought)} is ${sh(r.added)}.`, wrong: [
        [`${start} bring in ${$(r.paid)}, which buys back ${sh(r.count)} shares. They add nothing.`, `The company buys back at today’s price of ${now}, and this line used the strike. The money buys ${sh(r.bought)} shares, so ${sh(r.added)} are new.`],
        ...(level === 2 ? [[`${start} are all used. They add ${sh(r.count)}.`, `Holders pay ${$(r.paid)}, and the company buys back ${sh(r.bought)} shares with it. Only ${sh(r.added)} are new.`] as [string, string]] : [[`${start} bring in ${$(r.paid)}, which buys back ${sh(r.bought)} shares. They add ${sh(r.count + r.bought)}.`, `The shares bought back come off. ${sh(r.count)} less ${sh(r.bought)} is ${sh(r.added)}.`] as [string, string]]),
      ] };
    }),
    { right: `The ${sh(outside.count)} options at ${ps(outside.strike)} add nothing.`, why: `The stock is at ${now}, so nobody would pay ${ps(outside.strike)} for a share.`, wrong: [[`The ${sh(outside.count)} options at ${ps(outside.strike)} add ${sh(outside.count)}.`, `The stock is at ${now}. Nobody would pay ${ps(outside.strike)} for a share, so these options add nothing.`]] },
    { right: `The ${sh(rsus)} restricted stock units add ${sh(rsus)}.`, why: 'Stock units cost their holders nothing, so they count in full.', wrong: [[`The ${sh(rsus)} restricted stock units bring in no money, so they add nothing.`, `No money comes in, so no shares are bought back, and all ${sh(rsus)} count.`]] },
    note.inTheMoney ? { right: `${deal}, so it adds ${sh(note.shares)} shares and leaves debt.`, why: `The stock is above the conversion price, and ${$(bond.principal)} over ${ps(bond.conversionPrice)} is ${sh(note.shares)}.`, wrong: [
      [`${deal}, so it adds ${sh(note.shares)} shares and stays in debt as well.`, 'That counts it twice. Holders take the shares or the money, so once it is stock it leaves debt.'],
      ...(whole((bond.principal / price) * 10) ? [[`${deal}, so it adds ${sh(bond.principal / price)} shares and leaves debt.`, `That divides by the share price. The conversion price sets the number of shares, and ${$(bond.principal)} over ${ps(bond.conversionPrice)} is ${sh(note.shares)}.`] as [string, string]] : []),
    ] } : { right: `${deal}, so it stays in debt and adds no shares.`, why: `The stock is below the conversion price, so holders would rather have their ${$(bond.principal)} back.`, wrong: [[`${deal}, so it adds ${sh(note.shares)} shares and leaves debt.`, `At ${now} those shares are worth less than ${$(bond.principal)}, so holders would rather be paid back. It stays in debt.`]] },
  ];
}

export const drills: Drill[] = [
  drill('ev.diluted/treasury', 'Use the treasury stock method', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ basic: r.pick(BASIC), price: r.int(12, 80), count: r.int(2, 20), strike: r.int(5, 70) }), (x) => x.strike < x.price && x.strike >= 0.3 * x.price && tenth((x.count * x.strike) / x.price) && x.count * (1 - x.strike / x.price) >= 0.5 && x.count <= 0.2 * x.basic), { basic, price, count, strike } = v;
      const [r] = treasury([{ count, strike }], price).rows, all = diluted({ basicShares: basic, options: [{ count, strike }] }, price).shares;
      return {
        kind: 'number', prompt: `${name} has ${basic} million basic shares and ${count} million options with a strike of ${ps(strike)}. The stock trades at ${ps(price)}. How many diluted shares are there?`,
        fields: [
          blank('paid', 'Money the holders pay in', r.paid, 'usdm', { decimals: 0, traps: [trap(count * price, `They pay the strike of ${ps(strike)}. The market price comes in at the next step.`), trap(count * (price - strike), 'That is what the options are worth to their holders. Here you want what they pay.')] }),
          blank('bought', 'Shares the company buys back', r.bought, 'shares', { traps: [trap(count, `The company buys at today’s price of ${ps(price)}. You used the strike.`), trap(r.added, 'Those are the new shares that are left at the end.')] }),
          blank('all', 'Diluted shares', all, 'shares', { traps: [trap(basic + count, 'You counted every option in full. Take off the shares that the company buys back.'), trap(basic + r.bought, 'Add the options, and take off the shares that were bought back.'), trap(basic + count + r.bought, 'The shares that were bought back come off.'), trap(basic, 'The options are in the money, so they add something.')] }),
        ],
        hints: ['Would you pay the strike for one share at today’s price? Then the holders do too.', `The holders pay ${$(r.paid)}. How many shares does that buy at ${ps(price)}?`],
        solution: solution(`${sh(all)} diluted shares.`, [...groupSteps(count, strike, price), step('Add them to the basic shares.', `${sh(basic)} + ${sh(r.added)} = ${sh(all)}`)], RULE, `The options are in the money, so holders pay in ${$(r.paid)}. That buys back ${sh(r.bought)} shares at ${ps(price)}, so ${sh(r.added)} are new, and there are ${sh(all)} diluted shares.`),
        seconds: 50,
      };
    }
    if (level === 2) {
      const inside = rng.chance(0.7), v = draw(rng, (r) => ({ basic: r.pick(BASIC), price: r.int(12, 80), count: r.int(2, 20), strike: r.int(5, 99), rsus: r.step(0.5, 5, 0.5) }), (x) => (inside ? x.strike < x.price && x.strike >= 0.3 * x.price && tenth((x.count * x.strike) / x.price) && x.count * (1 - x.strike / x.price) >= 0.5 : x.strike >= 1.1 * x.price && x.strike <= 1.5 * x.price) && x.count <= 0.2 * x.basic && wholeAt({ basicShares: x.basic, rsus: x.rsus, options: [x] }, x.price)), { basic, price, count, strike, rsus } = v;
      const got = diluted({ basicShares: basic, rsus, options: [{ count, strike }] }, price), r = got.options[0];
      return {
        kind: 'number', prompt: `${name} trades at ${ps(price)}. It has ${basic} million basic shares, ${count} million options with ${a(ps(strike))} strike, and ${n(rsus)} million restricted stock units. How many diluted shares are there, and what are they worth?`,
        fields: [
          blank('options', 'New shares from the options', r.added, 'shares', { traps: [trap(count, inside ? 'You counted them in full. The holders pay in money, and the company buys back shares with it.' : `${OUT} The strike is ${ps(strike)}.`), trap((count * strike) / price, inside ? 'Those are the shares that were bought back. The new ones are the rest.' : OUT), ...(inside ? [] : [trap(count - (count * strike) / price, `${OUT} The count never goes down.`), trap((count * strike) / price - count, OUT)])] }),
          blank('all', 'Diluted shares', got.shares, 'shares', { traps: [trap(got.shares - rsus, 'You left out the stock units. Nobody pays for them, so they count in full.'), trap(basic + rsus + count, inside ? 'You counted every option in full.' : OUT), trap(got.shares - basic, 'Add the basic shares.')] }),
          blank('equity', 'Equity value', got.equityValue, 'usdm', { decimals: 0, traps: [spare(basic * price, 'Those are the basic shares alone.'), trap((got.shares - rsus) * price, 'You left out the stock units.')] }),
        ],
        hints: [`Are the options worth using at ${ps(price)}? And what do holders of stock units pay?`, `The options add ${r.added ? sh(r.added) : 'nothing'}, and the stock units add ${sh(rsus)}.`],
        solution: solution(`${sh(got.shares)} diluted shares, worth ${$(got.equityValue)}.`, [...groupSteps(count, strike, price), step('Stock units cost their holders nothing, so they count in full.', `${plus([basic, ...(r.added ? [r.added] : []), rsus], sh)} = ${sh(got.shares)}`), step('Multiply by the price.', `${sh(got.shares)} * ${ps(price)} = ${$(got.equityValue)}`)], inside ? RULE : 'Test each group against today’s price before you do anything else.', `${inside ? `The options are in the money. They bring in ${$(r.paid)}, which buys back ${sh(r.bought)} shares, so they add ${sh(r.added)}.` : `The options are out of the money, so they add nothing.`} The stock units add all ${sh(rsus)}. That makes ${sh(got.shares)} shares, worth ${$(got.equityValue)}.`),
        seconds: 70,
      };
    }
    const more = rng.chance(0.5), stackOf = (x: { basic: number; count: number; strike: number; far: { count: number; strike: number } }): Stack => ({ basicShares: x.basic, options: [{ count: x.count, strike: x.strike }, ...(more ? [x.far] : [])] });
    const v = draw(rng, (r) => ({ basic: r.pick(BASIC), price: r.int(12, 80), count: r.int(2, 20), strike: r.int(5, 70), far: { count: r.int(2, 10), strike: r.int(15, 110) } }), (x) => x.strike < x.price && x.strike >= 0.4 * x.price && x.count * (1 - x.strike / x.price) >= 1 && x.count <= 0.25 * x.basic && x.far.strike >= 1.1 * x.price && x.far.strike <= 1.4 * x.price && tenth((x.count * x.strike) / x.price) && wholeAt(stackOf(x), x.price));
    const { basic, count, strike, far } = v, stack = stackOf(v), value = diluted(stack, v.price).equityValue, got = solvePrice(stack, value), { price } = got, all = got.diluted.shares, paid = count * strike;
    return {
      kind: 'number', prompt: `With its options included, the equity of ${name} is worth ${$(value)}. There are ${basic} million basic shares and ${count} million options with ${a(ps(strike))} strike${more ? `, and another ${far.count} million with ${a(ps(far.strike))} strike` : ''}. What is one share worth?`,
      fields: [
        blank('price', 'Price of one share', price, 'ps', { traps: [trap(value / basic, 'That is right only if the options add no shares. At this price they do.'), trap(value / (basic + count), 'You counted the options in full and left out the money they bring in.'), ...(more ? [trap((value + paid + far.count * far.strike) / (basic + count + far.count), `Nobody would pay ${ps(far.strike)} at that price, so leave the second group out.`), trap(value / (basic + count + far.count), 'You counted every option in full and left out the money they bring in.')] : [])] }),
        blank('all', 'Diluted shares', all, 'shares', { traps: [trap(basic + count, 'You counted the options in full. Take off the shares that the money buys back.'), trap(basic, 'The options are in the money, so they add something.')] }),
      ],
      hints: ['The number of shares depends on the price, and the price depends on the number of shares. Start with a guess: leave the options out.', `With the options used, there are ${basic + count} million shares, and the company has ${$(paid)} more.`],
      solution: solution(`${ps(price)} a share, with ${sh(all)} diluted shares.`, [
        step(`Start with the basic shares alone. That gives a price above the ${ps(strike)} strike, so ${more ? 'the first group of options' : 'the options'} will be used.`, `${$(value)} / ${sh(basic)} = ${ps(value / basic)}`),
        step('Now let the holders pay, and count every one of those options as a share. No guessing is needed.', `(${$(value)} + ${sh(count)} * ${ps(strike)}) / (${sh(basic)} + ${sh(count)}) = ${ps(price)}`),
        ...(more ? [step(`The second group stays out, because ${ps(far.strike)} is above that price.`)] : []),
        step('Check it with the treasury stock method.', `${sh(basic)} + ${sh(count)} - ${sh(count)} * ${ps(strike)} / ${ps(price)} = ${sh(all)}`), step('Those shares at that price give back the value you started with.', `${sh(all)} * ${ps(price)} = ${$(value)}`),
      ], 'Add the strike money to the value, and divide by all the shares with those options in full. A spreadsheet gets to the same price by guessing again and again.', `The share count depends on the price, so it goes round in a circle. I let the holders pay in ${$(paid)} and divide ${$(value + paid)} by ${basic + count} million shares. That is ${ps(price)}${more ? `, and the options at ${ps(far.strike)} stay out` : ''}.`),
      seconds: 110,
    };
  }, ['ev.bridge']),

  drill('ev.diluted/table', 'Count several groups of options', [1, 2, 3], (rng, level) => {
    const name = companyName(rng), size = level === 1 ? 2 : 3;
    const v = draw(rng, (r) => {
      const price = r.pick([20, 24, 25, 30, 32, 36, 40, 45, 48, 50, 60, 75, 80]), basic = r.pick(BASIC), strikes = [...new Set(Array.from({ length: size }, () => r.int(Math.ceil(price * 0.3), Math.floor(price * 1.5))))].sort((a, b) => a - b), at = r.int(Math.ceil(price * 0.5), Math.floor(price * 1.5));
      return { price, basic, groups: strikes.map((strike) => ({ strike, count: r.step(1, 12, 0.5) })), rsus: r.step(0.5, 4, 0.5), bond: { conversionPrice: at, principal: at * r.step(2, 12, 0.5) } };
    }, (x) => { const inside = x.groups.filter((g) => g.strike < x.price); return x.groups.length === size && inside.length >= 1 && x.groups.every((g) => Math.abs(g.strike / x.price - 1) >= 0.08) && (level === 1 || inside.length < size) && inside.every((g) => tenth((g.count * g.strike) / x.price)) && x.groups.reduce((a, g) => a + g.count, 0) <= 0.3 * x.basic && Math.abs(x.bond.conversionPrice / x.price - 1) >= 0.1 && whole(x.bond.principal / 5); });
    const { price, basic, groups, bond } = v, rsus = level > 1 ? v.rsus : 0, bonds = level === 3 ? [bond] : [], got = diluted({ basicShares: basic, options: groups, rsus, convertibles: bonds }, price), total = groups.reduce((a, g) => a + g.count, 0), lumped = total - groups.reduce((a, g) => a + (g.count * g.strike) / price, 0), full = got.shares - got.count.options + total, [note] = got.convertibles, used = got.options.filter((r) => r.inTheMoney), unused = got.options.filter((r) => !r.inTheMoney);
    return {
      kind: 'grid', unit: 'shares', prompt: `${name} trades at ${ps(price)} and has ${basic} million basic shares. ${level === 1 ? 'It has two groups of options' : level === 2 ? 'It also has three groups of options and some restricted stock units' : 'It also has three groups of options, some restricted stock units and a convertible bond'}. Fill in the shares, and write 0 where nothing happens.`,
      head: ['In millions', 'Bought back', 'New shares'], rows: [
        ...got.options.map((r) => ({ label: `${sh(r.count)} options at ${ps(r.strike)}`, cells: [
          ask(r.bought, 'shares', { traps: r.inTheMoney ? [trap(r.count, `The company buys back at ${ps(price)}. You used the strike.`), trap(r.added, 'Those are the new shares. This column is for the ones that come back.')] : [trap((r.count * r.strike) / price, `Nobody pays ${ps(r.strike)} for a share that costs ${ps(price)}, so no money comes in and nothing is bought back.`)] }),
          ask(r.added, 'shares', { traps: r.inTheMoney ? [trap(r.count, 'Take off the shares that were bought back.'), trap(r.bought, 'Those are the shares that came back.')] : [trap(r.count - (r.count * r.strike) / price, 'Options above the price are left out. They never lower the count.'), trap(r.count, `Nobody pays ${ps(r.strike)} for a share that costs ${ps(price)}.`)] }),
        ] })),
        ...(rsus ? [{ label: `${sh(rsus)} stock units`, cells: ['', ask(rsus, 'shares', { traps: [trap(0, 'Nobody pays for stock units, so nothing is bought back and they count in full.')] })] }] : []),
        ...(note ? [{ label: `${$(bond.principal)} bond, converts at ${ps(bond.conversionPrice)}`, cells: ['', ask(note.added, 'shares', { traps: note.inTheMoney ? [trap(bond.principal / price, 'Divide by the conversion price. It sets the number of shares, whatever the stock does.'), trap(0, 'The stock is above the conversion price, so holders take the shares.')] : [trap(note.shares, 'The stock is below the conversion price, so holders would rather be paid back.')] })] }] : []),
        { label: 'Diluted shares', cells: ['', ask(got.shares, 'shares', { traps: [trap(got.shares - basic, 'Add the basic shares.'), trap(full, 'You counted every option in full.'), trap(got.shares - got.count.options + lumped, 'You put all the options together. Test each group on its own, and leave out the ones that nobody would use.')] })], total: true },
      ],
      hints: [`Go through the groups one at a time. Which strikes are below ${ps(price)}?`, `For a group in the money, multiply the options by the strike and divide by ${ps(price)}. That is what comes back.`],
      solution: solution(`${sh(got.shares)} diluted shares.`, [
        ...got.options.map((r) => (r.inTheMoney ? step(`**${sh(r.count)} options at ${ps(r.strike)}.** They bring in ${$(r.paid)}, which buys back ${sh(r.bought)} shares at ${ps(price)}.`, `${sh(r.count)} - ${sh(r.count)} * ${ps(r.strike)} / ${ps(price)} = ${sh(r.added)}`) : step(`**${sh(r.count)} options at ${ps(r.strike)}.** The stock is at ${ps(price)}, so nobody would use them. They add nothing.`))),
        ...(rsus ? [step('**Stock units.** Nobody pays for them, so they count in full.')] : []), ...(note ? [step(`**The bond.** ${bondStep(bond.principal, bond.conversionPrice, price).say}`, bondStep(bond.principal, bond.conversionPrice, price).math)] : []),
        step('Add everything to the basic shares.', `${plus([basic, ...got.options.filter((r) => r.added).map((r) => r.added), ...(rsus ? [rsus] : []), ...(note?.added ? [note.added] : [])], sh)} = ${sh(got.shares)}`),
      ], 'Test each group on its own. An average strike hides the options that nobody would use.', `I take each group on its own. ${used.map((r) => `The options at ${ps(r.strike)} add ${sh(r.added)}.`).join(' ')} ${unused.length ? `${used.length ? 'The ones' : 'The options'} at ${list(unused.map((r) => ps(r.strike)))} are out of the money, so they add nothing. ` : ''}${rsus ? 'Stock units count in full. ' : ''}${note ? (note.inTheMoney ? `The bond turns into ${sh(note.shares)} shares. ` : 'The bond stays in debt. ') : ''}That makes ${sh(got.shares)}.`),
      seconds: [75, 105, 130][level - 1],
    };
  }),

  drill('ev.diluted/convertible', 'Count a convertible bond once', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const inside = rng.chance(0.5), v = draw(rng, (r) => { const at = r.int(10, 80); return { at, price: r.int(8, 110), principal: at * r.step(2, 20, 0.5) }; }, (x) => whole(x.principal / 10) && (inside ? x.price >= 1.1 * x.at && x.price <= 1.6 * x.at : x.price <= 0.9 * x.at && x.price >= 0.55 * x.at)), { at, price, principal } = v, [r] = converted([{ principal, conversionPrice: at }], price).rows, worth = r.shares * price;
      return {
        kind: 'number', prompt: `${name} has ${a($(principal))} convertible bond that can be turned into stock at ${ps(at)} a share. The stock trades at ${ps(price)}. How many shares do you add, and how much stays in debt? Write 0 for nothing.`,
        fields: [
          blank('shares', 'New shares', r.added, 'shares', { traps: inside ? [trap(principal / price, 'Divide by the conversion price. It sets the number of shares, whatever the stock does.'), trap(0, `At ${ps(price)} the shares are worth more than the ${$(principal)}, so holders take them.`)] : [trap(r.shares, `At ${ps(price)} those shares are worth less than the ${$(principal)}, so holders would rather be paid back.`), trap(principal / price, 'Holders would rather be paid back. And the number of shares comes from the conversion price.')] }),
          blank('debt', 'Left in debt', r.debt, 'usdm', { decimals: 0, traps: inside ? [trap(principal, 'It is shares or debt, never both. Once holders take the shares, nobody is owed the money.')] : [trap(0, 'Holders do not take the shares, so they are still owed the money.')] }),
        ],
        hints: ['Would you rather have the shares or the money?', `The bond turns into ${sh(r.shares)} shares. What are they worth at ${ps(price)}?`],
        solution: solution(inside ? `${sh(r.shares)} new shares, and nothing left in debt.` : `No new shares, and ${$(principal)} left in debt.`, [
          step('The conversion price says how many shares the bond turns into.', `${$(principal)} / ${ps(at)} = ${sh(r.shares)}`), step(`Compare what they are worth with the ${$(principal)} that is owed.`, `${sh(r.shares)} * ${ps(price)} = ${$(worth)}`), step(inside ? 'The shares are worth more, so holders take them. Count the shares, and take the bond out of debt.' : 'The shares are worth less, so holders would rather have their money back. Leave the bond in debt, and count no shares.'),
        ], 'Above the conversion price it is shares. Below it, it is debt. It is never both.', inside ? `The stock is above ${ps(at)}, so I treat it as equity. ${$(principal)} over ${ps(at)} is ${sh(r.shares)} shares, and the ${$(principal)} comes out of debt.` : `The stock is below ${ps(at)}, so I treat it as debt. The ${$(principal)} stays in debt, and I add no shares.`),
        seconds: 45,
      };
    }
    const inside = rng.chance(0.6), v = draw(rng, (r) => {
      const price = r.int(12, 80), bondAt = (yes: boolean) => { const at = r.int(Math.ceil(price * (yes ? 0.6 : 1.1)), Math.floor(price * (yes ? 0.9 : 1.5))); return { conversionPrice: at, principal: at * r.step(2, 15, 0.5) }; };
      return { price, basic: r.pick(BASIC), debt: r.step(50, 800, 50), cash: r.step(20, 300, 10), bonds: level === 2 ? [bondAt(inside)] : r.shuffle([bondAt(true), bondAt(false)]) };
    }, (x) => x.bonds.every((b) => whole(b.principal / 10) && b.principal / b.conversionPrice <= 0.2 * x.basic) && wholeAt({ basicShares: x.basic, convertibles: x.bonds }, x.price) && x.debt < x.basic * x.price && x.cash < 0.3 * x.basic * x.price);
    const { price, basic, debt, cash, bonds } = v, got = diluted({ basicShares: basic, convertibles: bonds }, price), left = got.convertibleDebt, equity = got.equityValue, up = bridge({ equity, debt, convertibles: left, cash }), owed = bonds.reduce((a, b) => a + b.principal, 0), letters = ['A', 'B'], every = bonds.reduce((a, b) => a + b.principal / b.conversionPrice, basic);
    const one = bonds.length > 1 ? 'a bond' : 'the bond', place = got.convertibles.map((r, i) => `${bonds.length > 1 ? `bond ${letters[i]}` : 'the bond'} ${r.inTheMoney ? 'turns into shares' : 'stays in debt'}`);
    return {
      kind: 'number', prompt: `${name} has ${bonds.length > 1 ? 'two convertible bonds' : 'a convertible bond'}. Work out its diluted shares, its equity value and its enterprise value.`,
      show: [facts([fact('Share price', price, 'ps'), fact('Basic shares', basic, 'shares'), ...bonds.map((b, i) => fact(`${bonds.length > 1 ? `Bond ${letters[i]}` : 'Bond'}, converts at ${ps(b.conversionPrice)}`, b.principal, 'usdm', 0)), fact('Other debt', debt, 'usdm', 0), fact('Cash', cash, 'usdm', 0)])],
      fields: [
        blank('all', 'Diluted shares', got.shares, 'shares', { traps: [trap(every, bonds.length > 1 ? 'Test each bond on its own. One of them is not worth turning into stock today.' : `The stock is below the conversion price, so holders would rather be paid back.`), trap(basic, inside || level === 3 ? `The stock is above the conversion price of ${one}, so its holders take shares.` : ''), ...got.convertibles.filter((r) => r.inTheMoney).map((r) => trap(basic + r.principal / price, 'Divide by the conversion price. It sets the number of shares, whatever the stock does.'))] }),
        blank('equity', 'Equity value', equity, 'usdm', { decimals: 0, traps: [spare(basic * price, 'Those are the basic shares alone.'), trap(every * price, `You counted shares from ${one} that nobody would turn into stock today.`)] }),
        blank('ev', 'Enterprise value', up.ev, 'usdm', { decimals: 0, traps: [
          trap(equity + debt + owed - cash, `You counted ${one} twice, as shares and as debt. Once it is shares, it leaves debt.`), trap(equity + debt - cash, 'A bond that is not turned into stock is still owed, so it goes in with the debt.'), trap(up.ev + 2 * cash, 'Cash comes off on the way up to enterprise value.'), trap(up.ev + cash, 'Take off the cash.'), spare(basic * price + debt - cash, 'The bond is missing. It is either shares or debt.'),
        ] }),
      ],
      hints: [`Compare ${ps(price)} with ${bonds.length > 1 ? 'each conversion price' : 'the conversion price'}. Shares or debt?`, `${place.join(', and ').replace(/^b/, 'B').replace(/^t/, 'T')}.`],
      solution: solution(`${sh(got.shares)} shares, ${$(equity)} of equity value and ${$(up.ev)} of enterprise value.`, [
        ...bonds.map((b, i) => { const s = bondStep(b.principal, b.conversionPrice, price); return bonds.length > 1 ? step(`**Bond ${letters[i]}.** ${s.say}`, s.math) : s; }),
        step('Count the shares and multiply by the price.', `${got.shares > basic ? `(${sh(basic)} + ${sh(got.shares - basic)})` : sh(basic)} * ${ps(price)} = ${$(equity)}`), step(`Walk up to enterprise value. ${left ? `The ${$(left)} that is still owed goes in with the other debt.` : 'The bond is already in the shares, so only the other debt goes in.'}`, walkUp(equity, { debt, convertibles: left, cash })),
      ], 'A convertible bond is counted once: as shares above the conversion price, and as debt below it.', `At ${ps(price)}, ${place.join(' and ')}. That makes ${sh(got.shares)} shares and ${$(equity)} of equity value. With ${$(debt + left)} of debt and ${$(cash)} of cash, enterprise value is ${$(up.ev)}.`),
      seconds: level === 2 ? 90 : 120,
    };
  }, ['ev.bridge']),

  drill('ev.diluted/offer', 'Count again at the offer price', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level < 3) {
      const v = draw(rng, (r) => { const b = bid(r); return { ...b, basic: r.pick(BASIC), first: { count: r.int(2, 16), strike: r.int(Math.ceil(b.price * 0.4), Math.floor(b.price * 0.88)) }, second: { count: r.int(2, 12), strike: r.int(b.price + 1, Math.floor(b.offer * 0.95)) } }; }, (x) => {
        const groups = level === 1 ? [x.first] : [x.first, x.second];
        return groups.every((g) => tenth((g.count * g.strike) / x.offer)) && groups.reduce((a, g) => a + g.count, 0) <= 0.25 * x.basic && wholeAt({ basicShares: x.basic, options: groups }, x.offer);
      });
      const { price, premium, offer, basic, first, second } = v, groups = level === 1 ? [first] : [first, second], got = atOffer({ basicShares: basic, options: groups }, price, premium), { at, before } = got, count = groups.reduce((a, g) => a + g.count, 0);
      return {
        kind: 'number', prompt: `${name} trades at ${ps(price)}, and a buyer offers ${level === 1 ? `${ps(offer)} a share` : `${pct(premium)} more`}. There are ${basic} million basic shares${level === 1 ? ` and ${first.count} million options with ${a(ps(first.strike))} strike` : `, ${first.count} million options with ${a(ps(first.strike))} strike and ${second.count} million with ${a(ps(second.strike))} strike`}. How many shares does the buyer pay for, and what do they cost?`,
        fields: [
          ...(level === 2 ? [blank('offer', 'Offer price', got.price, 'ps', { traps: [trap(price, 'That is today’s price. Add the premium.'), trap(price * premium, 'That is the premium alone. Add it to today’s price.')] })] : []),
          blank('all', 'Shares the buyer pays for', at.shares, 'shares', { traps: [trap(before.shares, `That is the count at ${ps(price)}. The buyer pays ${ps(offer)}, so count again at that price.`), trap(basic + count, 'You counted every option in full. The money they pay in still buys some shares back.'), ...(level === 2 ? [trap(basic + at.options[0].added, `At ${ps(offer)} the options at ${ps(second.strike)} are worth using too.`)] : []), trap(basic, 'The options are in the money, so the buyer has to pay for them.')] }),
          blank('cost', 'Price for all of them', at.equityValue, 'usdm', { decimals: 0, traps: [trap(before.shares * offer, `You used the share count from before the offer. At ${ps(offer)} there are ${sh(at.shares)}.`), trap(before.equityValue, 'That is what the shares cost in the market today.'), spare(basic * offer, 'Those are the basic shares alone.'), trap((basic + count) * offer, 'You counted every option in full.')] }),
        ],
        hints: ['Which share price should you use in the treasury stock method now?', `At ${ps(offer)}, the options ${level === 1 ? `bring in ${$(at.options[0].paid)}` : `at ${ps(first.strike)} bring in ${$(at.options[0].paid)}, and the ones at ${ps(second.strike)} bring in ${$(at.options[1].paid)}`}. What does that buy back?`],
        solution: solution(`${sh(at.shares)} shares for ${$(at.equityValue)}.`, [
          ...(level === 2 ? [step('Work out the offer.', `${ps(price)} * (1 + ${pct(premium)}) = ${ps(offer)}`)] : []),
          ...at.options.map((r, i) => step(`The ${sh(r.count)} options at ${ps(r.strike)} ${i ? 'are now in the money too. They' : ''} bring in ${$(r.paid)}, which buys back ${sh(r.bought)} shares at ${ps(offer)}.`.replace('  ', ' '), `${sh(r.count)} - ${sh(r.count)} * ${ps(r.strike)} / ${ps(offer)} = ${sh(r.added)}`)),
          step('Add them to the basic shares, and multiply by the offer.', `(${plus([basic, ...at.options.map((r) => r.added)], sh)}) * ${ps(offer)} = ${$(at.equityValue)}`), step(`At today’s price the count is ${sh(before.shares)}. With that number the buyer would be ${$((at.shares - before.shares) * offer)} short.`),
        ], 'A higher price brings in more shares, so count again at the price that is really paid.', `I count again at ${ps(offer)}. ${level === 1 ? `The options bring in ${$(at.options[0].paid)}, which buys back ${sh(at.options[0].bought)} shares, so they add ${sh(at.options[0].added)}.` : `The first group adds ${sh(at.options[0].added)}. The second one is in the money now, and it adds ${sh(at.options[1].added)}.`} That makes ${sh(at.shares)} shares, or ${$(at.equityValue)}.`),
        seconds: level === 1 ? 60 : 90,
      };
    }
    const v = draw(rng, (r) => { const b = bid(r), at = r.int(Math.ceil(b.price * 1.04), Math.floor(b.offer * 0.96)); return { ...b, basic: r.pick(BASIC), group: { count: r.int(2, 16), strike: r.int(Math.ceil(b.price * 0.4), Math.floor(b.price * 0.88)) }, bond: { conversionPrice: at, principal: at * r.step(2, 14, 0.5) } }; }, (x) => whole(x.bond.principal / 5) && [x.price, x.offer].every((p) => tenth((x.group.count * x.group.strike) / p)) && x.group.count <= 0.2 * x.basic && x.bond.principal / x.bond.conversionPrice <= 0.15 * x.basic && wholeAt({ basicShares: x.basic, options: [x.group], convertibles: [x.bond] }, x.price, x.offer));
    const { price, premium, offer, basic, group, bond } = v, got = atOffer({ basicShares: basic, options: [group], convertibles: [bond] }, price, premium), sides = [got.before, got.at], shares = bond.principal / bond.conversionPrice, rise = got.at.equityValue / got.before.equityValue - 1;
    return {
      kind: 'grid', unit: 'shares', prompt: `${name} has ${basic} million basic shares, ${group.count} million options with ${a(ps(group.strike))} strike, and ${a($(bond.principal))} bond that converts at ${ps(bond.conversionPrice)}. A buyer offers ${pct(premium)} more than today’s price. Count the new shares at both prices, and write 0 where there are none.`,
      head: ['', 'Today', 'At the offer'], rows: [
        { label: 'Share price', cells: [{ given: price, unit: 'ps', decimals: 0 }, { given: offer, unit: 'ps', decimals: 0 }] },
        { label: 'From the options', cells: sides.map((s) => ask(s.options[0].added, 'shares', { traps: [trap(group.count, 'Take off the shares that the holders’ money buys back.'), trap(s.options[0].bought, 'Those are the shares that were bought back. The new ones are the rest.'), trap((s === got.at ? got.before : got.at).options[0].added, 'That is the count at the other price.')] })) },
        { label: 'From the bond', cells: sides.map((s) => ask(s.convertibles[0].added, 'shares', { traps: s.convertibles[0].inTheMoney ? [trap(0, `${ps(offer)} is above the conversion price, so holders take the shares.`), trap(bond.principal / offer, 'Divide by the conversion price.')] : [trap(shares, `${ps(price)} is below the conversion price, so today the bond is debt.`), trap(bond.principal / price, `${ps(price)} is below the conversion price, so today the bond is debt.`)] })) },
        { label: 'Diluted shares', cells: sides.map((s) => ask(s.shares, 'shares', { traps: [trap(s.shares - basic, 'Add the basic shares.'), trap(basic, 'Add the new shares.')] })) },
        { label: 'Equity value', cells: sides.map((s) => ask(s.equityValue, 'usdm', { decimals: 0, traps: [spare(basic * s.price, 'Those are the basic shares alone.'), ...(s === got.at ? [trap(got.before.shares * offer, 'You used the share count from before the offer.')] : [])] })), total: true },
      ],
      hints: ['Do one column at a time. In each, use the price at the top.', `At ${ps(price)} the bond is debt. At ${ps(offer)} its holders take ${sh(shares)} shares.`],
      solution: solution(`${sh(got.before.shares)} shares today and ${sh(got.at.shares)} at the offer. The buyer pays ${$(got.at.equityValue)}.`, [
        step(`**Today, at ${ps(price)}.** The options add this much.`, `${sh(group.count)} - ${sh(group.count)} * ${ps(group.strike)} / ${ps(price)} = ${sh(got.before.options[0].added)}`), step('The stock is below the conversion price, so the bond is still debt and adds no shares. Multiply the count by the price.',`(${sh(basic)} + ${sh(got.before.options[0].added)}) * ${ps(price)} = ${$(got.before.equityValue)}`),
        step(`**At the offer, ${ps(offer)}.** The same money buys back fewer shares, so the options add more.`, `${sh(group.count)} - ${sh(group.count)} * ${ps(group.strike)} / ${ps(offer)} = ${sh(got.at.options[0].added)}`), step('Now the bond is worth turning into stock.', `${$(bond.principal)} / ${ps(bond.conversionPrice)} = ${sh(shares)}`), step('Add them up, and multiply by the offer.', `(${plus([basic, got.at.options[0].added, shares], sh)}) * ${ps(offer)} = ${$(got.at.equityValue)}`),
        step(`The offer is ${pct(premium)} higher, and equity value is ${about(rise)} higher. In return, the ${$(bond.principal)} bond is no longer debt.`),
      ], 'A higher price brings in more shares, so count again at the price that is really paid.', `At ${ps(price)} there are ${sh(got.before.shares)} shares, because the bond is still debt. At ${ps(offer)} the options add ${sh(got.at.options[0].added)} and the bond turns into ${sh(shares)}, so it is ${sh(got.at.shares)} shares, or ${$(got.at.equityValue)}. The bond then comes out of debt.`),
      seconds: 140,
    };
  }, ['ma.public']),

  drill('ev.diluted/what-counts', 'Sort what adds new shares', [1, 2, 3], (rng, level) => {
    const price = rng.int(20, 60), counts = level === 1 ? rng.pick([{ all: 2, part: 1, none: 2 }, { all: 1, part: 2, none: 2 }]) : level === 2 ? { all: 2, part: 2, none: 2 } : { all: 2, part: 2, none: 3 }, cards = deal(rng, cardsAt(rng, price, level), counts);
    return {
      kind: 'sort', prompt: `The stock of ${companyName(rng)} trades at ${ps(price)}. How many of the shares behind each of these do you add to the basic count today?`,
      bins: [{ id: 'all', label: 'All of them' }, { id: 'part', label: 'Some of them' }, { id: 'none', label: 'None' }], cards,
      hints: ['For each one, ask two things. Would the holder take the shares today? And does the holder pay for them?', 'If holders pay, the money buys some shares back, so only part is new. If they pay nothing, all of it is new.'],
      solution: solution('Free shares count in full. Shares that holders pay for count in part. Shares that nobody would take today do not count.', cardSteps(cards), 'First, would the holder take the shares at today’s price? Then, does money come in that buys some of them back?', 'I ask whether the holder would take the shares today. If so, and nothing is paid, they all count. If the holder pays a strike, that money buys back stock, so only part of them count.'),
      seconds: [45, 60, 75][level - 1],
    };
  }),

  drill('ev.diluted/wrong-line', 'Find the mistake in a count', [2, 3], (rng, level) => {
    const v = draw(rng, (r) => {
      const price = r.pick([20, 24, 25, 30, 32, 36, 40, 45, 48, 50, 60]), at = r.int(Math.ceil(price * 0.55), Math.floor(price * 1.5)), group = (from: number, to: number) => ({ strike: r.int(Math.ceil(price * from), Math.floor(price * to)), count: r.step(2, 12, 1) });
      return { price, inside: level === 2 ? [group(0.3, 0.85)] : [group(0.3, 0.55), group(0.6, 0.88)], outside: group(1.1, 1.6), rsus: r.step(0.5, 4, 0.5), bond: { conversionPrice: at, principal: at * r.step(2, 12, 0.5) } };
    }, (x) => x.inside.every((g) => tenth((g.count * g.strike) / x.price) && g.count * (1 - g.strike / x.price) >= 0.5) && Math.abs(x.bond.conversionPrice / x.price - 1) >= 0.1 && whole(x.bond.principal / 10));
    const lines = linesAt(rng, v.price, v.inside, v.outside, v.rsus, v.bond, level), bad = rng.int(0, lines.length - 1), [text, why] = rng.pick(lines[bad].wrong);
    const choices: Option[] = lines.map((l, i) => (i === bad ? { text, correct: true, why } : { text: l.right, why: `This one is right. ${l.why}` }));
    const part = /^The .+?(?:options at \$[\d.]+|stock units|bond)/.exec(text)?.[0].replace('The', 'the') ?? 'one line';
    return {
      kind: 'choice', fixed: true, prompt: `The stock of ${companyName(rng)} trades at ${ps(v.price)}. An analyst writes down how many shares each of these adds. One line is wrong. Which one?`, options: choices,
      hints: [`Check every line against the price of ${ps(v.price)}.`, 'Options buy back at today’s price, stock units count in full, and a bond is shares or debt.'],
      solution: solution(`“${text}” ${why}`, lines.map((l, i) => step(`**${i === bad ? 'The line should say:' : 'Right:'}** ${l.right}`)), 'Today’s price decides who takes shares, and it is also the price at which the company buys back.', `The mistake is in ${part}. ${why}`),
      seconds: level === 2 ? 60 : 85,
    };
  }),
];
