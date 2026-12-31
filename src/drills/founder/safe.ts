/** Money that turns into shares later: SAFE or note, what a SAFE owns before and after the next round, the cap or the discount, several SAFEs at once, a sale before any round, and a note with interest. */
import { sum } from '~/core/num';
import { applyAll, held, total, type CapEvent } from '~/finance/startup/captable';
import { holdingsOf, sellCompany } from '~/finance/startup/exit';
import { a as an, drill, pct, plain, roundTo, solution, step, trap, type Drill } from '~/drills/kit';
import { ask, blank, cardSteps, cash, deal, dollars, draw, startup, usd, whole, type Card } from './_kit';

const FOUNDERS: CapEvent = { type: 'found', holders: [{ name: 'Founders', shares: 10 }] };
type Safe = { name: string; amount: number; cap?: number; discount?: number; capOn?: 'pre' | 'post' };
type Next = { amount: number; pre: number; pool?: number };
/** The SAFEs turn into shares in the next round. What everybody owns just before the new money and after it. */
function next(safes: Safe[], round: Next) {
  const { table, outcomes } = applyAll([FOUNDERS, ...safes.map((s): CapEvent => ({ type: 'safe', from: s.name, amount: s.amount, cap: s.cap, discount: s.discount, capOn: s.capOn ?? 'post' })), { type: 'round', name: 'Series A', amount: round.amount, pre: round.pre, lead: 'New investor', pool: round.pool ? { size: round.pool } : undefined }]), result = outcomes[outcomes.length - 1].round!;
  const shares = (who: string): number => (who === 'Founders' ? 10 : result.conversions.filter((c) => c.from === who).reduce((a, c) => a + c.shares, 0)), early = sum(['Founders', ...safes.map((s) => s.name)].map(shares));
  return { before: (who: string): number => shares(who) / early, after: (who: string): number => held(table, who) / total(table), result };
}

