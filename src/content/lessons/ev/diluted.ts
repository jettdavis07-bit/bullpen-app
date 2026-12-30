/** Everybody a buyer has to pay: options one price at a time, then a bond that would rather be shares. */
import { a } from '~/core/fmt';
import { countShares, treasury, type Stack } from '~/finance/dilution';
import { $, ask, dial, fact, facts, field, keep, n, options, out, play, ps, scene, solution, step, text, trap, until, whole, type Lesson } from './_kit';

const OFFER = 25, BASIC = 40, OLD = { count: 4, strike: 10 }, NEW = { count: 5, strike: 22 }, BOND = { principal: 120, conversionPrice: 30 }, SWAP = BOND.principal / BOND.conversionPrice;
const target: Stack = { basicShares: BASIC, options: [OLD, NEW], convertibles: [BOND] }, at = (price: number) => countShares(target, price);
const said = BASIC * OFFER, bill = at(OFFER).shares * OFFER, gain = (o: { count: number; strike: number }) => o.count * (OFFER - o.strike);
/** New shares from each group at a price, in the order they wake up. */
const groups = (price: number) => [treasury([OLD], price).rows[0].added, treasury([NEW], price).rows[0].added, at(price).convertibles];
const million = (v: number) => `${n(v, 2)} million`, roughly = (v: number) => (whole(v * 10) ? n(v, 1) : `about ${n(v, 1)}`);

