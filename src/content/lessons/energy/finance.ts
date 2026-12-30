/** A letter from the bank in October. Why the limit on a producer’s loan falls faster than the oil price, what to sell first to get back under it, and what a buyer pays for land with wells on it. */
import { roundTo, same } from '~/core/num';
import { closing } from '~/finance/energy/assetdeal';
import { landPrice } from '~/finance/energy/metrics';
import { ADVANCE, PRICE_CUT, redetermine, sellWells } from '~/finance/energy/rbl';
import type { Group } from '~/finance/energy/reserves';
import { $, ask, daily, dial, each, field, keep, MADE_UP, n, options, out, pct, play, scene, solution, step, text, trap, until, whole, type Lesson } from './_kit';

/** The producer: in millions, what it owes and what the bank said in April, with oil at $80. */
const OWES = 420, APRIL = 80, OCTOBER = 65, WORTH = 800;
/** Its flowing wells. They keep 70 cents of each dollar of the oil price and cost $12.60 a barrel to run, and there are enough of them to be worth $800m to the bank in April. */
const KEEPS = 0.7, COST = 12.6, FADES = 0.15;
const WELLS: Group = { category: 'pdp', first: (WORTH * (0.1 + FADES)) / (APRIL * (1 - PRICE_CUT) * KEEPS - COST), decline: FADES, keeps: KEEPS, perBoe: COST, yearly: 0 };
function letter(price: number) {
  const { after } = redetermine({ groups: [WELLS], spring: APRIL, fall: price, drawn: OWES });
  const limit = roundTo(after.base, 6);
  return { bank: price * (1 - PRICE_CUT), worth: after.counted, limit, room: limit - OWES };
}
const THEN = letter(APRIL), NOW = letter(OCTOBER), GAP = -NOW.room;

/** What a neighbor pays for land without wells, and how much of the limit goes with each dollar of wells sold. */
const LAND = 40, CUT = 0.5;
function sell(wells: number, land: number) {
  const { closes } = sellWells({ price: wells, cut: wells * CUT });
  return { sold: wells + land, owed: OWES - wells - land, limit: NOW.limit - wells * CUT, closes, room: closes + land - GAP };
}

