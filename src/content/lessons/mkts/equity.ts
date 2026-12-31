/** A company goes public at $20 and closes at $26. Who paid for that, and what it costs to raise money again a year later. */
import { convertibleBond, followOn, greenshoe, ipo } from '~/finance/credit/equity';
import { $, ask, dial, field, keep, millions, options, out, pct, play, ps, scene, solution, step, text, trap, type Lesson } from './_kit';

/** Shares in millions. The market is ready to pay $26 whatever the banks charge the evening before. */
const DEAL = { existing: 30, primary: 8, price: 20, close: 26 }, FOUNDER = 12;
const real = ipo(DEAL), all = DEAL.primary * DEAL.close;
/** Another IPO, whose stock went down. The banks sold 15% more than the company did. */
const OTHER = { base: 20, price: 15 }, down = greenshoe({ ...OTHER, later: 12 }), up = greenshoe({ ...OTHER, later: 18 });
/** A year later: $120m, five years, 2% and not 8%, and a right to shares at $40. */
const bond = convertibleBond({ amount: 120, coupon: 0.02, straight: 0.08, years: 5, stock: 30, conversionPrice: 40 });
const saved = bond.saved * 5;

export const lesson: Lesson = {
  id: 'mkts.equity',
  title: 'The stock jumped 30% on its first day. Who paid for that?',
  blurb: 'An IPO from the first meeting to the first day, and two ways to raise money after it.',
  minutes: 7,
  steps: [
    text(`A company that builds pizza ovens went public this morning. Last night it sold ${DEAL.primary} million new shares at $${DEAL.price} each, so it raised ${$(real.raised)}. Tonight the stock closed at $${DEAL.close}.\n\nThe founder is on every business channel, smiling. “Up 30% on the first day,” says the presenter. “What a success.”`),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'Who got the money from that 30%?',
      options: options('The investors who bought shares at $20 last night.', 'They paid $20 for something that others will buy from them today at $26.', [
        ['The company, because its shares are now worth more.', 'It sold its new shares last night, at $20. It gets nothing from what they do after that.'],
        ['The banks, because they were selling the shares.', 'They are paid a fee, which is a part of what was raised at $20.'],
        ['Nobody, because it is only a gain on paper.', 'Anyone who bought last night can sell for cash today, and some of them do.'],
      ]),
      solution: solution('The investors who bought last night.', [step('The company sold its shares before trading began, at a price that no longer moves. The cash arrives about a day after the first trades, and it is still $20 a share. Each share it sold for $20 is worth $26 to the person who bought it.', `${DEAL.primary}m * ($${DEAL.close} - $${DEAL.price}) = ${$(real.leftOnTable!)}`)]),
    }),
    play({
      title: 'You set the price',
      text: `It is the evening before. The company sells ${DEAL.primary} million new shares, and you decide the price. Assume that the market will pay $${DEAL.close} tomorrow whatever you charge tonight.`,
      dials: [dial('price', 'Price tonight', 'usd', DEAL.price, [16, 30, 1], 0)],
      work: ({ price }) => {
        const r = ipo({ ...DEAL, price }), gain = r.leftOnTable!;
        return {
          out: [out('The company raises', r.raised, { decimals: 0 }), out('Buyers gain tomorrow', gain, { decimals: 0, strong: true }), out('The two together', r.raised + gain, { decimals: 0 }), out('First-day jump', r.jump!, { unit: 'pct' })],
          say: gain > 0 ? `The company raises ${$(r.raised)}, and the buyers make ${$(gain)} by tomorrow evening.` : gain === 0 ? 'The stock closes where you sold it. The buyers took a risk and gained nothing for it.' : `The buyers lose ${$(-gain)} on the first day. They will be careful the next time this company sells shares.`,
        };
      },
      goal: {
        text: 'Leave the buyers with a gain, but one of less than $20m.',
        done: ({ price }) => { const gain = ipo({ ...DEAL, price }).leftOnTable!; return gain > 0 && gain < 20; },
        hint: 'Every dollar on the price moves both amounts, in opposite directions.',
        after: `$24 or $25. The two amounts always add up to ${$(all)}, which is what the market would pay for these shares. So each dollar that buyers gain on the first day is a dollar the company did not get. Bankers call it money left on the table.`,
      },
    }),
    scene(
      ['renata', `The company gave away ${$(real.leftOnTable!)}. Why is the founder smiling?`],
      ['theo', `The founder kept ${FOUNDER} million shares, and those are worth ${$(FOUNDER * (DEAL.close - DEAL.price))} more than last night. That is easier to see than money the company never got.`],
      ['dana', 'And some jump is normal. Since 1980 the average first day in the US has been close to 20%, because buyers want something for going first. So say both: it sold well, and it could have raised more.'],
    ),
    ask({
      kind: 'order', seconds: 60, first: 'First', last: 'Last',
      prompt: '“Walk me through an IPO.” Put the steps in order.',
      items: [
        'The company picks its banks and gets its accounts audited.',
        'It files an [[S-1]] with the SEC, which sends back questions.',
        'The banks set a price range.',
        'Management meets investors, and the banks collect orders.',
        'The price is agreed in the evening. Trading starts the next day.',
        'Insiders are allowed to sell.',
      ],
      hints: ['Investors need to have read about the company, and to know roughly what a share costs, before they order any.'],
      solution: solution('Banks, filing, range, meetings, price, and months later the insiders.', [
        step('The filing says what the company does, what it earns and what could go wrong. The SEC checks that it tells investors enough. It does not say whether the stock is a good buy.'),
        step('The meetings are the [[roadshow]]. They take a week or two, and the orders decide where in the range the price ends up, or outside it.'),
        step('Insiders usually promise not to sell for 180 days. That is the [[lock-up period|lock-up]].'),
      ]),
    }),
    ask({
      kind: 'choice', seconds: 40,
      prompt: `One more detail, from another IPO. That company sold ${OTHER.base} million shares at $${OTHER.price}. Its banks sold ${OTHER.base + down.owed} million, so they still owe ${down.owed} million that they do not have. They have the right to buy those from the company at $${OTHER.price}. Now the stock is at $12. Where do they get them?`,
      options: options('In the market, at $12.', 'It is $3 cheaper there. And a buyer like that helps to hold the price up, which is why the banks sell too many in the first place.', [
        ['From the company, at $15.', 'They may, but nobody pays $15 for a share that costs $12 in the market. They do this when the price goes up.'],
        ['From the founder, at $12.', 'The founder promised not to sell for months, and owes the banks nothing.'],
        ['From the first buyers, at $15.', 'Those sales are final. The buyers may keep their shares or sell them to anyone.'],
      ]),
      solution: solution('In the market. The right to buy more from the company is called the [[greenshoe]].', [
        step(`Price down: the banks buy the ${down.fromMarket} million shares in the market, and that supports the price.`),
        step(`Price up: they buy them from the company at $${OTHER.price}. It sells 15% more shares, which is the most that is allowed, and raises more money.`, `${up.fromCompany}m * $${OTHER.price} = ${$(up.raised - down.raised)}`),
      ]),
    }),
    text(`A year has gone by. The stock is at $30, and the company needs $120m for a second factory. It could sell new shares, a little below $30. That is a [[follow-on offering|follow-on]].\n\nOr it could borrow. A normal bond would cost 8% a year. Some investors would take only 2%, if they may swap the bond for shares at $40 each, which makes 3 million shares. That is a [[convertible debt|convertible bond]].`),
    play({
      title: 'What does the cheap bond cost?',
      text: 'The bond runs for five years. Then the holders choose: their $120m back, or 3 million shares. You decide where the stock is by then. Leave tax and timing out of it.',
      dials: [dial('stock', 'Stock price in five years', 'usd', 30, [20, 80, 2], 0)],
      work: ({ stock }) => {
        const e = bond.atEnd(stock);
        return {
          out: [out('Interest saved', e.savedInAll, { decimals: 0 }), out('Shares handed over', e.shares, { unit: 'shares' }), out('Worth above the $120m', e.given, { decimals: 0 }), out('Saved in the end', e.savedInAll - e.given, { decimals: 0, strong: true })],
          say: e.converts ? `The holders take shares worth ${$(e.shares * stock)} for the $120m they lent. ${e.given < e.savedInAll ? 'The interest saved still makes up for the difference.' : e.given === e.savedInAll ? 'The difference is exactly the interest saved.' : 'The difference is more than the interest saved.'}` : `${stock === 40 ? 'Bond and shares are worth the same' : 'The shares are worth less than the bond'}, so the holders ask for their $120m. The company had a cheap loan.`,
        };
      },
      goal: {
        text: 'Find the price at which the convertible and the normal bond cost the same.',
        done: ({ stock }) => stock === 52,
        hint: `The company saves ${$(saved)} of interest. How far above $40 do 3 million shares have to go to use that up?`,
        after: `$52. Below that the company borrowed cheaply. Above it, each further dollar costs the old shareholders another $3m, and nobody knows on the first day how far it will go. A convertible is cheap when the stock does badly and expensive when it does well.`,
      },
    }),
    ask((rng) => {
      const [existing, newShares, discount] = rng.pick([[40, 10, 0.05], [80, 20, 0.05], [60, 20, 0.04], [90, 10, 0.05]]), price = rng.pick([20, 30, 40, 50]), r = followOn({ existing, price, newShares, discount });
      return {
        kind: 'number', seconds: 70,
        prompt: `Now the follow-on, at another company. It has ${existing} million shares at $${price}. To sell ${newShares} million new ones in one night it goes ${pct(discount)} below the market. How much does it raise, and what should a share be worth afterward, if the sale tells people nothing new?`,
        fields: [
          field('raised', 'Raised', r.raised, 'usdm', { traps: [trap(price * newShares, 'That is at the market price. The new shares are sold a little below it.')] }),
          field('fair', 'Worth of a share afterward', r.fair, 'usd', { decimals: 2, within: { abs: 0.011 }, traps: [trap((existing * price) / (existing + newShares), 'That counts the new shares and forgets the cash they brought in.'), trap(r.offer, 'That is what the new shares sold for. The old ones were worth more, so the average is higher.')] }),
        ],
        hints: ['What was the company worth before, and how much cash came in? Divide by all the shares.'],
        solution: solution(`It raises ${$(r.raised)}, and a share should be worth ${ps(r.fair)}.`, [
          step('The new shares sell below the market.', `${newShares}m * ${ps(r.offer)} = ${$(r.raised)}`),
          step('Add the cash to what the company was worth, and divide by all the shares.', `(${millions(existing * price)} + ${millions(r.raised)}) / ${existing + newShares}m = ${ps(r.fair)}`),
          step(`So the new shares themselves cost the old holders only ${ps(r.cost)} each. The stock usually falls further than that, because investors ask why managers sell shares at this price.`),
        ]),
      };
    }),
    ask({
      kind: 'recall', talk: 40, seconds: 75,
      prompt: 'Your turn, out loud. “Walk me through an IPO.” Use the oven company for the numbers.',
      points: [
        { id: 'file', must: true, text: 'The company picks banks and files an S-1, and the SEC asks questions.' },
        { id: 'meet', must: true, text: 'The banks set a range. Management meets investors while the banks collect orders.' },
        { id: 'price', must: true, text: 'The price is agreed the evening before trading.' },
        { id: 'sum', text: `A sum: 8 million shares at $20 raise ${$(real.raised)}, less the banks’ fee.` },
        { id: 'lock', text: 'Insiders usually cannot sell for 180 days.' },
      ],
      solution: solution(`The company picks its banks, and together they write an S-1 with its accounts, its business and its risks. The SEC reads it and asks questions. Then the banks set a price range, and management meets investors for a week or two while the banks collect orders. The evening before trading they agree on a price and decide who gets shares. If it sells 8 million shares at $20, it raises ${$(real.raised)}, less a fee of up to 7%. Insiders usually agree not to sell for 180 days.`, [step('Banks, filing, range, meetings, price. Then one sum, and the lock-up.')]),
      follow: [
        { ask: 'It closed at $26. Was it a good IPO?', answer: `Good for the people who got shares. The company raised ${$(real.raised)} for shares that were worth ${$(all)} a day later. Some jump is normal, so I would ask how strong the orders were and why the price was not higher.` },
        { ask: 'Why does a stock usually fall when a listed company sells more shares?', answer: 'The new shares are sold a bit below the market, and investors wonder whether managers think the stock is expensive. Earnings per share also fall until the money is put to work.' },
        { ask: 'Why would a good company choose to stay private?', answer: 'Being listed costs money every year, for audits, lawyers and reports. The company has to publish its results, and its competitors read them. Shareholders may want profit sooner than the business can give it. If it earns enough to grow, or private funds will invest, it may not need the market.' },
      ],
    }),
    keep('The company sells its shares the evening before trading starts, at one fixed price. What the stock gains on the first day goes to the people who got shares, and the company could have raised it.'),
  ],
};
