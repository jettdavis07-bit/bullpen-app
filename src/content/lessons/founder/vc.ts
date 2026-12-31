/** A fund loves a good small company and says no. The sum behind it: what two winners have to bring back, and how a sale years away becomes the price today. */
import { same } from '~/core/num';
import { fundResult, returnTheFund, winnersNeeded } from '~/finance/startup/fund';
import { ventureMethod } from '~/finance/startup/valuation';
import { $, an, ask, dial, field, keep, out, pct, play, scene, solution, step, text, trap, until, whole, x, type Lesson } from './_kit';

/** The fund: 25 checks. Most fail, some give the money back, and two have to do the rest. */
const FUND = 100, CHECK = 4, FAIL = 15, SOME = 8, BIG = 2, TARGET = 3;
const GOOD_SALE = 60, YEARS = 7;
const back = ({ some, big }: Record<string, number>) => { const fromSome = SOME * CHECK * some, fromBig = BIG * CHECK * big; return { fromSome, fromBig, times: (fromSome + fromBig) / FUND }; };
/** What each winner has to return when the eight only give the money back. */
const EACH = winnersNeeded({ size: FUND, target: TARGET, check: CHECK, others: [{ companies: FAIL, multiple: 0 }, { companies: SOME, multiple: 1 }], winners: BIG });
/** Her sum, from the sale back to today. When she would need more than all of it, there is no price, and what comes out is below zero. */
const WANTS = 10, LATER = 0.4;
function price(exit: number) {
  const atEnd = (CHECK * WANTS) / exit, now = atEnd / (1 - LATER);
  return now < 1 ? ventureMethod({ amount: CHECK, exit, years: YEARS, multiple: WANTS, dilution: LATER }) : { atEnd, now, pre: CHECK / now - CHECK };
}