/** "this, that and the other" */
const list = (xs: string[]): string => `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;

const WORDS: Card[] = [
  ['It adds interest until it turns into shares', 'note', 'A note is a loan, and loans have interest.'],
  ['There is a date by which the money has to be paid back', 'note', 'Often after 18 to 24 months. By then the company hopes to have had its next round.'],
  ['If the company fails, it is paid along with the other loans', 'note', 'It is a loan, so it comes before everybody who was only promised shares. A bank that lends to the company usually asks to be paid before it.'],
  ['After two years the investor is owed more than was paid in', 'note', 'The interest is added, and it turns into shares as well.'],
  ['The investor can wait for years, because no date is set', 'safe', 'It has no due date. If no round and no sale ever comes, nothing happens.'],
  ['If the company fails, all of its loans are paid first', 'safe', 'It is a promise of shares, so it stands behind every lender.'],
  ['The amount that turns into shares is exactly what was paid in', 'safe', 'There is no interest that could be added.'],
  ['It turns into shares at the next priced round', 'both', 'That is what both of them are for.'],
  ['It can have a cap on the price at which the money turns into shares', 'both', 'A cap rewards the investor for coming in early, and either one can have it.'],
  ['It can give a discount on the price of the next round', 'both', 'Many of them have a discount, a cap, or both.'],
  ['The money comes in before anybody has set a price for the shares', 'both', 'Both leave the price for later. A cap only sets a limit on it.'],
  ['It takes away a part of the company that founders often forget to count', 'both', 'No new shares show up on the day it is signed, and the part is promised all the same.'],
];

export const drills: Drill[] = [
  drill('founder.safe/which', 'SAFE or note?', [1], (rng) => {
    const cards = deal(rng, WORDS, { note: 2, safe: 2, both: 3 });
    return {
      kind: 'sort', prompt: `${startup(rng)} needs money before its first priced round. An investor offers a [[SAFE]] or a [[convertible note]]. Which of these is true of a SAFE, which of a note, and which of both?`,
      bins: [{ id: 'safe', label: 'Only the SAFE' }, { id: 'note', label: 'Only the note' }, { id: 'both', label: 'Both' }], cards,
      hints: ['One of them is a loan. The other one is a promise of shares.', 'A loan has interest and a date. Both of them turn into shares when a price is set.'],
      solution: solution('A note is a loan that can turn into shares. A SAFE is a promise of shares, with no interest and no date.', cardSteps(cards), 'Both put off the question of the price. Only the note is a debt.', 'Both let us take the money now and agree on a price at the next round. The note is a loan, so it has interest and a due date, and if we fail it comes before everybody who owns shares. The SAFE has neither, so an investor who holds one just has to wait. Either way I have promised a part of the company, and I count it from the day I sign.'),
      seconds: 60,
    };
  }),

  drill('founder.safe/owns', 'What a SAFE really costs', [1, 2], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => ({ amount: r.pick([0.25, 0.3, 0.4, 0.5, 0.6, 0.75, 0.8, 1, 1.2, 1.5, 2]), part: r.pick([0.04, 0.05, 0.06, 0.08, 0.1, 0.12, 0.125, 0.15, 0.2]), money: r.pick([2, 3, 4, 5, 6, 8, 10, 12, 15]), sold: r.pick([0.1, 0.15, 0.2, 0.25]) }), (v) => { const cap = v.amount / v.part, pre = v.money / v.sold - v.money; return whole(cap * 2, pre * 2, v.part * (1 - v.sold) * 1000) && cap >= 3 && cap <= 25 && pre >= 1.5 * cap && pre <= 5 * cap; });
      const cap = roundTo(v.amount / v.part, 6), pre = roundTo(v.money / v.sold - v.money, 6), n = next([{ name: 'SAFE', amount: v.amount, cap }], { amount: v.money, pre }), before = n.before('SAFE'), after = n.after('SAFE'), founders = n.after('Founders');
      return {
        kind: 'number', prompt: `An investor puts ${cash(v.amount)} into ${startup(rng)} on a SAFE with a [[valuation cap]] of ${usd(cap)}, post-money. That means the cap is the value with the SAFE money in it. The founders own everything else, and there is no option pool. Later a new investor puts in ${usd(v.money)} at ${usd(pre)} pre-money, and the SAFE turns into shares at its cap. The ${usd(pre)} counts those shares as well. Who owns what?`,
        fields: [
          blank('before', 'SAFE holder, just before the new money', before, 'pct', { traps: [trap(v.amount / (cap + v.amount), 'That is the older kind of SAFE, with the cap counted before the SAFE money. This one is post-money.')] }),
          blank('after', 'SAFE holder, after the round', after, 'pct', { traps: [trap(before, 'It is fixed only until the next round. Then it shrinks like everybody’s.'), ...(before > v.sold ? [trap(before - v.sold, 'The new part comes out of everybody in proportion.')] : [])] }),
          blank('founders', 'Founders, after the round', founders, 'pct', { traps: [trap(1 - before, 'That is before the new money.'), trap(1 - before - v.sold, 'The SAFE holder shrinks too, so it pays for a part of the round.'), trap(1 - v.sold, 'The SAFE holder has a part as well.')] }),
        ],
        hints: ['With a post-money cap, the part is the money over the cap.', `The new investor gets ${usd(v.money)} of ${usd(pre + v.money)}. Everybody else keeps the same part of what they had.`],
        solution: solution(`${pct(before)} before the new money and ${pct(after)} after it. The founders end up with ${pct(founders)}.`, [
          step('What the SAFE holder owns before the round.', `${cash(v.amount)} / ${usd(cap)} = ${pct(before)}`), step('What the new investor gets.', `${usd(v.money)} / ${usd(pre + v.money)} = ${pct(v.sold)}`), step('The SAFE holder keeps the rest of it.', `${pct(before)} * (1 - ${pct(v.sold)}) = ${pct(after)}`), step('And so do the founders.', `${pct(1 - before)} * (1 - ${pct(v.sold)}) = ${pct(founders)}`),
        ], 'A post-money SAFE sells a fixed part on the day you sign: the money over the cap. The next round then makes everybody’s part smaller.', `With a post-money cap I know on the day I sign what I have sold: ${cash(v.amount)} over ${usd(cap)}, or ${pct(before)}. The next round sells ${pct(v.sold)}, and that comes out of all of us. So the SAFE holder ends up with ${pct(after)} and we have ${pct(founders)}. If I sign another SAFE before then, it comes out of my part alone.`),
        seconds: 70,
      };
    }
    const v = draw(rng, (r) => ({ a: r.pick([0.25, 0.4, 0.5, 0.6, 0.8, 1, 1.2]), b: r.pick([0.25, 0.4, 0.5, 0.6, 0.8, 1, 1.2, 1.5]), ca: r.pick([4, 5, 6, 8, 10]), cb: r.pick([5, 6, 8, 10, 12, 15]) }), (v) => { const x = v.a / v.ca, y = v.b / v.cb; return whole(x * 200, y * 200) && x >= 0.05 && y >= 0.05 && x + y <= 0.35 && v.cb > v.ca && Math.abs(x - y) >= 0.01; });
    const both = (capOn: 'pre' | 'post') => next([{ name: 'First', amount: v.a, cap: v.ca, capOn }, { name: 'Second', amount: v.b, cap: v.cb, capOn }], { amount: 10, pre: 60 }), post = both('post'), pre = both('pre'), x = v.a / v.ca, y = v.b / v.cb, all = 1 + x + y;
    return {
      kind: 'grid', prompt: `Two people put money into ${startup(rng)} on SAFEs. The first puts in ${cash(v.a)} at a cap of ${usd(v.ca)}, and the second ${cash(v.b)} at a cap of ${usd(v.cb)}. If the caps are post-money, a cap is the value with all of the SAFE money in it. In the older kind they are pre-money, and a cap is the value of the shares that exist without any SAFE. The founders hold all of those, and there is no option pool. Both SAFEs turn into shares at their caps. Who owns what just before the next round’s money?`,
      head: ['', 'Post-money', 'Pre-money'],
      rows: [
        { label: 'First SAFE', cells: [ask(post.before('First'), 'pct', { traps: [trap(v.a / (v.ca + v.a), 'With a post-money cap the money is in there already. Just divide.')] }), ask(pre.before('First'), 'pct', { traps: [trap(x, 'Here the cap is the founders’ shares alone. The new shares come on top.'), trap(v.a / (v.ca + v.a), 'The shares of the second SAFE count too.')] })] },
        { label: 'Second SAFE', cells: [ask(post.before('Second'), 'pct', { traps: [trap(v.b / (v.cb + v.b), 'With a post-money cap the money is in there already. Just divide.')] }), ask(pre.before('Second'), 'pct', { traps: [trap(y, 'Here the cap is the founders’ shares alone. The new shares come on top.'), trap(v.b / (v.cb + v.b), 'The shares of the first SAFE count too.')] })] },
        { label: 'Founders', cells: [ask(post.before('Founders'), 'pct', { traps: [trap(1 / all, 'That is the older kind.')] }), ask(pre.before('Founders'), 'pct', { traps: [trap(1 - x - y, 'That is the post-money kind.')] })] },
      ],
      hints: ['Post-money: each SAFE gets its money over its cap, and the founders keep the rest.', `Pre-money: say the founders have 100 shares. The first SAFE gets ${pct(x)} of that number on top, and the second ${pct(y)}. Then divide by all of them.`],
      solution: solution(`The founders keep ${pct(post.before('Founders'))} with post-money caps and ${pct(pre.before('Founders'))} with pre-money caps.`, [
        step('Post-money, the first SAFE.', `${cash(v.a)} / ${usd(v.ca)} = ${pct(x)}`), step('The second one.', `${cash(v.b)} / ${usd(v.cb)} = ${pct(y)}`), step('The founders pay for both.', `100% - ${pct(x)} - ${pct(y)} = ${pct(1 - x - y)}`),
        step('Pre-money: say the founders have 100 shares. The SAFEs add theirs on top.', `100 + ${plain(x * 100, 1, true)} + ${plain(y * 100, 1, true)} = ${plain(all * 100, 1, true)}`), step('The first SAFE.', `${plain(x * 100, 1, true)} / ${plain(all * 100, 1, true)} = ${pct(pre.before('First'))}`), step('The second one.', `${plain(y * 100, 1, true)} / ${plain(all * 100, 1, true)} = ${pct(pre.before('Second'))}`), step('The founders.', `100 / ${plain(all * 100, 1, true)} = ${pct(pre.before('Founders'))}`),
      ], 'With post-money caps every SAFE comes out of the founders alone. With pre-money caps the SAFE holders share the cost of each other.', `With post-money caps I just divide: ${pct(x)} and ${pct(y)}, so we keep ${pct(1 - x - y)}. With the older pre-money caps, the SAFE shares come on top of ours, and the two holders dilute each other, so we keep ${pct(pre.before('Founders'))}. The same money at the same caps costs us ${pct(roundTo(pre.before('Founders'), 3) - roundTo(1 - x - y, 3))} of the company more with the post-money kind. So I check which kind I am signing.`),
      seconds: 130,
    };
  }),

  drill('founder.safe/lower', 'The cap or the discount?', [1, 2], (rng, level) => {
    if (level === 1) {
      // Three rounds where the discount is lower, the third of them above the cap, and two where the cap is.
      const v = draw(rng, (r) => { const cap = r.pick([4, 5, 6, 8, 9, 10, 12, 15, 16, 18, 20]), off = r.pick([0.1, 0.2, 0.25]), all = Array.from({ length: 160 }, (_, i) => 2 + i / 2).filter((p) => p >= cap / 2 && p <= cap * 4 && whole(Math.min(cap, p * (1 - off)) * 10) && Math.abs(p * (1 - off) - cap) > 0.01), low = all.filter((p) => p < cap), mid = all.filter((p) => p > cap && p * (1 - off) < cap), high = all.filter((p) => p * (1 - off) > cap && whole(p)); return { cap, off, rounds: low.length < 2 || !mid.length ? [] : [...r.some(low, 2), r.pick(mid), ...r.some(high, 2)] }; }, (v) => v.rounds.length === 5);
      const at = (pre: number): number => { const r = next([{ name: 'SAFE', amount: 0.01, cap: v.cap, discount: v.off }], { amount: 1, pre }).result, c = r.conversions[0]; return (c.price / r.price) * pre; }, rounds = rng.shuffle(v.rounds).map((pre) => ({ pre, off: pre * (1 - v.off), at: roundTo(at(pre), 6) }));
      return {
        kind: 'rapid', prompt: `A SAFE in ${startup(rng)} has a cap of ${usd(v.cap)}, post-money, and a discount of ${pct(v.off)}. The investor gets whichever of the two makes the shares cheaper, and never both. The next round can be priced at any of these values, pre-money. At what value of the company does the SAFE money turn into shares?`,
        items: rounds.map((x) => ({ ask: `The round is at ${usd(x.pre)}`, answer: x.at, unit: 'usdm' as const })),
        hints: ['Work out the value less the discount. Then compare it with the cap, and take the lower one.', `A round at ${usd(rounds[0].pre)} less ${pct(v.off)} is ${usd(rounds[0].off)}. The cap is ${usd(v.cap)}.`],
        solution: solution('Take the discount off the value of the round, and compare what is left with the cap. The lower one counts.', rounds.map((x) => step(`**The round is at ${usd(x.pre)}.** ${x.off < v.cap ? `That is lower than the cap of ${usd(v.cap)}, so the discount is used.` : `The cap of ${usd(v.cap)} is lower, so the cap is used.`}`, `${usd(x.pre)} * (1 - ${pct(v.off)}) = ${usd(x.off)}`)),
          'A lower value means cheaper shares and more of them. So the investor takes the lower of the two values.', `They get whichever is lower, and never both. With ${an(pct(v.off))} discount and ${an(usd(v.cap))} cap, the discount wins as long as the round is below ${usd(v.cap / (1 - v.off))}, because ${pct(v.off)} off that is ${usd(v.cap)}. In any round above it they pay as if the company were worth ${usd(v.cap)}.`),
        seconds: 75,
      };
    }
    const v = draw(rng, (r) => ({ amount: r.pick([0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.75, 0.8, 1, 1.2, 1.5]), cap: r.pick([4, 5, 6, 8, 9, 10, 12, 15, 16, 18, 20]), off: r.pick([0.1, 0.15, 0.2, 0.25]), pre: r.step(4, 60, 0.5) }), (v) => { const turn = v.cap / (1 - v.off), low = Math.min(v.cap, v.pre * (1 - v.off)); return whole(turn * 10, low * 100, (v.amount / low) * 1000) && Math.abs(v.pre - turn) > 0.4 && v.pre <= 4 * v.cap && v.pre >= 0.5 * v.cap && v.amount / low >= 0.03 && v.amount / low <= 0.25; });
    const n = next([{ name: 'SAFE', amount: v.amount, cap: v.cap, discount: v.off }], { amount: 2, pre: v.pre }), c = n.result.conversions[0], low = (c.price / n.result.price) * v.pre, part = n.before('SAFE'), less = v.pre * (1 - v.off), turn = v.cap / (1 - v.off), byCap = c.by === 'cap', other = byCap ? less : v.cap;
    return {
      kind: 'number', prompt: `An investor holds a SAFE for ${cash(v.amount)} in ${startup(rng)}, with a cap of ${usd(v.cap)}, post-money, and a discount of ${pct(v.off)}. Whichever makes the shares cheaper is used, and never both. Now a round is priced at ${usd(v.pre)} pre-money, and that counts the shares that the SAFE turns into. How much of the company does the investor get?`,
      fields: [
        blank('low', 'The money turns into shares at a value of', low, 'usdm', { traps: [trap(other, byCap ? `The cap of ${usd(v.cap)} is lower than that, and the lower one counts.` : `The discount gives ${usd(less)}, which is lower than the cap.`), trap(v.cap * (1 - v.off), 'That takes the discount off the cap as well. It is one or the other.'), trap(v.pre, 'That is what the new investor pays. The SAFE gets a better price.')] }),
        blank('part', 'SAFE holder owns, before the new money', part, 'pct', { traps: [trap(v.amount / other, 'Use the lower of the two values.'), trap(v.amount / v.pre, 'That is at the price of the round. The SAFE gets a better one.'), trap(v.amount / (low + v.amount), 'The SAFE’s own shares are in that value already. Just divide.')] }),
        blank('turn', 'The cap is better in any round above', turn, 'usdm', { traps: [trap(v.cap * (1 + v.off), `${pct(v.off)} off that is less than ${usd(v.cap)}. Divide by ${pct(1 - v.off)}.`), trap(v.cap, `At ${usd(v.cap)} the discount still gives a lower value.`)] }),
      ],
      hints: ['Take the discount off the value of the round, and compare it with the cap.', 'The two are even when the value of the round, less the discount, is the same as the cap.'],
      solution: solution(`The ${byCap ? 'cap' : 'discount'} counts, so the money turns into shares at ${usd(low)}, and the investor owns ${pct(part)} before the new money.`, [
        step('The value of the round, less the discount.', `${usd(v.pre)} * (1 - ${pct(v.off)}) = ${usd(less)}`), step(byCap ? `The cap of ${usd(v.cap)} is lower, so it is used.` : `That is lower than the cap of ${usd(v.cap)}, so it is used.`), step('What the investor owns, before the new money.', `${cash(v.amount)} / ${usd(low)} = ${pct(part)}`), step('The two are even at this value.', `${usd(v.cap)} / (1 - ${pct(v.off)}) = ${usd(turn)}`),
      ], 'The investor uses the lower value. A discount pays when the next round is only a little higher, and a cap pays when it is a lot higher.', `${pct(v.off)} off the round is ${usd(less)}, and the cap is ${usd(v.cap)}. The lower one counts, so it is the ${byCap ? 'cap' : 'discount'}, and ${cash(v.amount)} turns into ${pct(part)} of the company. The two are even in a round at ${usd(turn)}. As a founder who expects to do well, I would rather give a discount, because its cost stays the same however high the next price is.`),
      seconds: 100,
    };
  }),

  drill('founder.safe/stack', 'Several SAFEs, then a round', [2, 3], (rng, level) => {
    const three = level === 3, v = draw(rng, (r) => { const parts = Array.from({ length: three ? 3 : 2 }, () => r.pick([0.04, 0.05, 0.06, 0.08, 0.1, 0.12])), caps = r.some(three ? [4, 5, 6, 8, 9, 10, 12, 15, 16] : [4, 5, 6, 8, 10, 12], parts.length).sort((a, b) => a - b); return { parts, caps, sold: r.pick([0.15, 0.2, 0.25]), pool: three ? r.pick([0.05, 0.08, 0.1]) : 0, money: r.pick([4, 5, 6, 8, 9, 10, 12, 15]) }; }, (v) => { const pre = v.money / v.sold - v.money, all = v.parts.reduce((a, b) => a + b, 0); return whole(pre) && pre >= 1.6 * Math.max(...v.caps) && pre <= 60 && v.parts.every((p, i) => whole(p * v.caps[i] * 100) && p * v.caps[i] <= 2 && p * v.caps[i] >= 0.2) && new Set(v.parts.map((p, i) => p * v.caps[i])).size === v.parts.length && all <= (three ? 0.32 : 0.25) && whole((1 - v.sold - v.pool) * 200) && v.parts.every((p) => whole(p * (1 - v.sold - v.pool) * 1e4)); });
    const names = ['First SAFE', 'Second SAFE', 'Third SAFE'].slice(0, v.parts.length), safes = v.parts.map((p, i): Safe => ({ name: names[i], amount: roundTo(p * v.caps[i], 6), cap: v.caps[i] })), pre = roundTo(v.money / v.sold - v.money, 6), n = next(safes, { amount: v.money, pre, pool: v.pool }), keep = 1 - v.sold - v.pool, gone = sum(v.parts), raised = sum(safes.map((s) => s.amount));
    const line = (who: string) => { const b = n.before(who), a = n.after(who); return { label: who, cells: [ask(b, 'pct'), ask(a, 'pct', { traps: [trap(b, 'That is before the round. The round makes everybody smaller.'), trap(b * (1 - v.sold), v.pool ? 'The new pool takes a part as well.' : 'Everybody keeps the same part of what they had.')].slice(0, v.pool ? 2 : 1) })] }; };
    return {
      kind: 'grid', prompt: `${startup(rng)} has signed ${three ? 'three' : 'two'} SAFEs with post-money caps: ${list(safes.map((s) => `${cash(s.amount)} at ${usd(s.cap!)}`))}. The founders own all the rest. Now a new investor puts in ${usd(v.money)} at ${usd(pre)} pre-money, and all of the SAFEs turn into shares at their caps. ${v.pool ? `A new option pool of ${pct(v.pool)}, counted after the round, comes out of everybody who was there before the new investor, SAFE holders included.` : 'There is no option pool.'} Who owns what?`,
      head: ['', 'Before the new money', 'After the round'],
      rows: [
        ...names.map(line), { ...line('Founders'), cells: [ask(n.before('Founders'), 'pct', { traps: [trap(1 - v.parts[0], 'Every one of the SAFEs comes out of the founders.')] }), ask(n.after('Founders'), 'pct', { traps: [trap(1 - gone, 'That is before the round.'), trap(1 - gone - v.sold - v.pool, 'The SAFE holders pay for a part of the round as well. Multiply.'), ...(v.pool ? [trap((1 - gone) * (1 - v.sold), 'The new pool takes a part as well.')] : [])] })] },
        ...(v.pool ? [{ label: 'New option pool', cells: ['', { given: v.pool, unit: 'pct' as const }] }] : []), { label: 'New investor', cells: ['', ask(v.sold, 'pct', { traps: [trap(v.money / pre, 'Divide by the value after the money.')] })] },
      ],
      hints: ['With post-money caps, each SAFE gets its money over its cap. The founders keep the rest.', `After the round, everybody who was there before keeps ${pct(keep)} of what they had.`],
      solution: solution(`The founders go from ${pct(1 - gone)} to ${pct(n.after('Founders'))}.`, [
        ...safes.map((s, i) => step(`${names[i]}.`, `${cash(s.amount)} / ${usd(s.cap!)} = ${pct(v.parts[i])}`)), step('The founders pay for all of them.', `100% - ${v.parts.map((p) => pct(p)).join(' - ')} = ${pct(1 - gone)}`), step('The new investor.', `${usd(v.money)} / ${usd(pre + v.money)} = ${pct(v.sold)}`), step(`What everybody else keeps of their part.`, `100% - ${pct(v.sold)}${v.pool ? ` - ${pct(v.pool)}` : ''} = ${pct(keep)}`),
        ...safes.map((_, i) => step(`${names[i]}, after the round.`, `${pct(v.parts[i])} * ${pct(keep)} = ${pct(n.after(names[i]), 2)}`)), step('The founders, after the round.', `${pct(1 - gone)} * ${pct(keep)} = ${pct(n.after('Founders'), 2)}`),
      ], 'Each SAFE looks small on the day you sign it. Add them all up, and put a round and a pool on top, before you sign the next one.', `Each SAFE takes its money over its cap, and with post-money caps all of it comes from us. That is ${pct(gone)} for ${cash(raised)}, so we go into the round with ${pct(1 - gone)}. The new investor${v.pool ? ' and the pool take' : ' takes'} ${pct(v.sold + v.pool)}, so everybody keeps ${pct(keep)} of what they had, and we end up with ${pct(n.after('Founders'))}. I would work this out before signing the last SAFE.`),
      seconds: three ? 150 : 110,
    };
  }),

  drill('founder.safe/sale', 'Sold before any round', [2], (rng) => {
    const v = draw(rng, (r) => ({ amount: r.pick([0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.75, 0.8, 1, 1.2, 1.5, 2]), cap: r.pick([4, 5, 6, 8, 10, 12, 15, 16, 20]) }), (v) => whole((v.amount / v.cap) * 200) && v.amount / v.cap >= 0.04 && v.amount / v.cap <= 0.2), part = v.amount / v.cap;
    const { table } = applyAll([FOUNDERS, { type: 'safe', from: 'SAFE', amount: v.amount, cap: v.cap }]), gets = (value: number): number => roundTo(sellCompany({ value, holdings: holdingsOf(table) }).payouts.find((p) => p.holder === 'SAFE')!.amount, 6);
    const sales = rng.shuffle([roundTo(v.amount * rng.pick([0.5, 0.6, 0.8]), 3), v.cap * rng.pick([0.4, 0.5, 0.6]), v.cap * rng.pick([0.75, 0.8]), v.cap * rng.pick([1.5, 2, 2.5]), v.cap * rng.pick([3, 4, 5, 6, 8])]).map((x) => ({ sale: roundTo(x, 3), gets: gets(x) }));
    return {
      kind: 'rapid', prompt: `An investor put ${cash(v.amount)} into ${startup(rng)} on a SAFE with a cap of ${usd(v.cap)}, post-money. The company is sold before it has had any priced round, and it owes nothing to anybody else. The investor can take the money back or the shares that the cap would give, whichever is more, and is paid before the founders. What does the investor get at each of these prices?`,
      items: sales.map((x) => ({ ask: `Sold for ${cash(x.sale)}`, answer: x.gets * 1e6, unit: 'usd' as const })),
      hints: [`At the cap, ${cash(v.amount)} buys ${pct(part)} of the company.`, `Compare ${pct(part)} of the price with ${cash(v.amount)}. If the price is less than ${cash(v.amount)}, there is not enough for the money back.`],
      solution: solution(`Below ${usd(v.cap)} the investor takes the money back. Above it, ${pct(part)} of the price is more.`, [
        step('What the investor would own.', `${cash(v.amount)} / ${usd(v.cap)} = ${pct(part)}`),
        ...sales.map((x) => (x.sale < v.amount ? step(`**Sold for ${cash(x.sale)}.** That is less than the investor put in, so all of it goes to the investor.`) : x.sale < v.cap ? step(`**Sold for ${cash(x.sale)}.** The part is worth less than ${cash(v.amount)}, so the investor takes the money back.`, `${pct(part)} * ${cash(x.sale)} = ${cash(part * x.sale)}`) : step(`**Sold for ${cash(x.sale)}.** The part is worth more than the money back.`, `${pct(part)} * ${cash(x.sale)} = ${cash(x.gets)}`))),
      ], 'In a sale, a SAFE pays the larger of two amounts: the money back, or a part of the price at the cap. The two are even when the price is the same as the cap.', `At ${an(usd(v.cap))} cap, ${cash(v.amount)} is ${pct(part)} of the company. If we are sold for less than ${usd(v.cap)}, that part is worth less than the money they put in, so they take their ${cash(v.amount)} back first. Above that they take ${pct(part)} of the price. So in a small sale the SAFE is paid before me, and I should know that number before I say yes to an offer.`),
      seconds: 90,
    };
  }),

  drill('founder.safe/note', 'A note with interest', [2, 3], (rng, level) => {
    const v = draw(rng, (r) => ({ amount: r.pick([0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.75, 1]), rate: r.pick([0.04, 0.05, 0.06, 0.08, 0.1]), months: r.pick([6, 12, 15, 18, 24, 30]), off: r.pick([0.1, 0.15, 0.2, 0.25]), price: r.step(0.5, 6, 0.1), cap: r.step(3, 20, 1), old: r.pick([4, 5, 8, 10]) }), (v) => { const owed = v.amount * (1 + (v.rate * v.months) / 12), low = v.price * (1 - v.off), at = v.cap / v.old, used = level === 3 ? Math.min(low, at) : low; return whole(owed * 1000, low * 100, (owed / used) * 1000) && (level === 2 || (whole(at * 100) && Math.abs(at - low) >= 0.04 && at < v.price && at > 0.35 * v.price)); });
    const { outcomes } = applyAll([{ type: 'found', holders: [{ name: 'Founders', shares: v.old }] }, { type: 'note', month: 0, from: 'Note', amount: v.amount, rate: v.rate, discount: v.off, ...(level === 3 ? { cap: v.cap, capOn: 'pre' as const } : {}) }, { type: 'round', month: v.months, name: 'Seed', amount: 3, price: v.price }]), c = outcomes[2].round!.conversions[0];
    const owed = c.owed, low = v.price * (1 - v.off), at = v.cap / v.old, byCap = c.by === 'cap', name = startup(rng), start = `An investor lends ${name} ${cash(v.amount)} on a convertible note at ${pct(v.rate)} a year, with no interest on the interest. After ${v.months} months new investors pay ${dollars(v.price)} a share, and what is owed by then turns into shares, interest included.`;
    const first = [blank('owed', 'Owed by then', owed * 1e6, 'usd', { decimals: 0, traps: [trap(v.amount * 1e6, 'The interest turns into shares as well.'), ...(v.months === 12 ? [] : [trap(v.amount * (1 + v.rate) * 1e6, `The interest runs for ${v.months} months. A year has twelve.`)])] })], owing = step('What is owed, with the interest.', `${cash(v.amount)} * (1 + ${pct(v.rate)} * ${v.months} / 12) = ${dollars(owed * 1e6)}`);
    const share = (more: ReturnType<typeof trap>[]) => blank('shares', 'Shares the investor gets', c.shares * 1e6, 'num', { decimals: 0, traps: [trap((owed / v.price) * 1e6, 'That is at the full price. The note pays less.'), trap((v.amount / c.price) * 1e6, 'The interest turns into shares too.'), ...more] });
    if (level === 2) return {
      kind: 'number', prompt: `${start} The note gets a discount of ${pct(v.off)} on that price, and it has no cap. How many shares does it turn into?`,
      fields: [...first, blank('price', 'The note pays, for each share', low, 'ps', { traps: [trap(v.price * v.off, 'That is what is taken off.')] }), share([])],
      hints: ['First add the interest for the time that has passed.', `The note pays ${pct(1 - v.off)} of what the new investors pay.`],
      solution: solution(`${plain(c.shares * 1e6, 0)} shares, for ${dollars(owed * 1e6)}.`, [owing, step('What a share costs the investor.', `${dollars(v.price)} * (1 - ${pct(v.off)}) = ${dollars(low)}`), step('How many shares that buys.', `${dollars(owed * 1e6)} / ${dollars(low)} = ${plain(c.shares * 1e6, 0)}`)],
        'A note grows until it turns into shares, and the interest buys shares at the lower price too.', `After ${v.months} months I owe ${dollars(owed * 1e6)}, and all of it turns into shares at ${dollars(low)}, where the new investors pay ${dollars(v.price)}. That makes ${plain(c.shares * 1e6, 0)} shares. A SAFE for the same amount would have no interest. A note also has a due date, so if the round is late, the investor can ask for the money back.`),
      seconds: 100,
    };
    return {
      kind: 'number', prompt: `${start} The note gets the lower of two prices: ${pct(v.off)} off what the new investors pay, or a cap of ${usd(v.cap)} shared out over the ${plain(v.old, 0)} million shares that exist before the note and the new money. How many shares does it turn into? You may need a calculator.`,
      fields: [
        ...first, blank('low', 'Price with the discount', low, 'ps', { traps: [trap(v.price * v.off, 'That is what is taken off.')] }), blank('cap', 'Price at the cap', at, 'ps', { traps: [trap(at * (1 - v.off), 'The discount does not come on top of the cap. It is one or the other.')] }),
        share([trap((owed / (byCap ? low : at)) * 1e6, 'The investor gets the lower of the two prices.')]),
      ],
      hints: ['Work out both prices, and take the lower one.', `The cap is ${usd(v.cap)} for ${plain(v.old, 0)} million shares.`],
      solution: solution(`${plain(c.shares * 1e6, 0)} shares at ${dollars(c.price)}, because the ${byCap ? 'cap' : 'discount'} gives the lower price.`, [owing, step('The price with the discount.', `${dollars(v.price)} * (1 - ${pct(v.off)}) = ${dollars(low)}`), step('The price at the cap.', `${usd(v.cap)} / ${plain(v.old, 0)}m = ${dollars(at)}`), step(`The lower one is ${dollars(c.price)}.`, `${dollars(owed * 1e6)} / ${dollars(c.price)} = ${plain(c.shares * 1e6, 0)}`)],
        'Three things make a note cost more than it looks: the interest, the discount and the cap. Of the last two only one is used, whichever gives the lower price.', `After ${v.months} months I owe ${dollars(owed * 1e6)}. The discount gives ${dollars(low)} a share and the cap ${dollars(at)}, so the investor uses the ${byCap ? 'cap' : 'discount'} and gets ${plain(c.shares * 1e6, 0)} shares. At the price of the round they are worth ${dollars(c.shares * v.price * 1e6)}, for ${cash(v.amount)} that came in ${v.months} months earlier.`),
      seconds: 130,
    };
  }),
];