export const lesson: Lesson = {
  id: 'energy.finance',
  title: `It owes ${$(OWES)}. The bank just cut the limit to ${$(NOW.limit)}. Now what?`,
  blurb: 'See why the limit on an oil company’s loan can shrink overnight, and get back under it.',
  minutes: 7,
  steps: [
    text(`An oil producer in the DJ Basin borrows from its bank. In April the bank set the limit at ${$(THEN.limit)}, and the company has borrowed ${$(OWES)} of it. Then oil fell.\n\nThis morning a letter came. From today the limit is ${$(NOW.limit)}. The wells are the same ones as in April, and the company has never missed a payment.\n\n> note: ${MADE_UP}`),
    ask({
      kind: 'choice', seconds: 35,
      prompt: 'What does the letter mean for the company?',
      options: options(`It has a few months to bring the loan down by ${$(GAP)}.`, `The limit also counts for money it has borrowed already. It owes ${$(OWES)}, and only ${$(NOW.limit)} is allowed now.`, [
        [`It can keep the ${$(OWES)}, but it cannot borrow any more.`, 'That would make sense. But with this kind of loan, the limit also counts for what is already borrowed.'],
        [`It has to pay back all ${$(OWES)} at once.`, 'A bank can ask for that when a company breaks its promises. Here it only wants the part above the limit.'],
        ['Nothing, because it has paid every bill on time.', 'It has. But the bank lent against the wells, and to the bank they are worth less today.'],
      ]),
      solution: solution(`It has a few months to bring the loan down by ${$(GAP)}.`, [step('A loan like this one is backed by the oil in the ground. It is called a [[reserve-based loan]].', `${$(OWES)} - ${$(NOW.limit)} = ${$(GAP)}`)]),
    }),
    play({
      title: 'How the bank gets to its number',
      text: `It takes an oil price ${pct(PRICE_CUT)} below the market, to be careful. It asks what the flowing wells are worth at that price, and lends ${pct(ADVANCE)} of it. In April oil was at ${each(APRIL)}. What is it now?`,
      dials: [dial('price', 'Price of a barrel of oil', 'ps', APRIL, [40, 100, 5], 0)],
      work: ({ price }) => {
        const l = letter(price), oil = price / APRIL - 1, limit = l.limit / THEN.limit - 1;
        return {
          out: [out('The bank’s own price', l.bank, { unit: 'ps' }), out('The wells are worth', l.worth, { decimals: 0 }), out(`The limit, ${pct(ADVANCE)} of that`, l.limit, { decimals: 0, strong: true }), out('Room under the limit', l.room, { decimals: 0 })],
          say: `${price === APRIL ? 'This is what the bank saw in April.' : `Since April, oil is ${oil < 0 ? 'down' : 'up'} ${pct(Math.abs(oil), 0)} and the limit is ${limit < 0 ? 'down' : 'up'} ${pct(Math.abs(limit), 0)}.`} ${l.room >= 0 ? `The company could borrow another ${$(l.room)}.` : `The company owes ${$(-l.room)} more than the bank allows.`}`,
        };
      },
      goal: {
        text: `Find the oil price behind the letter, the one that makes the limit ${$(NOW.limit)}.`,
        done: ({ price }) => same(letter(price).limit, NOW.limit),
        hint: `Every $5 on the oil price moves the limit by ${$(letter(APRIL).limit - letter(APRIL - 5).limit)}.`,
        after: `Oil fell from ${each(APRIL)} to ${each(OCTOBER)}, or ${pct(1 - OCTOBER / APRIL, 0)}, and the limit fell ${pct(1 - NOW.limit / THEN.limit, 0)}. Pumping a barrel costs as much as before, so what the wells leave falls faster than the price. The limit is called the [[borrowing base]]. The bank sets it again about twice a year, and that is a [[redetermination]].`,
      },
    }),
    scene(
      ['hollis', 'I have seen this in more than one bad autumn. Every producer in the basin gets the same letter in the same weeks. They all want to sell something, and nobody gets a good price.'],
      ['renata', 'Then why would anyone borrow like this?'],
      ['theo', 'Because it is cheap. The bank can take the wells if it is not paid, and it lends only part of what they are worth. A bond costs more, but nobody can cut it in October.'],
      ['dana', 'So what does this company sell first?'],
    ),
    play({
      title: 'Get back under the limit',
      text: `A neighbor will pay up to ${$(LAND)} for land that has no wells on it yet. Others would buy flowing wells. But the limit comes from those wells. For every $10m of them that the company sells, the bank takes another ${$(10 * CUT)} off it.`,
      dials: [dial('wells', 'Flowing wells sold', 'usdm', 0, [0, 160, 10], 0), dial('land', 'Land without wells sold', 'usdm', 0, [0, LAND, 10], 0)],
      work: ({ wells, land }) => {
        const s = sell(wells, land), where = s.room < 0 ? `The company still owes ${$(-s.room)} more than the bank allows.` : s.room === 0 ? 'The loan is exactly at the limit.' : `The loan is ${$(s.room)} under the limit.`;
        return {
          out: [out('Sold in all', s.sold, { decimals: 0 }), out('Owed to the bank', s.owed, { decimals: 0 }), out('The limit', s.limit, { decimals: 0 }), out('Room under the limit', s.room, { decimals: 0, strong: true })],
          say: s.sold === 0 ? `Nothing is sold, and the company owes ${$(GAP)} more than the bank allows.` : wells ? `${where} Selling ${$(wells)} of wells helped by only ${$(s.closes)}, because the limit came down as well.` : `${where} Selling ${$(land)} of land helped by all of it, because the limit stayed where it was.`,
        };
      },
      goal: {
        text: 'Get back under the limit, and sell as little as you can.',
        done: ({ wells, land }) => { const s = sell(wells, land); return s.room >= 0 && s.sold <= LAND + (GAP - LAND) / (1 - CUT); },
        hint: 'What does the bank count, and what does it leave out? Sell what it leaves out first.',
        after: `All of the land, and then ${$((GAP - LAND) / (1 - CUT))} of wells. The bank never counted land with nothing on it, so each dollar of it closes a dollar of the gap. A dollar of flowing wells closes only 50 cents. With wells alone it would take ${$(GAP / (1 - CUT))}.`,
      },
    }),
    ask({
      kind: 'choice', seconds: 40,
      prompt: 'The neighbor offers far more for that land than anybody else. Why is it worth more to the neighbor?',
      options: options('It can drill one long well through both pieces of land.', 'A shale well goes down and then sideways, and it has to stop where the company’s land ends. With both pieces it can go on.', [
        ['It can sell more oil to the company’s customers.', 'Oil is oil. Every producer sells at the market price to whoever wants it.'],
        ['Its bank will lend it more against the new land.', 'Banks lend against wells, and a little against new ones that are almost certain to come. Empty land adds nothing.'],
        ['It expects the price of oil to go up soon.', 'Then it could buy any land. The question is why it wants this piece.'],
      ]),
      solution: solution('It can drill one long well where two short ones would have been needed.', [
        step('Say a one-mile well costs $6m, and a two-mile well through the same rock costs $9m.', '2 * $6m - $9m = $3m'),
        step('That is saved at every spot like this. It is one of the main reasons why producers buy each other. The others are more places to drill, and one head office in place of two.'),
      ]),
    }),
    ask((rng) => {
      const d = until(rng, (r) => { const acres = r.step(10_000, 40_000, 2000), production = r.step(4000, 20_000, 1000), perFlowing = r.pick([30_000, 35_000, 40_000, 45_000, 50_000]), price = (production * perFlowing + acres * r.step(10_000, 40_000, 5000)) / 1e6; return { acres, production, perFlowing, price }; }, (v) => whole(v.price / 10) && v.production * v.perFlowing > 0.25e6 * v.price && v.production * v.perFlowing < 0.65e6 * v.price), l = landPrice(d);
      return {
        kind: 'number', seconds: 60,
        prompt: `Another buyer pays ${$(d.price)} for ${n(d.acres, 0)} [[net acres]] that already make ${daily(d.production, 'boe')}. Wells like these sell for ${each(d.perFlowing)} for each daily barrel. What did the buyer pay for the wells, and what for an acre of land?`,
        fields: [
          field('wells', 'For the flowing wells', l.flowing, 'usdm', { decimals: 0, traps: [trap(d.price, 'That is the whole price. Some of it pays for land that nobody has drilled yet.')] }),
          field('acre', 'For each acre', l.perAcre, 'usd', { decimals: 0, traps: [trap(l.headline, 'That spreads the whole price over the land. Take out what the flowing wells are worth first.'), trap((l.flowing * 1e6) / d.acres, 'That is the wells over the acres. The land is what is left.')] }),
        ],
        hints: ['The flowing wells have a value of their own. Take it out before you look at the land.'],
        solution: solution(`${$(l.flowing)} for the wells, and ${each(l.perAcre)} for an acre.`, [
          step('Value the wells first.', `${n(d.production, 0)} * ${each(d.perFlowing)} = ${$(l.flowing)}`),
          step('The rest is for the land.', `${$(d.price)} - ${$(l.flowing)} = ${$(l.land)}`),
          step(`Spread it over the acres. If you had left the wells in, it would look like ${each(Math.round(l.headline))} an acre.`, `${$(l.land)} / ${n(d.acres, 0)} = ${each(l.perAcre)}`),
        ]),
      };
    }),
    ask((rng) => {
      const d = until(rng, (r) => { const before = r.step(500, 950, 50), after = r.step(300, 800, 50), part = r.pick([0.5, 0.55, 0.6, 0.65]), drawn = r.step(200, 600, 10); return { before, after, part, drawn, was: before * part, is: after * part }; }, (v) => whole(v.was / 5, v.is / 5) && v.after <= 0.82 * v.before && v.after >= 0.65 * v.before && v.drawn < 0.95 * v.was && v.drawn > 0.75 * v.was && v.drawn - v.is >= 20), gap = d.drawn - d.is;
      return {
        kind: 'recall', talk: 40, seconds: 75,
        prompt: `Your turn, out loud. “A producer has borrowed ${$(d.drawn)} against its wells. In April the bank valued the wells at ${$(d.before)} and allowed a loan of ${pct(d.part)} of that. In October it values them at ${$(d.after)}. What happens?”`,
        points: [
          { id: 'what', must: true, text: 'The limit is a borrowing base. The bank sets it again about twice a year, with its own careful oil price.' },
          { id: 'cut', must: true, text: `It drops from ${$(d.was)} to ${$(d.is)}.` },
          { id: 'gap', must: true, text: `The company owes ${$(gap)} more than the limit, and has to fix that within a few months.` },
          { id: 'how', text: 'It can pay from cash, offer the bank more wells as [[collateral]], or sell something. Selling wells lowers the limit again.' },
          { id: 'when', text: 'The cut comes when oil is low, so its own cash is short and other producers are selling too.' },
        ],
        solution: solution(`The loan has a limit called the borrowing base, and the bank sets it again about twice a year with its own careful oil price. It was ${pct(d.part)} of ${$(d.before)}, or ${$(d.was)}. Now it is ${pct(d.part)} of ${$(d.after)}, or ${$(d.is)}. The company owes ${$(d.drawn)}, so it is ${$(gap)} over and has a few months to fix that. It can pay from cash, offer the bank more wells as collateral, or sell something. If it sells wells, the limit drops again. And all of this comes when oil is low, so its own cash is short and other producers are selling too.`, [step('What the limit is, what it was and what it is now, the gap, and the ways out.')]),
        follow: [
          { ask: 'How is buying some wells different from buying the whole company?', answer: `You get the wells, and with them the duty to plug them one day. The seller keeps its debt and its office. For taxes, you write off what you paid. The price is set as of a date before closing, and from that date on the cash from the wells is yours. Say it is $500m as of January 1, the wells make $10m a month, and you close on April 1. Then you hand over ${$(closing({ price: 500, collected: [10, 10, 10] }).adjusted)}.` },
          { ask: 'Would an oil producer make a good leveraged buyout?', answer: 'Usually not. Its cash moves with the oil price, and it has to keep drilling to stay the same size. Say it has $100m of EBITDAX, $45m of interest and needs $60m of new wells. Then it is $5m short before oil has fallen at all. Old wells that fade slowly, with most of the oil hedged, can carry some debt.' },
          { ask: 'The line is full and its stock is cheap. How else can it raise money?', answer: 'It can share the next wells. An investor pays most of the cost and takes most of the cash until it has earned an agreed return. After that, most of the cash goes to the company. That is called a DrillCo. Or it sells its minerals or its pipelines, and from then on pays a royalty or a fee on its own oil.' },
        ],
      };
    }),
    keep('When oil falls, the limit on a producer’s loan falls faster, just when cash is short. To get back under it, sell what the bank does not count before you sell the wells it does.'),
  ],
};