export const lesson: Lesson = {
  id: 'founder.vc',
  title: 'They loved it and said no. What sum did they do?',
  blurb: 'A fund starts from a sale that is years away. Its price comes out of that number, and so does its answer.',
  minutes: 8,
  steps: [
    text(`Your company makes software for wedding photographers. It earns a little money, and the customers stay. With ${$(CHECK)} you could grow faster, and in seven years somebody might pay ${$(GOOD_SALE)} for it.\n\nYou ask a [[venture capital]] fund. The partner says it is one of the best-run companies she has seen all year. Then she says no.`),
    ask({
      kind: 'choice', seconds: 45,
      prompt: `Her fund has ${$(FUND)}, and puts ${$(CHECK)} into each of 25 companies. Why the no?`,
      options: [
        { text: 'Even if all goes well, your sale is too small to matter to her fund', correct: true, why: 'She buys companies that could pay for all the ones that fail. At its best, yours pays for a few.' },
        { text: 'Your company earns too little money today', why: 'Many of the companies she buys earn nothing at all yet. She looks at what they could become.' },
        { text: 'There is too much risk that your company fails', why: 'She expects more than half of her companies to fail. Yours is safer than most of them.' },
        { text: `${$(CHECK)} is too much money for one company`, why: `It is the same ${$(CHECK)} that the other companies get.` },
      ],
      solution: solution(`A ${$(GOOD_SALE)} sale is a very good day for you, and it hardly moves her fund.`, [
        step(`Say she gets 20% of the company, and it sells for ${$(GOOD_SALE)}.`, `20% * ${$(GOOD_SALE)} = $12m`),
        step('That is three times her money, and she would be pleased with it.', `$12m / ${$(CHECK)} = 3x`),
        step(`But she has ${$(FUND)} to pay back, and most of her companies will return less than they took. How much does she need from the few that work? Try it.`),
      ]),
    }),
    play({
      title: 'Run her fund for a minute',
      text: `Leave out her fees: the ${$(FUND)} is spent, ${$(CHECK)} at a time. Fifteen companies fail and return nothing. Eight do all right. Two are the winners. You choose what each kind brings back, as a multiple of its ${$(CHECK)}.`,
      dials: [dial('some', 'Each of the eight returns', 'x', 1, [0, 5, 0.5], 1), dial('big', 'Each of the two returns', 'x', 10, [1, 50, 0.5], 1)],
      work: (v) => {
        const b = back(v);
        return {
          out: [out('From the eight', b.fromSome), out('From the two', b.fromBig), out('The fund returns', b.times, { unit: 'x', decimals: 2, strong: true })],
          say: b.times < 1 - 1e-9 ? 'The people who gave her the money lose some of it.' : b.times < TARGET - 1e-9 ? 'The people who gave her the money get it back. A good fund would give them more.' : 'This is a good fund, and she can raise the next one.',
        };
      },
      goal: {
        text: 'A good fund returns about three times its money. Get there.',
        done: (v) => back(v).times >= TARGET - 1e-9,
        hint: `She needs ${$(FUND * TARGET)} in all. Even if you double what the eight return, how much is that?`,
        after: `With the eight at 1x, each winner has to bring back ${$(EACH.each)}, which is ${x(EACH.multiple)} its money. Say all ten that survive were like yours, and returned three times the money. That is only ${$((SOME + BIG) * CHECK * 3)}, and she needs ${$(FUND * TARGET)}. She does not know yet which two will win. So every company she buys has to be able to get that big.`,
      },
    }),
    scene(
      ['renata', 'Is it really that lopsided?'],
      ['dana', 'One study looked at more than 21,000 investments made over ten years. About two in three lost money. One in 25 returned ten times or more.'],
      ['theo', 'So everything hangs on that one. People call it a [[power law]].'],
      ['hollis', 'Then what can she pay for a company that might be the one? Start at the end.'],
    ),
    play({
      title: 'Now do her other sum',
      text: `She wants ten times her ${$(CHECK)}, so ${$(CHECK * WANTS)}, on the day of the sale. Before that day, later rounds will sell ${pct(LATER)} of the company in all, and that shrinks her part too.`,
      dials: [dial('exit', 'It could sell for', 'usdm', GOOD_SALE, [60, 1000, 20])],
      work: ({ exit }) => {
        const p = price(exit);
        return {
          out: [out('She needs on that day', p.atEnd, { unit: 'pct' }), out('So she needs today', p.now, { unit: 'pct' }), out('Your price, pre-money', p.pre, { strong: true, decimals: 1 })],
          say: p.now < 1 ? `${$(CHECK)} for ${pct(p.now)} makes the company worth ${$(p.pre + CHECK)} with her money in it.` : 'She would need more than the whole company. There is no price at which this works for her.',
        };
      },
      goal: {
        text: 'You want $20m pre-money. Find the sale she has to believe in.',
        done: ({ exit }) => same(price(exit).pre, 20),
        hint: `At $20m pre-money her ${$(CHECK)} buys a sixth of the company. How much of that is left on the day of the sale?`,
        after: 'She has to believe in $400m. Nothing you earn today is in this sum. The price comes from three guesses: what you could sell for, how much later rounds will sell, and how many times her money she needs. Those are the three things you can argue about. At $60m no price works, so she could say no before you named one.',
      },
    }),
    ask((rng) => {
      const d = until(rng, (r) => { const size = r.pick([64, 80, 90, 100, 128, 160, 180, 200]), owns = r.pick([0.2, 0.25]), sold = r.pick([0.2, 0.25]), offer = r.pick([25, 40, 50, 75, 80]), t = returnTheFund({ size, owns, rounds: [sold, sold], offer }); return { size, owns, sold, offer, part: t.rows[2].owns, sale: t.rows[2].sale, gets: t.fromOffer! }; }, (y) => whole(y.sale, y.gets * 10) && y.sale >= 8 * y.offer);
      return {
        kind: 'number', seconds: 90,
        prompt: `Another founder took the money. She sold ${pct(d.owns)} of her company to ${an($(d.size))} fund. After that, two rounds each sold ${pct(d.sold)} of it to others. Now somebody offers ${$(d.offer)} for the whole company, and every owner simply gets a part of the price. What does the fund get? And what would the company have to sell for, to pay back the whole fund?`,
        fields: [
          field('gets', 'The fund gets', d.gets, 'usdm', { decimals: 1, traps: [trap(d.offer * d.owns, 'That is their part on the first day. Each later round shrank it.'), trap(d.offer * d.owns * (1 - d.sold), 'That is their part after one round. There were two.')] }),
          field('sale', 'The sale that pays back the fund', d.sale, 'usdm', { traps: [trap(d.size / d.owns, 'That would be enough only if they still had their first part.'), trap(d.size, 'Then the fund would have to own the whole company.')] }),
        ],
        hints: ['Each round leaves everybody with a part of what they had. Do that twice.', 'What sale makes their part worth the whole fund?'],
        solution: solution(`The fund gets ${$(d.gets)}, and it would take a sale of ${$(d.sale)}.`, [
          step('Two rounds shrink their part.', `${pct(d.owns)} * (1 - ${pct(d.sold)}) * (1 - ${pct(d.sold)}) = ${pct(d.part, 2)}`),
          step('Their part of the offer.', `${pct(d.part, 2)} * ${$(d.offer)} = ${$(d.gets)}`),
          step('The sale at which that part is worth the whole fund.', `${$(d.size)} / ${pct(d.part, 2)} = ${$(d.sale)}`),
          step(`So an offer that could change the founder’s life does little for the fund, and some investors can block a sale. Before you sign, ask them what they would say to an offer like this. Ask a lawyer what their vote can stop.`),
        ]),
      };
    }),
    ask((rng) => {
      const q = until(rng, (r) => { const amount = r.pick([2, 3, 4, 5, 6, 8, 10]), exit = r.pick([200, 300, 400, 500, 600, 800, 1000]), later = r.pick([0.2, 0.25, 0.4, 0.5]), end = (10 * amount) / exit; return { amount, exit, later, end, now: end / (1 - later) }; }, (y) => whole(y.amount / y.now, y.end * 1000) && y.now > 0.1 && y.now < 0.3 && !(y.amount === CHECK && y.exit === 400));
      const d = { ...q, ...ventureMethod({ amount: q.amount, exit: q.exit, years: YEARS, multiple: 10, dilution: q.later }) };
      return {
        kind: 'recall', talk: 45, seconds: 80,
        prompt: `Your turn, out loud. “I am putting in ${$(d.amount)} and I want ten times my money. I think you could sell for ${$(d.exit)} in seven years, and later rounds will sell ${pct(d.later)} of the company. What can I pay today?”`,
        points: [
          { id: 'back', must: true, text: `Starts from the sale: ten times ${$(d.amount)} is ${$(d.back)}, which is ${pct(d.atEnd)} of ${$(d.exit)}.` },
          { id: 'later', must: true, text: `Allows for the later rounds, so they need ${pct(d.now)} today.` },
          { id: 'price', must: true, text: `Gets to ${$(d.post)} post-money and ${$(d.pre)} pre-money.` },
          { id: 'argue', text: 'Says which of the guesses a founder can argue about.' },
        ],
        solution: solution(`${$(d.pre)} pre-money. I work back from the sale. Ten times ${$(d.amount)} is ${$(d.back)}, and that is ${pct(d.atEnd)} of ${$(d.exit)}. Later rounds leave you with ${pct(1 - d.later)} of whatever you buy, so you need ${pct(d.now)} today. If ${$(d.amount)} buys ${pct(d.now)}, we are worth ${$(d.post)} after your money and ${$(d.pre)} before it. What we earn now is not in that sum. So if I want a better price, I have to show you that we could sell for more, or that we will need less money on the way.`, [step('From the sale to their part, back through the later rounds, and then to the price.')]),
        follow: [
          { ask: 'How do the people who run a venture fund get paid?', answer: `Usually about 2% of the fund each year, for salaries and offices, and about 20% of the profit. That second part is called [[carried interest]]. If ${an($(FUND))} fund returns ${$(FUND * TARGET)}, the 20% is ${$(fundResult({ size: FUND, proceeds: FUND * TARGET }).carry)}. Without a very big winner there is usually no profit to share.` },
          { ask: 'When should a founder turn venture money down?', answer: 'When the company can be good without being huge. If I own all of it and sell for $10m, I get $10m. If three rounds leave me with 15%, it has to sell for at least $67m to pay me the same. And a fund has to sell in about ten years, so I could not just keep the company. Growing on what customers pay is called [[bootstrapping]].' },
          { ask: 'What would you want to know about a fund before you take its money?', answer: 'How big it is, because that tells me how big I have to get. How old it is, because a fund in its eighth year wants to sell soon. Whether it keeps money back for later rounds. And I would call two founders it backed whose companies did not work out.' },
        ],
      };
    }),
    keep('A venture investor starts from a sale years away and works back to today. So the price depends on how big you could get, and a good small company gets a friendly no.'),
  ],
};