export const lesson: Lesson = {
  id: 'ev.diluted',
  title: `${ps(OFFER)} a share for ${BASIC} million shares. Why is $1bn too little?`,
  blurb: 'Who else has to be paid when somebody buys a company, and how to count them.',
  minutes: 7,
  steps: [
    text(`Your client wants to buy a company that makes camping stoves. The stock is at $20. There are ${BASIC} million shares, and the client offers ${ps(OFFER)} for each one. The press release says the price is $1bn.\n\nAt nine in the morning, the banker on the other side calls. “Nice offer,” she says. “You are ${$(bill - said)} short.”`),
    ask({
      kind: 'choice', seconds: 25,
      prompt: 'Make a guess first. Who did your client forget?',
      options: options('People who were promised shares at an old price', `They hold [[stock options]], and at ${ps(OFFER)} those are worth using.`, [
        ['Shareholders who do not want to sell', `Their shares are already in the ${BASIC} million.`],
        ['The bank that lent the company money', 'It has to be paid as well. But that is on top of the price of the shares, and she is talking about the shares.'],
        ['Suppliers with unpaid bills', 'The company pays those as it always does, whoever owns it.'],
      ]),
      solution: solution('People who work there and hold options.', [
        step(`An option is the right to buy a share at a set price, the [[strike price]]. Years ago the staff got ${OLD.count} million options at ${ps(OLD.strike)}, and later ${NEW.count} million more at ${ps(NEW.strike)}.`),
        step(`At ${ps(OFFER)} each of them is owed the difference between the offer and their own price.`, `${OLD.count}m * (${ps(OFFER)} - ${ps(OLD.strike)}) + ${NEW.count}m * (${ps(OFFER)} - ${ps(NEW.strike)}) = ${$(gain(OLD) + gain(NEW))}`),
      ]),
    }),
    play({
      title: 'Turn the options into shares',
      text: `Bankers count the same thing in shares, with the [[treasury stock method]]. They assume the holders pay ${ps(OLD.strike)} for each share they get, and that the company spends the money buying back its own stock at the offer price. Here is the older group, ${OLD.count} million options at ${ps(OLD.strike)}.`,
      dials: [dial('offer', 'Offer per share', 'ps', OFFER, [5, 40, 1], 0)],
      work: ({ offer }) => {
        const r = treasury([OLD], offer).rows[0];
        return {
          out: [out('Shares they get', r.inTheMoney ? r.count : 0, { unit: 'shares', decimals: 2 }), out('Money they pay in', r.paid, { decimals: 0 }), out('Bought back with it', r.bought, { unit: 'shares', decimals: 2 }), out('New shares', r.added, { unit: 'shares', decimals: 2, strong: true })],
          say: offer < OLD.strike ? `Nobody pays ${ps(OLD.strike)} for a share that fetches ${ps(offer)}, so these options add nothing.`
            : offer === OLD.strike ? `At ${ps(offer)} nobody gains anything by using one, so these options add nothing.`
            : `At ${ps(offer)}, their ${$(r.paid)} buys back ${million(r.bought)} shares. The other ${million(r.added)} are new, worth ${$(r.added * offer)}.`,
        };
      },
      goal: {
        text: 'Find the offer at which exactly half of these options turn into new shares.',
        done: ({ offer }) => treasury([OLD], offer).rows[0].added === OLD.count / 2,
        hint: 'Then the money they pay in has to buy back the other half.',
        after: `At twice the strike price, their money buys back half. The higher the offer, the less it buys back, and the more of these options count.`,
      },
    }),
    scene(
      ['renata', 'Does the company really buy back all that stock?'],
      ['theo', 'No. It is a way of counting. Holders pay for part of each share themselves, and we only count the part they do not pay for.'],
      ['renata', 'What about people who were promised shares for free?'],
      ['theo', 'Those are [[restricted stock units]]. Nobody pays anything in, so nothing is bought back and every one of them counts.'],
      ['dana', `The ${BASIC} million are the [[basic shares]]. Put everybody in and you get the [[diluted shares]]. Take each group of options by itself, and never average the strike prices, because one group can be worth using while another is not.`],
    ),
    play({
      title: 'Now everybody',
      text: `At ${ps(OFFER)} the two groups of options add ${n(at(OFFER).options)} million shares, and that is her ${$(bill - said)}. There is also a [[convertible debt|convertible bond]]. Its holders can have their ${$(BOND.principal)} back, or ${SWAP} million shares if they prefer.`,
      dials: [dial('offer', 'Offer per share', 'ps', OFFER, [20, 35, 1], 0)],
      work: ({ offer }) => {
        const c = at(offer), swapped = SWAP * offer;
        return {
          out: [out('Basic shares', c.basic, { unit: 'shares', linked: true }), out('New from options', c.options, { unit: 'shares' }), out('New from the bond', c.convertibles, { unit: 'shares' }), out('Diluted shares', c.shares, { unit: 'shares', strong: true }), out('Price for all of them', c.shares * offer, { decimals: 0 }), out('Bond counted as debt', c.convertibleDebt, { decimals: 0 })],
          say: `${offer > NEW.strike ? 'Both groups of options count.' : `Only the ${ps(OLD.strike)} options count.`} The bond’s ${SWAP} million shares would be worth ${$(swapped)}, ${swapped > BOND.principal ? 'so its holders want the shares' : swapped === BOND.principal ? 'the same as the money, so its holders gain nothing by swapping' : 'so its holders want their money'}.`,
          chart: { kind: 'stack', title: 'New shares from each group, in millions', labels: [`First offer, ${ps(OFFER)}`, `This offer, ${ps(offer)}`], series: [`Options at ${ps(OLD.strike)}`, `Options at ${ps(NEW.strike)}`, 'Bond'].map((name, i) => ({ name, values: [groups(OFFER)[i], groups(offer)[i]] })), unit: 'num' },
        };
      },
      goal: {
        text: 'Find the lowest offer at which all of these people want shares.',
        done: ({ offer }) => at(offer).convertibleDebt === 0 && at(offer - 1).convertibleDebt > 0,
        hint: `The bondholders come last. When are ${SWAP} million shares worth more than ${$(BOND.principal)}?`,
        after: `Above ${ps(BOND.conversionPrice)} the bond counts as ${SWAP} million shares and stops being debt. Count it one way or the other, never both. And count everybody again whenever the offer moves, because each price has its own number of shares.`,
      },
    }),
    ask((rng) => {
      const v = until(rng, (r) => { const price = r.pick([20, 24, 25, 30, 32, 40]), strike = r.step(8, price - 4, 1); return { price, strike, count: r.int(3, 12), high: price + r.pick([3, 5, 8]), more: r.int(2, 8), basic: r.step(50, 95, 5), units: r.step(0.5, 2, 0.5) }; }, (x) => whole((x.count * x.strike * 10) / x.price) && x.strike * 4 >= x.price && x.count * (x.price - x.strike) - x.more * (x.high - x.price) > x.price);
      const row = treasury([{ count: v.count, strike: v.strike }], v.price).rows[0], c = countShares({ basicShares: v.basic, options: [{ count: v.count, strike: v.strike }, { count: v.more, strike: v.high }], rsus: v.units }, v.price);
      return {
        kind: 'number', seconds: 75,
        prompt: `Another company’s stock is at ${ps(v.price)}. How many shares count today?`,
        show: [facts([fact('Basic shares', v.basic, 'shares', 0), fact(`Options at ${ps(v.strike)}`, v.count, 'shares', 0), fact(`Options at ${ps(v.high)}`, v.more, 'shares', 0), fact('Restricted stock units', v.units, 'shares', 1)])],
        fields: [
          field('options', 'New shares from options', c.options, 'shares', { decimals: 1, traps: [
            trap(v.count, `That counts each option as a whole new share. Their holders pay in ${$(row.paid)}, and that buys some shares back.`),
            trap(row.bought, 'Those are the shares that were bought back. The new ones are what is left.'),
            trap(v.count + v.more, `That counts every option in full. Nobody would use the ones at ${ps(v.high)} today, and holders of the others pay something in.`),
            trap(c.options - (v.more * (v.high - v.price)) / v.price, `That averages the two strike prices. Nobody would use the ones at ${ps(v.high)} today, so they must not pull the others down.`),
          ] }),
          field('shares', 'Diluted shares', c.shares, 'shares', { decimals: 1, traps: [trap(v.basic + c.options, 'The stock units are missing. They cost their holders nothing, so all of them count.'), trap(v.basic + v.units, 'The options are missing. One group of them is worth using today.')] }),
        ],
        hints: ['Take each group of options by itself. Is the stock above its strike price?', `The holders of those ${v.count} million options pay in ${$(row.paid)}. How many shares does that buy at ${ps(v.price)}?`],
        solution: solution(`${n(c.shares, 1)} million shares.`, [
          step(`Nobody would pay ${ps(v.high)} for a ${ps(v.price)} share, so that group adds nothing. The other one is worth using. Its holders pay in ${$(row.paid)}, and the company buys back shares with it.`, `${$(row.paid)} / ${ps(v.price)} = ${n(row.bought, 1)}m`),
          step('The rest of that group is new.', `${v.count}m - ${n(row.bought, 1)}m = ${n(row.added, 1)}m`),
          step('Add the basic shares and all of the stock units.', `${v.basic}m + ${n(row.added, 1)}m + ${n(v.units, 1)}m = ${n(c.shares, 1)}m`),
        ]),
      };
    }),
    ask((rng) => {
      const { price, strike, count, basic } = until(rng, (r) => ({ price: r.pick([20, 25, 30, 40]), strike: r.step(10, 32, 1), count: r.pick([5, 6, 8, 10, 12]), basic: r.step(60, 95, 5) }), (x) => x.strike < x.price - 3 && whole((x.count * x.strike) / x.price)), offer = price * 1.5;
      const count1 = (p: number) => treasury([{ count, strike }], p).rows[0], now = count1(price), then = count1(offer);
      return {
        kind: 'recall', talk: 40, seconds: 65,
        prompt: `Your turn, out loud. “A company has ${basic} million basic shares at ${ps(price)}, and ${count} million options with ${a(ps(strike))} strike. Walk me through the treasury stock method.”`,
        points: [
          { id: 'in', must: true, text: `The stock is above the ${ps(strike)} strike, so all ${count} million options are used.` },
          { id: 'back', must: true, text: `Holders pay in ${$(now.paid)}, and at today’s ${ps(price)} that buys back ${n(now.bought)} million shares.` },
          { id: 'new', must: true, text: `That leaves ${n(now.added)} million new shares, so ${n(basic + now.added)} million in all.` },
          { id: 'again', text: 'Says the count changes with the price, so it has to be done again for an offer.' },
        ],
        solution: solution(`I get to ${n(basic + now.added)} million shares. The stock is above the strike, so I assume all ${count} million options are used. Their holders pay ${ps(strike)} each, which is ${$(now.paid)}. I assume the company spends that buying its own stock at ${ps(price)}, and that gets it ${n(now.bought)} million shares. So ${count} million go out, ${n(now.bought)} million come back, and ${n(now.added)} million are new.`, [step('In one line, the part of each option its holder does not pay for.', `${count}m * (1 - ${ps(strike)} / ${ps(price)}) = ${n(now.added)}m`)]),
        follow: [
          { ask: `Somebody offers ${ps(offer)} a share. What changes?`, answer: `I count again. At ${ps(offer)}, the same ${$(now.paid)} buys back only ${roughly(then.bought)} million shares, so the options add ${roughly(then.added)} million.` },
          { ask: 'What if it also has a bond that converts into shares?', answer: 'I compare the price with the conversion price. Above it, I count the shares and take the bond out of debt. Below it, the bond stays in debt and adds no shares.' },
          { ask: 'The income statement already gives a diluted count. Why not use that one?', answer: 'It is an average over a past period, and I need the count today. I start from the basic shares on the cover of the latest 10-K or 10-Q, and add the rest myself at the price we are talking about.' },
        ],
      };
    }),
    keep('An option counts when the price is above its strike, and only for the part its holder does not pay for. Every price has its own share count, so when the offer moves, count again.'),
  ],
};
